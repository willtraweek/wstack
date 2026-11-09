import { expect, test } from 'bun:test';
import { YAML } from 'bun';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
// Single tokens must be distinctive names, never everyday verbs such as recall,
// reflect, correct or grilling. The branded names are intentional routing cues.
const distinctive = new Set(['wstack', 'ketchup', 'unslop', 'statechart', '3b1b', '3blue1brown']);
// Short glue-word phrases have no subject anchor. This is deliberately explicit,
// so the guard does not pretend to classify all English vocabulary semantically.
const common = new Set('automate a an the i we you he she it they this that these those is are was were be been being do does did how where why what who when which would could should can will have has had me my our your us to for on in of at with and or from by as not'.split(' '));
const unsafe = (text: string) => {
  const value = normalize(text);
  const words = value.split(' ');
  return !value || words.length === 1 && !distinctive.has(value) ||
    words.length <= 4 && words.every(word => common.has(word));
};

test('punctuation cannot turn pack triggers into unanchored everyday words or glue phrases', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'skills/manifest.json'), 'utf8'));
  const violations = [];
  for (const { name, path } of manifest.skills) {
    const frontmatter = YAML.parse(readFileSync(join(root, 'skills', path), 'utf8').split('---')[1]);
    for (const trigger of frontmatter.triggers ?? []) if (unsafe(trigger)) violations.push({ name, trigger });
  }
  expect(violations).toEqual([]);
});

test('the hygiene guard catches the reviewed hazards while preserving anchored cues', () => {
  for (const trigger of ['/interrogate', '/recall', '/reflect', '/correct', '/automate-me', '/grilling', 'how does', 'where is', 'where are', 'why do we', 'why did we']) {
    expect(unsafe(trigger), trigger).toBe(true);
  }
  for (const trigger of ['/wstack', '/ketchup', '/unslop', 'how does this code', 'why did we choose this code', 'refresh my working conventions']) {
    expect(unsafe(trigger), trigger).toBe(false);
  }
});
