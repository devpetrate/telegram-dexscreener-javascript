import { Bot } from "grammy";
import { config } from "../config/config.js";
import { DexScreenerScanner } from "../services/scanner.js";
import { MessageFormatter } from "../services/formatter.js";
import { TokenFilter } from "../services/filter.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("BOT");

/**
 * Main Bot Class
 * Orchestrates scanning, processing, and alerting
 */
export class DexBoostBot {
  constructor() {
    this.bot = new Bot(config.telegram.botToken);
    this.scanner = new DexScreenerScanner();
    this.boostStats = {};
    this.filteredStats = {}; // Track filtered tokens

    // Initialize boost statistics
    for (const amount of config.scanner.boostAmounts) {
      this.boostStats[amount] = 0;
      this.filteredStats[amount] = 0;
    }

    // State tracking
    this.isRunning = false;
    this.isShuttingDown = false; // NEW: Prevent duplicate shutdowns
    this.scanCount = 0;
    this.totalAlerts = 0;
    this.totalFiltered = 0;

    logger.success("DexBoost Bot initialized");
    logger.info(
      `Monitoring boost amounts: ${config.scanner.boostAmounts.join(", ")}`
    );

    // Log filter configurations
    logger.info("Filter configurations:");
    const filterSummary = TokenFilter.getAllFiltersSummary();
    for (const [amount, summary] of Object.entries(filterSummary)) {
      logger.info(`  ${amount}⚡: ${summary}`);
    }
  }

  /**
   * Check if boost matches target criteria
   * @param {Object} boostData - Boost information
   * @returns {boolean} Whether boost should be processed
   */
  checkBoostCriteria(boostData) {
    const amount = boostData.amount || 0;
    return config.scanner.boostAmounts.includes(amount);
  }

  /**
   * Send alert message to Telegram
   * @param {string} message - Message to send
   * @returns {Promise<boolean>} Success status
   */
  async sendAlert(message) {
    try {
      await this.bot.api.sendMessage(config.telegram.chatId, message, {
        parse_mode: "Markdown",
        disable_web_page_preview: false,
      });
      return true;
    } catch (error) {
      logger.error(`Failed to send alert: ${error.message}`);
      return false;
    }
  }

  /**
   * Process a single boost alert
   * @param {Object} boost - Boost data
   * @returns {Promise<boolean>} Success status
   */
  async processBoost(boost) {
    try {
      const tokenAddress = boost.tokenAddress;
      const amount = boost.amount || 0;

      logger.info(`Processing ${amount}⚡ boost for ${tokenAddress}`);

      // Fetch token details with error handling
      let tokenData;
      try {
        tokenData = await this.scanner.getTokenDetails(tokenAddress);
      } catch (error) {
        logger.error(`Failed to fetch token details: ${error.message}`);
        return false;
      }

      if (!tokenData) {
        logger.warn(`No token data found for ${tokenAddress}`);
        return false;
      }

      // Apply filters based on boost amount
      const filterResult = TokenFilter.validateToken(tokenData, amount);

      if (!filterResult.passed) {
        this.filteredStats[amount]++;
        this.totalFiltered++;
        logger.info(`Token filtered out (${amount}⚡)`);
        return false;
      }

      // Format message
      const message = MessageFormatter.formatBoostMessage(boost, tokenData);

      if (!message) {
        logger.warn(`Could not format message for ${tokenAddress}`);
        return false;
      }

      // Send alert with retry logic
      let success = false;
      let attempts = 0;
      const maxAttempts = 3;

      while (!success && attempts < maxAttempts) {
        try {
          success = await this.sendAlert(message);
          if (success) {
            this.boostStats[amount]++;
            this.totalAlerts++;
            logger.success(
              `✅ Alert sent for ${amount}⚡ boost (passed filters)`
            );
            return true;
          }
        } catch (error) {
          attempts++;
          logger.error(
            `Alert send attempt ${attempts} failed: ${error.message}`
          );
          if (attempts < maxAttempts) {
            await this.sleep(2000); // Wait 2 seconds before retry
          }
        }
      }

      return false;
    } catch (error) {
      logger.error(`Error processing boost: ${error.message}`, error);
      return false;
    }
  }

