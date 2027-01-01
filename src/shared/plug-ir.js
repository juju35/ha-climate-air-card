// ── Plug and infrared fans ───────────────────────────────────────────────────
// A fan with no fan entity of its own: plugged into a smart plug (its `entity` is the plug's switch, an input_boolean
// or a light), its state read from the plug's power — off (plug off), standby (plug on, the fan stopped) or running
// (above `power_threshold`), unknown (plug on, no fresh reading), plug on (no power sensor: nothing tells the motor
// turns), its speed estimated from `power_speeds` — and driven over infrared by the actions of its
// `ir:` block (a Broadlink remote, a Zigbee IR blaster such as the Tuya ZS06 or the Moes UFO-R11, a script…).
import { caF } from "./illustrated-header.js";
import { caUnavailable } from "./i18n-helpers.js";
import { caPowerW } from "./heat-pumps.js";

// The domains a plug fan's entity may have.
export const CA_PLUG_DOMAINS = ["switch", "input_boolean", "light"];
export const caIsPlug = (id) => CA_PLUG_DOMAINS.includes(String(id || "").split(".")[0]);
// The options of a plug fan, handed by the overview to the card it unfolds.
export const CA_PLUG_KEYS = [
  "power_entity", "power_threshold", "power_max_age", "power_speeds", "running_entity", "speed_entity", "ir", "oscillate_entity", "mode_entity", "power_off",
  "speed_color", "oscillation_color", "show_inactive_borders", "show_stored_speed", "show_standby_speed", "show_oscillation_state", "lock_standby", "show_power",
];
// The running threshold (W) of a plug fan with no `power_speeds` nor `power_threshold`: above a plug's own draw.
export const CA_PLUG_THRESHOLD = 3;

// The draw of each speed (`power_speeds`, W), lowest first; null without at least one number.
export const caPowerSpeeds = (list) => {
  const speeds = (Array.isArray(list) ? list : [])
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return speeds.length ? speeds : null;
};

// The power above which the fan runs: `power_threshold`, else half the lowest speed's draw, else CA_PLUG_THRESHOLD.
export const caPlugThreshold = (threshold, speeds) => {
  const t = Number(threshold);
  if (threshold !== "" && threshold != null && Number.isFinite(t)) return t;
  return speeds ? speeds[0] / 2 : CA_PLUG_THRESHOLD;
};

// The speed (1 to the number of speeds) whose draw is the nearest to `watts`: the bands meet halfway between speeds.
export function caPowerLevel(watts, speeds) {
  let level = 1;
  for (let i = 1; i < speeds.length; i++) if (watts >= (speeds[i - 1] + speeds[i]) / 2) level = i + 1;
  return level;
}

// The state of a plug fan: "off" (plug off), "standby" (plug on, drawing less than the threshold) or "on" (running),
// and its speed from its draw (`level`, 0 when unknown). With the plug on and no valid reading: "unknown" when the fan
// has a power sensor (`metered`, the default), else "plug_on" — Home Assistant can only tell the plug is on, not that
// the motor turns; neither is drawn running.
export function caPlugState(on, watts, threshold, speeds, metered = true) {
  if (!on) return { state: "off", running: false, level: 0 };
  if (watts == null) return { state: metered ? "unknown" : "plug_on", running: false, level: 0 };
  if (watts < threshold) return { state: "standby", running: false, level: 0 };
  return { state: "on", running: true, level: speeds ? caPowerLevel(watts, speeds) : 0 };
}

// The services an action object may name without a target (anything else with a dot alone is an entity).
export const CA_IR_SERVICES = /\.(press|turn_on|turn_off|toggle|trigger|send_command|learn_command|set_value|select_option|issue_zigbee_cluster_command|publish)$/;

