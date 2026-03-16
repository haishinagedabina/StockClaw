import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mkdtemp } from "node:fs/promises";

import { describe, expect, it, vi } from "vitest";

import { DailyStockAnalysisExportRunner } from "../src/integrations/daily-stock-analysis/export-runner.js";
import { SharedRuntimeProvider } from "../src/integrations/daily-stock-analysis/shared-runtime-provider.js";
import { TradingRuntimeExchangeService } from "../src/integrations/daily-stock-analysis/service.js";

async function writeJson(root: string, relativePath: string, value: unknown) {
  const target = path.join(root, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function seedPreopenBase(root: string, allowNewPositions: boolean) {
  await writeJson(root, "2026-03-17/portfolio_state.json", {
    date: "2026-03-17",
    asOf: "2026-03-17T08:30:00.000Z",
    accountId: "paper",
    mode: "paper",
    cash: 25000,
    equity: 103000,
    buyingPower: 25000,
    positions: [],
    openOrders: [],
  });
  await writeJson(root, "2026-03-17/holding_review_packet.json", {
    date: "2026-03-17",
    createdAt: "2026-03-17T08:35:00.000Z",
    summary: "Review holdings before screening.",
    holdings: [],
  });
  await writeJson(root, "2026-03-17/capital_allocation_gate.json", {
    date: "2026-03-17",
    createdAt: "2026-03-17T08:40:00.000Z",
    allowNewPositions,
    posture: allowNewPositions ? "neutral" : "defensive",
    maxNewRiskBudget: allowNewPositions ? 1 : 0,
    rationale: allowNewPositions ? "Room remains." : "No fresh risk allowed.",
    constraints: allowNewPositions ? [] : ["Do not add new names."],
  });
}

describe("TradingRuntimeExchangeService preopen flow", () => {
  it("skips candidate exports and candidate packet loading when allowNewPositions is false", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-preopen-flow-"));
    await seedPreopenBase(dir, false);

    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const service = new TradingRuntimeExchangeService(
      new SharedRuntimeProvider(dir),
      new DailyStockAnalysisExportRunner(
        { commandPrefix: "python main.py", cwd: dir },
        runCommand,
      ),
    );

    const context = await service.buildWorkflowContext("holding_first_review", "2026-03-17");

    expect(context?.kind).toBe("holding_first_review");
    if (!context || context.kind !== "holding_first_review") {
      throw new Error("Expected holding_first_review context.");
    }
    expect(context.capitalAllocationGate.allowNewPositions).toBe(false);
    expect(context.candidatePool).toBeNull();
    expect(context.stockResearchPackets).toEqual([]);
    expect(runCommand).toHaveBeenCalledTimes(3);
  });

  it("loads candidate packets and research packets only when allowNewPositions is true", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-preopen-flow-"));
    await seedPreopenBase(dir, true);
    await writeJson(dir, "2026-03-17/candidate_pool.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:45:00.000Z",
      symbols: ["TSLA.US"],
      notes: ["Tight action above VWAP."],
    });
    await writeJson(dir, "2026-03-17/stock_research_packets/TSLA.US.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:46:00.000Z",
      symbol: "TSLA.US",
      market: "US",
      thesis: "Momentum re-acceleration.",
      setup: "Breakout through the premarket high.",
      risks: ["Opening volatility"],
      invalidation: "Breaks the opening range low.",
      idealBuy: 210,
      stopLoss: 202,
      takeProfit: 228,
    });

    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const service = new TradingRuntimeExchangeService(
      new SharedRuntimeProvider(dir),
      new DailyStockAnalysisExportRunner(
        { commandPrefix: "python main.py", cwd: dir },
        runCommand,
      ),
    );

    const context = await service.buildWorkflowContext("holding_first_review", "2026-03-17");

    expect(context?.kind).toBe("holding_first_review");
    if (!context || context.kind !== "holding_first_review") {
      throw new Error("Expected holding_first_review context.");
    }
    expect(context.capitalAllocationGate.allowNewPositions).toBe(true);
    expect(context.candidatePool?.symbols).toEqual(["TSLA.US"]);
    expect(context.stockResearchPackets.map((packet: { symbol: string }) => packet.symbol)).toEqual(["TSLA.US"]);
    expect(runCommand).toHaveBeenCalledTimes(4);
  });

  it("does not swallow malformed capital gate payloads during candidate analysis", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-preopen-flow-"));
    await writeJson(dir, "2026-03-17/capital_allocation_gate.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:40:00.000Z",
      posture: "neutral",
      maxNewRiskBudget: 1,
      rationale: "Missing allowNewPositions should surface.",
      constraints: [],
    });
    await writeJson(dir, "2026-03-17/candidate_pool.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:45:00.000Z",
      symbols: ["TSLA.US"],
      notes: [],
    });
    await writeJson(dir, "2026-03-17/stock_research_packets/TSLA.US.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:46:00.000Z",
      symbol: "TSLA.US",
      market: "US",
      thesis: "Momentum re-acceleration.",
      setup: "Breakout through the premarket high.",
      risks: ["Opening volatility"],
      invalidation: "Breaks the opening range low.",
      idealBuy: 210,
      stopLoss: 202,
      takeProfit: 228,
    });

    const service = new TradingRuntimeExchangeService(
      new SharedRuntimeProvider(dir),
      new DailyStockAnalysisExportRunner(
        { commandPrefix: "python main.py", cwd: dir },
        vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 })),
      ),
    );

    await expect(service.buildWorkflowContext("candidate_deep_analysis", "2026-03-17")).rejects.toThrow(
      /allowNewPositions/i,
    );
  });
});
