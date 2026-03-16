import type {
  DailyStockCandidatePool,
  DailyStockCapitalAllocationGate,
  DailyStockDailyPnlLog,
  DailyStockHoldingReviewItem,
  DailyStockHoldingReviewPacket,
  DailyStockNoonMonitorPacket,
  DailyStockPortfolioState,
  DailyStockResearchPacket,
  DailyStockTradeExecutionLog,
  DailyStockTradeExecutionLogEntry,
  DailyStockTradePlans,
} from "./types.js";

import type { HoldingAction, Position } from "../../types.js";

export function parsePortfolioState(value: unknown): DailyStockPortfolioState {
  const object = asObject(value, "portfolio_state");
  return {
    date: readRequiredString(object, "date", "portfolio_state"),
    asOf: readRequiredString(object, "asOf", "portfolio_state"),
    accountId: readRequiredString(object, "accountId", "portfolio_state"),
    mode: readRequiredString(object, "mode", "portfolio_state"),
    cash: readRequiredNumber(object, "cash", "portfolio_state"),
    equity: readNullableNumber(object, "equity", "portfolio_state"),
    buyingPower: readNullableNumber(object, "buyingPower", "portfolio_state"),
    positions: readPositions(object.positions),
    openOrders: readRecordArray(object.openOrders),
  };
}

export function parseHoldingReviewPacket(value: unknown): DailyStockHoldingReviewPacket {
  const object = asObject(value, "holding_review_packet");
  return {
    date: readRequiredString(object, "date", "holding_review_packet"),
    createdAt: readRequiredString(object, "createdAt", "holding_review_packet"),
    summary: readRequiredString(object, "summary", "holding_review_packet"),
    holdings: readArray(object.holdings, "holding_review_packet.holdings").map((item, index) =>
      parseHoldingReviewItem(item, `holding_review_packet.holdings[${index}]`),
    ),
  };
}

export function parseCapitalAllocationGate(value: unknown): DailyStockCapitalAllocationGate {
  const object = asObject(value, "capital_allocation_gate");
  return {
    date: readRequiredString(object, "date", "capital_allocation_gate"),
    createdAt: readRequiredString(object, "createdAt", "capital_allocation_gate"),
    allowNewPositions: readRequiredBoolean(object, "allowNewPositions", "capital_allocation_gate"),
    posture: readAllowedString(
      object,
      "posture",
      ["offensive", "neutral", "defensive"],
      "capital_allocation_gate",
    ) as DailyStockCapitalAllocationGate["posture"],
    maxNewRiskBudget: readNullableNumber(object, "maxNewRiskBudget", "capital_allocation_gate"),
    rationale: readRequiredString(object, "rationale", "capital_allocation_gate"),
    constraints: readStringArray(object.constraints, "capital_allocation_gate.constraints"),
  };
}

export function parseCandidatePool(value: unknown): DailyStockCandidatePool {
  const object = asObject(value, "candidate_pool");
  return {
    date: readRequiredString(object, "date", "candidate_pool"),
    createdAt: readRequiredString(object, "createdAt", "candidate_pool"),
    symbols: readStringArray(object.symbols, "candidate_pool.symbols"),
    notes: readStringArray(object.notes, "candidate_pool.notes"),
  };
}

export function parseResearchPacket(value: unknown): DailyStockResearchPacket {
  const object = asObject(value, "stock_research_packet");
  return {
    date: readRequiredString(object, "date", "stock_research_packet"),
    createdAt: readRequiredString(object, "createdAt", "stock_research_packet"),
    symbol: readRequiredString(object, "symbol", "stock_research_packet"),
    market: readRequiredString(object, "market", "stock_research_packet"),
    thesis: readRequiredString(object, "thesis", "stock_research_packet"),
    setup: readRequiredString(object, "setup", "stock_research_packet"),
    risks: readStringArray(object.risks, "stock_research_packet.risks"),
    invalidation: readRequiredString(object, "invalidation", "stock_research_packet"),
    idealBuy: readNullableNumber(object, "idealBuy", "stock_research_packet"),
    stopLoss: readNullableNumber(object, "stopLoss", "stock_research_packet"),
    takeProfit: readNullableNumber(object, "takeProfit", "stock_research_packet"),
  };
}

