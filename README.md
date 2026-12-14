# opencode-deepseek-offpeak

An OpenCode plugin for people who run DeepSeek models in subagents. During DeepSeek's peak-price hours it swaps those subagents to another provider; the rest of the time it changes nothing.

## How it works

Before each `subagent` tool call, the plugin checks the clock. If it is peak time and the subagent's model (or the call's explicit `model` argument) is a DeepSeek model, the call's model is replaced with the first counterpart from the table. The agent's prompt and permissions stay the same.

- **Peak (default):** Monday to Friday, 01:00–04:00 and 06:00–10:00 UTC. Weekends are treated as off-peak.
- **Variant:** if the counterpart has its own `#variant`, it is kept. Otherwise the original variant goes through `variantMap`. By default `none` and `low` map to `low`; `medium`, `high`, `max` and `xhigh` map to `medium`, so nothing goes above medium. Unmapped variants are dropped.
- **Off-peak:** nothing changes.
- **DeepSeek model with no table entry:** unchanged, with one warning in the log per model.

## Install

To install it for every project, let OpenCode add it to your global config:

```
opencode plugin add github:bhuv-z/opencode-deepseek-offpeak
```

`opencode plugin update` and `opencode plugin remove` manage it from then on.

To install it for one project only, add it to that project's `.opencode/opencode.jsonc` instead. OpenCode fetches it from GitHub itself:

```jsonc
{
  "plugins": ["github:bhuv-z/opencode-deepseek-offpeak"]
}
```

Then run `opencode reload`. To pass options, use the object form:

```jsonc
{
  "plugins": [
    { "package": "github:bhuv-z/opencode-deepseek-offpeak", "options": {} }
  ]
}
```

The plugin is plain ESM JavaScript with no dependencies and no build step. It is not published to npm. Installing it into your project with `npm i github:...` does not work: OpenCode does not load plugins from the project's `node_modules`. OpenCode may also keep using the copy it first fetched after new commits are pushed.

To run a local copy instead, clone the repo and give its absolute path as `package`:

```
git clone https://github.com/bhuv-z/opencode-deepseek-offpeak.git
```

## Configure

Set options in the `options` object. The values below are the defaults from the code.

| Option | Default | Meaning |
|---|---|---|
| `enabled` | `true` | `false` turns the plugin off. |
| `counterparts` | see below | Map from DeepSeek model ID to an ordered list of `provider/model[#variant]`. Replaces the defaults entirely. The first entry is used. Keys may be `<id>`, `deepseek/<id>` or `<provider>/<id>`. |
| `variantMap` | see How it works | Merged over the default variant map. |
| `peakHoursUTC` | `[[1,4],[6,10]]` | Array of `[start, end)` hour pairs. |
| `peakDaysUTC` | `[1,2,3,4,5]` | `getUTCDay()` numbers; 0 is Sunday. |
| `forceFile` | `.opencode/deepseek-offpeak.force` | Path relative to the project directory. |

The default counterparts are:

```
"deepseek-v4-pro": ["openai/gpt-6.2-sol", "claude-agent/sonnet"]
"deepseek-flash":  ["claude-agent/haiku", "openai/gpt-6-luna"]
```

These use provider IDs (`openai`, `claude-agent`) from the author's setup. Set `counterparts` to providers you actually have. Because it replaces the defaults, list every model you want swapped:

```jsonc
{
  "plugins": [
    {
      "package": "github:bhuv-z/opencode-deepseek-offpeak",
      "options": {
        "counterparts": {
          "deepseek-v4-pro": ["anthropic/<model>"],
          "deepseek-flash": ["anthropic/<model>#low"]
        }
      }
    }
  ]
}
```

## Testing it

Create the force file to make the plugin treat the current time as peak:

```
touch .opencode/deepseek-offpeak.force
```

Delete the file to go back to the clock.

Environment variables do not work for this. The plugin runs in OpenCode's background service, which does not read your shell's variables.

Each swap writes one log line:

```
[deepseek-offpeak] <provider>/<model> -> <target> (agent <name>)
```

To check which model a child session used, run `opencode session export <id>`.

## Limits

- The swap happens only when a subagent launches. A session started off-peak keeps its model when peak begins.
- Only subagent launches are affected. The primary agent is not swapped.
- The peak windows follow DeepSeek's published pricing at the time of writing: <https://api-docs.deepseek.com/quick_start/pricing/>. If DeepSeek changes its hours, override `peakHoursUTC` and `peakDaysUTC`.
- The weekend rule is an assumption, not a published DeepSeek rule.

## Development

```
npm test
```

This runs `node --test`. It needs Node 20 or later.
