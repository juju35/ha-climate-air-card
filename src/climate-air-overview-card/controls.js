// ── The controls of a tile ───────────────────────────────────────────────────
// Under a device's name, what it is set to: its mode, named, which opens the list of its modes; its target temperature
// between − and +; its power (a fan's speed, the humidity to reach, a diffuser's intensity) as a bar dragged like the one of
// a lamp. Each sends the same service as the device's own card. A value set stays on screen until the entity reports it.

// Modes in which the device picks its speed by itself: the bar is paler, and moving it leaves them.
const OC_MANAGED = /auto|sleep|night|nuit|smart|silent/i;
const OC_BY_HAND = /fav|manual|manuel/i;
const OC_OFF = /^(off|aus|arr[êe]t|stop|apagado|spento|uit)$/i;
const OC_SELF = /^(auto|automatic|smart)$/i;
// The names of the speeds, from the slowest: an integration may list them in any order.
const OC_RANKS = [/^(silent|quiet|silence|lowest|min|very_?low)$/, /^low$/, /^(medium_?low|low_?medium|mid_?low)$/, /^(medium|mid|middle)$/, /^(medium_?high|high_?medium|mid_?high)$/, /^high$/, /^(full|highest|max|turbo|strong|very_?high)$/];
// A finger moves this far sideways before the bar follows it: under that, it is a tap on the tile, or a scroll.
const OC_SLOP = 6;
const OC_KEYS_MS = 500;

/** The speeds among `options`, from the slowest, without « off » nor the automatic one. */
export const caSpeedNames = (options) => {
  const speeds = (options || []).map(String).filter((o) => !OC_OFF.test(o) && !OC_SELF.test(o));
  const rank = (o) => OC_RANKS.findIndex((re) => re.test(o.toLowerCase().replace(/[\s-]+/g, "_")));
  return speeds.every((o) => rank(o) >= 0) ? speeds.sort((a, b) => rank(a) - rank(b)) : speeds;
};

export class CaOverviewControls extends CaElement {
  // `x`: the tile's item. Its `controls`: `{ mode, temp, bar }`, each null when the device has none.
  _withControls(x) {
    const h = this._hass;
    const st = h.states[x.id];
    if (this._config.show_controls === false || this._readOnly(x.id) || x.na || (x.kind === "fan" && caIsPlug(x.id))) return x;
    const role = (name) => {
      const id = this._role(x.id, name);
      const s = id && h.states[id];
      if (s) x.sts.push(s);
      return s && !caUnavailable(s) ? s : null;
    };
    const mode = this._modeOf(x, st, role);
    const temp = this._tempOf(x, st);
    const bar = this._barOf(x, st, role, mode);
    if (mode || bar || (temp && !temp.range)) x.controls = { mode, temp, bar };
    if (x.on && x.controls) x.brief = this._brief(x, st);
    return x;
  }

  // The state line beside the controls: not again the mode nor the value they show.
  _brief(x, st) {
    const a = st.attributes;
    if (x.kind === "fan") return [this._t("st_on"), a.oscillating ? this._t("oscillation") : ""].filter(Boolean).join(" · ");
    if (x.kind === "ventilation") return [this._t("st_on"), x.recovers].filter(Boolean).join(" · ");
    // A low / high range has no − / + here: it stays in the text
    if (!x.id.startsWith("climate.") || a.current_temperature == null || caClimateRange(a)) return x.text;
    const does = { heating: "heating", cooling: "cooling", drying: "drying", idle: "idle", heat: "heating", cool: "cooling", dry: "drying" }[a.hvac_action || st.state];
    return `${this._t(`st_${does || "on"}`)} · ${caFmtNum(this._intlLang(), Number(a.current_temperature))} ${this._hass.config?.unit_system?.temperature || "°C"}`;
  }

