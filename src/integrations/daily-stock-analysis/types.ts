import type { RootWorkflowName } from "../../orchestrator/workflows.js";
import type { HoldingAction, Position } from "../../types.js";

export type DailyStockWorkflowName = Extract<
  RootWorkflowName,
  "holding_first_review" | "candidate_deep_analysis" | "midday_action_mode" | "eod_attribution"
>;

export interface DailyStockPortfolioState {
  date: string;
  asOf: string;
  accountId: string;
  mode: string;
  cash: number;
  equity: number | null;
  buyingPower: number | null;
  positions: Position[];
  openOrders: Array<Record<string, unknown>>;
}

export interface DailyStockHoldingReviewItem {
  symbol: string;
  verdict: HoldingAction;
  rationale: string;
  riskNotes: string[];
  suggestedPositionChange: string | null;
  invalidation: string | null;
}

export interface DailyStockHoldingReviewPacket {
  date: string;
  createdAt: string;
  summary: string;
  holdings: DailyStockHoldingReviewItem[];
}

export interface DailyStockCapitalAllocationGate {
  date: string;
  createdAt: string;
  allowNewPositions: boolean;
  posture: "offensive" | "neutral" | "defensive";
  maxNewRiskBudget: number | null;
  rationale: string;
  constraints: string[];
}

export interface DailyStockCandidatePool {
  date: string;
  createdAt: string;
  symbols: string[];
  notes: string[];
}

export interface DailyStockResearchPacket {
  date: string;
  createdAt: string;
  symbol: string;
  market: string;
  thesis: string;
  setup: string;
  risks: string[];
  invalidation: string;
  idealBuy: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
}

export interface DailyStockNoonMonitorPacket {
  date: string;
  createdAt: string;
  holdings: string[];
  focusList: string[];
  actionableCandidates: string[];
  notes: string[];
}

export interface DailyStockTradePlanEntry {
  symbol: string;
  action: "buy" | "watch" | "avoid";
  thesis: string | null;
}

export interface DailyStockTradePlans {
  date: string;
  createdAt: string;
  entries: DailyStockTradePlanEntry[];
}

export interface DailyStockTradeExecutionLogEntry {
  symbol: string;
  side: "buy" | "sell";
  quantity: number;
  price: number;
  executedAt: string;
  notes: string | null;
}

export interface DailyStockTradeExecutionLog {
  date: string;
  createdAt: string;
  executions: DailyStockTradeExecutionLogEntry[];
}

export interface DailyStockPnlBreakdownEntry {
  symbol: string;
  pnl: number;
}

export interface DailyStockDailyPnlLog {
  date: string;
  createdAt: string;
  realizedPnl: number;
  unrealizedPnl: number;
  totalPnl: number;
  symbolBreakdown: DailyStockPnlBreakdownEntry[];
}

export type TradingRuntimeWorkflowContext =
  | {
      kind: "holding_first_review";
      date: string;
      portfolioState: DailyStockPortfolioState;
      holdingReviewPacket: DailyStockHoldingReviewPacket;
      capitalAllocationGate: DailyStockCapitalAllocationGate;
      candidatePool: DailyStockCandidatePool | null;
      stockResearchPackets: DailyStockResearchPacket[];
    }
  | {
      kind: "candidate_deep_analysis";
      date: string;
      capitalAllocationGate: DailyStockCapitalAllocationGate | null;
      candidatePool: DailyStockCandidatePool;
      stockResearchPackets: DailyStockResearchPacket[];
    }
  | {
      kind: "midday_action_mode";
      date: string;
      noonMonitorPacket: DailyStockNoonMonitorPacket;
    }
  | {
      kind: "eod_attribution";
      date: string;
      portfolioState: DailyStockPortfolioState;
      tradePlans: DailyStockTradePlans | null;
      tradeExecutionLog: DailyStockTradeExecutionLog | null;
      dailyPnlLog: DailyStockDailyPnlLog;
      missingInputs: string[];
    };
