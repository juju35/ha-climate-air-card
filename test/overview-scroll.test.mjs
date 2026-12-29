// The overview in a real page (Chromium through Playwright): a device unfolds under the row of its tile, and the page never
// goes up for it, nor when it is folded back. Skipped when Chromium is not installed, or the card is not built.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, test } from "node:test";
import { mockHass } from "../scripts/screenshots/mock.mjs";

const dist = new URL("../dist/ha-climate-air-card.js", import.meta.url);
const src = existsSync(dist) ? readFileSync(dist, "utf8") : null;
let browser = null;
try {
  const { chromium } = await import("playwright");
  if (src) browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
} catch {}
after(() => browser?.close());

for (const group_by of ["type", "area", "none"]) {
  test(`a device unfolds under the row of its tile (group_by: ${group_by})`, { skip: !browser && "no Chromium, or not built" }, async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent('<!doctype html><body style="overflow-anchor: none"><div style="height: 1500px"></div><div id="root" style="width: 440px"></div><div style="height: 1500px"></div>');
    await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML = "<style>:host { display: block }</style><slot></slot>";
      }
    }));
    await page.addScriptTag({ content: src });
    const { labels, ...hass } = mockHass("en");
    await page.evaluate(([config, h]) => {
      const el = document.createElement("climate-air-overview-card");
      window.el = el;
      h.callService = async () => {};
      el.setConfig(config);
      document.querySelector("#root").append(el);
      el.hass = h;
    }, [{ type: "custom:climate-air-overview-card", zoom: false, group_by }, JSON.parse(JSON.stringify(hass))]);
    const ids = await page.evaluate(() => [...window.el.shadowRoot.querySelectorAll(".dev")].map((n) => n.dataset.id));
    for (const id of [ids.at(-1), ids[0], ids[Math.floor(ids.length / 2)]]) {
      const at = () => page.evaluate((id) => {
        const root = window.el.shadowRoot;
        const panel = root.querySelector(".panel");
        return { y: Math.round(window.scrollY), tile: root.querySelector(`.dev[data-id="${id}"]`).getBoundingClientRect().bottom, panel: panel.hidden ? null : panel.getBoundingClientRect().top, wide: panel.getBoundingClientRect().width };
      }, id);
      await page.evaluate((id) => window.scrollTo(0, window.scrollY + window.el.shadowRoot.querySelector(`.dev[data-id="${id}"]`).getBoundingClientRect().bottom - 300), id);
      const before = await at();
      const name = page.locator(`.dev[data-id="${id}"] .name`);
      await name.click();
      await page.waitForTimeout(700);
      const open = await at();
      assert.ok(open.y >= before.y, `${id}: ${before.y} -> ${open.y}`);
      assert.ok(open.panel >= open.tile - 1 && open.panel - open.tile < 90, `${id}: ${JSON.stringify(open)}`);
      assert.ok(open.wide > 400);
      // Kept through the updates, wherever it stands.
      assert.ok(await page.evaluate(() => {
        const card = window.el.shadowRoot.querySelector(".panel").firstElementChild;
        window.el.hass = { ...window.el._hass, states: { ...window.el._hass.states }, areas: { ...window.el._hass.areas } };
        return card && card === window.el.shadowRoot.querySelector(".panel").firstElementChild;
      }));
      await name.click();
      const folded = await at();
      assert.equal(folded.panel, null);
      assert.equal(folded.y, open.y);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
}

test("a state that changes in something the card does not show writes nothing", { skip: !browser && "no Chromium, or not built" }, async () => {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><div id="root" style="width: 440px"></div>');
  await page.addScriptTag({ content: src });
  const { labels, ...hass } = mockHass("en");
  const changes = await page.evaluate(async (h) => {
    const el = document.createElement("climate-air-overview-card");
    el.setConfig({ type: "custom:climate-air-overview-card" });
    document.querySelector("#root").append(el);
    el.hass = h;
    await new Promise((r) => setTimeout(r, 100));
    let n = 0;
    new MutationObserver((l) => (n += l.length)).observe(el.shadowRoot, { childList: true, subtree: true, attributes: true, characterData: true });
    for (let i = 0; i < 5; i++) el.hass = { ...h, states: Object.fromEntries(Object.entries(h.states).map(([id, s]) => [id, { ...s, last_updated: String(i) }])) };
    await new Promise((r) => setTimeout(r, 50));
    return n;
  }, JSON.parse(JSON.stringify(hass)));
  assert.equal(changes, 0);
  await page.close();
});

test("the button of a tile is round, turns the device on or off and unfolds nothing", { skip: !browser && "no Chromium, or not built" }, async () => {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addScriptTag({ content: src });
  const { labels, ...hass } = mockHass("en");
  const r = await page.evaluate(async (h) => {
    const root = document.querySelector("#root");
    const el = document.createElement("climate-air-overview-card");
    el.setConfig({ type: "custom:climate-air-overview-card", show_all: true });
    root.append(el);
    const calls = [];
    el.hass = { ...h, callService: async (...a) => void calls.push(a) };
    const sizes = new Set();
    for (const width of [800, 440, 360]) {
      root.style.width = `${width}px`;
      await new Promise((r) => setTimeout(r, 60));
      for (const b of el.shadowRoot.querySelectorAll(".pw")) {
        const { width: w, height, right } = b.getBoundingClientRect();
        sizes.add([w, height, right <= b.parentElement.getBoundingClientRect().right].join());
      }
    }
    const b = el.shadowRoot.querySelector(".pw");
    b.click();
    return { sizes: [...sizes], called: calls.length > 0, open: !el.shadowRoot.querySelector(".panel").hidden };
  }, JSON.parse(JSON.stringify(hass)));
  assert.deepEqual(r, { sizes: ["40,40,true"], called: true, open: false });
  await page.close();
});
