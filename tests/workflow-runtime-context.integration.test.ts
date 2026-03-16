import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mkdtemp } from "node:fs/promises";

import { describe, expect, it, vi } from "vitest";

import { ResearchCoordinator } from "../src/agents/coordinator.js";
import type { UserRequest } from "../src/types.js";
import { DailyStockAnalysisExportRunner } from "../src/integrations/daily-stock-analysis/export-runner.js";
import { SharedRuntimeProvider } from "../src/integrations/daily-stock-analysis/shared-runtime-provider.js";
import { TradingRuntimeExchangeService } from "../src/integrations/daily-stock-analysis/service.js";

async function writeJson(root: string, relativePath: string, value: unknown) {
  const target = path.join(root, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function createCoordinator(
  sharedRuntimeRoot: string,
  runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 })),
) {
  let capturedUserPrompt = "";
  const runtimeExchange = new TradingRuntimeExchangeService(
    new SharedRuntimeProvider(sharedRuntimeRoot),
    new DailyStockAnalysisExportRunner({ commandPrefix: "python main.py", cwd: sharedRuntimeRoot }, runCommand),
  );

  const coordinator = new ResearchCoordinator(
    {
      runPersistent: vi.fn(async (params: { userPrompt: string }) => {
        capturedUserPrompt = params.userPrompt;
        return {
          sessionId: "session-1",
          message: "ok",
          compacted: false,
          toolCalls: [],
          usage: {
            turns: 1,
            input: 1,
            output: 1,
            cacheRead: 0,
            cacheWrite: 0,
            totalTokens: 2,
            contextTokens: 2,
            cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
          },
        };
      }),
    } as never,
    {
      composeAgentPrompt: vi.fn(async () => "base prompt"),
      composeWorkflowPrompt: vi.fn(async (workflowName: string) => `workflow:${workflowName}`),
    } as never,
    {
      root: "memory",
      readCategory: vi.fn(async () => []),
      readDocument: vi.fn(async () => null),
    } as never,
    {
      load: vi.fn(async () => ({
        accountId: "paper",
        mode: "paper",
        cash: 1000,
        equity: 1000,
        buyingPower: 1000,
        positions: [],
        openOrders: [],
        updatedAt: new Date().toISOString(),
      })),
    } as never,
    {
      get: vi.fn(() => ({ id: "orchestrator" })),
    } as never,
    {
      createTools: vi.fn(() => []),
    } as never,
    {
      history: vi.fn(async () => []),
    } as never,
    null,
    runtimeExchange,
  );

  return { coordinator, getCapturedUserPrompt: () => capturedUserPrompt, runCommand };
}

