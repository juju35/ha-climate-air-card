// Renders the air purifier cards with the mock home and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/purifier.mjs
import { pair, shoot } from "./harness.mjs";
import { mockHass } from "./mock.mjs";

const entity = "fan.living_room_purifier_air_purifier";
const sb = (lang, changes) => mockHass(lang, changes, { switchbot: true });


await shoot({
  prefix: "purifier",
  tag: "climate-air-purifier-card",
  // "card": the living room purifier; "alert": the bedroom one, moderate air and a filter to replace.
  shots: [...pair("card"), ...pair("alert", { entity: "fan.bedroom_purifier" })],
  setup: (s, lang) => ({ hass: mockHass(lang), config: { entity: s.entity || entity } }),
});

await shoot({
  prefix: "purifier",
  tag: "climate-air-purifier-mini-card",
  // The four illustrations: the tower (mini), a round purifier, a square box and a Dyson-style bladeless loop.
  shots: [...pair("mini"), ...pair("round", { illustration: "cylinder" }), ...pair("box", { illustration: "box" }), ...pair("dyson", { illustration: "dyson" })],
  setup: (s, lang) => ({ hass: mockHass(lang), config: { entity, ...(s.illustration ? { illustration: s.illustration } : {}) } }),
});

// Another room behind the device. Captures: purifier-room (and its -dark twin).
await shoot({
  prefix: "purifier",
  tag: "climate-air-purifier-mini-card",
  shots: pair("room"),
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity: "fan.bedroom_purifier", room_type: "bedroom" } }),
});

// SwitchBot: the Air Purifier Table (picked from its model) and the Air Purifier (mini card).
// Captures: purifier-switchbot-card, purifier-switchbot-mini (and their -dark twins).
await shoot({
  prefix: "purifier-switchbot",
  tag: "climate-air-purifier-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.study_purifier" } }),
});

await shoot({
  prefix: "purifier-switchbot",
  tag: "climate-air-purifier-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.study_purifier", illustration: "switchbot" } }),
});

// SwitchBot Air Purifier PM2.5 (Cloud, the one without a table), picked from its model.
// Captures: purifier-switchbot-plain-card (and its -dark twin).
await shoot({
  prefix: "purifier-switchbot-plain",
  tag: "climate-air-purifier-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.hall_purifier" } }),
});

// Midea (core integration): an air purifier driven by its power switch, its fan speed and mode as selects.
// Captures: purifier-midea-card, purifier-midea-mini (and their -dark twins).
const md = (lang, changes) => mockHass(lang, changes, { midea: true });
await shoot({
  prefix: "purifier-midea",
  tag: "climate-air-purifier-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: md(lang), config: { entity: "switch.office_purifier_power" } }),
});

await shoot({
  prefix: "purifier-midea",
  tag: "climate-air-purifier-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: md(lang), config: { entity: "switch.office_purifier_power" } }),
});