// An IR action as the service call it makes: [domain, service, data], or null.
// - a string is an entity: a button (or input_button) is pressed, an automation triggered, anything else (a script,
//   a scene) turned on — `button.fan_speed_1`, `script.fan_oscillate`;
// - an object is a service call: `{ action: remote.send_command, target: { entity_id: remote.broadlink },
//   data: { device: fan, command: speed_1 } }`, or Zigbee2MQTT's `{ action: text.set_value, target: { entity_id:
//   text.ir_blaster_ir_code_to_send }, data: { value: <code> } }`; `service` is taken for `action`. An action with
//   neither target nor data that names no service (`{ action: script.fan_up }`) is that entity.
export function caIrCall(spec) {
  if (typeof spec === "string") {
    const id = spec.trim();
    if (!/^\w+\.\w+$/.test(id)) return null;
    const domain = id.split(".")[0];
    const service = domain === "button" || domain === "input_button" ? "press" : domain === "automation" ? "trigger" : "turn_on";
    return [domain, service, { entity_id: id }];
  }
  if (!spec || typeof spec !== "object") return null;
  const act = spec.action ?? spec.service ?? spec.perform_action;
  if (typeof act !== "string" || !/^\w+\.\w+$/.test(act.trim())) return spec.entity ? caIrCall(spec.entity) : null;
  const data = spec.data ?? spec.service_data;
  if (!spec.target && !data && !CA_IR_SERVICES.test(act.trim())) return caIrCall(act);
  const [domain, service] = act.trim().split(".");
  return [domain, service, { ...(spec.target || {}), ...(data || {}) }];
}

// The modes of an `ir:` block (`modes: { normal: <action>, natural: <action> }`), in their order.
export const caIrModes = (ir) => (ir?.modes && typeof ir.modes === "object" && !Array.isArray(ir.modes) ? Object.keys(ir.modes) : []);

// The free buttons of an `ir:` block: [{ name, icon, action }], each with an action that makes a call.
export const caIrButtons = (ir) => (Array.isArray(ir?.buttons) ? ir.buttons.filter((b) => b && typeof b === "object") : []);

// A free button's call: `action` an entity (`action: button.fan_light`), a service with its `target` / `data`
// beside it (`action: remote.send_command`, `data: …`), or an action object of its own.
export const caIrButtonCall = (b) =>
  caIrCall(typeof b.action === "string" && !b.target && !b.data ? b.action : b.action && typeof b.action === "object" ? b.action : b);

// The oscillation key: one toggle action, or an `{ on, off }` pair sending the one that changes it.
export const caIrOscillate = (o, on) => (o && typeof o === "object" && !o.action && !o.service && (o.on || o.off) ? (on ? o.off : o.on) : o);

// What an IR fan is assumed to do (oscillation, mode, speed), by entity: infrared tells nothing back, so the card
// keeps what it sent while the page lives, shared by every card of that fan (full, mini, the overview's).
export const CA_IR_STATE = new Map();
export const caIrState = (id) => {
  if (!CA_IR_STATE.has(id)) CA_IR_STATE.set(id, {});
  return CA_IR_STATE.get(id);
};

// How long a reading taken just before the plug's switch still counts as taken after it (ms): the plug's state and
// its power often come in one report (Zigbee2MQTT), the power entity written a few milliseconds first.
export const CA_PLUG_GRACE = 2000;

// A duration in seconds: a number (seconds), "HH:MM:SS" / "MM:SS", or Home Assistant's duration object ({ hours,
// minutes, seconds… }); null when unset, invalid or not above zero.
export function caDurationS(v) {
  let s = null;
  if (typeof v === "number") s = v;
  else if (typeof v === "string" && v.trim() !== "") {
    const parts = v.trim().split(":").map(Number);
    if (parts.length <= 3 && parts.every(Number.isFinite)) s = parts.reduce((acc, n) => acc * 60 + n, 0);
  } else if (v && typeof v === "object") {
    const n = (k) => Number(v[k] || 0);
    s = n("days") * 86400 + n("hours") * 3600 + n("minutes") * 60 + n("seconds") + n("milliseconds") / 1000;
  }
  return Number.isFinite(s) && s > 0 ? s : null;
}

// When a state was last read (ms): its `last_reported` when the frontend has it, else `last_updated`; NaN unknown.
export const caReadAt = (st) => Date.parse(st?.last_reported || st?.last_updated || st?.last_changed || "");

