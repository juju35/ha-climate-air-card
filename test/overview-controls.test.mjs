// The controls of the overview's tiles in a real page (Chromium through Playwright): what each kind of device can be set
// to, what a press or a drag sends, and what the tile shows until the device answers. Skipped when Chromium is not
// installed, or the card is not built.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, test } from "node:test";
import { mockHass } from "../scripts/screenshots/mock.mjs";

const dist = new URL("../dist/ha-climate-air-card.js", import.meta.url);
const src = existsSync(dist) ? readFileSync(dist, "utf8") : null;
let browser = null;
try {
  const { chromium } = await import("playwright");
  if (src) browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
} catch {}
after(() => browser?.close());
const skip = !browser && "no Chromium, or not built";

const open = async (config = {}, changes = {}, options = {}) => {
  const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
  page.on("pageerror", (e) => assert.fail(e.message));
  await page.setContent('<!doctype html><body style="margin: 0"><div id="root" style="width: 660px"></div><div style="height: 1500px"></div>');
  await page.evaluate(() => customElements.define("ha-card", class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = "<style>:host { display: block }</style><slot></slot>";
    }
  }));
  await page.addScriptTag({ content: src });
  const { labels, ...hass } = mockHass("en", changes, options);
  await page.evaluate(([config, h]) => {
    const el = document.createElement("climate-air-overview-card");
    window.el = el;
    window.calls = [];
    h.callService = async (...call) => {
      if (window.refused) throw new Error("no");
      window.calls.push(call);
    };
    window.set = (id, state, attributes = {}) => {
      const st = el._hass.states[id];
      el.hass = { ...el._hass, states: { ...el._hass.states, [id]: { ...st, state: state ?? st.state, attributes: { ...st.attributes, ...attributes } } } };
    };
    el.setConfig({ type: "custom:climate-air-overview-card", zoom: false, group_by: "none", ...config });
    document.querySelector("#root").append(el);
    el.hass = h;
  }, [config, JSON.parse(JSON.stringify(hass))]);
  page.calls = () => page.evaluate(() => window.calls.splice(0));
  page.tile = (id) => page.locator(`.dev[data-id="${id}"]`);
  page.drag = async (id, share) => {
    const bar = page.tile(id).locator(".bar");
    await bar.scrollIntoViewIfNeeded();
    const box = await bar.boundingBox();
    await page.mouse.move(box.x + 4, box.y + 4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * share, box.y + 4, { steps: 4 });
    return () => page.mouse.up();
  };
  page.pick = async (id, value) => {
    await page.tile(id).locator(".mode").click();
    await page.locator(`.modes [data-value="${value}"]`).click();
  };
  return page;
};
const PURIFIER = "fan.living_room_purifier_air_purifier";

test("each tile has what its device can be set to", { skip }, async () => {
  const page = await open({}, {}, { midea: true });
  const has = await page.evaluate(() => Object.fromEntries([...window.el.shadowRoot.querySelectorAll(".dev")].map((d) => [d.dataset.id, [".mode", ".steps", ".bar"].map((s) => (d.querySelector(s) ? s[1] : "-")).join("")])));
  assert.deepEqual(
    ["climate.air_conditioner", "climate.heat_pump", PURIFIER, "switch.office_purifier_power", "fan.bedroom_fan_fan", "fan.ceiling_fan", "fan.ventilation", "humidifier.bedroom_humidifier", "humidifier.living_room_diffuser", "switch.perfume_genie_diffuser", "fan.office_fan_fan"].map((id) => has[id]),
    ["msb", "ms-", "m-b", "m-b", "m-b", "--b", "m-b", "m-b", "m-b", "--b", "m-b"],
  );
  await page.close();
  const bare = await open({ show_controls: false });
  assert.equal(await bare.locator(".ctl").count(), 0);
  assert.match(await bare.tile("fan.bedroom_fan_fan").locator(".state").textContent(), /45 %/);
  await bare.close();
});

test("a bar follows the finger by its notches, sends once released, and stays there until the device answers", { skip }, async () => {
  const page = await open();
  const id = "fan.ceiling_fan";
  const value = () => page.tile(id).locator(".v").textContent();
  const release = await page.drag(id, 0.8);
  assert.equal(await value(), "83 %");
  // Home Assistant goes on meanwhile
  await page.evaluate(() => window.set("fan.ceiling_fan", "on", { direction: "reverse" }));
  assert.equal(await value(), "83 %");
  assert.deepEqual(await page.calls(), []);
  await release();
  assert.deepEqual(await page.calls(), [["fan", "set_percentage", { entity_id: id, percentage: 83 }]]);
  await page.evaluate(() => window.set("sensor.living_room_purifier_pm2_5_density", "7"));
  assert.equal(await value(), "83 %");
  await page.evaluate(() => window.set("fan.ceiling_fan", "on", { percentage: 83 }));
  await page.evaluate(() => window.set("fan.ceiling_fan", "on", { percentage: 33 }));
  assert.equal(await value(), "33 %");
  // The drag is no tap
  assert.equal(await page.evaluate(() => window.el._open ?? null), null);
  await page.close();
});

