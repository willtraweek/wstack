import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// import.meta.url can name a provider registration symlink; resolve the script first.
const root = resolve(dirname(realpathSync(fileURLToPath(import.meta.url))), '../../..');
const declaration = JSON.parse(readFileSync(resolve(root, 'skills/wstack/references/gbrain-files.json'), 'utf8'));
const files = declaration.files.map(file => {
  if (!/^(skills\/wstack\/|skills\/conventions\/)/.test(file.path)) {
    throw new Error(`Not a wstack/conventions asset: ${file.path}`);
  }
  const path = realpathSync(resolve(root, file.path));
  if (!path.startsWith(root + sep)) throw new Error(`Asset leaves the checkout: ${file.path}`);
  return { ...file, encoding: 'base64', content: readFileSync(path).toString('base64') };
});
console.log(JSON.stringify({ name: declaration.name, files }, null, 2));
