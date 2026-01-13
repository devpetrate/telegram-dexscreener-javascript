import { config } from "../config/config.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("FORMATTER");

/**
 * Message Formatter Service
 * Formats data into Telegram messages
 */
export class MessageFormatter {
  /**
   * Format price with appropriate decimal places
   * @param {number} priceUsd - Price in USD
   * @returns {string} Formatted price string
   */
  static formatPrice(priceUsd) {
    if (priceUsd === 0) {
      return "$0.00";
    }

    if (priceUsd < 0.001) {
      // For very small prices: use many decimals, strip trailing zeros
      let priceStr = `$${priceUsd.toFixed(8)}`;
      priceStr = priceStr.replace(/0+$/, "").replace(/\.$/, "");

      // Add subscript for extremely small numbers
      if (priceUsd < 0.000001) {
        try {
          const priceStrScientific = priceUsd.toExponential();
          if (priceStrScientific.includes("e-")) {
            const exp = parseInt(priceStrScientific.split("e-")[1]);
            if (exp > 6) {
              const baseNum = priceUsd * Math.pow(10, exp);
              const zeros = "₀".repeat(exp - 1);
              return `$0.${zeros}${baseNum.toFixed(Math.min(6, exp))}`.replace(
                "0.",
                ""
              );
            }
          }
        } catch (e) {
          // Fall through to return priceStr
        }
      }
      return priceStr;
    }

    if (priceUsd < 1) {
      return `$${priceUsd.toFixed(6)}`.replace(/0+$/, "").replace(/\.$/, "");
    }

    return `$${priceUsd.toFixed(4)}`.replace(/0+$/, "").replace(/\.$/, "");
  }

  /**
   * Format token age from creation timestamp
   * @param {number} pairCreatedAt - Unix timestamp in milliseconds
   * @returns {string} Formatted age string
   */
  static formatAge(pairCreatedAt) {
    if (!pairCreatedAt) {
      return "N/A";
    }

    try {
      const createdTime = new Date(pairCreatedAt);
      const now = new Date();
      const diffMs = now - createdTime;
      const diffSeconds = Math.floor(diffMs / 1000);

      const days = Math.floor(diffSeconds / 86400);
      const hours = Math.floor((diffSeconds % 86400) / 3600);
      const minutes = Math.floor((diffSeconds % 3600) / 60);

      if (days > 0) {
        return `${days}d ${hours}h`;
      }
      if (hours > 0) {
        return `${hours}h ${minutes}m`;
      }
      if (minutes > 0) {
        return `${minutes}m`;
      }
      return "<1m";
    } catch (e) {
      return "N/A";
    }
  }

