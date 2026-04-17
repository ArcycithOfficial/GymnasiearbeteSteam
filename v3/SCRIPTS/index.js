import { saveData } from "./saveData.js";
import { fetchSteamData } from "./fetchSteamData.js";

console.log("🚨 USING INDEX.JS VERSION 5 🚨");

async function runOnce() {
  console.log("⏳ Fetching now (manual startup run)...");

  try {
    const dimensionData = await fetchSteamData();

    // ✅ VALIDATE REAL SHAPE
    if (
      !dimensionData ||
      typeof dimensionData !== "object" ||
      !dimensionData.genres ||
      !dimensionData.modes ||
      !dimensionData.platforms
    ) {
      console.error("❌ Invalid data received:", dimensionData);
      throw new Error("fetchSteamData returned invalid structure");
    }

    // ✅ PASS EXACTLY WHAT saveData EXPECTS
    saveData("player_counts", dimensionData);

    console.log("✅ Initial run finished!");
  } catch (err) {
    console.error("❌ Run failed:", err);
  }
}

function msUntilNextHour() {
  const now = new Date();
  const next = new Date();
  next.setHours(now.getHours() + 1, 0, 0, 0);
  return next - now;
}

async function startScheduler() {
  await runOnce();

  const wait = msUntilNextHour();
  console.log(`⏳ Next run at full hour in ${Math.round(wait / 60000)} minutes`);

  setTimeout(() => {
    runOnce();
    setInterval(runOnce, 60 * 60 * 1000);
  }, wait);
}

startScheduler();
