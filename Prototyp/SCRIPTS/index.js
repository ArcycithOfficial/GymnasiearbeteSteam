import { saveData } from "./saveData.js";
import { fetchSteamData } from "./fetchSteamData.js";

// Fetch once immediately
async function runOnce() {
  console.log("⏳ Fetching now (manual startup run)...");
  const data = await fetchSteamData();

  // New output format fetchSteamData returns = { timestamp, genres }
  saveData("player_counts", data.genres);
  console.log("✅ Initial run finished!");
}

// Calculate when next full hour occurs
function msUntilNextHour() {
  const now = new Date();
  const next = new Date();
  next.setHours(now.getHours() + 1, 0, 0, 0);
  return next - now;
}

// Scheduler with immediate first run
async function startScheduler() {
  // 1) run immediately
  await runOnce();

  // 2) schedule next run on next full hour
  const wait = msUntilNextHour();
  console.log(`⏳ Next run at full hour in ${Math.round(wait / 60000)} minutes`);

  setTimeout(() => {
    runOnce();
    setInterval(runOnce, 60 * 60 * 1000);
  }, wait);
}

startScheduler();
