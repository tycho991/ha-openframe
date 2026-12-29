// The place of the card's dialogs on the screen (`dashboard-card` › Dialogs clear of the system
// bars), measured in a real browser: Home Assistant's app draws its page under the phone's status
// and navigation bar, and a dialog in the browser's top layer has to keep clear of them itself.
//
// It needs an installed Chrome, as GitHub's runners have it, and no npm package. `CHROME` names
// another binary. Without a browser the tests are skipped, but not in CI.

import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const FRONTEND = fileURLToPath(new URL("../../custom_components/openframe/frontend", import.meta.url));
const PAGE = fileURLToPath(new URL("dialogs.html", import.meta.url));

const chrome = [process.env.CHROME, "google-chrome", "chromium", "chromium-browser"].find(
  (name) => name && spawnSync(name, ["--version"]).status === 0,
);
const skip = !chrome && !process.env.CI ? "no Chrome installed" : false;

const NO_BARS = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = {
  "phone with status and navigation bar": { width: 412, height: 915, bars: { top: 52, right: 0, bottom: 48, left: 0 } },
  "small phone": { width: 360, height: 640, bars: { top: 24, right: 0, bottom: 48, left: 0 } },
  "phone on its side with a camera cutout": { width: 915, height: 412, bars: { top: 24, right: 0, bottom: 24, left: 52 } },
  "tablet": { width: 1280, height: 800, bars: { top: 24, right: 0, bottom: 48, left: 0 } },
  "phone without bars": { width: 360, height: 640, bars: NO_BARS },
  "computer": { width: 1280, height: 900, bars: null },
};
const CASES = ["week", "crop"].flatMap((dialog) =>
  Object.entries(SCREENS).map(([name, screen]) => ({ dialog, name, ...screen })),
);

describe("Dialogs clear of the system bars", { skip }, () => {
  let places;

  // All cases in one start of the browser, each in an iframe of the screen's size
  before(async () => {
    assert.ok(chrome, "CI needs an installed Chrome");
    const frames = CASES.map(({ dialog, width, height, bars }) => {
      const query = new URLSearchParams({ dialog, ...bars });
      return `<iframe src="/dialog?${query}" width="${width}" height="${height}" style="border:0"></iframe>`;
    });
    const main = `<!doctype html><body>${frames.join("")}<script>
      addEventListener("load", () => {
        const places = [...document.querySelectorAll("iframe")].map(
          (f) => JSON.parse(f.contentDocument.documentElement.dataset.place ?? "null"));
        document.body.innerHTML = "<pre></pre>";
        document.querySelector("pre").textContent = JSON.stringify(places);
      });</script>`;
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url, "http://localhost");
      try {
        const module = pathname.startsWith("/frontend/");
        const body =
          pathname === "/" ? main : await readFile(module ? join(FRONTEND, basename(pathname)) : PAGE);
        response.setHeader("Content-Type", module ? "text/javascript" : "text/html; charset=utf-8");
        response.end(body);
      } catch {
        response.statusCode = 404;
        response.end();
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const profile = await mkdtemp(join(tmpdir(), "openframe-chrome-"));
    try {
      const { stdout } = await promisify(execFile)(
        chrome,
        [
          "--headless", "--disable-gpu", "--no-first-run", `--user-data-dir=${profile}`,
          "--dump-dom", `http://127.0.0.1:${server.address().port}/`,
        ],
        { timeout: 60_000 },
      );
      places = JSON.parse(stdout.match(/<pre>(.*)<\/pre>/s)[1]);
    } finally {
      server.close();
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  });

  for (const [i, { dialog, name, width, height, bars }] of CASES.entries()) {
    test(`${dialog}: ${name}`, () => {
      const place = places[i];
      assert.ok(place, "the dialog did not open");
      const { top, right, bottom, left } = bars ?? NO_BARS;
      const seen = JSON.stringify(place);
      assert.ok(place.top >= top + 4, `under the bar at the top: ${seen}`);
      assert.ok(place.bottom <= height - bottom - 4, `under the bar at the bottom: ${seen}`);
      assert.ok(place.left >= left + 4, `under the bar on the left: ${seen}`);
      assert.ok(place.right <= width - right - 4, `under the bar on the right: ${seen}`);
      assert.equal(place.rows, dialog === "week" ? 7 : 0);
      assert.equal(place.sideways, false, "scrolls sideways");
      assert.ok(place.right - place.left >= Math.min(300, width - 60), `too narrow: ${seen}`);
    });
  }
});