// Whether a power reading is stale: taken before the plug's last switch (`plugSt.last_changed`, beyond CA_PLUG_GRACE),
// or older than `maxAge` (s). `expires`: when a fresh reading turns stale by its age (ms), else null. Unknown times
// count as fresh.
export function caPlugReading(pst, plugSt, maxAge, now = Date.now()) {
  const at = caReadAt(pst);
  if (!Number.isFinite(at)) return { stale: false, expires: null };
  const changed = Date.parse(plugSt?.last_changed || "");
  if (Number.isFinite(changed) && at < changed - CA_PLUG_GRACE) return { stale: true, expires: null };
  if (maxAge == null) return { stale: false, expires: null };
  const expires = at + maxAge * 1000;
  return now > expires ? { stale: true, expires: null } : { stale: false, expires };
}

// The `ir:` block of a plug fan's options, or {}.
export const caIrBlock = (c) => (c?.ir && typeof c.ir === "object" && !Array.isArray(c.ir) ? c.ir : {});

// An optional shared memory for one-way IR remotes. A queued Home Assistant script
// owns the command and its state change, including commands from outside the card.
// Only numbered input_select options are speeds. A missing helper is never a watt reading.
export function caIrLevels(states, entity) {
  const options = states[entity]?.attributes?.options;
  return Array.isArray(options) && options.length >= 2 && options.every((v, i) => v === String(i + 1)) ? options : [];
}

export function caIrRunning(plugOn, value) {
  const state = !plugOn ? "off" : value === "on" ? "on" : value === "off" ? "standby" : "unknown";
  return { state, running: state === "on", level: 0 };
}

// What a plug fan does, shared by its card and its overview tile: `states` (hass.states), `id` its plug, `c` its
// options, `powerId` the power sensor found on the plug's device (`power_entity` wins). The power is read in watts
// whatever the sensor's unit (kW scaled up). A stale reading (before the plug's last switch, or older than
// `power_max_age`, see caPlugReading) can no longer tell the fan runs: at or above the threshold it is dropped (the fan
// is unknown, `stale`), below it it still tells standby — a plug switched on whose power stays at 0 W sends no new
// state, and its fan on standby would otherwise never be told. `expires`: when the reading shown turns stale by its
// age (ms), for the card to redraw then. Its plug cut, the fan forgets its assumed speed, mode and oscillation
// (those a helper entity keeps excepted). With speed keys (`ir.speeds`), their number is the number of speeds and the
// speed read from the power is held under it (`mismatch` tells `power_speeds` of another length).
export function caPlugFan(states, id, c, powerId, now = Date.now()) {
  const ir = caIrBlock(c);
  // For an IR-only fan the running helper itself may stand in for the plug.
  const plugOn = c.running_entity === id || states[id]?.state === "on";
  const pw = c.power_entity || powerId;
  const pst = pw ? states[pw] : undefined;
  const raw = caUnavailable(pst) ? null : caPowerW(pst);
  const speeds = c.running_entity || c.speed_entity ? null : caPowerSpeeds(c.power_speeds);
  const threshold = caPlugThreshold(c.power_threshold, speeds);
  const fresh = plugOn && raw != null ? caPlugReading(pst, states[id], caDurationS(c.power_max_age), now) : { stale: false, expires: null };
  const stale = fresh.stale && raw >= threshold;
  const watts = stale ? null : raw;
  const ps = c.running_entity ? caIrRunning(plugOn, states[c.running_entity]?.state) : caPlugState(plugOn, watts, threshold, speeds, !!pw);
  const mem = caIrState(id);
  if (!plugOn) {
    if (!c.oscillate_entity) mem.osc = false;
    if (!c.mode_entity) mem.mode = undefined;
    mem.speed = 0;
  }
  const irSpeeds = Array.isArray(ir.speeds) ? ir.speeds : [];
  const keys = irSpeeds.length >= 2;
  const levels = c.speed_entity ? caIrLevels(states, c.speed_entity) : [];
  const count = keys ? irSpeeds.length : c.speed_entity ? levels.length : speeds?.length || irSpeeds.length;
  const estimated = ps.level ? Math.min(ps.level, count) : 0;
  const remembered = c.speed_entity ? levels.indexOf(states[c.speed_entity]?.state) + 1 : 0;
  const last = c.speed_entity ? (remembered <= count ? remembered : 0) : Math.min(mem.speed || 0, irSpeeds.length);
  const level = estimated || (ps.running ? last : 0);
  const oscOn = !!ir.oscillate && (c.oscillate_entity ? states[c.oscillate_entity]?.state === "on" : !!mem.osc);
  const modes = caIrModes(ir);
  const modeSt = c.mode_entity ? states[c.mode_entity] : undefined;
  const mode = modeSt && !caUnavailable(modeSt) ? modeSt.state : mem.mode;
  return {
    ir,
    pw,
    plugOn,
    watts,
    // The plug on, its power sensor reading nothing (unavailable, unknown) or a stale reading at or above the threshold.
    noReading: plugOn && !!pw && watts == null,
    stale,
    expires: plugOn && raw != null && !stale && raw >= threshold ? fresh.expires : null,
    speeds,
    ps,
    irSpeeds,
    count,
    level,
    estimated: !!estimated,
    oscOn,
    modes,
    mode: modes.includes(mode) ? mode : null,
    mismatch: !!(keys && speeds && speeds.length !== irSpeeds.length),
  };
}