test("a tap on a bar changes nothing: it unfolds the device, as anywhere on its tile", { skip }, async () => {
  const page = await open();
  await page.tile("fan.ceiling_fan").locator(".bar").click();
  assert.equal(await page.evaluate(() => window.el._open), "fan.ceiling_fan");
  assert.deepEqual(await page.calls(), []);
  await page.close();
});

test("a value refused goes back to the one of the device", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => {
    window.refused = true;
  });
  await (await page.drag("fan.ceiling_fan", 1))();
  await page.waitForFunction(() => window.el.shadowRoot.querySelector('.dev[data-id="fan.ceiling_fan"] .v').textContent === "50 %");
  await page.close();
});

test("a purifier that picks its speed: a paler bar, and moving it goes by hand", { skip }, async () => {
  const page = await open({}, { [PURIFIER]: { preset_modes: ["Auto", "Sleep", "Favorite"], preset_mode: "Auto", percentage: 33, percentage_step: 33.333, supported_features: 57 } });
  assert.equal(await page.tile(PURIFIER).locator(".bar.soft").count(), 1);
  await (await page.drag(PURIFIER, 0.6))();
  // 66, not 67: a fan of three speeds would take its third
  assert.deepEqual(await page.calls(), [["fan", "set_preset_mode", { entity_id: PURIFIER, preset_mode: "Favorite" }], ["fan", "set_percentage", { entity_id: PURIFIER, percentage: 66 }]]);
  await page.close();
});

test("the modes: a list over the page, closed by a choice, a scroll or a press elsewhere", { skip }, async () => {
  const page = await open();
  const shown = () => page.evaluate(() => window.el.shadowRoot.querySelector(".modes").matches(":popover-open"));
  await page.pick("climate.air_conditioner", "dry");
  assert.deepEqual(await page.calls(), [["climate", "set_hvac_mode", { entity_id: "climate.air_conditioner", hvac_mode: "dry" }]]);
  assert.equal(await shown(), false);
  assert.match(await page.tile("climate.air_conditioner").locator(".mode").textContent(), /dry/i);
  assert.equal(await page.evaluate(() => window.el._open ?? null), null);
  await page.tile("climate.air_conditioner").locator(".mode").click();
  assert.equal(await shown(), true);
  // Whole on the screen
  assert.ok(await page.evaluate(() => {
    const r = window.el.shadowRoot.querySelector(".modes").getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.height > 100;
  }));
  await page.evaluate(() => window.scrollBy(0, 40));
  await page.waitForFunction(() => !window.el.shadowRoot.querySelector(".modes").matches(":popover-open"));
  await page.tile("climate.air_conditioner").locator(".mode").click();
  await page.keyboard.press("Escape");
  assert.equal(await shown(), false);
  await page.close();
});

test("− and + move the target at once, the service is called once they stop", { skip }, async () => {
  const page = await open();
  const plus = page.tile("climate.air_conditioner").locator('.stp[data-dir="1"]');
  await plus.click();
  await plus.click();
  assert.equal(await page.tile("climate.air_conditioner").locator(".tv").textContent(), "23°");
  assert.deepEqual(await page.calls(), []);
  await page.waitForFunction(() => window.calls.length);
  assert.deepEqual(await page.calls(), [["climate", "set_temperature", { entity_id: "climate.air_conditioner", temperature: 23 }]]);
  // Leaving the page sends what waits
  await plus.click();
  await page.evaluate(() => window.el.remove());
  assert.deepEqual(await page.calls(), [["climate", "set_temperature", { entity_id: "climate.air_conditioner", temperature: 23.5 }]]);
  await page.close();
});

test("a device that is off is turned on by its mode or its bar", { skip }, async () => {
  const page = await open();
  const fan = "fan.office_fan_fan";
  await page.pick(fan, "Standard");
  assert.deepEqual(await page.calls(), [["fan", "turn_on", { entity_id: fan, preset_mode: "Standard" }]]);
  await (await page.drag(fan, 0.4))();
  assert.deepEqual(await page.calls(), [["fan", "turn_on", { entity_id: fan, percentage: 50 }]]);
  const dry = "humidifier.office_dehumidifier";
  await page.pick(dry, "boost");
  assert.deepEqual(await page.calls(), [["humidifier", "turn_on", { entity_id: dry }], ["humidifier", "set_mode", { entity_id: dry, mode: "boost" }]]);
  await page.close();
});

