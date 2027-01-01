/*
 * climate-air-fan-card and its mini card: a fan (a fan entity) with its speed, oscillation, presets and options; or a
 * fan on a smart plug (its `entity` the plug's switch), read from the plug's power and driven over infrared (`ir:`).
 */

const CA_FAN_SPOKES = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const p = (r) => `${(40 + r * Math.cos(a)).toFixed(2)} ${(32 + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(7)}L${p(25.5)}`;
}).join("");

// Front view of a standing fan: the blades turn faster with the speed, the head swings while oscillating and the
// breeze lines pulse (in gusts in a natural wind preset).
const CA_FAN_ART =
  '<svg viewBox="0 0 80 94" aria-hidden="true"><defs>' +
  '<linearGradient id="ca-fp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfd5dc"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#c3cad2"/></linearGradient>' +
  '<linearGradient id="ca-fb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3f2fd"/><stop offset="1" stop-color="#90c4ee"/></linearGradient>' +
  '<radialGradient id="ca-ff" cx=".5" cy=".5" r=".5"><stop offset="0" class="c-stop" stop-opacity=".5"/><stop offset="1" class="c-stop" stop-opacity="0"/></radialGradient></defs>' +
  '<ellipse class="floor" cx="40" cy="90" rx="24" ry="3.5" fill="url(#ca-ff)"/>' +
  '<ellipse cx="40" cy="87" rx="17" ry="4.2" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width="1"/>' +
  '<rect x="37.5" y="54" width="5" height="33" rx="2" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width=".8"/>' +
  '<g class="head">' +
  '<g class="wind"><path d="M7 22q-4 4 0 8"/><path d="M4 32q-4 4 0 8" /><path d="M7 42q-4 4 0 8"/>' +
  '<path d="M73 22q4 4 0 8"/><path d="M76 32q4 4 0 8"/><path d="M73 42q4 4 0 8"/></g>' +
  '<rect x="35" y="52" width="10" height="6" rx="2.5" fill="#c3cad2"/>' +
  '<circle cx="40" cy="32" r="26" fill="#eef2f6" fill-opacity=".35" stroke="#aab3bd" stroke-width="1.6"/>' +
  '<g class="blades" fill="url(#ca-fb)">' +
  [0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a} 40 32)" d="M40 32C43 22 50 13 57 16C61 22 52 30 40 32Z"/>`).join("") +
  "</g>" +
  `<path d="${CA_FAN_SPOKES}" stroke="#aab3bd" stroke-opacity=".7" stroke-width=".6" fill="none"/>` +
  '<circle cx="40" cy="32" r="18" fill="none" stroke="#aab3bd" stroke-opacity=".55" stroke-width=".6"/>' +
  '<circle cx="40" cy="32" r="5.5" fill="#f4f6f8" stroke="#aab3bd" stroke-width="1"/><circle class="led" cx="40" cy="32" r="1.8"/>' +
  "</g></svg>";

// A circulator fan (SwitchBot Circulator Fan, Battery Circulator Fan…): a compact round head with a deep grille of
// concentric rings, held by a yoke on a short stem and a round base. The blades turn behind the grille with the speed,
// the head swings while oscillating and the breeze pulses, like the standing fan (same centre, same classes).
// `standing`: the Standing Circulator Fan — a smaller head on a tall telescopic pole.
const caCirculatorArt = (standing) => {
  // Head radius, and the blades / rings scaled to it around the centre (40, 32) the animations turn on.
  const r = standing ? 17 : 25;
  const k = r / 25;
  const yoke = r + 3;
  const scale = k === 1 ? "" : ` translate(40 32) scale(${k}) translate(-40 -32)`;
  const blade = (a) => `<path transform="rotate(${a} 40 32)${scale}" d="M40 32C42.5 24 48 17 54 19.5C57 24.5 50 30.5 40 32Z"/>`;
  const rings = [8, 13, 18, 23].map((ring) => `<circle cx="40" cy="32" r="${ring * k}"/>`).join("");
  const neck = 32 + yoke;
  const stem = standing
    ? // The telescopic pole: two tubes, the thinner one out of the thicker, and its collar.
      `<rect x="38" y="${neck}" width="4" height="${70 - neck}" rx="1.6" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width=".7"/>` +
      '<rect x="36.6" y="68" width="6.8" height="17" rx="2.4" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width=".8"/>' +
      '<rect x="36" y="67" width="8" height="3" rx="1.2" fill="#c3cad2"/>'
    : '<rect x="37" y="62" width="6" height="23" rx="2.5" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width=".8"/>';
  return (
    '<svg viewBox="0 0 80 94" aria-hidden="true"><defs>' +
    '<linearGradient id="ca-fp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfd5dc"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#c3cad2"/></linearGradient>' +
    '<linearGradient id="ca-fb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3f2fd"/><stop offset="1" stop-color="#90c4ee"/></linearGradient>' +
    '<radialGradient id="ca-ff" cx=".5" cy=".5" r=".5"><stop offset="0" class="c-stop" stop-opacity=".5"/><stop offset="1" class="c-stop" stop-opacity="0"/></radialGradient></defs>' +
    '<ellipse class="floor" cx="40" cy="90" rx="24" ry="3.5" fill="url(#ca-ff)"/>' +
    '<path d="M22 87.5A18 4.5 0 0 0 58 87.5V84.5H22Z" fill="#c3cad2"/>' +
    '<ellipse cx="40" cy="84.5" rx="18" ry="4.5" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width="1"/>' +
    stem +
    '<circle class="led" cx="40" cy="80" r="1.3"/>' +
    '<g class="head">' +
    '<g class="wind"><path d="M7 22q-4 4 0 8"/><path d="M4 32q-4 4 0 8" /><path d="M7 42q-4 4 0 8"/>' +
    '<path d="M73 22q4 4 0 8"/><path d="M76 32q4 4 0 8"/><path d="M73 42q4 4 0 8"/></g>' +
    `<path d="M${40 - yoke} 32A${yoke} ${yoke} 0 0 0 ${40 + yoke} 32" fill="none" stroke="url(#ca-fp)" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M${40 - yoke} 32A${yoke} ${yoke} 0 0 0 ${40 + yoke} 32" fill="none" stroke="#aab3bd" stroke-width=".7"/>` +
    `<rect x="36" y="${neck - 2}" width="8" height="6" rx="2" fill="#c3cad2"/>` +
    `<circle cx="40" cy="32" r="${r}" fill="#f4f6f8" stroke="#aab3bd" stroke-width="1.6"/>` +
    `<circle cx="40" cy="32" r="${r - 1.5}" fill="#e3e8ee"/>` +
    `<g class="blades" fill="url(#ca-fb)">${[0, 72, 144, 216, 288].map(blade).join("")}</g>` +
    `<g fill="none" stroke="#9aa5b1" stroke-opacity=".75" stroke-width=".7">${rings}</g>` +
    `<circle cx="40" cy="32" r="${r}" fill="none" stroke="#aab3bd" stroke-width="2.2"/>` +
    `<circle cx="40" cy="32" r="${4.6 * Math.max(k, 0.8)}" fill="#f4f6f8" stroke="#aab3bd" stroke-width="1"/>` +
    "</g></svg>"
  );
};
const CA_CIRCULATOR_ART = caCirculatorArt(false);
const CA_STANDING_CIRCULATOR_ART = caCirculatorArt(true);

