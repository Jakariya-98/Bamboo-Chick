import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLoginLimit} from '../server/src/middleware/loginLimit.js';
function call(m,ip){const r={code:200,headers:{},next:false,set(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(x){this.body=x;return this}};m({ip},r,()=>r.next=true);return r;}
test('allows the configured attempts then blocks with Retry-After',()=>{const m=createLoginLimit({max:2,now:()=>0});assert(call(m,'a').next);assert(call(m,'a').next);const r=call(m,'a');assert.equal(r.code,429);assert.equal(r.headers['Retry-After'],'900');assert(!r.next);});
test('separate IPs have independent counters',()=>{const m=createLoginLimit({max:1});assert(call(m,'a').next);assert.equal(call(m,'a').code,429);assert(call(m,'b').next);});
test('expired windows reset',()=>{let time=0;const m=createLoginLimit({max:1,windowMs:1000,now:()=>time});assert(call(m,'a').next);time=999;assert.equal(call(m,'a').code,429);time=1000;assert(call(m,'a').next);});
test('map capacity fails closed and recovers after expiry',()=>{let time=0;const m=createLoginLimit({capacity:1,windowMs:1000,now:()=>time});assert(call(m,'a').next);assert.equal(call(m,'b').code,429);time=1000;assert(call(m,'b').next);});
test('independent registration and login instances do not share budgets',()=>{const a=createLoginLimit({max:1}),b=createLoginLimit({max:1});assert(call(a,'x').next);assert.equal(call(a,'x').code,429);assert(call(b,'x').next);});
