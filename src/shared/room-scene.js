// ── The room behind the picture (`room_type`) ──
// The wall, the floor and the quiet furniture of a room, the same as in ha-light-card (copied: the ha-* projects share no
// code). `none`: a plain wall. Not set, the picture keeps the place it has by itself.
import { SR_DECOR_PARTS } from "./room-furniture.js";

export const ROOM_TYPES = ["none", "living", "kitchen", "dining", "bedroom", "kids", "bathroom", "toilets", "hallway", "entry", "office", "laundry", "loggia", "garage", "nursery", "teen", "guest", "cinema", "gym", "games", "workshop", "cellar", "attic", "veranda", "terrace", "garden", "pool"];
/** The room asked for, or null for the usual picture. */
export const roomTypeOf = (config) => (ROOM_TYPES.includes(config?.room_type) ? config.room_type : null);

let srIdPrefix = "";
let srIdCount = 0;
const srCountIds = (prefix) => {
  srIdPrefix = prefix;
  srIdCount = 0;
};
const srNextId = () => `sr-${srIdPrefix}${++srIdCount}`;

// The day or night colours of a scene: called with the two values, it gives the one to use. `t`, `t2` and `hi` are quiet
// tones of the wall, for what must stay behind the subject.
const srScenePalette = ([day, dark, ground, darkGround], night) => {
  const k = (d, n) => (night ? n : d);
  k.n = night;
  k.wall = night ? dark : day;
  k.floor = night ? darkGround : ground;
  k.t = night ? srMixHex(k.wall, "#ffffff", 0.075) : srMixHex(k.wall, "#40526a", 0.115);
  k.t2 = night ? srMixHex(k.wall, "#ffffff", 0.13) : srMixHex(k.wall, "#40526a", 0.2);
  k.hi = night ? srMixHex(k.wall, "#ffffff", 0.04) : srMixHex(k.wall, "#ffffff", 0.55);
  return k;
};
const srMixHex = (a, b, t) => {
  const at = (c, i) => Number.parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
};
const srGreyed = (c, t) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
  const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b).toString(16).padStart(2, "0");
  return srMixHex(c, `#${y}${y}${y}`, t);
};

// Pulls every colour of a drawing towards the wall, `m` from 0 (as it is) to 1 (the wall).
const srMuted = (k, svg, m = k(0.56, 0.6)) =>
  svg.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (c) => {
    const full = c.length === 4 ? `#${[...c.slice(1)].map((x) => x + x).join("")}` : c;
    return full === "#000000" ? full : srMixHex(srGreyed(full, 0.42), k.wall, m);
  });

