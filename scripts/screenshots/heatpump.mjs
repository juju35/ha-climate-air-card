// Renders the heat pump cards with the mock home and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/heatpump.mjs
import { pair, shoot } from "./harness.mjs";
import { mockHass } from "./mock.mjs";

const entity = "climate.heat_pump";
// The valve sends the heat to the hot water tank.
const dhw = { "sensor.heat_pump_three_way_valve": { state: "Domestic hot water" }, "water_heater.heat_pump_hot_water": { current_temperature: 44 } };
// Cooling on a hot day.
const cool = { [entity]: { state: "cool", hvac_action: "cooling", current_temperature: 26.5, temperature: 24 }, "sensor.heat_pump_outdoor_temperature": { state: 33 } };
// Defrosting on a freezing morning, the backup heater on.
const defrost = {
  "binary_sensor.heat_pump_defrost": { state: "on" },
  "binary_sensor.heat_pump_backup_heater": { state: "on" },
  "sensor.heat_pump_outdoor_temperature": { state: -3 },
};

await shoot({
  prefix: "heatpump",
  tag: "climate-air-heatpump-card",
  shots: [
    ...pair("card"),
    ...pair("dhw", { changes: dhw }),
    ...pair("cool", { changes: cool }),
    ...pair("defrost", { changes: defrost }),
    // The source side of the illustration (issue #90): a geothermal loop or a well in place of the outdoor unit,
    // on the same air-to-water heat pump (heating, so the brine / water flows).
    ...pair("ground", { config: { source: "ground", ground_type: "collector" } }),
    ...pair("ground-borehole", { config: { source: "ground", ground_type: "borehole" } }),
    ...pair("water", { config: { source: "water", water_type: "well" } }),
    ...pair("water-doublet", { config: { source: "water", water_type: "doublet" } }),
    ...pair("water-lake", { config: { source: "water", water_type: "lake" } }),
  ],
  setup: (s, lang) => ({ hass: mockHass(lang, s.changes), config: { entity, ...s.config } }),
});

// Heating circuits and sections (issue #185), as EMS-ESP gives them for a Bosch or Buderus heat pump.
const sectionsHass = (lang) => {
  const hass = mockHass(lang);
  const add = (id, state, friendly_name, attributes = {}) => {
    hass.states[id] = { entity_id: id, state: String(state), attributes: { friendly_name, ...attributes }, last_changed: "" };
    hass.entities[id] = { entity_id: id, platform: "mqtt" };
  };
  const temp = { device_class: "temperature", unit_of_measurement: "°C" };
  const modes = { hvac_modes: ["auto", "heat", "cool"], min_temp: 10, max_temp: 30, target_temp_step: 0.5 };
  add("climate.hc1", "heat", "HC1", { ...modes, temperature: 20 });
  add("climate.hc2", "heat", "HC2", { ...modes, temperature: 21 });
  add("sensor.hc1_flow", 38.2, "HC1 flow", temp);
  add("sensor.hc1_return", 33.1, "HC1 return", temp);
  add("sensor.hc2_flow", 31.4, "HC2 flow", temp);
  add("sensor.hc2_return", 26.9, "HC2 return", temp);
  add("switch.hc2_pump", "on", "HC2 pump");
  add("sensor.hc2_mixer", 62, "HC2 mixer", { unit_of_measurement: "%" });
  add("switch.hc2_cooling", "off", "Cooling allowed");
  add("number.hc2_cooltemp", 24, "Cooling target", { ...temp, min: 18, max: 30, step: 0.5 });
  add("select.dhw_mode", "Comfort", "Program", { options: ["Off", "Eco", "Comfort", "Auto"] });
  add("sensor.dhw_tank", 48, "Tank", temp);
  add("number.dhw_target", 52, "Target", { ...temp, min: 30, max: 70, step: 1 });
  add("binary_sensor.dhw_active", "on", "Heating");
  add("switch.dhw_summer", "off", "Summer mode");
  add("switch.dhw_disinfection", "off", "Disinfection");
  add("switch.dhw_pv", "on", "PV boost");
  add("switch.circulation", "on", "Circulation pump");
  add("input_select.circulation_mode", "Auto", "Mode", { options: ["Off", "Auto", "Always"] });
  add("sensor.aux_level", 0, "Output", { unit_of_measurement: "%" });
  add("sensor.aux_energy", 14, "Energy", { unit_of_measurement: "kWh" });
  add("number.power_limit", 80, "Power limit", { unit_of_measurement: "%", min: 0, max: 100, step: 5 });
  add("sensor.outdoor", 4, "Outdoor", temp);
  add("sensor.pressure", 1.8, "Pressure", { unit_of_measurement: "bar" });
  return hass;
};
const sections = {
  circuits: [
    { name: "Floor heating", climate: "climate.hc2", flow: "sensor.hc2_flow", return: "sensor.hc2_return", pump: "switch.hc2_pump", mixer: "sensor.hc2_mixer", open: true },
    { name: "Radiators", icon: "mdi:radiator", climate: "climate.hc1", flow: "sensor.hc1_flow", return: "sensor.hc1_return" },
  ],
  sections: [
    { type: "cooling", entities: ["switch.hc2_cooling", "number.hc2_cooltemp"] },
    {
      type: "hot_water",
      open: true,
      entities: [
        { entity: "binary_sensor.dhw_active", name: "Heating" },
        "sensor.dhw_tank",
        "number.dhw_target",
        "select.dhw_mode",
        { entity: "switch.dhw_summer", icon: "mdi:weather-sunny" },
        { entity: "switch.dhw_disinfection", icon: "mdi:fire", confirm: true },
        { entity: "switch.dhw_pv", icon: "mdi:solar-power" },
      ],
    },
    { type: "circulation", entities: ["switch.circulation", "input_select.circulation_mode"] },
    { type: "backup_heater", entities: ["sensor.aux_level", "sensor.aux_energy"] },
    { type: "system", entities: ["sensor.outdoor", "sensor.pressure", "number.power_limit"] },
  ],
};
await shoot({
  prefix: "heatpump",
  tag: "climate-air-heatpump-card",
  shots: pair("sections"),
  icons: ["mdi:weather-sunny", "mdi:solar-power"],
  setup: (_s, lang) => ({ hass: sectionsHass(lang), config: { entity, ...sections } }),
});

