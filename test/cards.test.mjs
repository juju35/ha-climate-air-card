import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass } from "./hass.mjs";
import { load, mount } from "./load.mjs";
import { addToug } from "./toug.mjs";

const lib = load();
const html = (el) => el.shadowRoot.innerHTML;

test("every card and its editor are registered", () => {
  for (const [tag, cls] of Object.entries(lib.cards)) {
    assert.ok(cls, tag);
    assert.ok(lib.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.equal(lib.window.customCards.length, 13);
  assert.ok(!lib.customElements.get("climate-air-thermostat-card"), "the thermostat card moved to ha-heating-card");
});

test("purifier: air quality, filter, presets and options", () => {
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" }, makeHass());
  const out = html(el);
  assert.match(out, /<span class="val">6<small> µg\/m³/);
  assert.match(out, /Good air/);
  assert.match(out, /76 %/);
  assert.match(out, /data-action="preset" data-value="Sleep"/);
  assert.match(out, /data-range="percentage"/);
  assert.match(out, /class="bdev k-purifier st-on running"/);
  // The favorite level only shows in the favorite preset.
  assert.doesNotMatch(out, /data-number="number\.living_room_purifier_favorite_fan_level"/);
  const fav = mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" },
    makeHass("en", { "fan.living_room_purifier_air_purifier": { preset_mode: "Favorite" } }));
  assert.match(html(fav), /data-number="number\.living_room_purifier_favorite_fan_level"/);
});

test("a filter life given as a time left is no percentage (#167)", () => {
  const id = "sensor.lg_ac_filter_remaining";
  const hours = (state, unit = "h", lang = "en") => {
    const h = makeHass(lang);
    h.states[id] = { entity_id: id, state, attributes: { friendly_name: "A/C Filter remaining", unit_of_measurement: unit } };
    return h;
  };
  const config = { entity: "climate.air_conditioner", show_filter: true, entities: { filter: id, filter_hours: id } };
  const out = html(mount(lib, "climate-air-aircon-card", config, hours("714")));
  assert.match(out, /Filter: 714 h left/);
  assert.doesNotMatch(out, /714 %|714 h</);
  // 8 hours are not 8 %: no alert before nothing is left.
  const few = html(mount(lib, "climate-air-aircon-card", config, hours("8")));
  assert.match(few, /Filter: 8 h left/);
  assert.doesNotMatch(few, /Replace the filter/);
  assert.match(html(mount(lib, "climate-air-aircon-card", config, hours("0"))), /chip alert[^>]*>.*Replace the filter/);
  // In its own language, in days, and next to hours of use.
  const days = html(mount(lib, "climate-air-aircon-mini-card", config, hours("30", "d", "fr")));
  assert.match(days, /reste 30 d/);
  // A percentage, or a figure without a unit, is read as before.
  for (const unit of ["%", ""]) assert.match(html(mount(lib, "climate-air-aircon-card", config, hours("15", unit))), /15 %/);
  assert.equal(lib.caFilterWear(lib.caFilterLife({ state: "8", attributes: { unit_of_measurement: "h" } }), 20), null);
  assert.equal(lib.caFilterWear(lib.caFilterLife({ state: "8", attributes: { unit_of_measurement: "%" } }), 20), "replace");
  assert.equal(lib.caFilterWear(lib.caFilterLife({ state: "unavailable", attributes: { unit_of_measurement: "h" } }), 20), null);
});

test("purifier: a worn filter is flagged, and its mode select replaces presets", () => {
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.bedroom_purifier" }, makeHass("fr"));
  const out = html(el);
  assert.match(out, /chip alert.*Filtre à changer/);
  assert.match(out, /Air moyen/);
  assert.match(out, /data-action="mode" data-value="manual"/);
  assert.match(out, /Purification/);
});

test("purifier off: no animation, idle color", () => {
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.bedroom_purifier" }, makeHass("en", { "fan.bedroom_purifier": { state: "off" } }));
  assert.doesNotMatch(html(el), /class="picture[^"]*running/);
  assert.match(html(el), /--ca-color:var\(--disabled-text-color/);
});

test("Dyson purifier: HEPA filter life, VOC and NO₂ readings", () => {
  const h = makeHass();
  h.devices.dev_dyson = { id: "dev_dyson", name: "Dyson Pure Cool", name_by_user: null, area_id: "office" };
  const add = (id, state, attributes) => {
    h.states[id] = { entity_id: id, state: String(state), attributes };
    h.entities[id] = { entity_id: id, device_id: "dev_dyson", area_id: null, platform: "mock" };
  };
  add("fan.dyson_pure_cool", "on", { preset_modes: ["Auto", "Manual"], preset_mode: "Auto", percentage: 30, percentage_step: 10, supported_features: 57, friendly_name: "Dyson Pure Cool" });
  add("sensor.dyson_pure_cool_pm_2_5", 5, { device_class: "pm25", unit_of_measurement: "µg/m³", friendly_name: "Dyson Pure Cool PM 2.5" });
  add("sensor.dyson_pure_cool_volatile_organic_compounds", 4, { friendly_name: "Dyson Pure Cool Volatile Organic Compounds Index" });
  add("sensor.dyson_pure_cool_nitrogen_dioxide", 1, { friendly_name: "Dyson Pure Cool Nitrogen Dioxide Index" });
  add("sensor.dyson_pure_cool_carbon_filter_life", 94, { unit_of_measurement: "%", friendly_name: "Dyson Pure Cool Carbon Filter Life" });
  add("sensor.dyson_pure_cool_hepa_filter_life", 76, { unit_of_measurement: "%", friendly_name: "Dyson Pure Cool HEPA Filter Life" });
  const out = html(mount(lib, "climate-air-purifier-card", { entity: "fan.dyson_pure_cool" }, h));
  assert.match(out, /76 %/); // the HEPA figure, not the carbon 94 %
  assert.doesNotMatch(out, /94 %/);
  assert.match(out, /VOC 4/);
  assert.match(out, /NO₂ 1/);
  // The bladeless loop illustration is picked from the model.
  assert.equal(lib.caVariant(h, "purifier", "fan.dyson_pure_cool"), "dyson");
  assert.match(out, /width="22\.8"/);
});

test("Philips purifier: the gas level, found by its translation key or picked with gas_entity (#163)", () => {
  const h = makeHass();
  h.devices.dev_philips = { id: "dev_philips", name: "Purifier", name_by_user: null, area_id: "office", manufacturer: "Philips" };
  const add = (id, state, attributes, translation_key) => {
    h.states[id] = { entity_id: id, state: String(state), attributes };
    h.entities[id] = { entity_id: id, device_id: "dev_philips", area_id: null, platform: "philips_airpurifier_coap", translation_key };
  };
  add("fan.philips", "on", { preset_modes: ["auto", "sleep"], preset_mode: "auto", supported_features: 56, friendly_name: "Purifier" });
  add("sensor.philips_pm2_5", 5, { device_class: "pm25", unit_of_measurement: "µg/m³" }, "pm25");
  // The integration leaves the gas entity unnamed: its ID is the device's alone.
  add("sensor.philips", 1, { unit_of_measurement: "L", friendly_name: "Purifier" }, "gas_level");
  add("sensor.philips_total_volatile_organic_compounds", 2, { unit_of_measurement: "L" }, "total_volatile_organic_compounds");
  const card = (config = {}, lang) => html(mount(lib, "climate-air-purifier-card", { entity: "fan.philips", ...config }, lang ? { ...h, language: lang } : h));
  // A level, not litres.
  assert.match(card(), /data-more-info="sensor\.philips"[^>]*>.*?Gas L1</);
  assert.match(card(), /VOC L2</);
  assert.doesNotMatch(card({ show_sensors: false }), /Gas L1/);
  h.states["sensor.other_gas"] = { entity_id: "sensor.other_gas", state: "3", attributes: {} };
  assert.match(card({ gas_entity: "sensor.other_gas" }), /Gas 3</);
  assert.match(card({ gas_entity: "sensor.other_gas", entities: { gas: "sensor.philips" } }), /Gas L1</);
  h.states["sensor.philips"].state = "unavailable";
  assert.doesNotMatch(card(), /Gas L/);
});

test("fan: speed, oscillation, natural wind and options", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, h);
  const out = html(el);
  assert.match(out, /class="bdev k-fan st-on running osc natural"/);
  assert.match(out, /--ca-spin:1\.13s/);
  assert.match(out, /Oscillation 90°/);
  assert.match(out, /data-press="button\.bedroom_fan_turn_left"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "oscillate" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "oscillate", { entity_id: "fan.bedroom_fan_fan", oscillating: false }]);
});

test("ceiling fan: guessed from the device, hung from the ceiling, its light and its direction", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-fan-card", { entity: "fan.ceiling_fan" }, h);
  const out = html(el);
  // A Bond (Olibra) fan is a ceiling fan: hung at the top of the room like a wall unit, its light on.
  assert.match(out, /class="bdev k-fan st-on running ceiling lit wall"/);
  assert.match(out, /<svg x="[\d.]+" y="0" [^>]*viewBox="2 0 96 51"/);
  assert.match(out, /class="bz b0 down"/);
  assert.match(out, /data-toggle="light\.ceiling_fan_light"[^>]*><ha-icon icon="mdi:ceiling-fan-light"><\/ha-icon>Light/);
  // The indicator light of the standing fan is not taken for a fan light.
  assert.doesNotMatch(html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, makeHass())), /ceiling-fan-light/);
  el._onClick({ composedPath: () => [{ dataset: { action: "direction" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "set_direction", { entity_id: "fan.ceiling_fan", direction: "reverse" }]);
  // Reversed and the light off: the blades and the breeze turn the other way, no glow.
  const rev = html(mount(lib, "climate-air-fan-card", { entity: "fan.ceiling_fan" }, makeHass("en", { "fan.ceiling_fan": { direction: "reverse" }, "light.ceiling_fan_light": { state: "off" } })));
  assert.match(rev, /class="bdev k-fan st-on running ceiling reverse wall"/);
  // `illustration` forces either drawing.
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: "fan.ceiling_fan", illustration: "fan" }, makeHass())), /class="bdev k-fan st-on running lit"/);
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan", illustration: "ceiling" }, makeHass())), /class="bdev k-fan st-on running ceiling osc natural wall"/);
  // The mini card has the light button, even with the fan off.
  const mini = html(mount(lib, "climate-air-fan-mini-card", { entity: "fan.ceiling_fan" }, makeHass("en", { "fan.ceiling_fan": { state: "off" } })));
  assert.match(mini, /class="round on" data-toggle="light\.ceiling_fan_light"/);
});

test("the header's subtitle does not repeat the mode the body shows: the room instead", () => {
  const sub = (tag, entity) => html(mount(lib, tag, { entity }, makeHass())).match(/<div class="sub">([^<]*)</)?.[1];
  // Fan: the hero's label (full card) and the compact lines (mini card) show the preset.
  const fan = html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, makeHass()));
  assert.match(fan, /<span class="lbl">Natural wind<\/span>/);
  assert.equal(sub("climate-air-fan-card", "fan.bedroom_fan_fan"), "Bedroom");
  assert.equal(sub("climate-air-fan-mini-card", "fan.bedroom_fan_fan"), "Bedroom");
  // Purifier: the full card's hero shows the air, so its subtitle keeps the preset; the compact lines show it.
  assert.equal(sub("climate-air-purifier-card", "fan.living_room_purifier_air_purifier"), "Living room · Auto");
  assert.equal(sub("climate-air-purifier-mini-card", "fan.living_room_purifier_air_purifier"), "Living room");
  const mini = html(mount(lib, "climate-air-purifier-mini-card", { entity: "fan.living_room_purifier_air_purifier" }, makeHass()));
  assert.match(mini, /class="line"><ha-icon[^>]*><\/ha-icon><span>Auto<\/span>/);
});

test("unavailable device: offline chip, no controls", () => {
  const el = mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, makeHass("en", { "fan.bedroom_fan_fan": { state: "unavailable" } }));
  assert.match(html(el), /Device offline/);
  assert.doesNotMatch(html(el), /data-range/);
  assert.doesNotMatch(html(el), /data-action="power"/);
});

test("air conditioner: temperatures, modes, compressor and swing", () => {
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("fr"));
  const out = html(el);
  assert.match(out, /25,5<small> °C/);
  assert.match(out, /→ 22 °C/);
  assert.match(out, /k-aircon st-cool running m-cool active swing-v/);
  assert.match(out, /Extérieur 31 °C/);
  assert.match(out, /640 W/);
  assert.match(out, /data-toggle="switch\.air_conditioner_eco"/);
  // Many modes: the selected one keeps its label, the others show only their icon.
  assert.match(out, /class="seg on" data-action="hvac" data-value="cool"[^>]*>.*<span>Froid<\/span>/);
  assert.match(out, /class="seg short" data-action="hvac" data-value="heat"/);
});

test("air conditioner: target steps add up and are sent once the taps stop", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp", "1");
  el._action("temp", "1");
  assert.match(html(el), /<span class="tval">23<small> °C<\/small>/);
  assert.equal(h.calls.length, 0);
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_temperature", { entity_id: "climate.air_conditioner", temperature: 23 }]]);
});

test("air conditioner: a pending target is sent right away when the card is detached", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp", "1");
  assert.equal(h.calls.length, 0);
  el.disconnectedCallback();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_temperature", { entity_id: "climate.air_conditioner", temperature: 22.5 }]]);
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.equal(h.calls.length, 1); // the debounce timer was cancelled, nothing is sent twice
});

test("heat pump: found by its hot water tank, with its temperatures, tank, modes and hot water controls", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass("fr");
  const el = mount(lib, "climate-air-heatpump-card", {}, h);
  const out = html(el);
  assert.equal(el._r.id, "climate.heat_pump");
  assert.match(out, /class="bdev k-heatpump st-heat running ph-heat active"/);
  assert.match(out, /20,5<small> °C/);
  assert.match(out, /Ballon 52 °C → 55 °C/);
  assert.match(out, /Extérieur 4 °C/);
  assert.match(out, /<span class="stt">Chauffe</);
  // The hot water target is a centred − / + stepper (issue #76), sent once the taps stop.
  assert.match(out, /data-action="setstep" data-value="water_heater\.heat_pump_hot_water\|1"/);
  assert.match(out, /class="seg on" data-action="dhwop" data-value="heat_pump"/);
  el._action("setstep", "water_heater.heat_pump_hot_water|1");
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["water_heater", "set_temperature", { entity_id: "water_heater.heat_pump_hot_water", temperature: 56 }]);
  el._action("dhwop", "eco");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["water_heater", "set_operation_mode", { entity_id: "water_heater.heat_pump_hot_water", operation_mode: "eco" }]);
  // Not an air conditioner, even though it can cool.
  assert.equal(mount(lib, "climate-air-aircon-card", {}, makeHass())._r.id, "climate.air_conditioner");
});

test("heat pump: told apart by its integration when it has neither a tank nor a heat pump name", () => {
  const h = makeHass();
  const add = (id, platform) => {
    h.states[id] = { entity_id: id, state: "heat", attributes: { friendly_name: "Living room", hvac_modes: ["off", "heat", "cool"], current_temperature: 20, temperature: 21 } };
    h.entities[id] = { entity_id: id, platform };
  };
  add("climate.nibe", "myuplink");
  add("climate.aquarea_zone_1", "aquarea");
  add("climate.yutaki_circuit_1", "hitachi_yutaki");
  add("climate.melcloud_split", "melcloud");
  // Each tile under its group heading, in the overview grouped by type.
  const ov = overview({ zoom: false }, h).body;
  const groupOf = (id) => {
    const at = ov.indexOf(`data-id="${id}"`);
    assert.ok(at >= 0, id);
    const heads = [...ov.slice(0, at).matchAll(/class="group">.*?<span>([^<]+)</g)];
    return heads.at(-1)?.[1];
  };
  for (const id of ["climate.nibe", "climate.aquarea_zone_1", "climate.yutaki_circuit_1"]) assert.equal(groupOf(id), "Heat pumps", id);
  // MELCloud also drives air conditioners: without a tank nor a heat pump name, it stays one.
  assert.equal(groupOf("climate.melcloud_split"), "Air conditioners");
});

test("heat pump: its overview tile widens its picture column so the unit and its tank do not cover the name", () => {
  const { el } = overview({ zoom: false });
  const css = el.shadowRoot.innerHTML;
  assert.match(css, /\.dev:has\(\.ic\.pic \.k-heatpump\) \{ grid-template-columns: 60px minmax\(0, 1fr\); \}/);
  assert.match(css, /\.ic\.pic:has\(\.k-heatpump\), \.ic\.pic \.picture\.k-heatpump \{ width: 60px; height: 47px; \}/);
});

test("heat pump: hot water through the valve, defrost and the backup heater", () => {
  const h = makeHass("en", {
    "sensor.heat_pump_three_way_valve": { state: "Domestic hot water" },
    "binary_sensor.heat_pump_defrost": { state: "on" },
    "binary_sensor.heat_pump_backup_heater": { state: "on" },
  });
  const out = html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump" }, h));
  assert.match(out, /class="bdev k-heatpump st-dhw running ph-dhw active defrost"/);
  assert.match(out, /<span class="stt">Defrosting</);
  assert.match(out, /Backup heater/);
  const off = html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump" }, makeHass("en", { "climate.heat_pump": { state: "off", hvac_action: "off" } })));
  assert.match(off, /class="bdev k-heatpump st-off ph-off"/);
});

test("heat pump: TOUG (T.One) driven by the select of its mode, found without a climate entity", () => {
  const h = addToug(makeHass("fr"));
  const el = mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, h);
  const out = html(el);
  assert.match(out, /<div class="name">T\.One AquaAir</);
  assert.match(out, /Séjour · Confort/);
  assert.match(out, /20,8<small> °C/);
  assert.match(out, /Ballon 48 °C/);
  assert.match(out, /class="seg on" data-action="hpmode" data-value="Confort"/);
  assert.match(out, /data-action="setstep" data-value="number\.t_one_thermostat\|1"/);
  el._action("hpmode", "Boost");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["select", "select_option", { entity_id: "select.t_one_mode_air", option: "Boost" }]);
  // Off is its « Off » option; on goes back to the last mode it ran in.
  el._action("power");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["select", "select_option", { entity_id: "select.t_one_mode_air", option: "Off" }]);
  h.states["select.t_one_mode_air"] = { ...h.states["select.t_one_mode_air"], state: "Off" };
  el.hass = { ...h };
  el._action("power");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["select", "select_option", { entity_id: "select.t_one_mode_air", option: "Confort" }]);
  // The valve on the hot water tank (« ECS »).
  assert.match(html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, addToug(makeHass("fr"), { valve: "ECS" }))), /ph-dhw/);
  // The overview finds it, with the Daikin one, under heat pumps; a select of another device is not one.
  const ov = overview({ zoom: false }, h).body;
  assert.match(ov, /data-id="select\.t_one_mode_air"/);
  assert.doesNotMatch(ov, /select\.(?!t_one_mode_air)/);
});

test("heat pump mini card: temperature, tank and outdoor temperature; a select-driven one turns on from its card", () => {
  const h = addToug(makeHass("fr"), { mode: "Off" });
  const el = mount(lib, "climate-air-heatpump-mini-card", { entity: "select.t_one_mode_air" }, h);
  const out = html(el);
  assert.match(out, /k-heatpump st-off ph-off/);
  assert.match(out, /<b>20,8 °C<\/b>/);
  assert.match(out, /Ballon 48 °C/);
  assert.match(out, /Extérieur 6 °C/);
  el._action("power");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["select", "select_option", { entity_id: "select.t_one_mode_air", option: "Confort" }]);
});