// A ceiling fan seen from the room: its canopy and downrod, four wooden blades in perspective that turn with the speed
// (the other way when reversed), and its light under the motor, glowing while it is on.
const CA_CEILING_FAN_ART =
  '<svg viewBox="0 0 100 68" aria-hidden="true"><defs>' +
  '<linearGradient id="ca-cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0956b"/><stop offset="1" stop-color="#7f5539"/></linearGradient>' +
  '<linearGradient id="ca-cm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9c1ca"/><stop offset=".45" stop-color="#f4f6f8"/><stop offset="1" stop-color="#a9b2bc"/></linearGradient>' +
  '<radialGradient id="ca-cl" cx=".5" cy=".1" r=".9"><stop offset="0" stop-color="#ffe8a3" stop-opacity=".8"/><stop offset="1" stop-color="#ffe8a3" stop-opacity="0"/></radialGradient></defs>' +
  '<path class="glow" d="M43 46L18 68H82L57 46Z" fill="url(#ca-cl)"/>' +
  '<rect x="40" y="0" width="20" height="3.4" rx="1.4" fill="url(#ca-cm)" stroke="#aab3bd" stroke-width=".5"/>' +
  '<rect x="48.3" y="3" width="3.4" height="21" fill="url(#ca-cm)" stroke="#aab3bd" stroke-width=".4"/>' +
  '<rect x="46" y="22.5" width="8" height="3" rx="1.2" fill="#aab3bd"/>' +
  '<g transform="translate(50 32) scale(1 .3)"><g class="blades">' +
  [45, 135, 225, 315]
    .map((a) => `<path transform="rotate(${a})" d="M9 -6C20 -13 38 -15 47 -11C51 -5 51 5 47 11C38 15 20 13 9 6Z" fill="url(#ca-cw)" stroke="#5d4037" stroke-width="1.1"/>`)
    .join("") +
  "</g></g>" +
  '<rect x="35" y="24.5" width="30" height="15" rx="7.5" fill="url(#ca-cm)" stroke="#9aa5b1" stroke-width=".7"/>' +
  '<rect x="38" y="26.4" width="24" height="3" rx="1.5" fill="#fff" opacity=".75"/>' +
  '<path d="M35.8 35.4h28.4" stroke="#9aa5b1" stroke-width=".6"/>' +
  '<path class="lamp" d="M41 39.5h18l-2.8 6.6a6 6 0 0 1-12.4 0Z" stroke="#ced4da" stroke-width=".7"/>' +
  '<circle class="led" cx="50" cy="31" r="1"/>' +
  "</svg>";

