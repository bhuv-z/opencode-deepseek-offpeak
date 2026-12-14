export const DEFAULT_PEAK_HOURS = [[1, 4], [6, 10]];
export const DEFAULT_PEAK_DAYS = [1, 2, 3, 4, 5];

export const DEFAULT_COUNTERPARTS = {
  "deepseek-v4-pro": ["openai/gpt-6.2-sol", "claude-agent/sonnet"],
  "deepseek-flash": ["claude-agent/haiku", "openai/gpt-6-luna"],
};

export const DEFAULT_VARIANT_MAP = {
  none: "low",
  low: "low",
  medium: "medium",
  high: "medium",
  max: "medium",
  xhigh: "medium",
};

/** "provider/id#variant" -> { providerID, id, variant } (missing parts are ""). */
export function parseModel(str) {
  if (typeof str !== "string" || !str) return { providerID: "", id: "", variant: "" };
  let rest = str;
  let variant = "";
  const h = rest.indexOf("#");
  if (h >= 0) {
    variant = rest.slice(h + 1);
    rest = rest.slice(0, h);
  }
  let providerID = "";
  const s = rest.indexOf("/");
  if (s >= 0) {
    providerID = rest.slice(0, s);
    rest = rest.slice(s + 1);
  }
  return { providerID, id: rest, variant };
}

export function isDeepseek(model) {
  if (!model) return false;
  const provider = String(model.providerID ?? "").toLowerCase();
  const id = String(model.id ?? "").toLowerCase();
  return provider === "deepseek" || id.includes("deepseek");
}

export function isPeak(date, opts = {}) {
  const hours = opts.peakHoursUTC ?? DEFAULT_PEAK_HOURS;
  const days = opts.peakDaysUTC ?? DEFAULT_PEAK_DAYS;
  if (!days.includes(date.getUTCDay())) return false;
  const h = date.getUTCHours();
  return hours.some(([start, end]) => h >= start && h < end);
}

export function mapVariant(variant, opts = {}) {
  const map = { ...DEFAULT_VARIANT_MAP, ...(opts.variantMap ?? {}) };
  const key = String(variant ?? "").toLowerCase();
  return key && Object.hasOwn(map, key) ? map[key] : "";
}

/** model: { providerID, id, variant }. Returns "provider/model#variant" or null. */
export function pickCounterpart(model, opts = {}) {
  if (!model || !model.id) return null;
  const table = opts.counterparts ?? DEFAULT_COUNTERPARTS;
  const keys = [model.id, `deepseek/${model.id}`];
  if (model.providerID) keys.push(`${model.providerID}/${model.id}`);
  const key = keys.find((k) => Object.hasOwn(table, k));
  if (key === undefined) return null;
  const list = table[key];
  const first = Array.isArray(list) ? list[0] : list;
  if (typeof first !== "string" || !first) return null;
  if (first.includes("#")) return first;
  const v = mapVariant(model.variant, opts);
  return v ? `${first}#${v}` : first;
}
