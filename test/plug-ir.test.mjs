// A fan on a smart plug (#135): its state from the plug's power, its speed from power bands, and its IR keys.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass } from "./hass.mjs";
import { load, mount } from "./load.mjs";

const lib = load();
const html = (el) => el.shadowRoot.innerHTML;
const plain = (v) => JSON.parse(JSON.stringify(v));
const PLUG = "switch.living_room_fan_plug";
const POWER = "sensor.living_room_fan_plug_power";
const hass = (watts = 26.4, plug = "on", lang = "en") => makeHass(lang, { [PLUG]: { state: plug }, [POWER]: { state: watts } }, { plug: true });
const code = (value) => ({ action: "text.set_value", target: { entity_id: "text.ir_blaster_ir_code_to_send" }, data: { value } });
const IR = {
  speeds: [code("S1"), code("S2"), code("S3")],
  modes: { normal: "button.fan_mode_normal", natural: "script.fan_natural", sleep: code("SLEEP") },
  oscillate: "button.fan_swing",
  timer: "button.fan_timer",
  buttons: [
    { name: "Light", icon: "mdi:lightbulb-outline", action: "button.fan_light" },
    { name: "Ion", action: "remote.send_command", target: { entity_id: "remote.broadlink" }, data: { device: "fan", command: "ion" } },
  ],
};
const part = (el, sel) => el.shadowRoot.querySelector("ha-card").querySelector(sel);
const click = (el, action, value) => el._onClick({ composedPath: () => [{ dataset: { action, ...(value != null ? { value } : {}) } }] });

test("plug fan: off, standby or running from the plug's power and the threshold", () => {
  assert.deepEqual(plain(lib.caPlugState(false, 30, 3, null)), { state: "off", running: false, level: 0 });
  assert.deepEqual(plain(lib.caPlugState(true, 0.8, 3, null)), { state: "standby", running: false, level: 0 });
  assert.deepEqual(plain(lib.caPlugState(true, 3, 3, null)), { state: "on", running: true, level: 0 });
  // No valid reading: unknown with a power sensor, plug on without one — never running (#141).
  assert.deepEqual(plain(lib.caPlugState(true, null, 3, null)), { state: "unknown", running: false, level: 0 });
  assert.deepEqual(plain(lib.caPlugState(true, null, 3, null, false)), { state: "plug_on", running: false, level: 0 });
  // The threshold: as set, else half the lowest speed's draw, else 3 W.
  assert.equal(lib.caPlugThreshold(5, [18, 26, 34]), 5);
  assert.equal(lib.caPlugThreshold("0", null), 0);
  assert.equal(lib.caPlugThreshold(undefined, [18, 26, 34]), 9);
  assert.equal(lib.caPlugThreshold(undefined, null), 3);
});

test("plug fan: the speed is the band the power falls in, the bands meeting halfway between speeds", () => {
  const speeds = lib.caPowerSpeeds([34, "18", 26, "x"]);
  assert.deepEqual(plain(speeds), [18, 26, 34]);
  assert.equal(lib.caPowerSpeeds([]), null);
  assert.deepEqual([10, 21.9, 22, 29.9, 30, 50].map((w) => lib.caPowerLevel(w, speeds)), [1, 1, 2, 2, 3, 3]);
  assert.equal(lib.caPlugState(true, 26.4, 9, speeds).level, 2);
});

test("IR actions: an entity is pressed or turned on, an object is a service call", () => {
  assert.deepEqual(plain(lib.caIrCall("button.fan_speed_1")), ["button", "press", { entity_id: "button.fan_speed_1" }]);
  assert.deepEqual(plain(lib.caIrCall("input_button.fan_swing")), ["input_button", "press", { entity_id: "input_button.fan_swing" }]);
  assert.deepEqual(plain(lib.caIrCall("script.fan_up")), ["script", "turn_on", { entity_id: "script.fan_up" }]);
  assert.deepEqual(plain(lib.caIrCall("automation.fan_ir")), ["automation", "trigger", { entity_id: "automation.fan_ir" }]);
  // Broadlink, and Zigbee2MQTT's IR code to send.
  assert.deepEqual(plain(lib.caIrCall({ action: "remote.send_command", target: { entity_id: "remote.broadlink" }, data: { device: "fan", command: "speed_1" } })), [
    "remote",
    "send_command",
    { entity_id: "remote.broadlink", device: "fan", command: "speed_1" },
  ]);
  assert.deepEqual(plain(lib.caIrCall(code("ABC"))), ["text", "set_value", { entity_id: "text.ir_blaster_ir_code_to_send", value: "ABC" }]);
  assert.deepEqual(plain(lib.caIrCall({ service: "script.turn_on", data: { entity_id: "script.x" } })), ["script", "turn_on", { entity_id: "script.x" }]);
  // An action alone that names an entity is that entity.
  assert.deepEqual(plain(lib.caIrCall({ action: "script.fan_up" })), ["script", "turn_on", { entity_id: "script.fan_up" }]);
  assert.equal(lib.caIrCall(""), null);
  assert.equal(lib.caIrCall("not an entity"), null);
  assert.equal(lib.caIrCall(42), null);
  // A free button: an entity, a service beside its target and data, or an action object.
  assert.deepEqual(plain(lib.caIrButtonCall({ name: "Light", action: "button.fan_light" })), ["button", "press", { entity_id: "button.fan_light" }]);
  assert.deepEqual(plain(lib.caIrButtonCall(IR.buttons[1])), ["remote", "send_command", { entity_id: "remote.broadlink", device: "fan", command: "ion" }]);
  assert.deepEqual(plain(lib.caIrButtonCall({ name: "X", action: code("X") })), ["text", "set_value", { entity_id: "text.ir_blaster_ir_code_to_send", value: "X" }]);
});

test("plug fan card: power found on the plug's device, speed estimated, the plug in the header", () => {
  const h = hass();
  const el = mount(lib, "climate-air-fan-card", { entity: PLUG, power_speeds: [18, 26, 34] }, h);
  const out = html(el);
  assert.match(out, /class="bdev k-fan st-on running"/);
  assert.match(out, /<span class="val">2<small> \/ 3<\/small><\/span><span class="lbl">Estimated speed<\/span>/);
  assert.match(out, /data-more-info="sensor\.living_room_fan_plug_power"[^>]*><ha-icon icon="mdi:flash"><\/ha-icon>26\.4 W/);
  assert.match(out, /class="b-plugw plug-on"/);
  assert.doesNotMatch(out, /class="b-ir/, "no IR blaster without an ir block");
  // Read-only speeds, with the draws they are read from.
  assert.match(out, /class="segments ro"[\s\S]*?<button class="seg on" disabled aria-pressed="true"><span>2<\/span>/);
  assert.match(out, /Read from the plug(?:'|&#39;)s power · 18 \/ 26 \/ 34 W/);
  // The power button switches the plug.
  click(el, "power");
  assert.deepEqual(plain(h.calls.at(-1)), ["switch", "turn_off", { entity_id: PLUG }]);
});

test("plug fan card: standby and off, translated", () => {
  const standby = html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_speeds: [18, 26, 34] }, hass(0.8, "on", "fr")));
  assert.match(standby, /class="bdev k-fan st-standby"/);
  assert.match(standby, /<span class="state-big">Veille<\/span>/);
  assert.match(standby, /class="b-plugw plug-on"/);
  const off = html(mount(lib, "climate-air-fan-card", { entity: PLUG }, hass(0, "off")));
  assert.match(off, /class="bdev k-fan st-off"/);
  assert.match(off, /class="b-plugw"/);
  assert.doesNotMatch(off, /mdi:flash/, "no power chip once the plug is off");
  // power_threshold: 0.5 W counts a 0.8 W draw as running.
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_threshold: 0.5 }, hass(0.8))), /class="bdev k-fan st-on running"/);
  // power_entity replaces the sensor found on the device.
  const h = hass(0.8);
  h.states["sensor.other_power"] = { entity_id: "sensor.other_power", state: "30", attributes: { device_class: "power", unit_of_measurement: "W" } };
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_entity: "sensor.other_power" }, h)), /st-on running/);
});

