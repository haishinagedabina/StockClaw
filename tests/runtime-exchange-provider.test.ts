import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mkdtemp } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { SharedRuntimeProvider } from "../src/integrations/daily-stock-analysis/shared-runtime-provider.js";

async function writeJson(root: string, relativePath: string, value: unknown) {
  const target = path.join(root, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

describe("SharedRuntimeProvider", () => {
  it("loads the structured runtime packets for a trading date", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-shared-runtime-"));
    const provider = new SharedRuntimeProvider(dir);

    await writeJson(dir, "2026-03-17/portfolio_state.json", {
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
    await writeJson(dir, "2026-03-17/holding_review_packet.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:35:00.000Z",
      summary: "Trim oversized winners first.",
      holdings: [
        {
          symbol: "NVDA.US",
          verdict: "reduce",
          rationale: "Position size is too large.",
          riskNotes: ["Gap risk"],
          suggestedPositionChange: "-25%",
          invalidation: "Breadth improves.",
        },
      ],
    });
    await writeJson(dir, "2026-03-17/capital_allocation_gate.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:40:00.000Z",
      allowNewPositions: true,
      posture: "neutral",
      maxNewRiskBudget: 1.5,
      rationale: "Some room remains for fresh risk.",
      constraints: ["Do not exceed 3 new names."],
    });
    await writeJson(dir, "2026-03-17/candidate_pool.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:45:00.000Z",
      symbols: ["TSLA.US", "PLTR.US"],
      notes: ["Prefer liquid momentum leaders."],
    });
    await writeJson(dir, "2026-03-17/stock_research_packets/TSLA.US.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:46:00.000Z",
      symbol: "TSLA.US",
      market: "US",
      thesis: "Strength after a tight base.",
      setup: "Breakout through the premarket high.",
      risks: ["Volatility around open"],
      invalidation: "Fails the opening range low.",
      idealBuy: 210,
      stopLoss: 202,
      takeProfit: 228,
    });

    const portfolioState = await provider.loadPortfolioState("2026-03-17");
    const holdingReview = await provider.loadHoldingReviewPacket("2026-03-17");
    const capitalGate = await provider.loadCapitalAllocationGate("2026-03-17");
    const candidatePool = await provider.loadCandidatePool("2026-03-17");
    const researchPackets = await provider.loadStockResearchPackets("2026-03-17");

    expect(portfolioState.accountId).toBe("paper");
    expect(holdingReview.holdings[0]?.symbol).toBe("NVDA.US");
    expect(capitalGate.allowNewPositions).toBe(true);
    expect(candidatePool.symbols).toEqual(["TSLA.US", "PLTR.US"]);
    expect(researchPackets[0]?.symbol).toBe("TSLA.US");
  });

  it("rejects malformed capital gate payloads", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-shared-runtime-"));
    const provider = new SharedRuntimeProvider(dir);

    await writeJson(dir, "2026-03-17/capital_allocation_gate.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T08:40:00.000Z",
      posture: "neutral",
      maxNewRiskBudget: 1.5,
      rationale: "Missing allowNewPositions should fail.",
      constraints: [],
    });

    await expect(provider.loadCapitalAllocationGate("2026-03-17")).rejects.toThrow(
      /allowNewPositions/i,
    );
  });

  it("fails clearly when the requested trading date directory is missing", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-shared-runtime-"));
    const provider = new SharedRuntimeProvider(dir);

    await expect(provider.loadPortfolioState("2026-03-17")).rejects.toThrow(/2026-03-17/i);
  });

  it("includes the bad research packet file path when JSON parsing fails", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-shared-runtime-"));
    const packetDir = path.join(dir, "2026-03-17", "stock_research_packets");
    await mkdir(packetDir, { recursive: true });
    await writeFile(path.join(packetDir, "TSLA.US.json"), "{bad json", "utf8");

    const provider = new SharedRuntimeProvider(dir);

    await expect(provider.loadStockResearchPackets("2026-03-17")).rejects.toThrow(/TSLA\.US\.json/i);
  });

  it("rejects date keys that attempt to escape the shared runtime root", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-shared-runtime-"));
    const provider = new SharedRuntimeProvider(dir);

    await expect(provider.loadPortfolioState("../outside")).rejects.toThrow(/invalid trading date/i);
  });
});