// Shapes, as markup.
const srRectSvg = (x, y, w, h, f, rx = 0, e = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${rx ? ` rx="${rx}"` : ""} ${e}/>`;

// A shape filled with one colour fading from `o1` to `o2`: light spilling on the floor, a beam.
const srFadeSvg = (d, c, o1, o2, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
  const i = srNextId();
  return `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c}" stop-opacity="${o1}"/><stop offset="1" stop-color="${c}" stop-opacity="${o2}"/></linearGradient><path d="${d}" fill="url(#${i})"/>`;
};
const srDotSvg = (x, y, r, f, e = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const srPathSvg = (d, f = "none", s = null, w = 2, e = "") =>
  `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ""} ${e}/>`;

// Fades a drawing in from x `a` to x `b_`.
const srFadedIn = (g, a = 202, b_ = 262) => {
  const i = srNextId();
  return `<linearGradient id="${i}l" gradientUnits="userSpaceOnUse" x1="${a}" y1="0" x2="${b_}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${i}" maskUnits="userSpaceOnUse" x="150" y="-20" width="320" height="120"><rect x="150" y="-20" width="320" height="120" fill="url(#${i}l)"/></mask><g mask="url(#${i})">${g}</g>`;
};

// Wall and floor, by day and by night.
const SR_WALLS = {
  warm: ["#f6ecdf", "#2a2521", "#c08a5b", "#59402c"],
  peach: ["#fdebdc", "#30241f", "#c99a68", "#5b4130"],
  ice: ["#e6ecfa", "#1e2538", "#c99a68", "#5b4130"],
  lilac: ["#ece6fb", "#262040", "#c08a5b", "#59402c"],
  cool: ["#e2f0f3", "#1f2c33", "#b4bec8", "#46505c"],
  aqua: ["#ddf1f4", "#1a2d35", "#c08a5b", "#59402c"],
  mint: ["#e4f1e7", "#1f2b27", "#c99a68", "#5b4130"],
  hall: ["#e6efe8", "#232d2b", "#b4bec8", "#46505c"],
  deck: ["#dbeefb", "#16233d", "#c08a5b", "#59402c"],
  stone: ["#e4e3df", "#26282d", "#98a1ab", "#4b535e"],
  attic: ["#f4e4c9", "#2c2419", "#c08a5b", "#59402c"],
  front: ["#fbdcae", "#3a3027", "#98a1ab", "#4b535e"],
  sky: ["#dbeefb", "#16233d", "#67b946", "#2c5a3f"],
};
const SR_SKY_WALLS = ["sky", "deck"];
const SR_WALL_COVERS = { warm: "stripes", cool: "bricks", peach: "stripes", lilac: "stripes", aqua: "bricks", hall: "stripes", stone: "bricks", attic: "boards" };
const srBand = (y, h, c) =>
  srRectSvg(-1200, y, 1656, h, c);
const srTiled = (w, h, inner, x, y, ww, hh, e = "") => {
  const i = srNextId();
  return `<pattern id="${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${inner}</pattern><rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="url(#${i})" ${e}/>`;
};
const srCloudSvg = (x, y, z, k, o = 1) => {
  const c = k("#ffffff", "#3b4c6c");
  const d = k("#c3dcef", "#2a3a57");
  return `<g transform="translate(${x} ${y}) scale(${z})" opacity="${o}">` + [[-17, 0, 7.5], [-8, -7, 9.5], [5, -10, 12], [17, -3, 9], [25, 2, 5.6]].map(([a, b_, r]) => srDotSvg(a, b_, r, c)).join("") +
    srRectSvg(-25, -2, 56, 9.6, c, 4.8) + srPathSvg("M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6", "none", d, 1.5) + srPathSvg("M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4", "none", "#ffffff", 1.5, `opacity="${k(0.9, 0.2)}"`) +
    "</g>";
};
const srTreeSvg = (x, y, z, k, kind = 0) => {
  const [a, b_, t] = [k("#86bd78", "#2a5a45"), k("#a3d093", "#356a52"), k("#a5815c", "#4b3d33")];
  if (kind) {
    return `<g transform="translate(${x} ${y}) scale(${z})">` + srRectSvg(-1.5, -7, 3, 7, t) + [[20, 10, a], [27, 8, b_], [33, 5.6, a]].map(([h, w, c]) => srPathSvg(`M0 ${-h}L${w} ${-h + 13}H${-w}Z`, c)).join("") +
      "</g>";
  }
  return `<g transform="translate(${x} ${y}) scale(${z})">` + srRectSvg(-1.6, -12, 3.2, 12, t) + srDotSvg(-6, -15, 7, a) +
    srDotSvg(6, -15, 7, a) + srDotSvg(0, -22, 9, a) + srDotSvg(-3, -24, 5, b_) + srDotSvg(4, -17, 3.4, b_) + "</g>";
};

// The wall (or the sky) of any width: the scene stands on its right edge (x 456), its textures repeat to the left.
const srWallSvg = (k, key) => {
  let g, j;
  const w = k.wall;
  let o = srBand(0, 80.5, w);
  if (SR_SKY_WALLS.includes(key)) {
    o += srFadeSvg("M-1200 0H456V80H-1200Z", k("#8fc9f2", "#0c1730"), 0.75, 0);
    if (k.n) {
      o += srTiled(290, 80, [[26, 10, 0.8, 0.8], [52, 22, 0.6, 0.6], [82, 7, 0.9, 0.9], [116, 18, 0.6, 0.6], [192, 9, 0.8, 0.8], [224, 24, 0.7, 0.7], [258, 12, 0.9, 0.9], [4, 30, 0.6, 0.5], [150, 8, 0.6, 0.4]].map(([x, y, r, a]) => srDotSvg(x, y, r, "#fff", `opacity="${a}"`)).join(""), -1200, 0, 1656, 40);
    }
    o += srCloudSvg(232, 17, 0.5, k, 0.9) + srCloudSvg(424, 20, 0.62, k, 0.85);
    if (key !== "earth") {
      g = srPathSvg("M180 80Q230 50 292 60T402 54T470 58V80Z", srMixHex(w, k("#7fbf6d", "#2b5e46"), k(0.4, 0.5))) + srPathSvg("M180 80Q250 64 316 70T470 66V80Z", srMixHex(w, k("#69b25a", "#2f6a4c"), k(0.6, 0.62)));
      for (const [x, y, z, kd] of [[214, 68, 0.62, 1], [226, 70, 0.8, 0], [424, 64, 0.75, 0], [440, 68, 0.7, 1], [450, 68, 0.9, 1]]) {
        g += `<g opacity="${k(0.75, 0.8)}">${srTreeSvg(x, y, z, k, kd)}</g>`;
      }
      o += srFadedIn(g, 176, 250);
    }
    return o;
  }
  o += srFadeSvg("M-1200 0H456V80H-1200Z", k("#6b5a48", "#000000"), 0, k(0.1, 0.22));
  const v = (SR_WALL_COVERS[key] ?? "plain");
  if (v === "stripes") {
    o += srTiled(16, 80, srRectSvg(4, 0, 8, 80, "#ffffff"), -1200, 0, 1656, 74, `opacity="${k(0.3, 0.028)}"`);
  }
  if (v === "bricks") {
    j = srMixHex(w, k("#3f6c80", "#ffffff"), k(0.13, 0.06));
    o += srTiled(18, 18, srPathSvg("M0 8.5H18M0 17.5H18M4 8.5V17.5M13 0V8.5M13 17.5V18", "none", j, 0.8), -1200, 0, 1656, 74);
  }
  if (v === "boards") {
    j = srMixHex(w, k("#a9773a", "#000000"), k(0.26, 0.3));
    return o + srTiled(240, 80, srPathSvg("M0 8H240M0 16H240M0 24H240M0 32H240M0 40H240M0 48H240M0 56H240M0 64H240M0 72H240", "none", j, 1) + srPathSvg("M0 9H240M0 17H240M0 25H240M0 33H240M0 41H240M0 49H240M0 57H240M0 65H240M0 73H240", "none", "#ffffff", 0.7, `opacity="${k(0.4, 0.05)}"`) + srPathSvg("M6 8v8M62 32v8M214 16v8M38 56v8M200 48v8M120 64v8M150 16v8", "none", j, 1), -1200, 0, 1656, 80);
  }
  const sk = k("#ffffff", "#59616f");
  return o + srBand(73.5, 7, sk) + srBand(73.5, 1, srMixHex(sk, "#5b6778", 0.22)) + srBand(78.6, 1.4, srMixHex(sk, "#5b6778", 0.18));
};
const srTuftSvg = (x, y, c, z = 1) =>
  srPathSvg(`M${x} ${y}q${-1 * z} ${-4 * z} ${-3 * z} ${-5 * z}M${x} ${y}v${-6.5 * z}M${x} ${y}q${1 * z} ${-4 * z} ${3 * z} ${-5 * z}`, "none", c, 1.1);

// The 10 px of floor under it.
const srFloorSvg = (k, key) => {
  const c = k.floor;
  const dk = srMixHex(c, "#000000", 0.2);
  const hi = srMixHex(c, "#ffffff", k(0.25, 0.12));
  let o = srBand(80, 10, c);
  if (key === "sky") {
    o += srTiled(40, 90, srPathSvg("M10 80h20l-6 10h-20Z", srMixHex(c, "#ffffff", 0.12)), -1200, 80, 1656, 10) + [[206, 0.9], [236, 0.7], [284, 0.8], [398, 0.9], [420, 0.7], [446, 1]].map(([x, z]) => srTuftSvg(x, 82, srMixHex(c, k("#2f7d22", "#6fbf83"), 0.45), z)).join("");
    return o + srBand(80, 1.2, hi) + [[222, 84, "#fff"], [262, 86, "#ffe27a"], [412, 85, "#ff9fb5"], [436, 87, "#fff"]].map(([x, y, q]) => srDotSvg(x, y, 1.2, q, `opacity="${k(1, 0.6)}"`)).join("");
  }
  if (key === "road") {
    return o + srBand(80, 2.2, srMixHex(c, "#ffffff", 0.35)) + srTiled(26, 90, srPathSvg("M6 86h14", "none", k("#ffffff", "#c3ccda"), 1.4), -1200, 82.5, 1656, 7.5);
  }
  if (["hall", "cool"].includes(key)) {
    return o + srTiled(24, 90, srPathSvg("M12 80v10", "none", dk, 0.9), -1200, 80, 1656, 10) + srBand(80, 1.4, hi) + srBand(81.4, 0.8, dk);
  }
  if (key === "front") {
    return o + srBand(80, 3, hi) + srBand(83, 0.9, dk) + srTiled(34, 90, srPathSvg("M20 80v3", "none", dk, 0.8), -1200, 80, 1656, 3);
  }
  if (key === "earth") {
    return o + srTiled(116, 90, srPathSvg("M0 80H116v3q-15 2 -29 0t-29 0t-29 1t-29 -1Z", k("#6fae4e", "#2f5f42")) + srDotSvg(40, 87, 1.6, hi) + srDotSvg(98, 87, 1.6, hi), -1200, 80, 1656, 10);
  }
  return o + srBand(80, 1.3, hi) + srBand(81.3, 0.8, dk) + srTiled(46, 90, srPathSvg("M8 81v4.4M31 85.4v4.6", "none", dk, 0.9) + srPathSvg("M18 83.2h11M38 87.6h8M0 87.6h1", "none", srMixHex(c, "#000000", 0.09), 0.7), -1200, 80, 1656, 10) +
    srBand(85.2, 0.7, srMixHex(c, "#000000", 0.13));
};

// The wall and the floor of each room, when the light is in one.
const SR_ROOM_PLACES = {
  none: ["warm", "parquet"],
  living: ["warm", "parquet"],
  kitchen: ["cool", "tiles"],
  dining: ["peach", "parquet"],
  bedroom: ["lilac", "parquet"],
  kids: ["peach", "parquet"],
  bathroom: ["aqua", "tiles"],
  toilets: ["mint", "tiles"],
  hallway: ["hall", "parquet"],
  entry: ["warm", "tiles"],
  office: ["ice", "parquet"],
  laundry: ["cool", "tiles"],
  loggia: ["deck", "deck"],
  garage: ["ice", "concrete"],
  nursery: ["mint", "parquet"],
  teen: ["ice", "parquet"],
  guest: ["warm", "parquet"],
  cinema: ["lilac", "parquet"],
  gym: ["aqua", "concrete"],
  games: ["peach", "parquet"],
  workshop: ["hall", "concrete"],
  cellar: ["stone", "concrete"],
  attic: ["attic", "parquet"],
  veranda: ["deck", "tiles"],
  terrace: ["deck", "deck"],
  garden: ["deck", "lawn"],
  pool: ["deck", "concrete"],
};
const SR_FLOORS = { parquet: "warm", tiles: "cool", concrete: "front", deck: "deck", lawn: "sky" };

// Drawn once by room, by day and by night: the cards are redrawn at every state change of the house.
const srDrawn = new Map();
/**
 * The room over the whole width of the banner, its furniture at the right (256 × 90, the floor at 80). `clear`: the part kept calm behind
 * what the card shows, its middle and its radii.
 */
export const roomBackdrop = (type, night, clear) => {
  const key = `${type} ${night} ${clear}`;
  if (!srDrawn.has(key)) {
    srCountIds("room");
    const [place, ground] = SR_ROOM_PLACES[type];
    const floor = SR_FLOORS[ground];
    const k = srScenePalette([...SR_WALLS[place].slice(0, 2), ...SR_WALLS[floor].slice(2)], night);
    const tidy = (svg) => svg.replace(/-?\d*\.\d{3,}/g, (v) => String(Number(Number(v).toFixed(2))));
    const walls = tidy(srWallSvg(k, place) + srFloorSvg(k, floor));
    // A neutral room has its wall and its floor, nothing else
    const furniture = type === "none" ? "" : `<svg class="room-furniture" viewBox="200 0 256 90" aria-hidden="true" focusable="false">${tidy(srDecor(k, SR_DECOR_PARTS[type], clear))}</svg>`;
    srDrawn.set(key, `<svg class="room-backdrop" width="100%" height="90" aria-hidden="true" focusable="false"><svg x="100%" overflow="visible"><g transform="translate(-456 0)">${walls}</g></svg></svg>${furniture}`);
  }
  return srDrawn.get(key);
};
// The furniture, muted, with its clearing
const srDecor = (k, drawing, [x, y, rx, ry]) => {
  const id = srNextId();
  const g = srMuted(k, drawing.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, k("$1", "$2")), k(0.4, 0.44));
  const stop = (at, o) => `<stop offset="${at}" stop-color="${k.wall}" stop-opacity="${o}"/>`;
  return `${g}<radialGradient id="${id}">${stop(0, 0.9)}${stop(0.62, 0.7)}${stop(1, 0)}</radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
};
// The furniture fades in right of the header's text, whatever its length: --room-text is where it ends, from the furniture's left edge.
export const fitRoom = (root) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".room-furniture")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = box.left;
  for (const n of banner.querySelectorAll(":is(.name, .sub, .bsub, .line2, .chip, .st)")) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  banner.style.setProperty("--room-text", `${Math.round(Math.min(end - box.left, box.width * 0.6))}px`);
};
// On a narrow card, the wall alone behind the text
export const ROOM_STYLE = `
  .banner .room-backdrop { position: absolute; inset: 0; width: 100%; height: 90px; }
  .banner .room-furniture { position: absolute; right: 0; top: 0; width: 256px; height: 90px;
    -webkit-mask-image: linear-gradient(90deg, transparent var(--room-text, 0px), #000 calc(var(--room-text, 0px) + 48px)); mask-image: linear-gradient(90deg, transparent var(--room-text, 0px), #000 calc(var(--room-text, 0px) + 48px)); }
  @container (max-width: 300px) { .banner .room-furniture { display: none; } }
`;