// A tower fan (Midea's and others'): a tall column on a round foot, the air out of its front slot where the cross-flow
// drum turns (its bars scroll faster with the speed), the breeze on either side; the column swings while oscillating.
const CA_TOWER_FAN_ART =
  '<svg viewBox="0 0 80 94" aria-hidden="true"><defs>' +
  '<linearGradient id="ca-fp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfd5dc"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#c3cad2"/></linearGradient>' +
  '<radialGradient id="ca-ff" cx=".5" cy=".5" r=".5"><stop offset="0" class="c-stop" stop-opacity=".5"/><stop offset="1" class="c-stop" stop-opacity="0"/></radialGradient>' +
  '<clipPath id="ca-ts"><rect x="35" y="21" width="10" height="55" rx="3"/></clipPath></defs>' +
  '<ellipse class="floor" cx="40" cy="90" rx="22" ry="3.5" fill="url(#ca-ff)"/>' +
  '<path d="M25 87.5A15 4 0 0 0 55 87.5V85H25Z" fill="#c3cad2"/>' +
  '<ellipse cx="40" cy="85" rx="15" ry="4" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width="1"/>' +
  '<g class="head">' +
  '<g class="wind"><path d="M27 28q-4 4 0 8"/><path d="M24 44q-4 4 0 8"/><path d="M27 60q-4 4 0 8"/>' +
  '<path d="M53 28q4 4 0 8"/><path d="M56 44q4 4 0 8"/><path d="M53 60q4 4 0 8"/></g>' +
  '<rect x="30" y="7" width="20" height="78" rx="9" fill="url(#ca-fp)" stroke="#aab3bd" stroke-width="1.2"/>' +
  '<rect x="33.5" y="10.5" width="13" height="7" rx="3" fill="#3a434e"/><circle class="led" cx="40" cy="14" r="1.4"/>' +
  '<rect x="35" y="21" width="10" height="55" rx="3" fill="#3a434e"/>' +
  `<g clip-path="url(#ca-ts)"><g class="drum" fill="#8b96a3">${Array.from({ length: 21 }, (_, i) => `<rect x="35.5" y="${18 + i * 3}" width="9" height="1.3" rx=".6"/>`).join("")}</g></g>` +
  '<path d="M37.5 21V76M40 21V76M42.5 21V76" stroke="#c3cad2" stroke-width=".55" opacity=".8"/>' +
  '<rect x="35" y="21" width="10" height="55" rx="3" fill="none" stroke="#aab3bd" stroke-width=".8"/>' +
  "</g></svg>";

// A ceiling fan says so in its name or model, or comes from a ceiling fan maker (Hunter, Big Ass Fans, Lucci Air,
// Minka, Casablanca, Fanimation, Westinghouse, Bond / Olibra, Modern Forms); anything else is the standing fan.
const CA_CEILING_FAN_RE =
  /(ceiling|plafond|plafonnier|decken|techo|soffitto|plafon|sufit|teto|tavan|потол|стел|stropn|griesti|οροφ|\bhunter\b|big ?ass|haiku|\bbaf\b|lucci|\bminka|casablanca|fanimation|westinghouse|\bbond\b|olibra|modern ?forms)/i;

// A circulator says so in its name or model (SwitchBot Circulator Fan, Battery Circulator Fan, Vornado…).
// The device, not « circulation »: circulator, Zirkulator, circolatore, circulateur, circulador.
const CA_CIRCULATOR_RE = /(circulator|zirkulator|circolatore|circulateur|circulador|vornado)/i;
// A circulator on a pole: SwitchBot's Standing Circulator Fan (« Standing Fan » for its integrations), or a name with
// both words.
const CA_STANDING_CIRCULATOR_RE = /(switch\s?bot|wonderlabs).*standing fan|standing fan.*(switch\s?bot|wonderlabs)|standing circulator|circulator.*(floor|pole|stand)/i;

// A tower fan says so: tower, colonne, Turm / Säule, torre, toren, kolumna…
const CA_TOWER_FAN_RE = /(tower|colonne|turmventilator|s[äa]ulenventilator|\btorre\b|torenventilator|kolumnow|wie[żz]ow|sloupov)/i;

CA_ART.fan = {
  variants: ["fan", "ceiling", "circulator", "circulator_standing", "tower_fan"],
  guess: (text) =>
    CA_CEILING_FAN_RE.test(text)
      ? "ceiling"
      : CA_STANDING_CIRCULATOR_RE.test(text)
        ? "circulator_standing"
        : CA_CIRCULATOR_RE.test(text)
          ? "circulator"
          : CA_TOWER_FAN_RE.test(text)
            ? "tower_fan"
            : "fan",
  render: (variant, s) => ({
    svg:
      variant === "ceiling"
        ? CA_CEILING_FAN_ART
        : variant === "circulator"
          ? CA_CIRCULATOR_ART
          : variant === "circulator_standing"
            ? CA_STANDING_CIRCULATOR_ART
            : variant === "tower_fan"
              ? CA_TOWER_FAN_ART
              : CA_FAN_ART,
    cls: [
      variant === "ceiling" ? "ceiling" : variant === "tower_fan" ? "tower" : "",
      s.running && s.osc ? "osc" : "",
      s.running && s.natural ? "natural" : "",
      s.running && s.reverse ? "reverse" : "",
      s.lit ? "lit" : "",
    ],
    style: `--ca-spin:${caSpin(s.pct)}s`,
  }),
  styles: `
    .k-fan.ceiling .blades { stroke: none; transform-box: fill-box; transform-origin: center; }
    .k-fan.ceiling .lamp { fill: #f1f3f5; transition: fill .4s; }
    .k-fan.ceiling .glow { opacity: 0; transition: opacity .6s; }
    .k-fan.ceiling.lit .lamp { fill: #fff3bf; }
    .k-fan.ceiling.lit .glow { opacity: 1; }
    .k-fan.running.reverse .blades { animation-direction: reverse; }
    .k-fan.tower .drum { transform-box: view-box; }
    .k-fan.tower .head { transform-origin: 40px 46px; }
    .k-fan.running.tower .drum { animation: ca-drum calc(var(--ca-spin, 1s) / 2) linear infinite; }
    @keyframes ca-drum { from { transform: translateY(0); } to { transform: translateY(3px); } }
    .k-fan .blades { stroke: #7fb2dd; stroke-width: .5; transform-box: view-box; transform-origin: 40px 32px; }
    .k-fan .head { transform-box: view-box; transform-origin: 40px 32px; }
    .k-fan .wind { fill: none; stroke: var(--ca-color); stroke-width: 1.6; stroke-linecap: round; }
    .k-fan .wind path { opacity: 0; transform-box: fill-box; transform-origin: center; }
    .k-fan .led { fill: #9aa5b1; }
    .k-fan .c-stop { stop-color: var(--ca-color); }
    .k-fan .floor { opacity: 0; transition: opacity .6s; }
    .k-fan.running .floor { opacity: 1; }
    .k-fan.running .led { fill: var(--ca-color); }
    .k-fan.running .blades { animation: ca-spin var(--ca-spin, 1s) linear infinite; }
    .k-fan.running .wind path { animation: ca-breeze 1.8s ease-out infinite; }
    .k-fan.running .wind path:nth-child(3n+2) { animation-delay: .6s; }
    .k-fan.running .wind path:nth-child(3n) { animation-delay: 1.2s; }
    .k-fan.running.natural .wind path { animation: ca-gust 3.6s ease-in-out infinite; }
    .k-fan.running.osc .head { animation: ca-osc 7s ease-in-out infinite; }
    @keyframes ca-breeze { 0% { opacity: 0; transform: scale(.6); } 35% { opacity: .9; } 100% { opacity: 0; transform: scale(1.25); } }
    @keyframes ca-gust { 0%, 100% { opacity: 0; } 20% { opacity: .9; } 45% { opacity: .15; } 60% { opacity: .7; } 80% { opacity: 0; } }
    @keyframes ca-osc { 0%, 100% { transform: translateX(0) scaleX(1); } 25% { transform: translateX(-3px) scaleX(.84); }
                        50% { transform: translateX(0) scaleX(1); } 75% { transform: translateX(3px) scaleX(.84); } }
    ${CA_PLUG_IR_STYLES}
  `,
};

