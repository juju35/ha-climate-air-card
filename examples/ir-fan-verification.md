# Verification for maintainers and Claude Code

Start with [the design and options](ir-fan-options.md). Work at the repository root with Node 24, npm and the project's Playwright browser. Use an isolated checkout for screenshot generation. The mock Home Assistant records service calls locally.

```sh
npm ci
npx playwright install chromium
npm run check
node --test --test-name-pattern="custom IR" test/plug-ir.test.mjs
node --test --test-concurrency=1 test/*.test.mjs
python -X utf8 scripts/check_screenshots.py
```

With a local Chrome installation, set `CHROMIUM_PATH` to its executable. FFmpeg enables two additional screenshot pixel checks. On Windows the language split test needs temporary directory symlinks. The local run used directory junctions for that test only.

To inspect the generated screenshots run `node scripts/screenshots/fan.mjs` after building. Compare `fan-ir-shared-card` with `fan-ir-options-running` and `fan-ir-options-standby` under both themes. The screenshot workflow owns generated files. Do not commit PNGs manually.

## Optional offline script check

In a Python environment with PyYAML and Jinja2 installed run `python examples/check_ir_fan.py`. This [small simulation](check_ir_fan.py) reads both YAML files and evaluates the actual templates in order. It emulates the helper changes after successful sends. It does not validate Home Assistant's schema, concurrent scheduling or IR reception.

## Regression checklist

| Case | Expected result |
| --- | --- |
| No options, native fan, single power key | Original theme, controls and command routing |
| Shared state on full, mini and overview | Same speed and one power action per click even at zero watts |
| Start, start, step, step from standby speed 2 | Resume at 2, stay at 2, then 3, then 1 |
| Stop twice and wake | One stop, no speed change, last speed restored |
| Correct a number while running | One selector update and no IR in the step-only example |
| Unknown running state or partial action pair | No IR and no relay toggle |
| Unpowered physical switch, valid pair and known helper | Restore power only. A second press can operate the motor |
| Locked standby | No active outline, remembered speed visible, Power still available |
| Oscillation on, off, unavailable | Independent active colour, neutral disabled text, unknown state |
| Invalid colour or hidden power | Ignore invalid RGB. Hiding watts leaves state calculations intact |
| Edit and save | Preserve nested IR actions. Check defaults, translated labels and reopening in both editors |

## Local results

- Build, minification, Node syntax and screenshot reference checks passed. The generator produced both new states in light and dark themes locally.
- Nine new IR tests passed. The full sequential run had 252 tests, 250 passed, zero failed and two FFmpeg pixel checks skipped because FFmpeg was unavailable. A timing assertion for the air conditioner setpoint failed during an earlier parallel run. It passed in the targeted rerun and the full sequential run without changes to the test.
- All 13 offline YAML scenarios passed.

The French side-by-side preview used a built bundle in Chromium with mock entities. Computed styles for the active speed and oscillation matched RGB (255, 53, 53). Standby disabled the speed buttons. No live services were invoked. The editor preview illustrates the actual schema using simulated form controls.

For hardware acceptance, the owner should first verify the helper values and learned codes on an isolated test configuration. Check the real editor, two clients, a wall control, standalone power restoration, missed IR and manual resynchronisation. Prior field experience concerns an independent implementation. This patch was neither installed in a live system nor used to operate a fan.