  _modeOf(x, st, role) {
    const h = this._hass;
    const lang = this._lang();
    const a = st.attributes;
    const { id } = x;
    const domain = id.split(".")[0];
    const make = (options, cur, label, icon, send) => {
      const shown = this._hoped(id, "mode", cur);
      const list = options.map((value) => ({ value, label: label(value), icon: icon(value) || "mdi:tune-variant", on: value === shown }));
      return list.length ? { list, cur: list.find((o) => o.on) || { label: this._t("mode"), icon: "mdi:tune-variant" }, send } : null;
    };
    const attr = (name) => (v) => caValueLabel(lang, v, h.formatEntityAttributeValue?.(st, name, v));
    const state = (s) => (v) => caValueLabel(lang, v, h.formatEntityState?.(s, v));
    const select = (s, before = []) => {
      const options = (s.attributes.options || []).filter((o) => !OC_OFF.test(String(o).trim()));
      return options.length > 1 ? make(options, s.state, state(s), CA_PRESET_ICON, (option) => [...before, ["select", "select_option", { entity_id: s.entity_id, option }]]) : null;
    };
    const on = x.on ? [] : [[domain, "turn_on", { entity_id: id }]];
    if (domain === "climate") {
      const modes = (a.hvac_modes || []).filter((m) => m !== "off");
      return modes.length > 1 ? make(modes, st.state, state(st), (m) => CA_MODE_ICONS[m], (hvac_mode) => [["climate", "set_hvac_mode", { entity_id: id, hvac_mode }]]) : null;
    }
    if (domain === "select") return select(st);
    if (domain === "humidifier") {
      const modes = a.available_modes || [];
      return modes.length > 1 ? make(modes, a.mode, attr("mode"), CA_PRESET_ICON, (mode) => [...on, ["humidifier", "set_mode", { entity_id: id, mode }]]) : null;
    }
    const presets = domain === "fan" && (a.supported_features || 0) & CA_FAN_PRESET ? a.preset_modes || [] : [];
    // A single preset (« auto ») is worth a button where the speed leaves it: it is the way back.
    const other = presets.length > 1 || x.kind === "fan" ? null : role("mode");
    const fromSelect = other && select(other, on);
    if (fromSelect) return fromSelect;
    if (presets.length < ((a.supported_features || 0) & CA_FAN_SET_SPEED ? 1 : 2)) return null;
    return make(presets, a.preset_mode, attr("preset_mode"), CA_PRESET_ICON, (preset_mode) => [["fan", x.on ? "set_preset_mode" : "turn_on", { entity_id: id, preset_mode }]]);
  }

  // A single target: a low / high range has its own − / + in the device's card. Without one for now (off, a mode that has none),
  // they stay, paler: a tile that grew shorter would move the page up under the finger.
  _tempOf(x, st) {
    const a = st.attributes;
    if (!x.id.startsWith("climate.")) return null;
    const can = a.supported_features || 0;
    if (caClimateRange(a) || (a.temperature == null && !(can & 1) && can & 2)) return { range: true };
    if (!x.on || st.state === "fan_only" || a.temperature == null) return a.temperature != null || can & 1 ? { v: a.temperature, idle: true } : null;
    const step = Number(a.target_temp_step) || (this._hass.config?.unit_system?.temperature === "°F" ? 1 : 0.5);
    return { v: this._hoped(x.id, "temp", Number(a.temperature)), step, min: Number(a.min_temp ?? 7), max: Number(a.max_temp ?? 35) };
  }

