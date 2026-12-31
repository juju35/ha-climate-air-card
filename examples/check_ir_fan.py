"""Exercise the sample package offline. Requires PyYAML and Jinja2, no HA instance."""

from pathlib import Path

import yaml
from jinja2 import StrictUndefined
from jinja2.nativetypes import NativeEnvironment


def load(name):
    return yaml.safe_load(Path(__file__).with_name(name).read_text(encoding="utf-8"))


package = load("ir-fan.yaml")
card = load("ir-fan-options.yaml")
script = package["script"]["ir_fan_command"]
assert script["mode"] == "queued"
sequence = script["sequence"]
actions = card["ir"]
assert {k: v["data"]["key"] for k, v in actions["power"].items()} == {"on": "start", "off": "stop"}
assert actions["speed_up"]["data"]["key"] == "step"
assert actions["oscillate"]["data"]["key"] == "swing"
run, speed, swing = (card[x + "_entity"] for x in ("running", "speed", "oscillate"))
levels = package["input_select"][speed.split(".")[1]]["options"]
state = {run: "off", speed: "2", swing: "off"}
env = NativeEnvironment(undefined=StrictUndefined)
env.globals.update(states=state.get, state_attr=lambda *_: levels, is_state=lambda i, k: state[i] == k)


def press(key):
    """Render the actual templates in order and emulate the helper actions."""
    values = {"key": key}

    def render(template):
        return env.from_string(template).render(values)

    if not render(sequence[0]["value_template"]):
        return None
    for name, value in sequence[1]["variables"].items():
        values[name] = render(value)
    if not render(sequence[2]["value_template"]):
        return None
    assert sequence[3]["action"] == "remote.send_command"
    command = render(sequence[3]["data"]["command"])
    branch = next(
        (choice["sequence"] for choice in sequence[4]["choose"] if render(choice["conditions"])),
        sequence[4]["default"],
    )
    action, = branch
    target = action["target"]["entity_id"]
    if action["action"] == "input_select.select_next":
        assert action["data"]["cycle"]
        state[target] = levels[(levels.index(state[target]) + 1) % len(levels)]
    elif action["action"] == "input_boolean.toggle":
        state[target] = "off" if state[target] == "on" else "on"
    elif action["action"] in ("input_boolean.turn_on", "input_boolean.turn_off"):
        state[target] = action["action"].split("_")[-1]
    else:
        raise ValueError(action)
    return command


for key, command, running, level, oscillating in [
    ("start", "start_next", "on", "2", "off"),
    ("start", None, "on", "2", "off"),
    ("step", "start_next", "on", "3", "off"),
    ("step", "start_next", "on", "1", "off"),
    ("swing", "oscillate", "on", "1", "on"),
    ("stop", "stop", "off", "1", "on"),
    ("stop", None, "off", "1", "on"),
    ("swing", None, "off", "1", "on"),
    ("power", "start_next", "on", "1", "on"),
    ("power", "stop", "off", "1", "on"),
    ("step", "start_next", "on", "1", "on"),
    ("invalid", None, "on", "1", "on"),
]:
    assert press(key) == command, key
    assert state == {run: running, speed: level, swing: oscillating}, (key, state)

state[run] = "unavailable"
assert press("start") is None
print("13 YAML / Jinja scenarios passed")