test("IR fan: speed, mode, oscillation, timer and free buttons send their keys; the blaster's waves play", () => {
  lib.CA_IR_STATE.clear();
  const h = hass();
  const el = mount(lib, "climate-air-fan-card", { entity: PLUG, power_speeds: [18, 26, 34], ir: IR }, h);
  let out = html(el);
  assert.match(out, /class="b-ir"/);
  assert.match(out, /data-action="irspeed" data-value="2" aria-pressed="true"/, "the speed read from the power is lit");
  assert.match(out, /data-action="irmode" data-value="natural"/);
  assert.match(out, /data-action="iroscillate"[^>]*aria-pressed="false"><ha-icon icon="mdi:arrow-oscillating"><\/ha-icon>Oscillation<span class="supp">assumed<\/span>/);
  assert.match(out, /data-action="irkey" data-value="0"><ha-icon icon="mdi:lightbulb-outline"><\/ha-icon>Light/);
  click(el, "irspeed", "3");
  assert.deepEqual(plain(h.calls.at(-1)), ["text", "set_value", { entity_id: "text.ir_blaster_ir_code_to_send", value: "S3" }]);
  assert.match(html(el), /class="b-ir tx tx-a"/);
  click(el, "irmode", "natural");
  assert.deepEqual(plain(h.calls.at(-1)), ["script", "turn_on", { entity_id: "script.fan_natural" }]);
  assert.match(html(el), /class="b-ir tx tx-b"/, "a key pressed again starts the waves over");
  click(el, "iroscillate");
  assert.deepEqual(plain(h.calls.at(-1)), ["button", "press", { entity_id: "button.fan_swing" }]);
  click(el, "irtimer");
  assert.deepEqual(plain(h.calls.at(-1)), ["button", "press", { entity_id: "button.fan_timer" }]);
  click(el, "irkey", "1");
  assert.deepEqual(plain(h.calls.at(-1)), ["remote", "send_command", { entity_id: "remote.broadlink", device: "fan", command: "ion" }]);
  // The mode and the oscillation are assumed from what was sent: the hero and the chips tell them.
  out = html(el);
  assert.match(out, /<span class="lbl">Natural<\/span>/);
  assert.match(out, /class="seg on" data-action="irmode" data-value="natural"/);
  assert.match(out, /Oscillation · assumed/);
  assert.match(out, /class="bdev k-fan st-on running osc natural"/);
  // Shared by every card of that fan: the mini card shows them too.
  const mini = html(mount(lib, "climate-air-fan-mini-card", { entity: PLUG, power_speeds: [18, 26, 34], ir: IR }, h));
  assert.match(mini, /≈ 2\/3/);
  assert.match(mini, /26\.4 W · Natural/);
  assert.match(mini, /class="round on" data-action="iroscillate"/);
  // The plug cut, the fan forgets its oscillation.
  const cut = hass(0, "off");
  assert.doesNotMatch(html(mount(lib, "climate-air-fan-card", { entity: PLUG, ir: IR }, cut)), /aria-pressed="true"><ha-icon icon="mdi:arrow-oscillating">/);
});

test("IR fan: assumed speed without power_speeds, speed keys, an on / off oscillation pair, helpers and IR power", () => {
  lib.CA_IR_STATE.clear();
  const h = hass();
  const ir = { speeds: ["button.s1", "button.s2"], speed_up: "button.up", speed_down: "button.down", oscillate: { on: "button.osc_on", off: "button.osc_off" }, power: "button.power", modes: { normal: "button.n", sleep: "button.z" } };
  const el = mount(lib, "climate-air-fan-card", { entity: PLUG, ir, oscillate_entity: "input_boolean.fan_osc", mode_entity: "input_select.fan_mode" }, h);
  // No power_speeds: the speed is assumed (tagged), unknown until a key is sent.
  assert.match(html(el), /Speed<span class="supp">assumed<\/span>/);
  assert.doesNotMatch(html(el), /data-action="irspeed"[^>]*aria-pressed="true"/);
  click(el, "irspeed", "1");
  assert.match(html(el), /data-action="irspeed" data-value="1" aria-pressed="true"/);
  click(el, "irstep", "up");
  assert.deepEqual(plain(h.calls.at(-1)), ["button", "press", { entity_id: "button.up" }]);
  assert.match(html(el), /<span class="val">2<small> \/ 2<\/small><\/span>/);
  click(el, "irstep", "up");
  assert.match(html(el), /<span class="val">2<small> \/ 2<\/small><\/span>/, "never above the top speed");
  // The oscillation helper is off: the "on" key, then the helper turned on.
  click(el, "iroscillate");
  assert.deepEqual(plain(h.calls.slice(-2)), [
    ["button", "press", { entity_id: "button.osc_on" }],
    ["input_boolean", "turn_on", { entity_id: "input_boolean.fan_osc" }],
  ]);
  click(el, "irmode", "sleep");
  assert.deepEqual(plain(h.calls.at(-1)), ["input_select", "select_option", { entity_id: "input_select.fan_mode", option: "sleep" }]);
  // The helpers' state is read back.
  h.states["input_boolean.fan_osc"] = { entity_id: "input_boolean.fan_osc", state: "on", attributes: {} };
  h.states["input_select.fan_mode"] = { entity_id: "input_select.fan_mode", state: "normal", attributes: { options: ["normal", "sleep"] } };
  el.hass = { ...h };
  assert.match(html(el), /class="toggle on" data-action="iroscillate"/);
  assert.match(html(el), /class="seg on" data-action="irmode" data-value="normal"/);
  click(el, "iroscillate");
  assert.deepEqual(plain(h.calls.at(-2)), ["button", "press", { entity_id: "button.osc_off" }]);
  // ir.power: the power button sends the fan's own key, not the plug's.
  click(el, "power");
  assert.deepEqual(plain(h.calls.at(-1)), ["button", "press", { entity_id: "button.power" }]);
  assert.ok(!h.calls.some((c) => c[0] === "switch"));
  // An input_boolean standing for the fan follows its IR power key.
  h.states["input_boolean.fan"] = { entity_id: "input_boolean.fan", state: "off", attributes: { friendly_name: "Fan" } };
  const helper = mount(lib, "climate-air-fan-card", { entity: "input_boolean.fan", ir }, h);
  click(helper, "power");
  assert.deepEqual(plain(h.calls.slice(-2)), [
    ["button", "press", { entity_id: "button.power" }],
    ["input_boolean", "toggle", { entity_id: "input_boolean.fan" }],
  ]);
});

