import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const manifest = JSON.parse(read('.principia/playground.json'));
let count = 0;

for (const plugin of manifest.plugins) {
  for (const example of plugin.examples) {
    const folder = `${plugin.examplesRoot}/${example.id}`;
    const html = read(`${folder}/index.html`);
    const runner = read(`${folder}/main.js`);
    read(`${folder}/style.css`);
    JSON.parse(read(`${folder}/example.json`));
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${folder}: duplicate IDs`);
    assert.ok(ids.every((id) => id.startsWith('kineox-')), folder);
    for (const match of runner.matchAll(/\belement\('([^']+)'/g)) {
      assert.ok(ids.includes(`kineox-${match[1]}`), `${folder}: missing ${match[1]}`);
    }
    execFileSync(process.execPath, ['--input-type=module', '--check'], { input: runner });
    count++;
    console.log(`PASS ${example.id}: files, IDs, syntax`);
  }
}
assert.equal(count, 4);

// Pass an npm installation's node_modules directory to check real entry files.
if (process.argv[2]) {
  const modules = resolve(process.argv[2]);
  const entries = [
  [
    "@blcklab/kineox",
    "0.1.0-rc.2",
    "dist/core/index.js",
    [
      "createKineox"
    ]
  ],
  [
    "@blcklab/kineox",
    "0.1.0-rc.2",
    "dist/player/index.js",
    [
      "mountPlayer"
    ]
  ],
  [
    "@blcklab/kineox",
    "0.1.0-rc.2",
    "dist/showcase/index.js",
    [
      "mountShowcase"
    ]
  ]
];
  for (const [name, version, path, exports] of entries) {
    const installed = resolve(modules, name);
    const pkg = JSON.parse(readFileSync(resolve(installed, 'package.json'), 'utf8'));
    assert.equal(pkg.version, version, name);
    assert.ok(existsSync(resolve(installed, path)), path);
    const api = exports.length ? await import(pathToFileURL(resolve(installed, path)).href) : {};
    for (const key of exports) assert.equal(typeof api[key], 'function', `${name}: ${key}`);
    console.log(`PASS ${name}@${version} ${path}`);
  }
} else {
  console.log('Published package execution was not checked.');
}
