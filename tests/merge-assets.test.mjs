import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_IMAGES,siteImageValue,validSiteImageUrl} from '../shared/rules.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const field of ['homeImage','loginImage'])test(`${field}: bundled WebP, existing defaults and explicit removal`,()=>{const p=DEFAULT_IMAGES[field];const buf=readFileSync(new URL('../client/public'+p,import.meta.url));assert.equal(buf.subarray(0,4).toString(),'RIFF');assert.equal(buf.subarray(8,12).toString(),'WEBP');assert(buf.length>10000);assert.equal(siteImageValue(field,undefined),p);assert.equal(siteImageValue(field,''),'');assert.equal(siteImageValue(field,'/uploads/site-test.webp'),'/uploads/site-test.webp');assert(validSiteImageUrl(field,p));assert(!validSiteImageUrl(field,'/uploads/product-test.webp'));});
test('no new image migration overwrites saved admin images',()=>{const s=read('shared/rules.mjs');assert.match(s,/SITE_IMAGE_VERSION = 1/);});
test('both staff portal aliases select the matching role',()=>{const s=read('client/src/App.jsx');assert.match(s,/path="seller\/login"[^\n]*initialRole="seller"/);assert.match(s,/path="admin\/login"[^\n]*initialRole="admin"/);});
test('login and registration limiter wired ahead of controller',()=>{const s=read('server/src/routes/index.js');assert.match(s,/router\.post\('\/auth\/login', loginLimit, auth.login\)/);assert.match(s,/router\.post\('\/auth\/otp', registrationLimit, otp.start\)/);});