test("overview: a plug fan under devices (or include), its tile and its unfolded card", () => {
  lib.CA_IR_STATE.clear();
  const h = hass();
  const el = new lib.cards["climate-air-overview-card"]();
  // The other floor devices and running fans left out: the plug fan gets a place in the header's room.
  const exclude = ["fan.bedroom_fan_fan", "fan.ceiling_fan", ...["purifier", "humidifier", "ventilation"].flatMap((k) => lib.caFindEntities(h, k))];
  el.setConfig({ type: "custom:climate-air-overview-card", zoom: false, exclude, devices: [{ entity: PLUG, type: "fan", power_speeds: [18, 26, 34], ir: IR }] });
  el.hass = h;
  const body = part(el, ".body").innerHTML;
  assert.match(body, /data-id="switch\.living_room_fan_plug"[^>]*title="Living room fan — On · ≈ 2\/3 · 26\.4 W"/);
  assert.match(part(el, ".head").innerHTML, /class="b-plugw plug-on"/);
  el._tap(PLUG);
  const card = el.shadowRoot.querySelector(".panel").children[0];
  assert.deepEqual(plain(card._config.power_speeds), [18, 26, 34]);
  assert.equal(card._config.ir, IR);
  // Standby, added under include.
  const inc = new lib.cards["climate-air-overview-card"]();
  inc.setConfig({ type: "custom:climate-air-overview-card", zoom: false, include: [PLUG] });
  inc.hass = hass(0.8);
  assert.match(part(inc, ".body").innerHTML, /title="Living room fan — Standby · 0\.8 W"/);
});

test("plug fan editor: switches offered, the power sensor and threshold once a plug is set", () => {
  const ed = new (lib.customElements.get("climate-air-fan-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: PLUG });
  ed.hass = hass();
  const schema = ed._form.schema;
  assert.ok(schema[0].selector.entity.include_entities.includes(PLUG));
  assert.ok(schema[0].selector.entity.include_entities.includes("fan.bedroom_fan_fan"));
  const names = schema.flatMap((s) => (s.schema ? s.schema.map((f) => f.name) : [s.name]));
  assert.ok(names.includes("power_entity") && names.includes("power_threshold"));
  assert.match(ed._form.computeHelper({ name: "power_threshold" }), /fan counts as running/);
  const fan = new (lib.customElements.get("climate-air-fan-card-editor"))();
  fan.setConfig({ type: "custom:climate-air-fan-card", entity: "fan.bedroom_fan_fan" });
  fan.hass = makeHass();
  assert.ok(!fan._form.schema.some((s) => s.name === "power_entity"));
});

const kw = (h, value) => {
  h.states[POWER] = { ...h.states[POWER], state: String(value), attributes: { ...h.states[POWER].attributes, unit_of_measurement: "kW" } };
  return h;
};

test("plug fan: a power sensor in kW is read in watts, on the card and the overview", () => {
  lib.CA_IR_STATE.clear();
  // 0.0264 kW = 26.4 W: speed 2 of 18 / 26 / 34 W, not standby under the 9 W threshold.
  const h = kw(hass(), 0.0264);
  const out = html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_speeds: [18, 26, 34] }, h));
  assert.match(out, /class="bdev k-fan st-on running"/);
  assert.match(out, /<span class="val">2<small> \/ 3<\/small><\/span>/);
  assert.match(out, /18 \/ 26 \/ 34 W/, "the draws stay in watts");
  assert.match(out, /<ha-icon icon="mdi:flash"><\/ha-icon>26\.4 W/);
  const ov = new lib.cards["climate-air-overview-card"]();
  ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, devices: [{ entity: PLUG, type: "fan", power_speeds: [18, 26, 34] }] });
  ov.hass = h;
  assert.match(part(ov, ".body").innerHTML, /title="Living room fan — On · ≈ 2\/3 · 26\.4 W"/, "shown in watts");
  // 0.0008 kW is a standby draw.
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: PLUG }, kw(hass(), 0.0008))), /class="bdev k-fan st-standby"/);
});

test("IR fan: ir.power with the plug off turns the plug on; on, it sends the key; power_off: plug cuts a running fan", () => {
  lib.CA_IR_STATE.clear();
  const ir = { power: "button.power" };
  for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) {
    const off = hass(0, "off");
    click(mount(lib, tag, { entity: PLUG, ir }, off), "power");
    assert.deepEqual(plain(off.calls), [["switch", "turn_on", { entity_id: PLUG }]], `${tag}: the unpowered fan's plug turned on`);
  }
  // The plug on, the fan in standby: its own key, the plug kept on.
  const standby = hass(0.8);
  click(mount(lib, "climate-air-fan-card", { entity: PLUG, ir }, standby), "power");
  assert.deepEqual(plain(standby.calls), [["button", "press", { entity_id: "button.power" }]]);
  // Running: its key too (the fan goes to standby), unless power_off: plug.
  const on = hass(26.4);
  click(mount(lib, "climate-air-fan-card", { entity: PLUG, ir }, on), "power");
  assert.deepEqual(plain(on.calls), [["button", "press", { entity_id: "button.power" }]]);
  const cut = hass(26.4);
  click(mount(lib, "climate-air-fan-card", { entity: PLUG, ir, power_off: "plug" }, cut), "power");
  assert.deepEqual(plain(cut.calls), [["switch", "turn_off", { entity_id: PLUG }]]);
  const cutStandby = hass(0.8);
  click(mount(lib, "climate-air-fan-card", { entity: PLUG, ir, power_off: "plug" }, cutStandby), "power");
  assert.deepEqual(plain(cutStandby.calls), [["button", "press", { entity_id: "button.power" }]], "power_off: plug still wakes a fan on standby by its key");
  // The overview tile's toggle does the same as the card.
  for (const [h, want] of [
    [hass(0, "off"), ["switch", "turn_on", { entity_id: PLUG }]],
    [hass(0.8), ["button", "press", { entity_id: "button.power" }]],
  ]) {
    const ov = new lib.cards["climate-air-overview-card"]();
    ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, devices: [{ entity: PLUG, type: "fan", ir }] });
    ov.hass = h;
    ov._toggleDevice(PLUG);
    assert.deepEqual(plain(h.calls.at(-1)), want);
  }
});

test("IR fan: the plug cut, the assumed speed and mode are forgotten; faster starts from the speed read from the power", () => {
  lib.CA_IR_STATE.clear();
  const ir = { speeds: ["button.s1", "button.s2", "button.s3"], speed_up: "button.up", speed_down: "button.down", modes: { normal: "button.n", natural: "button.nat" } };
  const h = hass(26.4);
  const el = mount(lib, "climate-air-fan-card", { entity: PLUG, ir }, h);
  click(el, "irspeed", "3");
  click(el, "irmode", "natural");
  assert.match(html(el), /<span class="val">3<small> \/ 3<\/small><\/span><span class="lbl">Natural<\/span>/);
  el.hass = hass(0, "off");
  el.hass = hass(26.4);
  const out = html(el);
  assert.doesNotMatch(out, /<span class="val">3/);
  assert.doesNotMatch(out, /class="lbl">Natural/);
  assert.doesNotMatch(out, /class="seg on" data-action="irmode"/);
  // At 34 W the power reads speed 3: "slower" leaves speed 2, whatever was sent before.
  lib.CA_IR_STATE.clear();
  const fast = hass(34);
  const card = mount(lib, "climate-air-fan-card", { entity: PLUG, ir, power_speeds: [18, 26, 34] }, fast);
  click(card, "irstep", "down");
  assert.equal(lib.caIrState(PLUG).speed, 2);
});

