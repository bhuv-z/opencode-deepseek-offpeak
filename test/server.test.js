import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createPlugin } from "../server.js";
import defaultPlugin from "../server.js";

const OFF = () => new Date("2026-12-13T02:00:00Z"); // Sunday
const FORCE = ".opencode/deepseek-offpeak.force";

async function setup({ options, now = OFF, agentModel, agentThrows = false, force = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dso-"));
  if (force) {
    fs.mkdirSync(path.join(dir, ".opencode"), { recursive: true });
    fs.writeFileSync(path.join(dir, FORCE), "");
  }
  let handler;
  const ctx = {
    options,
    location: { directory: dir },
    agent: {
      get: async () => {
        if (agentThrows) throw new Error("Agent not found");
        return { data: { model: agentModel ?? { id: "deepseek-flash", providerID: "deepseek", variant: "none" } } };
      },
    },
    tool: { hook: async (_n, fn) => { handler = fn; return { dispose() {} }; } },
  };
  await createPlugin({ now }).setup(ctx);
  const run = async (event) => { await handler?.(event); return event; };
  return { run, dir, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const sub = (extra = {}) => ({ tool: "subagent", input: { agent: "a", description: "d", prompt: "p", ...extra } });

test("default export shape", () => {
  assert.equal(defaultPlugin.id, "deepseek-offpeak");
  assert.equal(typeof defaultPlugin.setup, "function");
});

test("swap during forced peak", async () => {
  const s = await setup({ force: true });
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, "claude-agent/haiku#low");
  } finally { s.cleanup(); }
});

test("no swap off-peak without force file", async () => {
  const s = await setup();
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, undefined);
  } finally { s.cleanup(); }
});

test("swap during real peak by clock", async () => {
  const s = await setup({ now: () => new Date("2026-12-14T02:00:00Z") });
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, "claude-agent/haiku#low");
  } finally { s.cleanup(); }
});

test("explicit input.model deepseek swapped", async () => {
  const s = await setup({ force: true });
  try {
    const e = await s.run(sub({ model: "deepseek/deepseek-v4-pro#high" }));
    assert.equal(e.input.model, "openai/gpt-6.2-sol#medium");
  } finally { s.cleanup(); }
});

test("non-subagent tool ignored", async () => {
  const s = await setup({ force: true });
  try {
    const e = await s.run({ tool: "bash", input: { model: "deepseek/deepseek-flash" } });
    assert.equal(e.input.model, "deepseek/deepseek-flash");
  } finally { s.cleanup(); }
});

test("agent.get throws leaves input unchanged", async () => {
  const s = await setup({ force: true, agentThrows: true });
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, undefined);
  } finally { s.cleanup(); }
});

test("enabled:false leaves input unchanged", async () => {
  const s = await setup({ force: true, options: { enabled: false } });
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, undefined);
  } finally { s.cleanup(); }
});

test("non-deepseek agent model unchanged", async () => {
  const s = await setup({ force: true, agentModel: { id: "haiku", providerID: "claude-agent", variant: "low" } });
  try {
    const e = await s.run(sub());
    assert.equal(e.input.model, undefined);
  } finally { s.cleanup(); }
});