test("heat pump: TOUG multi-zone (T.One, #70) — a thermostat per room, hot water from sensors and faults", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = addToug(makeHass("fr"), { zones: true, fault: "Sonde ECS" });
  const el = mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, h);
  const out = html(el);
  // A Zones section with a row per room, sorted by name, each with its current temperature and its setpoint stepper.
  assert.match(out, /Zones/);
  assert.match(out, /Chambre ami · 20,4 °C/);
  assert.match(out, /Séjour · 20,6 °C/);
  assert.match(out, /data-action="setstep" data-value="number\.t_one_temperature_sejour\|1"/);
  assert.match(out, /data-action="setstep" data-value="number\.t_one_temperature_chambre_parentale\|1"/);
  // The single-thermostat setpoint is gone once the rooms have their own.
  assert.doesNotMatch(out, /number\.t_one_thermostat\b/);
  // The hot water tank from its sensors: temperature, fill and remaining volume.
  assert.match(out.replace(/<[^>]*>/g, ""), /Ballon 46 °C · 75 % · 160 L/);
  // Each figure of the tank opens its own graph.
  assert.equal(new Set(["Ballon", "75 %", "160 L"].map((x) => opens(out, x)[0])).size, 3);
  // The fault as a red chip.
  assert.match(out, /class="chip alert"[\s\S]*?Sonde ECS/);
  // Tapping a room's + sends number.set_value on that room once the taps stop.
  el._action("setstep", "number.t_one_temperature_sejour|1");
  t.mock.timers.tick(1000);
  await Promise.resolve();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["number", "set_value", { entity_id: "number.t_one_temperature_sejour", value: 20.5 }]);
  // No fault, no chip.
  const clean = html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, addToug(makeHass("fr"), { zones: true })));
  assert.doesNotMatch(clean, /class="chip alert"/);
  // The tank fill (75 %) drives the illustration's water level (height 54), not the tank temperature.
  assert.match(out, /class="water" x="89" y="30" width="24" height="54"/);
});

test("heat pump: multi-zone — per-room sensor pairing and hidden setpoints (#73)", () => {
  const h = addToug(makeHass("fr"), { zones: true, extra: true });
  const el = mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, h);
  const out = html(el);
  // A room whose setpoint (number.t_one_thermostat_garage) and sensor (sensor.t_one_temperature_garage) have
  // different object ids still shows the room's current temperature.
  assert.match(out, /Garage · 18,4 °C/);
  assert.match(out, /data-action="setstep" data-value="number\.t_one_thermostat_garage\|1"/);
  // By default the stray test setpoint, the second Séjour vent and the test switch are on the card.
  assert.match(out, /data-action="setstep" data-value="number\.t_one_compresseur_test\|1"/);
  assert.match(out, /data-action="setstep" data-value="number\.t_one_thermostat_sejour_bis\|1"/);
  assert.match(out, /data-toggle="switch\.t_one_ventilateur_ui_test"/);

  // Hiding the test setpoint, the duplicate vent and the test switch leaves the real rooms.
  const hidden = html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air", exclude: ["number.t_one_compresseur_test", "number.t_one_thermostat_sejour_bis", "switch.t_one_ventilateur_ui_test"] }, addToug(makeHass("fr"), { zones: true, extra: true })));
  assert.doesNotMatch(hidden, /t_one_compresseur_test/);
  assert.doesNotMatch(hidden, /t_one_thermostat_sejour_bis/);
  assert.doesNotMatch(hidden, /switch\.t_one_ventilateur_ui_test/);
  assert.match(hidden, /data-action="setstep" data-value="number\.t_one_temperature_sejour\|1"/);
  assert.match(hidden, /Garage · 18,4 °C/);
});

test("heat pump: multi-zone — a room sensor with no setpoint stays off the rooms, zone_temps overrides (#92)", () => {
  // A stray room probe (Séjour bis, 17,7 °C) shares Séjour's thermostat, so it has no setpoint of its own: it must
  // never be shown as any room's temperature, and every room keeps its own sensor (one-to-one pairing).
  const out = html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, addToug(makeHass("fr"), { zones: true, stray: true })));
  assert.match(out, /Séjour · 20,6 °C/);
  assert.match(out, /Chambre ami · 20,4 °C/);
  assert.match(out, /Chambre James · 20,3 °C/);
  assert.doesNotMatch(out, /17,7 °C/);
  // An explicit zone_temps map pairs a setpoint with a chosen sensor when discovery cannot (here, onto the stray one).
  const mapped = html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air", zone_temps: { "number.t_one_temperature_sejour": "sensor.t_one_temperature_sejour_bis" } }, addToug(makeHass("fr"), { zones: true, stray: true })));
  assert.match(mapped, /Séjour · 17,7 °C/);
});

test("heat pump: multi-zone — setpoints pair with their sensors from the entity ids alone (#96)", () => {
  // The real T.One ids: number.t_one_thermostat_<room> with sensor.t_one_temperature_<room>. The friendly names are
  // made unhelpful on purpose (the sensors all read « Température Chambre », which the room names contain), so only
  // the ids, once the role words are dropped, can pair them — no zone_temps needed.
  const h = makeHass("fr");
  const dev = "dev_tone";
  h.devices[dev] = { id: dev, name: "T.One AquaAir", name_by_user: null, area_id: "living_room", model: "TOUG" };
  const add = (entity_id, state, attributes = {}) => {
    h.entities[entity_id] = { entity_id, device_id: dev, area_id: null, platform: "esphome" };
    h.states[entity_id] = { entity_id, state: String(state), attributes, last_changed: "" };
  };
  add("select.t_one_mode_air", "Confort", { friendly_name: "T.One AquaAir Mode air", options: ["Off", "Confort", "Eco"] });
  const rooms = [
    ["sejour", "Séjour", 21.1],
    ["chambre_parentale", "Chambre parentale", 19.2],
    ["chambre_ami", "Chambre ami", 18.3],
    ["chambre_nathan", "Chambre Nathan", 20.7],
    ["chambre_james", "Chambre James", 19.6],
  ];
  // Sensors added in reverse so a first-found match would land on the wrong room.
  for (const [key, , temp] of [...rooms].reverse()) {
    add(`sensor.t_one_temperature_${key}`, temp, { friendly_name: "T.One AquaAir Température Chambre", device_class: "temperature", unit_of_measurement: "°C" });
  }
  // A second vent's probe sharing Séjour's thermostat: no setpoint of its own.
  add("sensor.t_one_temperature_sejour_bis", 17.4, { friendly_name: "T.One AquaAir Température Séjour bis", device_class: "temperature", unit_of_measurement: "°C" });
  for (const [key, name] of rooms) {
    add(`number.t_one_thermostat_${key}`, 20, { friendly_name: `T.One AquaAir Thermostat ${name}`, min: 16, max: 26, step: 0.5, unit_of_measurement: "°C" });
  }
  const zones = lib.caHeatPumpZones(h, "select.t_one_mode_air");
  for (const [key] of rooms) {
    assert.equal(zones.find((z) => z.setpoint === `number.t_one_thermostat_${key}`)?.temp, `sensor.t_one_temperature_${key}`, key);
  }
  const out = html(mount(lib, "climate-air-heatpump-card", { entity: "select.t_one_mode_air" }, h));
  assert.match(out, /Séjour · 21,1 °C/);
  assert.match(out, /Chambre Nathan · 20,7 °C/);
  assert.doesNotMatch(out, /17,4 °C/);
});

test("humidifier: humidity, target, tank, modes and controls", () => {
  const h = makeHass("fr");
  const el = mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h);
  const out = html(el);
  assert.match(out, /class="bdev k-humidifier st-on running v-column active"/);
  assert.match(out, /48<small> %/);
  assert.match(out, /→ 55 %/);
  assert.match(out, /Réservoir 60 %/);
  assert.match(out, /<span class="stt">Humidifie</);
  assert.match(out, /class="seg on" data-action="hmode" data-value="auto"/);
  assert.match(out, /data-hum="humidifier\.bedroom_humidifier"/);
  assert.match(out, /data-toggle="light\.bedroom_humidifier_indicator_light"/);
  el._action("hmode", "sleep");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["humidifier", "set_mode", { entity_id: "humidifier.bedroom_humidifier", mode: "sleep" }]);
  el._action("power");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["humidifier", "turn_off", { entity_id: "humidifier.bedroom_humidifier" }]);
  assert.equal(el._extraSend({ hum: "humidifier.bedroom_humidifier" }, "60") !== null, true);
});

test("humidifier: an empty tank stops it and flags it, on the card and the overview", () => {
  const h = makeHass("en", { "sensor.bedroom_humidifier_water_level": { state: 0 } });
  const out = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h));
  assert.match(out, /<span class="stt">Water tank empty</);
  assert.match(out, /class="bdev k-humidifier st-on running v-column low"/);
  assert.match(overview({ zoom: false }, h).body, /mdi:water-off"><\/ha-icon><span>Water tank empty/);
});

test("humidifier: speeds from a fan of its device, maintenance countdown, no humidity twice (#139)", () => {
  const h = makeHass("en", { "humidifier.bedroom_humidifier": { current_humidity: 38 } });
  const dev = h.entities["humidifier.bedroom_humidifier"].device_id;
  const add = (id, state, attributes = {}) => {
    h.states[id] = { entity_id: id, state, attributes };
    h.entities[id] = { entity_id: id, device_id: dev, platform: "tuya_local" };
  };
  add("select.spa_on_timer", "Off", { options: ["Off", "1h"] });
  add("select.spa_off_timer", "1h", { options: ["Off", "1h"] });
  add("sensor.spa_remaining_timer_duration", "45", { unit_of_measurement: "min" });
  add("binary_sensor.spa_defrosting", "on", { friendly_name: "Defrosting" });
  add("binary_sensor.spa_high_humidity_warning", "on", { friendly_name: "WET" });
  add("binary_sensor.spa_device_fault", "off", { friendly_name: "Device fault" });
  add("fan.venta_lufter", "on", { percentage: 66, percentage_step: 100 / 3, preset_modes: [], supported_features: 49 });
  add("sensor.venta_wartung_in", "14", { unit_of_measurement: "d", device_class: "duration" });
  add("sensor.venta_humidity", "38", { unit_of_measurement: "%", device_class: "humidity" });
  assert.equal(lib.caRoleOf(h, "humidifier.bedroom_humidifier", "speed_fan"), "fan.venta_lufter");
  assert.equal(lib.caRoleOf(h, "humidifier.bedroom_humidifier", "maintenance"), "sensor.venta_wartung_in");
  const el = mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier", entities: { humidity: "sensor.venta_humidity" } }, h);
  let out = html(el);
  // Running: the off timer alone (#153), a button the size of a mode button, with the time left on it.
  assert.doesNotMatch(out, /data-select="select.spa_on_timer"/);
  assert.match(out, /<label class="seg tbtn on" title="[^"]*· 45[^"]*min"><ha-icon icon="mdi:timer-sand">.*data-select="select.spa_off_timer"/);
  assert.match(out, /<div class="obtns">/);
  // Both timers on demand; the time left then on the timer that is set.
  const both = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier", timers_by_state: false }, h));
  assert.match(both, /<label class="seg tbtn" title="[^"]*"><ha-icon icon="mdi:timer-outline"><\/ha-icon><span>[^<·]*<\/span><select data-select="select.spa_on_timer"/);
  assert.match(both, /data-select="select.spa_off_timer"/);
  assert.match(out, /Defrosting/);
  assert.match(out, /WET/);
  assert.doesNotMatch(out, /Device fault/);
  // Three speeds, the second one lit (66 %); a tap sets the fan's percentage.
  assert.match(out, /class="seg" data-action="hfan" data-value="1"/);
  assert.match(out, /class="seg on" data-action="hfan" data-value="2"/);
  assert.match(out, /icon="mdi:fan-speed-3"/);
  el._action("hfan", "3");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "set_percentage", { entity_id: "fan.venta_lufter", percentage: 100 }]);
  el._action("hfan", "1");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "set_percentage", { entity_id: "fan.venta_lufter", percentage: 33 }]);
  // The countdown as a chip, red once due, and the overview tile flagged.
  assert.match(out, /mdi:wrench-clock"><\/ha-icon>Maintenance in 14 d/);
  // The humidity sensor set by hand stays a chip; found on the device, it is not shown twice.
  const chips = (x) => x.split('class="chips"')[1].split("</div>")[0];
  assert.match(chips(out), /data-more-info="sensor\.venta_humidity"/);
  assert.doesNotMatch(chips(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h))), /mdi:water-percent/);
  h.states["sensor.venta_wartung_in"] = { ...h.states["sensor.venta_wartung_in"], state: "0" };
  out = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h));
  assert.match(out, /class="chip alert"[^>]*><ha-icon icon="mdi:wrench-clock"><\/ha-icon>Maintenance due/);
  assert.match(overview({ zoom: false }, h).body, /mdi:wrench-clock"><\/ha-icon><span>Maintenance due/);
  // Off, the speeds go with the device.
  h.states["humidifier.bedroom_humidifier"] = { ...h.states["humidifier.bedroom_humidifier"], state: "off" };
  assert.doesNotMatch(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h)), /data-action="hfan"/);
  // The mini card shows the alert in its compact view too.
  assert.match(html(mount(lib, "climate-air-humidifier-mini-card", { entity: "humidifier.bedroom_humidifier" }, h)), /Maintenance due/);
  assert.equal(lib.caFanSteps({ attributes: { percentage_step: 1 } }), 0);
  assert.equal(lib.caDaysLeft({ state: "172800000", attributes: { unit_of_measurement: "ms" } }), 2);
  // A countdown only: a time spent cleaning or a fan without set speeds is not taken.
  const role = (id, attributes, role) => {
    h.states[id] = { entity_id: id, state: "5", attributes };
    return lib.caFindRole(h, [{ entity_id: id }], role);
  };
  const dur = { unit_of_measurement: "min", device_class: "duration" };
  assert.equal(role("sensor.x_last_cleaning_duration", dur, "maintenance"), undefined);
  assert.equal(role("sensor.x_cleaning_time", dur, "maintenance"), undefined);
  assert.equal(role("sensor.x_next_cleaning", dur, "maintenance"), "sensor.x_next_cleaning");
  assert.equal(role("sensor.x_entretien_restant", dur, "maintenance"), "sensor.x_entretien_restant");
  assert.equal(role("fan.x_plain", { percentage: 50 }, "speed_fan"), undefined);
  assert.equal(role("fan.x_blower", { percentage_step: 25 }, "speed_fan"), "fan.x_blower");
  assert.equal(lib.caDaysLeft({ state: "48", attributes: { unit_of_measurement: "h" } }), 2);
});