test("IR fan: speed keys and power_speeds of different lengths count the IR speeds, the power's held under them", () => {
  lib.CA_IR_STATE.clear();
  const warn = lib.console.warn;
  const warned = [];
  lib.console.warn = (...a) => warned.push(a.join(" "));
  try {
    const ir = { speeds: ["button.s1", "button.s2", "button.s3"] };
    const out = html(mount(lib, "climate-air-fan-card", { entity: PLUG, ir, power_speeds: [18, 34] }, hass(34)));
    assert.match(out, /<span class="val">2<small> \/ 3<\/small><\/span>/);
    assert.match(out, /data-action="irspeed" data-value="2" aria-pressed="true"/);
    const top = html(mount(lib, "climate-air-fan-card", { entity: PLUG, ir: { speeds: ["button.s1", "button.s2"] }, power_speeds: [18, 26, 34] }, hass(34)));
    assert.match(top, /<span class="val">2<small> \/ 2<\/small><\/span>/, "never above the IR speeds");
    assert.ok(warned.some((w) => /power_speeds has 3 speeds, ir\.speeds 2/.test(w)));
  } finally {
    lib.console.warn = warn;
  }
});

test("plug fan: a power sensor reading nothing tells Unknown, grey, without the blades turning", () => {
  lib.CA_IR_STATE.clear();
  const out = html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_speeds: [18, 26, 34] }, hass("unavailable")));
  assert.match(out, /class="bdev k-fan st-unknown"/);
  assert.doesNotMatch(out, /k-fan st-unknown running/);
  assert.match(out, /<span class="state-big">Unknown<\/span>/);
  assert.match(out, /<ha-icon icon="mdi:flash-off"><\/ha-icon>Unavailable/);
  assert.match(out, /class="power on"/, "the power button still tells the plug is on");
  const ov = new lib.cards["climate-air-overview-card"]();
  ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, devices: [{ entity: PLUG, type: "fan" }] });
  ov.hass = hass("unknown");
  const tile = part(ov, ".body").innerHTML;
  assert.match(tile, /title="Living room fan — Unknown"/);
  assert.doesNotMatch(tile, /data-id="switch\.living_room_fan_plug"[^>]*class="[^"]*spin/);
});

test("overview: a plug fan's oscillation as its card assumes it — oscillate_entity read, ir.oscillate needed, forgotten when cut", () => {
  lib.CA_IR_STATE.clear();
  const tile = (h, dev) => {
    const ov = new lib.cards["climate-air-overview-card"]();
    ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, devices: [{ entity: PLUG, type: "fan", ...dev }] });
    ov.hass = h;
    return ov._items.find((x) => x.id === PLUG);
  };
  const h = hass();
  h.states["input_boolean.fan_osc"] = { entity_id: "input_boolean.fan_osc", state: "on", attributes: {} };
  assert.equal(tile(h, { ir: { oscillate: "button.swing" }, oscillate_entity: "input_boolean.fan_osc" }).art.osc, true);
  assert.equal(tile(h, { oscillate_entity: "input_boolean.fan_osc" }).art.osc, false, "no oscillation without its IR key");
  // Remembered by a card, forgotten once the plug is cut even with no card mounted.
  lib.caIrState(PLUG).osc = true;
  assert.equal(tile(hass(), { ir: { oscillate: "button.swing" } }).art.osc, true);
  tile(hass(0, "off"), { ir: { oscillate: "button.swing" } });
  assert.equal(lib.caIrState(PLUG).osc, false);
});

test("plug fan: a light standing for the plug", () => {
  lib.CA_IR_STATE.clear();
  const h = hass();
  h.states["light.fan_socket"] = { entity_id: "light.fan_socket", state: "on", attributes: { friendly_name: "Fan socket" } };
  const el = mount(lib, "climate-air-fan-card", { entity: "light.fan_socket", power_entity: POWER, power_speeds: [18, 26, 34] }, h);
  assert.match(html(el), /class="bdev k-fan st-on running"/);
  assert.match(html(el), /class="b-plugw plug-on"/);
  click(el, "power");
  assert.deepEqual(plain(h.calls.at(-1)), ["light", "turn_off", { entity_id: "light.fan_socket" }]);
});

test("plug fan editor: metering plugs and lights offered after the fans, no speed_control for a plug", () => {
  const h = hass();
  h.states["switch.lonely"] = { entity_id: "switch.lonely", state: "off", attributes: {} };
  h.states["input_boolean.noise"] = { entity_id: "input_boolean.noise", state: "off", attributes: {} };
  const ed = new (lib.customElements.get("climate-air-fan-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: PLUG });
  ed.hass = h;
  const list = ed._form.schema[0].selector.entity.include_entities;
  assert.ok(list.includes(PLUG));
  assert.ok(!list.includes("switch.lonely"), "a switch with no power sensor is no metering plug");
  assert.ok(!list.includes("input_boolean.noise"));
  assert.ok(list.indexOf("fan.bedroom_fan_fan") < list.indexOf(PLUG), "the fans first");
  const names = ed._form.schema.flatMap((s) => (s.schema ? s.schema.map((f) => f.name) : [s.name]));
  assert.ok(!names.includes("speed_control"));
  // A light (or an input_boolean) set in YAML stays listed.
  h.states["light.fan_socket"] = { entity_id: "light.fan_socket", state: "on", attributes: {} };
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: "light.fan_socket" });
  ed.hass = { ...h };
  assert.ok(ed._form.schema[0].selector.entity.include_entities.includes("light.fan_socket"));
  // A plain fan keeps its speed_control.
  const fan = new (lib.customElements.get("climate-air-fan-card-editor"))();
  fan.setConfig({ type: "custom:climate-air-fan-card", entity: "fan.bedroom_fan_fan" });
  fan.hass = makeHass();
  assert.ok(fan._form.schema.some((s) => s.name === "speed_control"));
});