test("the bar of each kind: a fan mode, a humidity, an intensity, a speed given by a select", { skip }, async () => {
  const page = await open({}, {}, { midea: true });
  const sent = async (id, share) => {
    await (await page.drag(id, share))();
    return page.calls();
  };
  assert.deepEqual(await sent("climate.air_conditioner", 0.35), [["climate", "set_fan_mode", { entity_id: "climate.air_conditioner", fan_mode: "low" }]]);
  // Its start is the automatic one
  assert.deepEqual(await sent("climate.air_conditioner", -0.1), [["climate", "set_fan_mode", { entity_id: "climate.air_conditioner", fan_mode: "auto" }]]);
  assert.deepEqual(await sent("humidifier.bedroom_humidifier", 0.4), [["humidifier", "set_humidity", { entity_id: "humidifier.bedroom_humidifier", humidity: 50 }]]);
  assert.deepEqual(await sent("switch.perfume_genie_diffuser", 0.9), [["number", "set_value", { entity_id: "number.perfume_genie_perfume_amount", value: 3 }]]);
  const [[domain, service, data]] = await sent("switch.office_purifier_power", 0.98);
  assert.deepEqual([domain, service, data.option], ["select", "select_option", "High"]);
  await page.close();
});

test("the arrow keys move a bar, and the focus stays on it", { skip }, async () => {
  const page = await open();
  await page.tile("fan.ceiling_fan").locator(".bar").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.tile("fan.ceiling_fan").locator(".bar").getAttribute("aria-valuenow"), "5");
  await page.waitForFunction(() => window.calls.length);
  assert.deepEqual(await page.calls(), [["fan", "set_percentage", { entity_id: "fan.ceiling_fan", percentage: 83 }]]);
  assert.equal(await page.evaluate(() => window.el.shadowRoot.activeElement?.dataset.bar), "fan.ceiling_fan");
  await page.close();
});

const AC = "climate.air_conditioner";
const change = (page, ...args) => page.evaluate((a) => window.set(...a), args);
// Presses told to the page as a touch screen would, by finger
const touch = (page, id, steps) =>
  page.evaluate(([id, steps]) => {
    const tile = window.el.shadowRoot.querySelector(`.dev[data-id="${id}"]`);
    const bar = tile.querySelector(".bar");
    bar.setPointerCapture = () => {};
    const r = bar.getBoundingClientRect();
    for (const [type, pointerId, share, at] of steps)
      (at ? tile.querySelector(at) : bar).dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerId, clientX: r.left + r.width * share, clientY: r.top + 4 }));
  }, [id, steps]);

test("a tile keeps its height, turned off, in a mode without a target or not to be reached: the page never goes up", { skip }, async () => {
  const page = await open({ entities: ["humidifier.bedroom_humidifier", AC], columns: 1 }, {}, { midea: true });
  await page.evaluate(() => {
    document.documentElement.style.overflowAnchor = "none";
    document.body.insertAdjacentHTML("afterbegin", '<div style="height: 1200px"></div>');
    document.body.lastElementChild.remove();
    window.scrollTo(0, 1e6);
  });
  const at = () => page.evaluate(() => [window.scrollY, window.el.offsetHeight]);
  const before = await at();
  assert.ok(before[0] > 0);
  await change(page, AC, "off");
  assert.deepEqual(await at(), before);
  assert.equal(await page.tile(AC).locator(".stp:disabled").count(), 2);
  assert.equal(await page.tile(AC).locator('.bar[aria-disabled="true"]').count(), 1);
  await touch(page, AC, [["pointerdown", 1, 0.1], ["pointermove", 1, 0.9], ["pointerup", 1, 0.9]]);
  assert.deepEqual(await page.calls(), []);
  await change(page, AC, "fan_only", { temperature: null });
  assert.deepEqual(await at(), before);
  await change(page, AC, "unavailable");
  assert.deepEqual(await at(), before);
  assert.equal(await page.tile(AC).locator(".mode").isVisible(), false);
  await change(page, AC, "cool", { temperature: 22 });
  assert.deepEqual(await at(), before);
  await page.close();
});

