import type {
  DailyStockCandidatePool,
  DailyStockCapitalAllocationGate,
  DailyStockDailyPnlLog,
  DailyStockHoldingReviewPacket,
  DailyStockNoonMonitorPacket,
  DailyStockPortfolioState,
  DailyStockResearchPacket,
  DailyStockTradeExecutionLog,
  DailyStockTradePlans,
} from "./types.js";

export interface DailyStockAnalysisProvider {
  loadPortfolioState(dateKey: string): Promise<DailyStockPortfolioState>;
  loadHoldingReviewPacket(dateKey: string): Promise<DailyStockHoldingReviewPacket>;
  loadCapitalAllocationGate(dateKey: string): Promise<DailyStockCapitalAllocationGate>;
  loadCandidatePool(dateKey: string): Promise<DailyStockCandidatePool>;
  loadStockResearchPackets(dateKey: string): Promise<DailyStockResearchPacket[]>;
  loadNoonMonitorPacket(dateKey: string): Promise<DailyStockNoonMonitorPacket>;
  loadTradePlans(dateKey: string): Promise<DailyStockTradePlans>;
  loadTradeExecutionLog(dateKey: string): Promise<DailyStockTradeExecutionLog>;
  loadDailyPnlLog(dateKey: string): Promise<DailyStockDailyPnlLog>;
}