test("plug fan editor: every fan and the set entity listed, never an empty list, no appliance switch", () => {
  const ed = new (lib.customElements.get("climate-air-fan-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: "fan.bedroom_fan_fan" });
  ed.hass = makeHass();
  const list = ed._form.schema[0].selector.entity.include_entities;
  // Every fan, even those the fan card does not discover (a purifier, a ventilation unit).
  for (const id of ["fan.bedroom_fan_fan", "fan.ventilation", "fan.living_room_purifier_air_purifier"]) assert.ok(list.includes(id), id);
  // An appliance's own switches are no metering plug, though its device reports its power.
  for (const id of ["switch.air_conditioner_eco", "switch.air_conditioner_prompt_tone", "switch.air_conditioner_screen_display", "switch.air_conditioner_self_clean", "switch.ventilation_boost"])
    assert.ok(!list.includes(id), id);
  // No fan discovered: the fans and the set entity (any domain) still listed.
  const h = makeHass();
  for (const id of Object.keys(h.states)) if (id.startsWith("fan.")) h.entities[id] = { ...h.entities[id], hidden: true };
  h.states["input_boolean.desk_fan"] = { entity_id: "input_boolean.desk_fan", state: "off", attributes: {} };
  const none = new (lib.customElements.get("climate-air-fan-card-editor"))();
  none.setConfig({ type: "custom:climate-air-fan-card", entity: "input_boolean.desk_fan" });
  none.hass = h;
  const l2 = none._form.schema[0].selector.entity.include_entities;
  assert.ok(l2.includes("fan.bedroom_fan_fan") && l2.includes("input_boolean.desk_fan"));
  // Nothing at all to offer: the fan domain, not an empty include list.
  const empty = new (lib.customElements.get("climate-air-fan-card-editor"))();
  empty.setConfig({ type: "custom:climate-air-fan-card" });
  empty.hass = { ...makeHass(), states: {}, entities: {}, devices: {} };
  assert.deepEqual(plain(empty._form.schema[0].selector.entity), { domain: "fan" });
});

test("metering plug: hidden or configuration entities and appliance devices left out", () => {
  const h = hass();
  assert.equal(lib.caIsMeteringPlug(h, PLUG), true);
  h.entities[PLUG] = { ...h.entities[PLUG], entity_category: "config" };
  assert.equal(lib.caIsMeteringPlug({ ...h, states: { ...h.states } }, PLUG), false);
  const h2 = hass();
  h2.entities[PLUG] = { ...h2.entities[PLUG], hidden: true };
  assert.equal(lib.caIsMeteringPlug(h2, PLUG), false);
  assert.equal(lib.caIsMeteringPlug(h2, POWER), false, "a sensor is no plug");
});

test("power in watts: the unit compared case-sensitively (mW milliwatt, MW megawatt)", () => {
  const st = (v, u) => ({ state: String(v), attributes: u ? { unit_of_measurement: u } : {} });
  assert.equal(lib.caPowerW(st(26, "W")), 26);
  assert.equal(lib.caPowerW(st(26)), 26);
  assert.equal(lib.caPowerW(st(26400, "mW")), 26.4);
  assert.equal(lib.caPowerW(st(0.5, "kW")), 500);
  assert.equal(lib.caPowerW(st(2, "MW")), 2e6);
  assert.equal(lib.caPowerW(st(1, "GW")), 1e9);
  assert.equal(lib.caPowerW(st(7, "kw")), 7, "an unknown unit is read as watts");
  assert.equal(lib.caPowerW(st("unavailable", "W")), null);
});

test("plug fan without an IR power key: the power button follows the plug, on in standby", () => {
  lib.CA_IR_STATE.clear();
  for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) {
    const h = hass(0.8);
    const el = mount(lib, tag, { entity: PLUG }, h);
    assert.match(html(el), /class="power on" style="--ca-color:[^"]*" data-action="power"/, `${tag}: the plug is on, in the fan's accent`);
    click(el, "power");
    assert.deepEqual(plain(h.calls.at(-1)), ["switch", "turn_off", { entity_id: PLUG }]);
  }
  // With an IR power key, standby shows off and its key turns the fan on.
  const h = hass(0.8);
  const el = mount(lib, "climate-air-fan-card", { entity: PLUG, ir: { power: "button.fan_power" } }, h);
  assert.match(html(el), /class="power" data-action="power"/);
  click(el, "power");
  assert.deepEqual(plain(h.calls.at(-1)), ["button", "press", { entity_id: "button.fan_power" }]);
});

// #141: the power reading's freshness, a plug fan with no power sensor, and read-only cards.
const iso = (ms) => new Date(ms).toISOString();
// The plug switched on at `on`, its power read at `read` (ms since the epoch).
const timed = (watts, on, read) => {
  const h = hass(watts);
  h.states[PLUG].last_changed = iso(on);
  h.states[POWER].last_updated = iso(read);
  return h;
};

test("power reading: durations, and a reading stale before the plug's switch or past its maximum age", () => {
  assert.equal(lib.caDurationS(300), 300);
  assert.equal(lib.caDurationS("300"), 300);
  assert.equal(lib.caDurationS("00:05:00"), 300);
  assert.equal(lib.caDurationS("5:00"), 300);
  assert.equal(lib.caDurationS({ minutes: 5 }), 300);
  assert.equal(lib.caDurationS(0), null, "0 is no limit");
  assert.equal(lib.caDurationS(""), null);
  assert.equal(lib.caDurationS("soon"), null);
  const now = Date.parse("2026-12-10T12:00:00Z");
  const plug = { last_changed: iso(now - 60_000) };
  const at = (ms, extra = {}) => ({ last_updated: iso(ms), ...extra });
  // Before the switch (beyond the grace) is stale; within the grace (one report, the power written first) is fresh.
  assert.equal(lib.caPlugReading(at(now - 600_000), plug, null, now).stale, true);
  assert.equal(lib.caPlugReading(at(now - 61_000), plug, null, now).stale, false);
  assert.equal(lib.caPlugReading(at(now - 30_000), plug, null, now).stale, false);
  // last_reported wins over last_updated.
  assert.equal(lib.caPlugReading(at(now - 600_000, { last_reported: iso(now - 10_000) }), plug, null, now).stale, false);
  // The maximum age, and when a fresh reading expires.
  assert.deepEqual(plain(lib.caPlugReading(at(now - 30_000), plug, 20, now)), { stale: true, expires: null });
  assert.deepEqual(plain(lib.caPlugReading(at(now - 10_000), plug, 20, now)), { stale: false, expires: now + 10_000 });
  // Unknown times count as fresh.
  assert.equal(lib.caPlugReading({}, plug, 20, now).stale, false);
});

test("plug fan: a cached reading from before the plug's switch tells Unknown, not On; fresh again, On", () => {
  lib.CA_IR_STATE.clear();
  const now = Date.now();
  const cfg = { entity: PLUG, power_threshold: 5 };
  // The 40 W read before the relay switched off, the plug turned back on a minute ago.
  const el = mount(lib, "climate-air-fan-card", cfg, timed(40, now - 60_000, now - 600_000));
  let out = html(el);
  assert.match(out, /class="bdev k-fan st-unknown"/);
  assert.match(out, /<span class="state-big">Unknown<\/span>/);
  assert.match(out, /<ha-icon icon="mdi:flash-off"><\/ha-icon>No recent reading/);
  assert.doesNotMatch(out, /40 W/);
  const sp = { ...cfg, power_speeds: [18, 26, 34] };
  assert.doesNotMatch(html(mount(lib, "climate-air-fan-card", sp, timed(40, now - 60_000, now - 600_000))), /segments ro/, "no estimated speed while unknown");
  assert.match(html(mount(lib, "climate-air-fan-card", sp, timed(40, now - 60_000, now - 1000))), /segments ro/);
  assert.match(out, /class="power on"/, "the plug is on");
  // The sensor reports again after the switch.
  el.hass = timed(40, now - 60_000, now - 1000);
  out = html(el);
  assert.match(out, /class="bdev k-fan st-on running"/);
  assert.match(out, /40 W/);
  // A stale reading under the threshold still tells standby (a plug at 0 W switched on sends no new state).
  const sb = html(mount(lib, "climate-air-fan-card", cfg, timed(0, now - 60_000, now - 600_000)));
  assert.match(sb, /<span class="state-big">Standby<\/span>/);
  // The overview tile and the mini card agree, translated.
  const ov = new lib.cards["climate-air-overview-card"]();
  ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, devices: [{ entity: PLUG, type: "fan", power_threshold: 5 }] });
  ov.hass = timed(40, now - 60_000, now - 600_000);
  assert.match(part(ov, ".body").innerHTML, /title="Living room fan — Unknown"/);
  const fr = makeHass("fr", { [PLUG]: { state: "on" }, [POWER]: { state: 40 } }, { plug: true });
  fr.states[PLUG].last_changed = iso(now - 60_000);
  fr.states[POWER].last_updated = iso(now - 600_000);
  const mini = html(mount(lib, "climate-air-fan-mini-card", cfg, fr));
  assert.match(mini, /Inconnu/);
  assert.match(mini, /Pas de mesure récente/);
});