// Measured but not controlled (issue #90): the entity is an electrical power sensor with no device, every
// monitoring entity set in `entities`. Read-only, running above the power threshold, with its COP and readings.
const meteredHass = (lang) => {
  const hass = mockHass(lang);
  const add = (id, state, friendly_name, attributes = {}) => {
    hass.states[id] = { entity_id: id, state: String(state), attributes: { friendly_name, ...attributes }, last_changed: "" };
    hass.entities[id] = { entity_id: id, platform: "modbus" }; // no device_id: Modbus platform sensors
  };
  add("sensor.heatpump_power", 5100, "Heat pump power", { device_class: "power", unit_of_measurement: "W" });
  add("sensor.heatpump_heat", 18.4, "Heat pump heat output", { device_class: "power", unit_of_measurement: "kW" });
  add("sensor.heatpump_cop", 4.2, "Heat pump COP");
  add("sensor.heatpump_cop_today", 3.4, "Heat pump COP today");
  add("sensor.heatpump_scop", 3.5, "Heat pump SCOP");
  add("sensor.heatpump_flow", 35, "Heat pump flow temperature", { device_class: "temperature", unit_of_measurement: "°C" });
  add("sensor.heatpump_return", 30, "Heat pump return temperature", { device_class: "temperature", unit_of_measurement: "°C" });
  add("sensor.heatpump_rate", 1200, "Heat pump flow rate", { unit_of_measurement: "l/h" });
  add("sensor.heatpump_energy", 1850, "Heat pump electrical energy", { device_class: "energy", unit_of_measurement: "kWh" });
  add("sensor.heatpump_heat_energy", 6.2, "Heat pump heat energy", { device_class: "energy", unit_of_measurement: "MWh" });
  add("weather.home", "sunny", "Home", { temperature: 7, temperature_unit: "°C" });
  return hass;
};

await shoot({
  prefix: "heatpump",
  tag: "climate-air-heatpump-card",
  shots: [...pair("metered")],
  setup: (_s, lang) => ({
    hass: meteredHass(lang),
    config: {
      entity: "sensor.heatpump_power",
      name: "Heat pump",
      source: "water",
      water_type: "well",
      outdoor_temp: "weather.home",
      entities: {
        heat_power: "sensor.heatpump_heat",
        cop: "sensor.heatpump_cop",
        cop_today: "sensor.heatpump_cop_today",
        scop: "sensor.heatpump_scop",
        flow_temp: "sensor.heatpump_flow",
        return_temp: "sensor.heatpump_return",
        flow_rate: "sensor.heatpump_rate",
        energy: "sensor.heatpump_energy",
        heat_energy: "sensor.heatpump_heat_energy",
      },
    },
  }),
});

await shoot({
  prefix: "heatpump",
  tag: "climate-air-heatpump-mini-card",
  shots: [...pair("mini")],
  setup: (_s, lang) => ({ hass: mockHass(lang), config: { entity } }),
});
