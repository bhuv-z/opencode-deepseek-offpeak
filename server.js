import fs from "node:fs";
import path from "node:path";
import { isDeepseek, isPeak, parseModel, pickCounterpart } from "./src/core.js";

const DEFAULT_FORCE_FILE = ".opencode/deepseek-offpeak.force";

export function createPlugin({ now = () => new Date() } = {}) {
  return {
    id: "deepseek-offpeak",
    async setup(ctx) {
      const opts = ctx?.options ?? {};
      if (opts.enabled === false) return () => {};
      const dir = ctx?.location?.directory ?? process.cwd();
      const forcePath = path.resolve(dir, opts.forceFile ?? DEFAULT_FORCE_FILE);
      const warned = new Set();

      const reg = await ctx.tool.hook("execute.before", async (event) => {
        try {
          if (event?.tool !== "subagent") return;
          const input = event.input;
          if (!input || typeof input !== "object") return;

          const peak = fs.existsSync(forcePath) || isPeak(now(), opts);
          if (!peak) return;

          let model;
          if (typeof input.model === "string" && input.model) {
            model = parseModel(input.model);
          } else {
            const res = await ctx.agent.get({ agentID: input.agent });
            model = res?.data?.model;
          }
          if (!isDeepseek(model)) return;

          const target = pickCounterpart(model, opts);
          if (!target) {
            if (!warned.has(model.id)) {
              warned.add(model.id);
              console.warn(`[deepseek-offpeak] no counterpart for ${model.id}; unchanged`);
            }
            return;
          }
          event.input = { ...input, model: target };
          console.log(`[deepseek-offpeak] ${model.providerID}/${model.id} -> ${target} (agent ${input.agent})`);
        } catch {
          // pass through
        }
      });
      return () => reg.dispose();
    },
  };
}

export default createPlugin();