test("plug fan: power_max_age — an old reading tells Unknown, the card redrawn when the shown one expires", async () => {
  lib.CA_IR_STATE.clear();
  const now = Date.now();
  const cfg = { entity: PLUG, power_threshold: 5, power_max_age: 300 };
  assert.match(html(mount(lib, "climate-air-fan-card", cfg, timed(40, now - 3_600_000, now - 400_000))), /<span class="state-big">Unknown<\/span>/);
  // A reading about to expire: running now, redrawn Unknown once past the age with no new state.
  const el = mount(lib, "climate-air-fan-card", { ...cfg, power_max_age: "00:10:00" }, timed(40, now - 3_600_000, now - 599_900));
  assert.match(html(el), /k-fan st-on running/);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.match(html(el), /<span class="state-big">Unknown<\/span>/);
  // Without power_max_age, the same reading is fresh (after the switch).
  assert.match(html(mount(lib, "climate-air-fan-card", { entity: PLUG, power_threshold: 5 }, timed(40, now - 3_600_000, now - 400_000))), /k-fan st-on running/);
  const d = lib.caPlugFan(timed(40, now - 3_600_000, now - 100_000).states, PLUG, cfg, POWER, now);
  assert.equal(d.ps.state, "on");
  assert.equal(d.expires, now + 200_000);
  // The editor offers it once a plug is set, in seconds.
  const ed = new (lib.customElements.get("climate-air-fan-card-editor"))();
  ed.setConfig({ type: "custom:climate-air-fan-card", entity: PLUG });
  ed.hass = hass();
  assert.ok(ed._form.schema.some((s) => s.name === "power_max_age"));
  assert.match(ed._form.computeHelper({ name: "power_max_age" }), /no longer tells the fan runs/);
  // The overview hands it to the card it unfolds.
  assert.ok(lib.CA_PLUG_KEYS.includes("power_max_age"));
});