// The calls of a plug fan's power button (the card's, the overview tile's) with `ir.power`, the IR key first; null
// when the plug is just toggled. A plug that is off is turned on (the fan, unpowered, could not receive a key); a plug
// on sends the fan's own power key and stays on (the fan goes to standby), unless `power_off: plug` turns a running
// fan off by its plug. An input_boolean standing for the fan always sends the key and follows it.
export function caPlugPowerCalls(id, c, plugOn, running, states) {
  const ir = caIrBlock(c);
  if (!ir.power) return null;
  // A pair needs an explicit running helper. Never guess which command to send
  // from a watt reading, or let a partial pair fall through to a relay toggle.
  const power = ir.power;
  // A dashboard written in YAML files reads a bare `on` as `true`.
  if (typeof power === "object" && ["on", "off", "true", "false"].some((k) => k in power)) {
    const start = caIrCall(power.on ?? power.true);
    const stop = caIrCall(power.off ?? power.false);
    const helper = states?.[c.running_entity]?.state;
    if (!start || !stop || typeof c.running_entity !== "string" || !c.running_entity.startsWith("input_boolean.") || !["on", "off"].includes(helper)) return [];
    if (!id.startsWith("input_boolean.")) {
      if (!["on", "off"].includes(states[id]?.state)) return [];
      if (states[id].state === "off" || (helper === "on" && c.power_off === "plug")) return null;
    }
    return [helper === "on" ? stop : start];
  }
  // A shared script is the only writer when the running helper is also the card's entity.
  const key = caIrCall(ir.power);
  if (c.running_entity === id) return key ? [key] : [];
  const tracker = id.startsWith("input_boolean.");
  if (!tracker && (!plugOn || (running && c.power_off === "plug"))) return null;
  return [...(key ? [key] : []), ...(tracker ? [["input_boolean", "toggle", { entity_id: id }]] : [])];
}

// The smart plug on the wall at `x` (in the 80-high room), its cord down to the fan's foot at `footX`, its LED green
// while it is on.
export const caPlugArt = (x, footX, on) =>
  `<g class="b-plugw${on ? " plug-on" : ""}"><path class="b-cord" d="M${caF(x + 4.5)} 67C${caF(x + 4)} 76 ${caF(footX + 14)} 74 ${caF(footX + 6)} 79.4"/>` +
  `<rect class="b-plate" x="${caF(x - 1.5)}" y="53.5" width="12" height="14" rx="2.2"/>` +
  `<rect class="b-plug" x="${caF(x)}" y="55" width="9" height="11" rx="2.6"/>` +
  `<circle class="b-pglow" cx="${caF(x + 4.5)}" cy="58.2" r="2.4"/><circle class="b-pled" cx="${caF(x + 4.5)}" cy="58.2" r="1.1"/></g>`;

