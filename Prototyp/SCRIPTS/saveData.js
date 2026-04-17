// SCRIPTS/saveData.js
import fs from "fs";
import path from "path";
import { aggregate } from "./aggregator.js";
import { getWeekNumber } from "./utils.js";

// Saves one hour of data
export function saveData(type, data) {
  const now = new Date();

  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");

  const basePath = path.join("DATA", type);

  // -------------------- 1) HOURLY --------------------
  const hourlyFolder = path.join(basePath, "hourly", year, month, day, hour);
  fs.mkdirSync(hourlyFolder, { recursive: true });

  const summaryObj = {
    timestamp: now.toISOString(),
    data
  };

  fs.writeFileSync(
    path.join(hourlyFolder, "summary.json"),
    JSON.stringify(summaryObj, null, 2)
  );

  console.log(`✅ Saved hourly ${type} data → ${hourlyFolder}`);

  // -------------------- 2) DAILY --------------------
  const dailySource = path.join(basePath, "hourly", year, month, day);
  const dailyTarget = path.join(basePath, "daily", year, month, day);
  aggregate(dailySource, dailyTarget);

  // -------------------- 3) WEEKLY --------------------
  const week = getWeekNumber(now);
  const weeklyTarget = path.join(basePath, "weekly", year, `week-${week}`);
  const weeklySource = path.join(basePath, "daily", year);
  aggregate(weeklySource, weeklyTarget);

  // -------------------- 4) MONTHLY --------------------
  const monthlySource = path.join(basePath, "daily", year, month);
  const monthlyTarget = path.join(basePath, "monthly", year, month);
  aggregate(monthlySource, monthlyTarget);

  // -------------------- 5) YEARLY --------------------
  const yearlySource = path.join(basePath, "monthly", year);
  const yearlyTarget = path.join(basePath, "yearly", year);
  aggregate(yearlySource, yearlyTarget);

  // -------------------- 6) ALL-TIME --------------------
  const allTimeSource = path.join(basePath, "yearly");
  const allTimeTarget = path.join(basePath, "all-time");
  aggregate(allTimeSource, allTimeTarget);
}
