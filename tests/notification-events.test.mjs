import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
let notices, blogWrites, store, settingsWrites;
const mock={
  notify:async n=>notices.push(n),
  Blog:{create:async fields=>{blogWrites.push(fields);return {_id:'b'.repeat(24),...fields}}},
  Setting:{getStore:async()=>store},
  mongoose:{isValidObjectId:x=>typeof x==='string'&&/^[a-f0-9]{24}$/.test(x)}
};
globalThis.__eventTest=mock;
const hook=registerHooks({resolve(spec,ctx,next){let name=spec==='mongoose'?'mongoose':spec.match(/^\.\.\/models\/(Blog|Setting)\.js$/)?.[1];if(name)return{url:'data:text/javascript,'+encodeURIComponent(`export default globalThis.__eventTest.${name}`),shortCircuit:true};if(spec==='../utils/notifications.js')return{url:'data:text/javascript,'+encodeURIComponent('export const notify=globalThis.__eventTest.notify'),shortCircuit:true};if(spec==='../middleware/upload.js')return{url:'data:text/javascript,'+encodeURIComponent('export const uploadDir="/tmp/bc-unused-test-upload"'),shortCircuit:true};return next(spec,ctx)}});
const blog=await import('../server/src/controllers/blogController.js');
const setting=await import('../server/src/controllers/settingController.js');
const call=async(fn,body,user={role:'admin',_id:'a'.repeat(24)})=>{let data,status=200;await fn({body,user},{status(n){status=n;return this},json(x){data=x}},e=>{throw e});return{data,status}};
beforeEach(()=>{notices=[];blogWrites=[];settingsWrites=0;store={discount:{active:false,pct:0,minQty:3},updatedAt:new Date('2026-12-04T01:00:00Z'),toObject(){return structuredClone({discount:this.discount,updatedAt:this.updatedAt,vatRate:this.vatRate,homeImage:this.homeImage})},set(k,v){if(typeof k==='object')Object.assign(this,k);else this[k]=v},async save(){settingsWrites++}}});
after(()=>{hook.deregister();delete globalThis.__eventTest});
test('admin publishes blog and notifies sellers with working link',async()=>{const {status,data}=await call(blog.createBlog,{title:'Care guide',body:'Demo article',tone:'natural',coverImage:''});assert.equal(status,201);assert.equal(blogWrites.length,1);assert.equal(notices.length,1);assert.equal(notices[0].role,'seller');assert.equal(notices[0].link,'/blog');assert.equal(notices[0].eventKey,`blog:${data._id}`)});
test('seller publishes blog without sending admin-to-seller notice',async()=>{await call(blog.createBlog,{title:'Care guide',body:'Demo article'},{role:'seller',_id:'a'.repeat(24)});assert.equal(notices.length,0)});
test('invalid blog content rejected without write or notification',async()=>{await assert.rejects(()=>call(blog.createBlog,{title:' ',body:'Demo'}),e=>e.status===400);assert.equal(blogWrites.length,0);assert.equal(notices.length,0)});
test('active store discount sends buyer offer and correct minimum quantity',async()=>{await call(setting.updateSettings,{discount:{active:true,pct:10,minQty:3}});assert.equal(settingsWrites,1);assert.equal(notices.length,1);assert.equal(notices[0].role,'buyer');assert.equal(notices[0].link,'/shop');assert.match(notices[0].message,/10% off.*3 or more/)});
test('unchanged discount and unrelated tax change do not emit duplicate offer',async()=>{await call(setting.updateSettings,{discount:{active:true,pct:10,minQty:3}});await call(setting.updateSettings,{vatRate:12});await call(setting.updateSettings,{discount:{active:true,pct:10,minQty:3}});assert.equal(notices.length,1)});
test('discount percentage and minimum quantity changes emit new offer',async()=>{await call(setting.updateSettings,{discount:{active:true,pct:10,minQty:3}});await call(setting.updateSettings,{discount:{pct:15}});await call(setting.updateSettings,{discount:{minQty:5}});assert.equal(notices.length,3);assert.match(notices[2].message,/15% off.*5 or more/)});
test('disabled and zero-percent offers emit nothing',async()=>{await call(setting.updateSettings,{discount:{active:false,pct:15}});await call(setting.updateSettings,{discount:{active:true,pct:0}});assert.equal(notices.length,0)});
test('admin routes include report and blogs, preserving About and images routes',()=>{const app=readFileSync(new URL('../client/src/App.jsx',import.meta.url),'utf8');const admin=app.slice(app.indexOf('{/* Admin */}'));for(const name of ['report','blogs','about','images','users'])assert(admin.includes(`path="${name}"`));});