// Only accept RGB triplets from the HA color picker, never arbitrary CSS.
const fanRgb = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
  ? `rgb(${v.join(",")})` : "";

class ClimateAirFanCard extends CaCard {
  static get kind() {
    return "fan";
  }

  // A fan on a smart plug: its entity is the plug's switch (an input_boolean or a light), not a fan entity.
  _plug() {
    return caIsPlug(this._config.entity);
  }

  // The `ir:` block of a plug fan.
  _ir() {
    return caIrBlock(this._config);
  }

  _styles(color, badge) {
    const base = super._styles(color, badge);
    if (!this._plug()) return base;
    const c = this._config;
    const speed = fanRgb(c.speed_color);
    const swing = fanRgb(c.oscillation_color);
    const selectors = ".section:has(.speeds, .segments.ro, [data-action=ircorrect], [data-action=irspeed]) .seg";
    let css = "";
    if (speed && this._plugM?.running) css += `${selectors}.on {border-color:${speed};box-shadow:inset 0 0 0 1px ${speed};color:var(--primary-text-color);}`;
    if (c.show_inactive_borders === false) css += `${selectors}:not(.on) {border-color:transparent;}`;
    if (swing && this._plugM?.osc) css += `ha-card .chip.ir-swing, ha-card [data-action=iroscillate].on,
      ha-card [data-action=iroscillate].on :is(ha-icon,.supp) {color:${swing};}`;
    // Keep the number of style elements stable when switching on or off.
    return speed || swing || c.show_inactive_borders === false ? base + `<style>${css}</style>` : base;
  }

  // A plug's device has nothing of a fan but its power sensor (its LED is no fan light).
  _roles() {
    if (this._plug()) return ["power"];
    return ["temperature", "humidity", "angle", "timer", "rotate_left", "rotate_right", "child_lock", "buzzer", "light", "brightness", "anion", "fan_light"];
  }

  _extraIds() {
    const c = this._config;
    return this._plug() ? [c.power_entity, c.running_entity, c.speed_entity, c.oscillate_entity, c.mode_entity].filter(Boolean) : [];
  }

  // What an IR fan is assumed to do, and the keys sent, redraw the card.
  _extraSig() {
    if (!this._plug()) return [];
    const mem = caIrState(this._entity());
    return [this._irTx, mem.osc, mem.mode, mem.speed];
  }

  _model(r) {
    if (this._plug()) return this._plugModel(r);
    const c = this._config;
    const ent = r.ent;
    const st = this._st(r.id);
    const a = st.attributes;
    const on = st.state === "on";
    const pct = on ? Number(a.percentage ?? 0) : 0;
    const osc = !!a.oscillating;
    const preset = a.preset_mode;
    const natural = /natur/i.test(preset || "");
    const chips = [];
    if (c.show_sensors) chips.push(...this._sensorChips(ent, ["temperature", "humidity"]));
    if (on && osc && (a.supported_features || 0) & CA_FAN_OSCILLATE) {
      const angle = this._avail(ent.angle) ? ` ${this._val(ent.angle)}°` : "";
      chips.push(this._chip("mdi:arrow-oscillating", `${this._t("oscillation")}${angle}`, "tint", "", angle ? ent.angle : r.id));
    }
    const timer = this._num(ent.timer);
    if (on && timer) {
      const unit = this._st(ent.timer).attributes.unit_of_measurement || "";
      chips.push(this._chip("mdi:timer-outline", `${caFmtNum(this._intlLang(), timer)}${unit ? ` ${unit}` : ""}`, "tint", this._t("timer"), ent.timer));
    }
    return {
      state: on ? "on" : "off",
      running: on,
      color: on ? CA_FAN_COLOR : CA_IDLE,
      statusText: this._t(on ? "st_on" : "st_off"),
      sub: on && preset ? this._fmtAttr(r.id, "preset_mode", preset) : "",
      pct,
      osc,
      preset,
      chips,
      natural,
      // A ceiling fan turning the other way (winter), and its own light.
      reverse: a.direction === "reverse",
      lit: this._val(ent.fan_light) === "on",
    };
  }