  // `at(v)`: the fill in %, `near(share)`: the value under the finger, `step`: that of the arrow keys.
  _barOf(x, st, role, mode) {
    const a = st.attributes;
    const { id } = x;
    const domain = id.split(".")[0];
    const turnOn = x.on ? [] : [[domain, "turn_on", { entity_id: id }]];
    const make = (o) => {
      const v = this._hoped(id, "bar", o.v, o.step / 2);
      return { ...o, v, off: !x.on && !this._hopes?.has(`${id} bar`) };
    };
    const line = (label, v, min, max, step, text, send) =>
      make({ label, v, min, max, step, text, send, at: (n) => ((n - min) / (max - min || 1)) * 100, near: (s) => Math.min(max, Math.max(min, min + Math.round((s * (max - min)) / step) * step)) });
    // Speeds with names: a notch each, the automatic one (when there is one) at the start of the bar.
    const named = (label, options, cur, text, send) => {
      const speeds = caSpeedNames(options);
      const auto = (options || []).find((o) => OC_SELF.test(String(o)));
      if (speeds.length < 2) return null;
      const min = auto == null ? 1 : 0;
      const of = (n) => (n ? speeds[n - 1] : auto);
      const n = speeds.length;
      return make({ label, v: Math.max(min, speeds.indexOf(cur) + 1), min, max: n, step: 1, notches: n, text: (v) => text(of(v)), send: (v) => send(of(v)), at: (v) => (v / n) * 100, near: (s) => Math.min(n, Math.max(min, Math.ceil(s * n - 0.25))) });
    };
    const speedSelect = (s) =>
      s && named(this._t("speed"), s.attributes.options, s.state, (o) => caValueLabel(this._lang(), o, this._hass.formatEntityState?.(s, o)), (option) => [...turnOn, ["select", "select_option", { entity_id: s.entity_id, option }]]);
    if (domain === "climate") {
      if (x.kind !== "aircon" || !((a.supported_features || 0) & CA_CLIMATE_FAN_MODE)) return null;
      const fan = named(this._t("fan_mode"), a.fan_modes, a.fan_mode, (o) => caValueLabel(this._lang(), o, this._hass.formatEntityAttributeValue?.(st, "fan_mode", o)), (fan_mode) => [["climate", "set_fan_mode", { entity_id: id, fan_mode }]]);
      // Its speed does not turn it on: in which mode?
      return fan && { ...fan, idle: !x.on };
    }
    if (x.kind === "humidifier") {
      if (domain === "humidifier" && a.humidity != null && x.variant !== "diffuser")
        return line(this._t("target_humidity"), Number(a.humidity), Number(a.min_humidity ?? 30), Number(a.max_humidity ?? 80), Number(a.target_humidity_step) || 1, (v) => `${Math.round(v)} %`, (humidity) => [...turnOn, ["humidifier", "set_humidity", { entity_id: id, humidity }]]);
      const amount = role("spray");
      const v = caNum(amount);
      if (v != null) {
        const s = amount.attributes;
        const max = Number(s.max ?? 5);
        const min = Number(s.min ?? 1);
        const step = Number(s.step) || 1;
        // From nothing, not from its lowest value: 1 of 3 is a third of the bar, as the speeds of a fan.
        return make({ label: this._t("intensity"), v, min, max, step, notches: step === 1 && min > 0 && max <= 6 ? max : 0, text: (n) => `${caFmtNum(this._intlLang(), n)} / ${caFmtNum(this._intlLang(), max)}`, at: (n) => (n / max) * 100, near: (share) => Math.min(max, Math.max(min, Math.ceil((share * max) / step - 0.25) * step)), send: (value) => [...turnOn, ["number", "set_value", { entity_id: amount.entity_id, value }]] });
      }
      return speedSelect(role("fan_speed"));
    }
    if (domain !== "fan" || !((a.supported_features || 0) & CA_FAN_SET_SPEED)) return x.kind === "purifier" ? speedSelect(role("fan_speed")) : null;
    const step = Math.max(1, Number(a.percentage_step) || 1);
    const count = Math.round(100 / step);
    const current = mode?.list.find((o) => o.on)?.value;
    const soft = x.kind === "purifier" && OC_MANAGED.test(current || "");
    const byHand = soft && mode.list.find((o) => OC_BY_HAND.test(o.value))?.value;
    // Rounded down: a fan takes the speed above a share, and 67 % of 3 speeds is the third.
    const share = (n) => (n >= count ? 100 : Math.floor((n * 100) / count));
    return {
      ...make({
        label: this._t("speed"),
        v: Math.ceil(Number(a.percentage ?? 0) / step - 0.05),
        min: 1,
        max: count,
        step: 1,
        notches: count <= 10 ? count : 0,
        text: (n) => (x.kind === "ventilation" && count <= 5 ? `${n} / ${count}` : `${Math.round((n * 100) / count)} %`),
        at: (n) => (n / count) * 100,
        near: (s) => Math.min(count, Math.max(1, Math.ceil(s * count - (count <= 10 ? 0.25 : 0.5)))),
        send: (n) => [...(byHand ? mode.send(byHand) : []), ["fan", x.on ? "set_percentage" : "turn_on", { entity_id: id, percentage: share(n) }]],
      }),
      soft,
    };
  }

