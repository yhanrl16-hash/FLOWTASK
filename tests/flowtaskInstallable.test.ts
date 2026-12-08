import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');
for(const size of [192,512]){const icon=manifest.icons.find((i:{sizes:string})=>i.sizes===size+'x'+size);assert.ok(icon);assert.ok(readFileSync('public'+icon.src,'utf8').includes('width="'+size+'" height="'+size+'"'));}
assert.ok(readFileSync('index.html','utf8').includes('rel="manifest"'));
const component=readFileSync('src/components/InstallFlowtask.tsx','utf8');
assert.ok(component.includes('beforeinstallprompt')&&component.includes('await event.prompt()')&&component.includes('appinstalled'));
assert.ok(readFileSync('src/components/AboutAppView.tsx','utf8').includes('<InstallFlowtask/>'));
console.log('Installation manifest, branded icons, browser prompt and fallback instructions.');