  // A plug fan: off, standby or running from the plug's power, its speed from `power_speeds` (estimated) or the last
  // IR speed sent (assumed), its mode and oscillation as last sent over IR (assumed), or as the helper entities keep
  // them (`mode_entity`, `oscillate_entity`) — see caPlugFan.
  _plugModel(r) {
    const c = this._config;
    const d = caPlugFan(this._hass.states, r.id, c, r.ent.power);
    const { ps, pw, level, count, oscOn: osc, mode: known } = d;
    if (d.mismatch && this._warnedSpeeds !== c) {
      this._warnedSpeeds = c;
      console.warn(`climate-air-fan-card: power_speeds has ${d.speeds.length} speeds, ir.speeds ${d.irSpeeds.length}; the ${count} IR speeds are shown`);
    }
    const running = ps.running;
    // Plug on with no valid reading (unknown) or no power sensor (plug on): the plug is on, the motor unconfirmed.
    const unsure = ps.state === "unknown" || ps.state === "plug_on";
    const chips = [];
    // The power in watts, whatever the sensor's unit (a kW sensor's 0.026 is 26 W).
    const power = c.show_power !== false && c.show_sensors && d.plugOn && d.watts != null ? `${caFmtNum(this._intlLang(), d.watts, 1)} W` : null;
    if (power != null) chips.push(this._chip("mdi:flash", power, running ? "tint" : "", this._label(pw), pw));
    // Unknown: the power sensor reads nothing, or its last reading is stale (before the plug's switch, too old).
    const why = ps.state === "unknown" ? this._t(!c.running_entity && d.stale ? "power_stale" : "st_unavailable") : "";
    if (why) chips.push(this._chip("mdi:flash-off", why, "", this._label(c.running_entity || pw), c.running_entity || pw));
    if (running && osc) {
      const label = c.show_oscillation_state ? this._t("oscillation") : `${this._t("oscillation")} · ${this._t("assumed")}`;
      chips.push(this._chip("mdi:arrow-oscillating", label, fanRgb(c.oscillation_color) ? "tint ir-swing" : "tint"));
    }
    const stored = c.show_standby_speed && ps.state === "standby" && c.speed_entity
      && caIrLevels(this._hass.states, c.speed_entity).includes(this._val(c.speed_entity)) ? this._val(c.speed_entity) : "";
    // A reading that turns stale by its age (power_max_age) redraws the card then.
    clearTimeout(this._ageTimer);
    if (d.expires)
      this._ageTimer = setTimeout(
        () => {
          this._sig = null;
          this._update();
        },
        Math.max(0, d.expires - Date.now()) + 50,
      );
    const powered = this._ir().power && !unsure ? ps.running : d.plugOn;
    this._plugM = {
      state: ps.state,
      running,
      // The power button: with an IR power key it follows the fan (standby is off, its key turns it on); without one
      // it follows the plug it toggles (standby is on, pressing turns the plug off).
      // Unknown or plug on (the motor unconfirmed), it follows the plug.
      powered,
      // The power button alone takes the fan's accent while it lights the plug on (standby, plug on, unknown: the
      // badge and the status stay grey).
      powerColor: powered && !ps.running ? CA_FAN_COLOR : null,
      color: ps.running ? CA_FAN_COLOR : CA_IDLE,
      statusText: this._t(`st_${ps.state}`),
      sub: running && known ? caValueLabel(this._lang(), known)
        : stored && Number(stored) <= count ? `${this._t("stored_speed")} · ${stored}`
          : c.show_stored_speed && running && level && c.speed_entity ? this._t("stored_speed") : "",
      pct: level && count ? (level / count) * 100 : 50,
      level: running ? level : 0,
      count,
      estimated: d.estimated,
      osc: running && osc,
      oscOn: osc,
      preset: known,
      natural: running && /natur/i.test(known || ""),
      chips,
      plug: true,
      plugOn: d.plugOn,
      why,
      power,
      ir: !!c.ir,
      irTx: this._irTx || 0,
    };
    return this._plugM;
  }

  // The hero's label and the compact lines both show the preset while it runs.
  _subInBody(m) {
    return m.running || !!(m.plug && m.sub && this._config.show_standby_speed);
  }

  _heroInfo(m) {
    if (m.plug && m.running && m.level)
      return `<div class="big"><span class="val">${m.level}<small> / ${m.count}</small></span><span class="lbl">${caEsc(m.sub || this._t(m.estimated ? "speed_estimated" : "speed"))}</span></div>`;
    // Plug on: why the fan is not told running (no power sensor) under the state, as the mode under a known state.
    const lbl = m.sub || (m.state === "plug_on" ? this._t("no_power_sensor") : "");
    if (m.plug) return `<div class="big"><span class="state-big">${caEsc(m.statusText)}</span>${lbl ? `<span class="lbl">${caEsc(lbl)}</span>` : ""}</div>`;
    if (!m.running) return `<div class="big"><span class="state-big">${caEsc(m.statusText)}</span></div>`;
    return `<div class="big"><span class="val">${Math.round(m.pct)}<small> %</small></span><span class="lbl">${caEsc(m.sub || m.statusText)}</span></div>`;
  }

