import { describe, expect, it, vi } from "vitest";

import { DailyStockAnalysisExportRunner } from "../src/integrations/daily-stock-analysis/export-runner.js";

describe("DailyStockAnalysisExportRunner", () => {
  it("runs the required preopen exports in order", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const runner = new DailyStockAnalysisExportRunner(
      { commandPrefix: "python main.py", cwd: "E:/daily_stock_analysis" },
      runCommand,
    );

    await runner.prepareWorkflow("holding_first_review", "2026-03-17");

    const commands = runCommand.mock.calls.map(
      (call) => {
        const args = call.at(1) as unknown;
        return `${String(call.at(0))} ${Array.isArray(args) ? (args as unknown[]).map(String).join(" ") : ""}`.trim();
      },
    );

    expect(commands).toEqual([
      "python main.py --date 2026-03-17 --export-portfolio-state",
      "python main.py --date 2026-03-17 --export-holding-review",
      "python main.py --date 2026-03-17 --export-capital-gate",
    ]);
  });

  it("runs candidate screening export when requested", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const runner = new DailyStockAnalysisExportRunner(
      { commandPrefix: "python main.py", cwd: "E:/daily_stock_analysis" },
      runCommand,
    );

    await runner.runExport("candidate_pool", "2026-03-17");

    expect(runCommand).toHaveBeenCalledWith(
      "python",
      ["main.py", "--date", "2026-03-17", "--screening", "--export-candidate-pool"],
      { cwd: "E:/daily_stock_analysis", timeoutMs: 120000 },
    );
  });

  it("fails clearly when an export command exits with a non-zero code", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "boom", exitCode: 1 }));
    const runner = new DailyStockAnalysisExportRunner(
      { commandPrefix: "python main.py", cwd: "E:/daily_stock_analysis" },
      runCommand,
    );

    await expect(runner.runExport("daily_pnl", "2026-03-17")).rejects.toThrow(/daily_pnl/i);
  });

  it("rejects invalid trading dates before spawning a process", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const runner = new DailyStockAnalysisExportRunner(
      { commandPrefix: "python main.py", cwd: "E:/daily_stock_analysis" },
      runCommand,
    );

    await expect(runner.runExport("daily_pnl", "2026-03-17; rm -rf /")).rejects.toThrow(/invalid trading date/i);
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("adds export context when the command process fails before exit", async () => {
    const runCommand = vi.fn(async () => {
      throw new Error("spawn failed");
    });
    const runner = new DailyStockAnalysisExportRunner(
      { commandPrefix: "python main.py", cwd: "E:/daily_stock_analysis" },
      runCommand,
    );

    await expect(runner.runExport("daily_pnl", "2026-03-17")).rejects.toThrow(/2026-03-17/);
  });

  it("preserves backslashes inside quoted Windows command prefixes", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const runner = new DailyStockAnalysisExportRunner(
      {
        commandPrefix: "\"C:\\Program Files\\Python\\python.exe\" \"E:\\daily stock\\main.py\"",
        cwd: "E:/daily_stock_analysis",
      },
      runCommand,
    );

    await runner.runExport("portfolio_state", "2026-03-17");

    expect(runCommand).toHaveBeenCalledWith(
      "C:\\Program Files\\Python\\python.exe",
      ["E:\\daily stock\\main.py", "--date", "2026-03-17", "--export-portfolio-state"],
      { cwd: "E:/daily_stock_analysis", timeoutMs: 120000 },
    );
  });

  it("preserves UNC Windows command prefixes without collapsing the leading double backslash", async () => {
    const runCommand = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0 }));
    const runner = new DailyStockAnalysisExportRunner(
      {
        commandPrefix: "\"\\\\server\\share\\python.exe\" \"\\\\server\\share\\daily stock\\main.py\"",
        cwd: "E:/daily_stock_analysis",
      },
      runCommand,
    );

    await runner.runExport("portfolio_state", "2026-03-17");

    expect(runCommand).toHaveBeenCalledWith(
      "\\\\server\\share\\python.exe",
      ["\\\\server\\share\\daily stock\\main.py", "--date", "2026-03-17", "--export-portfolio-state"],
      { cwd: "E:/daily_stock_analysis", timeoutMs: 120000 },
    );
  });
});
