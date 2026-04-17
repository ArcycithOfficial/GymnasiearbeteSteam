// SCRIPTS/fetchSteamData.js
import axios from "axios";

const GENRES = [
  "Indie", "Action", "Adventure", "Casual", "Singleplayer", "Multiplayer", "RPG", "Simulation", "Strategy", 
  "Early Access", "2D", "3D", "Free to Play", "Atmospheric", "Colorful", "Story Rich", "Fantasy", "Exploration",
  "Cute", "Puzzle", "Pixel Graphics", "Combat", "First-Person", "Action-Adventure", "Sports", "Horror", "Sci-Fi",
  "Third-Person", "Shooter", "PvE", "PvP", "Sexual-Content", "Racing", "Open World", "Survival", "Platformer", "Cartoony",
  "Comedy", "FPS", "VR", "Dating Sim", "Zombies"
];

const STOREFRONT_GENRES = [
  "Action","Adventure","RPG","Strategy","Simulation","Indie","Casual","Sports","Racing"
];

const TOP_GAMES_PER_GENRE = 5; // set low for testing; bump to 50/100 later
const DELAY_MS = 200;
const MAX_RETRIES = 2;

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchTopGamesFromSteamSpy(genre, limit = TOP_GAMES_PER_GENRE) {
  try {
    let url = `https://steamspy.com/api.php?request=genre&genre=${encodeURIComponent(genre)}`;
    let res = await axios.get(url, { timeout: 15000 });

    if (!res.data || Object.keys(res.data).length === 0) {
      // fallback to tag query
      url = `https://steamspy.com/api.php?request=tag&tag=${encodeURIComponent(genre)}`;
      res = await axios.get(url, { timeout: 15000 });
    }

    const entries = Object.entries(res.data || {});
    const games = entries.map(([id, info]) => ({ ...info, appid: parseInt(id, 10) || info.appid }));
    games.sort((a,b) => {
      const A = parseInt((a.owners||"").replace(/\D/g,"")) || 0;
      const B = parseInt((b.owners||"").replace(/\D/g,"")) || 0;
      return B - A;
    });

    return games.slice(0, limit);
  } catch (err) {
    console.warn(`SteamSpy fetch failed for ${genre}: ${err.message}`);
    return [];
  }
}

async function fetchStoreGenres(appid) {
  try {
    const url = `https://store.steampowered.com/api/appdetails?appids=${appid}&filters=genres`;
    const res = await axios.get(url, { timeout: 15000 });
    if (res.data && res.data[appid] && res.data[appid].success) {
      return (res.data[appid].data.genres || []).map(g => g.description);
    }
  } catch {
    // ignore
  }
  return [];
}

async function fetchCurrentPlayers(appid) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const url = `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appid}`;
      const res = await axios.get(url, { timeout: 10000 });
      return res.data?.response?.player_count || 0;
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        console.warn(`GetNumberOfCurrentPlayers failed for ${appid}: ${err.message}`);
        return 0;
      }
      await delay(300 * (attempt + 1));
    }
  }
  return 0;
}

export async function fetchSteamData() {
  console.log("⏳ Fetching hybrid Steam data (this can take a while) ...");
  const playerCounts = {};
  const gameCounts = {};

  for (const genre of GENRES) {
    console.log(`→ Processing genre: ${genre}`);
    const steamSpyGames = await fetchTopGamesFromSteamSpy(genre, TOP_GAMES_PER_GENRE);
    let counted = 0;
    let totalPlayers = 0;

    for (const game of steamSpyGames) {
      const appid = game.appid;
      if (!appid) continue;

      // light pause before Storefront
      await delay(120);

      // storefront filtering only for the reliable storefront genre list
      if (STOREFRONT_GENRES.includes(genre)) {
        const storeGenres = await fetchStoreGenres(appid);
        if (storeGenres.length && !storeGenres.includes(genre)) {
          // skip if storefront genre doesn't match (reduces false positives)
          continue;
        }
      }

      const players = await fetchCurrentPlayers(appid);
      totalPlayers += players;
      counted++;
      await delay(DELAY_MS);
    }

    playerCounts[genre] = totalPlayers;
    gameCounts[genre] = counted;
    console.log(`  -> ${genre}: ${totalPlayers} players from ${counted} games`);
  }

  // build output: total + average + count + percentage
  const totalsSum = Object.values(playerCounts).reduce((s, v) => s + (v || 0), 0) || 1;
  const genresOut = {};
  for (const g of GENRES) {
    const total = playerCounts[g] || 0;
    const count = gameCounts[g] || 0;
    const average = count ? Math.round(total / count) : 0;
    const percentage = Number(((total / totalsSum) * 100).toFixed(2));
    genresOut[g] = { total, count, average, percentage };
  }

  return { timestamp: new Date().toISOString(), genres: genresOut };
}

