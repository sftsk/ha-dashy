"""Native setup and options forms. No editor code is shipped to the display."""

import json
from pathlib import Path
import re

import probatio

from homeassistant import config_entries
from homeassistant.core import callback, valid_entity_id
from homeassistant.helpers import selector

from . import DOMAIN
from .dashboard import PRESETS, SECTIONS, dashboard, legacy_options


def entity(domains, multiple=False):
    return selector.EntitySelector({
        "filter": {"domain": domains}, "multiple": multiple, "reorder": multiple
    })


def form(*, setup=False):
    identity = {
        probatio.Required("path"): selector.TextSelector(),
        probatio.Optional("import_legacy", default=False): selector.BooleanSelector(),
    } if setup else {}
    return probatio.Schema({
        **identity,
        probatio.Required("preset", default="x2"): selector.SelectSelector({
            "options": [{"value": key, "label": title} for key, title in
                        zip(PRESETS, ("Shelly X2", "Shelly XL", "Tablet"), strict=True)]
        }),
        probatio.Required("sections", default=list(SECTIONS)): selector.SelectSelector({
            "multiple": True, "mode": "dropdown",
            "options": [{"value": key, "label": key.capitalize()} for key in SECTIONS]
        }),
        probatio.Optional("weather"): entity("weather"),
        probatio.Optional("temperature"): entity("sensor"),
        probatio.Optional("humidity"): entity("sensor"),
        probatio.Optional("tiles"): entity(["light", "switch", "fan", "input_boolean", "scene", "script"], True),
        probatio.Optional("controls"): entity(["switch", "light", "cover", "fan", "input_boolean"], True),
        probatio.Optional("climate"): entity("climate"),
        probatio.Optional("cool"): entity("script"),
        probatio.Optional("sleep"): entity("script"),
        probatio.Optional("clean_air"): entity("script"),
        probatio.Optional("players"): entity("media_player", True),
        probatio.Optional("sonos_player"): entity("media_player"),
        probatio.Optional("favorites"): entity("sensor"),
        probatio.Optional("alerts"): entity("binary_sensor", True),
    })


def errors(values):
    if values is None:
        return {}
    # EntitySelector filters picker results, but also accepts registry UUIDs.
    for field, validator in form().schema.items():
        key = str(field)
        if key not in values or not isinstance(validator, selector.EntitySelector):
            continue
        domains = validator.config["filter"][0]["domain"]
        ids = values[key] if validator.config["multiple"] else [values[key]]
        if any(not valid_entity_id(e) or e.partition(".")[0] not in domains for e in ids):
            return {"base": "entity"}
    selected = values["sections"]
    if len(set(selected)) != len(selected):
        return {"base": "duplicate"}
    if "environment" in selected and bool(values.get("temperature")) != bool(values.get("humidity")):
        return {"base": "pair"}
    if any(values.get(k) for k in ("cool", "sleep", "clean_air")) and not values.get("climate"):
        return {"base": "climate"}
    if "media" in selected and bool(values.get("sonos_player")) != bool(values.get("favorites")):
        return {"base": "sonos"}
    if not dashboard(values)["layout"]["sections"] and not values.get("alerts"):
        return {"base": "empty"}
    return {}


class DashyConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Each entry has a stable, unique URL segment."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        data = {}
        if user_input and user_input.get("import_legacy"):
            try:
                file = Path(self.hass.config.path("dashy.config.local.json"))
                source = json.loads(await self.hass.async_add_executor_job(file.read_text))
                values = form()(legacy_options(source))
                user_input = {"path": user_input["path"], **values}
                data["legacy"] = source
                issues = errors(user_input)
            except (OSError, ValueError, KeyError, TypeError, AttributeError, probatio.Invalid):
                issues = {"base": "import_failed"}
        else:
            issues = errors(user_input)
        if user_input is not None and not issues:
            path = user_input["path"].strip().lower()
            if len(path) > 64 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", path):
                issues["path"] = "invalid_path"
            elif any(e.data.get("path", "home") == path for e in self._async_current_entries()):
                issues["path"] = "path_taken"
            else:
                await self.async_set_unique_id(path)
                self._abort_if_unique_id_configured()
                options = {k: v for k, v in user_input.items() if k not in ("path", "import_legacy")}
                return self.async_create_entry(
                    title=path.replace("-", " ").title(), data={"path": path, **data}, options=options
                )
        return self.async_show_form(
            step_id="user", data_schema=self.add_suggested_values_to_schema(
                form(setup=True), user_input or {}
            ), errors=issues,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return DashyOptionsFlow()


class DashyOptionsFlow(config_entries.OptionsFlowWithReload):
    """Replace options so clearing an optional field really removes it."""

    async def async_step_init(self, user_input=None):
        issues = errors(user_input)
        if user_input is not None and not issues:
            return self.async_create_entry(title="", data=user_input)
        return self.async_show_form(
            step_id="init", data_schema=self.add_suggested_values_to_schema(
                form(), self.config_entry.options if user_input is None else user_input
            ), errors=issues,
        )
