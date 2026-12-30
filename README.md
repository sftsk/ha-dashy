# Dashy

Dashy is a Home Assistant custom integration for wall displays. It uses the 2.97 custom panel renderer, with native setup and options in Home Assistant. The panel loads on its own route and needs no Lovelace resource or editor bundle.

<img src="docs/panel-x2.png" alt="The X2 panel with weather, a live indoor chart, six scene tiles and two control rows using simulated devices" width="300">

## Install Dashy

Requires Home Assistant Core 2026.12.3 or later.

[![Open Dashy in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=sftsk&repository=ha-dashy&category=integration)

1. Open the link as a Home Assistant administrator. If prompted, connect GitHub and add this repository as an integration. Install Dashy. For manual installation, extract the **contents** of [the release asset](https://github.com/sftsk/ha-dashy/releases/latest/download/dashy.zip) into a new `/config/custom_components/dashy/` directory. Check that `manifest.json` and `panel.js` are directly inside it. A source checkout needs a build first.
2. Restart Home Assistant. Under **Settings → Devices & services → Add integration**, select **Dashy**.
3. Give the dashboard a URL name such as `kitchen`, choose a preset and select at least one entity. Open **Dashy Panel** in the sidebar for the directory.

The [standalone kiosk](docs/standalone-panel.md) and [optional Lovelace card](docs/card.md) are separate installs. Neither is required. See the [local performance comparison](docs/performance.md) for measurements and limitations.

## Multiple dashboards

Repeat **Add integration → Dashy** for each display. Each entry has its own preset, entities, alerts and section order. Use the entry's **Configure** button to change it, then refresh that display. Renaming an entry changes its directory label and keeps its URL stable. Remove an entry to delete only that dashboard.

| Destination | Normal installation | While 2.97 owns `/dashy` |
| --- | --- | --- |
| Directory | `/dashy` | `/dashy-panel` |
| Kitchen | `/dashy/kitchen` | `/dashy-panel/kitchen` |
| Living room | `/dashy/living-room` | `/dashy-panel/living-room` |

Bookmark the individual links on each display. The first entry registers the shared route. If both routes are occupied, setup stops without replacing either. After the last entry is removed or Home Assistant restarts, the integration checks for conflicts again. An entry from the single-dashboard preview uses the URL name `home`.

The directory requests names and paths only. A direct link fetches one dashboard configuration through the authenticated Home Assistant WebSocket connection. Inactive dashboards have no renderer, timers or state subscriptions on the display. Changes to dashboard settings require a refresh on open displays. These dashboards share Home Assistant permissions and are not separate security boundaries.

Removing the last entry unregisters the panel. The public JavaScript route persists until restart. The integration does not edit YAML, change your default dashboard or replace any file in `www`.

## Importing a 2.97 dashboard

Place a trusted 2.97 `dashy.config.local.json` in the Home Assistant configuration root, outside `www`. In **Add integration → Dashy**, enter the URL name and enable **Import existing 2.97 dashboard**. Import uses X2 spacing and the original sample limit. The entry stores the imported settings, so you can move the source file to a private backup after setup.

The native options control entity selection, preset and section order. Matching entities retain imported labels, icons and actions. Legacy badge conditions and humidifier details stay attached to the import. The integration does not expose a visual editor for those advanced rules. The public renderer does not include the experimental humidifier indicator.

When the only entry is imported, the base route opens that dashboard directly for existing kiosk bookmarks. With multiple dashboards the base route opens the directory. Use a named URL on each kiosk.

## Display settings

| Preset | Spacing | Maximum indoor samples |
| --- | --- | ---: |
| Shelly X2 | Compact | 24 |
| Shelly XL | Roomy | 48 |
| Tablet | Wide margins, 900 px maximum width | 72 |

The clock and active binary sensor alerts stay at the top. Remove sections to hide them and select them again in the desired order. Unconfigured sections are skipped. The chart needs both a temperature sensor in Celsius and a humidity sensor in percent. Weather assumes Celsius. Tile and control lists support reordering.

- **Scenes** toggle lights, switches, fans and helpers, or immediately run a selected scene or script.
- **Controls** provide toggles, cover controls and optional cooling. Choose an air conditioner with cool mode. Cooling can use a script instead. Sleep and clean air buttons appear when scripts are selected.
- **Media** follows active players. Choose both a Sonos player and a favourites sensor to show favourites when idle.

Only select actions appropriate for everyone using the display. The panel is available to signed-in users and calls services under their Home Assistant permissions. Entity labels derive from entity IDs. No credentials belong in options.

## Development

Use Node 22+, Python 3.14 and an isolated Python environment.

```sh
npm ci
python3 -m pip install homeassistant==2026.12.3
npm test
npm run build:integration
npm run test:integration
npx playwright install chromium
npm run bench:panel
```

The public build uses an empty configuration, allows only panel modules and excludes Vite public assets and environment files. It writes the display module to the local integration directory and packages only the explicit file list in `scripts/package-integration.py`. The release asset is **`dist/integration/dashy.zip`**. Keep the legacy `npm run build` output private. It can embed `dashy.config.local.json` and clears `dist`.

The [workflow](.github/workflows/marketplace.yml) checks the integration with the Marketplace action and hassfest, exercises both frontends, and compares builds with and without a private marker. Only a pushed version tag matching the integration manifest (for example `v0.2.0`) can create a **draft** containing the verified ZIP. The npm version tracks the legacy kiosk separately. The catalog maintainers review submissions separately.

[MIT license](LICENSE)