// The IR blaster (a round puck, Moes UFO-R11 / Tuya ZS06 style) on a small shelf on the left of the room. Each key
// sent (`tx`, a count) plays its LED and its waves towards the fan once: the class swaps between two animations so
// that a key pressed again starts them over.
export const caIrBlasterArt = (tx) =>
  `<g class="b-ir${tx ? ` tx tx-${tx % 2 ? "a" : "b"}` : ""}"><rect class="b-shelf" x="54" y="50" width="26" height="2.4" rx="1"/>` +
  '<ellipse class="b-puck" cx="67" cy="47.6" rx="7.5" ry="2.6"/><path class="b-puck" d="M59.5 47.6V45.4A7.5 2.6 0 0 1 74.5 45.4V47.6Z"/>' +
  '<ellipse class="b-dome" cx="67" cy="45.2" rx="5.6" ry="1.9"/><circle class="b-irled" cx="67" cy="44.6" r=".8"/>' +
  '<g class="irw"><path d="M77 42q2.2 2.6 0 5.2"/><path d="M80 40.4q3.4 4.2 0 8.4"/><path d="M83 38.8q4.6 5.8 0 11.6"/></g></g>';

// The plug and the blaster (no CSS filter on SVG shapes: WebKit does not draw it; the LED's glow is a circle).
export const CA_PLUG_IR_STYLES = `
  .b-plate { fill: #f7f3ec; stroke: #e0d6c6; stroke-width: .6; } .night .b-plate { fill: #3a342e; stroke: #4c443c; }
  .b-plug { fill: #ffffff; stroke: #c9ced4; stroke-width: .7; } .night .b-plug { fill: #d5dade; stroke: #8b939b; }
  .b-pled { fill: #9aa5b1; transition: fill .3s; } .plug-on .b-pled { fill: #34c759; }
  .b-pglow { fill: #34c759; opacity: 0; transition: opacity .3s; } .plug-on .b-pglow { opacity: .35; }
  .b-cord { fill: none; stroke: #9aa5b1; stroke-width: 1.1; stroke-linecap: round; } .night .b-cord { stroke: #6b7580; }
  .b-shelf { fill: #c99a6b; } .night .b-shelf { fill: #5a4636; }
  .b-puck { fill: #f4f6f8; stroke: #c3cad2; stroke-width: .5; } .night .b-puck { fill: #cfd5db; }
  .b-dome { fill: #2c333b; } .b-irled { fill: #5b6672; }
  .irw path { fill: none; stroke: #ff6b63; stroke-width: 1.1; stroke-linecap: round; opacity: 0; }
  .b-ir.tx-a .b-irled { animation: ca-irled-a 1.2s ease-out 1 both; }
  .b-ir.tx-b .b-irled { animation: ca-irled-b 1.2s ease-out 1 both; }
  .b-ir.tx-a .irw path { animation: ca-ir-a 1.2s ease-out 1 both; }
  .b-ir.tx-b .irw path { animation: ca-ir-b 1.2s ease-out 1 both; }
  .b-ir.tx .irw path:nth-child(2) { animation-delay: .12s; } .b-ir.tx .irw path:nth-child(3) { animation-delay: .24s; }
  @keyframes ca-ir-a { 0% { opacity: 0; transform: translateX(0); } 30% { opacity: .95; } 100% { opacity: 0; transform: translateX(4px); } }
  @keyframes ca-ir-b { 0% { opacity: 0; transform: translateX(0); } 30% { opacity: .95; } 100% { opacity: 0; transform: translateX(4px); } }
  @keyframes ca-irled-a { 0%, 55% { fill: #ff5a52; } 100% { fill: #5b6672; } }
  @keyframes ca-irled-b { 0%, 55% { fill: #ff5a52; } 100% { fill: #5b6672; } }
`;
