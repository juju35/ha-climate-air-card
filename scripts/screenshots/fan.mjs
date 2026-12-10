// Renders the fan cards (the standing fan and the ceiling fan) with the mock home and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/fan.mjs
import { pair, shoot } from "./harness.mjs";
import { IR_FAN, mockHass } from "./mock.mjs";

const entity = "fan.bedroom_fan_fan";
const sb = (lang, changes) => mockHass(lang, changes, { switchbot: true });


await shoot({
  prefix: "fan",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity } }),
});

await shoot({
  prefix: "fan",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity } }),
});

// The ceiling fan (Bond style), turning with its light on: full and mini card.
await shoot({
  prefix: "fan-ceiling",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity: "fan.ceiling_fan" } }),
});

await shoot({
  prefix: "fan-ceiling",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity: "fan.ceiling_fan" } }),
});

// The SwitchBot Circulator Fan (over Bluetooth): the circulator, picked from its model, oscillating.
// Captures: fan-circulator-card, fan-circulator-mini (and their -dark twins).
await shoot({
  prefix: "fan-circulator",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.study_fan" } }),
});

await shoot({
  prefix: "fan-circulator",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.study_fan" } }),
});

// SwitchBot Standing Circulator Fan (Cloud, « Standing Fan »): the circulator on its pole, picked from its model.
// Captures: fan-circulator-standing-card (and its -dark twin).
await shoot({
  prefix: "fan-circulator-standing",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: sb(lang), config: { entity: "fan.hall_fan" } }),
});

// Midea: a tower fan, oscillating.
// Captures: fan-tower-card, fan-tower-mini (and their -dark twins).
const md = (lang, changes) => mockHass(lang, changes, { midea: true });
await shoot({
  prefix: "fan-tower",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: md(lang), config: { entity: "fan.office_tower_fan" } }),
});

await shoot({
  prefix: "fan-tower",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: md(lang), config: { entity: "fan.office_tower_fan" } }),
});

// A fan on a Zigbee smart plug (#135): off / standby / running read from the plug's power, its speed estimated from
// power_speeds, the plug on the wall of the header. Captures: fan-plug-card, fan-plug-mini (and their -dark twins).
const plug = (lang) => mockHass(lang, {}, { plug: true });
const plugFan = { entity: "switch.living_room_fan_plug", power_speeds: [18, 26, 34] };
await shoot({
  prefix: "fan-plug",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: plug(lang), config: plugFan }),
});

await shoot({
  prefix: "fan-plug",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: plug(lang), config: plugFan }),
});

// The same fan when Home Assistant cannot confirm its motor turns (#141): on an unmetered plug (no power sensor), the
// plug on shows « Plug on », the fan still; with a power reading cached from before the plug was switched back on, the
// state is unknown. Captures: fan-plug-unmetered-card, fan-plug-unknown-card (and their -dark twins).
const PLUG_POWER = "sensor.living_room_fan_plug_power";
const unmetered = (lang) => {
  const h = plug(lang);
  delete h.states[PLUG_POWER];
  delete h.entities[PLUG_POWER];
  return h;
};
const staleReading = (lang) => {
  const h = plug(lang);
  h.states["switch.living_room_fan_plug"].last_changed = "2026-12-10T12:00:00Z";
  h.states[PLUG_POWER].last_updated = "2026-12-10T11:40:00Z";
  return h;
};
await shoot({
  prefix: "fan-plug-unmetered",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: unmetered(lang), config: { entity: "switch.living_room_fan_plug" } }),
});

await shoot({
  prefix: "fan-plug-unknown",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: staleReading(lang), config: plugFan }),
});

// The same fan driven over infrared by a Zigbee IR blaster (Zigbee2MQTT): its speeds, modes, oscillation, timer and a
// free key, the natural mode just sent. Captures: fan-ir-card, fan-ir-mini (and their -dark twins).
await shoot({
  prefix: "fan-ir",
  tag: "climate-air-fan-card",
  shots: pair("card"),
  setup: (_s, lang) => ({ hass: plug(lang), config: { ...plugFan, ir: IR_FAN }, open: '[data-action="irmode"][data-value="natural"]' }),
});

await shoot({
  prefix: "fan-ir",
  tag: "climate-air-fan-mini-card",
  shots: pair("mini"),
  setup: (_s, lang) => ({ hass: plug(lang), config: { ...plugFan, ir: IR_FAN } }),
});
