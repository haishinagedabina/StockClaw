import type { RootWorkflowName } from "../../orchestrator/workflows.js";
import { isMissingRuntimeArtifactError, normalizeTradingDateKey } from "./date-key.js";
import type { DailyStockAnalysisProvider } from "./provider.js";
import { DailyStockAnalysisExportRunner } from "./export-runner.js";
import type { TradingRuntimeWorkflowContext } from "./types.js";

export class TradingRuntimeExchangeService {
  constructor(
    private readonly provider: DailyStockAnalysisProvider,
    private readonly exportRunner: DailyStockAnalysisExportRunner | null = null,
  ) {}

  async buildWorkflowContext(
    workflowName: RootWorkflowName,
    dateKey: string,
  ): Promise<TradingRuntimeWorkflowContext | null> {
    const normalizedDateKey = normalizeTradingDateKey(dateKey);
    if (workflowName === "holding_first_review") {
      await this.exportRunner?.prepareWorkflow("holding_first_review", normalizedDateKey);
      const portfolioState = await this.provider.loadPortfolioState(normalizedDateKey);
      const holdingReviewPacket = await this.provider.loadHoldingReviewPacket(normalizedDateKey);
      const capitalAllocationGate = await this.provider.loadCapitalAllocationGate(normalizedDateKey);
      if (!capitalAllocationGate.allowNewPositions) {
        return {
          kind: "holding_first_review",
          date: normalizedDateKey,
          portfolioState,
          holdingReviewPacket,
          capitalAllocationGate,
          candidatePool: null,
          stockResearchPackets: [],
        };
      }
      await this.exportRunner?.runExport("candidate_pool", normalizedDateKey);
      return {
        kind: "holding_first_review",
        date: normalizedDateKey,
        portfolioState,
        holdingReviewPacket,
        capitalAllocationGate,
        candidatePool: await this.provider.loadCandidatePool(normalizedDateKey),
        stockResearchPackets: await this.provider.loadStockResearchPackets(normalizedDateKey),
      };
    }

    if (workflowName === "candidate_deep_analysis") {
      await this.exportRunner?.prepareWorkflow("candidate_deep_analysis", normalizedDateKey);
      let capitalAllocationGate = null;
      try {
        capitalAllocationGate = await this.provider.loadCapitalAllocationGate(normalizedDateKey);
      } catch (error) {
        if (!isMissingRuntimeArtifactError(error)) {
          throw error;
        }
        capitalAllocationGate = null;
      }
      return {
        kind: "candidate_deep_analysis",
        date: normalizedDateKey,
        capitalAllocationGate,
        candidatePool: await this.provider.loadCandidatePool(normalizedDateKey),
        stockResearchPackets: await this.provider.loadStockResearchPackets(normalizedDateKey),
      };
    }

    if (workflowName === "midday_action_mode") {
      await this.exportRunner?.prepareWorkflow("midday_action_mode", normalizedDateKey);
      return {
        kind: "midday_action_mode",
        date: normalizedDateKey,
        noonMonitorPacket: await this.provider.loadNoonMonitorPacket(normalizedDateKey),
      };
    }

    if (workflowName === "eod_attribution") {
      await this.exportRunner?.prepareWorkflow("eod_attribution", normalizedDateKey);
      const missingInputs: string[] = [];
      const tradePlans = await loadOptionalRuntimeInput(
        () => this.provider.loadTradePlans(normalizedDateKey),
        "trade_plans.json",
        missingInputs,
      );
      const tradeExecutionLog = await loadOptionalRuntimeInput(
        () => this.provider.loadTradeExecutionLog(normalizedDateKey),
        "trade_execution_log.json",
        missingInputs,
      );
      return {
        kind: "eod_attribution",
        date: normalizedDateKey,
        portfolioState: await this.provider.loadPortfolioState(normalizedDateKey),
        tradePlans,
        tradeExecutionLog,
        dailyPnlLog: await this.provider.loadDailyPnlLog(normalizedDateKey),
        missingInputs,
      };
    }

    return null;
  }
}

export function inferTradingDateKey(
  timestamp: string,
  metadata: Record<string, unknown> = {},
): string {
  const explicitDate = typeof metadata.tradingDate === "string" && metadata.tradingDate.trim()
    ? metadata.tradingDate.trim()
    : null;
  if (explicitDate) {
    return normalizeTradingDateKey(explicitDate);
  }
  return normalizeTradingDateKey(timestamp.slice(0, 10));
}

export function renderWorkflowContext(context: TradingRuntimeWorkflowContext | null): string {
  if (!context) {
    return "";
  }
  return [
    "Structured trading runtime context:",
    JSON.stringify(context, null, 2),
    "",
    "Use this runtime payload as the source of truth for holdings, capital gates, candidate research, and PnL attribution.",
  ].join("\n");
}

export async function loadOptionalRuntimeInput<T>(
  loader: () => Promise<T>,
  label: string,
  missingInputs: string[],
): Promise<T | null> {
  try {
    return await loader();
  } catch (error) {
    if (!isMissingRuntimeArtifactError(error)) {
      throw error;
    }
    missingInputs.push(label);
    return null;
  }
}
