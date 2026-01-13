#!/usr/bin/env node

/**
 * DexScreener Boost Bot
 * Main entry point
 */

import { DexBoostBot } from "./src/bot/bot.js";
import { config, validateConfig } from "./src/config/config.js";
import { createLogger } from "./src/utils/logger.js";

const logger = createLogger("MAIN");

/**
 * Main function
 */
async function main() {
  try {
    // Print banner
    console.log("=".repeat(70));
    console.log("🤖  DEXSCREENER BOOST BOT");
    console.log("=".repeat(70));
    console.log(`📡  Chain: ${config.scanner.targetChain.toUpperCase()}`);
    console.log(`⚡  Monitoring: ${config.scanner.boostAmounts.join(", ")}`);
    console.log(`⏱️   Scan Interval: ${config.scanner.interval} seconds`);
    console.log("=".repeat(70));
    console.log("🚀  Starting bot... (Press Ctrl+C to stop)");
    console.log("=".repeat(70));
    console.log("");

    // Validate configuration
    validateConfig();
    logger.success("Configuration validated");

    // Initialize and run bot
    const bot = new DexBoostBot();
    await bot.run();
  } catch (error) {
    logger.error("Fatal error", error);
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise);
  logger.error("Reason:", reason);
});

// Handle uncaught exceptions
process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception:", error);
  process.exit(1);
});

// Run the bot
main().catch((error) => {
  logger.error("Failed to start bot", error);
  process.exit(1);
});