export function parseNoonMonitorPacket(value: unknown): DailyStockNoonMonitorPacket {
  const object = asObject(value, "noon_monitor_packet");
  return {
    date: readRequiredString(object, "date", "noon_monitor_packet"),
    createdAt: readRequiredString(object, "createdAt", "noon_monitor_packet"),
    holdings: readStringArray(object.holdings, "noon_monitor_packet.holdings"),
    focusList: readStringArray(object.focusList, "noon_monitor_packet.focusList"),
    actionableCandidates: readStringArray(
      object.actionableCandidates,
      "noon_monitor_packet.actionableCandidates",
    ),
    notes: readStringArray(object.notes, "noon_monitor_packet.notes"),
  };
}

export function parseTradePlans(value: unknown): DailyStockTradePlans {
  const object = asObject(value, "trade_plans");
  return {
    date: readRequiredString(object, "date", "trade_plans"),
    createdAt: readRequiredString(object, "createdAt", "trade_plans"),
    entries: readArray(object.entries, "trade_plans.entries").map((entry, index) => {
      const typed = asObject(entry, `trade_plans.entries[${index}]`);
      return {
        symbol: readRequiredString(typed, "symbol", `trade_plans.entries[${index}]`),
        action: readAllowedString(
          typed,
          "action",
          ["buy", "watch", "avoid"],
          `trade_plans.entries[${index}]`,
        ) as DailyStockTradePlans["entries"][number]["action"],
        thesis: readNullableString(typed, "thesis", `trade_plans.entries[${index}]`),
      };
    }),
  };
}

export function parseTradeExecutionLog(value: unknown): DailyStockTradeExecutionLog {
  const object = asObject(value, "trade_execution_log");
  return {
    date: readRequiredString(object, "date", "trade_execution_log"),
    createdAt: readRequiredString(object, "createdAt", "trade_execution_log"),
    executions: readArray(object.executions, "trade_execution_log.executions").map((entry, index) =>
      parseTradeExecutionEntry(entry, `trade_execution_log.executions[${index}]`),
    ),
  };
}

export function parseDailyPnlLog(value: unknown): DailyStockDailyPnlLog {
  const object = asObject(value, "daily_pnl_log");
  return {
    date: readRequiredString(object, "date", "daily_pnl_log"),
    createdAt: readRequiredString(object, "createdAt", "daily_pnl_log"),
    realizedPnl: readRequiredNumber(object, "realizedPnl", "daily_pnl_log"),
    unrealizedPnl: readRequiredNumber(object, "unrealizedPnl", "daily_pnl_log"),
    totalPnl: readRequiredNumber(object, "totalPnl", "daily_pnl_log"),
    symbolBreakdown: readArray(object.symbolBreakdown, "daily_pnl_log.symbolBreakdown").map((entry, index) => {
      const typed = asObject(entry, `daily_pnl_log.symbolBreakdown[${index}]`);
      return {
        symbol: readRequiredString(typed, "symbol", `daily_pnl_log.symbolBreakdown[${index}]`),
        pnl: readRequiredNumber(typed, "pnl", `daily_pnl_log.symbolBreakdown[${index}]`),
      };
    }),
  };
}

function parseHoldingReviewItem(value: unknown, location: string): DailyStockHoldingReviewItem {
  const object = asObject(value, location);
  return {
    symbol: readRequiredString(object, "symbol", location),
    verdict: readAllowedString(
      object,
      "verdict",
      ["hold", "reduce", "add", "exit", "urgent_exit", "watch"],
      location,
    ) as HoldingAction,
    rationale: readRequiredString(object, "rationale", location),
    riskNotes: readStringArray(object.riskNotes, `${location}.riskNotes`),
    suggestedPositionChange: readNullableString(object, "suggestedPositionChange", location),
    invalidation: readNullableString(object, "invalidation", location),
  };
}

