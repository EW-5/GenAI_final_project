import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../dist/', import.meta.url);
if (dirname(resolve(fileURLToPath(output))) !== resolve(project)) {
  throw new Error('The build output must be inside the project.');
}
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const path of ['index.html', 'assets', 'games']) {
  await cp(new URL(`../${path}`, import.meta.url), new URL(path, output), { recursive: true });
}
console.log('Static site built in dist/');