  // ── A value set, shown until the entity has it ──
  _hoped(id, what, real, near = 1e-6) {
    const hope = this._hopes?.get(`${id} ${what}`);
    if (!hope) return real;
    const same = typeof hope.v === "number" ? Math.abs(hope.v - Number(real)) < near : hope.v === real;
    // Not before it is sent: − then + come back to the value the entity has.
    if (!same || !hope.sent) return hope.v;
    this._forget(id, what);
    return real;
  }

  _hope(id, what, v, sent = true) {
    this._forget(id, what);
    (this._hopes ||= new Map()).set(`${id} ${what}`, {
      v,
      sent,
      timer: setTimeout(() => {
        this._forget(id, what);
        this._again(id);
      }, CA_TEMP_SETTLE),
    });
    this._again(id);
  }

  _forget(id, what) {
    const key = `${id} ${what}`;
    clearTimeout(this._hopes?.get(key)?.timer);
    this._hopes?.delete(key);
  }

  // This tile written again, even the same: a drag has painted its bar.
  _again(id) {
    (this._redo ||= new Set()).add(id);
    this._render();
  }

  // One after the other: a mode, then the speed in it. Refused: what the entity says is shown again.
  async _order(id, what, calls) {
    if (this._readOnly(id)) return;
    try {
      for (const call of calls) await this._hass.callService(...call);
    } catch {
      this._forget(id, what);
      this._again(id);
    }
  }

  _controlsOf(id) {
    return this._items?.find((x) => x.id === id)?.controls;
  }

  _pickMode(id, value) {
    const mode = this._controlsOf(id)?.mode;
    if (!mode) return;
    this._hope(id, "mode", value);
    this._order(id, "mode", mode.send(value));
  }

  // The service is called once the taps stop.
  _stepTemp(id, dir) {
    const temp = this._controlsOf(id)?.temp;
    if (!temp || temp.idle || temp.range) return;
    const v = +Math.min(temp.max, Math.max(temp.min, Math.round((temp.v + dir * temp.step) / temp.step) * temp.step)).toFixed(2);
    // At its limit
    if (v === temp.v) return;
    this._hope(id, "temp", v, false);
    this._later(`${id} temp`, CA_TEMP_DEBOUNCE, () => {
      this._hope(id, "temp", v);
      this._order(id, "temp", [["climate", "set_temperature", { entity_id: id, temperature: v }]]);
    });
  }

  _later(key, ms, send) {
    this._waits ||= new Map();
    clearTimeout(this._waits.get(key)?.timer);
    const run = () => {
      this._waits.delete(key);
      send();
    };
    this._waits.set(key, { run, timer: setTimeout(run, ms) });
  }

  // Leaving the page: what waits is sent, nothing is hoped for any more.
  _leaveControls() {
    for (const { run, timer } of [...(this._waits?.values() || [])]) {
      clearTimeout(timer);
      run();
    }
    for (const { timer } of this._hopes?.values() || []) clearTimeout(timer);
    this._hopes?.clear();
    this._drag = null;
    this._closeModes();
  }

