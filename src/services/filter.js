import { getBoostFilter } from "../config/config.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("FILTER");

/**
 * Token Filter Service
 * Validates tokens against boost-specific criteria
 */
export class TokenFilter {
  /**
   * Check if token meets criteria for specific boost amount
   * @param {Object} tokenData - Token information from DexScreener
   * @param {number} boostAmount - Boost amount (10, 30, 50, 100, 500)
   * @returns {Object} { passed: boolean, reasons: string[] }
   */
  static validateToken(tokenData, boostAmount) {
    const filter = getBoostFilter(boostAmount);

    if (!filter) {
      logger.warn(
        `No filter configuration found for boost amount: ${boostAmount}`
      );
      return { passed: true, reasons: [] }; // Pass through if no filter
    }

    if (!tokenData) {
      return { passed: false, reasons: ["No token data available"] };
    }

    const failReasons = [];

    // Extract token data
    const marketCap = parseFloat(tokenData.marketCap || 0);
    const pairCreatedAt = tokenData.pairCreatedAt;
    const txns = tokenData.txns || {};
    const buys24h = txns.h24?.buys || 0;

    // 1. Market Cap Filter
    if (filter.marketCap) {
      const { min, max } = filter.marketCap;

      if (min && marketCap < min) {
        failReasons.push(
          `Market cap too low: $${this.formatNumber(
            marketCap
          )} < $${this.formatNumber(min)}`
        );
      }

      if (max && marketCap > max) {
        failReasons.push(
          `Market cap too high: $${this.formatNumber(
            marketCap
          )} > $${this.formatNumber(max)}`
        );
      }
    }

    // 2. Age Filter
    if (filter.age && pairCreatedAt) {
      const ageMs = Date.now() - pairCreatedAt;

      if (filter.age.min && ageMs < filter.age.min) {
        failReasons.push(
          `Token too new: ${this.formatAge(ageMs)} < ${this.formatAge(
            filter.age.min
          )}`
        );
      }

      if (filter.age.max && ageMs > filter.age.max) {
        failReasons.push(
          `Token too old: ${this.formatAge(ageMs)} > ${this.formatAge(
            filter.age.max
          )}`
        );
      }
    }

    // 3. 24h Buys Filter
    if (filter.transactions?.buys24h) {
      const { min } = filter.transactions.buys24h;

      if (min && buys24h < min) {
        failReasons.push(`24h buys too low: ${buys24h} < ${min}`);
      }
    }

    const passed = failReasons.length === 0;

    if (!passed) {
      const tokenSymbol = tokenData.baseToken?.symbol || "Unknown";
      logger.info(
        `Token ${tokenSymbol} failed boost ${boostAmount}⚡ filters:`
      );
      failReasons.forEach((reason) => logger.info(`  - ${reason}`));
    }

    return { passed, reasons: failReasons };
  }

  /**
   * Format number with commas
   * @param {number} num - Number to format
   * @returns {string}
   */
  static formatNumber(num) {
    return num.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  /**
   * Format age in milliseconds to human readable
   * @param {number} ms - Milliseconds
   * @returns {string}
   */
  static formatAge(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h`;
    }
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    if (minutes > 0) {
      return `${minutes}m`;
    }
    return `${seconds}s`;
  }

  /**
   * Get filter summary for a boost amount
   * @param {number} boostAmount - Boost amount
   * @returns {string} Human-readable filter summary
   */
  static getFilterSummary(boostAmount) {
    const filter = getBoostFilter(boostAmount);

    if (!filter) {
      return "No filters applied";
    }

    const parts = [];

    // Market cap
    if (filter.marketCap) {
      const { min, max } = filter.marketCap;
      if (min && max) {
        parts.push(`MC: $${this.formatNumber(min)}-$${this.formatNumber(max)}`);
      } else if (min) {
        parts.push(`MC: >$${this.formatNumber(min)}`);
      } else if (max) {
        parts.push(`MC: <$${this.formatNumber(max)}`);
      }
    }

    // Age
    if (filter.age) {
      const { min, max } = filter.age;
      if (min && max) {
        parts.push(`Age: ${this.formatAge(min)}-${this.formatAge(max)}`);
      } else if (max) {
        parts.push(`Age: <${this.formatAge(max)}`);
      } else if (min) {
        parts.push(`Age: >${this.formatAge(min)}`);
      }
    }

    // 24h buys
    if (filter.transactions?.buys24h?.min) {
      parts.push(`24h Buys: >${filter.transactions.buys24h.min}`);
    }

    return parts.join(", ");
  }

  /**
   * Get all filters summary
   * @returns {Object} All boost filters summary
   */
  static getAllFiltersSummary() {
    const summary = {};
    const boostAmounts = [10, 30, 50, 100, 500];

    for (const amount of boostAmounts) {
      summary[amount] = this.getFilterSummary(amount);
    }

    return summary;
  }
}
