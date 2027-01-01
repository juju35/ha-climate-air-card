# Changelog

## 2.45.0 - 2027-01-01

### Features
- **Heat pump: `entities.status`**: a sensor that says what the pump does, like EMS-ESP's activity, gives the words of the status pill (#191).
- **Heat pump: a single *Hot water***: the tank found on the device joins the `hot_water` section of the options, instead of a second section with the same name (#191).

## 2.44.0 - 2027-01-01

### Features
- **Purifier mini card**: *Filter left* stands before the filter's bar, no longer taken for the speed above it. `show_speed: false` hides the speed bar there, in read-only too; the speed stays on the full card. In YAML and in the visual editor (#194).

## 2.43.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for every card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

## 2.42.0 - 2027-01-01

### Features
- **Infrared fan**: separate *on* and *off* keys in `ir.power`, with a `running_entity`. Optional settings, on the card and its mini card: a colour for the active speed and for the oscillation, the stored speed in standby, the state of the oscillation, controls locked in standby, and the watts hidden. Nothing changes without them (#186).

## 2.41.0 - 2027-01-01

### Features
- **Heat pump**: `circuits` and `sections` (YAML) add foldable lines under the card: each heating circuit (target, modes, flow, return, ΔT, pump, mixer), then cooling, hot water, circulation, backup heater, system or a section of your own, with the entities, names and icons you choose (#185).
- **`read_only: true`** on every card, mini card and the overview: no control, no power button and nothing sent to Home Assistant, on an unfolded card either. In the overview, it can be set for some devices only, in `devices`. Also in the visual editors (#184).

### Fixes
- **Overview, visual editor**: an edit no longer drops the options of `devices` that the form does not show (`temperature_entity`, `humidity_entity`, those of a fan on a smart plug).

## 2.40.0 - 2026-12-31

### Features
- Infrared fans can use shared Home Assistant helpers for running state, speed and oscillation, including a script example for cyclic remotes.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 2.39.1 - 2026-12-30

### Fixes
- **Overview**: a « Breezeless » air conditioner is on the wall of the header at its size, as the other wall units: it covered the whole picture.

## 2.39.0 - 2026-12-30

### Features
- **Overview: each device is set from its tile**, as the lights are in Light Card. Its mode, named, opens the list of its modes; an air conditioner or a heat pump has its target between − and +; a bar sets the speed, the humidity to reach or the intensity of a diffuser. It is dragged, so that scrolling the page changes nothing. `show_controls: false` (also in the visual editor) leaves the tiles as they were.
- **Overview in a room of House Card**: the model each device is drawn as can be chosen in the visual editor of House Card, among the pictures of this card.
- `picture` (YAML): the drawing of the device on a full or mini card without the illustrated header (`illustration: false`).

## 2.38.1 - 2026-12-29

### Fixes
- **Overview in a room of House Card** (`fold`): a single device has the same header as several, with its state, its name and the fold button, instead of a header of its own beside the others. Nothing changes without `fold`.
- The overview's title has its full size there, without the count its pill already gives, and an odd last tile takes the whole row.

## 2.38.0 - 2026-12-29

### Features
- **`fold`**: the overview folds on its header, with the button of the mini cards. `auto` unfolds it when a device is on. House Card (1.12.0 or later) uses it for the open rooms; nothing changes without it.

## 2.37.0 - 2026-12-29

### Features
- **Overview**: a round button on each tile turns the device on or off, in its colour while it is on. It took a tap on the drawing, which nothing told; a tap there now unfolds the device, as on the rest of the tile.

### Fixes
- **Overview**: the blades of a ceiling fan no longer cover its state: each drawing has its plate. The dot in the corner of a tile is gone, the button and the alert say it.

## 2.36.0 - 2026-12-29

### Features
- **Overview card for one room**: `entities` shows these devices alone, each with its own name, kind and illustration if you like.
- **Overview card with one device**: the header is its own, with its state or its alert and its power button; a tap unfolds its card.
- **Overview card without its picture**: `illustration: false` gives it the classic header, as the other cards.

### Fixes
- **Overview card**: the card of a device unfolds under the name given to it in `devices`.
- **Overview card**: the card of a device unfolds under the row of its tile, no longer at the top, out of sight on a long card; a click elsewhere no longer moves the page.
- **Overview card**: it no longer measures nor writes itself again when a state changes in something it does not show.

## 2.35.1 - 2026-12-28

### Fixes
- **Filter life given in hours**: a filter sensor that counts the time left, like the one of LG air conditioners, shows *714 h left*, no longer *714 %*. The replacement alert then comes once nothing is left, on the overview too, instead of reading the hours as a percentage (#167).

## 2.35.0 - 2026-12-28

### Features
- **`room_type`**, on every card: choose the room behind the devices of the illustrated header, in YAML or in the visual editor: `none` for a plain wall, or one of 26 rooms (living room, bedroom, kitchen, bathroom…) with its walls, its floor and its furniture. Without it, nothing changes.


## 2.34.1 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 2.34.0 - 2026-12-25

### Features
- **Purifier cards — gas level** (#163): the gas pollution level of a Philips purifier (AC4221…) shows as a chip, *Gas L1*, next to the temperature and the humidity. It is found on the device, or picked with `gas_entity`, also in the visual editor.

### Fixes
- **Purifier cards**: a Philips VOC level reads *L1*, no longer *1 L* as if in litres.

## 2.33.1 - 2026-12-24

### Fixes
- **Overview card**: the illustrated header follows a switch between the light and dark modes at once, without reloading the page or leaving the view.

## 2.33.0 - 2026-12-24

### Features
- **Air conditioner and heat pump mini cards — every measurement readable on a phone**: with five buttons at their right, the target and the outdoor temperature were cut on a phone. With the classic header (`illustration: false`), the power button moves to the header, as on the full card; and with either header the other buttons stay next to the measurements while these fit whole, else they move under them. On the narrowest cards (6 columns of a Sections view) nothing changes.
- **Air conditioner and heat pump full cards**: on a phone, four selects (fan, swing, horizontal swing, preset) show two by two instead of three and one.

## 2.32.0 - 2026-12-22

### Features
- **Air conditioner and heat pump cards — tap a measurement to see its graph**: the room temperature, the unit's own temperature, the outdoor temperature, the hot water tank and the heat pump's monitoring figures (COP on the mini card, heat output, flow and return, flow rate, energy) open the graph of their entity, on the mini cards and the full cards, as the chips already do. The room temperature opens its sensor (`temperature_entity`, else the device's indoor sensor when it reads the temperature shown); a temperature only the `climate` or `water_heater` entity gives opens that entity's history, with its target.

## 2.31.0 - 2026-12-20

### Features
- Humidifier / dehumidifier timers (#153): the timers and the child lock are buttons the size of the mode buttons; a timer button opens its durations and, once set, shows the time left. Only the timer that applies is shown — the off timer while running, the on timer while off — unless `timers_by_state: false` (also in the visual editor).

## 2.30.0 - 2026-12-17

### Features
- Humidifier options include power timers and remaining time. High humidity, defrost and device faults appear when active (#150).

## 2.29.0 - 2026-12-15

### Features
- Add two-speed controls, a timed boost, power monitoring and a Home Assistant example package for exclusive relays.

## 2.28.2 - 2026-12-13

### Fixes
- **Air conditioner and heat pump mini cards — one power button while off**: the folded card of a `climate` entity no longer shows its mode button while the mode is *off*: it drew a second power icon next to the power button, and pressing it started the first mode (#147). The mode button comes back once the device runs, idle included; the other mini cards and the full cards are unchanged.

## 2.28.1 - 2026-12-12

### Fixes
- **Mini cards — mode from the folded card while the device is off**: the mode button (purifier preset or mode select, fan and ventilation preset, humidifier mode, air conditioner and heat pump mode, heat pump mode select) now shows on the folded card whether the device runs or not, as on the full card — unlit while it is off. A purifier that reports *off* now and then (HomeKit) no longer loses its mode button. The speed, the fan mode, the oscillation and the boost still show while it runs.

## 2.28.0 - 2026-12-12

### Features
- **Mini cards — mode and speed from the folded card**: while the device runs, a round button moves to the next mode — the preset of a purifier, fan or ventilation unit, the humidifier's mode, the air conditioner's or heat pump's mode and fan mode (*Off* left to the power button), the mode select of a heat pump driven by one — and the speed bar of a purifier, fan, ventilation unit or humidifier fan becomes a slider; a speed given as a select (Midea) gets its own round button. `show_controls: false` keeps the folded card read-only.

### Fixes
- **Purifier with a single fan preset (Matter: *auto*)**: its mode comes from its mode select (*Automatic* / *Manual*), shown on the cards and changed from the mini card, instead of the fan's lone preset that could not be changed.

## 2.27.0 - 2026-12-12

### Features
- **Overview card, `humidity_entity`**: a device of `devices` takes a room humidity sensor, as `temperature_entity` does for the temperature — a humidifier, dehumidifier or diffuser without a sensor of its own (a plain unit on a smart plug) shows the room's humidity on its tile (*On · 44 %*) and on its unfolded card (#143).

## 2.26.0 - 2026-12-10

### Features
- **Fan on a smart plug — power reading freshness** (#141): with the plug on, a power reading taken before the plug was last switched (beyond a 2 s grace: a reading cached from before the relay switched off) can no longer tell the fan runs; the new `power_max_age` option (seconds or `HH:MM:SS`, in the visual editor; unset by default) also drops older readings. The fan is then **Unknown** (grey, the blades still, a *No recent reading* chip) on the full and mini cards and the Overview tile, which redraw when a reading expires; a stale reading below the threshold still tells **Standby**. A power sensor reading nothing now shows **Unknown** too, instead of *On*.
- **Fan on an unmetered plug** (#141): with no power sensor, the plug on shows **Plug on** instead of *On*, the fan still (Home Assistant cannot confirm the motor turns), on the cards and the Overview tile. New labels in the 22 languages.
- **Read-only cards** (#141): `show_controls: false` also hides the power button, on the mini cards and the full cards of every kind, for monitoring dashboards.

### Fixes
- **Plug fan, Plug on / Unknown / Standby**: the power button lit by the plug takes the fan's accent colour (the badge and the status stay grey); *Plug on* tells *No power sensor* under it (and on the mini card's line) instead of repeating the status; the estimated speed buttons are hidden while the state is unknown. New label in the 22 languages.
- **Translations**: a card drawn in English while its language file loaded, before Home Assistant attached it to the page (masonry view, cached view, cold start of the iOS app), is now redrawn in its language once the file is in; a language file that fails to load is fetched again (after 1, 2, 4, 8 then 16 s), and the language picked in Home Assistant is preloaded with the page's.
- **No filled button** (every card and the Overview, as ha-cover-card): the power button, the round buttons (oscillation, light, − / + steppers, turn left / right), the option toggles, the segmented buttons and the Overview tile's on / off button have a see-through face with a 1 px outline at 18 % of the text colour at rest, a light accent tint on hover and, when on, the outline, icon and text in the accent colour — instead of filled grey discs and pills; their size is unchanged. The dropdowns lose their grey fill too.

## 2.25.0 - 2026-12-07

### Features
- **Humidifier fan speed from a fan entity** (#139): when the humidifier's speeds sit in a `fan` entity of its device (Tuya Local's Venta AH510, whose modes are Normal / Sleep / Auto), the humidifier card shows them as segmented buttons, one per `percentage_step` (`fan.set_percentage`), while it runs; a `speed_fan` role in `entities` sets it by hand. No *Off* button: the fan shares the humidifier's power.
- **Maintenance countdown** (#139): a duration sensor of the device giving the days (or hours) left until its next cleaning or service (Tuya Local's Venta *Maintenance in*) shows as a *Maintenance in 14 d* chip, then a red *Maintenance due* alert at 0, on the card and the Overview tile; a `maintenance` role in `entities` sets it by hand. New labels in the 22 languages.

### Fixes
- **Humidifier**: the room humidity is no longer shown twice (in large and as a chip) when the device also has a humidity sensor; a room sensor set by hand in `entities` keeps its chip (#139).

## 2.24.0 - 2026-12-05

### Features
- **Fan on a smart plug** (#135): the fan cards (full and mini) and the overview take a fan with no smart features through the metering smart plug it is plugged into — `entity` the plug's `switch` (an `input_boolean` or a `light` too). Its power sensor (mW, W or kW, read in watts), found on the plug's device or set with `power_entity`, tells **Off**, **Standby** (plug on, the fan stopped below `power_threshold`) or **On** (still, with an *Unavailable* power chip, when the sensor reads nothing); with `power_speeds`, the speed is estimated from the power. The header shows the plug on the wall, its LED green while it is on. Without an IR power key, the power button follows the plug (lit on standby, turning the plug off). In the visual editor: every fan, then the switches and lights of metering plugs (not an appliance's own switches), the power sensor and the threshold.
- **Fan driven over infrared** (#135): an `ir:` block (YAML only) puts the keys of its remote — Broadlink `remote.send_command`, a Zigbee IR blaster (Tuya ZS06, Moes UFO-R11) through Zigbee2MQTT's *IR code to send* or ZHA, any script or button — on the fan's controls: speeds or *Faster* / *Slower*, modes, oscillation (one key or an on / off pair), timer, the fan's own power key (the plug turned on first when it is off; `power_off: plug` cuts a running fan by its plug) and free buttons. The speed is read again from the plug's power with `power_speeds`; the mode and oscillation, which infrared cannot read back, are tagged *assumed* and kept in memory (forgotten with the speed when the plug is cut), or in an `input_select` / `input_boolean` (`mode_entity`, `oscillate_entity`). Each key sent plays the IR blaster's waves in the header. New labels in the 22 languages.

## 2.23.1 - 2026-12-03

### Fixes
- **Child devices** (Home Assistant 2026.12 splits multi-outlet and multi-channel devices of Matter, ZHA, HomeKit and UniFi into child devices): an entity whose child device has no area of its own takes the area of its parent device in device discovery, so it no longer drops out of its room.

## 2.23.0 - 2026-12-03

### Features
- **Speed as buttons** (purifier and fan cards): `speed_control: buttons`, also in the visual editor, shows one button per speed of a fan with 2 to 10 speeds (from its `percentage_step`; else 25 / 50 / 75 / 100 %), the speed it runs at lit — as Home Assistant 2026.12's fan speed feature. The slider stays the default.

## 2.22.0 - 2026-11-26

### Features
- Midea: every appliance of these cards from the core **Midea** integration (Home Assistant 2026.8), **Midea AC LAN**, **Midea Smart AC**, **Midea Air Appliances (LAN)** and **Midea Auto Cloud**, recognised by its integration or its manufacturer, with the Midea logo.
- Midea air purifiers, which have no fan entity: the purifier card (and the overview) adopts their power switch; their mode select (not the detection mode), PM2.5, TVOC and filter life are found on the device.
- A fan speed given as a select (Midea's *Lowest*… *High*, *Auto*) is shown as segmented buttons on the purifier and humidifier cards while the device runs, and sets the illustration's speed.
- A child lock exposed as a `lock` (Midea AC LAN) is shown and toggled like a switch (locked = on).
- The tank level of a Midea dehumidifier (`tank_level`, or an entity id ending in `_tank`) fills its bucket.
- New illustrations, picked from the device model and name or set with `illustration`: air conditioners `breezeless` (Midea Breezeless: its micro-hole front), `console` (floor console), `window_box` (box window unit in its window — Midea EasyCool, MAW… models) and `portable_duo` (Midea Duo, its hose-in-hose); dehumidifiers `dehumidifier_midea` (Midea's tower dehumidifier: dark top panel, float ring, side window, casters) and `dehumidifier_cube` (Midea Cube, MAD…S1Q… models); fans `tower_fan` (tower fan). Midea's U-shaped window units (MAW…V…) keep the window split, MAP… portables the portable, Midea purifiers the square box and Midea humidifiers the evaporative tower. Editor labels in the 22 languages.
- Midea fresh air appliances are ventilation units, M-Thermal controllers heat pumps.

## 2.21.0 - 2026-11-26

### Features
- SwitchBot Standing Circulator Fan (« Standing Fan » for its integrations): a new `circulator_standing` illustration — the circulator head, smaller, on a tall telescopic pole, in the visual editor in every language.
- Preset icons for SwitchBot's presets: *pet* (paw), *baby* and the speed levels *level_1* to *level_3*.
- Every SwitchBot model of the Bluetooth and Cloud integrations is now covered and tested: the Air Purifier and Air Purifier Table (PM2.5 / VOC, US / JP), the Circulator Fan, Circulator Fan Pro, Battery Circulator Fan and Battery Circulator Fan 2 Pro, the Humidifier and the Evaporative Humidifier (Auto-refill too).

## 2.20.0 - 2026-11-26

### Features
- `temperature_entity` option on the air conditioner and heat pump cards (also in the visual editor): a room temperature sensor, better placed than the unit's own probe, is shown as the room temperature on the full and mini cards; the unit's own temperature goes under it (*Unit 22.4 °C*, `show_device_temperature: false` hides it) and comes back as the room temperature whenever the sensor is unavailable. The controls stay those of the climate entity. On the Overview card, `devices: [{ entity, temperature_entity }]` does the same on a tile. Closes #121.

## 2.19.0 - 2026-11-26

### Features
- **SwitchBot** (SwitchBot Bluetooth and SwitchBot Cloud): the Air Purifier and Air Purifier Table, the Circulator Fan and the Humidifier / Evaporative Humidifier get their own illustrations, picked from the device model, and the SwitchBot logo on the header icon.
- New illustrations: `switchbot` and `switchbot_table` (purifier), `circulator` (fan, also guessed from a name with *circulator* or Vornado), `switchbot_humidifier` and `switchbot_evaporative` (humidifier), in the visual editor in every language.
- Air purifier: an air quality level given as a word (SwitchBot's `aqi_quality_level`: excellent, good, moderate, unhealthy) colours the card, the tile and the illustration when the device gives no PM2.5 or index.
- Filter: a device that only counts its filter's hours of use (SwitchBot's *Filter usage*) shows them as the filter line, on the purifier and air conditioner cards. Only a sensor in hours (or of the duration class) counts as hours of use.
- Humidifier: a tank level given as a word (SwitchBot's *empty*, *low*, *medium*, *high*) shows that word with the bar at its rough fill; *low* turns the water red, *empty* raises the *Water tank empty* alert.

## 2.18.0 - 2026-11-24

### Features
- **Heat pump, metered: the heating circulation** (follow-up of #90): the heating circulation pump (floor heating, radiators) often runs on its own while the heat pump is off, at a few tens of watts (here ~27–60 W, against ~1.45 kW for the source pumps and ~5 kW with the compressor). The new `circulation_threshold` (W, also in the visual editor) shows it: between it and `power_threshold`, the card reads *Circulation* with the water flowing in the heating pipes, the heat pump itself off (no COP, not counted as on in the overview); the circulation keeps flowing in every stage above it. Without it, nothing changes.
- Overview: a metered heat pump's tile now also shows its source pump stage (the well / brine flowing) and its circulation.

## 2.17.5 - 2026-11-24

### Fixes
- **Heat pump, metered: the source pump stage** (follow-up of #90): a ground- or water-source pump runs its source pumps (well pump, brine circulation) before and after the compressor, at a power between its idle and its running draw (here ~40 W, ~1.45 kW, ~5 kW). The new `compressor_threshold` (W, also in the visual editor) tells them apart: between `power_threshold` and it, the card shows *Source pumps* with the well / brine flowing and no COP; above it, the compressor runs (heating, COP). Without it, nothing changes.
- **Heat pump, metered: energies in kWh**: an electrical or heat energy in Wh (a daily utility meter) reads *9.1 kWh* instead of *9,134.5 Wh* from 1,000 Wh on.
- **Heat pump: the monitoring lines wrap** between their figures (*Flow 24.2 °C · Return 22.2 °C · ΔT 2*, the energies) instead of being cut in a one-column card.

## 2.17.4 - 2026-11-24

### Maintenance
- The card source is split into ES modules: `src/climate-air-overview-card/` (entry `src/climate-air-overview-card/index.js`), `src/shared/` (entry `src/shared/index.js`), cut at its sections, with the translations in one file per language (`i18n/<lang>.js`). `scripts/bundle.mjs` concatenates them back, in their original order, into the same single file and per-language files as before; the tests evaluate that bundle.

## 2.17.3 - 2026-11-22

### Performance
- Card picker: the previews are back (`preview: true`), and light. Each card's preview is drawn only once it scrolls into view of Home Assistant's card picker, which otherwise builds the preview of every card at once: until then it holds Home Assistant's state (no render, no history request, no animation). On a dashboard or in the card editor the card is drawn as before.

## 2.17.2 - 2026-11-22

### Performance
- Card picker: the cards no longer ask Home Assistant for a live preview (`preview: false` in `window.customCards`). The picker drew every card at once (history requests, animations), which made the list slow to open; it now shows each card's description instead.

## 2.17.1 - 2026-11-21

### Fixes
- **card-mod styles stay** (#107): the in-place patch of the cards' shadow root, since they stopped rewriting it, removed the `<card-mod>` element card-mod inserts there once the card has drawn, so its styles were gone at the next state update (or, on the heating card, at the next fold of a section). Nodes the card does not render itself are now left in place, after the card's own nodes, and neither matched to its markup nor trimmed.

## 2.17.0 - 2026-11-21

### Features
- **Ventilation: levels made of switches** (#106): a fan whose speeds are relay channels (no `fan` entity) takes them as `levels`, lowest first. A button per level, the level in large (*1 / 2*) instead of *0 %*, *Level n* on the mini card; power off turns every switch off, power on sets level 1. `levels_mode: cumulative` (default: the switches up to *n* on) or `exclusive` (only the *n*-th on); switches go off before others come on.

## 2.16.1 - 2026-11-20

### Fixes
- The mini cards' detail button keeps its frosted glass on older Safari / iOS (`-webkit-backdrop-filter`).
- The page no longer jumps on state updates: the cards patch their content in place instead of rewriting it. The rewrite replaced `<ha-card>` and the icons, which Home Assistant draws a moment later: the status pill was measured with the card collapsed to its border, the page got shorter and its scroll position moved. Updates of entities a card does not show change nothing, the illustration's animations no longer restart and the brand logo is no longer reloaded.

### Performance
- The brand logos of the header badge left the bundle (−52 KB, 399 → 347 KB): each is a small file next to it (`ha-climate-air-card.brand.<slug>.js`), fetched the first time a card shows that brand, so a dashboard only downloads the logos of its own devices.

### Maintenance
- CI: the Build & check job runs in the Debian 12 container with Chromium and ffmpeg, so the browser tests (layout, pill, narrow header, shrink to fit, layout shift) actually run, and fails if any test is skipped.
- Screenshots: the bundle is served under a URL to the screenshot pages, so the files it loads next to itself (brand logos) load too.
- README: the heat pump's own options (`source`, `ground_type`, `water_type`, `power_threshold`, `outdoor_temp`, `exclude`, `zone_temps`) get an options table.

## 2.16.0 - 2026-11-18

### Features
- **Ceiling fan**: a second fan illustration (`illustration: ceiling`, guessed from a ceiling fan name or maker: Bond, Big Ass Fans, Modern Forms, Hunter, Lucci Air, Minka, Casablanca, Fanimation, Westinghouse). It hangs from the ceiling of the header's room, its four blades turning with the speed and the breeze falling into the room; reversed, the blades turn the other way and the air rises. On the full card, the overview tiles and the mini card.
- **Fan light and direction**: the light of a fan's device (not its indicator) glows under a ceiling fan, with a *Light* toggle (and a round button on the mini card); a *Reverse* toggle when the fan supports the direction.
- Brand badges for Bond, Big Ass Fans and Modern Forms.

### Maintenance
- Screenshots: a ceiling fan in the mock home, its full and mini card captures and two GIFs (turning, reversed).
- README: the ventilation integrations rejoin the *Supported integrations* table.

## 2.15.0 - 2026-11-18

### Features
- **Ventilation card** (`custom:climate-air-ventilation-card`) and its mini card: a heat recovery or extract unit (a `fan` entity), found from its integration (Zehnder ComfoConnect, Duco, Renson, Vallox, Prana, Flow-it…) or its name. The heat its exchanger recovers in large (its efficiency, else worked out from the stream temperatures) with the airflow; the four **air streams** through the exchanger with their temperatures, running while it runs, the exchanger faded with the bypass open; a button per level (or the speed slider) and its presets; **boost** (switch or button); CO₂, humidity, airflow and power chips; the filter's life or days left. Animated `mvhr` / `extract` illustration in the card and the illustrated header.
- **Overview**: ventilation units get their own type, tile (level and efficiency) and illustration, and their entry in the editor's device types.

## 2.14.1 - 2026-11-18

### Fixes
- Illustrated header: `auto` now follows the Home Assistant theme alone — a light theme keeps the day picture after sunset, a dark theme still shows the night one.

## 2.14.0 - 2026-11-17

### Features
- **Overview: illustrated header**, like the device cards: a 90 px banner with the round icon (its colour tells the status: red alert, amber warning, blue while devices run, grey at rest), the title, the status pill (the alerts by name, else how many devices are on), a chip counting the devices on and the frosted detail button in the corner. On the right, a room with one device of each kind — the one running or needing attention first, up to three on the floor and a wall air conditioner above them — drawn and animated as on the device cards (cold air, dust drawn into a purifier, a fan's breeze, mist), on the floor strip; heat pumps alone get the garden. Night picture after sunset or with the dark theme, forced with `illustration_theme` (also in the visual editor).
- **Overview: calm tiles** — a neutral background whatever the state (an alert no longer draws an amber border), the coloured state line and a status dot in each tile's corner (red alert, amber warning, the device's colour while on, grey at rest).

## 2.13.0 - 2026-11-17

### Features
- **Illustrated header** on every device card and mini card: a 90 px banner with the round icon, the name and the status on the left, and the device's own animated illustration in its room on the right, standing on a floor strip edge to edge. The room follows the kind of device and comes alive while it runs — cold air under the wall unit and the sun at the window (air conditioner), dust drawn into the purifier and clean air leaving it, a fan's breeze, mist above a humidifier, a heat pump's outdoor unit against the façade on the lawn — with a night picture after sunset (`sun.sun`) or with the dark theme, forced with the new `illustration_theme: day | night`. `illustration: false` (*No illustration* in the visual editor, now offered on every device card) keeps the classic header. Animations honour *reduce motion*.
- The round header icon's colour now always tells the status: the state's colour while running, grey when off or offline, amber for a warning, red for an alert.
- A **brand badge** on the header icon: the logo of the device's maker or integration (Xiaomi, Dyson, Daikin, Midea, VOCOlinc, Rituals, HomeKit, Matter…), embedded in the bundle; `brand` (YAML) picks another one or `none`.
- **Status pill on the title line** of the illustrated header (full and mini cards): right after the name, in the round icon's status colour, only when the whole name and its whole label fit there; otherwise on its own line under the subtitle (then kept to one line), and only its dot when even that does not fit in the banner or the card is 200 px wide or less, measured on the rendered card so that it fits in every language (the subtitle no longer repeats the status). The mini card's expand/collapse button is a 24 px frosted round button in the banner's top-right corner.
- The classic header (`illustration: false`) puts its status pill in the same place, right after the name (under the subtitle when the whole name and label do not fit side by side), instead of at the far right; the overview card's pill follows the same rule. On a wide mini air conditioner card, the wall unit steps left so the corner expand / collapse button no longer covers it.
- **Night picture with the dark theme even while the sun is up**: in `auto`, every device card's banner shows the night picture when the sun is below the horizon or Home Assistant's theme is dark.
- **No repeated mode**: where the body already shows the mode or preset (the fan card's hero, the compact lines of the fan, purifier, air conditioner and humidifier mini cards), the header's subtitle tells the room instead of repeating it.

## 2.12.1 - 2026-11-16

### Fixes
- Heat pump: in the multi-zone *Zones* section, a room's setpoint now pairs with its temperature sensor from the **entity ids alone** once the role words are dropped (`number.t_one_thermostat_sejour` with `sensor.t_one_temperature_sejour`, Aldes T.One), whatever the friendly names say — so the rooms are matched without a `zone_temps` map, and a second vent's probe (`…_sejour_bis`) is no longer preferred over the room's own sensor (#96).

## 2.12.0 - 2026-11-16

### Features
- Humidifier: a **Rituals Perfume Genie on a localised install** is now fully recognised. Its roles — the perfume amount, room size, cartridge fill, fragrance, cartridge sensor and Wi-Fi — are matched by their registry `translation_key` as well as the entity id, so a translated entity id (German, …) no longer leaves the card falling back to a plain humidifier, and the brass/black illustration is now guessed from the device **manufacturer** too, so a Genie whose model and name are localised is still drawn as a diffuser.

### Fixes
- Humidifier: on the Rituals (brass/black) illustration, the scent wisp no longer grazes the subtitle line at the top of its rise — it now starts low enough to stay inside the illustration, like the VOCOlinc diffuser (#78).

## 2.11.0 - 2026-11-16

### Features
- Heat pump: a `zone_temps` option maps a room's setpoint to its temperature sensor by hand (`number.…: sensor.…`, YAML only), for a multi-zone device whose names and ids give the automatic pairing nothing to match on.

### Fixes
- Heat pump: the multi-zone *Zones* section now pairs each room's setpoint with its temperature sensor **one-to-one** — a sensor is never shown on two rooms, and a probe with no setpoint of its own (a second motorised vent sharing another room's thermostat, Aldes T.One) is no longer picked up as a room's temperature (#92).

## 2.10.0 - 2026-11-16

### Features
- Heat pump: support heat pumps that are **measured but not controlled** (a ground- or water-source unit read through Modbus meters, whatever its controller) — point `entity` at an electrical **power sensor** and the card is read-only (no mode buttons, no setpoint, no power button), counting the pump as running while the power is above `power_threshold` (default 100 W).
- Heat pump: **monitoring roles** set in `entities` — `heat_power` (heat output), `cop` / `cop_today` / `scop`, `flow_temp` / `return_temp` (with their ΔT), `flow_rate`, and `energy` / `heat_energy` — shown as chips and lines. When no `cop` sensor is given but the heat output and the electrical power are both present, the instantaneous COP is computed from them, only while running.
- Heat pump: a `source` option for the illustration — `air` (an outdoor fan unit, the default), `ground` (a geothermal loop: `ground_type: collector` or `borehole`) and `water` (an open loop: `water_type: well`, `doublet` or `lake`) — drawing an indoor module and a buried loop or well in place of the outdoor unit, with the brine / water flowing while the pump runs. The `outdoor_temp` chip (a sensor or a weather entity) stays in every source. `source`, `ground_type`, `water_type`, `power_threshold` and `outdoor_temp` are in the visual editor.

## 2.9.3 - 2026-11-16

### Fixes
- Heat pump: the per-room temperature in the zones section now always shows one decimal (e.g. `20.0 °C` instead of `20`), so a reading can be checked against the room sensor at a glance.

## 2.9.2 - 2026-11-16

### Fixes
- The overview no longer shows a (de)humidifier or air conditioner twice: a `fan` entity that a device exposes alongside its `humidifier` or `climate` entity is that device's own blower (e.g. a dehumidifier's WDH-930EEW fan), so it is no longer discovered as a standalone comfort fan.

## 2.9.1 - 2026-11-16

### Fixes
- The illustration dropdown in the device and mini card visual editors now lists every variant (the air conditioner `portasplit` and the humidifier `rituals` / `rituals_black` were missing): the editor reads the illustrations straight from each card's own variants instead of a separate hand-kept list that had drifted. The overview editor already listed them.

## 2.9.0 - 2026-11-16

### Features
- **New air conditioner illustration `portasplit`** (Midea PortaSplit): an indoor console (grey band, target display, casters, top louvre that blows the mode-coloured air) beside its outdoor condenser (fan spinning behind a round guard while the compressor runs), joined by a looping ribbed hose. Picked automatically for devices whose model or name matches *PortaSplit*, or set with `illustration: portasplit`; available on the device card, its mini card and the overview tiles.

### Fixes
- The outdoor fan of the `window` air conditioner illustration no longer wobbles while spinning (its rotation axis is pinned to the fan centre) and now sits behind the same ring-and-spoke guard as the other outdoor units.

## 2.8.0 - 2026-11-16

### Features
- **Rituals Perfume Genie support** on the humidifier card: the diffuser is exposed as a `switch` (no `humidifier` entity), so the card now adopts it like a heat pump driven by a select. A traced brass / black illustration (`rituals`, `rituals_black`), picked from the device or set with `illustration`, with the scent rising from the neck. The `Perfume amount` (1–3) as an *Intensity* slider, the `Room size` (m²) as segmented buttons, the cartridge fill as a bar with a *Cartridge empty* alert when no cartridge is inserted, and the fragrance, battery (with charging) and Wi-Fi as chips. Status reads *Diffusing* / *Idle* / *Off*.

## 2.7.3 - 2026-11-16

### Fixes
- **Fridge and freezer climate entities are no longer listed as air conditioners** ([#80](https://github.com/juju35/ha-climate-air-card/issues/80)): some integrations (e.g. Liebherr) expose each compartment as a cooling-only `climate` entity, which the overview picked up as an air conditioner and counted as active. A refrigeration appliance (fridge, freezer, wine cooler) is now told apart — by its fridge/freezer icon or name, or by a maximum setpoint below comfort cooling (15 °C / 60 °F) — and left out of the air-conditioner list, so the `exclude` workaround is no longer needed.

## 2.7.2 - 2026-11-16

### Fixes
- Overview tiles keep a neutral background even when a device is active (tile look B); the state reads from the tinted icon badge and the coloured state line. An alert still shows its border.

## 2.7.1 - 2026-11-15

### Fixes
- **Diffuser scent stays inside the illustration** ([#78](https://github.com/juju35/ha-climate-air-card/issues/78)): on the full humidifier card with `illustration: diffuser`, the rising scent wisp started so high that its lit phase drew above the illustration, over the header subtitle (the area name). It now rises from lower on the drop, keeping its visible travel within the illustration area. The mini card was unaffected.

## 2.7.0 - 2026-11-15

### Features
- **Centred setpoints** ([#76](https://github.com/juju35/ha-climate-air-card/issues/76)): the heat pump setpoints — the single thermostat, each room of the *Zones*, and the *Hot water* target — are now − / + steppers instead of sliders, like the air conditioner's target, so they stay centred under one another (the slider fills drifted apart from row to row). A coarse `number` still falls back to a dropdown.

## 2.6.0 - 2026-11-15

### Features
- **Multi-zone heat pumps — per-room temperature** ([#73](https://github.com/juju35/ha-climate-air-card/issues/73)): a room's current temperature now pairs with its setpoint even when the temperature `sensor` and the thermostat `number` do not share an object id (the real Aldes T.One AquaAir: `sensor.t_one_temperature_sejour` alongside `number.t_one_thermostat_sejour`), matched by room on the device.
- **Aligned setpoints**: the *Zones* sliders share one scale (the widest min/max of all the rooms), so the same target lands at the same place on every slider.
- **Hide an entity** (`exclude`): a list of entities to leave off the heat pump card — a room setpoint among the *Zones* (a stray test `number`, or a second motorised vent driven by the same thermostat) or a device `switch` among the options (a test toggle). Also in the visual editor.

## 2.5.0 - 2026-11-15

### Features
- **Multi-zone heat pumps** ([#70](https://github.com/juju35/ha-climate-air-card/issues/70)): a *Zones* section on the heat pump card, one row per room with its current temperature and its setpoint slider, when the device exposes a thermostat `number` and a temperature `sensor` per room (Aldes T.One AquaAir: a motorised vent and an independent setpoint per room). The rooms replace the single setpoint; a single-thermostat install is unchanged.
- **Hot water from sensors**: when the tank is reported as sensors rather than a `water_heater` entity (TOUG), the card shows its temperature, fill percentage and remaining volume under the temperatures and on the mini card, and the fill percentage drives the tank level of the illustration.
- **Fault chip**: a red chip on the heat pump card when the pump reports a fault, from its fault `sensor` (*Défauts*); hidden when it reports none (*Aucun*, *None*, *OK*…).

## 2.4.1 - 2026-11-14

### Documentation
- README: the logos of Xiaomi Home, Xiaomi Miio, VOCOlinc, Matter, Midea, Panasonic Aquarea, Hitachi Yutaki and ESPHome (TOUG) in the header and *Supported integrations*, with rows for Xiaomi Home, Xiaomi Miio, Matter and Midea AC LAN; the introduction now names every kind of device.

## 2.4.0 - 2026-11-14

### Features
- **Humidifier card**: new `custom:climate-air-humidifier-card` and `custom:climate-air-humidifier-mini-card` for humidifiers, dehumidifiers and essential oil diffusers (`humidifier` entities). Room humidity and target, modes, target humidity slider, water tank (or bucket) level, *Water tank empty* / *Bucket full* alerts, filter, light, child lock and other switches. Status *Humidifying*, *Drying* or *Diffusing*.
- **Large animated illustrations**, picked from the device (`device_class`, model, name) or set with `illustration`: ultrasonic column, clear tank, evaporative, VOCOlinc MistFlow, VOCOlinc FlowerBud essential oil diffuser and dehumidifier (drops falling into its bucket). Mist rises, the tank's water waves and turns red once nearly empty; the VOCOlinc shapes are lit in the colour of the device's light.
- **VOCOlinc FlowerBud** (HomeKit Device): recognised from its model, status *Diffusing*, no humidity target, its *Spray quantity* as a *Mist intensity* slider, and a *Mood light* section (on / off, brightness, colour swatches) usable while the diffuser is off; its cone takes the light's colour and brightness.
- **Overview**: humidifiers, dehumidifiers and diffusers in a *Humidity* group, labelled as what they are when grouped by area, with their empty tank or full bucket flagged on the tile.

## 2.3.1 - 2026-11-14

### Fixes
- **Overview**: the heat pump tile's illustration (outdoor unit and tank, wider than tall) covered the start of its name and status; its picture column now widens to fit it.

## 2.3.0 - 2026-11-14

### Features
- **Heat pump integrations**: the climate entities of NIBE myUplink, Panasonic Aquarea Smart Cloud and Hitachi Yutaki are always heat pumps, even without a hot water tank or a heat pump name. Daikin Onecta, MELCloud, Viessmann ViCare and Atlantic Cozytouch (Overkiz and the Cozytouch custom integration), which also drive air conditioners or boilers, keep being told apart by their hot water tank or their name. The README lists them under *Supported integrations*, with their logos.

## 2.2.0 - 2026-11-14

### Features
- **Heat pump card** ([#64](https://github.com/juju35/ha-climate-air-card/issues/64)): new `custom:climate-air-heatpump-card` and `custom:climate-air-heatpump-mini-card` for air-to-water heat pumps (Daikin Altherma, Panasonic Aquarea, Mitsubishi Ecodan, Atlantic, Hitachi Yutaki, Viessmann…). Room temperature and target, hot water tank with its target and operation modes, what it does (*Heating*, *Cooling*, *Hot water* through the three-way valve, *Idle*, *Defrosting*), backup heater, outdoor temperature and power. Animated illustration: the outdoor unit's fan spins, the water flows to the tank, warm air or snowflakes above the unit, heat above the tank, frost while defrosting.
- **TOUG (Aldes T.One AquaAir)**: a heat pump without a climate entity is found from the mode select of its device; its modes become buttons, its thermostat number the setpoint, and the power button switches to *Off* and back to the last mode.
- **Overview**: heat pumps get their own group and tiles (`heatpump` in `icons`, `devices` and `group_by`); a heat pump is no longer counted as an air conditioner.

## 2.1.0 - 2026-11-13

### Features
- **Filter always shown**: the purifier mini card shows its filter life at any wear (it only did at 20 % or less), and the air conditioner cards show their filter too: its life when the device reports one, else *Filter OK* from its dirty-filter sensor (Midea's *Full dust*). A tap on the line opens its entity.
- **Filter to replace soon**: a new orange alert, *Replace the filter soon*, once the filter life reaches `filter_warning` (20 % by default) or less; at 10 % or less the alert turns red, *Replace the filter*. On the cards, the mini cards and the Overview's tiles (the Overview's alert count turns red too).
- **Filter reset**: once the filter is to clean or replace, the purifier and air conditioner cards offer a *Reset filter* button in their options when the device has one (Midea's *Reset filter counters*…); a second tap within 4 s confirms it.
- New options `show_filter` and `filter_warning` (also on the Overview), in the visual editors, translated in every language.

## 2.0.2 - 2026-11-13

### Fixes
- **Clicks lost under an update**: Home Assistant updates the card several times a second. When an update rewrote the card between the press and the release, the element pressed was replaced and the click landed on the card itself, doing nothing (a button, a preset or the detail button that did not react; the overview's tiles too). The card is no longer rewritten while a press is in progress; the pending update is drawn right after the click, or after the release when no click follows.
- **Focus ring after a mouse click**: the focus was put back on the clicked element after each update, which drew the focus ring. It is now kept across updates for the keyboard only.

## 2.0.1 - 2026-11-13

### Fixes
- Folding back on a tap elsewhere now works on iOS (Safari and the companion app): a tap on something that is not clickable sent no click to the page, so the detailed view of the mini cards and the overview's open device and full list stayed open. The press and the release are caught instead; a slider dragged out of the card and a scroll do not fold anything.
- Leaving the card (another dashboard view, a conditional card hidden) brings it back in its default state: mini cards compact, the overview back to the devices that are on.

## 2.0.0 - 2026-11-13

### ⚠ Breaking changes
- **The thermostat card moved to [ha-heating-card](https://github.com/juju35/ha-heating-card)**: `custom:climate-air-thermostat-card` and `custom:climate-air-thermostat-mini-card` are removed. Install ha-heating-card and replace them with `custom:heating-card` and `custom:heating-mini-card`; every option keeps its name and meaning (`entity`, `name`, `icon`, `illustration`, `entities`, `show_title`, `show_subtitle`, `show_controls`, `show_sensors`, `show_alerts`, `zoom`, `language`). See [Coming from 1.x](https://github.com/juju35/ha-climate-air-card#coming-from-1x-thermostats) in the README.
- Overview: thermostats are gone too. It shows air conditioners, air purifiers and fans only: a `climate` entity is an air conditioner when it can cool, dry or only blow, and a heat-only one (heat, auto or heat/cool) is left out, even under `include`, unless `devices` gives it a `type`. The `thermostat` kind of `illustrations`, `icons` and `devices` no longer exists, nor do the *Window open* and *Low battery* tile alerts.

### Changes
- Translations: the texts only the thermostat used are removed from every language.
- Screenshots: the Overview is rendered again without thermostats; the thermostat screenshots and animations are removed.

## 1.15.0 - 2026-11-12

### Features
- `show_title` and `show_subtitle` options (also in the visual editor) hide the header's title and its subtitle, separately, for a card placed under a section heading of its own (asked in juju35/ha-vehicle-card#72).

## 1.14.3 - 2026-11-09

### Maintenance
- No code change: released again to check the installation from the Marketplace.

## 1.14.2 - 2026-11-09

### Performance
- A role a device lacks (no filter sensor, no VOC sensor…) is remembered with the states it was worked out from, instead of the device being scanned again on every update of the home; it is looked up again as soon as one of the device's entities changes (back from unavailable, say). The overview with hundreds of devices spends about 40 % less time per update; a home with a few devices sees no difference.

## 1.14.1 - 2026-11-09

### Fixes
- Translations: the cards are defined once the page's language file has arrived (at most 1.5 s; Home Assistant builds a card when its element gets defined), so the first render is already translated instead of English then redrawn; until a language file is in, a missing text reads the English one wherever the card has no fallback of its own.

## 1.14.0 - 2026-11-09

### Performance
- **Translations load on demand**: the bundle keeps English only (294 KB → 180 KB) and each other language is its own `ha-climate-air-card.i18n.<lang>.js` file next to it, fetched the first time a card needs it. Home Assistant loads every dashboard resource on every dashboard, so each page used to download and parse all 22 languages to use one. Until a language file has arrived (a few milliseconds), texts fall back to English, and the cards redraw once it is there.

### Maintenance
- Build: `scripts/i18n-split.mjs` splits the built bundle and rebuilds every table from the split files to check them (the build fails on any difference); `src/` keeps every language as before.
- Release: every file of `dist/` is attached. Manual installation copies the translation files too.

## 1.13.0 - 2026-11-09

### What's new
- Thermostats: a new `custom:climate-air-thermostat-card` and its mini card (`custom:climate-air-thermostat-mini-card`), for every `climate` entity that heats but cannot cool, dry or blow (wall thermostats, electric radiators, radiator valves). The room temperature and the target with − / +, what it does (*Heating*, *Idle*), the presets as buttons (*Comfort*, *Eco*, *Away*…), the valve opening and the battery, *Window open* and *Low battery* alerts, and an animated illustration while it heats: a round wall thermostat, a column radiator or a radiator valve (`illustration: dial`, `radiator` or `valve`, guessed from the device otherwise). In every language.
- Overview: thermostats are found by themselves and get their own group, tiles (*Heating · 21 °C*) and alerts; `thermostat` is a new kind in `illustrations`, `icons` and `devices`. The header's alert chip counts open windows and low batteries too.
- Overview: `show_all: true` (**Show every device** in the visual editor, in every language) starts on every device; the detail button then keeps only the devices on or needing attention.

### Changes
- A heat-only thermostat added under `include` used to show as an air conditioner; it is now a thermostat (set `type: aircon` under `devices` to keep the old tile). Thermostats now show on the Overview without `include`: list them under `exclude` to leave them out.

## 1.12.0 - 2026-11-08

### What's new
- Air conditioner card: a *Target humidity* slider, in every language, for the entities that support it (`climate.set_humidity`).

### Fixes
- A slider shows its fill and its value while it moves, not only once it is released.
- A dropdown or slider that keeps the focus no longer freezes the card: the rest of the card is redrawn around it, and the control keeps its value and the focus.
- Air conditioner card: the target set with − / + no longer jumps back to the old value after the call; it stays until the device reports it (10 seconds at most).

## 1.11.0 - 2026-11-07

### What's new
- Air conditioner card: a *Horizontal swing* select, in every language, for the entities that support it (`swing_horizontal_mode`).

### Fixes
- The keyboard focus stays on the control that had it when the card redraws (− / + of the target, mode buttons, toggles, Overview tiles), instead of falling back to the page.
- A dropdown or slider changed from the keyboard keeps the focus, and a slider moved with the arrow keys calls the service once the presses stop; with a mouse or a finger, the focus still leaves the control.
- Chips that open a more-info can be reached with Tab and opened with Enter or Space; an Overview tile is no longer a button holding other buttons, its name is the button that unfolds the device's card.

## 1.10.0 - 2026-11-07

### What's new
- Overview: an air conditioner in *Heat/Cool* or *Auto* with a low / high range shows that range on its tile (*Heat/Cool · 20–24 °C*) and on its illustration's display.
- Clicking a chip (a measurement, a filter alert, oscillation, timer, offline) opens the more-info dialog of its entity, on the cards and on the Overview tiles.
- Mini cards take the height of their content in a Sections view (`rows: auto`).

## 1.9.0 - 2026-11-07

### Fixes
- Air conditioner card: in *Heat/Cool* or *Auto* mode, when the entity sets a low / high range (`target_temp_low` / `target_temp_high`) instead of one target, the card now shows both ends, each with its own − / + (*Heat to*, *Cool to*, in every language), kept within the device's limits and a step apart. The target and its buttons used to disappear, so the temperature could not be set. The mini card shows the range; its buttons stay on the full card.

## 1.8.11 — 2026-11-04

### Documentation
- README: images and links use absolute URLs, so the screenshots, icons, badges and links display in HACS (relative paths broke there).
- README: screenshots get a display size, so cards no longer show oversized in HACS and on GitHub.

## 1.8.10 — 2026-11-04

### Changes
- Added Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek translations: every card, the visual editor (which now offers *Română*, *Dansk*, *Svenska*, *Български*, *Русский*, *Українська*, *Magyar*, *Slovenčina*, *Čeština*, *Slovenščina*, *Latviešu* and *Ελληνικά* in its language list) and the labels of the preset and fan mode values the integrations leave untranslated. *Nivå n*, *Уровень n*, *Szint n*, *Úroveň n*, *Επίπεδο n* and the like are recognized like *Level n*.

## 1.8.9 - 2026-11-02

### Fixes
- Mini cards: the header icon keeps its full size (40 px, 24 px icon) in the compact view, like the full card.

## 1.8.8 — 2026-11-01

### Fixes
- Narrow cards (6 columns of a Sections view): the status pill no longer squeezes the card's name down to nothing. It takes at most half the header and shows its whole label; only when that label really does not fit does it keep just its coloured dot, with the status in its tooltip (and still read by screen readers). The name always keeps its first characters. Same on the Overview header.
- Mini cards at their default width: the round buttons move under the device's info, so the air quality, fan mode or temperature line is no longer cut to a couple of letters and the speed value no longer overlaps the buttons. On the narrowest cards the illustration makes way for the info.
- Air conditioner card on a narrow card: the target temperature stepper tightens so its − and + buttons stay inside the card.
- Air conditioner card on a narrow card (about 160 to 180 px): the mode buttons no longer leave the card. They share the width as icons, the selected mode's name staying in its tooltip and for screen readers.
- Narrow full cards (about 160 to 200 px): the device's info goes under the illustration, so *Unavailable* or a long chip such as *Device offline* is no longer cut. On the Overview, a long filter alert wraps inside its tile, between words, and on a narrow card it takes the tile's whole width instead of being cut.
- At usual widths, the status pill shows its whole label (*Purifying*, *Unavailable*): the name gives way first and the pill is only truncated when there is really no room.
- Cards placed in a container that sizes them to their content (an `inline-block`, a grid's `auto` column, as in some layout-card or button-card setups) no longer collapse to a thin strip, and they still shrink to fit two-column grids and horizontal stacks, also when the card is wrapped in another element there (it used to keep a 326 px width and overflow its column).
- Mini cards and Overview: opening or closing the details from the keyboard no longer scrolls the page.

## 1.8.7 — 2026-11-01

### Changes
- Added Italian, Dutch, European Portuguese and Polish translations: every card, the visual editor (which now offers *Italiano*, *Nederlands*, *Português* and *Polski* in its language list) and the labels of the preset and fan mode values the integrations leave untranslated. A Home Assistant set to Brazilian Portuguese (`pt-BR`) gets the European Portuguese labels. *Livello n* and *Poziom n* values are recognized like *Level n*.

## 1.8.6 — 2026-11-01

### Changes
- Serbian translations, in Cyrillic (`sr`) and Latin (`sr-Latn`) script, with both offered in the editor's language list. Serbian translations by @cpmarexel2f (#20).

### Fixes
- Language detection: a full code the cards know (`sr-Latn`) is used as is, so a Home Assistant set to Serbian Latin gets the Latin labels; otherwise the part before the dash (`fr-FR` → French), else English.

## 1.8.5 — 2026-10-29

### Fixes
- Overview visual editor: the *Alerts* toggle is now offered (on by default). Turning it off hides the filter alerts on the purifier and air conditioner tiles, as `show_alerts: false` already did in YAML.

## 1.8.4 — 2026-10-29

### Fixes
- Overview visual editor: saving the form no longer drops the `illustrations` and `icons` set for a device it does not list (an excluded device, or one whose integration has not loaded yet); they are kept as written.
- The fan and fan mini card editors no longer show an *Alerts* toggle that had no effect: only the purifier and air conditioner cards have filter alerts.

## 1.8.3 — 2026-10-29

### Fixes
- The first click on a card button (target temperature +/−, power, a mode, a switch, zoom) right after leaving a dropdown or the speed slider is no longer lost when a sensor changed meanwhile: moving the focus to another control of the card no longer redraws it under the mouse.

## 1.8.2 — 2026-10-29

### Fixes
- A card no longer freezes after a dropdown (fan mode, preset, timer) is closed with Escape or on the same value, or after the speed slider's thumb is touched without moving it: on/off state, PM2.5, temperature and status update again as soon as the focus leaves the control, in the overview's detail panel too.

## 1.8.1 — 2026-10-29

### Fixes
- Sensors and devices that come up after the dashboard has loaded (a wall tablet reconnecting while Home Assistant starts) are picked up again: PM2.5, filter, compressor and other readings no longer stay missing, the device shows in the overview, and a card without `entity` no longer sticks on *No device found* until the registry changes.
- German and Spanish installations: VOC and NO₂ sensors are found by their device class, and the indoor and outdoor temperatures, compressor frequency, filter alert, timer, ionizer, indicator light, brightness, angle and rotation buttons by their German or Spanish entity IDs.
- Air conditioner: a target temperature Home Assistant refuses (out of range, unavailable entity) no longer raises an unhandled error in the browser console, and a 0.1 °C step sends a clean value (21.3, not 21.300000000000001).
- Long slider labels (*Geschwindigkeit*, *Lieblingsstufe* in German) are shortened with an ellipsis instead of squeezing the slider on narrow cards.
- The purifier's mini card tooltip uses the colon spacing of the card's language (*Preset: Sleep*, *Préréglage : Nuit*), and German shows the sleep preset and switch as *Schlafmodus* everywhere.

## 1.8.0 — 2026-10-28

### Changes
- German and Spanish translations: every card and the visual editor follow Home Assistant in `de` and `es` (or the `language` option, which now offers *Deutsch* and *Español*), including the labels of the preset and fan mode values the integrations leave untranslated and the *Level n* values.

## 1.7.2 — 2026-10-28

### Fixes
- Air conditioner: a target temperature set just before the card leaves the page (dashboard edit, overview panel folded, mini card zoomed) is now sent right away instead of being dropped.
- Fan: a 3-speed fan can reach full speed again; the speed slider keeps the integration's decimal step (33.333 %) instead of rounding it to 33 %, which left 100 % out of reach.
- Overview grouped by area: the area icon in the group heading is escaped like every other icon.

### Changes
- Faster updates on large installations: entity and registry lookups are cached until the registry changes, and the cards decide whether to redraw by comparing state objects instead of serializing every attribute on each update.

### Documentation
- README: GIFs of the air conditioner's heating and drying animations, and a note on the HomeKit 1–5 reading of a low `aqi` value in the entity overrides table.

## 1.7.1 — 2026-10-28

### Changes
- Overview grouped by area: the group heading shows the area's own icon from Home Assistant's area registry, falling back to the generic `mdi:texture-box` when the area has none.

## 1.7.0 — 2026-10-28

### Changes
- Overview grouped by area: the group heading already names the room, so each tile is now labelled by its kind of device (*Air purifier*, *Air conditioner*, *Fan*) instead of repeating the room name. A `name` set under `devices` still wins, and the tooltip keeps the device's real name. Within a room, tiles follow a fixed order: air conditioners, then purifiers, then fans.

## 1.6.0 — 2026-10-28

### Changes
- Dyson air treatment devices (Pure Cool, Pure Hot+Cool, Humidify+Cool… via the `dyson_local` integration) are supported out of the box. They are detected as air purifiers from their PM2.5 sensor, and the card reads their split filters correctly: the **HEPA** life (or the combined one on older units) is shown, never the carbon figure or a life expressed in hours.
- New `voc` and `no2` entity roles: Dyson's *Volatile organic compounds* and *Nitrogen dioxide* indices show as chips next to temperature, humidity and PM10. They can be overridden under `entities` like the other sensors.
- Entity detection gained a general *prefer / avoid* tie‑break, so a device exposing several sensors for one role (a HEPA **and** a carbon filter, a life in **%** **and** in **hours**) resolves to the right one regardless of registry order. No change for devices with a single sensor per role.
- New `dyson` purifier illustration: a bladeless loop amplifier on a base, with the PM2.5 display and the air‑quality ring. Having no blades to turn, it animates with a stream of clean air rising up through the hollow loop. It is picked automatically for Dyson models (Pure Cool, Hot+Cool, Humidify+Cool, Cool Me, Big+Quiet…) and can be set explicitly with `illustration: dyson`.

## 1.5.0 — 2026-10-26

### Documentation
- README — HACS install step updated: the **Frontend** tab was removed in HACS 2.0, so *Custom repositories* now opens from the three-dots menu at the top right. The wording matches `ha-freebox-card`, and the redundant `(Lovelace)` after the **Dashboard** category is dropped. No code, behaviour or API change.

## 1.4.0
### Changes
- Header icon sized like the other ha-* cards: the overview's round badge grows from 36px to 40px, and the icon in every badge is 24px (20px in the mini cards' 32px badge).
- Mini cards: the title is 16px like the full cards' (it was 14px); a long name still ends with an ellipsis.
- Section headings get the shared look of the ha-* cards: a 16px icon in front (*Options*: tune icon; overview groups: the kind of device, or an area), 12px uppercase. The overview group headings were 11px with no icon.
- Air conditioner: the target temperature of the stepper is 30px (it was 26px) with its unit in 14px, like the main value; the main values' unit is 14px (it was 15px).
- Round buttons that are on (power, temperature steps, oscillation, preset) use the shared 16% tint, 24% on hover.
- The body starts 8px under the header (it was 10px on the full cards and 4px above the overview groups), like the other ha-* cards.

## 1.3.2

### Changes
- Overview: a group no longer starts a new row of its own. Each group takes as many columns as it has devices, so groups of one device sit side by side instead of leaving half a row empty, with each group under its own heading.
- Overview: a tile's filter alert sits under its state, beside the illustration, instead of on a row of its own across the tile.

## 1.3.1

### Fixes
- Air conditioner: the options are labelled in the card's language, the integration often naming them in English only (Midea: *Prompt tone*, *Screen display*, *Self clean*, *Auxiliary heating*, *Outdoor silent mode*, *Smart eye*, *Anion*…), with a matching icon. An option the card does not know keeps its own name.

## 1.3.0

### Changes
- Overview editor: the devices are set visually, without YAML. A **Device types** section sets the illustration and the icon of every air conditioner, purifier or fan; a **Devices** section has a block per device with its name, type, illustration and icon. They are written as `illustrations`, `icons` and `devices` as before; a device's settings found under `illustrations` or `icons` move into its `devices` entry. The **Advanced** section keeps the language only.

## 1.2.2

### Changes
- Purifier `tower` illustration redrawn: a tall box with slightly rounded corners, a top grille, a finely perforated lower half and a round display showing the PM2.5 (or the air quality index) above a small air quality light, on the cards and the overview tiles.

## 1.2.1

### Fixes
- Preset, fan mode, swing, mode and status values that the integration leaves untranslated are now shown in the card's language: Xiaomi Home presets (*Natural Wind*, *Straight Wind*, *Smart*, *Sleep*, *Favorite*…), Midea fan modes (*silent*, *full*), HomeKit purifier modes and status, and *Level 4* style values (*Niveau 4*). Home Assistant's own translation still comes first.

## 1.2.0

### Changes
- Overview: each tile shows its device's illustration instead of an icon, animated while it runs like on the device cards, in the device's own colours. Choose it by kind of device or per device with `illustrations` (or `illustration` in `devices`), guessed from the device model otherwise; the unfolded card uses the same one. The editor gets an **Illustrations** section.
- Overview: an icon set in `icons` now replaces the illustration of its tiles.

### Maintenance
- The illustrations of the three kinds of device live in one registry shared by the cards and the overview.

## 1.1.0

### Changes
- Overview: configurable icons, in the visual editor too. `icon` sets the header icon; `icons` sets the tile icons, for every device of a kind (`aircon`, `purifier`, `fan`) or for one device (by entity ID), the device's own winning. A running air conditioner keeps its mode icon unless one is set. The editor's new **Icons** section lists every kind and every device found.

## 1.0.0

### Changes
- First release: `climate-air-purifier-card`, `climate-air-fan-card` and `climate-air-aircon-card`, each with its mini card (`-mini-card`, with a detail button that unfolds the full card), and `climate-air-overview-card` showing every air conditioner, air purifier and fan of the instance.
- Automatic discovery of the device's sensors and controls (PM2.5, air quality, filter, temperature, humidity, angle, timer, compressor, dust alert…), whatever the integration; each one can be overridden under `entities`.
- Animated illustrations while a device runs; three shapes for purifiers (tower, round, square box) and for air conditioners (wall split, portable, window split), picked from the device model or set with `illustration`.
- Visual editors, English and French, light and dark themes.
