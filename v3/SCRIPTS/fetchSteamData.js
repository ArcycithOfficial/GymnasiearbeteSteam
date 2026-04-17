// fetchSteamData.js
import axios from "axios";

const GENRES = ["Action","Adventure","RPG","Strategy","Simulation","Indie","Casual","Sports","Racing"];
const MODES = ["Singleplayer","Multiplayer","Co-op","MMO"];
const PLATFORMS = ["windows","mac","linux"];

const TOP_GAMES_PER_GENRE = 2;
const DELAY_MS = 200;

const delay = ms => new Promise(r => setTimeout(r, ms));

const emptyAgg = () => ({
  totalPlayers: 0,
  count: 0,
  totalPrice: 0,
  priceCount: 0,
  totalReviewScore: 0,
  reviewCount: 0,
  totalReviews: 0,
  totalPositive: 0
});

// ---------------- Fetch helpers ----------------

async function fetchTopGames(genre, limit = TOP_GAMES_PER_GENRE) {
  try {
    let res = await axios.get(
      `https://steamspy.com/api.php?request=genre&genre=${encodeURIComponent(genre)}`,
      { timeout: 15000 }
    );

    if (!res.data || Object.keys(res.data).length === 0) {
      res = await axios.get(
        `https://steamspy.com/api.php?request=tag&tag=${encodeURIComponent(genre)}`,
        { timeout: 15000 }
      );
    }

    const games = Object.entries(res.data || {})
      .map(([id, info]) => ({ ...info, appid: Number(id) || info.appid }))
      .sort((a, b) =>
        (parseInt((b.owners || "").replace(/\D/g, "")) || 0) -
        (parseInt((a.owners || "").replace(/\D/g, "")) || 0)
      );

    return games.slice(0, limit);
  } catch (err) {
    console.warn(`SteamSpy failed for ${genre}: ${err.message}`);
    return [];
  }
}

async function fetchStoreData(appid) {
  try {
    const res = await axios.get(
      `https://store.steampowered.com/api/appdetails?appids=${appid}&filters=price_overview,genres,platforms,categories`,
      { timeout: 15000 }
    );

    const d = res.data?.[appid]?.data || {};

    return {
      price: d.price_overview?.final ? d.price_overview.final / 100 : null,
      genres: (d.genres || []).map(g => g.description),
      platforms: Object.entries(d.platforms || {})
        .filter(([, v]) => v)
        .map(([k]) => k),
      categories: (d.categories || []).map(c => c.description)
    };
  } catch {
    return { price: null, genres: [], platforms: [], categories: [] };
  }
}

async function fetchReviews(appid) {
  try {
    const res = await axios.get(
      `https://store.steampowered.com/appreviews/${appid}?json=1&filter=all&language=all`,
      { timeout: 15000 }
    );
    const s = res.data?.query_summary;
    if (!s) return { score: null, total: 0, positive: 0 };
    return { score: s.review_score, total: s.total_reviews, positive: s.total_positive };
  } catch {
    return { score: null, total: 0, positive: 0 };
  }
}

async function fetchPlayers(appid) {
  try {
    const res = await axios.get(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appid}`
    );
    return res.data?.response?.player_count || 0;
  } catch {
    return 0;
  }
}

// ---------------- Main ----------------

export async function fetchSteamData() {
  console.log("⏳ Fetching Steam data...");

  const data = {
    genres: {},
    modes: {},
    platforms: {}
  };

  for (const genre of GENRES) {
    const games = await fetchTopGames(genre);
    const gAgg = emptyAgg();

    for (const game of games) {
      if (!game.appid) continue;
      await delay(120);

      const store = await fetchStoreData(game.appid);
      const players = await fetchPlayers(game.appid);
      const reviews = await fetchReviews(game.appid);

      // ---- Genre ----
      gAgg.totalPlayers += players;
      gAgg.count++;
      if (store.price != null) { gAgg.totalPrice += store.price; gAgg.priceCount++; }
      if (reviews.score != null) { gAgg.totalReviewScore += reviews.score; gAgg.reviewCount++; }
      gAgg.totalReviews += reviews.total;
      gAgg.totalPositive += reviews.positive;

      // ---- Modes (from categories) ----
      for (const m of MODES) {
        if (!store.categories.includes(m)) continue;
        data.modes[m] ??= emptyAgg();
        const d = data.modes[m];
        Object.assign(d, {
          totalPlayers: d.totalPlayers + players,
          count: d.count + 1,
          totalReviews: d.totalReviews + reviews.total,
          totalPositive: d.totalPositive + reviews.positive
        });
        if (store.price != null) { d.totalPrice += store.price; d.priceCount++; }
        if (reviews.score != null) { d.totalReviewScore += reviews.score; d.reviewCount++; }
      }

      // ---- Platforms ----
      for (const p of store.platforms) {
        data.platforms[p] ??= emptyAgg();
        const d = data.platforms[p];
        d.totalPlayers += players;
        d.count++;
        if (store.price != null) { d.totalPrice += store.price; d.priceCount++; }
        if (reviews.score != null) { d.totalReviewScore += reviews.score; d.reviewCount++; }
        d.totalReviews += reviews.total;
        d.totalPositive += reviews.positive;
      }

      await delay(DELAY_MS);
    }

    data.genres[genre] = gAgg;
    console.log(`Completed ${genre}: ${gAgg.totalPlayers} players from ${gAgg.count} games`);
  }

  // ---- Finalize averages ----
  for (const dim of Object.values(data)) {
    for (const c of Object.values(dim)) {
      c.avgPlayersPerGame = c.count ? Math.round(c.totalPlayers / c.count) : 0;
      c.avgPrice = c.priceCount ? Number((c.totalPrice / c.priceCount).toFixed(2)) : 0;
      c.avgReviewScore = c.reviewCount ? Number((c.totalReviewScore / c.reviewCount).toFixed(2)) : 0;
      c.positiveRatio = c.totalReviews ? Number(((c.totalPositive / c.totalReviews) * 100).toFixed(2)) : 0;
    }
  }

  return data; // ✅ EXACTLY what saveData expects
}