test("dehumidifier and diffuser: illustration, status and label from device_class and name", () => {
  const dry = makeHass("en", { "humidifier.office_dehumidifier": { state: "on", action: "drying" }, "binary_sensor.office_dehumidifier_tank_full": { state: "on" } });
  const out = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.office_dehumidifier" }, dry));
  assert.match(out, /v-dehumidifier/);
  assert.match(out, /<span class="stt">Bucket full</);
  assert.match(out, /Bucket 30 %/);
  const ok = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.office_dehumidifier" }, makeHass("en", { "humidifier.office_dehumidifier": { state: "on", action: "drying" } })));
  assert.match(ok, /<span class="stt">Drying</);
  const diff = mount(lib, "climate-air-humidifier-card", { entity: "humidifier.living_room_diffuser" }, makeHass("fr"));
  assert.match(html(diff), /v-diffuser/);
  assert.match(html(diff), /<span class="stt">Diffuse</);
  assert.match(html(diff), /icon="mdi:scent"/);
  // Its cone takes the colour of its mood light, and its spray quantity is a slider.
  assert.match(html(diff), /v-diffuser active lit" style="--ca-glow:rgb\(224,64,251\);--ca-glow-o:0\.9\d*"/);
  // Its mood light has its own section: on / off, brightness and colours, sent to the light.
  assert.match(html(diff), /data-lbright="light\.living_room_diffuser_mood_light"/);
  assert.match(html(diff), /class="sw on" style="--sw:rgb\(224,64,251\)"/);
  diff._action("lcolor", "0,180,255");
  assert.deepEqual(JSON.parse(JSON.stringify(diff._hass.calls.at(-1))), ["light", "turn_on", { entity_id: "light.living_room_diffuser_mood_light", rgb_color: [0, 180, 255] }]);
  diff._action("lcolor", "ct");
  assert.deepEqual(JSON.parse(JSON.stringify(diff._hass.calls.at(-1))), ["light", "turn_on", { entity_id: "light.living_room_diffuser_mood_light", color_temp_kelvin: 2700 }]);
  // The light stays usable, and lights the cone, while the diffuser is off.
  const offLit = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.living_room_diffuser" }, makeHass("fr", { "humidifier.living_room_diffuser": { state: "off" } })));
  assert.match(offLit, /st-off v-diffuser lit"/);
  assert.match(offLit, /data-lbright=/);
  assert.match(html(diff), /data-number="number\.living_room_diffuser_spray_quantity"/);
  assert.doesNotMatch(html(diff), /→ 100 %/);
  const dark = makeHass("fr", { "light.living_room_diffuser_mood_light": { state: "off" } });
  assert.doesNotMatch(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.living_room_diffuser" }, dark)), / lit"/);
  assert.doesNotMatch(html(diff), /data-hum=/);
  // Grouped by area, each tile is named after what it is.
  const names = [...overview({ zoom: false, group_by: "area" }).body.matchAll(/class="name"[^>]*>([^<]+)</g)].map((m) => m[1]);
  for (const n of ["Humidifier", "Dehumidifier", "Essential oil diffuser"]) assert.ok(names.includes(n), n);
});

test("switchbot: illustrations picked from the model, air quality as a word, filter hours, tank level as a word", () => {
  const h = makeHass("en", {}, { switchbot: true });
  // The Air Purifier Table, the Circulator Fan and the Evaporative Humidifier, from their model and manufacturer.
  assert.equal(lib.caVariant(h, "purifier", "fan.study_purifier"), "switchbot_table");
  assert.equal(lib.caVariant(h, "fan", "fan.study_fan"), "circulator");
  assert.equal(lib.caVariant(h, "humidifier", "humidifier.study_humidifier"), "switchbot_evaporative");
  h.devices.dev_sb_p.model = "Air Purifier VOC";
  h.devices.dev_sb_h.model = "WoHumi";
  assert.equal(lib.caVariant(h, "purifier", "fan.study_purifier"), "switchbot");
  assert.equal(lib.caVariant(h, "humidifier", "humidifier.study_humidifier"), "switchbot_humidifier");
  h.devices.dev_sb_h.model = "Humidifier2";
  assert.equal(lib.caVariant(h, "humidifier", "humidifier.study_humidifier"), "switchbot_evaporative");
  // The model decides, not the name its owner gave: a purifier named « Table… » is no Table.
  h.devices.dev_sb_p.name_by_user = "Table purifier";
  assert.equal(lib.caVariant(h, "purifier", "fan.study_purifier"), "switchbot");
  h.devices.dev_sb_h.name_by_user = "Evaporator corner";
  h.devices.dev_sb_h.model = "WoHumi";
  assert.equal(lib.caVariant(h, "humidifier", "humidifier.study_humidifier"), "switchbot_humidifier");
  h.devices.dev_sb_h.model = "Evaporative Humidifier";
  h.devices.dev_sb_h.name_by_user = null;
  // The overview tile takes the colour of an air quality level given as a word.
  const ov = makeHass("en", { "sensor.study_purifier_pm2_5": { state: "unavailable" }, "sensor.study_purifier_air_quality_level": { state: "unhealthy" } }, { switchbot: true });
  const tiles = part(mount(lib, "climate-air-overview-card", { zoom: false }, ov), ".body").innerHTML;
  const tile = tiles.slice(tiles.indexOf('data-id="fan.study_purifier"'));
  assert.ok(tile.length < tiles.length, "the SwitchBot purifier has its tile");
  assert.match(tile.slice(0, 1500), /Poor air/);
  // The air quality level as a word colours the purifier when it gives no PM2.5; its filter usage in hours is shown.
  assert.equal(lib.caAirQuality(null, null, "moderate").key, "moderate");
  assert.equal(lib.caAirQuality(null, null, "excellent").key, "good");
  assert.equal(lib.caAirQuality(null, null, "unknown"), null);
  const p = makeHass("en", { "sensor.study_purifier_pm2_5": { state: "unavailable" }, "sensor.study_purifier_air_quality_level": { state: "moderate" } }, { switchbot: true });
  const out = html(mount(lib, "climate-air-purifier-card", { entity: "fan.study_purifier" }, p));
  assert.match(out, /Moderate air/);
  assert.match(out, /Filter: 620 h/);
  assert.match(out, /fill="#c9a27a"/); // the wooden table top
  // The tank level given as a word: its word, the bar at a rough fill, and « empty » stops the humidifier.
  const hum = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.study_humidifier" }, h));
  assert.match(hum, /Water tank Medium/);
  assert.match(hum, /v-switchbot_evaporative/);
  const empty = makeHass("en", { "sensor.study_humidifier_water_level": { state: "empty" } }, { switchbot: true });
  assert.match(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.study_humidifier" }, empty)), /Tank empty|tank_empty|Water tank empty/i);
  // « low » turns the water red; a word of Object.prototype is no level; a filter « usage » in % is no hours count.
  const low = makeHass("en", { "sensor.study_humidifier_water_level": { state: "low" } }, { switchbot: true });
  assert.match(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.study_humidifier" }, low)), /k-humidifier[^"]* low"/);
  assert.equal(lib.caAirQuality(null, null, "constructor"), null);
  const pct = makeHass("en", { "sensor.study_purifier_filter_usage": { device_class: null, unit_of_measurement: "%" } }, { switchbot: true });
  assert.equal(lib.caRoleOf(pct, "fan.study_purifier", "filter_hours"), undefined);
  // A fan named for the air circulation is still a standing fan.
  h.devices.dev_sb_f.model = "Air circulation fan";
  h.devices.dev_sb_f.manufacturer = "Acme";
  assert.equal(lib.caVariant(h, "fan", "fan.study_fan"), "fan");
  h.devices.dev_sb_f.manufacturer = "switchbot";
  // The SwitchBot logo on the header icon.
  assert.equal(lib.caBrand(h, "fan.study_fan", {}), "switchbot");
});

test("switchbot: every model of the Bluetooth and Cloud integrations gets its illustration", () => {
  const h = makeHass("en", {}, { switchbot: true });
  const check = (dev, kind, id, cases) => {
    for (const [manufacturer, model, variant] of cases) {
      Object.assign(h.devices[dev], { manufacturer, model });
      assert.equal(lib.caVariant(h, kind, id), variant, `${manufacturer} ${model}`);
    }
  };
  check("dev_sb_p", "purifier", "fan.study_purifier", [
    ["switchbot", "Air Purifier US", "switchbot"],
    ["switchbot", "Air Purifier JP", "switchbot"],
    ["switchbot", "Air Purifier Table US", "switchbot_table"],
    ["switchbot", "Air Purifier Table JP", "switchbot_table"],
    ["SwitchBot", "Air Purifier PM2.5", "switchbot"],
    ["SwitchBot", "Air Purifier VOC", "switchbot"],
    ["SwitchBot", "Air Purifier Table PM2.5", "switchbot_table"],
    ["SwitchBot", "Air Purifier Table VOC", "switchbot_table"],
  ]);
  check("dev_sb_f", "fan", "fan.study_fan", [
    ["switchbot", "Circulator Fan", "circulator"],
    ["switchbot", "Circulator Fan Pro", "circulator"],
    ["switchbot", "Standing Fan", "circulator_standing"],
    ["SwitchBot", "Battery Circulator Fan", "circulator"],
    ["SwitchBot", "Battery Circulator Fan 2 Pro", "circulator"],
    ["SwitchBot", "Standing Fan", "circulator_standing"],
    // Another brand's standing fan stays a standing fan.
    ["Acme", "Standing Fan", "fan"],
  ]);
  check("dev_sb_h", "humidifier", "humidifier.study_humidifier", [
    ["switchbot", "WoHumi", "switchbot_humidifier"],
    ["switchbot", "Evaporative Humidifier", "switchbot_evaporative"],
    ["SwitchBot", "Humidifier", "switchbot_humidifier"],
    ["SwitchBot", "Humidifier2", "switchbot_evaporative"],
    ["SwitchBot", "Evaporative Humidifier (Auto-refill)", "switchbot_evaporative"],
  ]);
  // The Cloud purifier without a table and the standing circulator of the mock home.
  const plain = makeHass("en", {}, { switchbot: true });
  assert.equal(lib.caKindOf(plain, "fan.hall_purifier"), "purifier");
  assert.equal(lib.caVariant(plain, "purifier", "fan.hall_purifier"), "switchbot");
  assert.equal(lib.caVariant(plain, "fan", "fan.hall_fan"), "circulator_standing");
  // SwitchBot's presets get their icons.
  assert.equal(lib.CA_PRESET_ICON("pet"), "mdi:paw");
  assert.equal(lib.CA_PRESET_ICON("baby"), "mdi:baby-face-outline");
  assert.equal(lib.CA_PRESET_ICON("level_2"), "mdi:fan-speed-2");
  assert.equal(lib.CA_PRESET_ICON("level_4"), null);
  // The standing circulator turns about the same centre as the other fans.
  const art = lib.caPicture("fan", "circulator_standing", { running: true, pct: 50 }, "u");
  assert.match(art, /class="head"[\s\S]*class="blades"/);
  assert.match(art, /rotate\(0 40 32\) translate\(40 32\) scale\(0\.68\)/);
});

test("rituals: a localised (German) Perfume Genie is recognised from its platform, translation keys and manufacturer", () => {
  // A Rituals Perfume Genie on a German install: the entity ids are translated and the device name carries neither
  // "Rituals" nor "Perfume Genie", so the roles must be found by their registry translation_key and the illustration
  // by the device manufacturer. All entities come from the rituals_perfume_genie platform, so the switch is adopted.
  const hass = makeHass("en");
  const dev = "dev_genie_de";
  hass.devices[dev] = { id: dev, name: "Genie", name_by_user: null, model: "Genie 3.0", manufacturer: "Rituals Cosmetics", area_id: "living_room" };
  const add = (entity_id, translation_key, state, attributes = {}) => {
    hass.entities[entity_id] = { entity_id, device_id: dev, area_id: null, platform: "rituals_perfume_genie", translation_key };
    hass.states[entity_id] = { entity_id, state: String(state), attributes: { friendly_name: entity_id, ...attributes }, last_changed: "" };
  };
  add("switch.genie", "fan", "on");
  add("number.genie_parfum_menge", "perfume_amount", 2, { min: 1, max: 3, step: 1, mode: "auto" });
  add("select.genie_raumgrosse", "room_size_square_meter", "30", { options: ["15", "30", "60", "100"] });
  add("sensor.genie_fullen", "fill", 40, { unit_of_measurement: "%" });
  add("binary_sensor.bad_genie_kartusche", "cartridge", "on");
  add("sensor.genie_wlan_signal", "wifi_percentage", 80, { unit_of_measurement: "%" });
  add("sensor.genie_parfum", "perfume", "Jasmine");
  const out = html(mount(lib, "climate-air-humidifier-card", { entity: "switch.genie" }, hass));
  // The brass illustration and the diffuser status, from the manufacturer and the platform.
  assert.match(out, /v-rituals/);
  assert.match(out, /<span class="stt">Diffusing</);
  // The fill sensor drives the cartridge bar (not a water tank), found by translation_key "fill".
  assert.match(out, /Cartridge 40 %/);
  // The perfume amount slider, room size segments, fragrance and Wi-Fi chips, all found by translation_key.
  assert.match(out, /data-number="number\.genie_parfum_menge"/);
  assert.match(out, /data-action="rsize" data-value="15"[^>]*title="15 m²"/);
  assert.match(out, /Jasmine/);
  assert.match(out, /mdi:wifi/);
});

test("overview: a heat-only thermostat is left out, found or added under include; a type set under devices keeps it", () => {
  const { body } = overview({ zoom: false });
  assert.doesNotMatch(body, /climate\.bathroom_thermostat/);
  assert.doesNotMatch(body, /Thermostat/);
  const heatAuto = makeHass("en", { "climate.bathroom_thermostat": { hvac_modes: ["off", "heat", "auto"] } });
  assert.doesNotMatch(overview({ zoom: false, include: ["climate.bathroom_thermostat"] }, heatAuto).body, /climate\.bathroom_thermostat/);
  const forced = overview({ zoom: false, devices: [{ entity: "climate.bathroom_thermostat", type: "aircon" }] }).body;
  assert.match(forced, /data-id="climate\.bathroom_thermostat"/);
});

// heat_cool / auto: the entity sets a low / high range (TARGET_TEMPERATURE_RANGE) instead of one target.
const rangeHass = (attrs = {}, lang = "en") =>
  makeHass(lang, {
    "climate.air_conditioner": { state: "heat_cool", supported_features: 442, temperature: null, target_temp_low: 20, target_temp_high: 24, ...attrs },
  });

test("air conditioner in heat_cool: both ends of the range, each with its own stepper", () => {
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, rangeHass());
  const out = html(el);
  assert.match(out, /→ 20–24 °C/);
  assert.match(out, /class="steppers"/);
  assert.match(out, /<span class="tval">20<small> °C<\/small><\/span><span class="tl">Heat to<\/span>/);
  assert.match(out, /<span class="tval">24<small> °C<\/small><\/span><span class="tl">Cool to<\/span>/);
  for (const a of ["temp_low", "temp_high"]) for (const v of ["-1", "1"]) assert.match(out, new RegExp(`data-action="${a}" data-value="${v}"`));
  assert.match(out, /aria-label="Raise the target \(Heat to\)"/);
  assert.doesNotMatch(out, /data-action="temp"/);
  const fr = html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, rangeHass({}, "fr")));
  assert.match(fr, /Chauffer à<\/span>.*Refroidir à<\/span>/s);
});

test("air conditioner in heat_cool: low and high steps are sent together, within min/max and apart", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = rangeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp_low", "1");
  el._action("temp_low", "1");
  el._action("temp_high", "-1");
  assert.match(html(el), /→ 21–23\.5 °C/);
  assert.equal(h.calls.length, 0);
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["climate", "set_temperature", { entity_id: "climate.air_conditioner", target_temp_low: 21, target_temp_high: 23.5 }],
  ]);
  // The range sent stays on screen until the entity reports it.
  el.hass = rangeHass();
  assert.match(html(el), /→ 21–23\.5 °C/);
  el.hass = rangeHass({ target_temp_low: 21, target_temp_high: 23.5 });
  assert.equal(el._pendingTemp, undefined);
  assert.match(html(el), /→ 21–23\.5 °C/);
});

test("air conditioner in heat_cool: the low end stays a step under the high end, the high end under max_temp", () => {
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, rangeHass({ target_temp_low: 23, target_temp_high: 24 }));
  for (let i = 0; i < 4; i++) el._action("temp_low", "1");
  assert.deepEqual({ ...el._pendingTemp }, { target_temp_low: 23.5, target_temp_high: 24 });
  for (let i = 0; i < 4; i++) el._action("temp_high", "-1");
  assert.deepEqual({ ...el._pendingTemp }, { target_temp_low: 23.5, target_temp_high: 24 });
  const top = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, rangeHass({ target_temp_low: 16, target_temp_high: 30 }));
  top._action("temp_high", "1");
  top._action("temp_low", "-1");
  assert.deepEqual({ ...top._pendingTemp }, { target_temp_low: 16, target_temp_high: 30 });
  clearTimeout(el._tempTimer);
  clearTimeout(top._tempTimer);
});

test("air conditioner in heat_cool: a pending range is sent right away when the card is detached", () => {
  const h = rangeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp_high", "1");
  el.disconnectedCallback();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["climate", "set_temperature", { entity_id: "climate.air_conditioner", target_temp_low: 20, target_temp_high: 24.5 }],
  ]);
});

test("air conditioner with range support but a single target in its mode: one stepper, as before", () => {
  const out = html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" },
    makeHass("en", { "climate.air_conditioner": { supported_features: 443, target_temp_low: null, target_temp_high: null } })));
  assert.match(out, /data-action="temp" data-value="1"/);
  assert.doesNotMatch(out, /class="steppers"|temp_low/);
  assert.match(out, /→ 22 °C/);
});

test("air conditioner mini in heat_cool: the range is shown, its steppers stay on the full card", () => {
  const el = mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, rangeHass());
  assert.match(html(el), /25\.5 °C<\/b> → 20–24 °C/);
  assert.doesNotMatch(html(el), /data-action="temp/);
  el._toggleZoom({ detail: 1 });
  assert.match(html(el), /data-action="temp_low"/);
});

test("overview: an air conditioner in heat_cool shows its target range", () => {
  const { body } = overview({}, rangeHass());
  assert.match(body, /<span class="state">Heat\/Cool · 20–24 °C<\/span>/);
  assert.match(body, /<text class="disp"[^>]*>20-24<\/text>/);
  const fr = overview({}, rangeHass({}, "fr")).body;
  assert.match(fr, /<span class="state">[^<]+ · 20–24 °C<\/span>/);
});

test("air conditioner off: no target, dirty filter flagged", () => {
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" },
    makeHass("en", { "climate.air_conditioner": { state: "off" }, "binary_sensor.air_conditioner_full_dust": { state: "on" } }));
  const out = html(el);
  assert.doesNotMatch(out, /data-action="temp"/);
  assert.doesNotMatch(out, /class="picture[^"]*running/);
  assert.match(out, /Clean the filter/);
});

test("mini cards are compact until their detail button is pressed", () => {
  const el = mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass());
  assert.match(html(el), /<ha-card class="mini">/);
  assert.match(html(el), /data-action="zoom"/);
  assert.match(html(el), /data-action="temp" data-value="1"/);
  el._toggleZoom({ detail: 1 });
  assert.doesNotMatch(html(el), /class="mini"/);
  assert.match(html(el), /mdi:arrow-collapse/);
  const plain = mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan", zoom: false }, makeHass());
  assert.doesNotMatch(html(plain), /data-action="zoom"/);
});

// The zoom button is rebuilt by the render: from the keyboard, the focus moves to the new one without scrolling the
// page (the card changes size under it), so `preventScroll` is required.
test("the zoom button gets the focus back from the keyboard without scrolling the page", () => {
  const spy = (el) => {
    const calls = [];
    el.shadowRoot.querySelector(".zoom").focus = (opts) => calls.push(opts);
    return calls;
  };
  const mini = mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan" }, makeHass());
  const miniCalls = spy(mini);
  mini._toggleZoom({ detail: 1 });
  assert.equal(miniCalls.length, 0, "a mouse click leaves the focus where the browser put it");
  mini._toggleZoom({ detail: 0 });
  assert.deepEqual(JSON.parse(JSON.stringify(miniCalls)), [{ preventScroll: true }]);
  const ov = mount(lib, "climate-air-overview-card", {}, makeHass());
  const ovCalls = spy(ov);
  ov._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 0 });
  assert.deepEqual(JSON.parse(JSON.stringify(ovCalls)), [{ preventScroll: true }]);
});

test("folding: a tap elsewhere (pointer), not a press inside released outside; leaving the page folds back", () => {
  const el = mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass());
  el.connectedCallback();
  el._toggleZoom({ detail: 1 });
  assert.doesNotMatch(html(el), /class="mini"/);
  // Pressed in the card (a slider dragged out of it) and released outside: nothing folds.
  el._unzoom.tap({ composedPath: () => [el] });
  assert.doesNotMatch(html(el), /class="mini"/);
  // A tap in a Home Assistant dialog does not fold either.
  el._unzoom.tap({ composedPath: () => [{ localName: "ha-more-info-dialog" }] });
  assert.doesNotMatch(html(el), /class="mini"/);
  // A tap on a spot that sends no click (iOS): the pointer alone folds it.
  el._unzoom.tap({ composedPath: () => [] });
  assert.match(html(el), /<ha-card class="mini">/);
  // Left unfolded and back: compact.
  el._toggleZoom({ detail: 1 });
  el.disconnectedCallback();
  el.connectedCallback();
  assert.match(html(el), /<ha-card class="mini">/);
  el.disconnectedCallback();
  // The overview comes back to the devices that are on.
  const ov = mount(lib, "climate-air-overview-card", {}, makeHass());
  ov.connectedCallback();
  ov._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  assert.match(part(ov, ".body").innerHTML, /fan\.office_fan_fan/);
  ov._outside.tap({ composedPath: () => [] });
  assert.doesNotMatch(part(ov, ".body").innerHTML, /fan\.office_fan_fan/);
  ov._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  ov.disconnectedCallback();
  ov.connectedCallback();
  assert.doesNotMatch(part(ov, ".body").innerHTML, /fan\.office_fan_fan/);
  ov.disconnectedCallback();
});

test("no rewrite under a press: the click renders at once, a release without a click draws what was held", async () => {
  const el = mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass());
  el.connectedCallback();
  const before = html(el);
  el.shadowRoot.emit("pointerdown");
  el.hass = makeHass("fr");
  assert.equal(html(el), before, "no rewrite under the pointer");
  el._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  assert.notEqual(html(el), before, "the click renders at once");
  assert.doesNotMatch(html(el), /class="mini"/);
  // Pressed and released elsewhere (no click): the held update is drawn after the release.
  const held = html(el);
  el.shadowRoot.emit("pointerdown");
  el.hass = makeHass();
  assert.equal(html(el), held);
  el._onPressEnd();
  await new Promise((r) => setTimeout(r, 0));
  assert.notEqual(html(el), held);
  el.disconnectedCallback();
  // The overview holds its rewrites the same way.
  const ov = mount(lib, "climate-air-overview-card", {}, makeHass());
  const head = () => part(ov, ".head").innerHTML;
  const ovBefore = head();
  ov.shadowRoot.emit("pointerdown");
  ov.hass = makeHass("fr");
  assert.equal(head(), ovBefore);
  ov._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  assert.notEqual(head(), ovBefore);
  ov.disconnectedCallback();
});

test("without an entity, a card takes the first device of its kind", () => {
  const el = mount(lib, "climate-air-purifier-card", {}, makeHass());
  assert.match(html(el), /Bedroom purifier/);
  assert.deepEqual(JSON.parse(JSON.stringify(lib.cards["climate-air-fan-card"].getStubConfig(makeHass()))), { entity: "fan.bedroom_fan_fan" });
});

const part = (el, sel) => el.shadowRoot.querySelector("ha-card").querySelector(sel);
const overview = (config = {}, hass = makeHass()) => {
  const el = mount(lib, "climate-air-overview-card", config, hass);
  return { el, body: part(el, ".body").innerHTML, head: part(el, ".head").innerHTML };
};

test("`picture`: the drawing of the device, without the illustrated header too", () => {
  const draw = (config) => mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner", ...config }, makeHass()).shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/-b?\d+(?=[")])/g, "");
  const plain = draw({ illustration: false });
  assert.doesNotMatch(plain, /class="banner/);
  assert.notEqual(draw({ illustration: false, picture: "portasplit" }), plain);
  assert.equal(draw({ picture: "portasplit" }), draw({ illustration: "portasplit" }));
});

test("overview: the drawings of a device, for a page that lets them be chosen, by the kind it is", () => {
  const { el } = overview();
  const read = (entry) => el.constructor.pictures({ hass: makeHass(), entry, language: "en" });
  const fan = read({ entity: "fan.office_fan_fan" });
  assert.deepEqual([...fan.options], ["illustration"]);
  assert.ok(fan.auto && fan.styles.includes(".picture") && fan.list.some((x) => x.value === "ceiling" && x.label === "Ceiling fan" && x.art.includes("<svg")));
  assert.ok(read({ entity: "fan.office_fan_fan", type: "purifier" }).list.some((x) => x.value === "dyson"));
  assert.equal(read({ entity: "fan.office_fan_fan", type: "heatpump" }).list.length, 0);
});

