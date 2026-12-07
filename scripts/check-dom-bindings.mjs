// Regression check: JS element references must exist in each HTML version.
import fs from 'node:fs';
import assert from 'node:assert/strict';

for (const dir of ['web', 'android/app/src/main/assets']) {
  const html = fs.readFileSync(`${dir}/index.html`, 'utf8');
  const js = fs.readFileSync(`${dir}/app.js`, 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const referencedIds = new Set([...js.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]));
  const missing = [...referencedIds].filter(id => !ids.has(id));
  assert.deepEqual(missing, [], `${dir}: IDs referenced from app.js not found in index.html`);
  assert.ok(ids.has('workspace'), `${dir}: workspace must have an id for editor and Android back navigation`);
  console.log(`${dir}: ${referencedIds.size} IDs checked, all exist`);
}
