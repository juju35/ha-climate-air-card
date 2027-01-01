/*
 * climate-air-overview-card — every heat pump, air conditioner, air purifier, humidifier and fan of the instance at a glance, one tile each,
 * like room-overview-card (ha-room-card), under the illustrated header of the device cards (a room with its devices). The detail button shows every device; tap a tile to unfold its full card,
 * tap its icon to turn it on or off.
 */
export const CA_KINDS = ["heatpump", "aircon", "purifier", "humidifier", "ventilation", "fan"];
export const CA_HP_ICON_ANIM = { heat: "flicker", cool: "twirl", dhw: "bob" };
export const CA_AC_ICON_ANIM = { cool: "twirl", heat: "flicker", dry: "bob", fan_only: "spin", auto: "breathe", heat_cool: "breathe" };

// `fold`: the card folds on its header, which stays with its buttons. `true` folded, `false` unfolded, `auto` unfolded when
// something in it is `awake` as it is first drawn; then as it was left..
const caFoldTaps = (card) =>
  card.addEventListener?.(
    "click",
    (ev) => {
      const button = ev.composedPath?.()[0]?.closest?.(".ovfold");
      if (!button || button.getRootNode() !== card.shadowRoot) return;
      ev.stopPropagation();
      card._folded = !card._folded;
      card.toggleAttribute("folded", card._folded);
      button.setAttribute("aria-expanded", String(!card._folded));
    },
    true,
  );
// The arrows of the mini cards (mdi:arrow-expand, mdi:arrow-collapse), and the chevron a page can ask for instead.
const OV_FOLD_OUT = "M10,21V19H6.41L10.91,14.5L9.5,13.09L5,17.59V14H3V21H10M14.5,10.91L19,6.41V10H21V3H14V5H17.59L13.09,9.5L14.5,10.91Z";
const OV_FOLD_IN = "M19.5,3.09L15,7.59V4H13V11H20V9H16.41L20.91,4.5L19.5,3.09M4,13V15H7.59L3.09,19.5L4.5,20.91L9,16.41V20H11V13H4Z";
// `label`: the title, escaped.
const caFold = (card, many, awake, label) => {
  const { fold } = card._config;
  const folds = many && fold != null;
  if (folds) card._folded ??= fold === "auto" ? !awake : fold !== false;
  card.toggleAttribute?.("folded", !!folds && card._folded);
  return folds ? `<button class="ovfold" data-k="fold" aria-expanded="${!card._folded}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="out" d="${OV_FOLD_OUT}"/><path class="in" d="${OV_FOLD_IN}"/></svg><svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>` : "";
};

export class ClimateAirOverviewCard extends CaOverviewControls {
  static getConfigElement() {
    return document.createElement("climate-air-overview-card-editor");
  }

  static getStubConfig() {
    return {};
  }

  /** Tells the cards that embed this one (ha-house-card) that `entities` is known here. */
  static get takesEntities() {
    return true;
  }

  /**
   * The drawings a device can have, for a page that builds this card for a room and lets them be chosen: `entry` is its entry in
   * `entities`, `language` the one of their names. `auto`: the name of the one found by itself; `styles`: those the drawings need.
   */
  static pictures({ hass, entry, language }) {
    const lang = caLang({ language }, hass);
    const id = entry.entity;
    const kind = CA_KINDS.includes(entry.type) ? entry.type : caKindOf(hass, id) || (id.startsWith("climate.") ? "aircon" : "fan");
    const name = (v) => caT(lang, `ill_${v}`);
    const draw = (v) => caPicture(kind, v, { running: false, state: "off" }, `p${v}`);
    return {
      options: ["illustration"],
      auto: CA_ART[kind]?.variants ? name(caVariant(hass, kind, id)) : "",
      styles: `${CA_ART_STYLES}${CA_ART[kind]?.styles || ""}`,
      list: (CA_ART[kind]?.variants || []).map((value) => ({ option: "illustration", value, label: name(value), art: draw(value) })),
    };
  }