test("overview: `entities` shows these devices alone, with their own options; without a picture, the classic header", () => {
  const ids = (body) => [...body.matchAll(/class="dev[^"]*" data-id="([^"]+)"/g)].map((m) => m[1]).sort();
  const entities = ["fan.office_fan_fan", { entity: "fan.bedroom_purifier", name: "By the bed" }, "fan.gone"];
  const { el, body, head } = overview({ zoom: false, entities, illustration: false });
  assert.equal(lib.ClimateAirOverviewCard?.takesEntities ?? el.constructor.takesEntities, true);
  assert.deepEqual(ids(body), ["fan.bedroom_purifier", "fan.office_fan_fan"]);
  // In the order it is written.
  const order = (list) => JSON.parse(JSON.stringify(overview({ zoom: false, group_by: "none", entities: list }).el._items.map((x) => x.id)));
  assert.deepEqual(order(["fan.office_fan_fan", "fan.bedroom_purifier"]), ["fan.office_fan_fan", "fan.bedroom_purifier"]);
  assert.deepEqual(order(["fan.bedroom_purifier", "fan.office_fan_fan"]), ["fan.bedroom_purifier", "fan.office_fan_fan"]);
  assert.match(body, />By the bed</);
  assert.match(head, /class="ov-head"/);
  assert.doesNotMatch(head, /banner/);
  // An empty list is no list; an excluded device stays out; what `devices` says of a listed one is kept
  assert.ok(ids(overview({ zoom: false, entities: [] }).body).length > 2);
  assert.match(overview({ zoom: false, entities, exclude: ["fan.office_fan_fan"] }).head, /data-open="fan\.bedroom_purifier"/);
  assert.match(overview({ zoom: false, entities: ["fan.bedroom_purifier"], devices: [{ entity: "fan.bedroom_purifier", name: "Mine" }] }).head, />Mine</);
});

test("overview: one device has the header to itself, its state or its alert, a power button, and nothing under it", () => {
  const h = makeHass();
  const one = { entities: ["fan.bedroom_purifier"] };
  const { el, body, head } = overview(one, h);
  assert.equal(body, "");
  assert.match(head, /class="banner/);
  assert.match(head, /class="title name">Bedroom purifier</);
  assert.match(head, /class="zoom pow on" data-toggle="fan\.bedroom_purifier"/);
  assert.doesNotMatch(head, /data-action="zoom"/);
  const bare = overview({ ...one, illustration: false }).head;
  assert.match(bare, /class="ov-head lone dev on"/);
  assert.match(bare, /class="picture/);
  // Off, it is still there; a tap unfolds its card.
  const off = makeHass("en", { "fan.bedroom_purifier": { state: "off" } });
  assert.match(overview(one, off).head, /class="zoom pow" data-toggle/);
  el._onClick({ composedPath: () => [{ dataset: { toggle: "fan.bedroom_purifier" } }], detail: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["fan", "turn_off", { entity_id: "fan.bedroom_purifier" }]]);
  el._onClick({ composedPath: () => [{ dataset: { open: "fan.bedroom_purifier" } }], detail: 1 });
  assert.equal(el._open, "fan.bedroom_purifier");
});

test("overview: only the devices on or needing attention, grouped by type", () => {
  const { body, head } = overview();
  assert.match(head, /11 on/);
  assert.doesNotMatch(body, /fan\.office_fan_fan/);
  assert.match(body, /data-id="fan\.bedroom_purifier"/);
  assert.match(body, /Replace the filter/);
  assert.deepEqual([...body.matchAll(/class="group">.*?<span>([^<]+)</g)].map((m) => m[1]), ["Heat pumps", "Air conditioners", "Air purifiers", "Humidity", "Ventilation", "Fans"]);
});

test("overview: the banner follows a switch between light and dark, with no state change", () => {
  const h = { ...makeHass(), themes: { darkMode: false } };
  const { el } = overview({}, h);
  const night = () => /class="banner ov-banner[^"]* night/.test(el.shadowRoot.innerHTML + part(el, ".head").innerHTML);
  assert.equal(night(), false);
  el.hass = { ...h, themes: { darkMode: true } };
  assert.equal(night(), true);
  el.hass = { ...h, themes: { darkMode: false } };
  assert.equal(night(), false);
});

test("overview: the detail button shows every device; zoom: false always does", () => {
  const { el } = overview();
  el._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  assert.match(part(el, ".body").innerHTML, /fan\.office_fan_fan/);
  assert.match(overview({ zoom: false }).body, /fan\.office_fan_fan/);
});

test("overview: exclude, include and group by area", () => {
  // A fan hidden in the registry, with no device nor area: only `include` brings it in.
  const h = makeHass();
  h.states["fan.hidden_fan"] = { entity_id: "fan.hidden_fan", state: "on", attributes: { friendly_name: "Hidden fan", percentage: 50 } };
  h.entities["fan.hidden_fan"] = { entity_id: "fan.hidden_fan", platform: "mock", hidden: true };
  assert.doesNotMatch(overview({ zoom: false }, h).body, /fan\.hidden_fan/);
  const { body } = overview({ zoom: false, exclude: ["fan.office_fan_fan"], include: ["fan.hidden_fan"], group_by: "area" }, h);
  assert.doesNotMatch(body, /fan\.office_fan_fan/);
  assert.match(body, /fan\.hidden_fan/);
  assert.deepEqual([...body.matchAll(/class="group">.*?<span>([^<]+)</g)].map((m) => m[1]), ["Bedroom", "Living room", "Office", "No area"]);
  // The heading shows the area's own icon from the registry, mdi:texture-box without one, help-circle without an area.
  assert.deepEqual([...body.matchAll(/class="group"><ha-icon icon="([^"]+)"/g)].map((m) => m[1]), ["mdi:bed", "mdi:sofa", "mdi:texture-box", "mdi:help-circle-outline"]);
  const office = overview({ zoom: false, group_by: "area" }).body;
  assert.match(office, /<ha-icon icon="mdi:texture-box"><\/ha-icon><span>Office</);
  // Grouped by area, the tiles are labelled by kind of device instead of repeating the room, in a fixed order.
  const names = [...body.matchAll(/class="name"[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.ok(names.every((n) => ["Heat pump", "Air conditioner", "Air purifier", "Humidifier", "Dehumidifier", "Essential oil diffuser", "Ventilation", "Fan"].includes(n)), names.join(", "));
  const grouped = overview({ zoom: false, group_by: "area", devices: [{ entity: "fan.bedroom_purifier", name: "Bedroom air" }] }).body;
  assert.match(grouped, /class="name"[^>]*>Bedroom air</);
});

test("overview: show_all starts on every device, the detail button keeps only the ones on", () => {
  const { el, body } = overview({ show_all: true });
  assert.match(body, /fan\.office_fan_fan/);
  assert.match(part(el, ".head").innerHTML, /title="Back to the compact view"[^>]*><ha-icon icon="mdi:arrow-collapse">/);
  el._onClick({ composedPath: () => [{ dataset: { action: "zoom" } }], detail: 1 });
  assert.doesNotMatch(part(el, ".body").innerHTML, /fan\.office_fan_fan/);
  assert.match(part(el, ".head").innerHTML, /<ha-icon icon="mdi:arrow-expand">/);
  // The editor offers it next to the detail button, off by default (dropped from the YAML).
  const ed = new (lib.customElements.get("climate-air-overview-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-overview-card" });
  ed.hass = makeHass("fr");
  const grid = ed._form.schema.find((x) => x.schema?.some((f) => f.name === "show_all"));
  assert.deepEqual(JSON.parse(JSON.stringify(grid.schema.map((f) => f.name))), ["show_title", "zoom", "show_all", "show_controls", "read_only"]);
  assert.equal(ed._form.computeLabel({ name: "show_all" }), "Tout afficher");
  assert.match(ed._form.computeHelper({ name: "show_all" }), /bouton détail/);
  ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, show_all: false } } });
  assert.deepEqual(JSON.parse(JSON.stringify(ed._config)), { type: "custom:climate-air-overview-card" });
});

test("overview: an area icon with markup in it stays inert in the group heading", () => {
  const h = makeHass();
  h.areas.bedroom.icon = 'mdi:bed" onclick="alert(1)';
  const { body } = overview({ zoom: false, group_by: "area" }, h);
  assert.doesNotMatch(body, /onclick="alert/);
  assert.match(body, /icon="mdi:bed&quot; onclick=&quot;alert\(1\)"/);
});

test("overview: each group spans as many columns as it has devices, up to the column count", () => {
  const spans = (body) => [...body.matchAll(/class="grp" style="--span:(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(spans(overview({ zoom: false }).body), [1, 1, 2, 2, 1, 2]);
  assert.deepEqual(spans(overview({ zoom: false, group_by: "none" }).body), [2]);
  assert.deepEqual(spans(overview({ zoom: false, group_by: "none", columns: 6 }).body), [6]);
});

test("overview: tapping the icon turns the device off, tapping the tile unfolds its card", () => {
  const h = makeHass();
  const { el } = overview({}, h);
  el._onClick({ composedPath: () => [{ dataset: { toggle: "fan.bedroom_fan_fan" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "turn_off", { entity_id: "fan.bedroom_fan_fan" }]);
  el._tap("climate.air_conditioner");
  const panel = el.shadowRoot.querySelector(".panel");
  assert.equal(panel.hidden, false);
  assert.equal(panel.children[0]?._config.entity, "climate.air_conditioner");
});

test("overview: each tile shows its device's illustration, animated while it runs", () => {
  const { body } = overview({ zoom: false });
  assert.match(body, /data-id="climate\.air_conditioner"[^>]*><span class="[^"]*"><div class="picture k-aircon st-cool running m-cool active swing-v"/);
  assert.match(body, /data-id="fan\.bedroom_fan_fan"[^>]*><span class="[^"]*"><div class="picture k-fan st-on running osc natural" style="--ca-spin:1\.13s"/);
  assert.match(body, /data-id="fan\.office_fan_fan"[^>]*><span class="[^"]*"><div class="picture k-fan st-off"/);
  // Each tile's SVG ids are its own: a gradient takes the colours of its own device.
  const ids = [...body.matchAll(/id="(ca-[a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(body, /url\(#ca-pf-purifier-\d+\)/);
});

test("overview: illustrations per kind of device or per device, guessed from the model otherwise", () => {
  const h = makeHass();
  h.devices.dev_p1.model = "Smartmi Air Purifier P2";
  const { body } = overview({ zoom: false, illustrations: { aircon: "window", "fan.bedroom_purifier": "cylinder" } }, h);
  assert.match(body, /class="ic pic"[^>]*><div class="picture k-aircon[^"]*"[^>]*><svg[^>]*>.*?class="ofan"/s);
  assert.match(body, /data-id="fan\.bedroom_purifier"[^>]*><span class="[^"]*"><div class="picture k-purifier[^>]*><svg[^>]*>(?:(?!<\/svg>).)*M21 13V85/s);
  // P2 in the model: the square box (its slatted top outlet).
  assert.match(body, /data-id="fan\.living_room_purifier_air_purifier"[^>]*><span class="[^"]*"><div class="picture k-purifier[^>]*><svg[^>]*>(?:(?!<\/svg>).)*M19\.5 19\.6v3\.8/s);
});

test("overview: an icon replaces the illustration, per kind of device or per device", () => {
  const { body, head } = overview({
    zoom: false,
    icon: "mdi:home-thermometer",
    icons: { fan: "mdi:fan-speed-1", "fan.bedroom_fan_fan": "mdi:ceiling-fan" },
  });
  assert.match(head, /mdi:home-thermometer/);
  assert.match(body, /data-id="fan\.bedroom_fan_fan"[^>]*><span class="[^"]*"><ha-icon icon="mdi:ceiling-fan">/);
  assert.match(body, /data-id="fan\.office_fan_fan"[^>]*><span class="[^"]*"><ha-icon icon="mdi:fan-speed-1">/);
  assert.match(body, /data-id="climate\.air_conditioner"[^>]*><span class="[^"]*"><div class="picture k-aircon/);
});

test("overview editor: device types and devices as sections, written back as illustrations, icons and devices", () => {
  const ed = new (lib.customElements.get("climate-air-overview-card-editor"))();
  ed.setConfig({
    type: "custom:climate-air-overview-card",
    exclude: ["fan.office_fan_fan"],
    illustrations: { aircon: "window", "fan.bedroom_purifier": "cylinder" },
    icons: { fan: "mdi:fan-speed-1" },
    devices: [{ entity: "fan.bedroom_fan_fan", name: "Chambre" }, { entity: "fan.office_fan_fan", name: "Bureau" }],
  });
  ed.hass = makeHass("fr");
  const json = (v) => JSON.parse(JSON.stringify(v));
  const schema = ed._form.schema;
  const kinds = schema.find((s) => s.name === "kinds");
  assert.deepEqual(json(kinds.schema.map((k) => [k.name, k.title, k.schema.map((f) => f.name)])), [
    ["heatpump", "Pompes à chaleur", ["icon"]],
    ["aircon", "Climatiseurs", ["illustration", "icon"]],
    ["purifier", "Purificateurs", ["illustration", "icon"]],
    ["humidifier", "Humidité", ["illustration", "icon"]],
    ["ventilation", "VMC", ["illustration", "icon"]],
    ["fan", "Ventilateurs", ["illustration", "icon"]],
  ]);
  const devs = schema.find((s) => s.name === "devs");
  assert.deepEqual(json(devs.schema.map((d) => [d.name, d.title])), [
    ["climate.heat_pump", "Pompe à chaleur"],
    ["climate.air_conditioner", "Climatiseur"],
    ["fan.dyson_pure_cool", "Dyson Pure Cool"],
    ["fan.bedroom_purifier", "Purificateur chambre"],
    ["fan.living_room_purifier_air_purifier", "Purificateur séjour"],
    ["humidifier.office_dehumidifier", "Déshumidificateur bureau"],
    ["humidifier.living_room_diffuser", "Diffuseur séjour"],
    ["humidifier.bedroom_humidifier", "Humidificateur chambre"],
    ["switch.perfume_genie_diffuser", "Perfume Genie"],
    ["fan.ventilation", "VMC"],
    ["fan.bedroom_fan_fan", "Ventilateur chambre"],
    ["fan.ceiling_fan", "Ventilateur de plafond"],
  ]);
  assert.deepEqual(json(devs.schema[10].schema.map((f) => f.name)), ["name", "type", "illustration", "icon", "read_only"]);
  assert.equal(ed._form.computeLabel({ name: "type" }), "Type");
  // The device's illustration moves from `illustrations` into its `devices` entry; the excluded device keeps its own.
  const data = ed._form.data;
  assert.deepEqual(json(data.devs["fan.bedroom_purifier"]), { type: "auto", illustration: "cylinder" });
  assert.equal(data.kinds.aircon.illustration, "window");
  data.devs["climate.air_conditioner"].icon = "mdi:air-conditioner";
  ed._valueChanged({ stopPropagation() {}, detail: { value: data } });
  assert.deepEqual(json(ed._config), {
    type: "custom:climate-air-overview-card",
    exclude: ["fan.office_fan_fan"],
    illustrations: { aircon: "window" },
    icons: { fan: "mdi:fan-speed-1" },
    devices: [
      { entity: "climate.air_conditioner", icon: "mdi:air-conditioner" },
      { entity: "fan.bedroom_purifier", illustration: "cylinder" },
      { entity: "fan.bedroom_fan_fan", name: "Chambre" },
      { entity: "fan.office_fan_fan", name: "Bureau" },
    ],
  });
});

test("overview editor keeps the illustrations and icons of devices the form does not list", () => {
  // The README's "Full options" example: fan.garage_fan is excluded, fan.bedroom_air and fan.attic_fan
  // are not in hass.states (an integration still loading, say).
  const ed = new (lib.customElements.get("climate-air-overview-card-editor"))();
  const config = {
    type: "custom:climate-air-overview-card",
    title: "Climate & air",
    columns: 2,
    exclude: ["fan.garage_fan"],
    include: ["fan.attic_fan"],
    illustrations: { aircon: "window", "fan.bedroom_air": "box" },
    icons: { "fan.garage_fan": "mdi:ceiling-fan" },
    devices: [{ entity: "fan.bedroom_air", name: "Bedroom", type: "purifier" }],
  };
  ed.setConfig(config);
  ed.hass = makeHass();
  const json = (v) => JSON.parse(JSON.stringify(v));
  ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, columns: 3 } } });
  assert.deepEqual(json(ed._config), { ...config, columns: 3 });
  // A listed device's own entry still wins: its `illustrations` key moves into `devices`, and is not copied back.
  ed.setConfig({ type: "custom:climate-air-overview-card", illustrations: { "fan.bedroom_purifier": "cylinder" } });
  ed._valueChanged({ stopPropagation() {}, detail: { value: ed._form.data } });
  assert.deepEqual(json(ed._config), { type: "custom:climate-air-overview-card", devices: [{ entity: "fan.bedroom_purifier", illustration: "cylinder" }] });
});

test("the fan editors offer no alerts toggle: the fan cards show no alert", () => {
  const names = (tag) => {
    const ed = new (lib.customElements.get(`${tag}-editor`))();
    ed.setConfig({ type: `custom:${tag}` });
    ed.hass = makeHass();
    return ed._form.schema.flatMap((s) => (s.schema ? s.schema.map((f) => f.name) : [s.name]));
  };
  for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) assert.ok(!names(tag).includes("show_alerts"), tag);
  for (const tag of ["climate-air-purifier-card", "climate-air-purifier-mini-card", "climate-air-aircon-card", "climate-air-aircon-mini-card"])
    assert.ok(names(tag).includes("show_alerts"), tag);
  // The fan form's data carries no show_alerts either, and a round trip writes none.
  const ed = new (lib.customElements.get("climate-air-fan-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: "fan.bedroom_fan_fan" });
  ed.hass = makeHass();
  assert.ok(!("show_alerts" in ed._form.data));
  ed._valueChanged({ stopPropagation() {}, detail: { value: ed._form.data } });
  assert.deepEqual(JSON.parse(JSON.stringify(ed._config)), { type: "custom:climate-air-fan-card", entity: "fan.bedroom_fan_fan" });
});

test("device editors: the illustration (or none, the classic header) and its day / night theme, mini cards too", () => {
  for (const tag of ["climate-air-fan-card", "climate-air-heatpump-mini-card", "climate-air-purifier-mini-card"]) {
    const ed = new (lib.customElements.get(`${tag}-editor`))();
    ed.setConfig({ type: `custom:${tag}`, illustration: false });
    ed.hass = makeHass();
    const fields = ed._form.schema.flatMap((s) => (s.schema ? s.schema : [s]));
    const ill = fields.find((f) => f.name === "illustration");
    assert.ok(ill?.selector.select.options.some((o) => o.value === "none"), `${tag}: a no-illustration choice`);
    assert.ok(fields.some((f) => f.name === "illustration_theme"), `${tag}: illustration_theme`);
    assert.equal(ed._form.data.illustration, "none", `${tag}: false shown as none`);
    ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, illustration_theme: "night" } } });
    assert.equal(ed._config.illustration, false, `${tag}: none written as false`);
    assert.equal(ed._config.illustration_theme, "night");
    ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, illustration: "auto", illustration_theme: "auto" } } });
    assert.ok(!("illustration" in ed._config) && !("illustration_theme" in ed._config), `${tag}: defaults dropped`);
  }
});

test("overview editor: the alerts toggle the card reads, on by default and only written when turned off", () => {
  const ed = new (lib.customElements.get("climate-air-overview-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-overview-card" });
  ed.hass = makeHass();
  const names = ed._form.schema.flatMap((s) => (s.type === "grid" ? s.schema.map((f) => f.name) : [s.name]));
  assert.ok(names.includes("show_alerts"));
  assert.equal(ed._form.computeLabel({ name: "show_alerts" }), "Alerts");
  assert.equal(ed._form.data.show_alerts, true);
  // Left on, nothing is written; turned off, the YAML keeps it.
  ed._valueChanged({ stopPropagation() {}, detail: { value: ed._form.data } });
  assert.ok(!("show_alerts" in ed._config));
  ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, show_alerts: false } } });
  assert.equal(ed._config.show_alerts, false);
});

test("overview: show_alerts: false hides the filter alerts, the devices still showing", () => {
  assert.match(overview().body, /Replace the filter/);
  const { body } = overview({ show_alerts: false });
  assert.doesNotMatch(body, /Replace the filter|Clean the filter/);
  assert.match(body, /data-id="fan\.bedroom_purifier"/);
});

