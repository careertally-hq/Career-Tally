/** Reads optional string search params (TanStack parses numeric values as numbers). */
export function pickStrings<K extends string>(
  search: Record<string, unknown>,
  keys: readonly K[],
): { [P in K]?: string } {
  const out: { [P in K]?: string } = {};
  for (const k of keys) {
    const v = search[k];
    if (typeof v === "string" && v !== "") out[k] = v;
    else if (typeof v === "number") out[k] = String(v);
  }
  return out;
}

/** Merges a patch into search params, dropping keys set to undefined or "". */
export function mergeSearch<T extends Record<string, string | undefined>>(
  prev: T,
  patch: { [P in keyof T]?: string | undefined },
): T {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...prev, ...patch })) {
    if (typeof v === "string" && v !== "") out[k] = v;
  }
  return out as T;
}