  _controls(m) {
    if (m.plug) return this._plugControls(m);
    const r = this._r;
    const ent = r.ent;
    const a = this._st(r.id).attributes;
    const f = a.supported_features || 0;
    const on = this._val(r.id) === "on";
    const speed = f & CA_FAN_SET_SPEED && on ? this._speedSlider(r.id) : "";
    const presets =
      f & CA_FAN_PRESET ? this._segments("preset", a.preset_modes, a.preset_mode, (o) => this._fmtAttr(r.id, "preset_mode", o), CA_PRESET_ICON) : "";
    const toggles = this._toggles([
      f & CA_FAN_OSCILLATE ? this._toggle(null, this._t("oscillation"), "mdi:arrow-oscillating", { action: "oscillate", on: !!a.oscillating }) : "",
      this._toggle(ent.anion, this._t("anion"), "mdi:creation-outline"),
      this._toggle(ent.child_lock, this._t("child_lock"), this._isOn(ent.child_lock) ? "mdi:lock" : "mdi:lock-open-variant-outline"),
      this._toggle(ent.buzzer, this._t("buzzer"), this._val(ent.buzzer) === "on" ? "mdi:volume-high" : "mdi:volume-off"),
      this._toggle(ent.light, this._t("light"), "mdi:lightbulb-outline"),
      this._toggle(ent.fan_light, this._t("fan_light"), "mdi:ceiling-fan-light"),
      f & CA_FAN_DIRECTION ? this._toggle(null, this._t("reverse"), "mdi:rotate-3d-variant", { action: "direction", on: a.direction === "reverse" }) : "",
    ]);
    const fields = [
      ent.angle ? this._numberControl(ent.angle, this._t("angle"), "mdi:angle-acute") : "",
      ent.timer ? this._numberControl(ent.timer, this._t("timer"), "mdi:timer-outline") : "",
      ent.brightness ? this._selectEntity(ent.brightness, this._t("brightness")) : "",
    ].filter(Boolean);
    const rotate = [
      ["rotate_left", "mdi:rotate-left"],
      ["rotate_right", "mdi:rotate-right"],
    ]
      .filter(([role]) => ent[role] && this._val(ent[role]) !== "unavailable")
      .map(([role, icon]) => `<button class="round" data-press="${caEsc(ent[role])}" title="${caEsc(this._t(role))}" aria-label="${caEsc(this._t(role))}"><ha-icon icon="${icon}"></ha-icon></button>`)
      .join("");
    const fieldsHtml = fields.length || rotate ? `<div class="row fields">${fields.join("")}${rotate ? `<div class="rot">${rotate}</div>` : ""}</div>` : "";
    return this._section("", speed + presets) + this._options(toggles + fieldsHtml);
  }

  // ── Plug fan: the fan's controls, each sending its IR key ──
  // A section whose title may carry the « assumed » tag (what infrared cannot read back).
  _irSection(title, icon, body, assumed) {
    if (!body) return "";
    const tag = assumed ? `<span class="supp">${caEsc(this._t("assumed"))}</span>` : "";
    return `<div class="section"><div class="section-title"><ha-icon icon="${icon}"></ha-icon>${caEsc(title)}${tag}</div>${body}</div>`;
  }

  // A key of the remote as an option chip: a toggle (`on` given) or a key pressed once.
  _irKey(action, value, icon, label, on, assumed) {
    const pressed = on == null ? "" : ` aria-pressed="${!!on}"`;
    const show = action === "iroscillate" && this._config.show_oscillation_state;
    const entity = this._config.oscillate_entity;
    const known = !entity || ["on", "off"].includes(this._val(entity));
    const key = show ? (known ? (on ? "ir_enabled" : "ir_disabled") : "st_unknown") : "assumed";
    const tag = assumed ? `<span class="supp">${caEsc(this._t(key))}</span>` : "";
    return `<button class="toggle${on ? " on" : ""}" data-action="${action}" data-value="${caEsc(value)}"${pressed}><ha-icon icon="${caEsc(icon)}"></ha-icon>${caEsc(label)}${tag}</button>`;
  }