function parseTradeExecutionEntry(value: unknown, location: string): DailyStockTradeExecutionLogEntry {
  const object = asObject(value, location);
  return {
    symbol: readRequiredString(object, "symbol", location),
    side: readAllowedString(object, "side", ["buy", "sell"], location) as DailyStockTradeExecutionLogEntry["side"],
    quantity: readRequiredNumber(object, "quantity", location),
    price: readRequiredNumber(object, "price", location),
    executedAt: readRequiredString(object, "executedAt", location),
    notes: readNullableString(object, "notes", location),
  };
}

function readPositions(value: unknown): Position[] {
  return readArray(value, "portfolio_state.positions").map((entry, index) => {
    const typed = asObject(entry, `portfolio_state.positions[${index}]`);
    return {
      symbol: readRequiredString(typed, "symbol", `portfolio_state.positions[${index}]`),
      quantity: readRequiredNumber(typed, "quantity", `portfolio_state.positions[${index}]`),
      avgCost: readRequiredNumber(typed, "avgCost", `portfolio_state.positions[${index}]`),
      marketPrice: readNullableNumber(typed, "marketPrice", `portfolio_state.positions[${index}]`),
      marketValue: readNullableNumber(typed, "marketValue", `portfolio_state.positions[${index}]`),
      currency: readRequiredString(typed, "currency", `portfolio_state.positions[${index}]`),
    };
  });
}

function readRecordArray(value: unknown): Array<Record<string, unknown>> {
  return readArray(value, "openOrders").map((entry, index) => asObject(entry, `openOrders[${index}]`));
}

function asObject(value: unknown, location: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected ${location} to be an object.`);
  }
  return value as Record<string, unknown>;
}

function readArray(value: unknown, location: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`Expected ${location} to be an array.`);
  }
  return value;
}

function readRequiredString(value: Record<string, unknown>, key: string, location: string): string {
  const raw = value[key];
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error(`Expected ${location}.${key} to be a non-empty string.`);
  }
  return raw.trim();
}

function readNullableString(value: Record<string, unknown>, key: string, location: string): string | null {
  const raw = value[key];
  if (raw == null || raw === "") {
    return null;
  }
  if (typeof raw !== "string") {
    throw new Error(`Expected ${location}.${key} to be a string or null.`);
  }
  return raw.trim();
}

function readRequiredNumber(value: Record<string, unknown>, key: string, location: string): number {
  const raw = value[key];
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(`Expected ${location}.${key} to be a finite number.`);
  }
  return raw;
}

function readNullableNumber(value: Record<string, unknown>, key: string, location: string): number | null {
  const raw = value[key];
  if (raw == null || raw === "") {
    return null;
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(`Expected ${location}.${key} to be a finite number or null.`);
  }
  return raw;
}

function readRequiredBoolean(value: Record<string, unknown>, key: string, location: string): boolean {
  const raw = value[key];
  if (typeof raw !== "boolean") {
    throw new Error(`Expected ${location}.${key} to be a boolean.`);
  }
  return raw;
}

function readAllowedString(
  value: Record<string, unknown>,
  key: string,
  allowed: readonly string[],
  location: string,
): string {
  const raw = readRequiredString(value, key, location);
  if (!allowed.includes(raw)) {
    throw new Error(`Expected ${location}.${key} to be one of ${allowed.join(", ")}.`);
  }
  return raw;
}

function readStringArray(value: unknown, location: string): string[] {
  return readArray(value ?? [], location).map((entry, index) => {
    if (typeof entry !== "string") {
      throw new Error(`Expected ${location}[${index}] to be a string.`);
    }
    return entry;
  });
}
