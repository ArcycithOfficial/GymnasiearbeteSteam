// SCRIPTS/fetchSteamData.js
import axios from "axios";
import fs from "fs";

const GENRES = [
  "Indie","Action","Adventure","Casual","Singleplayer","Multiplayer","RPG","Simulation","Strategy",
  "Early Access","2D","3D","Free to Play","Atmospheric","Colorful","Story Rich","Fantasy","Exploration",
  "Cute","Puzzle","Pixel Graphics","Combat","First-Person","Action-Adventure","Sports","Horror","Sci-Fi",
  "Third-Person","Shooter","PvE","PvP","Sexual-Content","Racing","Open World","Survival","Platformer","Cartoony",
  "Comedy","FPS","VR","Dating Sim","Zombies"
];

const STOREFRONT_GENRES = ["Action","Adventure","RPG","Strategy","Simulation","Indie","Casual","Sports","Racing"];

const TOP_GAMES_PER_GENRE = 50; // for testing
const DELAY_MS = 200;

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchTopGamesFromSteamSpy(genre, limit = TOP_GAMES_PER_GENRE) {
  try {
    let url = `https://steamspy.com/api.php?request=genre&genre=${encodeURIComponent(genre)}`;
    let res = await axios.get(url, { timeout: 15000 });

    if (!res.data || Object.keys(res.data).length === 0) {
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
    const res = await axios.get(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=genres`, { timeout: 15000 });
    if (res.data?.[appid]?.success) return (res.data[appid].data.genres||[]).map(g=>g.description);
  } catch {}
  return [];
}

async function fetchPrice(appid) {
  try {
    const res = await axios.get(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=price_overview`, { timeout: 15000 });
    const price = res.data?.[appid]?.data?.price_overview?.final;
    return price != null ? price / 100 : null;
  } catch { return null; }
}

async function fetchReviews(appid) {
  try {
    const res = await axios.get(`https://store.steampowered.com/appreviews/${appid}?json=1&filter=all&language=all`, { timeout: 15000 });
    const sum = res.data?.query_summary;
    if (!sum) return { score: null, total:0, positive:0 };
    return { score: sum.review_score, total: sum.total_reviews, positive: sum.total_positive };
  } catch { return { score: null, total:0, positive:0 }; }
}

async function fetchCurrentPlayers(appid) {
  try {
    const res = await axios.get(`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appid}`);
    return res.data?.response?.player_count || 0;
  } catch { return 0; }
}

export async function fetchSteamData() {
  console.log("⏳ Fetching Steam data with price & reviews...");

  const playerCounts = {};
  const gameCounts = {};
  const priceTotals = {};
  const priceCounts = {};
  const reviewScoreTotals = {};
  const reviewScoreCounts = {};
  const reviewPositiveTotals = {};
  const reviewTotalTotals = {};

  for (const genre of GENRES) {
    const games = await fetchTopGamesFromSteamSpy(genre, TOP_GAMES_PER_GENRE);

    let totalPlayers = 0, counted = 0, totalPrice = 0, priceCount = 0;
    let totalReviewScore = 0, reviewCount = 0, totalReviews = 0, totalPositive = 0;

    for (const game of games) {
      const appid = game.appid;
      if (!appid) continue;
      await delay(120);

      if (STOREFRONT_GENRES.includes(genre)) {
        const storeGenres = await fetchStoreGenres(appid);
        if (storeGenres.length && !storeGenres.includes(genre)) continue;
      }

      totalPlayers += await fetchCurrentPlayers(appid);

      const price = await fetchPrice(appid);
      if (price != null) { totalPrice += price; priceCount++; }

      const rev = await fetchReviews(appid);
      if (rev.score != null) { totalReviewScore += rev.score; reviewCount++; }
      totalReviews += rev.total; totalPositive += rev.positive;

      counted++;
      await delay(DELAY_MS);
    }

    playerCounts[genre] = totalPlayers;
    gameCounts[genre] = counted;
    priceTotals[genre] = totalPrice;
    priceCounts[genre] = priceCount;
    reviewScoreTotals[genre] = totalReviewScore;
    reviewScoreCounts[genre] = reviewCount;
    reviewPositiveTotals[genre] = totalPositive;
    reviewTotalTotals[genre] = totalReviews;

    console.log(`  -> ${genre}: ${totalPlayers} players from ${counted} games`);
  }

  const totalsSum = Object.values(playerCounts).reduce((a,b)=>a+(b||0),0)||1;
  const genresOut = {};

  for (const g of GENRES) {
    const total = playerCounts[g]||0;
    const count = gameCounts[g]||0;
    genresOut[g] = {
      totalPlayers: total,
      count,
      avgPlayersPerGame: count ? Math.round(total/count) : 0,
      percentage: Number(((total/totalsSum)*100).toFixed(2)),
      avgPrice: priceCounts[g] ? Number((priceTotals[g]/priceCounts[g]).toFixed(2)) : 0,
      avgReviewScore: reviewScoreCounts[g] ? Number((reviewScoreTotals[g]/reviewScoreCounts[g]).toFixed(2)) : 0,
      positiveRatio: reviewTotalTotals[g] ? Number(((reviewPositiveTotals[g]/reviewTotalTotals[g])*100).toFixed(2)) : 0
    };
  }

  return { timestamp: new Date().toISOString(), genres: genresOut };
}

// Direct run test
if (import.meta.url === `file://${process.argv[1].replace(/\\/g,"/")}`) {
  fetchSteamData().then(data => {
    fs.writeFileSync("DATA/player_counts.json", JSON.stringify(data, null, 2), "utf-8");
    console.log("✅ Saved data to DATA/player_counts.json");
  }).catch(console.error);
}
