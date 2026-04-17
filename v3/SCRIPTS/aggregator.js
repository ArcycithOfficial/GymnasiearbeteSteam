// aggregator.js
import fs from "fs";
import path from "path";

/**
 * Recursively collect all summary.json files under a folder
 */
function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  let results = [];
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) results = results.concat(collectFiles(full));
    else if (f === "summary.json") results.push(full);
  }
  return results;
}

/**
 * Aggregate files into a single summary per category
 */
export function aggregate(sourceFolder, targetFolder) {
  if (!fs.existsSync(sourceFolder)) return;

  const files = collectFiles(sourceFolder);
  if (files.length === 0) return;

  const merged = {};

  for (const file of files) {
    let json;
    try { json = JSON.parse(fs.readFileSync(file, "utf-8")); } 
    catch { continue; }
    if (!json.data) continue;

    for (const dim of Object.keys(json.data)) {
      if (!merged[dim]) merged[dim] = {};
      const catData = json.data[dim];

      for (const cat of Object.keys(catData)) {
        const entry = catData[cat];
        if (!merged[dim][cat]) {
          merged[dim][cat] = {
            totalPlayers: 0,
            count: 0,
            totalPrice: 0,
            priceCount: 0,
            totalReviewScore: 0,
            reviewCount: 0,
            totalReviews: 0,
            totalPositive: 0
          };
        }
        const m = merged[dim][cat];

        m.totalPlayers += entry.totalPlayers || 0;
        m.count += entry.count || 0;

        if (entry.avgPrice && entry.priceCount) {
          m.totalPrice += entry.avgPrice * entry.priceCount;
          m.priceCount += entry.priceCount;
        }

        if (entry.avgReviewScore && entry.reviewCount) {
          m.totalReviewScore += entry.avgReviewScore * entry.reviewCount;
          m.reviewCount += entry.reviewCount;
        }

        if (entry.totalReviews) {
          m.totalReviews += entry.totalReviews;
          m.totalPositive += (entry.positiveRatio/100) * entry.totalReviews;
        }
      }
    }
  }

  // Compute averages
  const finalOut = {};
  for (const dim of Object.keys(merged)) {
    finalOut[dim] = {};
    for (const cat of Object.keys(merged[dim])) {
      const m = merged[dim][cat];
      finalOut[dim][cat] = {
        totalPlayers: m.totalPlayers,
        count: m.count,
        avgPlayersPerGame: m.count ? Math.round(m.totalPlayers / m.count) : 0,
        avgPrice: m.priceCount ? Number((m.totalPrice / m.priceCount).toFixed(2)) : 0,
        avgReviewScore: m.reviewCount ? Number((m.totalReviewScore / m.reviewCount).toFixed(2)) : 0,
        totalReviews: m.totalReviews,
        totalPositive: Math.round(m.totalPositive),
        positiveRatio: m.totalReviews ? Number(((m.totalPositive / m.totalReviews)*100).toFixed(2)) : 0
      };
    }
  }

  fs.mkdirSync(targetFolder, { recursive: true });
  fs.writeFileSync(path.join(targetFolder, "summary.json"), JSON.stringify({
    timestamp: new Date().toISOString(),
    data: finalOut
  }, null, 2));

  console.log(`📦 Aggregated ${files.length} files → ${targetFolder}`);
}