// allow direct run for quick test
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`) {
  fetchSteamData().then(d => console.log(JSON.stringify(d, null, 2))).catch(console.error);
}


//aggregate
import fs from "fs";
import path from "path";

export function aggregate(sourceFolder, targetFolder) {
  try {
    if (!fs.existsSync(sourceFolder)) return;

    function collectJsonFiles(dir) {
      let results = [];
      if (!fs.existsSync(dir)) return results;

      for (const item of fs.readdirSync(dir)) {
        const full = path.join(dir, item);
        const stat = fs.statSync(full);

        if (stat.isDirectory()) {
          results = results.concat(collectJsonFiles(full));
        } else if (item === "summary.json") {
          results.push(full);
        }
      }
      return results;
    }

    const files = collectJsonFiles(sourceFolder);
    if (files.length === 0) return;

    const merged = {};

    for (const file of files) {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!json.data) continue;

      for (const genre in json.data) {
        const entry = json.data[genre];

        if (!merged[genre]) {
          merged[genre] = {
            totalPlayers: 0,
            count: 0,
            totalPrice: 0,
            priceCount: 0,
            totalReviewScore: 0,
            reviewCount: 0,
            totalPositive: 0,
            totalReviews: 0
          };
        }

        merged[genre].totalPlayers += entry.totalPlayers || 0;
        merged[genre].count += entry.count || 0;

        merged[genre].totalPrice += entry.avgPrice ? (entry.avgPrice * (entry.priceCount || 1)) : 0;
        merged[genre].priceCount += entry.priceCount || 0;

        merged[genre].totalReviewScore += entry.avgReviewScore ? (entry.avgReviewScore * (entry.reviewCount || 1)) : 0;
        merged[genre].reviewCount += entry.reviewCount || 0;

        merged[genre].totalPositive += entry.positiveRatio ? (entry.positiveRatio/100 * (entry.totalReviews || 0)) : 0;
        merged[genre].totalReviews += entry.totalReviews || 0;
      }
    }

    // Recompute averages
    const finalOutput = {};
    let totalPlayersAll = 0;

    for (const genre in merged) {
      const g = merged[genre];

      totalPlayersAll += g.totalPlayers;

      finalOutput[genre] = {
        totalPlayers: g.totalPlayers,
        count: g.count,
        avgPlayersPerGame: g.count ? Math.round(g.totalPlayers / g.count) : 0,
        avgPrice: g.priceCount ? Number((g.totalPrice / g.priceCount).toFixed(2)) : 0,
        avgReviewScore: g.reviewCount ? Number((g.totalReviewScore / g.reviewCount).toFixed(2)) : 0,
        positiveRatio: g.totalReviews ? Number(((g.totalPositive / g.totalReviews) * 100).toFixed(2)) : 0,
        totalReviews: g.totalReviews,
        totalPositive: Math.round(g.totalPositive),
        priceCount: g.priceCount,
        reviewCount: g.reviewCount
      };
    }

    // Recompute percentages
    for (const genre in finalOutput) {
      finalOutput[genre].percentage = Number(((finalOutput[genre].totalPlayers / totalPlayersAll) * 100).toFixed(2));
    }

    fs.mkdirSync(targetFolder, { recursive: true });

    const summaryObj = {
      timestamp: new Date().toISOString(),
      data: finalOutput
    };

    fs.writeFileSync(
      path.join(targetFolder, "summary.json"),
      JSON.stringify(summaryObj, null, 2)
    );

    console.log(`📦 Aggregated ${files.length} → ${targetFolder}`);

  } catch (err) {
    console.error("❌ Aggregation error:", err);
  }
}
