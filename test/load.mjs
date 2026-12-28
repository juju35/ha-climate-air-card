// Evaluates the bundled card source (test/source.mjs) and the cards in a sandbox with minimal DOM stand-ins, the way scripts/build.mjs
// concatenates them, and returns the names the tests need. No dependency, no browser.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { sources } from "./source.mjs";

const root = new URL("../src/", import.meta.url);
const read = (name) => (sources[`${name}.js`] ?? readFileSync(new URL(`${name}.js`, root), "utf8"));

// Shadow root / element stand-in: enough for the cards' render and event wiring. querySelector hands back one
// stand-in per selector, so a test can read what the card wrote into it; an empty root has no <ha-card> yet.
export const fakeNode = () => {
  const parts = new Map();
  const listeners = new Map();
  return {
    innerHTML: "",
    hidden: false,
    style: { setProperty() {} },
    children: [],
    className: "",
    activeElement: null,
    classList: { add() {}, remove() {}, toggle() {} },
    querySelector(sel) {
      if (!this.innerHTML && sel === "ha-card") return null;
      if (!parts.has(sel)) parts.set(sel, fakeNode());
      return parts.get(sel);
    },
    querySelectorAll() {
      return [];
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    // Test helper: runs the listeners of `type` the card added, like the browser dispatching that event.
    emit(type, ev = {}) {
      for (const fn of listeners.get(type) || []) fn(ev);
    },
    appendChild(el) {
      this.children.push(el);
    },
  };
};

export const CARDS = ["climate-air-purifier-card", "climate-air-fan-card", "climate-air-aircon-card", "climate-air-heatpump-card", "climate-air-humidifier-card", "climate-air-ventilation-card", "climate-air-overview-card"];

export const load = () => {
  const registry = new Map();
  class HTMLElement {
    constructor() {
      this.style = {};
    }
    attachShadow() {
      this.shadowRoot = fakeNode();
      return this.shadowRoot;
    }
    appendChild() {}
    dispatchEvent() {}
  }
  const sandbox = {
    HTMLElement,
    CustomEvent: class {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    console: { info() {}, warn() {} },
    customElements: { get: (t) => registry.get(t), define: (t, c) => registry.set(t, c) },
    document: {
      createElement: (t) => (registry.has(t) ? new (registry.get(t))() : fakeNode()),
      addEventListener() {},
      removeEventListener() {},
    },
    setTimeout: (...args) => globalThis.setTimeout(...args),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    addEventListener() {},
    removeEventListener() {},
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  const code = [read("shared"), ...CARDS.map((c) => `{\n${read(c)}}\n`)].join("\n");
  const tags = [...CARDS, "climate-air-purifier-mini-card", "climate-air-fan-mini-card", "climate-air-aircon-mini-card", "climate-air-heatpump-mini-card", "climate-air-humidifier-mini-card", "climate-air-ventilation-mini-card"];
  return vm.runInContext(
    `${code}
    ({ CA_I18N, CA_VALUES, caPatchAround, caT, caLang, caIntlLang, caFmtNum, caValueLabel, caKindOf, caFindEntities, caFindRole, caRoleOf, caDeviceEntities, caAirQuality, caSpin, caName, caCleanConfig, caVariant, caAdvanced, CA_PRESET_ICON, caHeatPumpZones, caVentBypass, caVentEfficiency, caPlugState, caPowerLevel, caPowerSpeeds, caPlugThreshold, caDurationS, caPlugReading, CA_PLUG_KEYS, caIrCall, caIrButtonCall, CA_IR_STATE, caIrState, caPlugFan, caPlugPowerCalls, caIsMeteringPlug, caPowerW, console, CA_ART, caPicture, caBrand, caSelectSpeed, caMideaPurifierSwitch, caIsDehumidifier, caFanSteps, caDaysLeft, caFilterLife, caFilterWear, caTimerUnset, CA_VENT_NAME, CA_HP_NAME,
       customElements, window, cards: Object.fromEntries(${JSON.stringify(tags)}.map((t) => [t, customElements.get(t)])) })`,
    ctx,
  );
};

// A card of `tag` set up with `config` and `hass`, rendered once.
export const mount = (lib, tag, config, hass) => {
  const el = new lib.cards[tag]();
  el.setConfig({ type: `custom:${tag}`, ...config });
  el.hass = hass;
  return el;
};
