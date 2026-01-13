import chalk from "chalk";

/**
 * Custom Logger Utility
 * Provides formatted console logging with colors and timestamps
 */
class Logger {
  constructor(name = "APP") {
    this.name = name;
  }

  getTimestamp() {
    return new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  }

  formatMessage(level, message) {
    return `[${this.getTimestamp()}] [${this.name}] [${level}] ${message}`;
  }

  info(message) {
    console.log(chalk.blue(this.formatMessage("INFO", message)));
  }

  success(message) {
    console.log(chalk.green(this.formatMessage("SUCCESS", message)));
  }

  warn(message) {
    console.log(chalk.yellow(this.formatMessage("WARN", message)));
  }

  error(message, error = null) {
    console.error(chalk.red(this.formatMessage("ERROR", message)));
    if (error && error.stack) {
      console.error(chalk.red(error.stack));
    }
  }

  debug(message) {
    console.log(chalk.gray(this.formatMessage("DEBUG", message)));
  }

  divider() {
    console.log(chalk.gray("=".repeat(70)));
  }

  section(title) {
    this.divider();
    console.log(chalk.cyan.bold(`  ${title}`));
    this.divider();
  }
}

/**
 * Create logger instances for different modules
 */
export const createLogger = (name) => new Logger(name);

export default Logger;
