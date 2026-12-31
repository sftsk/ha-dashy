# Dashy vs. a native Home Assistant dashboard

With ten switches on screen, Dashy used **698 KiB less JavaScript heap (4.7%)** than a native Home Assistant dashboard. Both pages loaded the Home Assistant frontend. The difference in page structure was larger than the difference in memory use.

| Median of three fresh page loads | Native Home Assistant (Lovelace) | Dashy integration |
| --- | ---: | ---: |
| JavaScript heap after garbage collection | 14,828 KiB | 14,130 KiB |
| DOM nodes | 3,044 | 1,785 |
| JavaScript event listeners | 577 | 309 |

These are whole-page measurements from headless Chromium on a Mac. They cover a small dashboard at rest. JavaScript heap excludes other browser memory, including graphics buffers. Node and listener counts alone cannot predict CPU use or responsiveness.

**What this means for a Shelly X2:** the test shows a modest saving in JavaScript memory. It does not establish a device RAM saving, faster taps or lower idle CPU on the X2. Charts, custom cards, media playback and kiosk wrappers can all change the result.

## How to repeat the comparison

1. Use a clean Home Assistant instance. The test used Core 2026.12.3, frontend 20261125.7 and Dashy 0.2.0. Create ten input boolean helpers, all off.
2. On a native dashboard, add a grid with five columns and ten built-in Button cards, one per helper. In Dashy, select the X2 preset, enable only the Scenes section and select those same ten helpers in the same order.
3. Open each dashboard directly in a fresh browser context with a 480 × 854 viewport. The test used Chromium 160.0.8195.19 with service workers blocked, a local Home Assistant server and no kiosk wrapper. Use the same user for both dashboards.
4. Wait 2.2 seconds after page load. Verify that ten controls are present and there are no card errors. Run Chrome DevTools Protocol commands `HeapProfiler.collectGarbage`, `Runtime.getHeapUsage` and `Memory.getDOMCounters`. Divide `usedSize` by 1,024 to get KiB.
5. Close each context before opening the next one. Use the order native, Dashy, Dashy, native, native, Dashy. Take the median of each metric for each dashboard.

## Testing on a wall display

Compare the URLs you actually use on the same display. Match the entities, visible features, browser version and brightness. Alternate the order and record free device memory, CPU use where available, reloads and touch response after 5, 30 and 120 minutes. Check both idle and active periods. Device-wide memory includes other processes, so record browser memory separately if the device exposes it.
