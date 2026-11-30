import { callTool, getRest } from '../mcp-client.js';
import { emit, emitError, isJsonMode } from '../format.js';

// Register `<group> <spec>` as one call to one MCP tool, or with `path` one GET of that REST route
// (the parameters go as its query string). `args` names the tool parameters the positional
// arguments of `spec` fill, in order. Each flag is forwarded under its snake_case parameter name
// (--from-ms -> from_ms), or the name `names` gives it, and an unset flag is not sent: a view-based
// tool refuses a parameter its view does not take, and the server's defaults stay the defaults.
// Values go as typed; the server casts them and names the fix when one is wrong. `human` reshapes the
// answer for the table only; --json and a pipe get it as served. An option whose third element is true
// is required (commander refuses the call without it).
export function addTool(group, spec, { tool, path, desc, args = [], options = [], names = {}, human }) {
  const cmd = group.command(spec).description(desc);
  for (const [flags, text, required] of options) cmd[required ? 'requiredOption' : 'option'](flags, text);
  cmd.option('--json', 'Emit JSON');
  cmd.action(async (...received) => {
    received.pop(); // the Command
    const opts = received.pop();
    const payload = {};
    args.forEach((name, i) => { payload[name] = received[i]; });
    for (const [key, value] of Object.entries(opts)) {
      if (value === undefined || key === 'json') continue;
      payload[names[key] ?? key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = value;
    }
    try {
      const result = await (path ? getRest(path, payload) : callTool(tool, payload));
      emit(human && !isJsonMode(opts) ? human(result) : result, opts);
    } catch (err) { emitError(err, opts); }
  });
  return cmd;
}
