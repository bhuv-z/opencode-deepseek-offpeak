import test from "node:test";
import assert from "node:assert/strict";
import { parseModel, isDeepseek, isPeak, pickCounterpart, mapVariant } from "../src/core.js";

const at = (iso) => new Date(iso);
// 2026-12-14 is a Monday, 2026-12-12 Saturday, 2026-12-13 Sunday
test("peak boundaries on weekday", () => {
  const cases = [
    ["00:59", false], ["01:00", true], ["03:59", true], ["04:00", false],
    ["05:59", false], ["06:00", true], ["09:59", true], ["10:00", false],
  ];
  for (const [t, want] of cases) {
    assert.equal(isPeak(at(`2026-12-14T${t}:00Z`)), want, t);
  }
});

test("weekend off-peak", () => {
  assert.equal(isPeak(at("2026-12-12T02:00:00Z")), false);
  assert.equal(isPeak(at("2026-12-13T07:00:00Z")), false);
});

test("option overrides", () => {
  assert.equal(isPeak(at("2026-12-14T12:00:00Z"), { peakHoursUTC: [[12, 13]] }), true);
  assert.equal(isPeak(at("2026-12-14T02:00:00Z"), { peakHoursUTC: [[12, 13]] }), false);
  assert.equal(isPeak(at("2026-12-13T02:00:00Z"), { peakDaysUTC: [0] }), true);
  assert.equal(isPeak(at("2026-12-14T02:00:00Z"), { peakDaysUTC: [0] }), false);
});

test("parseModel", () => {
  assert.deepEqual(parseModel("deepseek/deepseek-flash#high"), { providerID: "deepseek", id: "deepseek-flash", variant: "high" });
  assert.deepEqual(parseModel("deepseek/deepseek-flash"), { providerID: "deepseek", id: "deepseek-flash", variant: "" });
});

test("isDeepseek", () => {
  assert.equal(isDeepseek({ providerID: "DeepSeek", id: "x" }), true);
  assert.equal(isDeepseek({ providerID: "other", id: "my-deepseek-r1" }), true);
  assert.equal(isDeepseek({ providerID: "claude-agent", id: "haiku" }), false);
});

test("variant mapping", () => {
  const m = (variant) => ({ providerID: "deepseek", id: "deepseek-flash", variant });
  assert.equal(pickCounterpart(m("none")), "claude-agent/haiku#low");
  assert.equal(pickCounterpart(m("high")), "claude-agent/haiku#medium");
  assert.equal(pickCounterpart(m("max")), "claude-agent/haiku#medium");
  assert.equal(pickCounterpart(m("")), "claude-agent/haiku");
  assert.equal(mapVariant("xhigh"), "medium");
  assert.equal(mapVariant("high", { variantMap: { high: "low" } }), "low");
});

test("counterpart own variant kept", () => {
  const opts = { counterparts: { "deepseek-flash": ["x/y#high"] } };
  assert.equal(pickCounterpart({ providerID: "deepseek", id: "deepseek-flash", variant: "none" }, opts), "x/y#high");
});

test("default pro counterpart", () => {
  assert.equal(pickCounterpart({ providerID: "deepseek", id: "deepseek-v4-pro", variant: "medium" }), "openai/gpt-6.2-sol#medium");
});

test("unknown deepseek id and non-deepseek give null", () => {
  assert.equal(pickCounterpart({ providerID: "deepseek", id: "deepseek-unknown", variant: "" }), null);
  assert.equal(pickCounterpart({ providerID: "claude-agent", id: "haiku", variant: "" }), null);
});

test("deepseek/<id> key form", () => {
  const opts = { counterparts: { "deepseek/foo": ["a/b"] } };
  assert.equal(pickCounterpart({ providerID: "deepseek", id: "foo", variant: "" }, opts), "a/b");
});