  // ── The bar ──
  _watchBars() {
    const root = this.shadowRoot;
    const bar = (ev) => ev.composedPath?.().find((n) => n.dataset?.bar);
    // The bar of a press: that of one finger, whatever the others do meanwhile
    const held = (ev) => (this._drag?.pointer === ev.pointerId ? this._drag : null);
    root.addEventListener("pointerdown", (ev) => {
      if (this._drag?.moving) return;
      this._dragged = false;
      // The browser closes the list on this press, before the click
      this._shut = this._menuFor();
      this._drag = null;
      const el = !ev.button && bar(ev);
      const own = el && this._controlsOf(el.dataset.bar)?.bar;
      if (own && !own.idle) this._drag = { pointer: ev.pointerId, el, own, id: el.dataset.bar, x: ev.clientX, y: ev.clientY, v: own.v, moving: false };
    });
    root.addEventListener("pointermove", (ev) => {
      const d = held(ev);
      if (!d) return;
      if (!d.moving) {
        const far = Math.abs(ev.clientX - d.x);
        if (far < OC_SLOP || far < Math.abs(ev.clientY - d.y)) return;
        d.moving = this._dragged = true;
        d.el.setPointerCapture?.(ev.pointerId);
      }
      const r = d.el.getBoundingClientRect();
      d.v = d.own.near(Math.min(1, Math.max(0, (ev.clientX - r.left) / Math.max(1, r.width))));
      this._paintBar(d.el, d.own, d.v);
    });
    root.addEventListener("pointerup", (ev) => {
      const d = held(ev);
      if (!d) return;
      this._drag = null;
      if (d.moving) this._setBar(d.id, d.own, d.v);
    });
    // The page scrolls instead
    root.addEventListener("pointercancel", (ev) => {
      const d = held(ev);
      if (!d) return;
      this._drag = null;
      if (d.moving) this._again(d.id);
    });
    root.addEventListener("keydown", (ev) => {
      if (this._menuKey(ev)) return;
      const el = bar(ev);
      const own = el && this._controlsOf(el.dataset.bar)?.bar;
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -1e6, End: 1e6 }[ev.key];
      if (!own || own.idle || !by) return;
      ev.preventDefault();
      const id = el.dataset.bar;
      const v = Math.min(own.max, Math.max(own.min, own.v + by * own.step));
      if (v === own.v && !own.off) return;
      this._hope(id, "bar", v, false);
      this._later(`${id} bar`, OC_KEYS_MS, () => this._setBar(id, own, v));
    });
  }

  _setBar(id, own, v) {
    // Back where it was. A pale one says who picks the speed: the same by hand is another setting
    if (v === own.v && !own.off && !own.soft) {
      this._again(id);
      return;
    }
    this._hope(id, "bar", v);
    this._order(id, "bar", own.send(v));
  }

  _paintBar(el, own, v) {
    el.querySelector(".fill").style.width = `${own.at(v)}%`;
    el.setAttribute("aria-valuenow", String(v));
    el.setAttribute("aria-valuetext", own.text(v));
    el.parentNode.querySelector(".v").textContent = own.text(v);
  }

  // ── The list of the modes, over everything else in the page ──
  _openModes(id, button) {
    const mode = this._controlsOf(id)?.mode;
    const menu = this.shadowRoot.querySelector(".modes");
    if (!mode || !menu) return;
    // A browser without popovers has the modes in the device's card
    if (!menu.showPopover) {
      this._tap(id);
      return;
    }
    this._menuId = id;
    this._drawModes(menu);
    menu.showPopover();
    const r = button.getBoundingClientRect();
    const under = r.bottom + 4;
    const top = under + menu.offsetHeight > window.innerHeight - 8 ? Math.max(8, r.top - 4 - menu.offsetHeight) : under;
    menu.style.top = `${top}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8))}px`;
    (menu.querySelector('[aria-checked="true"]') || menu.firstElementChild)?.focus({ preventScroll: true });
    // It does not follow the page
    this._onScrolled ||= (ev) => !ev.composedPath().includes(this.shadowRoot.querySelector(".modes")) && this._closeModes();
    window.addEventListener("scroll", this._onScrolled, { capture: true, passive: true });
  }

  /** The device whose list is open. */
  _menuFor() {
    return this.shadowRoot?.querySelector(".modes")?.matches?.(":popover-open") ? this._menuId : null;
  }

  // The list follows the device while it is open.
  _drawModes(menu) {
    const x = this._items.find((o) => o.id === this._menuId);
    if (!x?.controls?.mode) {
      this._closeModes();
      return;
    }
    menu.style.setProperty("--t", x.color);
    caMorph(
      menu,
      x.controls.mode.list
        .map((o) => `<button role="menuitemradio" tabindex="-1" aria-checked="${o.on}" data-key="${caEsc(o.value)}" data-pick="${caEsc(x.id)}" data-value="${caEsc(o.value)}"><ha-icon icon="${caEsc(o.icon)}"></ha-icon><span>${caEsc(o.label)}</span>${o.on ? '<ha-icon icon="mdi:check"></ha-icon>' : ""}</button>`)
        .join(""),
    );
  }

  // The arrow keys go through the list; Tab leaves it.
  _menuKey(ev) {
    const now = ev.composedPath?.().find((n) => n.dataset?.pick);
    if (!now) return false;
    if (ev.key === "Tab") this._closeModes();
    const all = [...now.parentNode.children];
    const to = { ArrowDown: all.indexOf(now) + 1, ArrowUp: all.indexOf(now) - 1, Home: 0, End: -1 }[ev.key];
    if (to === undefined) return false;
    ev.preventDefault();
    all.at(to % all.length).focus();
    return true;
  }

  _closeModes() {
    if (!this._onScrolled) return;
    window.removeEventListener("scroll", this._onScrolled, { capture: true });
    const menu = this.shadowRoot?.querySelector(".modes");
    if (menu?.matches?.(":popover-open")) menu.hidePopover();
  }

  // Did the press fall on a control? Then it is done, and the tile does not unfold.
  _controlClicked(path) {
    if (this._dragged) {
      this._dragged = false;
      return true;
    }
    const at = (key) => path.find((n) => n.dataset?.[key]);
    const pick = at("pick");
    if (pick) {
      this._closeModes();
      this._pickMode(pick.dataset.pick, pick.dataset.value);
      return true;
    }
    const mode = at("mode");
    if (mode) {
      const shut = [this._shut, this._menuFor()].includes(mode.dataset.mode);
      this._shut = null;
      if (shut) this._closeModes();
      else this._openModes(mode.dataset.mode, mode);
    }
    const step = at("step");
    if (step) this._stepTemp(step.dataset.step, Number(step.dataset.dir));
    return !!(mode || step);
  }

  _controlsHtml(x) {
    // Not to be reached: the room its controls had is kept, or the page would move up
    const kept = (this._kept ||= new Map());
    if (!x.controls) return x.na && kept.has(x.id) ? `<div class="ctl gone" inert>${kept.get(x.id)}</div>` : "";
    const { mode, temp, bar } = x.controls;
    const id = caEsc(x.id);
    const named = (text) => caEsc(`${text} · ${x.name}`);
    const button = mode
      ? `<button class="mode" data-mode="${id}" aria-haspopup="menu" aria-label="${named(`${this._t("mode")}${this._t("colon")}${mode.cur.label}`)}"><ha-icon icon="${caEsc(mode.cur.icon)}"></ha-icon><span>${caEsc(mode.cur.label)}</span><ha-icon class="down" icon="mdi:chevron-down"></ha-icon></button>`
      : "";
    const round = (dir, key, icon) => `<button class="stp" data-step="${id}" data-dir="${dir}" aria-label="${named(this._t(key))}"${temp.idle ? " disabled" : ""}><ha-icon icon="${icon}"></ha-icon></button>`;
    const steps = temp && !temp.range ? `<div class="steps${temp.idle ? " idle" : ""}">${round(-1, "temp_down", "mdi:minus")}<span class="tv">${temp.v == null ? "–" : `${caFmtNum(this._intlLang(), temp.v)}°`}</span>${round(1, "temp_up", "mdi:plus")}</div>` : "";
    let track = "";
    if (bar) {
      const text = bar.off ? "–" : bar.text(bar.v);
      const notches = Array.from({ length: Math.max(0, (bar.notches || 0) - 1) }, (_, i) => `<i style="left:${+(((i + 1) * 100) / bar.notches).toFixed(2)}%"></i>`).join("");
      track = `<div class="bar${bar.soft ? " soft" : ""}${bar.idle ? " idle" : ""}" role="slider" ${bar.idle ? 'aria-disabled="true"' : 'tabindex="0"'} data-bar="${id}" aria-label="${named(bar.label)}" aria-valuemin="${bar.min}" aria-valuemax="${bar.max}" aria-valuenow="${bar.v}" aria-valuetext="${caEsc(text)}"><span class="fill" style="width:${bar.off ? 0 : +bar.at(bar.v).toFixed(2)}%"></span>${notches}</div><span class="v">${caEsc(text)}</span>`;
    }
    const rows = (temp ? [button + steps, track] : [button + track]).filter(Boolean).map((row) => `<div class="cr">${row}</div>`).join("");
    kept.set(x.id, rows);
    return `<div class="ctl">${rows}</div>`;
  }
}

