# IR fan controls • start here for maintainers and Claude Code

This contribution targets [juju35/ha-climate-air-card](https://github.com/juju35/ha-climate-air-card), main at `85244fe` (2.40.0). Read [verification](ir-fan-verification.md) next. Everything needed for an offline review is in this repository once development dependencies are installed. No access to a user's system is needed.

## Why this change

2.40.0 already reads running state, speed and oscillation from shared Home Assistant helpers. This solves an ambiguity when two speeds draw almost the same power. The remaining problems are identifying the selected speed at a glance, distinguishing standby from rotation, and choosing between two different IR power keys. All settings are optional. Older single-action configurations, regular fan entities and the theme keep their defaults.

## Example and ownership

1. Read the [Home Assistant package](ir-fan.yaml) and [Lovelace configuration](ir-fan-options.yaml) separately. All IDs are fictional. The package defines two input booleans, a speed selector and one queued script. The card configuration uses the running helper directly. A real plug can replace only the main entity. No metering is required.
2. Before any real use, adapt the remote, device and learned commands to the hardware. This example assumes the fan remembers speed and oscillation in standby. If the device resets either one, update the script to mirror the actual behaviour. Reconcile helper values before the first command. Keep the existing script if it already handles power correctly.
3. For this example the script is the only writer on remote commands. Every dashboard and wall control sends the same script a key. Home Assistant broadcasts the new helper states to all clients. Avoid a second automation that increments the speed for the same press.
4. The example uses a single Start/Next key plus separate Stop and Swing keys. `start` wakes a stopped fan and ignores duplicate starts. `step` wakes it if needed or cycles 1 → 2 → 3 → 1. `stop` preserves speed and swing. `swing` toggles only while running. The old `power` key still toggles. The script rechecks conditions inside the queue and updates helpers only after the send action returns.
5. The small fan button sends the step action. With a speed helper and no direct speed keys the numbered buttons are a deliberate exception to script ownership. They correct the selector without sending IR. Direct `ir.speeds` keys retain their original semantics. The example uses no direct speed keys.
6. This is remembered command state. A blocked signal, a separate handset or a power loss can cause drift. Successful IR service calls cannot confirm reception or physical rotation. Restore the known helper values if needed. Never infer speed from watts in this configuration.

## Interface

The full and mini editors expose an expandable group for fan cards backed by a switch, light or input boolean. All eight settings are top-level YAML fields. The compact card keeps its compact layout. Speed outlines and full text controls appear when expanded.

| Option | Default | Effect |
| --- | --- | --- |
| `speed_color` | theme | RGB array for the active speed outline when running |
| `oscillation_color` | theme | Independent RGB array for active oscillation |
| `show_inactive_borders` | true | Keep unselected speed outlines visible |
| `show_stored_speed` | false | Label a known helper speed while running |
| `show_standby_speed` | false | Show the last valid helper speed in standby without selecting it |
| `show_oscillation_state` | false | Show enabled, disabled or unknown for the oscillation key |
| `lock_standby` | false | Disable non-power IR controls and correction until running is known |
| `show_power` | true | Hide the watt readout separately when false. Existing sensor visibility is respected |

RGB values must contain three integers from 0 through 255. Invalid values use the theme. Choose colours for the actual theme. The red in the example is optional.

The structured action map stays in YAML. Quote both keys in `ir.power` to avoid YAML boolean conversion. Each value accepts the existing IR action format. The pair requires an explicit `running_entity` input boolean. A missing action or unknown running state suppresses the call. A known, unpowered real plug is restored first, without sending IR in that press. The default stop leaves the plug powered. Explicit `power_off: plug` still cuts a running fan's supply and may require separate reconciliation of the running helper.

## Code map

- [Shared IR logic](../src/shared/plug-ir.js) • `caPlugFan` computes state. `caPlugPowerCalls` returns a call list, an empty list for a blocked action, or null for normal plug handling. `CA_PLUG_KEYS` forwards per-device options.
- [Fan and mini](../src/climate-air-fan-card.js) • `_plugModel` derives labels. `fanRgb` validates colours. `_styles` scopes them to this card. `_plugControls` disables the fieldset and `_irAction` independently guards dispatch.
- [Overview](../src/climate-air-overview-card/core.js) • the tile respects power visibility and `_toggleDevice` uses the same decision as the full card.
- [Editor](../src/shared/editor.js) • flat schema, defaults and preserved YAML. See [locale tables](../src/shared/i18n/) for all 22 translations.
- [Tests](../test/plug-ir.test.mjs) and [preview generator](../scripts/screenshots/fan.mjs) • no hardware needed. No new runtime dependency or release/version change.

## Disable or revert

Remove the eight options to restore the previous appearance. Before downgrading, replace the two-action map with the [original single power action](ir-fan-card.yaml) or restore your previous card YAML. Keep the helper IDs and script while other controls use them. For a source rollback revert the feature commit and rebuild the bundle. Restore any prior package only after its callers use the old keys. No helper history migration or deletion is necessary.
