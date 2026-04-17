// saveData.js
import fs from "fs";
import path from "path";

export function saveData(type, data) {
  if (!data || typeof data !== "object") {
    console.error("❌ saveData received:", data);
    throw new Error("saveData: data must be an object");
  }

  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");

  const base = path.join("DATA", String(type));

  // ---- Hourly snapshot ----
  const hourlyFolder = path.join(base, "hourly", year, month, day, hour);
  fs.mkdirSync(hourlyFolder, { recursive: true });

  fs.writeFileSync(
    path.join(hourlyFolder, "summary.json"),
    JSON.stringify(
      {
        timestamp: now.toISOString(),
        data
      },
      null,
      2
    )
  );

  // ---- All-time per dimension/category ----
  for (const dimension of Object.keys(data)) {
    const dimensionPath = path.join(base, "all-time", dimension);
    fs.mkdirSync(dimensionPath, { recursive: true });

    for (const category of Object.keys(data[dimension])) {
      const filePath = path.join(dimensionPath, `${category}.json`);

      let history = [];
      if (fs.existsSync(filePath)) {
        try {
          history = JSON.parse(fs.readFileSync(filePath, "utf-8"));
          if (!Array.isArray(history)) history = [];
        } catch {
          history = [];
        }
      }

      history.push({
        timestamp: now.toISOString(),
        ...data[dimension][category]
      });

      fs.writeFileSync(filePath, JSON.stringify(history, null, 2));
    }
  }

  console.log("✅ Saved hourly snapshot + updated all-time series");
}
