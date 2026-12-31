"""Translate selector values to the existing panel's small runtime contract."""

SECTIONS = ("weather", "environment", "scenes", "controls", "media")
PRESETS = {"x2": 24, "xl": 48, "tablet": 72}


def label(entity):
    return entity.split(".", 1)[1].replace("_", " ").capitalize()


def service(entity, domain, action):
    return {"domain": domain, "service": action, "data": {"entity_id": entity}}


def control(entity):
    cover = entity.startswith("cover.")
    actions = (
        {key: service(entity, "cover", key + "_cover") for key in ("open", "close", "stop")}
        if cover else {"toggle": service(entity, "homeassistant", "toggle")}
    )
    return {"entity": entity, "label": label(entity),
            "icon": "shade" if cover else "power", "actions": actions}


def dashboard(options):
    """Do not send settings or entities for disabled sections to the display."""
    preset = options["preset"]
    sections = []
    data = {}
    for key in options["sections"]:
        if key == "weather" and options.get("weather"):
            data["weather"] = {"entity": options["weather"]}
        elif key == "environment" and options.get("temperature") and options.get("humidity"):
            data["environment"] = {
                "temperatureEntity": options["temperature"],
                "humidityEntity": options["humidity"],
                "maxSamples": PRESETS[preset],
            }
        elif key == "scenes" and options.get("tiles"):
            data["sceneTiles"] = [
                {"label": label(entity), "entity": entity,
                 "icon": "circle" if entity.startswith("light.") else "power"}
                for entity in options["tiles"]
            ]
        elif key == "controls" and (options.get("controls") or options.get("climate")):
            data["controls"] = [control(e) for e in options.get("controls", [])]
            if entity := options.get("climate"):
                actions = {
                    "off": service(entity, "climate", "turn_off"),
                    "cool": service(entity, "climate", "set_hvac_mode"),
                }
                actions["cool"]["data"]["hvac_mode"] = "cool"
                for name in ("cool", "sleep", "cleanAir"):
                    if script := options.get("clean_air" if name == "cleanAir" else name):
                        actions[name] = service(script, "script", "turn_on")
                data["climate"] = {"entity": entity, "label": label(entity), "actions": actions}
        elif key == "media" and (options.get("players") or options.get("sonos_player")):
            players = list(options.get("players", []))
            if (sonos := options.get("sonos_player")) and sonos not in players:
                players.append(sonos)
            data["media"] = {"players": [
                {"entity": e, "label": label(e)} for e in players
            ]}
            if sonos:
                data["media"]["sonos"] = {
                    "playerEntity": sonos, "favoritesSensorEntity": options["favorites"],
                    "limit": 5, "ignoredSources": ["TV"], "ignoredContentIds": ["x-rincon-stream:"],
                }
        else:
            continue
        sections.append(key)
    data["badges"] = [
        {"entity": e, "label": label(e), "icon": "circle", "tone": "alert",
         "showState": False, "visibility": {"condition": "state", "entity": e, "state": "on"}}
        for e in options.get("alerts", [])
    ]
    return {"dashboard": data, "layout": {"preset": preset, "sections": sections}}


def legacy_options(source):
    """Populate native selectors from a trusted standalone dashboard export."""
    env = source["environment"]
    media = source["media"]
    options = {
        "preset": "x2", "sections": list(SECTIONS),
        "weather": source["weather"]["entity"],
        "temperature": env["temperatureEntity"], "humidity": env["humidityEntity"],
        "tiles": [row["entity"] for row in source["sceneTiles"]],
        "controls": [row["entity"] for row in source["controls"]],
        "players": [row["entity"] for row in media["players"]],
    }
    if sonos := media.get("sonos"):
        options.update(sonos_player=sonos["playerEntity"], favorites=sonos["favoritesSensorEntity"])
    if climate := source.get("climate"):
        options["climate"] = climate["entity"]
        for key in ("cool", "sleep", "cleanAir"):
            action = climate["actions"].get(key)
            if action and action["domain"] == "script":
                options["clean_air" if key == "cleanAir" else key] = action["data"]["entity_id"]
    return options


def render_dashboard(entry):
    """Keep standalone panel metadata for unchanged entities while allowing native edits."""
    options = entry.options
    result = dashboard(options)
    source = entry.data.get("legacy")
    if not source:
        return result
    data = result["dashboard"]
    if env := data.get("environment"):
        env.update(source["environment"] | env)
        if options["preset"] == "x2" and "maxSamples" in source["environment"]:
            env["maxSamples"] = source["environment"]["maxSamples"]
    for group, original in ((data, source), (data.get("media", {}), source["media"])):
        for key in ("sceneTiles", "controls", "players"):
            if key in group:
                existing = {row["entity"]:row for row in original[key]}
                group[key] = [existing.get(row["entity"], row) for row in group[key]]
    if (sonos := data.get("media", {}).get("sonos")) and source["media"].get("sonos"):
        old = source["media"]["sonos"]
        if sonos["playerEntity"] == old["playerEntity"]:
            data["media"]["sonos"] = {**old, "favoritesSensorEntity":sonos["favoritesSensorEntity"]}
    old = source.get("climate")
    if (climate := data.get("climate")) and old and climate["entity"] == old["entity"]:
        climate["label"] = old["label"]
        for key, action in climate["actions"].items():
            if (prior := old["actions"].get(key)) and action["data"] == prior.get("data"):
                climate["actions"][key] = prior
    data["badges"] = source.get("badges", []) + data["badges"]
    return result
