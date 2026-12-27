const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const url = process.env.ATLAS_URL || "http://localhost:8787/";
    if (!process.env.ATLAS_URL)
      await p.route(url + "**", (route) =>
        route.fulfill({
          path: path.join(
            __dirname,
            "../web",
            path.basename(new URL(route.request().url()).pathname) ||
              "index.html",
          ),
        }),
      );
    await p.goto(url);
    await p.waitForSelector(".row", { timeout: 30000 });
    assert.equal(await p.locator(".row").count(), 20);
    const perf = await p.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      let redraws = 0,
        original = window.draw;
      window.draw = () => {
        redraws++;
        original();
      };
      const centers = cards.map((t) =>
        xy([1e5 * t.label_lon, 1e5 * t.label_lat]),
      );
      const started = performance.now(),
        ids = [];
      for (const [x, y] of centers) {
        inspect(x, y, false);
        ids.push(hover);
      }
      inspect(0, 0, false);
      const time = performance.now() - started;
      await new Promise(requestAnimationFrame);
      window.draw = original;
      return { redraws, ids, time, end: hover };
    });
    console.log("Regional pointer test", perf);
    assert.equal(perf.redraws, 0);
    assert.equal(perf.end, -1);
    assert.deepEqual(
      perf.ids,
      Array.from({ length: 20 }, (_, i) => i),
    );
    await p.click('[data-modal="sources"]');
    assert.match(await p.innerText("article"), /SRTM/);
    assert.doesNotMatch(
      await p.innerText("article"),
      /thematic maps|pixel|communiqu/i,
    );
    await p.click("#close");
    await p.fill("#search", "Shiroro");
    await p.click('[data-id="14"]');
    await p.click("#bar [data-cat=c]");
    await p.click('[data-term="Maize"]');
    assert.match(await p.innerText("#panel"), /Shiroro/);
    await p.waitForFunction(() => hits.length > 0);
    let [x, y] = await p.evaluate(() => hits[0]);
    await p.locator("canvas[tabindex]").click({ position: { x, y } });
    assert.match(await p.innerText("article"), /Maize/);
    assert.doesNotMatch(
      await p.innerText("article"),
      /communiqu|\.docx|\.jpg|paragraph index|source index/i,
    );
    await p.click("#close");
    await p.reload();
    await p.waitForSelector(".chips .on", { timeout: 30000 });
    assert.equal(await p.innerText(".chips .on"), "Maize");
    await p.click(".brand");
    let checks = 0;
    for (let i = 0; i < 20; i++) {
      await p.click('[data-id="' + i + '"]');
      const keys = await p
        .locator("#bar button")
        .evaluateAll((a) => a.map((t) => t.dataset.cat));
      for (let k of keys) {
        await p.click('#bar [data-cat="' + k + '"]');
        let result = await p.evaluate(async () => {
          await new Promise(requestAnimationFrame);
          return [
            idx,
            cat,
            F[idx].length,
            active(card()).length,
            hits.length,
            active(card()).some((t) => t[2]),
            document.documentElement.scrollWidth <= innerWidth,
            active(card()).filter((t) => t[2]).length,
            hits.every(
              ([x, y, id, v, size], i) =>
                size >= 16 &&
                badges[cat + v] &&
                hits
                  .slice(i + 1)
                  .every(
                    ([u, w, , , sz]) =>
                      Math.max(Math.abs(x - u), Math.abs(y - w)) >=
                      (size + sz) / 2 - 0.01,
                  ),
            ),
            document.querySelectorAll("#panel .state li").length,
            Object.keys(U[idx]).length,
          ];
        });
        assert.equal(result[0], i);
        assert.equal(result[1], k);
        assert(result[2] > 0 && result[6]);
        if (k !== "a") assert(result[3]);
        if (result[5]) assert(result[4]);
        assert.equal(result[4], result[7]);
        assert(result[8]);
        if (k === "a") assert.equal(result[9], result[10]);
        checks++;
      }
      await p.click(".brand");
    }
    for (let width of [390, 768, 1280]) {
      await p.setViewportSize({ width, height: 820 });
      await p.click('[data-id="14"]');
      await p.click("#bar [data-cat=m]");
      await p.click("#plus");
      await p.click("#minus");
      await p.click("#reset");
      await p.click("#expand");
      await p.click("#expand");
      await p.click("#layers");
      await p.click("article label");
      await p.click("article label");
      await p.click("#close");
      await p.click("#theme");
      const download = p.waitForEvent("download");
      await p.click("[data-download]");
      assert.match((await download).suggestedFilename(), /sarkin-pawa-kaduna/);
      await p.click(".brand");
    }
    assert.deepEqual(errors, []);
    console.log(
      "Passed " +
        checks +
        " catchment/theme views plus search, LGA inspection, deep link, filters, map controls and CSV exports",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
