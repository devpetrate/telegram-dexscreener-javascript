import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from root .env
dotenv.config({ path: join(__dirname, "../../.env") });

/**
 * Application Configuration
 * Centralized configuration for the entire bot
 */
export const config = {
  // Telegram Configuration
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
  },

  // Scan Configuration
  scanner: {
    interval: 10, // seconds between scans
    boostAmounts: [500, 100, 50, 30, 10], // boost amounts to monitor
    targetChain: "solana",
  },

  // Boost Filters Configuration
  // Each boost amount has its own filter criteria
  boostFilters: {
    10: {
      marketCap: {
        min: 100000, // $100k
        max: 200000, // $200k
      },
      age: {
        max: 3 * 60 * 60 * 1000, // 2 hours in milliseconds
      },
      transactions: {
        buys24h: {
          min: 1000,
        },
      },
    },
    30: {
      marketCap: {
        min: 100000, // $100k
        max: 200000, // $200k
      },
      age: {
        max: 3 * 60 * 60 * 1000, // 2 hours in milliseconds
      },
      transactions: {
        buys24h: {
          min: 1000,
        },
      },
    },
    50: {
      marketCap: {
        min: 100000, // $100k
        max: 200000, // $200k
      },
      age: {
        max: 3 * 60 * 60 * 1000, // 2 hours in milliseconds
      },
      transactions: {
        buys24h: {
          min: 1000,
        },
      },
    },
    100: {
      marketCap: {
        min: 50000, // $50k
        max: 200000, // $200k
      },
      age: {
        min: 1 * 60 * 60 * 1000, // 2 hours minimum
        max: 5 * 60 * 60 * 1000, // 5 hours maximum in milliseconds
      },
      transactions: {
        buys24h: {
          min: 1000,
        },
      },
    },
    500: {
      marketCap: {
        min: 50000, // $50k
        max: 250000, // $250k
      },
      age: {
        max: 5 * 60 * 60 * 1000, // 5 hours in milliseconds
      },
      transactions: {
        buys24h: {
          min: 2000,
        },
      },
    },
  },

  // DexScreener API Configuration
  api: {
    boostUrl: "https://api.dexscreener.com/token-boosts/latest/v1",
    tokenUrl: "https://api.dexscreener.com/latest/dex",
    searchUrl: "https://api.dexscreener.com/latest/dex/search",
    timeout: 10000, // milliseconds
  },

  // Cache Settings
  cache: {
    maxSize: 500,
    cleanupInterval: 10, // number of scans before cleanup
  },

  // Trading Configuration (for future use)
  trading: {
    enabled: false,
    slippage: 1, // percentage
    maxGasPrice: 0.01, // SOL
  },
};

/**
 * Validate required configuration
 */
export function validateConfig() {
  const required = [
    { key: "telegram.botToken", value: config.telegram.botToken },
    { key: "telegram.chatId", value: config.telegram.chatId },
  ];

  const missing = required.filter((item) => !item.value);

  if (missing.length > 0) {
    throw new Error(
      `Missing required configuration: ${missing.map((m) => m.key).join(", ")}`
    );
  }

  return true;
}

/**
 * Get filter criteria for a specific boost amount
 * @param {number} boostAmount - Boost amount
 * @returns {Object|null} Filter criteria or null if not found
 */
export function getBoostFilter(boostAmount) {
  return config.boostFilters[boostAmount] || null;
}
