// Shared by the screenshot scripts: theme variables, <ha-card> / <ha-icon> stand-ins, and the render loop.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as mdi from "@mdi/js";
import { chromium } from "playwright";
import { seekAnimations } from "./frames.mjs";
import { writeBufferIfChanged, writeIfChanged } from "./write-if-changed.mjs";
import { mine } from "./shard.mjs";

export const root = fileURLToPath(new URL("../..", import.meta.url));
const cardJs = readFileSync(`${root}dist/ha-climate-air-card.js`, "utf8");
// Where the screenshot pages load dist/ from (served by page.route, nothing leaves the machine).
const DIST_URL = "https://cards.test/";

// Every mdi:* icon the cards or the mock data can use, as SVG paths for the <ha-icon> stand-in.
const iconsFor = (extra) => {
  const icons = {};
  for (const name of new Set([...cardJs.match(/mdi:[a-z0-9-]+/g), ...extra])) {
    const key = `mdi${name.slice(4).replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase())}`;
    if (mdi[key]) icons[name.slice(4)] = mdi[key];
  }
  return icons;
};

const THEMES = {
  light: {
    "--primary-background-color": "#e8eaed", "--secondary-background-color": "#ececec", "--card-background-color": "#ffffff",
    "--primary-text-color": "#212121", "--secondary-text-color": "#727272", "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111", "--secondary-background-color": "#282828", "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1", "--secondary-text-color": "#9b9b9b", "--divider-color": "rgba(225,225,225,.12)",
  },
};
const COMMON = {
  "--primary-color": "#03a9f4", "--info-color": "#039be5", "--success-color": "#43a047", "--warning-color": "#ffa600", "--error-color": "#db4437",
  "--text-primary-color": "#ffffff",
};

const haElements = (icons) => `
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-card", class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).innerHTML =
      "<style>:host{display:block;background:var(--card-background-color);border-radius:12px;" +
      "border:1px solid var(--divider-color);color:var(--primary-text-color);overflow:hidden}</style><slot></slot>";
  }
});
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this._draw(); }
  attributeChangedCallback() { this._draw(); }
  _draw() {
    const path = ICONS[(this.getAttribute("icon") || "").replace("mdi:", "")] || "";
    this.style.display = "inline-flex";
    this.innerHTML = '<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="' + path + '"/></svg>';
  }
});`;

