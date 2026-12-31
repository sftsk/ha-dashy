# Standalone Dashy panel

This guide covers the manual build for a portrait wall display. For visual setup, multiple dashboards and display presets, follow the [Dashy integration guide](../README.md#install-dashy).

The standalone panel uses a custom element and a static JavaScript bundle. It receives device states from Home Assistant and updates controls immediately while it waits for confirmation. Keep builds that contain your own settings private.

## Develop

```sh
npm install
npm run dev
```

The dev page at `http://127.0.0.1:5173/` loads a mock Home Assistant state object so the dashboard can be tested without a live Home Assistant instance.
Use `?alerts=1`, `?status=running`, `?status=finished`, or `?badges=all`
to force the mock alert/status pills while testing locally.

## Configure Entities

The bundled `src/config.ts` values are public-safe placeholders. For a real
Home Assistant install, pass your own entity IDs through `panel_custom` config
instead of committing private room, device, or automation names. The dashboard
supports:

- Weather summary
- Combined temperature and humidity live-session chart
- Scene/control tiles
- Device control rows
- Conditional media card

The media card shows the most recently active playing player from `media.players`. Sonos can be configured through `media.sonos`; real Sonos music playback takes over the card, TV relay playback is ignored, and the idle state shows the first Sonos favorites.

The public template is available in `dashy.config.sample.json`. For local
private settings, keep a copy at `dashy.config.local.json`; that file is ignored
by Git and should not be pushed. Production builds automatically embed
`dashy.config.local.json` when it exists; public clones without that file build
with the placeholder defaults.

## Build And Deploy

```sh
npm run build
```

If `dashy.config.local.json` exists, the generated `dist/` file contains those
private local entities. Keep `dist/` ignored unless you intentionally need to
publish a generated bundle.

Copy the generated file to Home Assistant:

```sh
cp dist/dashy-dashboard-panel.js /config/www/dashy-dashboard-panel.js
```

Register it in `configuration.yaml`:

```yaml
panel_custom:
  - name: dashy-dashboard-panel
    url_path: dashy
    sidebar_title: Dashy
    sidebar_icon: mdi:view-dashboard
    module_url: /local/dashy-dashboard-panel.js
```

Restart Home Assistant after adding the panel registration.
