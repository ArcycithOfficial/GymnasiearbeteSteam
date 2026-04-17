// scripts/initializeAggregates.js
import fs from "fs";
import path from "path";
import { aggregate, getWeekNumber } from "./aggregator.js";

export function initializeAggregates(type) {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const weekNumber = getWeekNumber(now);

  // Daily
  const dailyFolder = path.join("..", "data", type, "daily", year, month, day);
  fs.mkdirSync(dailyFolder, { recursive: true });
  aggregate(type, "daily", path.join("..", "data", type, "hourly", year, month, day), dailyFolder);

  // Weekly
  const weeklyFolder = path.join("..", "data", type, "weekly", year, `week-${weekNumber}`);
  fs.mkdirSync(weeklyFolder, { recursive: true });
  aggregate(type, "weekly", path.join("..", "data", type, "daily", year, month), weeklyFolder);

  // Monthly
  const monthlyFolder = path.join("..", "data", type, "monthly", year, month);
  fs.mkdirSync(monthlyFolder, { recursive: true });
  aggregate(type, "monthly", path.join("..", "data", type, "daily", year, month), monthlyFolder);

  // Yearly
  const yearlyFolder = path.join("..", "data", type, "yearly", year);
  fs.mkdirSync(yearlyFolder, { recursive: true });
  aggregate(type, "yearly", path.join("..", "data", type, "monthly", year), yearlyFolder);
}
