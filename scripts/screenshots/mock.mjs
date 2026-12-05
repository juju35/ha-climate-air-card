// Mock home for the screenshots (and the unit tests): three air purifiers, two fans, a ceiling fan, an air conditioner and an
// air-to-water heat pump with its hot water tank, a humidifier, an essential oil diffuser and a dehumidifier, with the
// entities their integrations expose (Xiaomi Home, HomeKit, Midea style), named in English or French (the screenshots
// use English, the unit tests both), and a heat-only thermostat the cards leave out.
// mockHass(lang, changes) — changes: { entity_id: { state?, ...attributes } } applied on top.
// `office` has no icon on purpose: the overview grouped by area falls back to mdi:texture-box.
const AREAS = {
  living_room: { en: "Living room", fr: "Séjour", icon: "mdi:sofa" },
  bedroom: { en: "Bedroom", fr: "Chambre", icon: "mdi:bed" },
  office: { en: "Office", fr: "Bureau" },
};

// [device, area, names, entities: [entity_id, names, state, attributes]]
const DEVICES = [
  ["dev_p1", "living_room", { en: "Living room purifier", fr: "Purificateur séjour" }, [
    ["fan.living_room_purifier_air_purifier", null, "on",
      { preset_modes: ["Auto", "Sleep", "Favorite"], preset_mode: "Auto", percentage: 33, percentage_step: 33.333, supported_features: 57 }],
    ["sensor.living_room_purifier_pm2_5_density", { en: "PM2.5 density", fr: "Densité PM2.5" }, 6, { device_class: "pm25", unit_of_measurement: "µg/m³" }],
    ["sensor.living_room_purifier_temperature", { en: "Temperature", fr: "Température" }, 21.5, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.living_room_purifier_relative_humidity", { en: "Humidity", fr: "Humidité" }, 48, { device_class: "humidity", unit_of_measurement: "%" }],
    ["sensor.living_room_purifier_filter_life_level", { en: "Filter life level", fr: "Durée de vie du filtre" }, 76, { unit_of_measurement: "%" }],
    ["sensor.living_room_purifier_filter_used_time", { en: "Filter used time", fr: "Utilisation du filtre" }, 820, { unit_of_measurement: "h" }],
    ["number.living_room_purifier_favorite_fan_level", { en: "Favorite level", fr: "Niveau favori" }, 10, { min: 1, max: 14, step: 1 }],
    ["switch.living_room_purifier_physical_controls_locked", { en: "Child lock", fr: "Sécurité enfant" }, "on", {}],
    ["switch.living_room_purifier_alarm", { en: "Alarm", fr: "Alarme" }, "off", {}],
    ["light.living_room_purifier_indicator_light", { en: "Indicator light", fr: "Voyant" }, "on", {}],
  ]],
  ["dev_p2", "bedroom", { en: "Bedroom purifier", fr: "Purificateur chambre" }, [
    ["fan.bedroom_purifier", null, "on", { preset_modes: ["auto"], preset_mode: "auto", percentage: 40, percentage_step: 1, supported_features: 57 }],
    ["sensor.bedroom_purifier_pm2_5_density", { en: "PM2.5 Density", fr: "Densité PM2.5" }, 18, { device_class: "pm25", unit_of_measurement: "µg/m³" }],
    ["sensor.bedroom_purifier_pm10_density", { en: "PM10 Density", fr: "Densité PM10" }, 22, { device_class: "pm10", unit_of_measurement: "µg/m³" }],
    ["sensor.bedroom_purifier_air_quality", { en: "Air Quality", fr: "Qualité de l'air" }, 3, { device_class: "aqi" }],
    ["sensor.bedroom_purifier_filter_lifetime", { en: "Filter lifetime", fr: "Durée de vie du filtre" }, 8, { unit_of_measurement: "%" }],
    ["sensor.bedroom_purifier_air_purifier_status", { en: "Air Purifier Status", fr: "Statut" }, "purifying",
      { device_class: "enum", options: ["inactive", "idle", "purifying"] }],
    ["select.bedroom_purifier_air_purifier_mode", { en: "Air Purifier Mode", fr: "Mode" }, "automatic", { options: ["automatic", "manual"] }],
  ]],
  ["dev_dyson", "living_room", { en: "Dyson Pure Cool", fr: "Dyson Pure Cool" }, [
    ["fan.dyson_pure_cool", null, "on", { preset_modes: ["Auto", "Manual"], preset_mode: "Auto", percentage: 30, percentage_step: 10, oscillating: true, supported_features: 57 }],
    ["sensor.dyson_pure_cool_pm_2_5", { en: "PM 2.5", fr: "PM 2.5" }, 5, { device_class: "pm25", unit_of_measurement: "µg/m³" }],
    ["sensor.dyson_pure_cool_pm_10", { en: "PM 10", fr: "PM 10" }, 9, { device_class: "pm10", unit_of_measurement: "µg/m³" }],
    ["sensor.dyson_pure_cool_volatile_organic_compounds", { en: "Volatile organic compounds", fr: "Composés organiques volatils" }, 4, {}],
    ["sensor.dyson_pure_cool_nitrogen_dioxide", { en: "Nitrogen dioxide", fr: "Dioxyde d'azote" }, 1, {}],
    ["sensor.dyson_pure_cool_temperature", { en: "Temperature", fr: "Température" }, 22, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.dyson_pure_cool_humidity", { en: "Humidity", fr: "Humidité" }, 50, { device_class: "humidity", unit_of_measurement: "%" }],
    ["sensor.dyson_pure_cool_carbon_filter_life", { en: "Carbon filter life", fr: "Durée du filtre charbon" }, 94, { unit_of_measurement: "%" }],
    ["sensor.dyson_pure_cool_hepa_filter_life", { en: "HEPA filter life", fr: "Durée du filtre HEPA" }, 76, { unit_of_measurement: "%" }],
    ["switch.dyson_pure_cool_night_mode", { en: "Night mode", fr: "Mode nuit" }, "off", {}],
  ]],
  ["dev_f1", "bedroom", { en: "Bedroom fan", fr: "Ventilateur chambre" }, [
    ["fan.bedroom_fan_fan", { en: "Fan", fr: "Fan" }, "on",
      { preset_modes: ["Natural wind", "Straight wind"], preset_mode: "Natural wind", oscillating: true, percentage: 45, percentage_step: 1, supported_features: 59 }],
    ["sensor.bedroom_fan_temperature", { en: "Temperature", fr: "Température" }, 24, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.bedroom_fan_relative_humidity", { en: "Humidity", fr: "Humidité" }, 52, { device_class: "humidity", unit_of_measurement: "%" }],
    ["number.bedroom_fan_horizontal_angle", { en: "Angle", fr: "Angle" }, 90, { min: 30, max: 150, step: 30, unit_of_measurement: "°" }],
    ["number.bedroom_fan_countdown_time", { en: "Countdown", fr: "Minuterie" }, 0, { min: 0, max: 480, step: 60, unit_of_measurement: "min" }],
    ["button.bedroom_fan_turn_left", { en: "Turn left", fr: "Tourner à gauche" }, "unknown", {}],
    ["button.bedroom_fan_turn_right", { en: "Turn right", fr: "Tourner à droite" }, "unknown", {}],
    ["switch.bedroom_fan_physical_controls_locked", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
    ["switch.bedroom_fan_alarm", { en: "Sound", fr: "Son" }, "off", {}],
    ["light.bedroom_fan_indicator_light", { en: "Indicator light", fr: "Voyant" }, "off", {}],
  ]],
  // A heat recovery ventilation unit (Zehnder ComfoAir Q through ComfoConnect style): three levels, the temperatures of
  // its four air streams, its bypass closed, airflow, CO₂, extract humidity, power, filter days left and boost.
  ["dev_vmc", "office", { en: "Ventilation", fr: "VMC" }, [
    ["fan.ventilation", null, "on", { preset_modes: ["auto"], preset_mode: null, percentage: 67, percentage_step: 33.333, speed_count: 3, supported_features: 57 }],
    ["sensor.ventilation_outdoor_air_temperature", { en: "Outdoor air temperature", fr: "Température air extérieur" }, 4.2, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.ventilation_supply_air_temperature", { en: "Supply air temperature", fr: "Température air soufflé" }, 18.1, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.ventilation_extract_air_temperature", { en: "Extract air temperature", fr: "Température air repris" }, 21.3, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.ventilation_exhaust_air_temperature", { en: "Exhaust air temperature", fr: "Température air rejeté" }, 7.4, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.ventilation_bypass_state", { en: "Bypass state", fr: "État du bypass" }, 0, { unit_of_measurement: "%" }],
    ["sensor.ventilation_supply_airflow", { en: "Supply airflow", fr: "Débit d'air soufflé" }, 185, { unit_of_measurement: "m³/h" }],
    ["sensor.ventilation_co2", { en: "CO₂", fr: "CO₂" }, 640, { device_class: "carbon_dioxide", unit_of_measurement: "ppm" }],
    ["sensor.ventilation_extract_humidity", { en: "Extract humidity", fr: "Humidité reprise" }, 48, { device_class: "humidity", unit_of_measurement: "%" }],
    ["sensor.ventilation_power_usage", { en: "Power usage", fr: "Consommation" }, 34, { device_class: "power", unit_of_measurement: "W" }],
    ["sensor.ventilation_filter_days_remaining", { en: "Filter days remaining", fr: "Jours restants du filtre" }, 58, { unit_of_measurement: "d" }],
    ["switch.ventilation_boost", { en: "Boost", fr: "Boost" }, "off", {}],
  ]],
  // A ceiling fan (Bond style): six speeds, forward / reverse, and its own light, on.
  ["dev_cf", "living_room", { en: "Ceiling fan", fr: "Ventilateur de plafond" }, [
    ["fan.ceiling_fan", null, "on", { percentage: 50, percentage_step: 16.667, speed_count: 6, direction: "forward", supported_features: 53 }],
    ["light.ceiling_fan_light", { en: "Light", fr: "Lumière" }, "on", { brightness: 200, color_mode: "brightness", supported_color_modes: ["brightness"] }],
  ]],
  ["dev_f2", "office", { en: "Office fan", fr: "Ventilateur bureau" }, [
    ["fan.office_fan_fan", { en: "Fan", fr: "Fan" }, "off",
      { preset_modes: ["Natural", "Standard"], preset_mode: "Natural", oscillating: false, percentage: 100, percentage_step: 25, supported_features: 59 }],
  ]],
  ["dev_ac", "living_room", { en: "Air conditioner", fr: "Climatiseur" }, [
    ["climate.air_conditioner", null, "cool", {
      hvac_modes: ["off", "auto", "cool", "dry", "heat", "fan_only"], min_temp: 16, max_temp: 30, target_temp_step: 0.5,
      fan_modes: ["silent", "low", "medium", "high", "full", "auto"], preset_modes: ["none", "comfort", "eco", "boost", "sleep", "away"],
      swing_modes: ["off", "vertical", "horizontal", "both"], current_temperature: 25.5, temperature: 22, fan_mode: "auto",
      swing_horizontal_modes: ["off", "auto", "left", "center", "right"], swing_horizontal_mode: "off",
      preset_mode: "none", swing_mode: "vertical", supported_features: 953 }],
    ["sensor.air_conditioner_indoor_temperature", { en: "Indoor temperature", fr: "Température intérieure" }, 25.5, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.air_conditioner_outdoor_temperature", { en: "Outdoor temperature", fr: "Température extérieure" }, 31, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.air_conditioner_real_time_power", { en: "Real-time power", fr: "Puissance" }, 640, { device_class: "power", unit_of_measurement: "W" }],
    ["sensor.air_conditioner_compressor_power", { en: "Compressor power", fr: "Puissance compresseur" }, 520, { device_class: "power", unit_of_measurement: "W" }],
    ["sensor.air_conditioner_compressor_frequency", { en: "Compressor frequency", fr: "Fréquence compresseur" }, 52, { device_class: "frequency", unit_of_measurement: "Hz" }],
    ["sensor.air_conditioner_target_compressor_frequency", { en: "Target compressor frequency", fr: "Fréquence cible" }, 55, { device_class: "frequency", unit_of_measurement: "Hz" }],
    ["binary_sensor.air_conditioner_full_dust", { en: "Full dust", fr: "Filtre encrassé" }, "off", { device_class: "problem" }],
    ["switch.air_conditioner_eco", { en: "Eco", fr: "Éco" }, "off", {}],
    ["switch.air_conditioner_screen_display", { en: "Screen display", fr: "Écran" }, "on", {}],
    ["switch.air_conditioner_self_clean", { en: "Self clean", fr: "Autonettoyage" }, "off", {}],
    ["switch.air_conditioner_prompt_tone", { en: "Prompt tone", fr: "Bip" }, "on", {}],
    ["button.air_conditioner_reset_filter_counters", { en: "Reset filter counters", fr: "Réinitialiser le filtre" }, "unknown", {}],
  ]],
  // An evaporative humidifier (Smartmi style), humidifying, and a dehumidifier (Midea style), off.
  ["dev_hum", "bedroom", { en: "Bedroom humidifier", fr: "Humidificateur chambre" }, [
    ["humidifier.bedroom_humidifier", null, "on", {
      device_class: "humidifier", humidity: 55, current_humidity: 48, min_humidity: 30, max_humidity: 80,
      available_modes: ["auto", "sleep", "boost"], mode: "auto", action: "humidifying", supported_features: 1 }],
    ["sensor.bedroom_humidifier_water_level", { en: "Water level", fr: "Niveau d'eau" }, 60, { unit_of_measurement: "%" }],
    ["sensor.bedroom_humidifier_temperature", { en: "Temperature", fr: "Température" }, 21, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.bedroom_humidifier_filter_life_level", { en: "Filter life level", fr: "Durée de vie du filtre" }, 82, { unit_of_measurement: "%" }],
    ["switch.bedroom_humidifier_child_lock", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
    ["light.bedroom_humidifier_indicator_light", { en: "Indicator light", fr: "Voyant" }, "on", {}],
  ]],
  // A VOCOlinc FlowerBud essential oil diffuser (HomeKit Device), as it shows up: its humidifier entity (a 100 %
  // target, no action), its mood light (magenta) and its spray quantity (1 to 5).
  ["dev_diff", "living_room", { en: "Living room diffuser", fr: "Diffuseur séjour" }, [
    ["humidifier.living_room_diffuser", null, "on", {
      device_class: "humidifier", humidity: 100, current_humidity: 40, min_humidity: 0, max_humidity: 100,
      available_modes: ["normal", "auto"], mode: "normal", supported_features: 1 }],
    ["light.living_room_diffuser_mood_light", { en: "Mood Light", fr: "Mood Light" }, "on", { color_mode: "hs", brightness: 230, hs_color: [292, 75], rgb_color: [224, 64, 251], supported_color_modes: ["color_temp", "hs"] }],
    ["number.living_room_diffuser_spray_quantity", { en: "Spray quantity", fr: "Spray quantity" }, 3, { min: 1, max: 5, step: 1, mode: "auto" }],
  ]],
  // A Rituals Perfume Genie: an essential oil diffuser exposed as a switch, with its perfume amount (1 to 3), its room
  // size (m²), its cartridge fill, the fragrance, the battery and the charging and cartridge binary sensors.
  ["dev_rituals", "living_room", { en: "Perfume Genie", fr: "Perfume Genie" }, [
    ["switch.perfume_genie_diffuser", { en: "Diffuser", fr: "Diffuseur" }, "on", {}],
    ["number.perfume_genie_perfume_amount", { en: "Perfume amount", fr: "Quantité de parfum" }, 2, { min: 1, max: 3, step: 1, mode: "auto" }],
    ["select.perfume_genie_room_size_square_meter", { en: "Room size", fr: "Taille de la pièce" }, "30", { options: ["15", "30", "60", "100"] }],
    ["sensor.perfume_genie_fill", { en: "Fill", fr: "Remplissage" }, 72, { unit_of_measurement: "%" }],
    ["sensor.perfume_genie_perfume", { en: "Perfume", fr: "Parfum" }, "Jasmine", {}],
    ["sensor.perfume_genie_battery", { en: "Battery", fr: "Batterie" }, 86, { device_class: "battery", unit_of_measurement: "%" }],
    ["binary_sensor.perfume_genie_charging", { en: "Charging", fr: "En charge" }, "off", { device_class: "battery_charging" }],
    ["binary_sensor.perfume_genie_cartridge", { en: "Cartridge", fr: "Cartouche" }, "on", {}],
    ["sensor.perfume_genie_wifi", { en: "Wi-Fi", fr: "Wi-Fi" }, 80, { unit_of_measurement: "%" }],
  ]],
  ["dev_dehum", "office", { en: "Office dehumidifier", fr: "Déshumidificateur bureau" }, [
    ["humidifier.office_dehumidifier", null, "off", {
      device_class: "dehumidifier", humidity: 50, current_humidity: 62, min_humidity: 35, max_humidity: 85,
      available_modes: ["normal", "boost"], mode: "normal", action: "off", supported_features: 1 }],
    ["sensor.office_dehumidifier_tank_level", { en: "Tank level", fr: "Niveau du bac" }, 30, { unit_of_measurement: "%" }],
    ["binary_sensor.office_dehumidifier_tank_full", { en: "Tank full", fr: "Bac plein" }, "off", { device_class: "problem" }],
  ]],
  // An air-to-water heat pump (Daikin Altherma style): its climate entity, its hot water tank and its three-way valve.
  ["dev_hp", "office", { en: "Heat pump", fr: "Pompe à chaleur" }, [
    ["climate.heat_pump", null, "heat", {
      hvac_modes: ["off", "heat", "cool", "auto"], hvac_action: "heating", min_temp: 15, max_temp: 28, target_temp_step: 0.5,
      current_temperature: 20.5, temperature: 21, preset_modes: ["none", "comfort", "eco"], preset_mode: "comfort", supported_features: 401 }],
    ["water_heater.heat_pump_hot_water", { en: "Hot water", fr: "Eau chaude" }, "heat_pump", {
      current_temperature: 52, temperature: 55, min_temp: 30, max_temp: 65, target_temp_step: 1,
      operation_list: ["off", "eco", "heat_pump", "performance"], operation_mode: "heat_pump" }],
    ["sensor.heat_pump_outdoor_temperature", { en: "Outdoor temperature", fr: "Température extérieure" }, 4, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["sensor.heat_pump_three_way_valve", { en: "Three-way valve", fr: "Vanne trois voies" }, "Space heating", {}],
    ["sensor.heat_pump_power", { en: "Power", fr: "Puissance" }, 1250, { device_class: "power", unit_of_measurement: "W" }],
    ["sensor.heat_pump_compressor_frequency", { en: "Compressor frequency", fr: "Fréquence compresseur" }, 48, { device_class: "frequency", unit_of_measurement: "Hz" }],
    ["binary_sensor.heat_pump_defrost", { en: "Defrost", fr: "Dégivrage" }, "off", {}],
    ["binary_sensor.heat_pump_backup_heater", { en: "Backup heater", fr: "Appoint électrique" }, "off", {}],
  ]],
];

// SwitchBot devices, added by mockHass(lang, changes, { switchbot: true }) only, so that the other captures and the unit
// tests keep their home: an Air Purifier Table (Bluetooth, PM2.5, an air quality level as a word, the filter usage in
// hours), a Circulator Fan (Bluetooth, oscillating) and an Evaporative Humidifier (Bluetooth, its tank level as a word).
const SWITCHBOT_DEVICES = [
  ["dev_sb_p", "office", { en: "Study purifier", fr: "Purificateur bureau" }, [
    ["fan.study_purifier", null, "on", { preset_modes: ["level_1", "level_2", "level_3", "auto", "sleep", "pet"], preset_mode: "auto", percentage: 66, percentage_step: 33.333, supported_features: 57 }],
    ["sensor.study_purifier_pm2_5", { en: "PM2.5", fr: "PM2.5" }, 9, { device_class: "pm25", unit_of_measurement: "µg/m³" }],
    ["sensor.study_purifier_air_quality_level", { en: "Air quality level", fr: "Niveau de qualité de l'air" }, "good", { device_class: "enum", options: ["excellent", "good", "moderate", "unhealthy"] }],
    ["sensor.study_purifier_filter_usage", { en: "Filter usage", fr: "Utilisation du filtre" }, 620, { device_class: "duration", unit_of_measurement: "h" }],
    ["switch.study_purifier_child_lock", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
    ["switch.study_purifier_wireless_charging", { en: "Wireless charging", fr: "Recharge sans fil" }, "on", {}],
  ]],
  ["dev_sb_f", "office", { en: "Study fan", fr: "Ventilateur bureau" }, [
    ["fan.study_fan", null, "on", { preset_modes: ["normal", "natural", "sleep", "baby"], preset_mode: "normal", percentage: 60, percentage_step: 1, oscillating: true, supported_features: 59 }],
  ]],
  // SwitchBot Cloud: an Air Purifier PM2.5 (the one without a table) and a Standing Circulator Fan (« Standing Fan »).
  ["dev_sb_p2", "office", { en: "Hall purifier", fr: "Purificateur entrée" }, [
    ["fan.hall_purifier", null, "on", { preset_modes: ["normal", "auto", "sleep", "pet"], preset_mode: "auto", supported_features: 56 }],
  ]],
  ["dev_sb_f2", "office", { en: "Hall fan", fr: "Ventilateur entrée" }, [
    ["fan.hall_fan", null, "on", { preset_modes: ["direct", "natural", "sleep", "baby"], preset_mode: "natural", percentage: 45, percentage_step: 1, supported_features: 57 }],
    ["sensor.hall_fan_battery", { en: "Battery", fr: "Batterie" }, 80, { device_class: "battery", unit_of_measurement: "%" }],
  ]],
  ["dev_sb_h", "office", { en: "Study humidifier", fr: "Humidificateur bureau" }, [
    ["humidifier.study_humidifier", null, "on", {
      device_class: "humidifier", humidity: 55, current_humidity: 41, min_humidity: 1, max_humidity: 99,
      available_modes: ["high", "medium", "low", "quiet", "target_humidity", "sleep", "auto", "drying_filter"], mode: "auto", action: "humidifying", supported_features: 1 }],
    ["sensor.study_humidifier_water_level", { en: "Water level", fr: "Niveau d'eau" }, "medium", { device_class: "enum", options: ["empty", "low", "medium", "high"] }],
    ["sensor.study_humidifier_temperature", { en: "Temperature", fr: "Température" }, 21, { device_class: "temperature", unit_of_measurement: "°C" }],
    ["switch.study_humidifier_child_lock", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
  ]],
];

// Midea devices (core Midea integration), added by mockHass(lang, changes, { midea: true }) only: an air purifier driven
// by its power switch (no fan entity: its mode, detection mode and fan speed are selects), a tower dehumidifier (its
// tank level in %, a full-tank sensor, its fan speed a select), a tower fan and a Breezeless wall air conditioner.
const MIDEA_DEVICES = [
  ["dev_md_p", "office", { en: "Office purifier", fr: "Purificateur bureau" }, [
    ["switch.office_purifier_power", { en: "Power", fr: "Alimentation" }, "on", {}],
    ["sensor.office_purifier_pm25", { en: "PM2.5", fr: "PM2.5" }, 14, { device_class: "pm25", unit_of_measurement: "µg/m³" }],
    ["sensor.office_purifier_tvoc", { en: "TVOC", fr: "COVT" }, 0.12, { device_class: "volatile_organic_compounds_parts", unit_of_measurement: "ppm" }],
    ["sensor.office_purifier_filter1_life", { en: "Filter 1 life level", fr: "Durée de vie du filtre 1" }, 72, { unit_of_measurement: "%" }],
    ["select.office_purifier_mode", { en: "Mode", fr: "Mode" }, "auto", { options: ["auto", "manual", "sleep"] }],
    ["select.office_purifier_detect_mode", { en: "Detect mode", fr: "Mode de détection" }, "pm25", { options: ["off", "pm25", "methanal"] }],
    ["select.office_purifier_fan_speed", { en: "Fan speed", fr: "Vitesse du ventilateur" }, "Medium", { options: ["Lowest", "Low", "Medium", "High", "Auto"] }],
    ["switch.office_purifier_child_lock", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
  ]],
  ["dev_md_d", "bedroom", { en: "Bedroom dehumidifier", fr: "Déshumidificateur chambre" }, [
    ["humidifier.bedroom_dehumidifier", null, "on", {
      device_class: "dehumidifier", humidity: 50, current_humidity: 63, min_humidity: 35, max_humidity: 85,
      available_modes: ["Set", "Auto", "Continuous", "Clothes drying"], mode: "Auto", action: "drying", supported_features: 1 }],
    ["sensor.bedroom_dehumidifier_tank_level", { en: "Tank level", fr: "Niveau du réservoir" }, 40, { unit_of_measurement: "%" }],
    ["binary_sensor.bedroom_dehumidifier_tank_full", { en: "Tank full", fr: "Réservoir plein" }, "off", { device_class: "problem" }],
    ["select.bedroom_dehumidifier_fan_speed", { en: "Fan speed", fr: "Vitesse du ventilateur" }, "High", { options: ["Lowest", "Low", "Medium", "High", "Auto"] }],
    ["switch.bedroom_dehumidifier_child_lock", { en: "Child lock", fr: "Sécurité enfant" }, "off", {}],
  ]],
  ["dev_md_f", "office", { en: "Office tower fan", fr: "Ventilateur colonne bureau" }, [
    ["fan.office_tower_fan", null, "on", { preset_modes: ["normal", "natural", "sleep"], preset_mode: "normal", percentage: 66, percentage_step: 33.333, oscillating: true, supported_features: 59 }],
  ]],
  ["dev_md_ac", "bedroom", { en: "Bedroom Breezeless", fr: "Breezeless chambre" }, [
    ["climate.bedroom_breezeless", null, "cool", {
      hvac_modes: ["off", "auto", "cool", "dry", "heat", "fan_only"], min_temp: 16, max_temp: 30, target_temp_step: 0.5,
      fan_modes: ["silent", "low", "medium", "high", "full", "auto"], fan_mode: "auto", swing_modes: ["off", "vertical", "horizontal", "both"], swing_mode: "vertical",
      current_temperature: 27, temperature: 23, hvac_action: "cooling", supported_features: 425 }],
    ["sensor.bedroom_breezeless_outdoor_temperature", { en: "Outdoor temperature", fr: "Température extérieure" }, 31, { device_class: "temperature", unit_of_measurement: "°C" }],
  ]],
];

// A standing fan with no smart features of its own, on a Zigbee smart plug that meters it (26 W: its second of three
// speeds), driven over infrared by a Zigbee IR blaster (Zigbee2MQTT); added by mockHass(lang, changes, { plug: true }).
const PLUG_DEVICES = [
  ["dev_plug", "living_room", { en: "Living room fan", fr: "Ventilateur séjour" }, [
    ["switch.living_room_fan_plug", { en: "Plug", fr: "Prise" }, "on", {}],
    ["sensor.living_room_fan_plug_power", { en: "Power", fr: "Puissance" }, 26.4, { device_class: "power", unit_of_measurement: "W", state_class: "measurement" }],
    ["sensor.living_room_fan_plug_energy", { en: "Energy", fr: "Énergie" }, 0.21, { device_class: "energy", unit_of_measurement: "kWh", state_class: "total_increasing" }],
  ]],
  ["dev_irb", "living_room", { en: "IR blaster", fr: "Émetteur IR" }, [
    ["text.ir_blaster_ir_code_to_send", { en: "IR code to send", fr: "Code IR à envoyer" }, "", {}],
  ]],
];

// The IR keys of that fan, sent through the blaster's « IR code to send » text entity (the codes are made up).
const irCode = (value) => ({ action: "text.set_value", target: { entity_id: "text.ir_blaster_ir_code_to_send" }, data: { value } });
export const IR_FAN = {
  speeds: [irCode("B1SPEED1"), irCode("B1SPEED2"), irCode("B1SPEED3")],
  modes: { normal: irCode("B1NORMAL"), natural: irCode("B1NATURE"), sleep: irCode("B1SLEEP") },
  oscillate: irCode("B1SWING"),
  timer: irCode("B1TIMER"),
  buttons: [{ name: "Ionizer", icon: "mdi:creation-outline", action: irCode("B1ION") }],
};

// What Home Assistant itself translates: the climate modes, and the climate fan, swing and preset values it knows.
// Integration-specific values (Xiaomi Home presets, Midea's silent / full fan modes, HomeKit modes) are left raw,
// as Home Assistant does: the cards translate them.
const LABELS = {
  en: {
    off: "Off", cool: "Cool", heat: "Heat", dry: "Dry", auto: "Auto", fan_only: "Fan only", heat_cool: "Heat/Cool",
    low: "Low", medium: "Medium", high: "High", none: "None", comfort: "Comfort", eco: "Eco", boost: "Boost", sleep: "Sleep",
    away: "Away", vertical: "Vertical", horizontal: "Horizontal", both: "Both", heating: "Heating", idle: "Idle",
    heat_pump: "Heat pump", performance: "Performance", normal: "Normal",
  },
  fr: {
    off: "Arrêt", cool: "Froid", heat: "Chaud", dry: "Déshumidification", auto: "Automatique", fan_only: "Ventilation",
    heat_cool: "Chaud/Froid", low: "Faible", medium: "Moyen", high: "Élevé", none: "Aucun", comfort: "Confort", eco: "Éco",
    boost: "Boost", sleep: "Nuit", away: "Absent", vertical: "Vertical", horizontal: "Horizontal", both: "Les deux",
    heating: "Chauffe", idle: "Inactif", heat_pump: "Pompe à chaleur", performance: "Performance", normal: "Normal",
  },
};

// The integration (and maker) of each mock device, for the brand badge on the header icon.
const BRANDS = {
  dev_p1: ["xiaomi_home"],
  dev_p2: ["xiaomi_miio"],
  dev_dyson: ["dyson_local"],
  dev_f1: ["xiaomi_home"],
  dev_f2: ["xiaomi_miio"],
  dev_ac: ["midea_ac_lan"],
  dev_hum: ["xiaomi_home"],
  dev_diff: ["homekit_controller", "VOCOlinc"],
  dev_rituals: ["rituals_perfume_genie", "Rituals"],
  dev_dehum: ["midea_ac_lan"],
  dev_hp: ["daikin_onecta"],
  dev_vmc: ["comfoconnect", "Zehnder"],
  dev_cf: ["bond", "Olibra"],
  dev_sb_p: ["switchbot", "switchbot", "Air Purifier Table US"],
  dev_sb_f: ["switchbot", "switchbot", "Circulator Fan"],
  dev_sb_h: ["switchbot", "switchbot", "Evaporative Humidifier"],
  dev_sb_p2: ["switchbot_cloud", "SwitchBot", "Air Purifier PM2.5"],
  dev_sb_f2: ["switchbot_cloud", "SwitchBot", "Standing Fan"],
  dev_md_p: ["midea", "Midea", "Air Purifier"],
  dev_md_d: ["midea", "Midea", "Dehumidifier"],
  dev_md_f: ["midea", "Midea", "Fan"],
  dev_md_ac: ["midea", "Midea", "Air Conditioner"],
  dev_plug: ["mqtt", "Tuya", "TS011F"],
  dev_irb: ["mqtt", "Tuya", "ZS06"],
};

export const mockHass = (lang = "en", changes = {}, { switchbot = false, midea = false, plug = false } = {}) => {
  const states = {};
  const entities = {};
  const devices = {};
  const areas = Object.fromEntries(Object.entries(AREAS).map(([area_id, n]) => [area_id, { area_id, name: n[lang], icon: n.icon || null }]));
  for (const [dev, area_id, names, items] of [...DEVICES, ...(switchbot ? SWITCHBOT_DEVICES : []), ...(midea ? MIDEA_DEVICES : []), ...(plug ? PLUG_DEVICES : [])]) {
    const [platform = "mock", manufacturer, model] = BRANDS[dev] || [];
    devices[dev] = { id: dev, name: names[lang], name_by_user: null, area_id, ...(manufacturer ? { manufacturer } : {}), ...(model ? { model } : {}) };
    for (const [entity_id, n, state, attributes] of items) {
      const friendly_name = n ? `${names[lang]} ${n[lang]}` : names[lang];
      const { state: s = state, ...attrs } = changes[entity_id] || {};
      entities[entity_id] = { entity_id, device_id: dev, area_id: null, platform };
      states[entity_id] = { entity_id, state: String(s), attributes: { friendly_name, ...attributes, ...attrs }, last_changed: "" };
    }
  }
  // A heat-only wall thermostat with no device (nor area): not an air conditioner, so the cards leave it out
  // (ha-heating-card shows it).
  const { state: bath = "heat", ...bathAttrs } = changes["climate.bathroom_thermostat"] || {};
  states["climate.bathroom_thermostat"] = {
    entity_id: "climate.bathroom_thermostat",
    state: bath,
    attributes: {
      friendly_name: "Bathroom thermostat", hvac_modes: ["off", "heat"], hvac_action: "idle", current_temperature: 21, temperature: 21,
      supported_features: 385, ...bathAttrs,
    },
  };
  entities["climate.bathroom_thermostat"] = { entity_id: "climate.bathroom_thermostat", platform: "mock" };
  return {
    states,
    entities,
    devices,
    areas,
    language: lang,
    locale: { language: lang },
    config: { unit_system: { temperature: "°C" } },
    labels: LABELS[lang],
  };
};
