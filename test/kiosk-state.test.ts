import { it, expect } from "vitest";
import { entityIds, mergeStates } from "../src/kiosk-state";

it("subscribes only to selected and referenced entities and deduplicates them", () => {
  expect(
    entityIds({
      sceneTiles: [{ entity: "light.desk", label: "light.other" }],
      badges: [
        { entity: "light.desk", visibility: { entity: "binary_sensor.alert" } },
      ],
      media: { sonos: { favoritesSensorEntity: "sensor.library" } },
      climate: {
        actions: {
          cool: {
            stateEntity: "input_boolean.cool",
            data: { entity_id: "script.start" },
          },
        },
      },
      environment: { temperatureEntity: "sensor.temp", humidityEntity: "" },
    }),
  ).toEqual([
    "light.desk",
    "binary_sensor.alert",
    "sensor.library",
    "input_boolean.cool",
    "script.start",
    "sensor.temp",
  ]);
  expect(entityIds({})).toEqual([]);
});

it("applies compact HA updates without mutating unrelated state or retaining removed attributes", () => {
  const keys = new Set(["light.desk", "light.lamp"]);
  const first = mergeStates(
    {},
    {
      a: {
        "light.desk": { s: "off", lc: 10, a: { mode: 1, brightness: 50 } },
        "light.lamp": { s: "off" },
        "sensor.other": { s: "unknown" },
      },
    },
    keys,
  );
  expect(first["sensor.other"]).toBeUndefined();
  const next = mergeStates(
    first,
    {
      c: {
        "light.desk": {
          "+": { s: "on", lc: 12, a: { brightness: 80 } },
          "-": { a: ["mode"] },
        },
      },
    },
    keys,
  );
  expect(next["light.desk"]).toMatchObject({
    state: "on",
    last_updated: new Date(12000).toISOString(),
  });
  expect(next["light.desk"].attributes).toEqual({ brightness: 80 });
  expect(first["light.desk"].attributes).toEqual({ mode: 1, brightness: 50 });
  expect(next["light.lamp"]).toBe(first["light.lamp"]);
  expect(
    mergeStates(next, { r: ["light.desk"] }, keys)["light.desk"],
  ).toBeUndefined();
});