export const CA_CONTROLS_STYLES = `
  .ctl { grid-column: 1 / -1; min-width: 0; margin-top: 10px; display: flex; flex-direction: column; gap: 10px; }
  .ctl.gone { visibility: hidden; }
  .ctl .idle { opacity: .45; cursor: default; }
  .ctl .stp:disabled { cursor: default; background: none; }
  .ctl .cr { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 24px; }
  .ctl .mode, .ctl .stp { all: unset; box-sizing: border-box; cursor: pointer; height: 36px; border-radius: 18px; border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent);
                color: var(--primary-text-color); -webkit-tap-highlight-color: transparent; }
  .ctl .mode { flex: 0 1 auto; min-width: 0; max-width: 140px; padding: 0 8px 0 10px; display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; }
  .ctl .mode span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ctl .mode ha-icon { flex: none; --mdc-icon-size: 16px; display: flex; }
  .dev.on .ctl .mode { color: color-mix(in srgb, var(--t) 55%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--t) 55%, transparent); }
  .ctl .mode:hover, .ctl .stp:hover { background: color-mix(in srgb, var(--t) 8%, transparent); }
  .ctl .mode:focus-visible, .ctl .stp:focus-visible, .ctl .bar:focus-visible, .modes button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .ctl .steps { flex: none; margin-left: auto; display: flex; align-items: center; gap: 2px; }
  .ctl .stp { width: 36px; display: grid; place-items: center; }
  .ctl .stp ha-icon { --mdc-icon-size: 18px; display: flex; }
  .ctl .tv { min-width: 42px; text-align: center; font-size: 15px; font-weight: 500; color: var(--primary-text-color); }
  /* 28 px to grab, 8 px to see. */
  .ctl .bar { position: relative; flex: 1 1 60px; min-width: 60px; height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--primary-text-color, #212121) 14%, transparent);
         cursor: pointer; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .ctl .bar::after { content: ""; position: absolute; inset: -10px 0; }
  .ctl .bar .fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px; background: var(--t); }
  .ctl .bar.soft .fill { opacity: .45; }
  .ctl .bar i { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--secondary-background-color, var(--card-background-color, #fff)); }
  .ctl .v { flex: none; min-width: 38px; text-align: right; font-size: 12px; font-weight: 500; white-space: nowrap; color: var(--secondary-text-color); }
  .dev.on .ctl .v { color: color-mix(in srgb, var(--t) 55%, var(--primary-text-color, #212121)); }
  .modes { position: fixed; inset: auto; margin: 0; box-sizing: border-box; min-width: 180px; max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); overflow: auto; padding: 6px; border-radius: 12px;
           border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); background: var(--ha-card-background, var(--card-background-color, #fff)); color: var(--primary-text-color);
           box-shadow: 0 8px 24px rgba(10, 16, 34, .28); }
  .modes button { all: unset; box-sizing: border-box; width: 100%; min-height: 44px; padding: 0 12px; border-radius: 8px; display: flex; align-items: center; gap: 10px; font-size: 14px; cursor: pointer; }
  .modes button span { flex: 1; }
  .modes button ha-icon { --mdc-icon-size: 18px; display: flex; }
  .modes button:hover { background: color-mix(in srgb, var(--t) 8%, transparent); }
  .modes button[aria-checked="true"] { background: color-mix(in srgb, var(--t) 12%, transparent); color: color-mix(in srgb, var(--t) 55%, var(--primary-text-color, #212121)); }
`;