  constructor() {
    super();
    caFoldTaps(this);
    // A click anywhere else folds the open device back and returns to the devices that are on.
    this._outside = caWatchOutside(
      (ev) => caIsOutside(this, ev),
      () => {
        // Scrolled out above, it is left alone: folded, it would move what is on screen.
        const seen = (this._open && this._detail) || this;
        if ((this._open || this._zoomed) && !(seen.getBoundingClientRect?.().bottom <= 0)) {
          this._open = null;
          this._zoomed = false;
          this._render();
        }
      },
    );
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { zoom: true, group_by: "type", exclude: [], include: [], devices: [], ...config };
    const { entities, devices } = this._config;
    // `entities`: these devices alone, each an entity ID or what `devices` takes
    const listed = (Array.isArray(entities) ? entities : []).map((d) => (typeof d === "string" ? { entity: d } : d)).filter((d) => d?.entity);
    this._only = listed.length ? new Set(listed.map((d) => d.entity)) : null;
    this._devices = [...listed.map((d) => ({ ...(devices || []).find((o) => o?.entity === d.entity), ...d })), ...(devices || []).filter((d) => d?.entity && !this._only?.has(d.entity))];
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
      this._watchPress(() => this._render());
      this._watchBars();
      this.shadowRoot.addEventListener("keydown", (ev) => {
        this._pointer = false;
        caChipKey(this, ev);
      });
    }
    this._sig = this._folded = this._kept = null;
    this._detail = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
    if (this._detail) this._detail.hass = hass;
  }

  connectedCallback() {
    super.connectedCallback();
    this._outside.on();
    // Back on the page after leaving it: rendered again in its default state.
    if (this._hass && this._config) this._render();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._outside.off();
    this._leaveControls();
    // Left (another dashboard view, a conditional card hidden): back to the devices that are on, compact.
    this._open = null;
    this._zoomed = false;
  }

  getCardSize() {
    return 1 + Math.ceil((this._items?.length || 1) / 2);
  }

  // ── Data ───────────────────────────────────────────────────────────────────
  _collect() {
    const h = this._hass;
    const c = this._config;
    const over = Object.fromEntries(this._devices.map((d) => [d.entity, d]));
    const exclude = new Set(c.exclude || []);
    const kinds = new Map();
    for (const kind of CA_KINDS) for (const id of caFindEntities(h, kind)) kinds.set(id, kind);
    // Added by hand (a hidden entity, say): an air conditioner as one, any other fan entity (or the smart plug of a
    // fan: a switch, an input_boolean) as a fan. A heat-only
    // thermostat stays out (ha-heating-card shows those), unless `devices` sets its type.
    for (const id of [...(c.include || []), ...(this._only || [])]) {
      if (!h.states[id] || kinds.has(id)) continue;
      const kind = caKindOf(h, id) || (id.startsWith("fan.") || caIsPlug(id) ? "fan" : null);
      if (kind) kinds.set(id, kind);
    }
    for (const [id, o] of Object.entries(over)) if (CA_KINDS.includes(o.type) && h.states[id]) kinds.set(id, o.type);
    // `entities` in the order it is written.
    const order = [...(this._only || [])];
    return [...kinds]
      .filter(([id]) => !exclude.has(id) && (!this._only || this._only.has(id)))
      .map(([id, kind]) => this._withControls(this._item(id, kind, over[id] || {}, c.icons || {}, c.illustrations || {})))
      .sort((a, b) => (this._only ? order.indexOf(a.id) - order.indexOf(b.id) : a.name.localeCompare(b.name)));
  }

  _role(id, role) {
    return caRoleOf(this._hass, id, role);
  }

  // Each tile shows the device's illustration, animated while it runs, in the variant set in `illustrations` (by entity
  // ID or by kind of device) or guessed from the device. An icon set in `icons` (same keys) replaces the illustration.
  _item(id, kind, o, icons, illustrations) {
    const h = this._hass;
    const lang = this._lang();
    const st = h.states[id];
    const a = st.attributes;
    // Every state object the tile reads, collected for the render signature (`sts`).
    const used = [st];
    const roleSt = (role) => {
      const s = h.states[this._role(id, role)];
      if (s) used.push(s);
      return s;
    };
    // devices: [{ entity, temperature_entity }]: a room sensor shown instead of the unit's own temperature (the unit's
    // own reading when the sensor is unavailable).
    const extSt = o.temperature_entity ? h.states[o.temperature_entity] : null;
    if (extSt) used.push(extSt);
    const extTemp = caNum(extSt);
    // devices: [{ entity, humidity_entity }]: the room's humidity from a sensor of its own, for a humidifier without
    // one (a plain unit on a smart plug), as the humidifier card's `entities.humidity` (#143).
    const humSt = o.humidity_entity ? h.states[o.humidity_entity] : null;
    if (humSt) used.push(humSt);
    const extHum = caNum(humSt);
    const item = {
      id,
      kind,
      sts: used,
      name: o.name || caName(h, id),
      named: !!o.name,
      area: caAreaName(h, id),
      areaIcon: caAreaIcon(h, id),
      icon: o.icon || icons[id] || icons[kind] || CA_KIND_ICONS[kind],
      iconSet: !!(o.icon || icons[id] || icons[kind]),
      variant: caVariant(h, kind, id, o.illustration || illustrations[id] || illustrations[kind]),
      art: { running: false, state: "off" },
      on: false,
      alert: "",
      anim: "",
      spin: null,
      color: CA_IDLE,
    };
    if (caUnavailable(st)) {
      item.na = true;
      item.text = this._t("st_unavailable");
      return item;
    }
    const fmtAttr = (attr, v) => caValueLabel(lang, v, h.formatEntityAttributeValue?.(st, attr, v));
    if (kind === "heatpump") {
      // A heat pump: what it does (heating, hot water…) with its target, or its room temperature once off; the tank in
      // its illustration. Driven by a select (TOUG), its mode stands for the target.
      const hp = caHeatPumpState(id, st, roleSt, { powerThreshold: o.power_threshold, compressorThreshold: o.compressor_threshold, circulationThreshold: o.circulation_threshold });
      const unit = h.config?.unit_system?.temperature || "°C";
      const temp = (v) => `${caFmtNum(this._intlLang(), v)} ${unit}`;
      const climate = id.startsWith("climate.");
      const metered = !climate && !id.startsWith("select.");
      const cur = extTemp ?? (climate ? (a.current_temperature != null ? Number(a.current_temperature) : null) : caNum(roleSt("indoor_temp")));
      item.on = hp.on;
      // A metered pump's state is a raw power reading, so it only shows its status, not its "target".
      const target = !hp.on || metered ? "" : climate ? (a.temperature != null ? temp(Number(a.temperature)) : "") : caValueLabel(lang, st.state, h.formatEntityState?.(st));
      item.text = [this._t(hp.statusKey), hp.on ? target : cur != null ? temp(cur) : ""].filter(Boolean).join(" · ");
      item.color = hp.color;
      item.anim = hp.on ? CA_HP_ICON_ANIM[hp.phase] || "breathe" : "";
      const src = caHpSource(o, h, id);
      item.art = { running: hp.on, state: hp.on ? hp.phase : "off", phase: hp.phase, active: hp.active, sourceOn: hp.sourceOn, circulating: hp.circulating, defrost: hp.defrost, tank: hp.tank, source: src.source, groundType: src.groundType, waterType: src.waterType, lang: this._intlLang() };
      return item;
    }
    if (kind === "humidifier") {
      // A humidifier, a dehumidifier or a diffuser: what it does and the room's humidity, its target once on; an empty
      // tank or a full bucket flags the tile.
      const hs = caHumidifierState(st, roleSt, item.variant);
      // Grouped by area, a dehumidifier or a diffuser is labelled as such.
      item.kindLabel = hs.dehum ? "dehumidifier" : item.variant === "diffuser" ? "ill_diffuser" : "humidifier";
      const pct = (v) => `${caFmtNum(this._intlLang(), v, 0)} %`;
      const cur = extHum ?? (a.current_humidity != null ? Number(a.current_humidity) : caNum(roleSt("humidity")));
      item.on = hs.on;
      item.color = hs.color;
      item.anim = hs.active ? "bob" : "";
      const hum = cur != null ? (hs.on && a.humidity != null ? `${pct(cur)} → ${pct(Number(a.humidity))}` : pct(cur)) : "";
      item.text = [this._t(hs.statusKey), hum].filter(Boolean).join(" · ");
      item.art = { running: hs.on, active: hs.active, low: hs.low, level: hs.level, glow: caLightGlow(roleSt("lamp")), glowLevel: roleSt("lamp")?.state === "on" && roleSt("lamp").attributes.brightness != null ? Math.max(0.25, roleSt("lamp").attributes.brightness / 255) : 1, display: cur != null ? `${caFmtNum(this._intlLang(), cur, 0)}%` : "" };
      if (hs.alertKey && this._config.show_alerts !== false) {
        item.alert = this._t(hs.alertKey);
        item.alertLevel = "alert";
        item.alertEntity = this._role(id, hs.dehum ? "bucket_full" : "tank_empty") || this._role(id, "water_level");
        item.alertIcon = hs.dehum ? "mdi:bucket" : "mdi:water-off";
      }
    } else if (kind === "aircon") {
      item.on = st.state !== "off";
      const mode = st.state;
      const cur = extTemp ?? (a.current_temperature != null ? Number(a.current_temperature) : null);
      const unit = h.config?.unit_system?.temperature || "°C";
      const temp = (v) => `${caFmtNum(this._intlLang(), v)} ${unit}`;
      if (item.on) {
        const label = caValueLabel(lang, mode, h.formatEntityState?.(st));
        // In heat_cool or auto, the entity may set a low / high range instead of one target (20–24 °C).
        const range = mode !== "fan_only" ? caClimateRange(a) : null;
        const n = (v, digits) => caFmtNum(this._intlLang(), v, digits);
        const target = range ? `${n(range.low)}–${temp(range.high)}` : a.temperature != null && mode !== "fan_only" ? temp(Number(a.temperature)) : "";
        item.text = [label, target].filter(Boolean).join(" · ");
        item.color = CA_MODE_COLORS[mode] || CA_FAN_COLOR;
        // A running air conditioner shows its mode, unless an icon was set for it.
        item.icon = o.icon || icons[id] || icons[kind] || CA_MODE_ICONS[mode] || item.icon;
        item.anim = CA_AC_ICON_ANIM[mode] || "breathe";
        if (item.anim === "spin") item.spin = caSpin(50);
        const freq = caNum(roleSt("compressor"));
        const action = a.hvac_action;
        item.art = {
          running: true,
          state: mode,
          mode,
          swing: a.swing_mode,
          swingH: a.swing_horizontal_mode,
          active: freq != null ? freq > 0 : action ? !["idle", "off"].includes(action) : true,
          display: range ? `${n(range.low, 0)}-${n(range.high, 0)}` : a.temperature != null && mode !== "fan_only" ? `${n(Number(a.temperature))}°` : "--",
        };
      } else {
        item.text = [this._t("st_off"), cur != null ? temp(cur) : ""].filter(Boolean).join(" · ");
      }
    } else if (kind === "fan" && caIsPlug(id)) {
      // A fan on a smart plug (`devices`, or `include`): off, standby or running from the plug's power, its speed
      // estimated from `power_speeds`, its oscillation as its card assumes it (caPlugFan, shared with the card).
      const d = caPlugFan(h.states, id, o, this._role(id, "power"));
      for (const x of [d.pw, o.running_entity, o.speed_entity, o.oscillate_entity, o.mode_entity]) if (x && h.states[x]) used.push(h.states[x]);
      const { ps, level, count } = d;
      const running = ps.running;
      // The power in watts, whatever the sensor's unit.
      const w = o.show_power !== false && d.plugOn && d.watts != null ? `${caFmtNum(this._intlLang(), d.watts)} W` : "";
      const showLevel = level && (d.estimated || o.speed_entity);
      const pct = showLevel ? (level / count) * 100 : 50;
      // Unknown (no fresh reading) or plug on (no power sensor): listed with the devices on, grey and still.
      item.on = ps.running || ps.state === "unknown" || ps.state === "plug_on";
      // A reading that turns stale by its age (power_max_age) redraws the tiles then.
      if (d.expires) this._expires = Math.min(this._expires ?? Infinity, d.expires);
      item.text = [this._t(`st_${ps.state}`), showLevel ? `≈ ${level}/${count}` : "", w].filter(Boolean).join(" · ");
      item.color = ps.running ? CA_FAN_COLOR : CA_IDLE;
      item.anim = running ? "spin" : "";
      item.spin = caSpin(pct);
      item.art = { running, pct, osc: running && d.oscOn, plug: true, plugOn: d.plugOn };
    } else {
      item.on = st.state === "on";
      // A fan speed given as a select (Midea) when the entity has no percentage.
      const pct = item.on ? Number(a.percentage ?? caSelectSpeed(roleSt("fan_speed")) ?? 0) : 0;
      const preset = item.on && a.preset_mode ? fmtAttr("preset_mode", a.preset_mode) : "";
      if (kind === "ventilation") {
        // A ventilation unit: its level (preset or speed) and the heat its exchanger recovers.
        const ent = (role) => roleSt(role);
        const t = { o: caNum(ent("air_outdoor_temp")), s: caNum(ent("air_supply_temp")), e: caNum(ent("air_extract_temp")) };
        const eff = item.on ? caVentEfficiency(caNum(ent("efficiency")), t) : null;
        item.recovers = eff != null ? `${this._t("efficiency")} ${caFmtNum(this._intlLang(), eff, 0)} %` : "";
        item.text = item.on ? [preset || `${Math.round(pct)} %`, item.recovers].filter(Boolean).join(" · ") : this._t("st_off");
        item.color = item.on ? CA_FAN_COLOR : CA_IDLE;
        item.anim = item.on ? "spin" : "";
        item.spin = caSpin(pct);
        item.art = { running: item.on, pct, boost: /boost|turbo|intensiv|party|max/i.test(a.preset_mode || "") };
      } else if (kind === "purifier") {
        const pm25 = caNum(roleSt("pm25"));
        const aqi = caNum(roleSt("aqi"));
        const level = roleSt("aq_level");
        const aq = caAirQuality(pm25, aqi, level && !caUnavailable(level) ? level.state : null);
        const quality = pm25 != null ? `PM2.5 ${caFmtNum(this._intlLang(), pm25, 0)}` : aqi != null ? `AQI ${caFmtNum(this._intlLang(), aqi, 0)}` : "";
        item.text = item.on ? [quality || this._t("st_purifying"), aq ? this._t(`aq_${aq.key}`) : ""].filter(Boolean).join(" · ") : [this._t("st_off"), quality].filter(Boolean).join(" · ");
        item.color = item.on ? aq?.color || CA_FAN_COLOR : CA_IDLE;
        item.anim = item.on ? "pulse" : "";
        item.art = {
          running: item.on,
          pct,
          aqColor: aq?.color || CA_FAN_COLOR,
          display: pm25 != null ? caFmtNum(this._intlLang(), pm25, 0) : aqi != null ? caFmtNum(this._intlLang(), aqi, 0) : "",
        };
      } else {
        item.text = item.on ? [`${Math.round(pct)} %`, preset].filter(Boolean).join(" · ") : this._t("st_off");
        item.color = item.on ? CA_FAN_COLOR : CA_IDLE;
        item.anim = item.on ? "spin" : "";
        item.spin = caSpin(pct);
        item.art = {
          running: item.on,
          pct,
          osc: !!a.oscillating,
          natural: /natur/i.test(a.preset_mode || ""),
          reverse: a.direction === "reverse",
          lit: roleSt("fan_light")?.state === "on",
        };
      }
    }
    // A worn filter (its life at the warning threshold or below) or a dirty one (the dirty-filter sensor on): the tile
    // is flagged, red once the filter is to replace.
    if (kind !== "fan" && !item.alert && this._config.show_alerts !== false) {
      let level = caFilterWear(caFilterLife(roleSt("filter")), this._config.filter_warning);
      if (!level && roleSt("filter_alert")?.state === "on") level = "dirty";
      if (level) {
        item.alert = this._t(level === "soon" ? "filter_soon" : level === "replace" ? "filter_low" : "filter_dirty");
        item.alertLevel = level === "replace" ? "alert" : "warn";
        item.alertEntity = this._role(id, level === "dirty" ? "filter_alert" : "filter");
      }
    }
    // A humidifier whose maintenance countdown reached 0 (Tuya Local's Venta « Maintenance in »): the tile is flagged.
    if (kind === "humidifier" && !item.alert && this._config.show_alerts !== false) {
      const days = caDaysLeft(roleSt("maintenance"));
      if (days != null && days <= 0) {
        item.alert = this._t("maintenance_due");
        item.alertLevel = "alert";
        item.alertEntity = this._role(id, "maintenance");
        item.alertIcon = "mdi:wrench-clock";
      }
    }
    return item;
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  _render() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    if (this._held()) return;
    const c = this._config;
    this._expires = null;
    const all = this._collect();
    clearTimeout(this._ageTimer);
    if (this._expires)
      this._ageTimer = setTimeout(
        () => {
          this._sig = null;
          this._render();
        },
        Math.max(0, this._expires - Date.now()) + 50,
      );
    // The detail button switches between the devices on or needing attention and every device; `show_all` starts
    // on every device (the button then keeps only the others), `zoom: false` shows every device with no button.
    // A single device has nothing to filter: the header is its own.
    // With `fold` it keeps the header of the list: in a room of House Card, all the cards read alike.
    const lone = all.length === 1 && c.fold == null ? all[0] : null;
    this._alone = !!lone;
    const compact = !lone && c.zoom !== false && c.fold == null && (c.show_all ? !!this._zoomed : !this._zoomed);
    const shown = compact ? all.filter((x) => x.on || x.alert || x.id === this._open) : all;
    this._items = shown;
    // Home Assistant replaces a `states[id]` object whenever the entity changes, and the registry objects when the
    // registry does: comparing those references covers everything the tiles show, with nothing serialized.
    const h = this._hass;
    const sig = [this._lang(), this._open, this._zoomed, h.themes?.darkMode, c, h.entities, h.devices, h.areas, h.config, ...all.flatMap((x) => [x.id, ...x.sts])];
    // The tiles to write again whatever they say (see _again)
    const redo = this._redo;
    this._redo = null;
    if (!redo && this._sig && sig.length === this._sig.length && sig.every((v, i) => v === this._sig[i])) return;
    const asked = !this._sig;
    this._sig = sig;
    const focus = caFocusKey(this.shadowRoot.activeElement);

    if (!this.shadowRoot.querySelector("ha-card")) {
      const art = CA_KINDS.map((k) => CA_ART[k]?.styles || "").join("");
      this.shadowRoot.innerHTML = `<style>${CA_ART_STYLES}${art}${CA_BANNER_STYLES}${CA_OVERVIEW_STYLES}${CA_CONTROLS_STYLES}</style><ha-card><div class="head"></div><div class="panel" data-ca-own hidden></div><div class="body"></div></ha-card><div class="modes" role="menu" popover></div>`;
    }
    const card = this.shadowRoot.querySelector("ha-card");
    const on = all.filter((x) => x.on);
    const flagged = all.filter((x) => x.alert);
    const alerts = flagged.length;
    const tint = lone?.on ? lone.color : "var(--ca-idle)";
    const severe = flagged.some((x) => x.alertLevel === "alert");
    const level = lone && !alerts ? "lvl-lone" : severe ? "lvl-alert" : alerts ? "lvl-warn" : on.length ? "lvl-on" : "lvl-ok";
    const alertTitle = [...new Set(flagged.map((x) => x.alert))].join(", ");
    const onChip = on.length ? `<span class="chip on" title="${caEsc(this._t("running_n", { n: on.length }))}"><ha-icon icon="mdi:power"></ha-icon><span>${on.length}</span></span>` : "";
    const zoomLabel = caEsc(this._t(compact ? "zoom_in" : "zoom_out"));
    const zoom =
      c.zoom === false || c.fold != null
        ? ""
        : `<button class="zoom" data-action="zoom" title="${zoomLabel}" aria-label="${zoomLabel}"><ha-icon icon="${compact ? "mdi:arrow-expand" : "mdi:arrow-collapse"}"></ha-icon></button>`;
    const status = alerts ? alertTitle : all.length === 1 ? all[0].text : on.length ? this._t("running_n", { n: on.length }) : this._t("all_off");
    // The status pill names the alerts (in red, or amber for a filter to change soon); the chip counts the devices on.
    const chips = c.fold != null ? (all.length === 1 ? `<div class="sub">${caEsc(all[0].name)}</div>` : "") : onChip ? `<div class="sub hchips">${onChip}</div>` : "";
    const chevron = caFold(this, all.length > (c.fold == null ? 1 : 0), on.length || alerts, caEsc(c.title || this._t("title")));
    const titles =
      `<div class="titles"><div class="trow"><div class="title name">${c.show_title !== false ? caEsc(c.title || this._t("title")) : ""}</div>` +
      `<div class="pill" title="${caEsc(status)}"><span class="dot"></span><span class="stt">${caEsc(status)}</span></div></div>${chips}</div>`;
    const badge = `<div class="badge"><ha-icon icon="${caEsc(c.icon || "mdi:air-filter")}"></ha-icon></div>`;
    const head = lone ? this._lone(lone) : c.illustration === false ? `<div class="ov-head">${badge}${titles}${zoom}${chevron}</div>` : this._banner(all, `${badge}${titles}`, zoom + chevron);
    const cols = c.columns || 2;
    // Each group takes as many columns as it has devices, so small groups sit side by side instead of leaving half a row empty.
    const drawn = new Map(lone ? [] : shown.map((x) => [x.id, this._tile(x, `${x.kind}-${all.indexOf(x)}`)]));
    // Around them, each tile by its place
    const frame = lone
      ? ""
      : !shown.length
        ? `<div class="empty">${caEsc(this._t(all.length ? "nothing_on" : "no_devices"))}</div>`
        : this._groups(shown)
            .map(
              ([title, items]) =>
                `<div class="grp" style="--span:${Math.min(items.length, cols)}">${title ? `<div class="group"><ha-icon icon="${caEsc(this._groupIcon(items[0]))}"></ha-icon><span>${caEsc(title)}</span></div>` : ""}` +
                `<div class="grid">${items.map((x) => `\0${x.id}\0`).join("")}</div></div>`,
            )
            .join("");
    // Only what changed is written, a tile at a time: drawn the same (a state that changed in something the card does not
    // show), nothing is, nor measured again.
    const last = (!asked && this._last) || {};
    this._last = { look: `${level} ${tint}`, head, frame, drawn };
    if (last.look !== this._last.look) {
      card.style.setProperty("--lone", tint);
      card.className = c.fold == null ? level : `${level} folds`;
    }
    if (last.head !== head) caMorph(card.querySelector(".head"), head);
    if (last.head !== head || last.look !== this._last.look) this._fitPills();
    const body = card.querySelector(".body");
    if (last.frame !== frame || !body.childNodes) {
      body.style.setProperty("--cols", cols);
      body.classList.toggle("fixed", !!c.columns);
      body.classList.toggle("packed", !!shown.length && !lone);
      caMorph(body, frame.replace(/\0([^\0]+)\0/g, (_, id) => drawn.get(id)));
    } else if (drawn.size) {
      const changed = new Set([...drawn.keys()].filter((id) => redo?.has(id) || drawn.get(id) !== last.drawn.get(id)));
      for (const el of changed.size ? body.querySelectorAll(".dev") : []) if (changed.has(el.dataset.id)) caMorphOne(el, drawn.get(el.dataset.id));
    }
    const menu = this._menuFor() && this.shadowRoot.querySelector(".modes");
    if (menu) this._drawModes(menu);

    this._fillPanel(all.find((x) => x.id === this._open));
    // The focus is put back for the keyboard only: after a mouse click, it would draw the focus ring.
    if (!this._pointer) caRestoreFocus(this.shadowRoot, focus);
  }

  // `read_only`, for the whole card or for this device in `devices` (or `entities`): its card, unfolded, has no control
  // either.
  _readOnly(id) {
    return !!(this._devices.find((d) => d.entity === id)?.read_only ?? this._config.read_only);
  }

  // The on / off button of a device. A heat pump driven by a select has no on / off service: its card does it.
  _power(x, cls) {
    if (x.na || x.id.startsWith("select.") || this._readOnly(x.id)) return "";
    const label = caEsc(`${this._t("toggle")} ${x.name}`);
    return `<button class="${cls}${x.on ? " on" : ""}" data-toggle="${caEsc(x.id)}" title="${label}" aria-label="${label}" aria-pressed="${x.on}"><ha-icon icon="mdi:power"></ha-icon></button>`;
  }

  // One device: its name and its state, or its alert, where the title and the count are; a tap unfolds its card.
  _lone(x) {
    const c = this._config;
    const title = c.title || x.name;
    const status = x.alert || x.text;
    const sub = [c.title && c.title !== x.name ? x.name : x.area && x.area !== title ? x.area : "", x.alert ? x.text : ""].filter(Boolean).join(" · ");
    const titles =
      `<div class="titles"><div class="trow"><div class="title name">${c.show_title !== false ? caEsc(title) : ""}</div>` +
      `<div class="pill" title="${caEsc(status)}"><span class="dot"></span><span class="stt">${caEsc(status)}</span></div></div>${sub ? `<div class="sub">${caEsc(sub)}</div>` : ""}</div>`;
    const icon = `<div class="badge"><ha-icon icon="${caEsc(c.icon || x.icon)}"></ha-icon></div>`;
    const hit = `<button class="hit" data-open="${caEsc(x.id)}" aria-expanded="${x.id === this._open}" aria-label="${caEsc(`${x.name} · ${x.text}`)}"></button>`;
    const power = this._power(x, "zoom pow");
    if (c.illustration !== false) return `<div class="lone">${this._banner([x], `${icon}${titles}`, `${hit}${power}`)}</div>`;
    const look = x.iconSet ? icon : `<div class="ic pic">${caPicture(x.kind, x.variant, x.art, "lone")}</div>`;
    return `<div class="ov-head lone dev${x.on ? " on" : ""}">${look}${titles}${hit}${power}</div>`;
  }

  // The illustrated header, like the device cards': the round icon, the title and the status on the left, and on the
  // right a room with one device of each kind (the one running or needing attention first), drawn and animated as in
  // the device cards, on the 10 px floor strip. Heat pumps stand outdoors: they get the garden only when they are the
  // only devices. Night (the dark theme, unless `illustration_theme` forces it) dims it.
  _banner(all, head, zoom) {
    this._uid ??= ++caUidSeq;
    const night = caIsNight(this._hass, this._config);
    const live = all.filter((x) => !x.na);
    const rank = (x) => (x.alert ? 0 : x.on ? 1 : 2);
    const pick = (list) => CA_KINDS.map((k) => list.filter((x) => x.kind === k).sort((a, b) => rank(a) - rank(b))[0]).filter(Boolean);
    const indoor = pick(live.filter((x) => x.kind !== "heatpump"));
    let scene = "";
    let width = 0;
    let cls = "";
    const room = caRoomBehind(this._config, indoor.length || !live.length ? "" : "heatpump");
    if (!indoor.length && live.length) {
      const hp = pick(live)[0];
      scene = caBannerScene("heatpump", hp.variant, hp.art, night, `${this._uid}hp`, !!room);
      width = 200;
      if (!room) cls = " k-heatpump-banner";
    } else if (indoor.length) {
      ({ scene, width } = this._room(indoor, night, !!room));
    }
    const wall = cls ? "" : `--ca-wall:${CA_OV_WALL[night ? 1 : 0]};--ca-wall-fill:${CA_OV_WALL[night ? 1 : 0]};`;
    return (
      `<div class="banner ov-banner${cls}${night ? " night" : ""}" style="${wall}--bw:${width}px">` +
      `${room ? roomBackdrop(room, night, [456 - width / 2, 42, width / 2, 46]) : ""}${scene}<div class="ground${room ? " bare" : ""}"></div><div class="bhead">${head}</div>${zoom}</div>`
    );
  }

  // The overview's room: the window on the left, then the floor devices side by side (at most three, smaller under a
  // wall air conditioner), the wall unit high on the wall above them.
  _room(devices, night, inRoom = false) {
    const isWall = (x) => caOnWall(x.kind, x.variant);
    const wallUnit = devices.find(isWall);
    const floor = devices.filter((x) => !isWall(x)).slice(0, 3);
    const slots = Math.max(floor.length, 1);
    const width = CA_OV_LEFT + slots * CA_OV_SLOT;
    const win =
      `<rect class="b-win" x="8" y="12" width="26" height="34" rx="1.5"/>` +
      (night ? '<circle class="b-wstar" cx="15" cy="20" r=".7"/><circle class="b-wstar" cx="28" cy="34" r=".6"/>' : '<circle class="b-sun" cx="27" cy="22" r="4.5"/>') +
      '<path class="b-frame" d="M21 12V46"/>';
    const place = (x, slot) => ({ x, p: caBannerPlace(x.kind, x.variant, slot) });
    const placed = floor.map((x, i) => place(x, { cx: CA_OV_LEFT + CA_OV_SLOT * (i + 0.5), maxW: 40, maxH: wallUnit ? 46 : 62 }));
    if (wallUnit) placed.push(place(wallUnit, { cx: CA_OV_LEFT + (slots * CA_OV_SLOT) / 2, maxW: 46, wallH: 22, wallY: 5 }));
    const fx = placed
      .map(({ x, p }) => `<g class="bfx${x.art.running ? " running" : ""}">${caBannerFx(x.kind, x.variant, p, p.x - 40)}</g>`)
      .join("");
    const devs = placed.map(({ x, p }) => caBannerDevice(x.kind, x.variant, x.art, p, `${this._uid}${x.kind}`)).join("");
    // A fan on a smart plug: the plug on the wall at its right.
    const plugs = placed
      .filter(({ x, p }) => x.art.plug && !p.hang)
      .map(({ x, p }) => caPlugArt(p.x + p.w / 2 + 17, p.x + p.w / 2, x.art.plugOn))
      .join("");
    const scene =
      `<svg class="bscene" viewBox="0 0 ${width} 80" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">` +
      `${inRoom ? "" : `<rect class="b-wall" width="${width}" height="80"/>${win}`}${fx}${plugs}${devs}</svg>`;
    return { scene, width };
  }

  // The icon in front of a group heading: the kind of device, or the area's own icon from the registry.
  _groupIcon(x) {
    return this._config.group_by === "area" ? (x.area ? x.areaIcon || "mdi:texture-box" : "mdi:help-circle-outline") : CA_KIND_ICONS[x.kind];
  }

  _groups(items) {
    const by = this._config.group_by;
    if (by === "type") return CA_KINDS.map((k) => [this._t(`g_${k}`), items.filter((x) => x.kind === k)]).filter(([, l]) => l.length);
    if (by === "area") {
      const areas = [...new Set(items.map((x) => x.area))].sort((a, b) => (!a ? 1 : !b ? -1 : a.localeCompare(b)));
      // Tiles labelled by kind of device, in a fixed order within the room.
      return areas.map((a) => [a || this._t("no_area"), items.filter((x) => x.area === a).sort((p, q) => CA_KINDS.indexOf(p.kind) - CA_KINDS.indexOf(q.kind))]);
    }
    return [["", items]];
  }

  _tile(x, i) {
    const cls = ["dev", x.on ? "on" : "", x.na ? "na" : "", x.alert ? "alert" : "", x.id === this._open ? "sel" : ""].filter(Boolean).join(" ");
    const style = `--t:${x.color};--ca-color:${x.color};${x.spin ? `--ca-spin:${x.spin}s;` : ""}`;
    const look = x.iconSet ? `<ha-icon icon="${caEsc(x.icon)}"></ha-icon>` : caPicture(x.kind, x.variant, x.art, String(i));
    // Grouped by area, the heading already names the room, so the tile shows the kind of device instead of repeating
    // it — unless a name was set for the device in `devices`.
    const label = this._config.group_by === "area" && !x.named ? this._t(x.kindLabel || x.kind) : x.name;
    // A click anywhere on the tile unfolds the device's card; for the keyboard and screen readers its name is the
    // button that does it, beside the on / off button and the chip (no button inside another).
    return (
      `<div class="${cls}" data-id="${caEsc(x.id)}" style="${style}" title="${caEsc(`${x.name} — ${x.text}`)}">` +
      `<span class="ic ${x.iconSet ? x.anim : "pic"}">${look}</span>` +
      `<button class="name" data-open="${caEsc(x.id)}" aria-expanded="${x.id === this._open}">${caEsc(label)}</button>` +
      `<span class="state">${caEsc(x.brief || x.text)}</span>${this._power(x, "pw")}` +
      (x.alert
        ? `<span class="chips"><span class="chip ${x.alertLevel || "warn"}" data-more-info="${caEsc(x.alertEntity)}" role="button" tabindex="0"><ha-icon icon="${x.alertIcon || "mdi:air-filter"}"></ha-icon><span>${caEsc(x.alert)}</span></span></span>`
        : "") +
      `${this._controlsHtml(x)}</div>`
    );
  }

  _onClick(ev) {
    this._pressClicked(ev);
    const path = ev.composedPath();
    if (this._controlClicked(path)) return;
    if (path.some((n) => n.classList?.contains("panel"))) return;
    const zoom = path.find((n) => n.dataset?.action === "zoom");
    if (zoom) {
      this._zoomed = !this._zoomed;
      this._render();
      if (ev.detail === 0) this.shadowRoot.querySelector(".zoom")?.focus({ preventScroll: true });
      return;
    }
    const more = path.find((n) => n.dataset?.moreInfo);
    if (more) {
      caMoreInfo(this, more.dataset.moreInfo);
      return;
    }
    const toggle = path.find((n) => n.dataset?.toggle);
    if (toggle) {
      if (!toggle.disabled) this._toggleDevice(toggle.dataset.toggle);
      return;
    }
    const tile = path.find((n) => n.classList?.contains("dev") || n.dataset?.open);
    if (tile) this._tap(tile.dataset.open || tile.dataset.id);
  }

  _toggleDevice(id) {
    const st = this._hass.states[id];
    if (!st || this._readOnly(id)) return;
    const domain = id.split(".")[0];
    // A fan on a smart plug with its own IR power key: the same as its card's power button (caPlugPowerCalls).
    const o = this._devices.find((d) => d.entity === id);
    if (o && caIsPlug(id)) {
      const d = caPlugFan(this._hass.states, id, o, this._role(id, "power"));
      const calls = caPlugPowerCalls(id, o, d.plugOn, d.ps.running, this._hass.states);
      if (calls) {
        for (const c of calls) Promise.resolve(this._hass.callService(...c)).catch(() => {});
        return;
      }
    }
    // A heat pump driven by a select (TOUG) has no on / off service: its card turns it on or off.
    if (domain === "select") {
      this._tap(id);
      return;
    }
    Promise.resolve(this._hass.callService(domain, st.state === "off" ? "turn_on" : "turn_off", { entity_id: id })).catch(() => {});
  }

  // The page only goes down, for a panel under its end.
  _tap(id) {
    this._open = this._open === id ? null : id;
    this._render();
    // Once drawn: <ha-card> has no height before.
    if (this._open) globalThis.requestAnimationFrame?.(() => this._panel?.getBoundingClientRect?.().bottom > window.innerHeight && this._panel.scrollIntoView({ block: "nearest", behavior: this._config.animations === false ? "auto" : "smooth" }));
  }

  // Where the open device's card goes: under the row of its tile, in its group when it has the whole width, else under
  // the groups beside each other. The grids fill the row of the tile with the next ones.
  _placePanel(panel, item) {
    const body = this.shadowRoot.querySelector(".body");
    const tile = item && !this._alone && body.querySelectorAll ? [...body.querySelectorAll(".dev")].find((n) => n.dataset.id === item.id) : null;
    const group = tile?.closest(".grp");
    const after = group && (Number(group.style.getPropertyValue("--span")) >= (this._config.columns || 2) ? tile : group);
    if (after) {
      if (after.nextElementSibling !== panel) after.after(panel);
    } else if (body.previousElementSibling !== panel) body.before?.(panel);
  }

  // The full card of the open device, built once and kept while it stays open.
  _fillPanel(item) {
    // Kept: a group that goes takes it off the page.
    const panel = (this._panel ||= this.shadowRoot.querySelector(".panel"));
    this._placePanel(panel, item);
    if (!item) {
      if (this._detail || !panel.hidden) {
        panel.hidden = true;
        panel.innerHTML = "";
      }
      this._detail = null;
      return;
    }
    if (panel.hidden) panel.hidden = false;
    if (this._detail?._caId === item.id) return;
    const tag = `climate-air-${item.kind}-card`;
    panel.innerHTML = "";
    this._detail = null;
    if (!customElements.get(tag)) return;
    const el = document.createElement(tag);
    el._caId = item.id;
    // A fan on a smart plug keeps its power and IR options from `devices`.
    const o = this._devices.find((d) => d.entity === item.id) || {};
    el.setConfig({
      type: `custom:${tag}`,
      entity: item.id,
      ...Object.fromEntries(CA_PLUG_KEYS.filter((k) => o[k] != null).map((k) => [k, o[k]])),
      ...(item.kind === "humidifier" && o.humidity_entity ? { entities: { humidity: o.humidity_entity } } : {}),
      ...(o.name ? { name: o.name } : {}),
      ...(this._readOnly(item.id) ? { read_only: true } : {}),
      // Without a picture, its header stays the classic one too; nor twice the same one for a single device
      ...(this._config.illustration === false || this._alone ? { illustration: false, ...(item.variant && { picture: item.variant }) } : item.variant ? { illustration: item.variant } : {}),
      ...(this._config.animations === false ? { animations: false } : {}),
      ...(this._config.language ? { language: this._config.language } : {}),
    });
    el.hass = this._hass;
    panel.appendChild(el);
    this._detail = el;
  }
}

