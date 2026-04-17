// scripts/logger.js
import fs from "fs";
import path from "path";

const logFolder = path.join("..", "logs");
fs.mkdirSync(logFolder, { recursive: true });

const logFile = path.join(logFolder, "system.log");

export function log(message, level = "INFO") {
  const now = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" });
  const logLine = `[${now}] [${level}] ${message}`;

  console.log(logLine);
  fs.appendFileSync(logFile, logLine + "\n");
}

export function logError(err, context = "General") {
  log(`❌ ERROR in ${context}: ${err.stack || err}`, "ERROR");
}
