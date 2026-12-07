import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
let writes=[];
globalThis.__reviewAudit={Review:{async findByIdAndUpdate(id,fields,opts){writes.push([id,fields,opts]);return id==='missing'?null:{_id:id,...fields}}},Product:{}};
const hook=registerHooks({resolve(spec,ctx,next){const key=spec==='../models/Review.js'?'Review':spec==='../models/Product.js'?'Product':null;if(key)return{url:'data:text/javascript,'+encodeURIComponent(`export default globalThis.__reviewAudit.${key}`),shortCircuit:true};return next(spec,ctx)}});
const {setVisibility}=await import('../server/src/controllers/reviewController.js');
after(()=>{hook.deregister();delete globalThis.__reviewAudit});
async function call(hidden,id='r1'){let data;await setVisibility({params:{id},body:{hidden}},{json:v=>data=v},e=>{throw e});return data}
for(const value of [true,false])test(`Review moderation exact boolean ${value}: expected persisted ${value}`,async()=>{writes=[];assert.equal((await call(value)).hidden,value);assert.deepEqual(writes,[['r1',{hidden:value},{returnDocument:'after'}]])});
for(const value of ['false','true',null,0,1,undefined])test(`Review moderation ${String(value)}: expected HTTP 400, no write`,async()=>{writes=[];await assert.rejects(call(value),e=>e.status===400);assert.equal(writes.length,0)});
test('Review missing ID: expected HTTP 404',async()=>assert.rejects(call(true,'missing'),e=>e.status===404));
