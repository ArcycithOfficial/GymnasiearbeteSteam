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
