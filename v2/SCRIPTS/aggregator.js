import fs from "fs";
import path from "path";

export function getWeekNumber(date) {
  const target = new Date(date.valueOf());
  const day = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - day + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target - firstThursday;
  return 1 + Math.round(diff / (7 * 24 * 3600 * 1000));
}

export function aggregate(sourceFolder, targetFolder) {
  try {
    if (!fs.existsSync(sourceFolder)) return;

    // ---- RECURSIVE SEARCH ----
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

    // ---- MERGE LOOP ----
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

        const g = merged[genre];

        // Players
        g.totalPlayers += entry.totalPlayers || 0;
        g.count += entry.count || 0;

        // Prices (weighted)
        if (entry.priceCount) {
          g.totalPrice += entry.avgPrice * entry.priceCount;
          g.priceCount += entry.priceCount;
        }

        // Review score (weighted)
        if (entry.reviewCount) {
          g.totalReviewScore += entry.avgReviewScore * entry.reviewCount;
          g.reviewCount += entry.reviewCount;
        }

        // Positive reviews
        if (entry.totalReviews) {
          g.totalReviews += entry.totalReviews;
          g.totalPositive += (entry.positiveRatio / 100) * entry.totalReviews;
        }
      }
    }

    // ---- FINAL OUTPUT ----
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
        priceCount: g.priceCount,

        avgReviewScore: g.reviewCount ? Number((g.totalReviewScore / g.reviewCount).toFixed(2)) : 0,
        reviewCount: g.reviewCount,

        totalReviews: g.totalReviews,
        totalPositive: Math.round(g.totalPositive),
        positiveRatio: g.totalReviews ? Number(((g.totalPositive / g.totalReviews) * 100).toFixed(2)) : 0
      };
    }

    // Percent of total players
    for (const genre in finalOutput) {
      finalOutput[genre].percentage = totalPlayersAll
        ? Number(((finalOutput[genre].totalPlayers / totalPlayersAll) * 100).toFixed(2))
        : 0;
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
