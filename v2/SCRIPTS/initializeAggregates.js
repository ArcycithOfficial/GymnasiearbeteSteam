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

  // ---- DAILY ----
  const hourlyFolder = path.join("..", "data", type, "hourly", year, month, day);
  const dailyFolder = path.join("..", "data", type, "daily", year, month, day);
  fs.mkdirSync(dailyFolder, { recursive: true });
  aggregate(hourlyFolder, dailyFolder);

  // ---- WEEKLY ----
  const dailyMonthFolder = path.join("..", "data", type, "daily", year, month);
  const weeklyFolder = path.join("..", "data", type, "weekly", year, `week-${weekNumber}`);
  fs.mkdirSync(weeklyFolder, { recursive: true });
  aggregate(dailyMonthFolder, weeklyFolder);

  // ---- MONTHLY ----
  const monthlyFolder = path.join("..", "data", type, "monthly", year, month);
  fs.mkdirSync(monthlyFolder, { recursive: true });
  aggregate(dailyMonthFolder, monthlyFolder);

  // ---- YEARLY ----
  const monthlyYearFolder = path.join("..", "data", type, "monthly", year);
  const yearlyFolder = path.join("..", "data", type, "yearly", year);
  fs.mkdirSync(yearlyFolder, { recursive: true });
  aggregate(monthlyYearFolder, yearlyFolder);

  // ---- ALL-TIME ----
  const allTimeFolder = path.join("..", "data", type, "all-time");
  fs.mkdirSync(allTimeFolder, { recursive: true });

  // Base aggregation from all yearly folders
  const yearlyRoot = path.join("..", "data", type, "yearly");
  aggregate(yearlyRoot, allTimeFolder);
}