test("values integrations leave untranslated are translated by the cards", () => {
  const fr = (changes) => makeHass("fr", changes);
  // Xiaomi Home fan presets, and a "Level4" select option.
  const fan = html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, fr()));
  assert.match(fan, /<span>Vent naturel<\/span>/);
  assert.match(fan, /<span>Vent direct<\/span>/);
  assert.doesNotMatch(fan, />(Natural wind|Straight wind)</);
  // Xiaomi Home purifier presets; HomeKit status and mode.
  const p1 = html(mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" }, fr()));
  assert.match(p1, /<span>Nuit<\/span>/);
  assert.match(p1, /<span>Favori<\/span>/);
  const p2 = html(mount(lib, "climate-air-purifier-card", { entity: "fan.bedroom_purifier" }, fr()));
  assert.match(p2, /<span>Automatique<\/span>/);
  assert.match(p2, /<span>Manuel<\/span>/);
  assert.match(p2, /Purification/);
  // Midea fan modes Home Assistant does not know.
  const ac = html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, fr({ "climate.air_conditioner": { fan_mode: "silent" } })));
  assert.match(ac, /<option value="silent" selected>Silencieux<\/option>/);
  assert.match(ac, /<option value="full">Maximum<\/option>/);
  // Home Assistant's own translation still wins.
  assert.match(ac, /<option value="low">Faible<\/option>/);
  // The overview too.
  const ov = mount(lib, "climate-air-overview-card", {}, fr());
  assert.match(ov.shadowRoot.querySelector("ha-card").querySelector(".body").innerHTML, /45 % · Vent naturel/);
});

test("level values keep their number", () => {
  const h = makeHass("fr", { "fan.bedroom_fan_fan": { preset_modes: ["Level4", "level_2"], preset_mode: "Level4" } });
  const out = html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, h));
  assert.match(out, /<span>Niveau 4<\/span>/);
  assert.match(out, /<span>Niveau 2<\/span>/);
});

test("air conditioner options get the card's labels, the integration naming them in English only", () => {
  const h = makeHass("fr");
  for (const [id, name] of [
    ["switch.air_conditioner_auxiliary_heating", "Auxiliary heating"],
    ["switch.air_conditioner_outdoor_silent_mode", "Outdoor silent mode"],
    ["switch.air_conditioner_smart_eye", "Smart eye"],
    ["switch.air_conditioner_anion", "Anion"],
    ["switch.air_conditioner_odd_thing", "Odd thing"],
  ]) {
    h.states[id] = { entity_id: id, state: "off", attributes: { friendly_name: `Climatiseur ${name}` } };
    h.entities[id] = { entity_id: id, device_id: "dev_ac" };
  }
  const out = html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h));
  for (const label of ["Bip sonore", "Écran", "Autonettoyage", "Éco", "Chauffage d'appoint", "Unité extérieure silencieuse", "Œil intelligent", "Ions négatifs"]) {
    assert.match(out, new RegExp(`</ha-icon>${label.replace("'", "&#39;")}</button>`), label);
  }
  // Unknown: its own name, without the device name.
  assert.match(out, /<\/ha-icon>Odd thing<\/button>/);
  assert.doesNotMatch(out, />(Prompt tone|Screen display|Self clean|Smart eye)</);
});

test("a state that arrives after the registry is still found (Home Assistant starting up)", () => {
  const full = makeHass();
  const states = { ...full.states };
  delete states["sensor.living_room_purifier_pm2_5_density"];
  const early = { ...full, states };
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" }, early);
  assert.equal(el._r.ent.pm25, undefined);
  // Same registry object, every state now there.
  el.hass = { ...full, states: { ...full.states } };
  assert.equal(el._r.ent.pm25, "sensor.living_room_purifier_pm2_5_density");
});

test("air conditioner: a 0.1 step sends a rounded target, and a refused call is not an unhandled rejection", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass();
  const st = h.states["climate.air_conditioner"];
  h.states["climate.air_conditioner"] = { ...st, attributes: { ...st.attributes, target_temp_step: 0.1, temperature: 21.2 } };
  h.callService = (domain, service, data) => {
    h.calls.push([domain, service, data]);
    return Promise.reject(new Error("out of range"));
  };
  const unhandled = [];
  const onUnhandled = (e) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp", "1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  process.off("unhandledRejection", onUnhandled);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_temperature", { entity_id: "climate.air_conditioner", temperature: 21.3 }]]);
  assert.equal(unhandled.length, 0);
  assert.equal(el._pendingTemp, undefined);
});

test("a card redraws once a dropdown or slider it held loses focus (closed with Escape, thumb touched)", async () => {
  const id = "fan.living_room_purifier_air_purifier";
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, makeHass());
  assert.match(html(el), /st-on running/);
  // A select is open (or a slider held): updates wait, the card does not rebuild under the finger.
  el.shadowRoot.activeElement = { tagName: "SELECT" };
  el.hass = makeHass("en", { [id]: { state: "off" } });
  assert.match(html(el), /st-on running/);
  // Focus leaves without a `change` (Escape, same value picked): the waiting update is drawn.
  el.shadowRoot.activeElement = null;
  el.shadowRoot.emit("focusout");
  await new Promise((r) => setTimeout(r, 5));
  assert.doesNotMatch(html(el), /st-on/);
  assert.match(html(el), /st-off/);
});

test("focus moving from one control of the card to another still holds the update back", async () => {
  const id = "fan.living_room_purifier_air_purifier";
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, makeHass());
  el.shadowRoot.activeElement = { tagName: "SELECT" };
  el.hass = makeHass("en", { [id]: { state: "off" } });
  // Tab from the select to the speed slider: the focus is still inside a control.
  el.shadowRoot.activeElement = { tagName: "INPUT" };
  el.shadowRoot.emit("focusout");
  await new Promise((r) => setTimeout(r, 5));
  assert.match(html(el), /st-on running/);
  el.shadowRoot.activeElement = null;
  el.shadowRoot.emit("focusout");
  await new Promise((r) => setTimeout(r, 5));
  assert.match(html(el), /st-off/);
});

test("focus leaving a card with no update held back does not rebuild it", async () => {
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" }, makeHass());
  let renders = 0;
  const render = el._render.bind(el);
  el._render = (r) => {
    renders++;
    render(r);
  };
  el.shadowRoot.emit("focusout");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(renders, 0);
});

test("focus moving to a button of the card (mouse press after a dropdown) does not rebuild it before the click", async () => {
  const id = "fan.living_room_purifier_air_purifier";
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, makeHass());
  el.shadowRoot.activeElement = { tagName: "SELECT" };
  el.hass = makeHass("en", { [id]: { state: "off" } });
  let renders = 0;
  const render = el._render.bind(el);
  el._render = (r) => {
    renders++;
    render(r);
  };
  // mousedown on a button: the focus goes from the select to that button, between mousedown and mouseup.
  const button = { tagName: "BUTTON" };
  el.shadowRoot.contains = (n) => n === button;
  el.shadowRoot.activeElement = button;
  el.shadowRoot.emit("focusout", { relatedTarget: button });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(renders, 0);
  // The held update is drawn by the next tick (or the click's own update).
  el.hass = makeHass("en", { [id]: { state: "off" } });
  assert.equal(renders, 1);
  assert.match(html(el), /st-off/);
});

test("focus moving out of the card to another element of the page still draws the held update", async () => {
  const id = "fan.living_room_purifier_air_purifier";
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, makeHass());
  el.shadowRoot.activeElement = { tagName: "SELECT" };
  el.hass = makeHass("en", { [id]: { state: "off" } });
  el.shadowRoot.contains = () => false;
  el.shadowRoot.activeElement = null;
  el.shadowRoot.emit("focusout", { relatedTarget: { tagName: "BUTTON" } });
  await new Promise((r) => setTimeout(r, 5));
  assert.match(html(el), /st-off/);
});

// Each chip opens the more-info dialog of the entity it shows, from the cards and from the overview tiles.
const moreInfo = (el) => {
  const events = [];
  el.dispatchEvent = (ev) => events.push([ev.type, ev.detail?.entityId]);
  return events;
};

test("chips carry their entity and a click opens its more-info", () => {
  const h = makeHass("en", { "binary_sensor.air_conditioner_full_dust": { state: "on" } });
  const ac = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  const out = html(ac);
  assert.match(out, /class="chip warn" data-more-info="binary_sensor\.air_conditioner_full_dust"/);
  assert.match(out, /data-more-info="sensor\.air_conditioner_outdoor_temperature"/);
  const events = moreInfo(ac);
  ac._onClick({ composedPath: () => [{ dataset: { moreInfo: "sensor.air_conditioner_outdoor_temperature" } }] });
  assert.deepEqual(events, [["hass-more-info", "sensor.air_conditioner_outdoor_temperature"]]);
  assert.equal(h.calls.length, 0);
  assert.match(html(mount(lib, "climate-air-purifier-card", { entity: "fan.bedroom_purifier" }, makeHass())), /chip alert" data-more-info="sensor\.bedroom_purifier_filter_lifetime"/);
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: "fan.bedroom_fan_fan" }, makeHass())), /data-more-info="sensor\.bedroom_fan_relative_humidity"/);
});

// The entity a line or a figure of a card opens, from its text.
const opens = (out, text) => {
  const el = [...out.matchAll(/<(?:div|span) class="(?:line|line tline|tsec|big|pt)"([^>]*)>(.*?)<\/(?:div|span)>/g)].find((x) => x[2].replace(/<[^>]*>/g, "").includes(text));
  assert.ok(el, `no line with ${text}`);
  return [el[1].match(/data-more-info="([^"]*)"/)?.[1], el[1].match(/data-more-view="([^"]*)"/)?.[1]];
};
const indoor = "sensor.air_conditioner_indoor_temperature";

test("air conditioner: the room and outdoor temperatures open their graph, on the mini and full cards", () => {
  for (const tag of ["climate-air-aircon-card", "climate-air-aircon-mini-card"]) {
    const h = makeHass("en", { "climate.air_conditioner": { state: "off" } });
    delete h.states[indoor];
    const el = mount(lib, tag, { entity: "climate.air_conditioner" }, h);
    const out = html(el);
    // No sensor of its own: the climate entity's history (temperature and target), not its controls.
    assert.deepEqual(opens(out, "25.5"), ["climate.air_conditioner", "history"]);
    if (tag.includes("mini")) assert.deepEqual(opens(out, "Outdoor"), ["sensor.air_conditioner_outdoor_temperature", undefined]);
    const events = [];
    el.dispatchEvent = (ev) => events.push({ ...ev.detail });
    const target = { dataset: { moreInfo: "climate.air_conditioner", moreView: "history" } };
    el._onClick({ composedPath: () => [target] });
    el.shadowRoot.emit("keydown", { key: "Enter", target, preventDefault() {} });
    assert.deepEqual(events, Array(2).fill({ entityId: "climate.air_conditioner", view: "history" }));
    assert.equal(h.calls.length, 0);
  }
});

test("air conditioner: the room temperature opens the sensor it comes from", () => {
  const card = (config = {}, edit = () => {}) => {
    const h = makeHass("en");
    h.states["sensor.room"] = { entity_id: "sensor.room", state: "19.3", attributes: { unit_of_measurement: "°C" } };
    edit(h);
    return html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner", ...config }, h));
  };
  assert.deepEqual(opens(card(), "25.5"), [indoor, undefined]);
  // A sensor that reads something else than the temperature shown: the climate entity's history, even when set by hand.
  const off = (h) => {
    h.states[indoor] = { ...h.states[indoor], state: "27" };
  };
  assert.deepEqual(opens(card({}, off), "25.5"), ["climate.air_conditioner", "history"]);
  assert.deepEqual(opens(card({ entities: { indoor_temp: "sensor.room" } }), "25.5"), ["climate.air_conditioner", "history"]);
  // temperature_entity in large, the unit's own reading under it: each opens its own graph.
  const ext = card({ temperature_entity: "sensor.room" });
  assert.deepEqual(opens(ext, "19.3"), ["sensor.room", undefined]);
  assert.deepEqual(opens(ext, "25.5"), [indoor, undefined]);
  // A second climate entity (zone) on the device: the sensor may be the other zone's.
  const zoned = (h) => {
    h.states["climate.zone_2"] = { ...h.states["climate.air_conditioner"], entity_id: "climate.zone_2" };
    h.entities["climate.zone_2"] = { ...h.entities["climate.air_conditioner"], entity_id: "climate.zone_2" };
  };
  assert.deepEqual(opens(card({}, zoned), "25.5"), ["climate.air_conditioner", "history"]);
  assert.deepEqual(opens(card({ entities: { indoor_temp: indoor } }, zoned), "25.5"), [indoor, undefined]);
});

test("overview: the filter alert chip opens its entity's more-info, not the device's card", () => {
  const { el, body } = overview();
  assert.match(body, /class="chip alert" data-more-info="sensor\.bedroom_purifier_filter_lifetime"/);
  const events = moreInfo(el);
  el._onClick({ composedPath: () => [{ dataset: { moreInfo: "sensor.bedroom_purifier_filter_lifetime" } }, { classList: { contains: (c) => c === "dev" }, dataset: { id: "fan.bedroom_purifier" } }] });
  assert.deepEqual(events, [["hass-more-info", "sensor.bedroom_purifier_filter_lifetime"]]);
  assert.equal(el._open, undefined);
});

test("mini cards size their height to their content in a Sections view", () => {
  const el = mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan" }, makeHass());
  assert.deepEqual({ ...el.getGridOptions() }, { columns: 6, min_columns: 6, rows: "auto" });
  el._toggleZoom({ detail: 1 });
  assert.equal(el.getGridOptions().rows, "auto");
});

// A focused control of the stand-in DOM: its tag and data-* attributes, as caFocusKey reads them.
const control = (tag, data) => {
  const el = { localName: tag, attributes: Object.entries(data).map(([name, value]) => ({ name, value })), focused: [] };
  el.getAttribute = (k) => data[k] ?? null;
  el.focus = (opts) => el.focused.push(opts);
  return el;
};

// Like the browser: rebuilding `node`'s markup removes the focused control, so `root` has none focused any more.
const dropFocusOnRebuild = (root, node = root) => {
  let markup = node.innerHTML;
  Object.defineProperty(node, "innerHTML", {
    get: () => markup,
    set: (v) => {
      markup = v;
      root.activeElement = null;
    },
  });
};

test("a render puts the focus back on the control that had it (− / + of the target, from the keyboard)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass());
  const root = el.shadowRoot;
  dropFocusOnRebuild(root);
  const plus = control("button", { "data-action": "temp", "data-value": "1" });
  const minus = control("button", { "data-action": "temp", "data-value": "-1" });
  root.querySelectorAll = (tag) => (tag === "button" ? [minus, plus] : []);
  root.activeElement = control("button", { "data-action": "temp", "data-value": "1" });
  el._action("temp", "1");
  assert.match(html(el), /22,5|22\.5/);
  assert.deepEqual(JSON.parse(JSON.stringify(plus.focused)), [{ preventScroll: true }]);
  assert.equal(minus.focused.length, 0);
  // Nothing focused before the render: nothing is focused after it.
  root.activeElement = null;
  el._action("temp", "1");
  assert.equal(plus.focused.length, 1);
});

test("overview: a render puts the focus back on the tile's button that had it", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-overview-card", {}, h);
  const root = el.shadowRoot;
  dropFocusOnRebuild(root, part(el, ".body"));
  const open = control("button", { "data-open": "fan.bedroom_purifier" });
  root.querySelectorAll = (tag) => (tag === "button" ? [control("button", { "data-toggle": "fan.bedroom_purifier" }), open] : []);
  root.activeElement = control("button", { "data-open": "fan.bedroom_purifier" });
  el.hass = makeHass("en", { "fan.bedroom_purifier": { percentage: 20 } });
  assert.deepEqual(JSON.parse(JSON.stringify(open.focused)), [{ preventScroll: true }]);
});

test("a dropdown or slider changed with a pointer lets go of the focus; from the keyboard it keeps it", () => {
  const id = "fan.living_room_purifier_air_purifier";
  const h = makeHass();
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, h);
  const select = () => {
    const s = { type: "select-one", value: "Sleep", dataset: { attrService: "set_preset_mode", attr: "preset_mode" }, blurred: 0 };
    s.blur = () => s.blurred++;
    return s;
  };
  el.shadowRoot.emit("pointerdown");
  const byPointer = select();
  el._onChange({ target: byPointer });
  assert.equal(byPointer.blurred, 1);
  el.shadowRoot.emit("keydown", { key: "ArrowDown", target: {} });
  const byKey = select();
  el._onChange({ target: byKey });
  assert.equal(byKey.blurred, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["fan", "set_preset_mode", { entity_id: id, preset_mode: "Sleep" }],
    ["fan", "set_preset_mode", { entity_id: id, preset_mode: "Sleep" }],
  ]);
});

test("speed_control: buttons shows one button per speed, the one the percentage is in lit", () => {
  const id = "fan.living_room_purifier_air_purifier";
  const h = makeHass();
  const st = h.states[id];
  h.states[id] = { ...st, state: "on", attributes: { ...st.attributes, percentage: 66.667, percentage_step: 33.333 } };
  const el = mount(lib, "climate-air-purifier-card", { entity: id, speed_control: "buttons" }, h);
  const out = html(el);
  assert.equal((out.match(/data-action="fpct"/g) || []).length, 3);
  assert.match(out, /class="seg on"[^>]*data-action="fpct" data-value="2"/);
  assert.doesNotMatch(out, /data-range="percentage"/);
  el._action("fpct", "3");
  el._action("fpct", "1");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.slice(-2))), [
    ["fan", "set_percentage", { entity_id: id, percentage: 100 }],
    ["fan", "set_percentage", { entity_id: id, percentage: 33 }],
  ]);
  // The default stays the slider
  assert.match(html(mount(lib, "climate-air-purifier-card", { entity: id }, h)), /data-range="percentage"/);
});

test("a slider moved from the keyboard sends its value once the presses stop, or when the focus leaves", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const id = "fan.living_room_purifier_air_purifier";
  const h = makeHass();
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, h);
  const slider = { type: "range", value: "50", dataset: { range: "percentage" }, blur: () => assert.fail("no blur from the keyboard") };
  el.shadowRoot.emit("keydown", { key: "ArrowRight", target: slider });
  for (const v of ["51", "52", "53"]) {
    slider.value = v;
    el._onChange({ target: slider });
    t.mock.timers.tick(300);
  }
  assert.equal(h.calls.length, 0);
  t.mock.timers.tick(1000);
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["fan", "set_percentage", { entity_id: id, percentage: 53 }]]);
  slider.value = "60";
  el._onChange({ target: slider });
  el.shadowRoot.emit("focusout", {});
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "set_percentage", { entity_id: id, percentage: 60 }]);
  t.mock.timers.tick(1000);
  assert.equal(h.calls.length, 2);
});

test("chips that open a more-info are focusable buttons that Enter and Space open", () => {
  const h = makeHass("en", { "binary_sensor.air_conditioner_full_dust": { state: "on" } });
  const ac = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  assert.match(html(ac), /class="chip warn" data-more-info="binary_sensor\.air_conditioner_full_dust" role="button" tabindex="0"/);
  const events = moreInfo(ac);
  const chip = { dataset: { moreInfo: "binary_sensor.air_conditioner_full_dust" } };
  let prevented = 0;
  for (const key of ["Enter", " ", "a"]) ac.shadowRoot.emit("keydown", { key, target: chip, preventDefault: () => prevented++ });
  assert.deepEqual(events, [
    ["hass-more-info", "binary_sensor.air_conditioner_full_dust"],
    ["hass-more-info", "binary_sensor.air_conditioner_full_dust"],
  ]);
  assert.equal(prevented, 2);
  const { el, body } = overview();
  assert.match(body, /class="chip alert" data-more-info="sensor\.bedroom_purifier_filter_lifetime" role="button" tabindex="0"/);
  const ovEvents = moreInfo(el);
  el.shadowRoot.emit("keydown", { key: "Enter", target: { dataset: { moreInfo: "sensor.bedroom_purifier_filter_lifetime" } }, preventDefault() {} });
  assert.deepEqual(ovEvents, [["hass-more-info", "sensor.bedroom_purifier_filter_lifetime"]]);
});

test("overview: a tile is no button holding buttons; its name is the button that unfolds the card", () => {
  const { el, body } = overview();
  assert.doesNotMatch(body, /class="dev[^"]*"[^>]*role="button"/);
  assert.doesNotMatch(body, /class="dev[^"]*"[^>]*tabindex/);
  assert.match(body, /<button class="name" data-open="fan\.bedroom_purifier" aria-expanded="false">/);
  el._onClick({ composedPath: () => [{ dataset: { open: "fan.bedroom_purifier" } }, { classList: { contains: (c) => c === "dev" }, dataset: { id: "fan.bedroom_purifier" } }] });
  assert.equal(el._open, "fan.bedroom_purifier");
  assert.match(part(el, ".body").innerHTML, /data-open="fan\.bedroom_purifier" aria-expanded="true"/);
});

