import type { HassLike } from "./types";

type States = HassLike["states"];
type Fields = {
  s?: string;
  a?: Record<string, unknown>;
  lc?: number;
  lu?: number;
};
export type Changes = {
  a?: Record<string, Fields>;
  c?: Record<string, { "+": Fields; "-"?: { a?: string[] } }>;
  r?: string[];
};

// Match the dashboard's state dependencies, including conditions and timed actions.
// Never subscribe with an empty list: Core treats that as "all entities".
export function entityIds(config: unknown): string[] {
  const ids = new Set<string>();
  function visit(value: unknown, key = "") {
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) visit(v, k);
    } else if (
      typeof value === "string" &&
      /^(entity|entity_id|\w+Entity)$/.test(key) &&
      /^[a-z_]+\.[a-z0-9_]+$/.test(value)
    )
      ids.add(value);
  }
  visit(config);
  return [...ids];
}

export function mergeStates(
  states: States,
  change: Changes,
  allowed: Set<string>,
): States {
  const next = { ...states };
  const date = (seconds?: number) =>
    seconds === undefined ? undefined : new Date(seconds * 1000).toISOString();
  for (const [id, fields] of Object.entries(change.a ?? {})) {
    if (!allowed.has(id)) continue;
    next[id] = {
      entity_id: id,
      state: fields.s ?? "unknown",
      attributes: fields.a ?? {},
      last_changed: date(fields.lc),
      last_updated: date(fields.lu ?? fields.lc),
    };
  }
  for (const [id, diff] of Object.entries(change.c ?? {})) {
    const old = next[id];
    if (!allowed.has(id) || !old) continue;
    const patch = diff["+"];
    const attributes = { ...old.attributes, ...patch.a };
    for (const key of diff["-"]?.a ?? []) delete attributes[key];
    next[id] = {
      ...old,
      attributes,
      state: patch.s ?? old.state,
      last_changed: date(patch.lc) ?? old.last_changed,
      last_updated: date(patch.lu ?? patch.lc) ?? old.last_updated,
    };
  }
  for (const id of change.r ?? []) delete next[id];
  return next;
}
