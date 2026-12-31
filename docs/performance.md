# Dashy panel performance

Local measurements from offline headless Chromium on the development Mac. Both bundles used the same synthetic states, six tiles, weather, indoor chart, two controls and idle media. The baseline was the [standalone Dashy panel](standalone-panel.md) (version 2.97.0), built with an empty configuration. The 0.2.0 integration used the X2 preset and a mocked dashboard response for a direct link. Each page ran 1,000 warm-up updates, then 50,000 unrelated changes and 1,000 alternating changes to one tile.

| Median of three runs | Standalone panel | Home Assistant integration |
| --- | ---: | ---: |
| 50,000 unrelated changes | 7.8 ms | 8.4 ms |
| Unrelated DOM mutations | 0 | 0 |
| 1,000 tile changes | 61.9 ms | 21.1 ms |
| Renderer shadow DOM elements | 93 | 93 |
| Page JavaScript heap before workload, after GC | 2,032 KiB | 2,042 KiB |
| Page JavaScript heap after workload, after GC | 2,218 KiB | 2,095 KiB |
| Display module, gzip | 18,712 B | 19,816 B |

These timings measure synchronous update loops. They exclude screen painting, Home Assistant frontend startup and device network activity. Heap includes the test page and omits native browser memory. The small increase in starting heap and bundle size matters when evaluating a low-memory device. A lower post-workload heap in these runs does not establish lower total device RAM.

The integration updates sections whose entities changed, uses a minute-aligned clock, and avoids the one-second progress interval when idle. It stops periodic work while the document is hidden. Chart history is bounded in memory. Settings are Python forms served by Home Assistant.

Run `npm run build:integration`, then `npm run bench:panel` for the current standalone panel versus the integration. Pass a saved source entry with `npm run bench:panel -- path/to/standalone/src/main.ts` to measure a historical baseline. The benchmark uses only simulated data. Screenshots are written to `screenshots/`.

## How to compare both panels on a Shelly X2

Test both panels on the same device, browser version, display brightness and entity set. Keep the kiosk startup URL unchanged. Use separate fresh browser sessions and alternate the order. Include the Home Assistant frontend in both tests.

- Record startup time, idle CPU, browser process memory and reloads after 5, 30 and 120 minutes.
- Compare touch latency, active media progress, frequent sensor updates and recovery after hiding or reconnecting. Use safe test entities.
- Repeat the run and record peak memory and sustained growth. Confirm the original panel still loads. Investigate any idle CPU or memory regression before switching the kiosk.
