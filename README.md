# Dashy

Dashy turns a Shelly Wall Display X2, XL or tablet into a Home Assistant dashboard. Check the weather, see indoor temperature and humidity trends, run scenes and control lights or music from one screen.

Set up each display in Home Assistant and bookmark its dashboard URL. Only the open dashboard runs on the display. The settings editor stays in Home Assistant, reducing the amount of JavaScript the display loads. [See the performance measurements](docs/performance.md).

<img src="docs/panel-x2.png" alt="The X2 panel with weather, a live indoor chart, six scene tiles and two control rows using simulated devices" width="300">

## Why Dashy?

Light switches, climate actions and media controls can show the requested state as soon as you tap. Dashy updates the display locally while Home Assistant processes the request, then reconciles it with the reported state. If the service call fails, Dashy rolls back the optimistic change and shows an error. This gives slower wall displays immediate feedback without waiting for a network round trip.

The optional [Dashy Lite kiosk](docs/kiosk.md) keeps the same controls and native Home Assistant setup while skipping the full Home Assistant frontend on the display.

## Install Dashy

Requires Home Assistant Core 2026.12.3 or later.

[![Open Dashy in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=sftsk&repository=ha-dashy&category=integration)

1. As a Home Assistant administrator, go to **Settings → Marketplace** and search for **Dashy**.
2. Open **Dashy**, select **Install**, and follow the setup prompts. The button above also opens the Marketplace listing.

### Manual installation

Extract the contents of [dashy.zip](https://github.com/sftsk/ha-dashy/releases/latest/download/dashy.zip) into `/config/custom_components/dashy/`. Check that `manifest.json` and `panel.js` are directly inside that folder. Restart Home Assistant, then go to **Settings → Devices & services → Add integration** and select **Dashy**.

## Create your first dashboard

For a kitchen display, try this setup.

1. Enter `kitchen` as the **Dashboard URL name**. Leave the import option off for a new dashboard.
2. Choose the display preset that matches your screen.
3. Under **Scene tiles and toggles**, choose a kitchen light. Select any other entities you want to show, then submit the form.
4. Open **Dashy Panel** in the sidebar, select **Kitchen** and bookmark `/dashy/kitchen` on the display.

To change the layout or devices later, select **Configure** on the Dashy entry in Home Assistant, then refresh the display. You can rename the dashboard without changing its URL.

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

## Multiple dashboards

Repeat **Add integration → Dashy** for each screen. For example, use `kitchen` for a compact light switch panel and `living-room` for a tablet with music controls. Each dashboard has its own entities, alerts and section order. Removing one leaves the others in place.

| Open | Default URL | If another panel already uses `/dashy` |
| --- | --- | --- |
| All dashboards | `/dashy` | `/dashy-panel` |
| Kitchen | `/dashy/kitchen` | `/dashy-panel/kitchen` |
| Living room | `/dashy/living-room` | `/dashy-panel/living-room` |

If both paths are in use, setup stops and leaves both panels intact. Dashy checks the paths again after a restart or when you add a dashboard after removing the last one. An entry from the single-dashboard preview uses the URL name `home`.

The directory loads only dashboard names and links. Opening a link loads that dashboard’s settings over Home Assistant’s authenticated connection. Inactive dashboards run no timers or subscriptions on the display. All dashboards share Home Assistant permissions.

Removing the last dashboard removes the sidebar panel. The JavaScript file stays available until restart. Dashy leaves your YAML, default dashboard and files in `www` unchanged.

## Import settings from the standalone panel

Skip this section if you’re new to Dashy. This option is for people who previously built the [standalone panel](docs/standalone-panel.md) with a `dashy.config.local.json` file.

1. Copy your trusted file to `/config/dashy.config.local.json`, outside the public `www` folder.
2. In **Add integration → Dashy**, enter a URL name and turn on the import option below it. Submit the form.
3. Open the dashboard and check your controls. Dashy saves a copy of the settings, so you can move the file to a private backup.

The import starts with X2 spacing and keeps the original chart sample limit. You can change the preset, entities and section order in **Configure**. Matching entities keep their labels, icons and actions. Imported badge conditions and humidifier settings are preserved but have no visual editor. The public release omits the experimental humidifier indicator.

If the imported dashboard is your only one, the panel opens it directly so existing bookmarks keep working. Adding another dashboard turns the main page into a directory. Bookmark the individual dashboard URLs on your displays.

## Other ways to use Dashy

The [optional Lovelace card](docs/card.md) adds controls to an existing Home Assistant dashboard. The [standalone panel](docs/standalone-panel.md) is a separate manual build. You can skip both when installing the integration.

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

The public build uses an empty configuration, allows only panel modules and excludes Vite public assets and environment files. It writes the display module to the local integration directory and packages only the explicit file list in `scripts/package-integration.py`. The release asset is **`dist/integration/dashy.zip`**. Keep the standalone `npm run build` output private. It can embed `dashy.config.local.json` and clears `dist`.

The [workflow](.github/workflows/marketplace.yml) checks the integration with the Marketplace action and hassfest, exercises both frontends, and compares builds with and without a private marker. Only a pushed version tag matching the integration manifest (for example `v0.3.0`) can create a **draft** containing the verified ZIP. The npm version tracks the standalone kiosk separately. The catalog maintainers review submissions separately.

[MIT license](LICENSE)