test("plug fan with no power sensor: Plug on, not running, the illustration still, in every language", () => {
  lib.CA_IR_STATE.clear();
  const id = "switch.unmetered_fan_plug";
  const h = hass();
  h.states[id] = { entity_id: id, state: "on", attributes: { friendly_name: "Unmetered fan" } };
  const out = html(mount(lib, "climate-air-fan-card", { entity: id }, h));
  assert.match(out, /class="bdev k-fan st-plug_on"/);
  assert.doesNotMatch(out, /k-fan st-plug_on running/);
  assert.match(out, /<span class="state-big">Plug on<\/span>/);
  assert.match(out, /class="b-plugw plug-on"/, "the plug's LED is on");
  assert.match(out, /class="power on"/);
  assert.doesNotMatch(out, /chip[^"]*"[^>]*><ha-icon icon="mdi:flash-off"/, "no power sensor: no unavailable chip");
  // The reason under the state, the power button in the fan's accent while the badge stays grey.
  assert.match(out, /<span class="state-big">Plug on<\/span><span class="lbl">No power sensor<\/span>/);
  assert.match(out, /class="power on" style="--ca-color:var\(--state-fan-on-color/);
  const mini = html(mount(lib, "climate-air-fan-mini-card", { entity: id }, h));
  assert.match(mini, /No power sensor/);
  assert.doesNotMatch(mini, /<span>Plug on<\/span>/, "the mini's line explains instead of repeating the pill");
  const ov = new lib.cards["climate-air-overview-card"]();
  ov.setConfig({ type: "custom:climate-air-overview-card", zoom: false, include: [id], devices: [{ entity: id, type: "fan" }] });
  ov.hass = h;
  const tile = part(ov, ".body").innerHTML;
  assert.match(tile, /title="Unmetered[^"]* — Plug on"/);
  assert.doesNotMatch(tile, /data-id="switch\.unmetered_fan_plug"[^>]*class="[^"]*spin/);
  // Translated everywhere, never the English text.
  for (const lang of Object.keys(lib.CA_I18N).filter((l) => l !== "en")) {
    for (const key of ["st_plug_on", "st_unknown", "power_stale", "no_power_sensor", "ed_power_max_age", "ed_power_max_age_helper"]) {
      assert.ok(lib.caT(lang, key) && lib.caT(lang, key) !== lib.caT("en", key), `${lang}.${key}`);
    }
  }
});

test("show_controls: false makes the cards read-only — no power button on the mini card nor the full card", () => {
  lib.CA_IR_STATE.clear();
  for (const tag of ["climate-air-fan-mini-card", "climate-air-fan-card"]) {
    for (const entity of [PLUG, "fan.bedroom_fan_fan"]) {
      const ro = html(mount(lib, tag, { entity, show_controls: false }, hass()));
      assert.doesNotMatch(ro, /data-action="power"/, `${tag} ${entity}`);
      assert.match(html(mount(lib, tag, { entity }, hass())), /data-action="power"/, `${tag} ${entity}: shown by default`);
    }
  }
  // The other device cards follow.
  assert.doesNotMatch(html(mount(lib, "climate-air-purifier-mini-card", { show_controls: false }, hass())), /data-action="power"/);
});

// The same queued HA script handles the dashboard and external remotes.
const RUN = "input_boolean.ir_fan_running";
const LEVEL = "input_select.ir_fan_speed";
const SWING = "input_boolean.ir_fan_oscillating";
const shared = {
  entity: PLUG,
  running_entity: RUN,
  speed_entity: LEVEL,
  oscillate_entity: SWING,
  ir: { power: "script.fan_power", speed_up: "script.fan_step", oscillate: "script.fan_swing" },
};

function sharedHass(run = "on", level = "2", swing = "off", watts = 0) {
  const h = hass(watts);
  h.states[RUN] = { entity_id: RUN, state: run, attributes: {} };
  h.states[LEVEL] = { entity_id: LEVEL, state: level, attributes: { options: ["1", "2", "3"] } };
  h.states[SWING] = { entity_id: SWING, state: swing, attributes: {} };
  return h;
}

test("shared IR: one helper update redraws every screen, independent of watts", () => {
  const h = sharedHass("on", "3", "off", 0);
  const card = mount(lib, "climate-air-fan-card", { ...shared, power_speeds: [18, 26, 34] }, h);
  const mini = mount(lib, "climate-air-fan-mini-card", shared, h);
  const overview = mount(lib, "climate-air-overview-card", { devices: [{ ...shared, type: "fan" }], zoom: false }, h);
  const tile = () => overview._items.find((x) => x.id === PLUG);
  assert.match(html(card), /3<small> \/ 3/);
  assert.doesNotMatch(html(card), /18 \/ 26 \/ 34 W/);
  assert.match(html(mini), /3\/3/);
  assert.match(tile().text, /3\/3/);
  const update = (id, state) => {
    h.states[id] = { ...h.states[id], state };
    for (const screen of [card, mini, overview]) screen.hass = { ...h };
  };
  update(LEVEL, "1");
  assert.match(html(card), /1<small> \/ 3/);
  assert.match(html(mini), /1\/3/);
  assert.match(tile().text, /1\/3/);
  update(SWING, "on");
  assert.match(html(card), /Oscillation · assumed/);
  assert.match(html(mini), /class="round on" data-action="iroscillate"/);
  assert.equal(tile().art.osc, true);
  update(POWER, "47");
  update(RUN, "off");
  assert.match(html(card), /k-fan st-standby/);
  assert.equal(tile().art.running, false);
  update(POWER, "unavailable");
  update(RUN, "on");
  assert.match(html(card), /1<small> \/ 3/);
  assert.equal(tile().art.running, true);
  update(PLUG, "off");
  assert.match(html(card), /k-fan st-off/);
  assert.deepEqual(h.calls, []);
  overview._tap(PLUG);
  const expanded = overview.shadowRoot.querySelector(".panel").children[0];
  assert.equal(expanded._config.running_entity, RUN);
  assert.equal(expanded._config.speed_entity, LEVEL);
});

test("shared IR: a key sends one command, never a second write or a speculative speed", () => {
  const h = sharedHass();
  const el = mount(lib, "climate-air-fan-card", shared, h);
  click(el, "irstep", "up");
  click(el, "iroscillate");
  click(el, "power");
  assert.deepEqual(plain(h.calls), ["fan_step", "fan_swing", "fan_power"].map((key) => ["script", "turn_on", { entity_id: "script." + key }]));
  assert.equal(el._plugM.level, 2);
  assert.equal(el._plugM.osc, false);
  assert.match(html(el), /Numbers correct the stored speed/);
  click(el, "ircorrect", "4");
  click(el, "ircorrect", "1");
  assert.deepEqual(plain(h.calls.slice(3)), [["input_select", "select_option", { entity_id: LEVEL, option: "1" }]]);
});

test("shared IR: no physical plug required, no extra boolean toggle at startup", () => {
  const h = sharedHass("off", "3");
  const cfg = { ...shared, entity: RUN };
  const full = mount(lib, "climate-air-fan-card", cfg, h);
  assert.match(html(full), /k-fan st-standby/);
  click(full, "power");
  const ov = mount(lib, "climate-air-overview-card", { devices: [{ ...cfg, type: "fan" }] }, h);
  ov._toggleDevice(RUN);
  assert.deepEqual(plain(h.calls), Array(2).fill(["script", "turn_on", { entity_id: "script.fan_power" }]));
  full.hass = sharedHass("on", "3");
  assert.match(html(full), /3<small> \/ 3/);
});

test("shared IR: unknown helpers never fall back to a power band or browser memory", () => {
  const h = sharedHass("unavailable", "unknown", "off", 47);
  const cfg = { ...shared, power_speeds: [18, 26, 34] };
  const el = mount(lib, "climate-air-fan-card", cfg, h);
  assert.equal(el._plugM.state, "unknown");
  assert.equal(el._plugM.level, 0);
  assert.doesNotMatch(html(el), /data-action="ircorrect"/);
  const invalid = sharedHass("on", "2", "on", 47);
  invalid.states[LEVEL].attributes.options = ["1", "2", "5"];
  el.hass = invalid;
  assert.equal(el._plugM.level, 0);
  assert.doesNotMatch(html(el), /data-action="ircorrect"/);
  const four = sharedHass("on", "4");
  four.states[LEVEL].attributes.options.push("4");
  el.hass = four;
  assert.equal(el._plugM.level, 4);
  assert.equal(el._plugM.count, 4);
});

test("shared IR: dedicated speed keys still send their own commands", () => {
  const h = sharedHass();
  const el = mount(lib, "climate-air-fan-card", { ...shared, ir: IR }, h);
  assert.match(html(el), /data-action="irspeed" data-value="2" aria-pressed="true"/);
  assert.doesNotMatch(html(el), /ircorrect/);
  click(el, "irspeed", "1");
  assert.equal(h.calls[0][2].value, "S1");
  assert.equal(el._plugM.level, 2);
});

test("shared IR: full and mini editors expose the same three helpers only for plug fans", () => {
  for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) {
    const ed = new (lib.customElements.get(tag + "-editor"))();
    ed.setConfig({ ...shared, type: "custom:" + tag });
    ed.hass = sharedHass();
    for (const [key, domain] of [["running_entity", "input_boolean"], ["speed_entity", "input_select"], ["oscillate_entity", "input_boolean"]]) {
      const field = ed._form.schema.find((f) => f.name === key);
      assert.equal(field.selector.entity.domain, domain);
      assert.doesNotMatch(ed._form.computeLabel(field), /^ed_/);
    }
    ed.setConfig({ entity: "fan.bedroom_fan_fan" });
    assert.ok(!ed._form.schema.some((f) => f.name === "running_entity"));
  }
});

test("a speed helper without running_entity is set by the card with each speed key", () => {
  const h = sharedHass("on", "2", "off", 47);
  const { running_entity: _shared, ...alone } = shared;
  const el = mount(lib, "climate-air-fan-card", { ...alone, ir: { ...IR, speed_up: "script.fan_step" } }, h);
  const kept = () => plain(h.calls.filter(([domain]) => domain === "input_select").map((c) => c[2].option));
  click(el, "irspeed", "3");
  assert.deepEqual(kept(), ["3"]);
  click(el, "irstep", "up");
  assert.deepEqual(kept(), ["3", "3"], "from the speed shown");
  const mini = mount(lib, "climate-air-fan-mini-card", alone, h);
  assert.match(html(mini), /≈ 2\/3/);
});

// Options for IR fans. All actions hit makeHass's recording stub.
const customFan = {
  ...shared,
  ir: { ...shared.ir, power: { on: "script.fan_start", off: "script.fan_stop" } },
  speed_color: [255, 53, 53],
  oscillation_color: [16, 120, 94],
  show_standby_speed: true,
  show_oscillation_state: true,
  lock_standby: true,
};

test("custom IR: separate power actions agree on card, mini and overview", () => {
  for (const entity of [PLUG, RUN]) {
    for (const [run, key] of [["off", "fan_start"], ["on", "fan_stop"]]) {
      const h = sharedHass(run);
      const cfg = { ...customFan, entity };
      for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) {
        const el = mount(lib, tag, cfg, h);
        click(el, "power");
      }
      const overview = mount(lib, "climate-air-overview-card", { devices: [{ ...cfg, type: "fan" }] }, h);
      overview._toggleDevice(entity);
      assert.deepEqual(plain(h.calls), Array(3).fill(["script", "turn_on", { entity_id: "script." + key }]));
    }
  }
});

test("custom IR: missing state or malformed action pairs cannot toggle the plug", () => {
  for (const state of ["unknown", "unavailable", "off", "on"]) {
    const h = sharedHass(state);
    const cfg = state === "on" ? { ...customFan, running_entity: undefined } :
      state === "off" ? { ...customFan, ir: { power: { on: "script.start" } } } : customFan;
    click(mount(lib, "climate-air-fan-card", cfg, h), "power");
    mount(lib, "climate-air-overview-card", { devices: [{ ...cfg, type: "fan" }] }, h)._toggleDevice(PLUG);
    assert.deepEqual(h.calls, []);
  }
});

