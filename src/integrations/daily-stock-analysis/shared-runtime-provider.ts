import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";

import type { DailyStockAnalysisProvider } from "./provider.js";
import { normalizeTradingDateKey } from "./date-key.js";
import {
  parseCandidatePool,
  parseCapitalAllocationGate,
  parseDailyPnlLog,
  parseHoldingReviewPacket,
  parseNoonMonitorPacket,
  parsePortfolioState,
  parseResearchPacket,
  parseTradeExecutionLog,
  parseTradePlans,
} from "./parsers.js";

export class SharedRuntimeProvider implements DailyStockAnalysisProvider {
  constructor(private readonly root: string) {}

  async loadPortfolioState(dateKey: string) {
    return parsePortfolioState(await this.readJson(dateKey, "portfolio_state.json"));
  }

  async loadHoldingReviewPacket(dateKey: string) {
    return parseHoldingReviewPacket(await this.readJson(dateKey, "holding_review_packet.json"));
  }

  async loadCapitalAllocationGate(dateKey: string) {
    return parseCapitalAllocationGate(await this.readJson(dateKey, "capital_allocation_gate.json"));
  }

  async loadCandidatePool(dateKey: string) {
    return parseCandidatePool(await this.readJson(dateKey, "candidate_pool.json"));
  }

  async loadStockResearchPackets(dateKey: string) {
    const directory = this.resolveDatePath(dateKey, "stock_research_packets");
    await access(directory).catch(() => {
      throw new Error(`Missing stock_research_packets directory for trading date '${dateKey}'.`);
    });
    const entries = (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .sort((left, right) => left.name.localeCompare(right.name));
    return Promise.all(entries.map(async (entry) => parseResearchPacket(await this.readJsonFile(path.join(directory, entry.name)))));
  }

  async loadNoonMonitorPacket(dateKey: string) {
    return parseNoonMonitorPacket(await this.readJson(dateKey, "noon_monitor_packet.json"));
  }

  async loadTradePlans(dateKey: string) {
    return parseTradePlans(await this.readJson(dateKey, "trade_plans.json"));
  }

  async loadTradeExecutionLog(dateKey: string) {
    return parseTradeExecutionLog(await this.readJson(dateKey, "trade_execution_log.json"));
  }

  async loadDailyPnlLog(dateKey: string) {
    return parseDailyPnlLog(await this.readJson(dateKey, "daily_pnl_log.json"));
  }

  private async readJson(dateKey: string, fileName: string): Promise<unknown> {
    const target = this.resolveDatePath(dateKey, fileName);
    await access(target).catch(() => {
      throw new Error(`Missing shared runtime file '${fileName}' for trading date '${dateKey}'.`);
    });
    return this.readJsonFile(target);
  }

  private resolveDatePath(dateKey: string, ...parts: string[]): string {
    const normalizedDateKey = normalizeTradingDateKey(dateKey);
    const root = path.resolve(this.root);
    const target = path.resolve(root, normalizedDateKey, ...parts);
    const rootWithSeparator = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
    if (target !== root && !target.startsWith(rootWithSeparator)) {
      throw new Error(`Resolved shared runtime path escapes the configured root for trading date '${dateKey}'.`);
    }
    return target;
  }

  private async readJsonFile(target: string): Promise<unknown> {
    try {
      return JSON.parse(await readFile(target, "utf8"));
    } catch (error) {
      throw new Error(
        `Failed to parse shared runtime JSON at '${target}': ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
