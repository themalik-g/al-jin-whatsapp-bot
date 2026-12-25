// ─────────────────────────────────────────────
// Al-Jin · scripts/count-commands.js
// Prints the command count.   node scripts/count-commands.js [--list]
// The counting rules are in lib/command-count.js. Needs no installed packages.
// ─────────────────────────────────────────────
import { countCommands } from '../lib/command-count.js';

const { unique, all, names } = countCommands();
console.log(`Unique commands (no aliases):     ${unique}`);
console.log(`All command names (with aliases): ${all}`);
console.log(`Aliases and shortcuts:            ${all - unique}`);
if (process.argv.includes('--list')) {
  const groups = new Map();
  for (const [name, command] of names) groups.set(command, [...(groups.get(command) || []), name]);
  for (const group of groups.values()) console.log(group.map((x) => `.${x}`).join(' = '));
}
