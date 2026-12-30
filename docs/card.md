# Optional Dashy Lovelace card

A compact Home Assistant dashboard card for wall displays. Choose readings, controls and device rows in the visual editor. The three presets change spacing, type size and tile width. The grid adapts to the dashboard column.

![Illustration of the compact Dashy layout with fictional entities](preview.svg)

## Try the preview

Open [the offline demo](#development-and-releases) after building it locally. The lights use simulated states. Scenes and detail dialogs need Home Assistant. Append `?preset=xl` or `?preset=tablet` to the demo URL to compare layouts.

For a separate test dashboard on Home Assistant 2026.12 or newer, copy only `dashy-card.js` into `/config/www/`. Add `/local/dashy-card.js` as a JavaScript module under dashboard resources. Refresh, edit a dashboard, add **Dashy** and choose a display. Removing the card and its resource reverses this installation.

- **Readings** show sensor values, binary states or outdoor temperature.
- **Quick controls** toggle lights, switches, fans and helpers. Scenes and scripts run immediately on tap. Only add actions suitable for a shared wall display.
- **Devices** open Home Assistant controls for covers, climate, humidifiers and media players.
- Choose section order and leave any list empty to hide it. Add another Dashy card for a separate group of controls.

The existing [standalone kiosk](standalone-panel.md) has its own entry point, configuration and media controls. Keep the existing kiosk URL and panel files in place. The card does not migrate or replace them. The Home Assistant frontend itself can use significant memory, so compare on the target device before switching dashboards.

### Optional YAML

```yaml
type: custom:dashy-card
title: At home
preset: x2
clock: false
readings: [weather.outside, sensor.inside]
tiles: [light.sofa, scene.reading]
devices: [cover.shade, climate.home]
order: [tiles, readings, devices]
```

## Resource use

The card reads the state Home Assistant already supplies. It skips unchanged entity objects and only updates individual controls. There is no polling, animation loop, history buffer, external font or runtime library. The clock uses one minute-aligned timer per visible card. Disable it for zero card timers. Background tabs stop the timer and catch up when visible.

## Development and releases

Use Node 22 and run the following from the repository root.

```sh
npm ci
npm test
npm run build:card
npm run bench
npm run demo
npx playwright install chromium
npm run test:browser
```

The benchmark uses Node and jsdom. Its heap includes the test harness. Open `dist/demo.html` to check the mock dashboard. After an intentional card change, copy `dist/marketplace/dashy-card.js` to the repository root for installation before the first release.

**Keep the standalone build private.** Running `npm run build` can embed local settings in the kiosk bundle and clears dist. Never upload all of dist. The independent card build allows only the card source and styles, disables copying public assets and enforces a 6 KiB gzip budget.

The Marketplace package and release workflow target the [Dashy panel integration](../README.md). The card remains a separate manual install. Adding it as a resource loads JavaScript in dashboard sessions, so skip this step if you only want the panel.