test("air conditioner: a horizontal swing select when the entity supports it", () => {
  const h = makeHass("fr", { "climate.air_conditioner": { swing_horizontal_mode: "auto" } });
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  const out = html(el);
  assert.match(out, /<span>Balayage horizontal<\/span><select data-attr-service="set_swing_horizontal_mode" data-attr="swing_horizontal_mode">/);
  assert.match(out, /<option value="auto" selected>/);
  assert.match(out, /class="bdev k-aircon [^"]*swing-v swing-h(?: wall)?"/);
  el.shadowRoot.emit("pointerdown");
  el._onChange({ target: { value: "left", dataset: { attrService: "set_swing_horizontal_mode", attr: "swing_horizontal_mode" }, blur() {} } });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_swing_horizontal_mode", { entity_id: "climate.air_conditioner", swing_horizontal_mode: "left" }]]);
  // Without the feature bit (512), no select.
  const plain = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { supported_features: 441 } }));
  assert.doesNotMatch(html(plain), /swing_horizontal_mode/);
  assert.match(html(plain), /class="bdev k-aircon [^"]*swing-v(?: wall)?"/);
});

test("air conditioner: − / + does not jump back after the call, until the entity reports the target or 10 s pass", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp", "1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  assert.equal(h.calls.length, 1);
  // A state update that still carries the old target (another attribute changed): the new one stays shown.
  el.hass = makeHass("en", { "climate.air_conditioner": { current_temperature: 25 } });
  assert.match(html(el), /→ 22\.5 °C/);
  assert.equal(el._pendingTemp, 22.5);
  // Detached meanwhile: nothing is sent twice.
  el.disconnectedCallback();
  assert.equal(h.calls.length, 1);
  // The entity reports the target: the entity's value takes over.
  const ok = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass());
  ok._action("temp", "-1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  ok.hass = makeHass("en", { "climate.air_conditioner": { temperature: 21.5 } });
  assert.equal(ok._pendingTemp, undefined);
  assert.match(html(ok), /→ 21\.5 °C/);
  // The entity never reports it (a device that rounds the target): its own value is back after 10 s.
  const late = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass());
  late._action("temp", "1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  assert.equal(late._pendingTemp, 22.5);
  t.mock.timers.tick(10000);
  assert.equal(late._pendingTemp, undefined);
  assert.match(html(late), /→ 22 °C/);
});

test("air conditioner: a tap during the wait for the entity sends the new target from the one shown", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = makeHass();
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  el._action("temp", "1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  el._action("temp", "1");
  t.mock.timers.tick(1000);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(h.calls.map((c) => c[2].temperature), [22.5, 23]);
  // The first settle timer was cancelled: the second target stays.
  t.mock.timers.tick(9500);
  assert.equal(el._pendingTemp, 23);
  t.mock.timers.tick(1000);
  assert.equal(el._pendingTemp, undefined);
});

// A slider stand-in: its value, its style and the value text next to it.
const slider = (data, attrs) => {
  const v = { textContent: "" };
  const props = [];
  return { type: "range", dataset: data, ...attrs, style: { setProperty: (k, val) => props.push([k, val]) }, parentNode: { querySelector: (s) => (s === ".v" ? v : null) }, v, props };
};

test("a slider shows its fill and value while it moves, before any service call", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier" }, h);
  const speed = slider({ range: "percentage" }, { min: "1", max: "100", value: "42" });
  el.shadowRoot.emit("input", { target: speed });
  assert.deepEqual(speed.props, [["--p", "42%"]]);
  assert.equal(speed.v.textContent, "42 %");
  const level = slider({ number: "number.living_room_purifier_favorite_fan_level" }, { min: "0", max: "14", value: "7" });
  el.shadowRoot.emit("input", { target: level });
  assert.deepEqual(level.props, [["--p", "50%"]]);
  assert.equal(level.v.textContent, "7");
  assert.equal(h.calls.length, 0);
});

test("a focused dropdown no longer freezes the card: it is redrawn around it", () => {
  const id = "fan.living_room_purifier_air_purifier";
  const el = mount(lib, "climate-air-purifier-card", { entity: id }, makeHass());
  // The stand-in DOM cannot find the control in the new markup: the whole card is redrawn (it was held back before).
  el.shadowRoot.activeElement = { tagName: "SELECT", localName: "select", attributes: [{ name: "data-attr-service", value: "set_preset_mode" }] };
  el.hass = makeHass("en", { [id]: { state: "off" } });
  assert.match(html(el), /st-off/);
});

// A tiny DOM for caPatchAround: tag, attributes, children, before / after / remove.
const dom = (tag, attrs = {}, kids = []) => {
  const n = { localName: tag, parentNode: null, childNodes: [], attrs: { ...attrs } };
  Object.defineProperty(n, "attributes", { get: () => Object.entries(n.attrs).map(([name, value]) => ({ name, value })) });
  n.hasAttribute = (k) => k in n.attrs;
  n.getAttribute = (k) => n.attrs[k] ?? null;
  n.setAttribute = (k, v) => {
    n.attrs[k] = v;
  };
  n.removeAttribute = (k) => {
    delete n.attrs[k];
  };
  n.remove = () => {
    if (!n.parentNode) return;
    n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1);
    n.parentNode = null;
  };
  const insert = (after) => (...items) => {
    items.forEach((it, k) => {
      it.remove();
      const p = n.parentNode;
      p.childNodes.splice(p.childNodes.indexOf(n) + (after ? 1 + k : 0), 0, it);
      it.parentNode = p;
    });
  };
  n.before = insert(false);
  n.after = insert(true);
  for (const k of kids) {
    k.parentNode = n;
    n.childNodes.push(k);
  }
  return n;
};
const shape = (n) => [n.localName, n.attrs.class || n.attrs.text || "", n.childNodes.map(shape)];

test("caPatchAround replaces everything but the focused control and its ancestors", () => {
  const keep = dom("input", { "data-range": "percentage", value: "40" });
  const oldCard = dom("ha-card", { class: "old" }, [dom("div", { class: "header", text: "On" }), dom("div", { class: "slider old" }, [dom("span", { class: "v", text: "40 %" }), keep])]);
  const root = dom("#root", {}, [dom("style"), oldCard]);
  const twin = dom("input", { "data-range": "percentage", value: "10" });
  const fresh = dom("div", {}, [dom("style"), dom("ha-card", { class: "new" }, [dom("div", { class: "header", text: "Off" }), dom("div", { class: "slider" }, [dom("span", { class: "v", text: "10 %" }), twin, dom("i")])])]);
  assert.equal(lib.caPatchAround(root, fresh, keep, twin), true);
  // Same nodes kept (focus, value, open list), attributes of the ancestors updated, the rest from the new markup.
  assert.equal(root.childNodes[1], oldCard);
  assert.equal(oldCard.childNodes[1].childNodes[1], keep);
  assert.equal(keep.attrs.value, "40");
  assert.deepEqual(shape(root), ["#root", "", [["style", "", []], ["ha-card", "new", [["div", "header", []], ["div", "slider", [["span", "v", []], ["input", "", []], ["i", "", []]]]]]]]);
  assert.equal(oldCard.childNodes[0].attrs.text, "Off");
  // The control moved (another depth): not patched.
  const moved = dom("input");
  const other = dom("div", {}, [dom("ha-card", {}, [moved])]);
  assert.equal(lib.caPatchAround(root, other, keep, moved), false);
});

test("air conditioner: a target humidity slider when the entity supports it, calling climate.set_humidity", () => {
  const h = makeHass("en", { "climate.air_conditioner": { state: "dry", supported_features: 957, humidity: 55, min_humidity: 35, max_humidity: 85 } });
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  const out = html(el);
  assert.match(out, /<span class="sl-label">Target humidity<\/span><input type="range" min="35" max="85" step="1" value="55" data-humidity="target" aria-label="Target humidity" style="--p:40%">/);
  assert.match(out, /<span class="v">55 %<\/span>/);
  el._pointer = true;
  el._onChange({ target: { dataset: { humidity: "target" }, value: "60", type: "range", blur() {} } });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_humidity", { entity_id: "climate.air_conditioner", humidity: 60 }]]);
  assert.match(html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("fr", { "climate.air_conditioner": { supported_features: 957, humidity: 55 } }))), /Humidité cible/);
  // Without the feature bit (4), or off: no slider.
  assert.doesNotMatch(html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { humidity: 55 } }))), /data-humidity/);
  assert.doesNotMatch(html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { state: "off", supported_features: 957, humidity: 55 } }))), /data-humidity/);
});

test("purifier mini card: the filter's bar is named, show_speed: false hides the speed bar only (#194)", () => {
  const entity = "fan.living_room_purifier_air_purifier";
  const mini = (config, h = makeHass()) => html(mount(lib, "climate-air-purifier-mini-card", { entity, ...config }, h));
  const filter = /class="filter"[^>]*>.*<span class="bl">Filter left<\/span>.*76 %/;
  const shown = mini({});
  assert.match(shown, filter);
  assert.match(shown, /data-range="percentage"/);
  for (const config of [{}, { read_only: true }, { illustration: false }]) {
    const out = mini({ ...config, show_speed: false });
    assert.match(out, filter);
    assert.match(out, /PM2\.5/);
    assert.doesNotMatch(out, /data-range="percentage"|mdi:fan"/);
  }
  const worn = mini({ show_speed: false }, makeHass("en", { "sensor.living_room_purifier_filter_life_level": { state: "18" } }));
  assert.match(worn, /Replace the filter soon/);
  // The full card keeps its speed, and its filter bar as it is.
  const full = html(mount(lib, "climate-air-purifier-card", { entity, show_speed: false }, makeHass()));
  assert.match(full, /data-range="percentage"/);
  assert.doesNotMatch(full, /Filter left/);
  // In the editor of this mini card only.
  const has = (tag) => {
    const ed = new (lib.customElements.get(`${tag}-editor`))();
    ed.setConfig({ entity });
    ed.hass = makeHass();
    return ed._schema().some((f) => f.schema?.some((g) => g.name === "show_speed"));
  };
  assert.deepEqual(["climate-air-purifier-mini-card", "climate-air-purifier-card", "climate-air-fan-mini-card"].map(has), [true, false, false]);
});

test("filter: shown on the mini card at any wear, flagged soon at the warning threshold", () => {
  const ok = html(mount(lib, "climate-air-purifier-mini-card", { entity: "fan.living_room_purifier_air_purifier" }, makeHass()));
  assert.match(ok, /class="filter"[^>]*>.*76 %/);
  assert.doesNotMatch(ok, /Replace the filter/);
  const soon = makeHass("en", { "sensor.living_room_purifier_filter_life_level": { state: "18" } });
  const out = html(mount(lib, "climate-air-purifier-mini-card", { entity: "fan.living_room_purifier_air_purifier" }, soon));
  assert.match(out, /class="filter soon"/);
  assert.match(out, /chip warn"[^>]*><ha-icon icon="mdi:air-filter"><\/ha-icon>Replace the filter soon/);
  // A higher threshold flags it sooner; show_filter: false hides the line, not the alert.
  const at30 = makeHass("en", { "sensor.living_room_purifier_filter_life_level": { state: "28" } });
  assert.match(html(mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier", filter_warning: 30 }, at30)), /Replace the filter soon/);
  const hidden = html(mount(lib, "climate-air-purifier-card", { entity: "fan.living_room_purifier_air_purifier", show_filter: false }, soon));
  assert.doesNotMatch(hidden, /class="filter/);
  assert.match(hidden, /Replace the filter soon/);
});

test("air conditioner: filter state line, and a two-tap reset once dirty", () => {
  const clean = html(mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass()));
  assert.match(clean, /class="filter"[^>]*>.*Filter OK/);
  assert.doesNotMatch(clean, /data-action="filter-reset"/);
  const h = makeHass("en", { "binary_sensor.air_conditioner_full_dust": { state: "on" } });
  const el = mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, h);
  assert.match(html(el), /chip warn"[^>]*><ha-icon icon="mdi:air-filter"><\/ha-icon>Clean the filter/);
  assert.match(html(el), /data-action="filter-reset" data-value="button\.air_conditioner_reset_filter_counters"/);
  el._action("filter-reset", "button.air_conditioner_reset_filter_counters");
  assert.equal(h.calls.length, 0);
  assert.match(html(el), /Tap again to confirm/);
  el._action("filter-reset", "button.air_conditioner_reset_filter_counters");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["button", "press", { entity_id: "button.air_conditioner_reset_filter_counters" }]]);
  clearTimeout(el._armTimer);
});

test("overview: a filter to replace soon is flagged in orange, one to replace in red", () => {
  const { body } = overview({}, makeHass("en", { "sensor.living_room_purifier_filter_life_level": { state: "15" } }));
  assert.match(body, /class="chip warn" data-more-info="sensor\.living_room_purifier_filter_life_level"[^>]*><ha-icon icon="mdi:air-filter"><\/ha-icon><span>Replace the filter soon/);
  assert.match(body, /class="chip alert" data-more-info="sensor\.bedroom_purifier_filter_lifetime"/);
});

// A heat pump measured but not controlled (ground/water source over Modbus meters, issue #90): the entity is a
// power sensor with no device, and every monitoring entity is set in `entities`.
const meteredHass = (power, over = {}) => {
  const h = makeHass("en");
  const add = (id, state, attributes = {}) => {
    h.states[id] = { entity_id: id, state: String(state), attributes };
    h.entities[id] = { entity_id: id, platform: "modbus" }; // no device_id: Modbus platform sensors
  };
  add("sensor.hp_power", power, { device_class: "power", unit_of_measurement: "W", friendly_name: "Heat pump power" });
  add("sensor.hp_heat", 20, { device_class: "power", unit_of_measurement: "kW" });
  add("sensor.hp_cop", 4.1, {});
  add("sensor.hp_cop_today", 3.4, {});
  add("sensor.hp_scop", 3.5, {});
  add("sensor.hp_flow", 35, { device_class: "temperature", unit_of_measurement: "°C" });
  add("sensor.hp_return", 30, { device_class: "temperature", unit_of_measurement: "°C" });
  add("sensor.hp_rate", 900, { unit_of_measurement: "l/h" });
  add("sensor.hp_energy", 4930, { device_class: "energy", unit_of_measurement: "Wh" });
  add("sensor.hp_heat_energy", 26, { device_class: "energy", unit_of_measurement: "MWh" });
  h.states["weather.home"] = { entity_id: "weather.home", state: "sunny", attributes: { temperature: 7, temperature_unit: "°C" } };
  h.entities["weather.home"] = { entity_id: "weather.home", platform: "met" };
  Object.assign(h.states, over);
  return h;
};
const METERED = {
  entity: "sensor.hp_power",
  source: "water",
  water_type: "doublet",
  outdoor_temp: "weather.home",
  entities: {
    heat_power: "sensor.hp_heat", cop: "sensor.hp_cop", cop_today: "sensor.hp_cop_today", scop: "sensor.hp_scop",
    flow_temp: "sensor.hp_flow", return_temp: "sensor.hp_return", flow_rate: "sensor.hp_rate",
    energy: "sensor.hp_energy", heat_energy: "sensor.hp_heat_energy",
  },
};

test("heat pump metered: running from the power threshold, read-only, with its monitoring roles and water source", () => {
  const out = html(mount(lib, "climate-air-heatpump-card", METERED, meteredHass(5100)));
  // Running (5.1 kW > the default 100 W threshold), active, heating; a two-well doublet, no outdoor fan.
  assert.match(out, /class="bdev k-heatpump st-heat running ph-heat active srcon"/);
  assert.match(out, /class="brine"/);
  assert.doesNotMatch(out, /class="hfan"/);
  assert.match(out, /class="casing"/);
  assert.match(out, /M12 52V82M38 52V80/);
  // Read-only: no power button, no mode buttons, no setpoint stepper.
  assert.doesNotMatch(out, /data-action="power"/);
  assert.doesNotMatch(out, /data-action="hpmode"/);
  assert.doesNotMatch(out, /data-action="setstep"/);
  // COP is the headline (a provided sensor wins), with today's and the seasonal figures.
  assert.match(out, /mdi:gauge[\s\S]*?COP 4\.1/);
  // The COP opens its sensor; a computed one (the sensor unavailable) has no graph.
  const cop = (over) => html(mount(lib, "climate-air-heatpump-mini-card", METERED, meteredHass(5100, over)));
  assert.equal(opens(cop({}), "COP")[0], "sensor.hp_cop");
  assert.equal(opens(cop({ "sensor.hp_cop": { entity_id: "sensor.hp_cop", state: "unavailable", attributes: {} } }), "COP")[0], undefined);
  assert.match(out, /COP today 3\.4/);
  assert.match(out, /SCOP 3\.5/);
  // The monitoring lines: heat output, flow / return with ΔT, flow rate, electrical and heat energy.
  assert.match(out, /Heat output 20 kW/);
  // The figures of a line wrap between them, each one whole.
  assert.match(out, /<div class="line parts">[\s\S]*?<span class="pt"[^>]*>Flow 35 °C<\/span> · <span class="pt"[^>]*>Return 30 °C<\/span> · <span class="pt">ΔT 5<\/span>/);
  assert.match(out, /Flow rate 900 l\/h/);
  // An energy in Wh is scaled to kWh from 1,000 Wh; other units stay as given.
  assert.match(out, /Electrical energy 4\.9 kWh/);
  assert.match(out, /Heat energy 26 MWh/);
  // The outdoor chip reads a weather entity's temperature; the running power draw shows.
  assert.match(out, /Outdoor 7 °C/);
  assert.match(out, /5,100 W/);
});

test("heat pump metered: idle below the threshold shows no instantaneous COP and does not animate", () => {
  const out = html(mount(lib, "climate-air-heatpump-card", { ...METERED, power_threshold: 100 }, meteredHass(39)));
  assert.match(out, /class="bdev k-heatpump st-off ph-off"/);
  assert.doesNotMatch(out, /mdi:gauge/); // no instantaneous COP chip while idle
  // A custom threshold is honoured: 39 W counts as running once the threshold drops below it.
  const on = html(mount(lib, "climate-air-heatpump-card", { ...METERED, power_threshold: 20 }, meteredHass(39)));
  assert.match(on, /class="bdev k-heatpump st-heat running ph-heat active srcon"/);
});

test("heat pump metered: circulation_threshold shows the heating circulation while the heat pump is off", () => {
  const cfg = { ...METERED, circulation_threshold: 20, power_threshold: 100, compressor_threshold: 3000 };
  // ~39 W: only the floor heating circulation — off, but the heating pipes flow; no COP.
  const circ = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(39)));
  assert.match(circ, /class="bdev k-heatpump st-off ph-off circ"/);
  assert.match(circ, /Circulation/);
  assert.doesNotMatch(circ, /mdi:gauge/);
  // ~1.45 kW and ~5.1 kW: the circulation keeps flowing in the source pump and compressor stages.
  const pumps = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(1450)));
  assert.match(pumps, /class="bdev k-heatpump st-heat running ph-heat srcon circ"/);
  assert.match(pumps, /Source pumps/);
  const comp = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(5100)));
  assert.match(comp, /class="bdev k-heatpump st-heat running ph-heat active srcon circ"/);
  // 10 W: nothing runs.
  const off = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(10)));
  assert.match(off, /class="bdev k-heatpump st-off ph-off"/);
  assert.doesNotMatch(off, /Circulation/);
  // Without the option, 39 W stays plain off.
  const plain = html(mount(lib, "climate-air-heatpump-card", { ...METERED, power_threshold: 100 }, meteredHass(39)));
  assert.match(plain, /class="bdev k-heatpump st-off ph-off"/);
  assert.doesNotMatch(plain, /Circulation/);
});

