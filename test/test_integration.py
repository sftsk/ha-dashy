"""Exercise the actual HA Core selectors, HTTP router and panel registry locally."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase
from unittest.mock import Mock, patch

from aiohttp.test_utils import TestClient, TestServer
from homeassistant.components import frontend
from homeassistant.components.http.server import HomeAssistantHTTP, KEY_ALLOW_CONFIGURED_CORS
from homeassistant.config_entries import ConfigEntries
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.util.ssl import SSLProfile

from custom_components import dashy
from custom_components.dashy.config_flow import DashyConfigFlow, form, errors
from custom_components.dashy.dashboard import dashboard


class IntegrationTests(IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.hass = HomeAssistant(folder.name)
        self.hass.config_entries = ConfigEntries(self.hass, {})
        self.entry = SimpleNamespace(title="Kitchen", data={"path":"kitchen"}, options=form()({"tiles": ["light.desk"]}))

    async def test_native_flows(self):
        flow = DashyConfigFlow()
        flow.hass = self.hass
        flow.context = {"source":"user"}
        flow.handler = "dashy"
        result = await flow.async_step_user()
        self.assertEqual(result["step_id"], "user")
        values = result["data_schema"]({"path": "Kitchen", "weather": "weather.home"})
        result = await flow.async_step_user(values)
        self.assertEqual(result["data"], {"path": "kitchen"})
        self.assertEqual(result["title"], "Kitchen")
        values.pop("path")
        values.pop("import_legacy")
        self.assertEqual(result["options"], values)
        self.entry.options = values
        options = flow.async_get_options_flow(self.entry)
        options.hass = self.hass
        options.handler = "test"
        self.assertTrue(options.automatic_reload)
        with patch.object(self.hass.config_entries, "async_get_known_entry", return_value=self.entry):
            result = await options.async_step_init()
            schema = result["data_schema"]
            weather = next(key for key in schema.schema if str(key) == "weather")
            self.assertEqual(weather.description["suggested_value"], "weather.home")
            updated = schema({"preset": "tablet", "controls": ["cover.door"]})
            saved = await options.async_step_init(updated)
            self.assertNotIn("weather", saved["data"])
            self.assertEqual(saved["data"]["preset"], "tablet")

    async def test_private_import(self):
        flow = DashyConfigFlow()
        flow.hass = self.hass
        flow.context = {"source":"user"}
        flow.handler = "dashy"
        values = form(setup=True)({"path":"example", "import_legacy":True})
        missing = await flow.async_step_user(values)
        self.assertEqual(missing["errors"]["base"], "import_failed")
        source = json.loads(Path("dashy.config.sample.json").read_text())
        Path(self.hass.config.path("dashy.config.local.json")).write_text(json.dumps(source))
        result = await flow.async_step_user(values)
        entry = SimpleNamespace(data=result["data"], options=result["options"], title="Example")
        await dashy.async_setup_entry(self.hass, entry)
        self.assertEqual(self.fetch("example")["dashboard"], source)
        self.assertEqual(self.fetch(""), self.fetch("example"))
        entry.options["tiles"] = ["light.new"]
        self.assertEqual(self.fetch("example")["dashboard"]["sceneTiles"][0]["entity"], "light.new")

    async def test_static_module(self):
        http = self.hass.http = HomeAssistantHTTP(
            self.hass, None, None, None, ["127.0.0.1"], 0, [], SSLProfile.MODERN_V4
        )
        http.app[KEY_ALLOW_CONFIGURED_CORS] = lambda resource: None
        await dashy.async_setup(self.hass, {})
        async with TestClient(TestServer(http.app, host="127.0.0.1")) as client:
            response = await client.get(dashy.MODULE)
            self.assertEqual(response.status, 200)
            self.assertEqual(await response.read(), Path("dist/integration/panel.js").read_bytes())
            self.assertEqual((await client.get("/dashy-assets/config_flow.py")).status, 404)
            kiosk = await client.get("/dashy-kiosk/kitchen")
            self.assertEqual(kiosk.status, 200)
            self.assertEqual(kiosk.headers["Cache-Control"], "no-store")
            self.assertEqual(kiosk.content_type, "text/html")
            html = await kiosk.read()
            self.assertEqual(html, Path("dist/integration/kiosk.html").read_bytes())
            self.assertNotIn(b"light.desk", html)
            self.assertNotIn(b"kitchen", html)
            self.assertEqual((await client.get("/dashy-kiosk/file.py")).status, 404)

    async def test_coexistence_reload_and_conflict(self):
        frontend.async_register_built_in_panel(self.hass, "custom", frontend_url_path="dashy")
        panels = self.hass.data[frontend.DATA_PANELS]
        old = panels["dashy"]
        for preset in ("x2", "xl", "tablet"):
            self.entry.options["preset"] = preset
            await dashy.async_setup_entry(self.hass, self.entry)
            config = panels["dashy-panel"].config
            self.assertNotIn("dashboard", config)
            self.assertEqual(self.fetch("kitchen")["layout"]["preset"], preset)
            self.assertEqual(config["_panel_custom"]["name"], "dashy-marketplace-panel")
            self.assertEqual(config["_panel_custom"]["module_url"], dashy.MODULE)
            with self.assertRaises(ConfigEntryError):
                await dashy.async_setup_entry(self.hass, self.entry)
            await dashy.async_unload_entry(self.hass, self.entry)
            self.assertEqual(panels, {"dashy": old})

    def fetch(self, path):
        conn = Mock()
        dashy.get_dashboard(self.hass, conn, {"id": 4, "path": path})
        conn.send_result.assert_called_once()
        return conn.send_result.call_args.args[1]

    async def test_dashboard_lifecycle(self):
        second = SimpleNamespace(title="Den", data={"path":"den"},
                                 options=form()({"weather":"weather.home","preset":"xl"}))
        await dashy.async_setup_entry(self.hass, self.entry)
        await dashy.async_setup_entry(self.hass, second)
        self.assertTrue(frontend.async_panel_exists(self.hass, "dashy"))
        self.assertEqual(self.fetch(""), [{"path":"den","title":"Den"},
                                         {"path":"kitchen","title":"Kitchen"}])
        self.assertEqual(self.fetch("den")["layout"]["preset"], "xl")
        self.assertNotIn("sceneTiles", self.fetch("den")["dashboard"])
        await dashy.async_unload_entry(self.hass, second)
        self.assertEqual(self.fetch("kitchen")["layout"]["preset"], "x2")
        conn = Mock()
        dashy.get_dashboard(self.hass, conn, {"id":5, "path":"den"})
        conn.send_error.assert_called_once()
        await dashy.async_unload_entry(self.hass, self.entry)
        self.assertFalse(frontend.async_panel_exists(self.hass, "dashy"))

    async def test_paths(self):
        flow = DashyConfigFlow()
        flow.hass = self.hass
        flow.context = {"source":"user"}
        flow.handler = "dashy"
        with patch.object(flow, "_async_current_entries", return_value=[self.entry]):
            for path, error in [("Kitchen", "path_taken"), ("a/b", "invalid_path"),
                                ("..", "invalid_path"), ("", "invalid_path")]:
                result = await flow.async_step_user({**self.entry.options, "path":path})
                self.assertEqual(result["errors"]["path"], error)

    async def test_both_routes_reserved(self):
        for route in ("dashy","dashy-panel"):
            frontend.async_register_built_in_panel(self.hass,"custom",frontend_url_path=route)
        with self.assertRaises(ConfigEntryError):
            await dashy.async_setup_entry(self.hass, self.entry)
        self.assertEqual(len(self.hass.data[frontend.DATA_PANELS]), 2)

    def test_selectors(self):
        for data, reason in [
            ({}, "empty"), ({"temperature": "sensor.t"}, "pair"),
            ({"tiles": ["lock.front"]}, "entity"),
            ({"favorites": "sensor.music"}, "sonos"),
            ({"sleep": "script.sleep"}, "climate"),
            ({"sections": ["weather", "weather"]}, "duplicate"),
        ]:
            self.assertEqual(errors(form()(data)), {"base": reason})

    def test_contract(self):
        data = form()({
            "sections": ["controls", "environment", "scenes", "media"],
            "temperature": "sensor.t", "humidity": "sensor.h", "weather": "weather.hidden",
            "tiles": ["scene.night", "light.lamp"], "controls": ["cover.hall", "switch.fan"],
            "sonos_player": "media_player.den", "favorites": "sensor.music",
            "players": ["media_player.den"], "alerts": ["binary_sensor.door"],
            "climate": "climate.study", "sleep": "script.night",
        })
        self.assertFalse(errors(data))
        config = dashboard(data)
        self.assertEqual(config["layout"]["sections"], data["sections"])
        panel = config["dashboard"]
        self.assertNotIn("weather", panel)
        self.assertEqual(len(panel["media"]["players"]), 1)
        self.assertEqual(panel["media"]["sonos"]["favoritesSensorEntity"], "sensor.music")
        self.assertEqual(panel["environment"]["maxSamples"], 24)
        self.assertEqual(panel["controls"][0]["actions"]["open"]["service"], "open_cover")
        self.assertEqual(panel["climate"]["actions"]["sleep"]["domain"], "script")
        self.assertEqual(panel["sceneTiles"][0]["entity"], "scene.night")