describe("ResearchCoordinator structured runtime injection", () => {
  it("injects noon monitor packet into midday workflow prompts", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-midday-context-"));
    await writeJson(dir, "2026-03-17/noon_monitor_packet.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T12:30:00.000Z",
      holdings: ["Trim NVDA.US into strength."],
      focusList: ["Watch TSLA.US above VWAP."],
      actionableCandidates: ["PLTR.US if breadth improves."],
      notes: ["Avoid thin names this afternoon."],
    });

    const { coordinator, getCapturedUserPrompt, runCommand } = await createCoordinator(dir);
    const request: UserRequest = {
      requestId: "req-midday",
      channel: "web",
      userId: "user-1",
      sessionId: "session-1",
      message: "Provide the midday plan.",
      timestamp: "2026-03-17T12:30:00.000Z",
      metadata: { source: "cron", automationMode: "midday_action_mode" },
    };

    await coordinator.runRootTurn(request);

    expect(getCapturedUserPrompt()).toContain("Structured trading runtime context:");
    expect(getCapturedUserPrompt()).toContain("noonMonitorPacket");
    expect(getCapturedUserPrompt()).toContain("PLTR.US if breadth improves.");
    expect(runCommand).toHaveBeenCalledWith(
      "python",
      ["main.py", "--date", "2026-03-17", "--export-noon-monitor"],
      expect.any(Object),
    );
  });

  it("injects structured end-of-day packets into the eod workflow prompt", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-eod-context-"));
    await writeJson(dir, "2026-03-17/portfolio_state.json", {
      date: "2026-03-17",
      asOf: "2026-03-17T16:00:00.000Z",
      accountId: "paper",
      mode: "paper",
      cash: 25000,
      equity: 103000,
      buyingPower: 25000,
      positions: [],
      openOrders: [],
    });
    await writeJson(dir, "2026-03-17/trade_plans.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T09:00:00.000Z",
      entries: [{ symbol: "TSLA.US", action: "buy", thesis: "Momentum continuation." }],
    });
    await writeJson(dir, "2026-03-17/trade_execution_log.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T16:05:00.000Z",
      executions: [
        {
          symbol: "TSLA.US",
          side: "buy",
          quantity: 10,
          price: 210,
          executedAt: "2026-03-17T09:45:00.000Z",
          notes: "Chased slightly late.",
        },
      ],
    });
    await writeJson(dir, "2026-03-17/daily_pnl_log.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T16:10:00.000Z",
      realizedPnl: 0,
      unrealizedPnl: 250,
      totalPnl: 250,
      symbolBreakdown: [{ symbol: "TSLA.US", pnl: 250 }],
    });

    const { coordinator, getCapturedUserPrompt, runCommand } = await createCoordinator(dir);
    const request: UserRequest = {
      requestId: "req-eod",
      channel: "web",
      userId: "user-1",
      sessionId: "session-1",
      message: "Run the end-of-day attribution.",
      timestamp: "2026-03-17T16:15:00.000Z",
      metadata: { source: "cron", automationMode: "eod_attribution" },
    };

    await coordinator.runRootTurn(request);

    expect(getCapturedUserPrompt()).toContain("workflow:eod_attribution");
    expect(getCapturedUserPrompt()).toContain("tradeExecutionLog");
    expect(getCapturedUserPrompt()).toContain("dailyPnlLog");
    expect(getCapturedUserPrompt()).toContain("\"totalPnl\": 250");
    const commands = runCommand.mock.calls.map(
      (call) => {
        const args = call.at(1) as unknown;
        return `${String(call.at(0))} ${Array.isArray(args) ? (args as unknown[]).map(String).join(" ") : ""}`.trim();
      },
    );

    expect(commands).toEqual([
      "python main.py --date 2026-03-17 --export-portfolio-state",
      "python main.py --date 2026-03-17 --export-daily-pnl",
    ]);
  });

  it("records missing optional eod inputs instead of failing the workflow context build", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "stock-claw-eod-context-"));
    await writeJson(dir, "2026-03-17/portfolio_state.json", {
      date: "2026-03-17",
      asOf: "2026-03-17T16:00:00.000Z",
      accountId: "paper",
      mode: "paper",
      cash: 25000,
      equity: 103000,
      buyingPower: 25000,
      positions: [],
      openOrders: [],
    });
    await writeJson(dir, "2026-03-17/daily_pnl_log.json", {
      date: "2026-03-17",
      createdAt: "2026-03-17T16:10:00.000Z",
      realizedPnl: 0,
      unrealizedPnl: 250,
      totalPnl: 250,
      symbolBreakdown: [{ symbol: "TSLA.US", pnl: 250 }],
    });

    const { coordinator, getCapturedUserPrompt } = await createCoordinator(dir);
    const request: UserRequest = {
      requestId: "req-eod-missing",
      channel: "web",
      userId: "user-1",
      sessionId: "session-1",
      message: "Run the end-of-day attribution.",
      timestamp: "2026-03-17T16:15:00.000Z",
      metadata: { source: "cron", automationMode: "eod_attribution" },
    };

    await coordinator.runRootTurn(request);

    expect(getCapturedUserPrompt()).toContain("\"missingInputs\": [");
    expect(getCapturedUserPrompt()).toContain("trade_plans.json");
    expect(getCapturedUserPrompt()).toContain("trade_execution_log.json");
  });
});