  _plugControls(m) {
    const c = this._config;
    const ir = this._ir();
    const irSpeeds = Array.isArray(ir.speeds) ? ir.speeds : [];
    const speeds = c.running_entity || c.speed_entity ? null : caPowerSpeeds(c.power_speeds);
    const levels = c.speed_entity ? caIrLevels(this._hass.states, c.speed_entity) : [];
    const correct = levels.length && !irSpeeds.length && levels.includes(this._val(c.speed_entity));
    const locked = c.lock_standby && !m.running;
    const shown = m.running && m.level ? String(m.level) : "";
    // The speeds: one key per speed (`ir.speeds`), else the speeds read from the power, which cannot be set.
    let segs = "";
    if (irSpeeds.length >= 2)
      segs = this._segments("irspeed", irSpeeds.map((_, i) => String(i + 1)), shown, (o) => `${Math.round((Number(o) / irSpeeds.length) * 100)} %`, null);
    else if (correct) segs = this._segments("ircorrect", levels, locked || (!m.running && c.show_standby_speed) ? "" : this._val(c.speed_entity), (o) => o, null);
    // Speeds read from the power, which cannot be set: none shown while the reading is unknown.
    else if (speeds?.length >= 2 && m.state !== "unknown")
      segs = `<div class="segments ro" role="group">${speeds.map((_, i) => `<button class="seg${shown === String(i + 1) ? " on" : ""}" disabled aria-pressed="${shown === String(i + 1)}"><span>${i + 1}</span></button>`).join("")}</div>`;
    const steps = [
      ["speed_down", "mdi:fan-minus", "down"],
      ["speed_up", "mdi:fan-plus", "up"],
    ]
      .filter(([key]) => ir[key])
      .map(([key, icon, v]) => `<button class="round" data-action="irstep" data-value="${v}" title="${caEsc(this._t(key))}" aria-label="${caEsc(this._t(key))}"><ha-icon icon="${icon}"></ha-icon></button>`)
      .join("");
    const sends = irSpeeds.length >= 2 || steps;
    const note = locked && correct ? "" : correct
      ? `<div class="est whole"><ha-icon icon="mdi:information-outline"></ha-icon><span>${caEsc(this._t("ir_correct"))}</span></div>`
      : speeds
        ? `<div class="est"><ha-icon icon="${sends ? "mdi:sync" : "mdi:information-outline"}"></ha-icon><span>${caEsc(`${this._t("speed_from_power")} · ${speeds.map((w) => caFmtNum(this._intlLang(), w)).join(" / ")} W`)}</span></div>`
        : "";
    const body = steps ? `<div class="row speeds">${segs}${steps}</div>` : segs;
    const storedLabel = c.speed_entity && (m.running ? c.show_stored_speed : c.show_standby_speed);
    const assumed = !storedLabel && (correct || (!speeds && irSpeeds.length >= 2));
    const speed = body ? this._irSection(this._t(speeds && !sends ? "speed_estimated" : "speed"), "mdi:speedometer", body + note, assumed) : "";
    // The modes, as last sent (or as `mode_entity` keeps them).
    const modes = caIrModes(ir);
    const label = (o) => caValueLabel(this._lang(), o);
    const modeSegs = modes.length >= 2 ? this._segments("irmode", modes, m.preset, label, CA_PRESET_ICON) : "";
    const mode = this._irSection(this._t("mode"), "mdi:tune", modeSegs, true);
    const keys = [
      modes.length === 1 ? this._irKey("irmode", modes[0], CA_PRESET_ICON(modes[0]) || "mdi:tune", label(modes[0]), m.preset === modes[0], true) : "",
      ir.oscillate ? this._irKey("iroscillate", "", "mdi:arrow-oscillating", this._t("oscillation"), m.oscOn, true) : "",
      ir.timer ? this._irKey("irtimer", "", "mdi:timer-outline", this._t("timer")) : "",
      ...caIrButtons(ir).map((b, i) => this._irKey("irkey", String(i), b.icon || "mdi:remote", b.name || `${i + 1}`)),
    ];
    const controls = speed + mode + this._options(this._toggles(keys));
    return locked && controls ? `<fieldset class="ir-locked" disabled>${controls}</fieldset>` : controls;
  }

  // Sends an IR key (an action, or the call it makes); the blaster's waves play in the header.
  _irSend(spec, call = caIrCall(spec)) {
    if (!call) return;
    this._call(...call);
    this._irTx = (this._irTx || 0) + 1;
  }

  // Writes the speed just sent to its helper, as the oscillation is; with `running_entity`, the script does it.
  _keepSpeed(speed) {
    const { speed_entity: id, running_entity: shared } = this._config;
    if (!id?.startsWith("input_select.") || shared || !caIrLevels(this._hass.states, id).includes(String(speed))) return;
    this._call("input_select", "select_option", { entity_id: id, option: String(speed) });
  }

  // The keys of a plug fan; true when `action` was one.
  _irAction(action, value) {
    const c = this._config;
    const ir = this._ir();
    const id = this._r.id;
    if (c.lock_standby && action.startsWith("ir") && !this._plugM?.running) return true;
    const mem = caIrState(id);
    const irSpeeds = Array.isArray(ir.speeds) ? ir.speeds : [];
    if (action === "ircorrect") {
      // Correct the display after a missed signal without sending another IR command.
      const options = caIrLevels(this._hass.states, c.speed_entity);
      if (!irSpeeds.length && c.speed_entity?.startsWith("input_select.") && options.includes(this._val(c.speed_entity)) && options.includes(value))
        this._call("input_select", "select_option", { entity_id: c.speed_entity, option: value });
      return true;
    }
    if (action === "irspeed") {
      this._irSend(irSpeeds[Number(value) - 1]);
      mem.speed = Number(value);
      this._keepSpeed(mem.speed);
    } else if (action === "irstep") {
      this._irSend(ir[value === "up" ? "speed_up" : "speed_down"]);
      // From the speed shown (read from the power, else the last one sent).
      const from = this._plugM?.level || mem.speed || 1;
      if (irSpeeds.length) {
        mem.speed = Math.min(irSpeeds.length, Math.max(1, from + (value === "up" ? 1 : -1)));
        this._keepSpeed(mem.speed);
      }
    } else if (action === "irmode") {
      this._irSend(ir.modes?.[value]);
      mem.mode = value;
      if (c.mode_entity) this._call(c.mode_entity.split(".")[0], "select_option", { entity_id: c.mode_entity, option: value });
    } else if (action === "iroscillate") {
      const on = c.oscillate_entity ? this._isOn(c.oscillate_entity) : !!mem.osc;
      this._irSend(caIrOscillate(ir.oscillate, on));
      mem.osc = !on;
      // In shared mode the same script updates oscillation for every controller.
      if (c.oscillate_entity && !c.running_entity) this._call(c.oscillate_entity.split(".")[0], on ? "turn_off" : "turn_on", { entity_id: c.oscillate_entity });
    } else if (action === "irtimer") {
      this._irSend(ir.timer);
    } else if (action === "irkey") {
      const b = caIrButtons(ir)[Number(value)];
      if (b) this._irSend(null, caIrButtonCall(b));
    } else if (action === "power" && ir.power) {
      // The fan's own power key, or the plug when it is off (see caPlugPowerCalls).
      const calls = caPlugPowerCalls(id, c, this._isOn(id), !!this._plugM?.powered, this._hass.states);
      if (!calls) return false;
      if (!calls.length) return true;
      for (const call of calls) this._call(...call);
      this._irTx = (this._irTx || 0) + 1;
    } else return false;
    this._update();
    return true;
  }

