import { readFileSync } from 'node:fs';

const { capabilities } = JSON.parse(readFileSync(new URL('../references/capabilities.json', import.meta.url), 'utf8'));
console.log('| Capability | Status | Purpose |');
console.log('| --- | --- | --- |');
for (const entry of capabilities) {
  console.log(`| ${entry.name} | ${entry.status} | ${entry.purpose.replaceAll('|', '\\|')} |`);
}
