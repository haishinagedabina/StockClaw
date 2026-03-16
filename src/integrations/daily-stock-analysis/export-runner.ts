import { runLocalProgram, tokenizeCommand } from "../../tools/support.js";
import { normalizeTradingDateKey } from "./date-key.js";
import type { DailyStockWorkflowName } from "./types.js";

export type DailyStockExportKind =
  | "portfolio_state"
  | "holding_review"
  | "capital_gate"
  | "candidate_pool"
  | "noon_monitor"
  | "daily_pnl";

export interface DailyStockAnalysisExportRunnerOptions {
  commandPrefix: string;
  cwd?: string;
  timeoutMs?: number;
}

type ProgramRunner = typeof runLocalProgram;

const EXPORT_COMMANDS: Record<DailyStockExportKind, string> = {
  portfolio_state: "--export-portfolio-state",
  holding_review: "--export-holding-review",
  capital_gate: "--export-capital-gate",
  candidate_pool: "--screening --export-candidate-pool",
  noon_monitor: "--export-noon-monitor",
  daily_pnl: "--export-daily-pnl",
};

export class DailyStockAnalysisExportRunner {
  constructor(
    private readonly options: DailyStockAnalysisExportRunnerOptions,
    private readonly runCommand: ProgramRunner = runLocalProgram,
  ) {}

  async prepareWorkflow(workflowName: DailyStockWorkflowName, dateKey: string): Promise<void> {
    if (workflowName === "holding_first_review") {
      await this.runExport("portfolio_state", dateKey);
      await this.runExport("holding_review", dateKey);
      await this.runExport("capital_gate", dateKey);
      return;
    }
    if (workflowName === "candidate_deep_analysis") {
      await this.runExport("candidate_pool", dateKey);
      return;
    }
    if (workflowName === "midday_action_mode") {
      await this.runExport("noon_monitor", dateKey);
      return;
    }
    if (workflowName === "eod_attribution") {
      await this.runExport("portfolio_state", dateKey);
      await this.runExport("daily_pnl", dateKey);
    }
  }

  async runExport(kind: DailyStockExportKind, dateKey: string): Promise<void> {
    const normalizedDateKey = normalizeTradingDateKey(dateKey);
    const prefixTokens = tokenizeCommand(this.options.commandPrefix);
    if (prefixTokens.length === 0) {
      throw new Error("daily_stock_analysis export command prefix is empty.");
    }
    const [executable, ...baseArgs] = prefixTokens;
    const args = [...baseArgs, "--date", normalizedDateKey, ...tokenizeCommand(EXPORT_COMMANDS[kind])];
    let result;
    try {
      result = await this.runCommand(executable, args, {
        cwd: this.options.cwd,
        timeoutMs: this.options.timeoutMs ?? 120000,
      });
    } catch (error) {
      throw new Error(
        `daily_stock_analysis export '${kind}' failed for trading date '${normalizedDateKey}' in '${this.options.cwd ?? process.cwd()}': ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (result.exitCode !== 0) {
      throw new Error(
        `daily_stock_analysis export '${kind}' failed for trading date '${normalizedDateKey}' with exit code ${result.exitCode}: ${result.stderr || result.stdout || "unknown error"}`,
      );
    }
  }
}