test("heat pump metered: compressor_threshold splits the source pump stage from the compressor", () => {
  const cfg = { ...METERED, power_threshold: 100, compressor_threshold: 3000 };
  // ~1.45 kW: only the well pump and the exchanger circulation — running, the water flows, no compressor, no COP.
  const pumps = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(1450)));
  assert.match(pumps, /class="bdev k-heatpump st-heat running ph-heat srcon"/);
  assert.match(pumps, /Source pumps/);
  assert.doesNotMatch(pumps, /mdi:gauge/);
  // ~5.1 kW: the compressor runs — active, heating, with its COP.
  const comp = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(5100)));
  assert.match(comp, /class="bdev k-heatpump st-heat running ph-heat active srcon"/);
  assert.match(comp, /mdi:gauge[\s\S]*?COP 4\.1/);
  // 39 W: off.
  const off = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(39)));
  assert.match(off, /class="bdev k-heatpump st-off ph-off"/);
  // An energy under 1,000 Wh stays in Wh.
  const small = html(mount(lib, "climate-air-heatpump-card", cfg, meteredHass(39, { "sensor.hp_energy": { entity_id: "sensor.hp_energy", state: "640", attributes: { device_class: "energy", unit_of_measurement: "Wh" } } })));
  assert.match(small, /Electrical energy 640 Wh/);
});

test("heat pump metered: COP is computed from heat output ÷ electrical power when no COP sensor is given", () => {
  const cfg = (entities) => ({ entity: "sensor.hp_power", source: "ground", entities });
  // Running: 20 kW heat / 5.1 kW electrical ≈ 3.9.
  const auto = html(mount(lib, "climate-air-heatpump-card", cfg({ heat_power: "sensor.hp_heat" }), meteredHass(5100)));
  assert.match(auto, /mdi:gauge[\s\S]*?COP 3\.9/);
  // No heat output sensor: nothing to compute from, so no COP.
  const none = html(mount(lib, "climate-air-heatpump-card", cfg({}), meteredHass(5100)));
  assert.doesNotMatch(none, /mdi:gauge/);
  // Idle: the pump is not running, so no instantaneous COP even with both sensors.
  const idle = html(mount(lib, "climate-air-heatpump-card", cfg({ heat_power: "sensor.hp_heat" }), meteredHass(39)));
  assert.doesNotMatch(idle, /mdi:gauge/);
});

test("heat pump source illustrations: each source and variant draws its own left-hand side, no fan for ground/water", () => {
  const draw = (extra) => html(mount(lib, "climate-air-heatpump-card", { entity: "sensor.hp_power", ...extra }, meteredHass(5100)));
  // Air (default): the outdoor fan unit, no buried loop.
  const air = draw({ source: "air" });
  assert.match(air, /class="hfan"/);
  assert.doesNotMatch(air, /class="brine"/);
  // Ground, horizontal collector: a grass line and the serpentine loop; no fan.
  const collector = draw({ source: "ground", ground_type: "collector" });
  assert.doesNotMatch(collector, /class="hfan"/);
  assert.match(collector, /class="grass"/);
  assert.match(collector, /M14 52V66H56q4 0 4 4t-4 4H12q-4 0-4 4t4 4H40V52/);
  // Ground, vertical borehole: faint strata and the U-tube.
  const borehole = draw({ source: "ground", ground_type: "borehole" });
  assert.match(borehole, /class="strata"/);
  assert.match(borehole, /M19 52V80q0 3 3 3h6q3 0 3-3V52/);
  // Water, single well: a well casing, a water table and the intake / return pipes.
  const well = draw({ source: "water", water_type: "well" });
  assert.doesNotMatch(well, /class="hfan"/);
  assert.match(well, /class="wtable"/);
  assert.match(well, /class="casing"/);
  assert.match(well, /M19 52V82M24 52V78/);
  // Water, submerged lake / pond loop: a water body and the submerged serpentine.
  const lake = draw({ source: "water", water_type: "lake" });
  assert.match(lake, /class="wbody"/);
  assert.match(lake, /M14 52V64H56q4 0 4 4t-4 4H12q-4 0-4 4t4 4H40V52/);
});

test("ventilation: found by its integration or name, its four air streams, heat recovered and levels", () => {
  const h = makeHass();
  assert.equal(lib.caKindOf(h, "fan.ventilation"), "ventilation");
  assert.equal(lib.caKindOf(h, "fan.bedroom_fan_fan"), "fan");
  assert.equal(lib.caVariant(h, "ventilation", "fan.ventilation"), "mvhr");
  assert.equal(Math.round(lib.caVentEfficiency(null, { o: 4.2, s: 18.1, e: 21.3 })), 81);
  assert.equal(lib.caVentEfficiency(null, { o: 20, s: 20.5, e: 21 }), null);
  assert.equal(lib.caVentBypass({ entity_id: "sensor.x_bypass", state: "0" }), false);
  assert.equal(lib.caVentBypass({ entity_id: "select.x_bypass", state: "Open" }), true);
  const el = mount(lib, "climate-air-ventilation-card", { entity: "fan.ventilation" }, h);
  const out = html(el);
  assert.match(out, /81<small> %<\/small>/);
  assert.match(out, /Heat recovered · 185 m³\/h/);
  assert.match(out, /Outdoor<\/span><span class="vv">4.2°/);
  assert.match(out, /Extract<\/span><span class="vv">21.3°/);
  assert.match(out, /Bypass closed/);
  assert.match(out, /Filter: 58 d/);
  assert.match(out, /data-action="level" data-value="67" aria-pressed="true"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "level", value: "100" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["fan", "set_percentage", { entity_id: "fan.ventilation", percentage: 100 }]);
  // The bypass open: no heat recovered, the airflow in big.
  const by = html(mount(lib, "climate-air-ventilation-card", { entity: "fan.ventilation" }, makeHass("en", { "sensor.ventilation_bypass_state": { state: 100 } })));
  assert.match(by, /185<small> m³\/h<\/small>/);
  assert.match(by, /class="vent flowing bypassed"/);
});