test("a device that changes writes its own tile, no other", { skip }, async () => {
  const page = await open();
  const seen = await page.evaluate(async () => {
    const tiles = new Set();
    const o = new MutationObserver((list) => {
      for (const m of list) tiles.add((m.target.closest ? m.target : m.target.parentElement).closest(".dev")?.dataset.id ?? "else");
    });
    let read = 0;
    const { set } = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(HTMLTemplateElement.prototype, "innerHTML", { configurable: true, set(v) { read++; set.call(this, v); } });
    o.observe(window.el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    window.set("climate.air_conditioner", undefined, { current_temperature: 18 });
    await new Promise((r) => setTimeout(r, 50));
    return { tiles: [...tiles], read };
  });
  assert.deepEqual(seen, { tiles: [AC], read: 1 });
  await page.close();
});

test("the button of the modes closes its list too, which follows the device and the arrow keys", { skip }, async () => {
  const page = await open();
  const shown = () => page.evaluate(() => window.el.shadowRoot.querySelector(".modes").matches(":popover-open"));
  const button = page.tile(AC).locator(".mode");
  await button.click();
  assert.equal(await shown(), true);
  const box = await button.boundingBox();
  await page.mouse.click(box.x + 8, box.y + 8);
  assert.equal(await shown(), false);
  await button.click();
  assert.equal(await shown(), true);
  const focus = () => page.evaluate(() => window.el.shadowRoot.activeElement?.dataset.value);
  await page.keyboard.press("Home");
  const first = await focus();
  await page.keyboard.press("ArrowUp");
  assert.notEqual(await focus(), first);
  await page.keyboard.press("ArrowDown");
  assert.equal(await focus(), first);
  await change(page, AC, "heat");
  assert.deepEqual(await page.evaluate(() => [...window.el.shadowRoot.querySelectorAll('.modes [aria-checked="true"]')].map((b) => b.dataset.value)), ["heat"]);
  assert.equal(await focus(), first);
  await page.close();
});

test("another finger changes nothing to the one on a bar; a drag that the page takes back leaves the tile as it was", { skip }, async () => {
  const page = await open();
  const fan = "fan.ceiling_fan";
  await touch(page, fan, [["pointerdown", 1, 0.1], ["pointermove", 1, 0.95], ["pointerdown", 2, 0, ".name"], ["pointerup", 2, 0, ".name"], ["pointerup", 1, 0.95]]);
  assert.deepEqual(await page.calls(), [["fan", "set_percentage", { entity_id: fan, percentage: 100 }]]);
  const off = "fan.office_fan_fan";
  const look = () => page.evaluate((id) => window.el.shadowRoot.querySelector(`.dev[data-id="${id}"] .ctl`).outerHTML, off);
  const before = await look();
  await touch(page, off, [["pointerdown", 1, 0.1], ["pointermove", 1, 0.7]]);
  assert.notEqual(await look(), before);
  await touch(page, off, [["pointercancel", 1, 0]]);
  await page.waitForTimeout(50);
  assert.equal(await look(), before);
  assert.deepEqual(await page.calls(), []);
  await page.close();
});

test("nothing is sent at the limit, nor for a bar put back where it was", { skip }, async () => {
  const page = await open({}, { [AC]: { temperature: 30, max_temp: 30 } });
  await change(page, AC, "cool", { temperature: 30, max_temp: 30 });
  await page.tile(AC).locator('.stp[data-dir="1"]').click();
  await (await page.drag("fan.ceiling_fan", 0.48))();
  await page.waitForTimeout(1000);
  assert.deepEqual(await page.calls(), []);
  assert.equal(await page.tile("fan.ceiling_fan").locator(".v").textContent(), "50 %");
  await page.close();
});

test("the header holds an air conditioner of any model, at its size", { skip }, async () => {
  const variants = ["split", "portable", "window", "portasplit", "breezeless", "console", "window_box", "portable_duo"];
  for (const illustration of variants) {
    const page = await open({ entities: [{ entity: AC, illustration }, "fan.ceiling_fan"] }, {}, { midea: true });
    const { scene, device } = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const root = window.el.shadowRoot;
      return { scene: box(root.querySelector(".bscene")).height, device: box(root.querySelector(".bdev.k-aircon > svg")).height };
    });
    assert.doesNotMatch(await page.evaluate(() => window.el.shadowRoot.querySelector(".head").innerHTML), /NaN/, illustration);
    assert.ok(device > 10 && device < scene, `${illustration}: ${device} of ${scene}`);
    await page.close();
  }
});

test("read_only: the unfolded card of a device has no control either, the others keep theirs", { skip }, async () => {
  const page = await open({ devices: [{ entity: PURIFIER, read_only: true }] });
  await page.tile(PURIFIER).locator(".name").click();
  const seen = () => page.evaluate((id) => {
    const root = window.el.shadowRoot;
    const tile = root.querySelector(`.dev[data-id="${id}"]`);
    const card = root.querySelector(".panel").firstElementChild;
    return [tile.querySelectorAll(".pw, .ctl").length, card?._config.read_only, card?.shadowRoot.querySelectorAll("[data-action], [data-toggle], input").length, root.querySelectorAll(".pw").length > 3];
  }, PURIFIER);
  assert.deepEqual(await seen(), [0, true, 0, true]);
  assert.deepEqual(await page.calls(), []);
  await page.close();
});