  /**
   * Execute one scan cycle
   * @returns {Promise<number>} Number of alerts sent
   */
  async scanAndProcess() {
    logger.info("🔍 Scanning for new boosts...");

    // Fetch boosts from API
    const boosts = await this.scanner.getBoostedTokens();

    if (!boosts || boosts.length === 0) {
      logger.info("No new boosts found");
      return 0;
    }

    // Filter for target amounts
    const targetBoosts = boosts.filter((b) => this.checkBoostCriteria(b));

    if (targetBoosts.length === 0) {
      logger.info("No boosts matching target amounts");
      return 0;
    }

    logger.info(`Found ${targetBoosts.length} matching boost(s)`);

    // Process each boost
    let processedCount = 0;
    for (const boost of targetBoosts) {
      const success = await this.processBoost(boost);
      if (success) {
        processedCount++;
        await this.sleep(1000); // Brief pause between messages
      }
    }

    return processedCount;
  }

  /**
   * Sleep utility
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Send startup notification
   */
  async sendStartupMessage() {
    try {
      const message = MessageFormatter.formatStartupMessage();
      await this.bot.api.sendMessage(config.telegram.chatId, message, {
        parse_mode: "Markdown",
      });
      logger.success("Startup message sent");
    } catch (error) {
      logger.error(`Failed to send startup message: ${error.message}`);
    }
  }

  /**
   * Send shutdown notification
   */
  async sendShutdownMessage() {
    try {
      if (!this.isShuttingDown) {
        logger.warn("Shutdown message called but not shutting down - skipping");
        return;
      }

      const stats = {
        scanCount: this.scanCount,
        totalAlerts: this.totalAlerts,
        totalFiltered: this.totalFiltered,
        boostStats: this.boostStats,
        filteredStats: this.filteredStats,
      };

      const message = MessageFormatter.formatShutdownMessage(stats);
      await this.bot.api.sendMessage(config.telegram.chatId, message, {
        parse_mode: "Markdown",
      });
      logger.success("Shutdown message sent");
    } catch (error) {
      logger.error(`Failed to send shutdown message: ${error.message}`);
    }
  }

  /**
   * Main bot loop
   */
  async run() {
    logger.section("STARTING DEXSCREENER BOOST BOT");

    // Setup graceful shutdown handlers
    let shutdownInProgress = false;
    const shutdown = async () => {
      if (!shutdownInProgress && this.isRunning) {
        shutdownInProgress = true;
        logger.info("Shutdown signal received...");
        this.isShuttingDown = true;
        this.isRunning = false;
      }
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

    // Send startup notification
    try {
      await this.sendStartupMessage();
    } catch (error) {
      logger.error("Failed to send startup message", error);
      // Continue anyway
    }

    // Set running flag
    this.isRunning = true;

    try {
      // Main loop
      while (this.isRunning) {
        try {
          this.scanCount++;

          // Execute scan cycle
          const alertsSent = await this.scanAndProcess();

          // Log stats if alerts were sent or filtered
          if (alertsSent > 0 || this.totalFiltered > 0) {
            logger.info(
              `Scan #${this.scanCount}: ${alertsSent} alert(s) sent, ${this.totalFiltered} total filtered`
            );
            if (alertsSent > 0) {
              logger.info(`Total alerts: ${this.totalAlerts}`);
              logger.info(`Boost stats: ${JSON.stringify(this.boostStats)}`);
            }
          }

          // Periodic cache cleanup
          if (this.scanCount % config.cache.cleanupInterval === 0) {
            this.scanner.cleanupCache();
          }

          // Wait before next cycle (check isRunning more frequently)
          const checkInterval = 1000; // Check every second
          const iterations = config.scanner.interval;
          for (let i = 0; i < iterations && this.isRunning; i++) {
            await this.sleep(checkInterval);
          }
        } catch (scanError) {
          logger.error("Error in scan cycle:", scanError);
          // Wait a bit before retrying
          await this.sleep(5000);
        }
      }
    } catch (error) {
      logger.error("Fatal error in main loop", error);
    }

    // Only send shutdown message if we're actually shutting down
    if (this.isShuttingDown) {
      await this.sendShutdownMessage();
      logger.section("BOT STOPPED GRACEFULLY");
    } else {
      logger.warn("Bot loop exited without shutdown signal");
    }
  }

  /**
   * Get current bot statistics
   * @returns {Object} Bot statistics
   */
  getStats() {
    return {
      scanCount: this.scanCount,
      totalAlerts: this.totalAlerts,
      totalFiltered: this.totalFiltered,
      boostStats: this.boostStats,
      filteredStats: this.filteredStats,
      scannerStats: this.scanner.getStats(),
    };
  }
}
