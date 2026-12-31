"""One panel route, with a separate native config entry per dashboard."""

from pathlib import Path

from aiohttp import web
import probatio

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .dashboard import render_dashboard

DOMAIN = "dashy"
ROUTE = "dashy"
FALLBACK = "dashy-panel"
ELEMENT = "dashy-marketplace-panel"
MODULE = "/dashy-assets/panel.js"
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@websocket_api.websocket_command({
    "type": "dashy/dashboard",
    probatio.Required("path"): str,
})
@callback
def get_dashboard(hass, connection, msg):
    """Send only the requested layout, or a small directory of links."""
    entries = hass.data.get(DOMAIN, {}).get("entries", {})
    path = msg["path"]
    if not path and len(entries) == 1 and next(iter(entries.values())).data.get("legacy"):
        path = next(iter(entries))
    if not path:
        result = [{"path": key, "title": entry.title} for key, entry in sorted(entries.items())]
    elif path in entries:
        result = render_dashboard(entries[path])
    else:
        connection.send_error(msg["id"], "not_found", "Dashboard not found")
        return
    connection.send_result(msg["id"], result)


class KioskView(HomeAssistantView):
    """Serve only the generic client. All dashboard data requires WS auth."""

    url = "/dashy-kiosk/{path:[a-z0-9-]+}"
    name = "dashy:kiosk"
    requires_auth = False

    async def get(self, request, path):
        return web.FileResponse(Path(__file__).with_name("kiosk.html"), headers={
            "Cache-Control": "no-store",
            "Content-Security-Policy": "frame-ancestors 'self'",
            "X-Content-Type-Options": "nosniff",
        })


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """HTTP and WebSocket registrations survive entry reloads."""
    await hass.http.async_register_static_paths([
        StaticPathConfig(MODULE, str(Path(__file__).with_name("panel.js")), False)
    ])
    hass.http.register_view(KioskView())
    websocket_api.async_register_command(hass, get_dashboard)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Share one registration. panel_custom loads the legacy YAML panel first."""
    path = entry.data.get("path", "home")
    if DOMAIN not in hass.data:
        route = FALLBACK if frontend.async_panel_exists(hass, ROUTE) else ROUTE
        if frontend.async_panel_exists(hass, route):
            raise ConfigEntryError("Both Dashy panel URLs are already in use")
        await panel_custom.async_register_panel(
            hass, frontend_url_path=route, webcomponent_name=ELEMENT,
            sidebar_title="Dashy Panel", sidebar_icon="mdi:view-dashboard",
            module_url=MODULE,
        )
        hass.data[DOMAIN] = {"route": route, "entries": {}}
    entries = hass.data[DOMAIN]["entries"]
    if path in entries:
        raise ConfigEntryError(f"Duplicate Dashy dashboard path: {path}")
    entries[path] = entry
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Other dashboards stay available when this entry is reconfigured."""
    state = hass.data[DOMAIN]
    del state["entries"][entry.data.get("path", "home")]
    if not state["entries"]:
        frontend.async_remove_panel(hass, state["route"])
        del hass.data[DOMAIN]
    return True