test("custom IR: an unpowered real plug is restored before the motor can receive a key", () => {
  const h = sharedHass("off");
  h.states[PLUG].state = "off";
  const el = mount(lib, "climate-air-fan-card", customFan, h);
  click(el, "power");
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0][0], "switch");
  assert.equal(h.calls[0][2].entity_id, PLUG);
  assert.doesNotMatch(html(el), /Stored speed · 2/);
});

test("custom IR: standby keeps the last step and blocks all keys except Power", () => {
  const h = sharedHass("off", "3", "off", 47);
  const el = mount(lib, "climate-air-fan-card", customFan, h);
  assert.match(html(el), /Stored speed · 3/);
  assert.match(html(el), /<fieldset class="ir-locked" disabled>/);
  assert.doesNotMatch(html(el), /class="seg on"|rgb\(255,53,53\)/);
  for (const action of ["ircorrect", "irstep", "iroscillate", "irmode", "irtimer", "irkey", "irspeed"]) click(el, action, "1");
  assert.deepEqual(h.calls, []);
  h.states[RUN] = { ...h.states[RUN], state: "on" };
  el.hass = { ...h };
  assert.doesNotMatch(html(el), /<fieldset/);
  click(el, "ircorrect", "1");
  assert.deepEqual(plain(h.calls), [["input_select", "select_option", { entity_id: LEVEL, option: "1" }]]);
});

test("custom IR: active speed and oscillation colours are independent and optional", () => {
  const h = sharedHass("on", "2", "on", 38);
  const el = mount(lib, "climate-air-fan-card", customFan, h);
  assert.match(html(el), /rgb\(255,53,53\)/);
  assert.match(html(el), /rgb\(16,120,94\)/);
  // The accent of the whole key and chip, outline and background included
  assert.match(html(el), /iroscillate\]\.on \{--ca-color:rgb\(16,120,94\)/);
  // Running, it is its speed, not a stored one
  assert.doesNotMatch(html(el), /Stored speed/);
  assert.match(html(el), /class="seg on" data-action="ircorrect" data-value="2"/);
  assert.match(html(el), /class="supp">Enabled/);
  assert.match(html(el), /38 W/);
  h.states[SWING] = { ...h.states[SWING], state: "off" };
  el.hass = { ...h };
  assert.doesNotMatch(html(el), /rgb\(16,120,94\)/);
  assert.match(html(el), /class="supp">Disabled/);
  h.states[SWING] = { ...h.states[SWING], state: "unavailable" };
  el.hass = { ...h };
  assert.match(html(el), /class="supp">Unknown/);
  const bare = mount(lib, "climate-air-fan-card", shared, h);
  assert.doesNotMatch(html(bare), /Stored speed|<fieldset|rgb\(255,53,53\)/);
});

test("custom IR: invalid RGB cannot inject styles and hidden watts remain a measurement", () => {
  const h = sharedHass("on", "2", "on", 37);
  for (const value of ["red;}body{", [0, -1, 0], [1, 2, 256], [0, "red;}body{", 1], [1.5, 2, 3], [1]]) {
    const cfg = { ...customFan, speed_color: value, oscillation_color: value, show_power: false, show_inactive_borders: false };
    const el = mount(lib, "climate-air-fan-card", cfg, h);
    assert.doesNotMatch(html(el), /red;\}body|37 W|ir-swing/);
    assert.match(html(el), /\.seg:not\(\.on\) \{border-color:transparent/);
    assert.equal(el._plugM.level, 2);
  }
  const measured = mount(lib, "climate-air-fan-card", { entity: PLUG, power_entity: POWER, show_power: false, power_speeds: [18, 37, 45] }, h);
  assert.equal(measured._plugM.level, 2);
  assert.doesNotMatch(html(measured), />37 W</);
});

test("custom IR: full and mini editors expose two colours and five switches only for plug fans", () => {
  for (const tag of ["climate-air-fan-card", "climate-air-fan-mini-card"]) {
    const ed = new (lib.customElements.get(tag + "-editor"))();
    ed.setConfig({ ...customFan, type: "custom:" + tag });
    ed.hass = sharedHass();
    const group = ed._form.schema.find((f) => f.name === "ir_options");
    assert.equal(group.flatten, true);
    assert.equal(group.schema.filter((f) => f.selector.color_rgb).length, 2);
    assert.equal(group.schema.filter((f) => f.selector.boolean).length, 5);
    for (const field of [group, ...group.schema]) assert.doesNotMatch(ed._form.computeLabel(field), /^ed_/);
    ed._valueChanged({ stopPropagation() {}, detail: { value: { ...ed._form.data, show_power: false } } });
    assert.deepEqual(plain(ed._config.ir), customFan.ir);
    assert.equal(ed._config.show_power, false);
    assert.equal(ed._config.show_inactive_borders, undefined);
    ed.setConfig({ entity: "fan.bedroom_fan_fan" });
    assert.ok(!ed._form.schema.some((f) => f.name === "ir_options"));
  }
});

test("custom IR: overview forwards the options and hiding watts preserves the speed", () => {
  const h = sharedHass("on", "2", "off", 38);
  const cfg = { ...customFan, type: "fan", show_power: false, show_inactive_borders: false };
  const ov = mount(lib, "climate-air-overview-card", { devices: [cfg], zoom: false }, h);
  const tile = ov._items.find((x) => x.id === PLUG);
  assert.match(tile.text, /2\/3/);
  assert.doesNotMatch(tile.text, /38 W/);
  ov._tap(PLUG);
  const expanded = ov.shadowRoot.querySelector(".panel").children[0];
  for (const key of ["speed_color", "oscillation_color", "show_inactive_borders",
    "show_standby_speed", "show_oscillation_state", "lock_standby", "show_power"]) {
    assert.deepEqual(plain(expanded._config[key]), cfg[key]);
  }
});

test("custom IR: script payload and explicit power_off plug policy", () => {
  for (const [run, key] of [["off", "start"], ["on", "stop"]]) {
    const h = sharedHass(run);
    const cmd = (key) => ({ action: "script.ir_fan_command", data: { key } });
    const cfg = { ...customFan, ir: { power: { on: cmd("start"), off: cmd("stop") } } };
    click(mount(lib, "climate-air-fan-card", cfg, h), "power");
    assert.deepEqual(plain(h.calls), [["script", "ir_fan_command", { key }]]);
    click(mount(lib, "climate-air-fan-card", { ...cfg, power_off: "plug" }, h), "power");
    assert.deepEqual(plain(h.calls[1]), run === "on" ? ["switch", "turn_off", { entity_id: PLUG }] : plain(h.calls[0]));
  }
});

test("custom IR: a bare on / off read as true / false by YAML still sends the right key", () => {
  const { on, off } = customFan.ir.power;
  for (const state of ["on", "off"]) {
    const calls = [customFan.ir.power, { true: on, false: off }].map((power) => {
      const h = sharedHass(state);
      click(mount(lib, "climate-air-fan-card", { ...customFan, ir: { ...customFan.ir, power } }, h), "power");
      return plain(h.calls);
    });
    assert.equal(calls[0].length, 1);
    assert.deepEqual(calls[1], calls[0]);
  }
});
