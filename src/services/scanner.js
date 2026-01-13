import axios from "axios";
import { config } from "../config/config.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("SCANNER");

/**
 * DexScreener Scanner Service
 * Handles API communication with DexScreener
 */
export class DexScreenerScanner {
  constructor() {
    this.seenBoostIds = new Set();
    this.axiosInstance = axios.create({
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
      },
      timeout: config.api.timeout,
    });

    logger.info("Scanner initialized");
  }

  /**
   * Fetch boosted tokens from DexScreener API
   * @returns {Promise<Array>} Array of boost objects
   */
  async getBoostedTokens() {
    try {
      const response = await this.axiosInstance.get(config.api.boostUrl);
      const data = response.data;

      // Normalize the response format to a list of boosts
      let boosts = [];
      if (Array.isArray(data)) {
        boosts = data;
      } else if (data && data.boosts) {
        boosts = data.boosts;
      } else {
        logger.warn(`Unexpected API response format: ${typeof data}`);
        return [];
      }

      // Filter for target chain and deduplicate
      const filteredBoosts = [];
      for (const boost of boosts) {
        const chainId = (boost.chainId || "").toLowerCase();

        // Only process our target chain
        if (chainId !== config.scanner.targetChain) {
          continue;
        }

        // Create unique identifier for this boost
        const tokenAddress = boost.tokenAddress || "";
        const amount = boost.amount || 0;
        const totalAmount = boost.totalAmount || 0;
        const boostId = `${tokenAddress}_${amount}_${totalAmount}`;

        // Skip if already seen
        if (this.seenBoostIds.has(boostId)) {
          continue;
        }

        filteredBoosts.push(boost);
        this.seenBoostIds.add(boostId);
      }

      if (filteredBoosts.length > 0) {
        logger.success(
          `Found ${filteredBoosts.length} new ${config.scanner.targetChain} boost(s)`
        );
      }

      return filteredBoosts;
    } catch (error) {
      logger.error(`Error fetching boosts: ${error.message}`);
      return [];
    }
  }

  /**
   * Get detailed token information from DexScreener
   * @param {string} tokenAddress - Token contract address
   * @returns {Promise<Object|null>} Token data or null
   */
  async getTokenDetails(tokenAddress) {
    try {
      // Try search endpoint first
      const searchUrl = `${config.api.searchUrl}?q=${tokenAddress}`;
      let response = await this.axiosInstance.get(searchUrl, { timeout: 5000 });

      if (response.status === 200 && response.data) {
        const pairs = this.filterAndSortPairs(response.data.pairs);
        if (pairs.length > 0) {
          return pairs[0];
        }
      }

      // Fallback to token-specific endpoint
      const tokenUrl = `${config.api.tokenUrl}/tokens/${tokenAddress}`;
      response = await this.axiosInstance.get(tokenUrl, { timeout: 5000 });

      if (response.status === 200 && response.data) {
        const pairs = this.filterAndSortPairs(response.data.pairs);
        if (pairs.length > 0) {
          return pairs[0];
        }
      }

      logger.warn(`No token details found for ${tokenAddress}`);
      return null;
    } catch (error) {
      logger.error(
        `Error fetching token details for ${tokenAddress}: ${error.message}`
      );
      return null;
    }
  }

  /**
   * Filter pairs by target chain and sort by liquidity
   * @param {Array} pairs - Array of pair objects
   * @returns {Array} Filtered and sorted pairs
   */
  filterAndSortPairs(pairs) {
    if (!pairs || pairs.length === 0) {
      return [];
    }

    const filtered = pairs.filter(
      (pair) =>
        (pair.chainId || "").toLowerCase() === config.scanner.targetChain
    );

    // Sort by liquidity (highest first)
    filtered.sort((a, b) => {
      const liquidityA = parseFloat(a.liquidity?.usd || 0);
      const liquidityB = parseFloat(b.liquidity?.usd || 0);
      return liquidityB - liquidityA;
    });

    return filtered;
  }

  /**
   * Clean up old boost IDs to prevent memory leaks
   * @param {number} maxSize - Maximum number of IDs to keep
   */
  cleanupCache(maxSize = config.cache.maxSize) {
    if (this.seenBoostIds.size > maxSize) {
      const idsArray = Array.from(this.seenBoostIds);
      this.seenBoostIds = new Set(idsArray.slice(-maxSize));
      logger.info(
        `Cache cleaned. Now tracking ${this.seenBoostIds.size} boost IDs`
      );
    }
  }

  /**
   * Get scanner statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    return {
      trackedBoosts: this.seenBoostIds.size,
      targetChain: config.scanner.targetChain,
      monitoredAmounts: config.scanner.boostAmounts,
    };
  }
}