  _action(action, value) {
    if (this._plug() && this._irAction(action, value)) return;
    const id = this._r.id;
    if (action === "preset") this._call("fan", "set_preset_mode", { entity_id: id, preset_mode: value });
    else if (action === "oscillate") this._call("fan", "oscillate", { entity_id: id, oscillating: !this._st(id).attributes.oscillating });
    else if (action === "direction")
      this._call("fan", "set_direction", { entity_id: id, direction: this._st(id).attributes.direction === "reverse" ? "forward" : "reverse" });
    else super._action(action, value);
  }

  _miniInfo(m) {
    if (m.plug) return this._plugMiniInfo(m);
    const lines = [];
    if (m.running) lines.push(this._miniSpeed(this._r.id, m.pct, `${Math.round(m.pct)} %`));
    if (m.running && m.sub) lines.push(caLine(CA_PRESET_ICON(m.preset) || "mdi:tune-variant", m.sub));
    const sensors = this._config.show_sensors ? ["temperature", "humidity"].map((role) => this._fmtSensor(this._r.ent[role])).filter(Boolean) : [];
    if (sensors.length) lines.push(caLine("mdi:thermometer", sensors.join(" · ")));
    return lines.join("");
  }

  // A plug fan's speed (≈ estimated from the power, or kept by a helper), its power and mode, standby told.
  _plugMiniInfo(m) {
    const lines = [];
    if (m.running && m.level) lines.push(caBar(m.pct, `${m.estimated || this._config.speed_entity ? "≈ " : ""}${m.level}/${m.count}`, "mdi:fan"));
    const parts = [m.power, m.sub, m.state === "standby" ? m.statusText : ""].filter(Boolean);
    if (parts.length) lines.push(caLine(m.power ? "mdi:flash" : "mdi:tune-variant", parts.join(" · ")));
    // Unknown: why (the power sensor unavailable, its reading stale); plug on: why the fan is not told running.
    if (m.why) lines.push(caLine("mdi:flash-off", m.why));
    if (m.state === "plug_on") lines.push(caLine("mdi:flash-off", this._t("no_power_sensor")));
    return lines.join("");
  }

  // The preset (even when it is off, as on the full card), the oscillation while it runs, and the light of a fan that
  // has one (a ceiling fan), even when it is off.
  _miniButtons(m) {
    if (m.plug) {
      if (!m.running || !this._ir().oscillate) return [];
      const label = caEsc(this._t("oscillation"));
      return [
        `<button class="round${m.osc ? " on" : ""}" data-action="iroscillate" title="${label}" aria-label="${label}" aria-pressed="${m.osc}"><ha-icon icon="mdi:arrow-oscillating"></ha-icon></button>`,
      ];
    }
    const f = this._st(this._r.id).attributes.supported_features || 0;
    const btns = [];
    const mode = this._miniModeButton(this._r.id);
    if (mode) btns.push(mode);
    if (m.running && f & CA_FAN_OSCILLATE) {
      const label = caEsc(this._t("oscillation"));
      btns.push(
        `<button class="round${m.osc ? " on" : ""}" data-action="oscillate" title="${label}" aria-label="${label}" aria-pressed="${m.osc}"><ha-icon icon="mdi:arrow-oscillating"></ha-icon></button>`,
      );
    }
    const lamp = this._r.ent.fan_light;
    if (lamp && this._avail(lamp)) {
      const label = caEsc(this._t("fan_light"));
      btns.push(
        `<button class="round${m.lit ? " on" : ""}" data-toggle="${caEsc(lamp)}" title="${label}" aria-label="${label}" aria-pressed="${m.lit}"><ha-icon icon="mdi:ceiling-fan-light"></ha-icon></button>`,
      );
    }
    return btns;
  }

  static styles = `
    .row.fields { align-items: flex-end; flex-wrap: wrap; }
    .row.fields > .field { flex: 1 1 110px; }
    .rot { display: flex; gap: 6px; }
    .ir-locked { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; border: 0; padding: 0; margin: 0; }
    .ir-locked .seg:disabled { opacity: 1; cursor: default; }
    .row.speeds > .segments { flex: 1; min-width: 0; }
    .segments.ro .seg:disabled { opacity: 1; cursor: default; }
    .est { display: flex; align-items: center; gap: 4px; min-width: 0; font-size: 11px; color: var(--secondary-text-color); }
    .est ha-icon { --mdc-icon-size: 13px; flex: none; }
    .est span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* What the speed numbers do is told whole, on two lines when the card is narrow. */
    .est.whole { align-items: flex-start; }
    .est.whole span { white-space: normal; }
    .supp { flex: none; margin-left: 4px; padding: 0 5px; border-radius: 8px; font-size: 10px; font-weight: 500; letter-spacing: 0; text-transform: none;
            background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent); color: var(--secondary-text-color); }
  `;
}

class ClimateAirFanMiniCard extends caMini(ClimateAirFanCard) {}

caRegister("climate-air-fan-card", ClimateAirFanCard, "Climate Air · Fan Card", "Fan with speed, oscillation, presets and animated illustration");
caRegister("climate-air-fan-mini-card", ClimateAirFanMiniCard, "Climate Air · Fan Mini Card", "Compact fan card that unfolds into the full card");
