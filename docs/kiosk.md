# Lightweight kiosk preview

Use this page on a dedicated wall display when you want Dashy without the full Home Assistant frontend. It uses the same Home Assistant integration entries, X2, XL and tablet presets, entity permissions and panel renderer.

## Open a dashboard

1. Set up a dashboard with the [Dashy integration](../README.md#install-dashy). For example, give it the URL name `kitchen`.
2. Sign in to Home Assistant on the wall display using a dedicated account with the permissions it needs. Save the login only on a trusted device.
3. On the same Home Assistant origin, open `/dashy-kiosk/kitchen` with the preview integration build. This route is not included in the published 0.2.0 ZIP.
4. To change the dashboard, use **Settings → Devices & services → Dashy → Configure**, then reload the kiosk.

You can also try the client alongside an existing 0.2.0 installation. Build with `npm ci` and `npm run build:integration`. Copy only `dist/integration/kiosk.html` to an unused `/config/www/dashy-lite.html` and open `/local/dashy-lite.html#kitchen`. Keep the fragment in the browser bookmark. Return to `/dashy/kitchen` for the full integration.

## Limits and privacy

- The kiosk needs a saved browser login on the same origin. It uses the Home Assistant frontend’s storage format, which can change. Clearing the browser session requires signing in again.
- Use HTTPS. Plain HTTP leaves network traffic exposed. Never put credentials or dashboard configuration in the HTML, a URL or the public web directory. The generic HTML is publicly readable. Dashboard settings, states and service calls use the authenticated Home Assistant WebSocket connection.
- Use a dedicated account. Only the configured entities are requested, but the account's permissions determine what it can control. Hiding navigation is not access control.
- The display uses local state summaries in place of Home Assistant’s full entity dialogs. External artwork is blocked. Open the normal dashboard for the full controls and history.
- After a connection failure, the client reconnects with a delay, requests fresh settings and resubscribes. It does not replay control commands.

Run `npm run test:kiosk` after building and installing Playwright Chromium to exercise the client with simulated credentials and entities.

## Chrome memory comparison

In Chrome on macOS, the Dashy Lite preview used **71.8 MiB less renderer memory (33.3%)** than the native Home Assistant dashboard in kiosk mode.

| Metric across two runs per dashboard | Native Home Assistant kiosk | Dashy Lite |
| --- | ---: | ---: |
| Median resident memory | 215.7 MiB | 143.9 MiB |
| Median of the peak samples from each run | 235.2 MiB | 145.7 MiB |

Each run opened one live dashboard at 480 × 854 in a fresh renderer. We sampled macOS resident memory (RSS) about once per second and analyzed seconds 10–50 after the renderer began loading. Run medians were 215.9 and 215.5 MiB for native kiosk mode and 147.0 and 140.8 MiB for Lite. The dashboards both exposed ten light controls. The rest of the layouts differed.

The Lite trial ran the preview client against an installed Dashy renderer. RSS measures the Chrome renderer process. Android WebView memory on the Shelly X2 remains unmeasured.
