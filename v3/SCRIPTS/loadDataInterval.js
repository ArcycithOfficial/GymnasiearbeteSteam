async function loadIntervalFiles(basePath, intervals) {
    const results = [];

    for (const path of intervals) {
        try {
            const response = await fetch(`${basePath}/${path}/summary.json`);
            if (!response.ok) continue;

            const json = await response.json();
            results.push(json);

        } catch (e) {
            continue; // File doesn't exist → skip
        }
    }

    return results;
}