const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  :root { ${Object.entries({ ...THEMES[theme], ...COMMON }).map(([k, v]) => `${k}:${v};`).join("")} }
  body { margin: 0; padding: 16px; background: var(--primary-background-color); color: var(--primary-text-color);
         font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
</style></head><body><div id="root"></div></body></html>`;

// Card widths: 460px for the full cards and the overview, 380px for the mini cards.
const widthFor = (tag) => (tag.endsWith("-mini-card") ? 380 : 460);

// A light shot and its dark twin, both in English: pair("on", { on: X }).
export const pair = (file, extra = {}) => [
  { file, theme: "light", ...extra },
  { file: `${file}-dark`, theme: "dark", ...extra },
];

// Mounts `tag` (configured by setup(shot, "en")) on a fresh page — the card's script declares top-level names,
// which cannot be evaluated twice in one page — and returns the page.
const openCard = async (browser, { tag, label, s, iconMap, setup }) => {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1000, height: 2000 } });
  page.on("pageerror", (err) => console.error(`pageerror (${label}): ${err.message}`));
  const { hass, config, open } = setup(s, "en");
  // The bundle is served from dist/ under a URL, as Home Assistant does, so the files it fetches next to itself
  // (brand logos) load too.
  const pending = new Set();
  page.on("request", (req) => req.url().startsWith(DIST_URL) && pending.add(req));
  page.on("requestfinished", (req) => pending.delete(req));
  page.on("requestfailed", (req) => pending.delete(req));
  await page.route(`${DIST_URL}**`, (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!/^[\w.-]+\.js$/.test(file) || !existsSync(`${root}dist/${file}`)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({
      status: 200,
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: readFileSync(`${root}dist/${file}`, "utf8"),
    });
  });
  await page.setContent(pageHtml(s.theme, widthFor(tag)));
  await page.addScriptTag({ content: haElements(iconMap) });
  await page.addScriptTag({ url: `${DIST_URL}ha-climate-air-card.js` });
  await page.evaluate(
    ({ tag, hass, config, dark, open }) => {
      const el = document.createElement(tag);
      el.setConfig({ type: `custom:${tag}`, ...config });
      const h = { ...hass, language: hass.language, themes: { darkMode: dark }, callService: async () => {} };
      // Home Assistant's translated states and attribute values, from the mock's `labels`.
      if (hass.labels) {
        h.formatEntityState = (st, v) => hass.labels[v ?? st.state] ?? v ?? st.state;
        h.formatEntityAttributeValue = (_st, _attr, v) => hass.labels[v] ?? v;
      }
      el.hass = h;
      document.getElementById("root").appendChild(el);
      // A mouse click (detail 1), not a keyboard one: no focus ring left in the shot.
      if (open) el.shadowRoot.querySelector(open).dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
    },
    { tag, hass, config, dark: s.theme === "dark", open },
  );
  // Until the logo files the card asked for are in and drawn.
  for (let i = 0; i < 100 && pending.size; i++) await page.waitForTimeout(20);
  await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
  return page;
};

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so anti-aliased edges depended on the frames drawn before (CI timing).
const launch = () =>
  chromium.launch({ args: ["--disable-partial-raster"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

// Renders each shot of `shots` ({ file, theme, ... }) into screenshots/<prefix>-<file>.png.
// `setup(shot, lang)` returns { hass, config, open? } for that shot; every shot is in English.
export const shoot = async ({ prefix, tag, shots, setup, icons = [] }) => {
  const iconMap = iconsFor(icons);
  const browser = await launch();
  const tmp = mkdtempSync(join(tmpdir(), "ca-shots-"));
  for (const s of shots.filter(mine)) {
    const page = await openCard(browser, { tag, label: `${prefix}-${s.file}`, s, iconMap, setup });
    await page.waitForTimeout(400);
    // Every animation (in the shadow roots too) paused at its start: the same shot is the same pixels on every run.
    // A static card has none, which seekAnimations reports by throwing.
    await page.evaluate(seekAnimations, 0).catch(() => {});
    const out = `screenshots/${prefix}-${s.file}.png`;
    // The card on the theme background, with the body's 16px padding around it.
    const box = await page.locator("#root").boundingBox();
    const png = await page.screenshot({
      clip: { x: 0, y: 0, width: widthFor(tag) + 32, height: Math.ceil(box.height) + 32 },
      animations: "disabled",
    });
    // Rewritten only when the pixels differ from the committed file.
    console.log(writeBufferIfChanged(png, join(tmp, "shot.png"), `${root}${out}`) ? out : `${out} (unchanged)`);
    await page.close();
  }
  await browser.close();
  rmSync(tmp, { recursive: true });
};

// Records `tag` (configured by setup) as a looping GIF screenshots/<file>.gif — needs ffmpeg on PATH. Every
// animation, in the cards' shadow roots too, is paused and stepped frame by frame (seekAnimations), so the GIF is
// identical whatever the machine's speed.
export const animate = async ({ file, tag, setup, theme = "light", icons = [], fps = 20, seconds = 3 }) => {
  if (!mine()) return;
  const iconMap = iconsFor(icons);
  const browser = await launch();
  const page = await openCard(browser, { tag, label: file, s: { file, theme }, iconMap, setup });
  await page.waitForTimeout(300);
  const box = await page.locator("#root").boundingBox();
  const clip = { x: 0, y: 0, width: widthFor(tag) + 32, height: Math.ceil(box.height) + 32 };
  const dir = mkdtempSync(join(tmpdir(), "ca-frames-"));
  const frames = Math.round(fps * seconds);
  for (let i = 0; i < frames; i++) {
    await page.evaluate(seekAnimations, (i * 1000) / fps);
    await page.screenshot({ path: join(dir, `f${String(i).padStart(3, "0")}.png`), clip });
  }
  await browser.close();
  const out = join(dir, "out.gif");
  // Halve the retina capture and build a per-clip palette: the colours stay clean and the file stays small.
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "f%03d.png"),
    "-vf", `scale=${clip.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    "-loop", "0", out,
  ]);
  // Rewritten only when a frame's pixels differ from the committed GIF.
  const changed = writeIfChanged(out, `${root}screenshots/${file}.gif`);
  rmSync(dir, { recursive: true });
  console.log(`screenshots/${file}.gif${changed ? "" : " (unchanged)"}`);
};