// The overview's room: its wall (day / night), the window's band on the left and the width of each device's place.
export const CA_OV_WALL = ["#edf2f6", "#222a36"];
export const CA_OV_LEFT = 42;
export const CA_OV_SLOT = 50;

export const CA_OVERVIEW_STYLES = `
  :host { display: block; --ca-ok: var(--success-color, #43a047); --ca-warn: var(--warning-color, #ffa600); --ca-on: var(--info-color, #039be5);
          --ca-idle: var(--secondary-text-color, #9e9e9e); min-width: 0; }
  /* A size container: the empty grid before it stands in for its content in a shrink-to-fit parent (see the device cards). */
  :host::before { content: ""; display: grid; grid-template-columns: minmax(0, 300px); height: 0; }
  ha-card { padding: 12px; overflow: hidden; container-type: inline-size; position: relative; }
  ha-card.lvl-ok { --c: var(--ca-idle); }
  ha-card.lvl-on { --c: var(--ca-on); }
  ha-card.lvl-lone { --c: var(--lone); }
  ha-card.lvl-warn { --c: var(--ca-warn); }
  ha-card.lvl-alert { --c: var(--error-color, #db4437); }
  .head { display: block; }
  .ov-head { display: flex; align-items: center; gap: 10px; min-height: 40px; margin-bottom: 8px; }
  .ov-head .zoom { align-self: flex-start; }
  /* The button that folds the card: the one of the mini cards, in the corner. A page that shows several cards one under
     the other can have a chevron instead, and the whole header for it, by these properties (--fold-…). */
  .ovfold { all: unset; box-sizing: border-box; flex: none; order: 9; cursor: pointer; position: var(--fold-position, relative); width: var(--fold-width, 24px); height: var(--fold-height, 24px); margin: var(--fold-margin, -4px -4px -4px 0);
          align-self: var(--fold-align, flex-start); display: grid; place-items: center; border-radius: 50%; color: var(--secondary-text-color); }
  .ovfold::after { content: ""; position: absolute; inset: var(--fold-area, -8px); border-radius: var(--fold-radius, 50%); }
  .ovfold:hover { background: var(--fold-hover, color-mix(in srgb, var(--secondary-text-color) 16%, transparent)); color: var(--primary-text-color); }
  .ovfold:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .ovfold svg { width: 16px; height: 16px; fill: currentColor; display: var(--fold-arrows, block); pointer-events: none; }
  .ovfold svg.chevron { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; display: var(--fold-chevron, none); }
  .ovfold[aria-expanded="true"] .chevron { transform: rotate(180deg); }
  .ovfold[aria-expanded="true"] .out, .ovfold[aria-expanded="false"] .in { display: none; }
  .ov-head:has(> .ovfold) { position: relative; }
  .ov-head:has(> .ovfold) > .zoom { position: relative; z-index: 1; }
  .banner .ovfold { position: absolute; z-index: 1; inset: var(--fold-corner, 5px 5px auto auto); width: var(--fold-wide, 24px); height: var(--fold-wide, 24px); margin: 0; padding: var(--fold-padding, 0); place-items: var(--fold-place, center);
          color: #33506b; background: var(--fold-plate, rgba(255,255,255,.55)); box-shadow: var(--fold-plate, inset 0 0 0 1px rgba(255,255,255,.7)); }
  .banner.night .ovfold { color: #fff; background: var(--fold-plate, rgba(255,255,255,.12)); box-shadow: var(--fold-plate, inset 0 0 0 1px rgba(255,255,255,.2)); }
  .banner .ovfold:hover { color: #33506b; background: var(--fold-plate, rgba(255,255,255,.75)); }
  .banner.night .ovfold:hover { color: #fff; background: var(--fold-plate, rgba(255,255,255,.22)); }
  .banner .ovfold svg.chevron { box-sizing: border-box; width: 28px; height: 28px; padding: 5px; border-radius: 50%; background: rgba(255,255,255,.6); }
  .banner.night .ovfold svg.chevron { background: rgba(20,26,38,.45); }
  :host([folded]) .banner:has(.ovfold) { margin-bottom: -12px; }
  .banner:has(.ovfold) .zoom { right: 38px; }
  :host([folded]) .body { display: none; }
  :host([folded]) .ov-head { margin-bottom: 0; }
  .folds .ov-head .title { font-size: 16px; line-height: 20px; }
  .folds .ov-head .sub { font-size: 13px; line-height: 18px; color: var(--secondary-text-color); }
  .folds .grid > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  /* The illustrated header: the room as wide as its devices need, clear of the corner button. */
  .banner { margin-bottom: 8px; }
  .ov-banner .bscene { width: min(var(--bw), 58%); }
  .ov-banner .bhead { right: calc(min(var(--bw), 58%) - 20px); }
  .ov-banner:has(> .zoom) .bscene { right: 28px; }
  .ov-banner:has(> .zoom) .bhead { right: calc(min(var(--bw), 58%) + 8px); }
  .banner .pill { background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
  .banner.night .pill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
  .banner .title { color: inherit; }
  .hchips { display: flex; gap: 4px; margin-top: 4px; }
  .banner .hchips .chip { background: rgba(255,255,255,.7); }
  .banner.night .hchips .chip { background: rgba(255,255,255,.12); color: color-mix(in srgb, var(--k) 40%, #ffffff); }
  @container (max-width: 300px) { .ov-banner .bscene { width: 44%; } .ov-banner .bhead, .ov-banner:has(> .zoom) .bhead { right: calc(44% + 8px); } }
  @container (max-width: 200px) { .ov-banner .bscene { display: none; } .ov-banner .bhead, .ov-banner:has(> .zoom) .bhead { right: 36px; } }
  .badge { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
           background: color-mix(in srgb, var(--c) 16%, transparent); color: var(--c); }
  .badge ha-icon { --mdc-icon-size: 24px; }
  /* The pill right after the title when the whole title and its whole label fit there, else on its own line under the
     title; only its dot when even that does not fit (caFitPills). */
  .titles { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
  .trow { display: flex; align-items: center; gap: 8px; max-width: 100%; min-width: 0; }
  .titles.pill-below .trow { display: contents; }
  .titles.pill-below .pill { margin-top: 3px; max-width: 100%; }
  .trow .pill { flex: none; max-width: none; }
  .title { flex: 0 1 auto; min-width: 0; max-width: 100%; font-size: 16px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pill { flex: 0 1 auto; min-width: 0; max-width: 50%; overflow: hidden; box-sizing: border-box; position: relative; display: inline-flex; align-items: center;
          font-size: 11px; font-weight: 500; padding: 1px 8px; border-radius: 999px;
          color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); white-space: nowrap; }
  .pill .stt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill .dot { display: none; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--c); }
  .chip { --k: var(--ca-idle); flex: none; display: inline-flex; align-items: center; gap: 2px; height: 18px; padding: 0 5px; border-radius: 999px;
          font-size: 11px; font-weight: 500; line-height: 1; white-space: nowrap; color: var(--k); background: color-mix(in srgb, var(--k) 14%, transparent); }
  .head .chip { height: 20px; padding: 0 6px; }
  .chip ha-icon { --mdc-icon-size: 12px; }
  .chip.on { --k: var(--ca-on); }
  .chip.warn { --k: var(--ca-warn); }
  .chip.alert { --k: var(--error-color, #db4437); }
  .chip[data-more-info] { cursor: pointer; }
  /* A pill whose whole label does not fit (caFitPills) keeps only a dot, its text clipped (still read by screen
     readers, and in the tooltip); at the narrowest the header badge goes too. */
  .pill.dot-only { flex: none; padding: 4px; }
  .pill.dot-only .dot { display: block; }
  .pill.dot-only .stt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @container (max-width: 180px) { .head .badge { display: none; } }
  .zoom { all: unset; flex: none; cursor: pointer; width: 24px; height: 24px; margin: -4px -4px -4px 0; border-radius: 50%;
          display: grid; place-items: center; color: var(--secondary-text-color); }
  .zoom ha-icon { --mdc-icon-size: 16px; }
  .zoom:hover { background: color-mix(in srgb, var(--ca-idle) 16%, transparent); color: var(--primary-text-color); }
  .zoom:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }

  /* One device: the whole header unfolds its card, but its power button. */
  .hit { all: unset; position: absolute; inset: 0; z-index: 1; cursor: pointer; border-radius: inherit; }
  .hit:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .lone .sub { max-width: 100%; font-size: 12px; margin-top: 2px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lone .banner .sub { color: inherit; opacity: .8; }
  .zoom.pow { width: 36px; height: 36px; z-index: 2; box-sizing: border-box; }
  .zoom.pow ha-icon { --mdc-icon-size: 20px; }
  .lone .ov-banner:has(> .pow) .bscene { right: 44px; }
  .lone .ov-banner:has(> .pow) .bhead { right: calc(min(var(--bw), 58%) + 24px); }
  .banner .zoom.pow.on { color: color-mix(in srgb, var(--c) 45%, #33506b); }
  .banner.night .zoom.pow.on { color: color-mix(in srgb, var(--c) 60%, #ffffff); }
  @container (max-width: 300px) { .lone :is(.b-win, .b-frame, .b-sun, .b-wstar) { display: none; } }
  .ov-head.dev { display: flex; min-height: 56px; margin-bottom: 0; padding: 0; background: none; border: none; gap: 12px; }
  .ov-head.dev .ic.pic, .ov-head.dev .picture { width: 48px; height: 56px; }
  .ov-head.dev .ic.pic { flex: none; }
  .ov-head.dev .pow { position: relative; margin: 0; align-self: center; width: 40px; height: 40px; border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
  .ov-head.dev .pow.on { color: var(--c); border-color: color-mix(in srgb, var(--c) 60%, transparent); }
  ha-card:has(.lone) .body { margin: 0; }
  .lone .banner { margin-bottom: 0; }
  ha-card:has(.lone > .banner):has(> .panel[hidden]) { padding-bottom: 0; }
  .ov-head.dev:hover { background: none; }
  .body.packed { display: grid; grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); grid-auto-flow: row dense; gap: 2px 6px; margin-top: 2px; }
  .grp { grid-column: span var(--span, 1); min-width: 0; }
  .group { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: 12px; font-weight: 500; text-transform: uppercase;
           letter-spacing: .04em; color: var(--secondary-text-color); min-width: 0; }
  .group ha-icon { --mdc-icon-size: 16px; flex-shrink: 0; }
  .group span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .grid { display: grid; grid-auto-flow: dense; grid-template-columns: repeat(var(--span, 1), minmax(0, 1fr)); gap: 6px; margin-top: 4px; }
  @container (max-width: 420px) { .body.packed:not(.fixed) { grid-template-columns: minmax(0, 1fr); }
    .body:not(.fixed) .grp { grid-column: auto; } .body:not(.fixed) .grid { grid-template-columns: minmax(0, 1fr); } }
  .empty { padding: 12px; margin-top: 8px; text-align: center; font-size: 13px; color: var(--secondary-text-color);
           border-radius: 10px; background: var(--secondary-background-color, transparent); }

  .dev { --t: var(--ca-idle); position: relative; box-sizing: border-box; cursor: pointer; min-width: 0; display: grid; grid-template-columns: 28px minmax(0, 1fr) auto;
         grid-template-areas: "ic name pw" "ic state pw"; column-gap: 8px; align-items: center; align-content: center;
         padding: 7px; border-radius: 10px; background: var(--secondary-background-color, transparent); border: 1px solid transparent;
         transition: background .2s, border-color .2s; outline: none; }
  /* Tile B look: a neutral background whatever the state — the state reads from the illustration, the coloured state
     line and the button, in the device's colour while on; an alert has its chip. */
  .dev:has(.chips) { grid-template-areas: "ic name pw" "ic state pw" "ic chips chips"; }
  .dev.na { opacity: .6; }
  .dev:hover { background: color-mix(in srgb, var(--t) 14%, var(--secondary-background-color, transparent)); }
  .dev.sel { border-color: color-mix(in srgb, var(--primary-color) 60%, transparent); }
  .ic { grid-area: ic; align-self: center; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
        color: var(--secondary-text-color); background: color-mix(in srgb, var(--t) 14%, transparent); box-sizing: border-box; }
  .dev.on .ic { color: var(--t); }
  /* The tile's on / off button, as the cards' buttons (never filled): an outline at rest, a light accent tint on hover,
     the outline and the icon in the accent when on. */
  .pw { all: unset; grid-area: pw; box-sizing: border-box; cursor: pointer; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
        color: var(--primary-text-color); border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
  .pw ha-icon { --mdc-icon-size: 20px; display: flex; }
  .pw:hover { background: color-mix(in srgb, var(--t) 8%, transparent); border-color: color-mix(in srgb, var(--t) 40%, transparent); }
  .pw.on { color: color-mix(in srgb, var(--t) 75%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--t) 55%, transparent); }
  .pw:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .name:focus-visible, .chip[data-more-info]:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; border-radius: 4px; }
  .ic ha-icon { --mdc-icon-size: 16px; display: flex; }
  .dev:has(.ic.pic) { grid-template-columns: 48px minmax(0, 1fr) auto; }
  .dev:has(.ic.pic) > .name { align-self: end; }
  .dev:has(.ic.pic) > .state { align-self: start; }
  /* A plate behind the drawing: a dark device still shows on a dark card. */
  .ic.pic { width: 48px; height: 52px; border-radius: 10px; grid-row: 1 / -1; overflow: hidden; background: color-mix(in srgb, var(--primary-text-color, #212121) 9%, transparent); }
  .ic.pic .picture { width: 40px; height: 46px; }
  .ic.pic .picture svg { filter: drop-shadow(0 1.5px 3px rgba(0,0,0,.2)); }
  /* A ceiling fan's picture is wide and flat (its light below it): drawn larger so its blades read in the tile. */
  .ic.pic .picture.ceiling svg { transform: scale(1.15) translateY(4px); transform-origin: 50% 0; }
  .dev:not(.on) .ic.pic .picture { opacity: .8; }
  .ic.spin ha-icon { animation: ca-spin var(--ca-spin, 1s) linear infinite; }
  .ic.twirl ha-icon { animation: ca-spin 6s linear infinite; }
  .ic.flicker ha-icon { animation: ca-flicker 1.4s ease-in-out infinite; transform-origin: 50% 90%; }
  .ic.bob ha-icon { animation: ca-bob 1.8s ease-in-out infinite; }
  .ic.breathe ha-icon { animation: ca-breathe 2.4s ease-in-out infinite; }
  .ic.pulse { animation: ca-ring 2.2s ease-out infinite; }
  .name { all: unset; box-sizing: border-box; cursor: pointer; min-width: 0; grid-area: name; font-size: 13px; font-weight: 500; line-height: 1.2; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .state { grid-area: state; margin-top: 1px; font-size: 11px; line-height: 1.25; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dev.on .state { color: var(--t); }
  .chips { grid-area: chips; display: flex; flex-wrap: wrap; gap: 3px; margin-top: 2px; min-width: 0; }
  /* The alert wraps inside the tile, between words, instead of being cut (« Replace the filter » in a narrow card). */
  .chips .chip { max-width: 100%; box-sizing: border-box; overflow: hidden; height: auto; min-height: 18px; padding: 2px 5px; white-space: normal; }
  .chips .chip > span { min-width: 0; }
  /* In a narrow tile the alert takes the whole tile width, under the icon too: next to it, the 30 to 45 px left at
     156 px could not hold « Zamenite » or « Wymień » and cut them mid-word. */
  @container (max-width: 200px) {
    .dev:has(.chips) { grid-template-areas: "ic name pw" "ic state pw" "chips chips chips"; }
    .dev:has(.chips) .ic.pic { grid-row: 1 / 3; }
  }

  .panel { margin-top: 8px; border-radius: 12px; overflow: hidden; background: var(--secondary-background-color, transparent);
           --ha-card-background: transparent; --card-background-color: transparent; --ha-card-box-shadow: none; --ha-card-border-width: 0; }
  .panel[hidden] { display: none; }
  /* Under the row of its tile; the margin shows the tile above it when the page scrolls to it. */
  .panel { scroll-margin: 150px 0 12px; }
  .body .panel { grid-column: 1 / -1; min-width: 0; margin: 2px 0; }

  @keyframes ca-spin { to { transform: rotate(360deg); } }
  @keyframes ca-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(.85); } }
  @keyframes ca-flicker { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(.92, 1.08); } 60% { transform: scale(1.05, .94); } }
  @keyframes ca-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(2px); } }
  @keyframes ca-ring { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--t) 50%, transparent); } 100% { box-shadow: 0 0 0 7px transparent; } }
  @media (prefers-reduced-motion: reduce) { .ic, .ic ha-icon { animation: none !important; } .dev { transition: none; } }
`;