  /**
   * Format large numbers with commas
   * @param {number} num - Number to format
   * @returns {string} Formatted number string
   */
  static formatNumber(num) {
    return num.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  /**
   * Determine platform name from DEX ID
   * @param {string} dexId - DEX identifier
   * @returns {string} Platform name with emoji
   */
  static getPlatformName(dexId) {
    if (!dexId) return "Unknown";

    const dexIdLower = dexId.toLowerCase();

    if (dexIdLower.includes("pump")) {
      return "Pump.fun 🔗 SOL";
    } else if (dexIdLower.includes("raydium")) {
      return "Raydium 🔗 SOL";
    } else if (dexIdLower.includes("orca")) {
      return "Orca 🔗 SOL";
    } else if (dexIdLower.includes("jupiter")) {
      return "Jupiter 🔗 SOL";
    } else {
      return dexId.charAt(0).toUpperCase() + dexId.slice(1);
    }
  }

  /**
   * Format boost message for Telegram
   * @param {Object} boostData - Boost information
   * @param {Object|null} tokenData - Token details
   * @returns {string|null} Formatted message or null on error
   */
  static formatBoostMessage(boostData, tokenData = null) {
    try {
      const tokenAddress = boostData.tokenAddress || "Unknown";
      const amount = boostData.amount || 0;
      const totalAmount = boostData.totalAmount || amount;

      // Default values
      let tokenName = "N/A";
      let tokenSymbol = "N/A";
      let priceUsd = 0;
      let marketCap = 0;
      let liquidityUsd = 0;
      let age = "N/A";
      let platform = "Pump.fun 🔗 SOL";

      let buys5m = 0,
        sells5m = 0,
        buys24h = 0,
        sells24h = 0;

      // Extract token data if available
      if (tokenData) {
        const baseToken = tokenData.baseToken || {};
        tokenName = baseToken.name || "N/A";
        tokenSymbol = baseToken.symbol || "N/A";

        priceUsd = parseFloat(tokenData.priceUsd || 0);
        marketCap = parseFloat(tokenData.marketCap || 0);
        const liquidity = tokenData.liquidity || {};
        liquidityUsd = parseFloat(liquidity.usd || 0);

        // Transaction data
        const txns = tokenData.txns || {};
        buys5m = txns.m5?.buys || 0;
        sells5m = txns.m5?.sells || 0;
        buys24h = txns.h24?.buys || 0;
        sells24h = txns.h24?.sells || 0;

        // Age and platform
        age = this.formatAge(tokenData.pairCreatedAt);
        platform = this.getPlatformName(tokenData.dexId);
      }

      // Format values
      const priceStr = this.formatPrice(priceUsd);
      const marketCapStr = this.formatNumber(marketCap);
      const liquidityStr = this.formatNumber(liquidityUsd);

      // Calculate liquidity percentage
      let liquidityPercentage = 0;
      if (marketCap > 0 && liquidityUsd > 0) {
        liquidityPercentage = (liquidityUsd / marketCap) * 100;
      }

      // DexScreener URL
      const dexscreenerUrl = `https://dexscreener.com/${config.scanner.targetChain}/${tokenAddress}`;

      // Boost display
      const boostDisplay =
        totalAmount > amount
          ? `${amount}⚡ (Total: ${totalAmount}⚡)`
          : `${amount}⚡`;

      // Build message
      const message = `
🚨 **DETECTED Boost ${boostDisplay}**

**Token:** ${tokenName} ($${tokenSymbol})
**CA:** \`${tokenAddress}\`
**Platform:** ${platform}

📊 **Market Data**
• **Age:** ${age}
• **Market Cap:** $${marketCapStr}
• **Price:** ${priceStr}
• **Liquidity:** $${liquidityStr} (${liquidityPercentage.toFixed(1)}%)

📈 **Transactions**
• **5m:** ${buys5m} buys | ${sells5m} sells
• **24h:** ${buys24h} buys | ${sells24h} sells

🔗 [View on DexScreener](${dexscreenerUrl})
`;

      return message.trim();
    } catch (error) {
      logger.error("Error formatting message", error);
      return null;
    }
  }

  /**
   * Format startup message
   * @returns {string} Startup message
   */
  static formatStartupMessage() {
    const boostAmountsStr = config.scanner.boostAmounts
      .map((a) => `${a}⚡`)
      .join(", ");

    return `
🤖 **DexScreener Boost Bot Started!**

**Monitoring:** ${boostAmountsStr}
**Chain:** ${config.scanner.targetChain.toUpperCase()}
**Scan Interval:** ${config.scanner.interval} seconds

Standing by for boost purchases... ⚡
`.trim();
  }

  /**
   * Format shutdown message
   * @param {Object} stats - Bot statistics
   * @returns {string} Shutdown message
   */
  static formatShutdownMessage(stats) {
    const { scanCount, totalAlerts, totalFiltered, boostStats, filteredStats } =
      stats;

    const boostBreakdown = Object.entries(boostStats)
      .map(([amount, count]) => `  • ${amount}⚡: ${count} alerts`)
      .join("\n");

    const filteredBreakdown = Object.entries(filteredStats || {})
      .map(([amount, count]) => `  • ${amount}⚡: ${count} filtered`)
      .join("\n");

    return `
🤖 **DexScreener Boost Bot Stopped**

**Final Statistics:**
• Total scans: ${scanCount}
• Total alerts sent: ${totalAlerts}
• Total filtered: ${totalFiltered || 0}

**Alerts Sent:**
${boostBreakdown}

**Tokens Filtered:**
${filteredBreakdown}

Bot has been shut down. 👋
`.trim();
  }
}