test("ventilation: levels made of switches (cumulative or exclusive) set and show the level", () => {
  const h = makeHass();
  const sw = (id, state) => (h.states[id] = { entity_id: id, state, attributes: { friendly_name: id } });
  sw("switch.bath_fan_1", "on");
  sw("switch.bath_fan_2", "off");
  const config = { illustration: "extract", levels: ["switch.bath_fan_1", "switch.bath_fan_2"] };
  const el = mount(lib, "climate-air-ventilation-card", config, h);
  const out = html(el);
  assert.match(out, /1<small> \/ 2<\/small>/);
  assert.doesNotMatch(out, /0<small> %/);
  assert.match(out, /data-action="switch-level" data-value="1" aria-pressed="true"/);
  // Cumulative: level 2 turns stage 2 on on top of stage 1.
  el._onClick({ composedPath: () => [{ dataset: { action: "switch-level", value: "2" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["switch", "turn_on", { entity_id: "switch.bath_fan_2" }]]);
  // Power off turns every switch off, the top stage first.
  sw("switch.bath_fan_2", "on");
  h.calls.length = 0;
  el._onClick({ composedPath: () => [{ dataset: { action: "power" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["switch", "turn_off", { entity_id: "switch.bath_fan_2" }],
    ["switch", "turn_off", { entity_id: "switch.bath_fan_1" }],
  ]);
  // Exclusive: one channel per speed, the other one off first.
  const ex = mount(lib, "climate-air-ventilation-card", { ...config, levels_mode: "exclusive" }, h);
  sw("switch.bath_fan_2", "off");
  h.calls.length = 0;
  ex._onClick({ composedPath: () => [{ dataset: { action: "switch-level", value: "2" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["switch", "turn_off", { entity_id: "switch.bath_fan_1" }],
    ["switch", "turn_on", { entity_id: "switch.bath_fan_2" }],
  ]);
  // All off: off, and power turns level 1 on.
  sw("switch.bath_fan_1", "off");
  const off = mount(lib, "climate-air-ventilation-card", config, h);
  assert.doesNotMatch(html(off), /data-action="switch-level"/);
  h.calls.length = 0;
  off._onClick({ composedPath: () => [{ dataset: { action: "power" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["switch", "turn_on", { entity_id: "switch.bath_fan_1" }]]);
  // The mini card says the level.
  sw("switch.bath_fan_1", "on");
  assert.match(html(mount(lib, "climate-air-ventilation-mini-card", config, h)), /Level 1/);
});

test("air conditioner: temperature_entity shows a room sensor first, the unit's own under it, and falls back to the unit (#121)", () => {
  const withSensor = (state) => {
    const h = makeHass();
    h.states["sensor.living_room_probe"] = { entity_id: "sensor.living_room_probe", state, attributes: { unit_of_measurement: "°C", device_class: "temperature" } };
    return h;
  };
  const cfg = { entity: "climate.air_conditioner", temperature_entity: "sensor.living_room_probe" };
  const out = html(mount(lib, "climate-air-aircon-card", cfg, withSensor("23.8")));
  assert.match(out, /<span class="val">23\.8<small> °C/);
  assert.match(out, /<div class="tsec"[^>]*><ha-icon icon="mdi:thermostat"><\/ha-icon><span>Unit 25\.5 °C<\/span><\/div>/);
  // Without the unit's line, and back to the unit when the sensor is unavailable.
  assert.doesNotMatch(html(mount(lib, "climate-air-aircon-card", { ...cfg, show_device_temperature: false }, withSensor("23.8"))), /class="tsec"/);
  const down = html(mount(lib, "climate-air-aircon-card", cfg, withSensor("unavailable")));
  assert.match(down, /<span class="val">25\.5<small> °C/);
  assert.doesNotMatch(down, /class="tsec"/);
  // The mini card's line takes the sensor too.
  assert.match(html(mount(lib, "climate-air-aircon-mini-card", cfg, withSensor("23.8"))), /<b>23\.8 °C<\/b>/);
});

test("overview: a device's temperature_entity replaces the unit's own temperature on its tile (#121)", () => {
  const h = makeHass();
  h.states["climate.air_conditioner"] = { ...h.states["climate.air_conditioner"], state: "off" };
  h.states["sensor.living_room_probe"] = { entity_id: "sensor.living_room_probe", state: "23.8", attributes: { unit_of_measurement: "°C" } };
  const plain = overview({ zoom: false }, h).body;
  assert.match(plain, /Off · 25\.5 °C/);
  const { body } = overview({ zoom: false, devices: [{ entity: "climate.air_conditioner", temperature_entity: "sensor.living_room_probe" }] }, h);
  assert.match(body, /Off · 23\.8 °C/);
});

test("overview: a device's humidity_entity gives a humidifier without a sensor its room's humidity, tile and unfolded card (#143)", () => {
  const h = makeHass();
  h.states["switch.shellywz"] = { entity_id: "switch.shellywz", state: "on", attributes: { friendly_name: "Venta living room" } };
  h.entities["switch.shellywz"] = { entity_id: "switch.shellywz", platform: "shelly" };
  h.states["sensor.living_humidity"] = { entity_id: "sensor.living_humidity", state: "44", attributes: { unit_of_measurement: "%", device_class: "humidity" } };
  const dev = { entity: "switch.shellywz", type: "humidifier", illustration: "evaporative" };
  const plain = overview({ zoom: false, devices: [dev] }, h).body;
  assert.doesNotMatch(plain, /data-id="switch\.shellywz"[\s\S]*?44 %/);
  const { el, body } = overview({ zoom: false, devices: [{ ...dev, humidity_entity: "sensor.living_humidity" }] }, h);
  assert.match(body, /data-id="switch\.shellywz"[\s\S]*?· 44 %/);
  // Unfolded, its card reads the same sensor (`entities.humidity`)
  el._open = "switch.shellywz";
  el._zoomed = true;
  el._render?.();
  assert.equal(el._detail?._config?.entities?.humidity, "sensor.living_humidity");
});

test("midea: a purifier driven by its power switch, select fan speeds, tank level and the Midea illustrations", () => {
  const h = makeHass("en", {}, { midea: true });
  // The purifier has no fan entity: its power switch is adopted, not its child lock; the other switches stay out.
  assert.equal(lib.caKindOf(h, "switch.office_purifier_power"), "purifier");
  assert.equal(lib.caKindOf(h, "switch.office_purifier_child_lock"), null);
  assert.ok(lib.caFindEntities(h, "purifier").includes("switch.office_purifier_power"));
  // Its mode select, not its detection mode; its filter and speed.
  assert.equal(lib.caRoleOf(h, "switch.office_purifier_power", "mode"), "select.office_purifier_mode");
  assert.equal(lib.caRoleOf(h, "switch.office_purifier_power", "fan_speed"), "select.office_purifier_fan_speed");
  assert.equal(lib.caVariant(h, "purifier", "switch.office_purifier_power"), "box");
  const card = mount(lib, "climate-air-purifier-card", { entity: "switch.office_purifier_power" }, h);
  const out = html(card);
  assert.match(out, /data-action="fspeed" data-value="Medium" aria-pressed="true"/);
  assert.doesNotMatch(out, /data-value="Off"/);
  assert.match(out, /data-action="mode" data-value="sleep"/);
  card._action("fspeed", "High");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["select", "select_option", { entity_id: "select.office_purifier_fan_speed", option: "High" }]);
  card._action("power");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls.at(-1))), ["switch", "turn_off", { entity_id: "switch.office_purifier_power" }]);
  // A select speed as a percentage: its rank, half for Auto, none when off.
  const sel = (state) => ({ entity_id: "select.x", state, attributes: { options: ["Lowest", "Low", "Medium", "High", "Auto", "Off"] } });
  assert.equal(lib.caSelectSpeed(sel("Low")), 50);
  assert.equal(lib.caSelectSpeed(sel("High")), 100);
  assert.equal(lib.caSelectSpeed(sel("Auto")), 50);
  assert.equal(lib.caSelectSpeed(sel("Off")), null);
  // The dehumidifier: its tank level (translation key tank_level or id …_tank), fan speed segments, its own drawing.
  assert.equal(lib.caRoleOf(h, "humidifier.bedroom_dehumidifier", "water_level"), "sensor.bedroom_dehumidifier_tank_level");
  const dehum = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_dehumidifier" }, h));
  assert.match(dehum, /v-dehumidifier_midea/);
  assert.match(dehum, /data-action="fspeed"/);
  // The tower fan and the Breezeless wall unit, from their names.
  assert.equal(lib.caVariant(h, "fan", "fan.office_tower_fan"), "tower_fan");
  assert.equal(lib.caVariant(h, "aircon", "climate.bedroom_breezeless"), "breezeless");
  // The Midea logo, from the manufacturer.
  assert.equal(lib.caBrand(h, "switch.office_purifier_power", {}), "midea_ac_lan");
  // Another brand's power switch is no purifier.
  h.devices.dev_md_p.manufacturer = "Acme";
  h.entities["switch.office_purifier_power"].platform = "acme";
  assert.equal(lib.caMideaPurifierSwitch(h, "switch.office_purifier_power", h.devices.dev_md_p), false);
});

test("midea: every kind of appliance is recognised and every model gets its illustration", () => {
  const h = makeHass("en", {}, { midea: true });
  const check = (dev, kind, id, cases) => {
    for (const [name, model, variant] of cases) {
      Object.assign(h.devices[dev], { name, model });
      assert.equal(lib.caVariant(h, kind, id), variant, `${name} ${model}`);
    }
  };
  // A climate entity whose id names no model, on the same device.
  h.entities["climate.bedroom_ac"] = { ...h.entities["climate.bedroom_breezeless"], entity_id: "climate.bedroom_ac" };
  h.states["climate.bedroom_ac"] = { ...h.states["climate.bedroom_breezeless"], entity_id: "climate.bedroom_ac", attributes: { ...h.states["climate.bedroom_breezeless"].attributes, friendly_name: "AC" } };
  check("dev_md_ac", "aircon", "climate.bedroom_ac", [
    ["Bedroom", "Air Conditioner", "split"],
    ["PortaSplit", "Air Conditioner", "portasplit"],
    ["Breezeless+", "Air Conditioner", "breezeless"],
    ["Living room console", "Air Conditioner", "console"],
    ["Midea U", "MAW08V1QWT", "window"],
    ["Window AC", "MAW05M1BWT", "window_box"],
    ["EasyCool", "Air Conditioner", "window_box"],
    ["Midea Duo", "Air Conditioner", "portable_duo"],
    ["Portable AC", "MAP08R1CWT", "portable"],
  ]);
  check("dev_md_d", "humidifier", "humidifier.bedroom_dehumidifier", [
    ["Dehumidifier", "Dehumidifier", "dehumidifier_midea"],
    ["Cube", "Dehumidifier", "dehumidifier_cube"],
    ["Basement", "MAD50PS1QWT", "dehumidifier_cube"],
    ["Bedroom", "MDDF-20DEN7-WF", "dehumidifier_midea"],
  ]);
  // A dehumidifier of another brand keeps the plain bucket drawing.
  h.devices.dev_md_d.manufacturer = "Acme";
  check("dev_md_d", "humidifier", "humidifier.bedroom_dehumidifier", [["Dehumidifier", "Dehumidifier", "dehumidifier"]]);
  check("dev_md_f", "fan", "fan.office_tower_fan", [
    ["Tower fan", "Fan", "tower_fan"],
    ["Ceiling", "Integrated Ceiling Fan", "ceiling"],
  ]);
  // The Midea Cube is a dehumidifier for the card's status and alerts.
  assert.ok(lib.caIsDehumidifier("dehumidifier_cube"));
  assert.ok(lib.caIsDehumidifier("dehumidifier_midea"));
  // Fresh air appliances are ventilation units, M-Thermal controllers heat pumps.
  assert.match("Fresh Air Appliance", lib.CA_VENT_NAME);
  assert.match("Midea M-Thermal", lib.CA_HP_NAME);
  // Every new drawing is offered in the editor, labelled in English.
  for (const [kind, v] of [["aircon", "breezeless"], ["aircon", "console"], ["aircon", "window_box"], ["aircon", "portable_duo"], ["humidifier", "dehumidifier_cube"], ["humidifier", "dehumidifier_midea"], ["fan", "tower_fan"]]) {
    assert.ok(lib.CA_ART[kind].variants.includes(v), v);
    assert.notEqual(lib.caT("en", `ill_${v}`), `ill_${v}`, v);
  }
  // The tower fan's drum scrolls, its column swings about its own middle.
  const art = lib.caPicture("fan", "tower_fan", { running: true, pct: 50, osc: true }, "u");
  assert.match(art, /class="drum"/);
  assert.match(art, /clip-path="url\(#ca-ts-u\)"/);
});

test("midea: no false matches outside Midea, speeds only while running, a child lock exposed as a lock", () => {
  // « M-Thermal » is a heat pump; a « Room thermal » climate is not.
  for (const n of ["Midea M-Thermal", "M Thermal Arctic", "mthermal"]) assert.match(n, lib.CA_HP_NAME, n);
  for (const n of ["Room thermal comfort", "Custom thermal unit"]) assert.doesNotMatch(n, lib.CA_HP_NAME, n);
  // The fresh air temperature of another brand's unit is still found; a Midea fresh air appliance's sensors are not taken for it.
  const h = makeHass("en", {}, { midea: true });
  const add = (id, attributes = {}) => {
    h.states[id] = { entity_id: id, state: "12", attributes };
    h.entities[id] = { entity_id: id, device_id: "dev_vent_x", platform: "mock" };
    return h.entities[id];
  };
  const fresh = [add("sensor.vmc_fresh_air", { device_class: "temperature" })];
  assert.equal(lib.caFindRole(h, fresh, "air_outdoor_temp"), "sensor.vmc_fresh_air");
  const midea = [add("sensor.fresh_air_appliance_current_temperature", { device_class: "temperature" })];
  assert.equal(lib.caFindRole(h, midea, "air_outdoor_temp"), undefined);
  // A Xiaomi-style « fan level » select is no speed select.
  assert.equal(lib.caFindRole(h, [add("select.deerma_humidifier_fan_level")], "fan_speed"), undefined);
  // Off, the speed segments go with the device.
  const off = makeHass("en", { "switch.office_purifier_power": { state: "off" }, "humidifier.bedroom_dehumidifier": { state: "off" } }, { midea: true });
  assert.doesNotMatch(html(mount(lib, "climate-air-purifier-card", { entity: "switch.office_purifier_power" }, off)), /data-action="fspeed"/);
  assert.doesNotMatch(html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_dehumidifier" }, off)), /data-action="fspeed"/);
  // Midea AC LAN's child lock is a lock: found, shown on when locked, and locked / unlocked from its toggle.
  const lk = makeHass("en", {}, { midea: true });
  delete lk.states["switch.office_purifier_child_lock"];
  delete lk.entities["switch.office_purifier_child_lock"];
  lk.states["lock.office_purifier_child_lock"] = { entity_id: "lock.office_purifier_child_lock", state: "locked", attributes: { friendly_name: "Child lock" } };
  lk.entities["lock.office_purifier_child_lock"] = { entity_id: "lock.office_purifier_child_lock", device_id: "dev_md_p", platform: "midea_ac_lan" };
  assert.equal(lib.caRoleOf(lk, "switch.office_purifier_power", "child_lock"), "lock.office_purifier_child_lock");
  const card = mount(lib, "climate-air-purifier-card", { entity: "switch.office_purifier_power" }, lk);
  assert.match(html(card), /class="toggle on" data-toggle="lock\.office_purifier_child_lock"/);
  card._onClick({ composedPath: () => [{ dataset: { toggle: "lock.office_purifier_child_lock" } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(lk.calls.at(-1))), ["lock", "unlock", { entity_id: "lock.office_purifier_child_lock" }]);
});

// The mini cards: the mode and the speed change from the folded card too.
const lastCall = (h) => JSON.parse(JSON.stringify(h.calls.at(-1)));

test("purifier mini card: a single fan preset leaves the mode to its select (Matter), the speed is a slider", () => {
  const fan = "fan.living_room_purifier_air_purifier";
  const h = makeHass("en", { [fan]: { preset_modes: ["auto"], preset_mode: "auto", percentage: 7, percentage_step: 1 } });
  h.states["select.living_room_purifier_mode"] = { entity_id: "select.living_room_purifier_mode", state: "automatic", attributes: { friendly_name: "Mode", options: ["automatic", "manual"] } };
  h.entities["select.living_room_purifier_mode"] = { entity_id: "select.living_room_purifier_mode", device_id: "dev_p1", platform: "mock" };
  const el = mount(lib, "climate-air-purifier-mini-card", { entity: fan, entities: { mode: "select.living_room_purifier_mode" } }, h);
  const out = html(el);
  assert.match(out, /data-action="select-cycle" data-value="select\.living_room_purifier_mode"/);
  assert.match(out, /class="mbar mslider"><ha-icon icon="mdi:fan"><\/ha-icon><input type="range"[^>]*data-range="percentage" data-fan="fan\.living_room_purifier_air_purifier"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "select-cycle", value: "select.living_room_purifier_mode" } }] });
  assert.deepEqual(lastCall(h), ["select", "select_option", { entity_id: "select.living_room_purifier_mode", option: "manual" }]);
  el._pointer = true;
  el._onChange({ target: { dataset: { range: "percentage", fan }, value: "40", type: "range", blur() {} } });
  assert.deepEqual(lastCall(h), ["fan", "set_percentage", { entity_id: fan, percentage: 40 }]);
});

test("purifier and fan mini cards: the presets cycle", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-purifier-mini-card", { entity: "fan.living_room_purifier_air_purifier" }, h);
  assert.match(html(el), /data-action="preset-cycle" data-value="fan\.living_room_purifier_air_purifier"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "preset-cycle", value: "fan.living_room_purifier_air_purifier" } }] });
  assert.deepEqual(lastCall(h), ["fan", "set_preset_mode", { entity_id: "fan.living_room_purifier_air_purifier", preset_mode: "Sleep" }]);
  const fan = html(mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan" }, makeHass()));
  assert.match(fan, /data-action="preset-cycle" data-value="fan\.bedroom_fan_fan"/);
  assert.match(fan, /class="mbar mslider"/);
  // Read-only: the bar, no buttons.
  const ro = html(mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan", show_controls: false }, makeHass()));
  assert.doesNotMatch(ro, /class="mbar mslider"|preset-cycle/);
});

test("air conditioner mini card: the mode and the fan mode cycle, off left to the power button", () => {
  const h = makeHass();
  const el = mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, h);
  const out = html(el);
  assert.match(out, /data-action="hvac-cycle"/);
  assert.match(out, /data-action="fanmode-cycle"/);
  el._onClick({ composedPath: () => [{ dataset: { action: "hvac-cycle" } }] });
  assert.deepEqual(lastCall(h), ["climate", "set_hvac_mode", { entity_id: "climate.air_conditioner", hvac_mode: "dry" }]);
  el._onClick({ composedPath: () => [{ dataset: { action: "fanmode-cycle" } }] });
  assert.deepEqual(lastCall(h), ["climate", "set_fan_mode", { entity_id: "climate.air_conditioner", fan_mode: "silent" }]);
  // Off: only the power button — the mode button would draw a second power icon (#147); the fan mode waits too.
  const off = html(mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { state: "off" } })));
  assert.doesNotMatch(off, /hvac-cycle|fanmode-cycle/);
  assert.equal((off.match(/icon="mdi:power"/g) || []).length, 1);
  // Idle (target reached, mode still on): the mode button stays.
  const idle = html(mount(lib, "climate-air-aircon-mini-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { state: "cool", hvac_action: "idle" } })));
  assert.match(idle, /data-action="hvac-cycle"/);
  // The full card keeps its mode row while off.
  const full = html(mount(lib, "climate-air-aircon-card", { entity: "climate.air_conditioner" }, makeHass("en", { "climate.air_conditioner": { state: "off" } })));
  assert.match(full, /cool/);
});

test("mini cards: the mode changes from the folded card while the device is off too", () => {
  // Purifier with presets (Xiaomi): the preset cycles, the button unlit.
  const pf = "fan.living_room_purifier_air_purifier";
  const hp = makeHass("en", { [pf]: { state: "off" } });
  const p = mount(lib, "climate-air-purifier-mini-card", { entity: pf }, hp);
  assert.match(html(p), /<button class="round" data-action="preset-cycle" data-value="fan\.living_room_purifier_air_purifier"/);
  p._onClick({ composedPath: () => [{ dataset: { action: "preset-cycle", value: pf } }] });
  assert.deepEqual(lastCall(hp), ["fan", "set_preset_mode", { entity_id: pf, preset_mode: "Sleep" }]);
  // Purifier with a single preset and a mode select (Matter, HomeKit): the select cycles.
  const hm = makeHass("en", { [pf]: { state: "off", preset_modes: ["auto"], preset_mode: "auto", percentage: 0, percentage_step: 1 } });
  hm.states["select.living_room_purifier_mode"] = { entity_id: "select.living_room_purifier_mode", state: "automatic", attributes: { friendly_name: "Mode", options: ["automatic", "manual"] } };
  hm.entities["select.living_room_purifier_mode"] = { entity_id: "select.living_room_purifier_mode", device_id: "dev_p1", platform: "mock" };
  const pm = html(mount(lib, "climate-air-purifier-mini-card", { entity: pf }, hm));
  assert.match(pm, /data-action="select-cycle" data-value="select\.living_room_purifier_mode"/);
  assert.doesNotMatch(pm, /class="mbar mslider"/);
  // Fan: the preset, not the oscillation.
  const fan = html(mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan" }, makeHass("en", { "fan.bedroom_fan_fan": { state: "off" } })));
  assert.match(fan, /data-action="preset-cycle"/);
  assert.doesNotMatch(fan, /data-action="oscillate"|class="mbar mslider"/);
  // Read-only: nothing.
  const ro = html(mount(lib, "climate-air-fan-mini-card", { entity: "fan.bedroom_fan_fan", show_controls: false }, makeHass("en", { "fan.bedroom_fan_fan": { state: "off" } })));
  assert.doesNotMatch(ro, /preset-cycle/);
});

test("#220: timed dual speed uses a server script and never directly switches relays", () => {
  const h = makeHass();
  const config = { two_speed: true, levels: ["switch.s1", "switch.s2"], levels_mode: "exclusive", speed_script: "script.vmc", boost_timer: "timer.vmc" };
  for (const id of [...config.levels, config.speed_script, config.boost_timer]) h.states[id] = { entity_id: id, state: id === "switch.s1" ? "on" : "off", attributes: {} };
  const el = mount(lib, "climate-air-ventilation-card", config, h);
  assert.match(html(el), /data-action="vmc" data-value="60"/);
  assert.doesNotMatch(html(el), /data-action="power"/);
  el._action("vmc", "15");
  el._action("vmc", "5");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["script","turn_on",{entity_id:"script.vmc",variables:{speed:2,minutes:15}}]]);
  delete h.states["timer.vmc"];
  const mini = mount(lib, "climate-air-ventilation-mini-card", config, h);
  assert.doesNotMatch(html(mini), /data-action="vmc"/);
});

test("humidifier timers by state: the on timer while off (#153)", () => {
  const h = makeHass("en");
  h.states["humidifier.bedroom_humidifier"].state = "off";
  const dev = h.entities["humidifier.bedroom_humidifier"].device_id;
  for (const [id, state] of [["select.spa_on_timer", "2h"], ["select.spa_off_timer", "Off"]]) {
    h.states[id] = { entity_id: id, state, attributes: { options: ["Off", "1h", "2h"] } };
    h.entities[id] = { entity_id: id, device_id: dev, platform: "tuya_local" };
  }
  const out = html(mount(lib, "climate-air-humidifier-card", { entity: "humidifier.bedroom_humidifier" }, h));
  assert.match(out, /data-select="select.spa_on_timer"/);
  assert.doesNotMatch(out, /data-select="select.spa_off_timer"/);
  assert.match(out, /class="seg tbtn on"/, "set: lit, its duration on the button");
  assert.ok(lib.caTimerUnset("Off") && lib.caTimerUnset("0") && lib.caTimerUnset("0 h") && !lib.caTimerUnset("2h"));
});

test("read_only: no control, no power button, nothing sent (#184)", () => {
  const spied = () => {
    const h = makeHass();
    h.sent = [];
    h.callService = async (...call) => h.sent.push(call);
    return h;
  };
  const acts = /data-action="(?:power|preset|speed|mode|temp)|data-toggle|data-press|type="range"/;
  for (const [kind, entity] of [["purifier", "fan.living_room_purifier_air_purifier"], ["fan", "fan.bedroom_fan_fan"], ["aircon", "climate.air_conditioner"], ["heatpump", "climate.heat_pump"], ["humidifier", "humidifier.bedroom_humidifier"], ["ventilation", "fan.ventilation"]])
    for (const size of ["", "-mini"]) {
      const tag = `climate-air-${kind}${size}-card`;
      assert.match(html(mount(lib, tag, { entity }, spied())), acts, tag);
      const h = spied();
      const el = mount(lib, tag, { entity, read_only: true, show_controls: true }, h);
      assert.doesNotMatch(html(el), acts, tag);
      el._call("fan", "turn_off", { entity_id: entity });
      assert.deepEqual(h.sent, [], tag);
    }

  const fan = "fan.bedroom_fan_fan";
  const other = "fan.ceiling_fan";
  const has = (config) => {
    const h = spied();
    const el = mount(lib, "climate-air-overview-card", { zoom: false, ...config }, h);
    el._toggleDevice(fan);
    el._order(fan, "bar", [["fan", "set_percentage", { entity_id: fan, percentage: 10 }]]);
    return [fan, other].map((id) => part(el, ".body").innerHTML.includes(`data-toggle="${id}"`)).concat(h.sent.length);
  };
  assert.deepEqual(has({}), [true, true, 2]);
  assert.deepEqual(has({ show_controls: false }).slice(0, 2), [true, true], "unchanged");
  assert.deepEqual(has({ read_only: true }), [false, false, 0]);
  assert.deepEqual(has({ devices: [{ entity: fan, read_only: true }] }), [false, true, 0]);
  assert.deepEqual(has({ read_only: true, devices: [{ entity: other, read_only: false }] }), [false, true, 0]);
  assert.deepEqual(has({ entities: [{ entity: fan, read_only: true }, other] }), [false, true, 0]);
});

test("overview editor: read_only by device, and what the form does not show is kept", () => {
  const ed = new (lib.customElements.get("climate-air-overview-card-editor"))();
  ed._hass = makeHass();
  const saved = (config, edit = {}) => {
    ed._config = { type: "custom:climate-air-overview-card", ...config };
    const form = structuredClone(ed._data());
    for (const [id, d] of Object.entries(edit.devs || {})) Object.assign(form.devs[id], d);
    ed._valueChanged({ stopPropagation() {}, detail: { value: { ...form, ...edit, devs: form.devs } } });
    return JSON.parse(JSON.stringify(ed._config));
  };
  const ac = "climate.air_conditioner";
  const devices = [{ entity: ac, name: "Office", temperature_entity: "sensor.room", read_only: true }];
  assert.deepEqual(saved({ devices }).devices, [{ temperature_entity: "sensor.room", entity: ac, read_only: true, name: "Office" }]);
  assert.equal(saved({ devices }, { devs: { [ac]: { read_only: false } } }).devices[0].read_only, undefined);
  assert.deepEqual(saved({}, { read_only: true }), { type: "custom:climate-air-overview-card", read_only: true });
  assert.deepEqual(saved({ read_only: true }, { devs: { [ac]: { read_only: false } } }).devices, [{ entity: ac, read_only: false }]);
  assert.deepEqual(saved({}), { type: "custom:climate-air-overview-card" });
});

// Heating circuits and sections (#185).
const withSections = (lang = "en") => {
  const h = makeHass(lang);
  const add = (id, state, attributes = {}) => {
    h.states[id] = { entity_id: id, state: String(state), attributes: { friendly_name: id.split(".")[1], ...attributes } };
  };
  const temp = { device_class: "temperature", unit_of_measurement: "°C" };
  add("climate.hc2", "heat", { hvac_modes: ["auto", "heat", "cool"], temperature: 21, min_temp: 10, max_temp: 30, target_temp_step: 0.5 });
  add("sensor.flow", 31.4, temp);
  add("sensor.return", 26.9, temp);
  add("switch.pump", "on");
  add("switch.disinfection", "off");
  add("number.level", 40, { min: 0, max: 100, step: 5 });
  add("input_select.program", "Eco", { options: ["Eco", "Auto"] });
  add("input_button.boost", "unknown");
  add("sensor.pressure", 1.8, { unit_of_measurement: "bar" });
  return h;
};
const sectionConfig = {
  entity: "climate.heat_pump",
  circuits: [{ name: "Floor", climate: "climate.hc2", flow: "sensor.flow", return: "sensor.return", pump: "switch.pump", mixer: "sensor.gone", open: true }, { climate: "climate.gone" }],
  sections: [
    { type: "hot_water", open: true, entities: [{ entity: "switch.disinfection", name: "<b>Hot</b>", confirm: true }, "number.level", "input_select.program", "input_button.boost"] },
    { type: "system", entities: ["sensor.pressure", "switch.pump"] },
    { type: "cooling", entities: ["switch.gone"] },
    "nonsense",
  ],
};

test("heat pump: circuits and sections, folded to their main figures (#185)", () => {
  const el = mount(lib, "climate-air-heatpump-card", sectionConfig, withSections());
  const out = html(el).split('class="hpsecs"')[1];
  assert.equal(out.match(/class="hpsec"/g).length, 3, "a circuit or a section without any entity is not shown");
  assert.match(out, /Floor<\/span><span class="hpsum">21 °C · 31 → 27 °C</);
  assert.match(out, /ΔT 4\.5 K/);
  assert.match(out, /data-value="climate\.hc2\|cool"/);
  assert.match(out, /System<\/span><span class="hpsum">1\.8 bar<\/span><span class="hpon on">/);
  assert.match(out, /aria-expanded="false"/);
  assert.doesNotMatch(out, /data-toggle="switch\.pump"/, "folded: no control");
  assert.doesNotMatch(out, /<b>Hot/);
  assert.match(out, /&lt;b&gt;Hot/);
  assert.doesNotMatch(html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump" }, withSections())), /class="hpsecs"/);
  const gone = withSections();
  gone.states["climate.heat_pump"].state = "unavailable";
  assert.match(html(mount(lib, "climate-air-heatpump-card", sectionConfig, gone)), /class="hpsecs"/, "shown while the heat pump is offline");
});

test("heat pump: what is set from a circuit or a section goes to its own entity (#185)", () => {
  const h = withSections();
  const el = mount(lib, "climate-air-heatpump-card", sectionConfig, h);
  const act = (action, value) => el._action(action, value);
  act("hpmodeof", "climate.hc2|cool");
  act("hpmodeof", "input_select.program|Auto");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ["climate", "set_hvac_mode", { entity_id: "climate.hc2", hvac_mode: "cool" }],
    ["input_select", "select_option", { entity_id: "input_select.program", option: "Auto" }],
  ]);
  act("hpconfirm", "switch.disinfection");
  assert.equal(h.calls.length, 2, "the first tap only asks");
  assert.match(html(el), /Tap again to confirm/);
  act("hpconfirm", "switch.disinfection");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[2])), ["switch", "toggle", { entity_id: "switch.disinfection" }]);
  act("hpfold", "s1");
  assert.match(html(el), /data-toggle="switch\.pump"/);
  act("hpfold", "c0");
  assert.doesNotMatch(html(el), /ΔT 4\.5 K/);
});

test("heat pump: the target of a circuit is sent to its climate entity (#185)", async () => {
  const h = withSections();
  const el = mount(lib, "climate-air-heatpump-card", sectionConfig, h);
  el._action("setstep", "climate.hc2|1");
  assert.match(html(el), /21\.5/);
  await el._sendSetpoint("climate.hc2");
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [["climate", "set_temperature", { entity_id: "climate.hc2", temperature: 21.5 }]]);
  el.disconnectedCallback();
});

test("heat pump: circuits and sections are readings on a read-only card (#184, #185)", () => {
  for (const option of [{ read_only: true }, { show_controls: false }]) {
    const out = html(mount(lib, "climate-air-heatpump-card", { ...sectionConfig, ...option }, withSections())).split('class="hpsecs"')[1];
    assert.match(out, /Target 21 °C/);
    assert.doesNotMatch(out, /data-toggle|data-press|data-select|hpmodeof|hpconfirm|setstep/);
  }
});

test("heat pump: the words of the status pill from the pump's own activity (#191)", () => {
  const pill = (state) => {
    const h = withSections();
    h.states["sensor.activity"] = { entity_id: "sensor.activity", state, attributes: {} };
    return html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump", entities: { status: "sensor.activity" } }, h)).match(/class="trow"><div class="name">.*?<\/div>(.*?)<\/div>/)[1];
  };
  assert.match(pill("<i>pool</i>"), /&lt;i&gt;pool/i);
  assert.doesNotMatch(pill("<i>pool</i>"), /<i>pool/i);
  const own = pill("unavailable");
  for (const nothing of ["none", "off", "idle", "unknown", ""]) assert.equal(pill(nothing), own, nothing);
});

test("heat pump: the tank of the device joins the hot water section of the options (#191)", () => {
  const count = (out) => out.match(/Hot water</g)?.length ?? 0;
  const alone = html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump" }, withSections()));
  assert.match(alone, /data-action="setstep" data-value="water_heater\.heat_pump_hot_water\|1"/);
  const h = withSections();
  const el = mount(lib, "climate-air-heatpump-card", sectionConfig, h);
  const [before, after] = html(el).split('class="hpsecs"');
  assert.doesNotMatch(before, /water_heater\.heat_pump_hot_water\|/);
  assert.match(after, /data-value="water_heater\.heat_pump_hot_water\|1"[\s\S]*data-value="switch\.disinfection"/);
  assert.equal(count(after), 1);
  // Written in the options too: once
  const twice = html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump", sections: [{ type: "hot_water", open: true, entities: ["water_heater.heat_pump_hot_water", "number.level"] }] }, withSections()));
  assert.equal(twice.match(/data-value="water_heater\.heat_pump_hot_water\|1"/g).length, 1);
  // A section with nothing to show, or another kind: the tank keeps its own
  for (const sections of [[{ type: "hot_water", entities: ["switch.gone"] }], [{ type: "system", entities: ["sensor.pressure"] }]])
    assert.match(html(mount(lib, "climate-air-heatpump-card", { entity: "climate.heat_pump", sections }, withSections())).split('class="hpsecs"')[0], /water_heater\.heat_pump_hot_water\|1/);
  const read = html(mount(lib, "climate-air-heatpump-card", { ...sectionConfig, read_only: true }, withSections()));
  assert.doesNotMatch(read, /setstep/);
});
