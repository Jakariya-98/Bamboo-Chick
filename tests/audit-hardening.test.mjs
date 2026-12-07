import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corsPolicy,normalizeJsonBody,optionalBoolean} from '../server/src/utils/requestPolicy.js';
import {validatePriceSettings} from '../server/src/utils/settingsPolicy.js';
import {errorHandler} from '../server/src/middleware/error.js';
import {calculateTotals} from '../server/src/utils/pricing.js';
import {passwordValid} from '../shared/rules.mjs';
import {readFileSync,existsSync} from 'node:fs';
const allow=(env,origin)=>{let allowed;corsPolicy(env).origin(origin,(e,v)=>{assert.ifError(e);allowed=v});return allowed};
for(const [name,env,origin,expected] of [
 ['default loopback',{NODE_ENV:'development'},'http://localhost:5173',true],
 ['numeric loopback',{NODE_ENV:'development'},'http://127.0.0.1:5173',true],
 ['foreign origin',{NODE_ENV:'development'},'https://foreign.example',false],
 ['production exact',{NODE_ENV:'production',CLIENT_URL:'https://shop.example'},'https://shop.example',true],
 ['production lookalike',{NODE_ENV:'production',CLIENT_URL:'https://shop.example'},'https://shop.example.evil.test',false],
 ['no Origin server client',{NODE_ENV:'production',CLIENT_URL:'https://shop.example'},undefined,true],
 ['multiple explicit origins',{CLIENT_URL:'http://localhost:5173, https://shop.example'},'https://shop.example',true]
])test(`CORS ${name}: expected allow=${expected}`,()=>assert.equal(allow(env,origin),expected));
for(const [name,env] of [['missing production origin',{NODE_ENV:'production'}],['wildcard',{CLIENT_URL:'*'}],['origin contains path',{CLIENT_URL:'https://example.test/path'}],['insecure production origin',{NODE_ENV:'production',CLIENT_URL:'http://example.test'}],['null literal',{CLIENT_URL:'null'}]])test(`CORS ${name}: expected configuration rejection`,()=>assert.throws(()=>corsPolicy(env),/CLIENT_URL/));
function normalize(method,body,multipart=false){const req={method,body,is:()=>multipart};let error;normalizeJsonBody(req,{},e=>error=e);return{body:req.body,error}}
for(const [method,body,expected] of [['POST',undefined,{}],['PATCH',undefined,{}],['PUT',{x:1},{x:1}],['GET',undefined,undefined],['DELETE',undefined,{}]])test(`JSON body ${method} ${JSON.stringify(body)}: expected ${JSON.stringify(expected)}`,()=>{const r=normalize(method,body);assert.ifError(r.error);assert.deepEqual(r.body,expected)});
for(const value of [null,[],true,'text',42])test(`JSON body ${JSON.stringify(value)}: expected HTTP 400`,()=>assert.equal(normalize('POST',value).error.status,400));
test('multipart body remains untouched for upload parser',()=>assert.deepEqual(normalize('POST',undefined,true),{body:undefined,error:undefined}));
for(const [value,expected] of [[undefined,false],[false,false],[true,true]])test(`Boolean input ${value}: expected ${expected}`,()=>assert.equal(optionalBoolean(value,'Installation'),expected));
for(const value of ['false','true',0,1,null,{}])test(`Boolean input ${JSON.stringify(value)}: expected HTTP 400`,()=>assert.throws(()=>optionalBoolean(value,'Installation'),e=>e.status===400));
for(const [name,value] of [['negative VAT',{vatRate:-1}],['over 100 VAT',{vatRate:101}],['negative delivery',{delivery:{dhaka:-1}}],['invalid area',{delivery:{other:10}}],['fractional delivery days',{deliveryDays:{outside:2.5}}],['discount over 90',{discount:{pct:91}}],['fractional minimum',{discount:{minQty:1.5}}],['string active',{discount:{active:'false'}}],['null settings',{delivery:null}],['numeric string',{installRate:'500'}],['nonfinite',{vatRate:Infinity}]])test(`Price settings ${name}: expected HTTP 400`,()=>assert.throws(()=>validatePriceSettings(value),e=>e.status===400));
for(const [value,expected] of [[{vatRate:0},{vatRate:0}],[{vatRate:100,installVatRate:15.5},{vatRate:100,installVatRate:15.5}],[{delivery:{dhaka:0}},{delivery:{dhaka:0}}],[{discount:{active:false,pct:0,minQty:1}},{discount:{active:false,pct:0,minQty:1}}],[{homeImage:'untrusted',discount:{pct:25}},{discount:{pct:25}}]])test(`Price settings accepts only price fields: ${JSON.stringify(expected)}`,()=>assert.deepEqual(validatePriceSettings(value),expected));
const settings={vatRate:15,installRate:350,installVatRate:5,delivery:{dhaka:120,outside:250},discount:{active:true,minQty:3,pct:10}};
for(const [name,lines,opts,expected] of [
 ['empty',[],{},0],['one curtain',[{unitPrice:1000,qty:1}],{},1270],['discount threshold below',[{unitPrice:1000,qty:2}],{},2420],['discount threshold met',[{unitPrice:1000,qty:3}],{},3225],['outside delivery',[{unitPrice:1000,qty:1}],{area:'outside'},1400],['installation plus VAT',[{unitPrice:1000,qty:1}],{installation:true},1637.5],['mixed products',[{unitPrice:500,qty:2},{unitPrice:600,qty:1}],{area:'outside'},1906]
])test(`Pricing ${name}: expected BDT ${expected}`,()=>assert.equal(calculateTotals(lines,settings,opts).total,expected));
test('Pricing fractional cents: displayed components add to exact total',()=>{const v=calculateTotals([{unitPrice:101,qty:1}],{...settings,vatRate:7.125,installRate:0.015,installVatRate:15,discount:{active:true,minQty:1,pct:12.345},delivery:{dhaka:0.005}},{installation:true});assert.equal(Math.round(v.total*100),Math.round((v.subtotal-v.discount+v.vat+v.installation+v.installationVat+v.delivery)*100));assert.equal(v.total,94.87)});
for(const [role,pw,expected] of [['seller','Aa1!'+ 'x'.repeat(8),true],['seller','Aa1!'+ 'x'.repeat(7),false],['admin','Aa1!'+ 'x'.repeat(11),true],['admin','Aa1!'+ 'x'.repeat(10),false],['admin','Aa1!'+ 'é'.repeat(34),true],['admin','Aa1!'+ 'é'.repeat(35),false]])test(`Password ${role} UTF-8 bytes=${Buffer.byteLength(pw)}: expected valid=${expected}`,()=>assert.equal(passwordValid(role,pw),expected));
function errorResult(err,headersSent=false){let status,body,forwarded;const original=console.error;console.error=()=>{};try{errorHandler(err,{}, {headersSent,status(n){status=n;return this},json(v){body=v}},e=>forwarded=e)}finally{console.error=original}return{status,body,forwarded}}
for(const [name,err,status,message] of [['internal secret',new Error('private URI'),500,'Server error'],['validation',{name:'ValidationError',errors:{x:{message:'Bad input'}}},400,'Bad input'],['cast',{name:'CastError',path:'id'},400,'Invalid id'],['duplicate',{code:11000,keyValue:{email:'private@example.test'}},409,'email already exists'],['invalid status',{status:99,message:'private'},500,'Server error'],['client error',{status:400,message:'Bad input'},400,'Bad input']])test(`Error handling ${name}: expected HTTP ${status}, safe message`,()=>{const r=errorResult(err);assert.equal(r.status,status);assert.equal(r.body.message,message)});
test('Error handler forwards already-sent responses to Express',()=>{const e=new Error('already sent');assert.equal(errorResult(e,true).forwarded,e)});
test('Safe env template ships without private credentials and local env is ignored',()=>{const p=new URL('../.env.example',import.meta.url);assert(existsSync(p));const sample=readFileSync(p,'utf8');assert.doesNotMatch(sample,/^JWT_SECRET=.+/m);assert.doesNotMatch(sample,/^RESEND_API_KEY=.+/m);assert.match(sample,/MONGO_URI=mongodb:\/\/127\.0\.0\.1/);const ignore=readFileSync(new URL('../.gitignore',import.meta.url),'utf8');assert.match(ignore,/^\.env$/m);assert.match(ignore,/^\.env\.\*$/m);assert.match(ignore,/^!\.env\.example$/m)});
// Candidate lockfiles must be generated by npm, never synthesized. Missing active
// locks are explicitly skipped here; release:locks fails closed until they exist.
function assertLockMatch(scope, base='') {
 const m=JSON.parse(readFileSync(new URL('../'+base+scope+'package.json',import.meta.url)));
 const l=JSON.parse(readFileSync(new URL('../'+base+scope+'package-lock.json',import.meta.url))).packages[''];
 assert.deepEqual(m.dependencies||{},l.dependencies||{});assert.deepEqual(m.devDependencies||{},l.devDependencies||{});assert.deepEqual(m.engines,l.engines);
}
for(const scope of ['','client/','server/']) {
 const present=existsSync(new URL('../'+scope+'package-lock.json',import.meta.url));
 test(`Active manifest and lock dependency roots match: ${scope||'root'}`,{skip:present?false:'Registry-generated lockfile missing; release gate remains blocked'},()=>assertLockMatch(scope));
 const snapshot=scope||'root/';
 test(`Archived baseline manifest and lock roots match: ${scope||'root'}`,()=>assertLockMatch(snapshot,'rollback/'));
}
