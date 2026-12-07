import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const key = '__bambooControllerMocks';
let records, notices, failOrder, lastOrder;
const doc = p => ({...p, toObject(){const {toObject,...rest}=this;return rest;}});
const match=(p,q)=>Object.entries(q).every(([k,v])=>typeof v==='object'&&v!==null ? '$in' in v?v.$in.includes(p[k]):'$gt' in v?p[k]>v.$gt:'$gte' in v?p[k]>=v.$gte:false:p[k]===v);
const lookup=(id)=>records.find(p=>p._id===id);
const mock={
 mongoose:{connection:{transaction:async fn=>{const stocks=records.map(p=>p.stock);try{return await fn();}catch(e){records.forEach((p,i)=>p.stock=stocks[i]);throw e;}}},isValidObjectId: id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)},
 Product:{find:q=>{const items=records.filter(p=>match(p,q));items.sort=()=>Promise.resolve([...items]);return items;},findById:async id=>lookup(id)&&doc(lookup(id)),create:async p=>{const r=doc({_id:'f'.repeat(24),isActive:true,updatedAt:new Date(),...p});records.push(r);return r;},findByIdAndUpdate:async(id,u)=>{const p=lookup(id);if(!p)return null;Object.assign(p,u,{updatedAt:new Date()});return doc(p);},findOneAndUpdate:async(q,u)=>{const p=records.find(p=>match(p,q));if(!p)return null;p.stock+=u.$inc.stock;return doc(p);},updateOne:async(q,u)=>{const p=records.find(p=>match(p,q));if(p)p.stock+=u.$inc.stock;}},
 Review:{aggregate:async()=>[]}, Setting:{getStore:async()=>({vatRate:10,installRate:100,installVatRate:5,delivery:{dhaka:50},deliveryDays:{dhaka:5},discount:{active:false}})}, Counter:{next:async()=>123},
 Order:{find(){throw Error('Unexpected order lookup');},create:async p=>{if(failOrder)throw Error('order write failed');lastOrder={_id:'e'.repeat(24),status:'Pending',save:async function(){return this},...p};return lastOrder;},findOne:async q=>lastOrder&&match(lastOrder,q)?lastOrder:null},notify:async n=>{notices.push(n)}
};
globalThis[key]=mock;
const hooks=registerHooks({resolve(spec,ctx,next){const name=spec==='mongoose'?'mongoose':spec.match(/^\.\.\/models\/(Product|Review|Setting|Counter|Order)\.js$/)?.[1]||(spec==='../utils/notifications.js'?'notify':null);if(name){const src=name==='notify'?`export const notify=globalThis.${key}.notify;`:`export default globalThis.${key}.${name};`;return {url:'data:text/javascript,'+encodeURIComponent(src),shortCircuit:true};}return next(spec,ctx);}});
const products=await import('../server/src/controllers/productController.js');
const orders=await import('../server/src/controllers/orderController.js');
const a='a'.repeat(24),b='b'.repeat(24),c='c'.repeat(24),d='d'.repeat(24);
const sample=(id,category,sizeKey,price,stock)=>doc({_id:id,name:category,category,sizeKey,basePrice:price,stock,tone:'natural',images:['old.jpg'],tags:['living','privacy','mid'],isActive:true});
beforeEach(()=>{records=[sample(a,'Roman',null,1000,3),sample(b,'Bamboo Lamps','small',500,4),sample(c,'Bamboo Crafts','medium',400,1),sample(d,'Bamboo Decorations','large',600,2)];notices=[];failOrder=false;lastOrder=null;});
after(()=>{hooks.deregister();delete globalThis[key];});
const call=async(handler,{body={},query={},params={},user={role:'seller',name:'Test seller'}}={})=>{let status=200,data;
if(handler===orders.createOrder&&body.items){body={...body,attempt:crypto.randomUUID()};try{body.version=(await call(orders.quote,{body:{items:body.items,area:body.customer?.area,installation:body.installation}})).data.version;}catch{}}
await handler({get:()=> 'a'.repeat(64),body,query,params,user},{status(n){status=n;return this;},json(v){data=v;}},e=>{throw e});return {status,data};};
const bad=(handler,req,status=400)=>assert.rejects(()=>call(handler,req),e=>e.status===status);
const line=(productId,sizeKey,qty=1)=>({productId,sizeKey,qty});
const customer={name:'Test',phone:'000',address:'Test address',area:'dhaka'};
test('API returns all four groups',async()=>assert.equal((await call(products.listProducts)).data.length,4));
for(const [category,id] of [['Bamboo Curtains',a],['Bamboo Lamps',b],['Bamboo Crafts',c],['Bamboo Decorations',d]])test(`API category query: ${category}`,async()=>assert.deepEqual((await call(products.listProducts,{query:{category}})).data.map(x=>x._id),[id]));
test('API combined budget, color, and size',async()=>assert.deepEqual((await call(products.listProducts,{query:{category:'Bamboo Lamps',size:'small',tone:'natural',max:'500'}})).data.map(x=>x._id),[b]));
test('API product detail retains photo and size',async()=>{const {data}=await call(products.getProduct,{params:{id:b}});assert.equal(data.sizeKey,'small');assert.deepEqual(data.images,['old.jpg']);});
for(const category of ['Bamboo Lamps','Bamboo Crafts','Bamboo Decorations'])test(`seller creates ${category} with images`,async()=>{const {status,data}=await call(products.createProduct,{body:{name:'New',category,sizeKey:'medium',basePrice:450,stock:8,images:['/uploads/photo.jpg','old.jpg']}});assert.equal(status,201);assert.equal(data.sizeKey,'medium');assert.equal(data.images.length,2);assert.equal(notices.length,2);});
test('legacy seller curtain creation does not need size field',async()=>{const {data}=await call(products.createProduct,{body:{name:'Curtain',category:'Roman',basePrice:500,stock:1}});assert.equal(data.sizeKey,null);});
test('seller create rejects missing item size',()=>bad(products.createProduct,{body:{category:'Bamboo Lamps'}}));
test('seller create rejects curtain dimension on lamp',()=>bad(products.createProduct,{body:{category:'Bamboo Lamps',sizeKey:'3x5'}}));
test('seller create rejects invalid category',()=>bad(products.createProduct,{body:{category:'Other',sizeKey:'small'}}));
for(const id of [a,b,c,d])test(`seller updates existing product photo, price and stock: ${id[0]}`,async()=>{const {data}=await call(products.updateProduct,{params:{id},body:{images:['/uploads/new.jpg','old.jpg'],basePrice:777,stock:10}});assert.deepEqual(data.images,['/uploads/new.jpg','old.jpg']);assert.equal(data.stock,10);assert.equal(data.basePrice,777);});
test('seller corrects fixed size',async()=>assert.equal((await call(products.updateProduct,{params:{id:b},body:{sizeKey:'large'}})).data.sizeKey,'large'));
test('seller cannot change to invalid fixed size',()=>bad(products.updateProduct,{params:{id:b},body:{sizeKey:'5x7'}}));
test('category conversion clears curtain-incompatible fixed size',async()=>assert.equal((await call(products.updateProduct,{params:{id:b},body:{category:'Roman'}})).data.sizeKey,null));
test('deleted item disappears from public catalogue',async()=>{await call(products.deleteProduct,{params:{id:b}});assert.equal((await call(products.listProducts)).data.length,3);await bad(products.getProduct,{params:{id:b}},404);});
test('recommendation still uses eligible tags',async()=>assert.equal((await call(products.recommend,{body:{room:'living',need:'privacy',budget:'mid'}})).data.length,4));
test('quote uses database prices for mixed cart, ignores client prices',async()=>{const {data}=await call(orders.quote,{body:{items:[{...line(a,'4x6'),unitPrice:1},line(b,'small',2),line(c,'medium'),line(d,'large')]}});assert.deepEqual(data.lines.map(l=>l.unitPrice),[1550,500,400,600]);assert.equal(data.totals.subtotal,3550);});
for(const [id,size] of [[a,'small'],[b,'3x5'],[c,'large'],[d,'small']])test(`quote rejects incompatible selected size: ${id[0]}`,()=>bad(orders.quote,{body:{items:[line(id,size)]}}));
test('quote rejects unknown product',()=>bad(orders.quote,{body:{items:[line('0'.repeat(24),'small')]}}));
test('quote rejects fractional quantity',()=>bad(orders.quote,{body:{items:[line(b,'small',1.5)]}}));
test('quote rejects duplicate lines over quantity limit',()=>bad(orders.quote,{body:{items:[line(b,'small',6),line(b,'small',5)]}}));
test('order requires customer fields',()=>bad(orders.createOrder,{body:{items:[line(b,'small')]}}));
test('mixed order reduces each product stock and preserves order slip labels',async()=>{const {status,data}=await call(orders.createOrder,{body:{customer,items:[line(a,'4x6'),line(b,'small'),line(c,'medium'),line(d,'large')]},user:{role:'buyer',_id:'buyer'}});assert.equal(status,200);assert.deepEqual(data.items.map(l=>l.sizeLabel),['4×6 ft','Small','Medium','Large']);assert.deepEqual(records.map(p=>p.stock),[2,3,0,1]);assert.equal(notices.length,3);});
test('insufficient stock rolls back earlier product reservation',async()=>{await bad(orders.createOrder,{body:{customer,items:[line(b,'small'),line(c,'medium',2)]}},409);assert.equal(lookup(b).stock,4);assert.equal(lastOrder,null);});
test('failed order creation rolls back every stock reservation',async()=>{failOrder=true;await assert.rejects(()=>call(orders.createOrder,{body:{customer,items:[line(b,'small'),line(d,'large')]}}),/order write failed/);assert.equal(lookup(b).stock,4);assert.equal(lookup(d).stock,2);});

// Integration of the notification events in PR #13 with the existing product/order logic.
test('guest checkout sends seller and admin events only, no recipient-less buyer event',async()=>{const {status}=await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:null});assert.equal(status,200);assert.deepEqual(notices.map(n=>n.role),['seller','admin']);assert(notices.every(n=>n.link.startsWith('/orders/')))});
test('seller creates discounted craft: arrival, admin listing and offer events',async()=>{await call(products.createProduct,{body:{name:'Craft',category:'Bamboo Crafts',sizeKey:'small',basePrice:600,discountPrice:500,stock:2}});assert.deepEqual(notices.map(n=>n.title),['New Arrival','New product added','New offer'])});
test('changing discount sends offer once, stock-only change does not',async()=>{await call(products.updateProduct,{params:{id:b},body:{discountPrice:450}});assert.equal(notices.length,1);assert.equal(notices[0].role,'buyer');await call(products.updateProduct,{params:{id:b},body:{stock:6}});assert.equal(notices.length,1)});
test('soft delete notifies admin once, repeated delete emits nothing',async()=>{await call(products.deleteProduct,{params:{id:b}});await call(products.deleteProduct,{params:{id:b}});assert.equal(notices.length,1);assert.equal(notices[0].title,'Product deleted')});
test('inactive product reactivation with discount emits offer',async()=>{await call(products.updateProduct,{params:{id:b},body:{discountPrice:450,isActive:false}});notices=[];await call(products.updateProduct,{params:{id:b},body:{isActive:true}});assert.equal(notices.length,1);assert.equal(notices[0].title,'New offer')});
test('signed-in legacy buyer cancellation automatically restores stock once',async()=>{await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'buyer'}});for(let i=0;i<2;i++)await call(orders.requestCancel,{params:{id:lastOrder._id},body:{reason:'test'},user:{role:'buyer',_id:'buyer'}});assert.equal(lastOrder.status,'Cancelled');assert.equal(lookup(b).stock,4);});
test('unrelated buyer cannot cancel order or receive cancellation notice',async()=>{await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'buyer'}});notices=[];await bad(orders.requestCancel,{params:{id:lastOrder._id},user:{role:'buyer',_id:'other'}},403);assert.equal(notices.length,0)});
test('seller can pack but cannot deliver before confirmed pickup',async()=>{await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'buyer'}});await bad(orders.updateStatus,{params:{id:lastOrder._id},body:{status:'Delivered'}});await call(orders.updateStatus,{params:{id:lastOrder._id},body:{status:'Packed'}});assert.equal(lastOrder.status,'Packed');await bad(orders.updateStatus,{params:{id:lastOrder._id},body:{status:'Delivered'}});});

test('cancellation decision string false is rejected before stock restoration',async()=>{await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'buyer'}});lastOrder.status='Cancellation requested';const stock=lookup(b).stock;await bad(orders.decideCancel,{params:{id:lastOrder._id},body:{approve:'false'}});assert.equal(lookup(b).stock,stock);assert.equal(lastOrder.status,'Cancellation requested')});
test('cancellation rejection does not restore stock and returns to Pending',async()=>{await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'buyer'}});lastOrder.status='Cancellation requested';const stock=lookup(b).stock;await call(orders.decideCancel,{params:{id:lastOrder._id},body:{approve:false}});assert.equal(lastOrder.status,'Pending');assert.equal(lookup(b).stock,stock)});
test('quote rejects string false installation option instead of charging service',async()=>bad(orders.quote,{body:{items:[line(b,'small')],installation:'false'}}));
test('place order rejects string installation before reserving stock',async()=>{const stock=lookup(b).stock;await bad(orders.createOrder,{body:{customer,items:[line(b,'small')],installation:'false'}});assert.equal(lookup(b).stock,stock)});

test('unavailable order, unknown status, absent guest token, and non-owner read are rejected',async()=>{
  await bad(orders.getOrder,{params:{id:'absent'}},404);
  await bad(orders.listOrders,{query:{status:'missing'}});
  await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:{role:'buyer',_id:'owner'}});
  await bad(orders.getOrder,{params:{id:lastOrder._id},user:{_id:'other',role:'buyer'}},403);
  for (const user of [{role:'buyer',_id:'owner'},{role:'seller',_id:'seller'}]) {
    assert.equal((await call(orders.getOrder,{params:{id:lastOrder.orderNo},user})).data._id,lastOrder._id);
  }
});
test('invalid cart shapes, maximum total and unavailable product all reject before changing stock',async()=>{
 for(const items of [null,[],[null],[{productId:1}],[line(b,'small',11)],[line(a,'3x5',10),line(b,'small',10),line(c,'medium',1)]]){
   await bad(orders.quote,{body:{items}});assert.equal(lookup(b).stock,4);
 }
});
test('support actions reject incorrect identifying details and blank courier proof',async()=>{
 await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:null});
 const details={...customer,orderNo:lastOrder.orderNo};
 assert.equal((await call(orders.verifyReceipt,{body:details})).data.orderNo,lastOrder.orderNo);
 await bad(orders.verifiedCancel,{body:{...details,phone:'wrong'}},404);
 await bad(orders.courierOutcome,{params:{id:lastOrder._id},body:{reference:'',pickedUp:true}});
 await call(orders.updateStatus,{params:{id:lastOrder._id},body:{status:'Packed'}});
 assert.equal((await call(orders.verifiedCancel,{body:details})).data.status,'Awaiting courier confirmation');
 assert.equal(lookup(b).stock,3);
 for(let i=0;i<2;i++)await call(orders.courierOutcome,{params:{id:lastOrder._id},body:{reference:'courier-reference',pickedUp:false}});
 assert.equal(lastOrder.status,'Cancelled');assert.equal(lookup(b).stock,4);
});
test('retry of the same scoped attempt returns the first receipt without reducing stock; edited attempt fails',async()=>{
 const user={_id:'owner',role:'buyer'},items=[line(b,'small')];
 const version=(await call(orders.quote,{body:{items}})).data.version;
 const req={body:{customer,items,version,attempt:crypto.randomUUID()},user};
 let receipt;const res={status(){return this;},json(v){receipt=v;}},next=e=>{throw e;};
 await orders.createOrder(req,res,next);const id=receipt._id;
 await orders.createOrder(req,res,next);assert.equal(receipt._id,id);assert.equal(lookup(b).stock,3);assert.equal(notices.length,3);
 await assert.rejects(orders.createOrder({...req,body:{...req.body,customer:{...customer,phone:'different'}}},res,next),e=>e.status===409);
 await assert.rejects(orders.createOrder({...req,body:{...req.body,attempt:crypto.randomUUID(),version:'obsolete'}},res,next),/Prices changed/);
 assert.equal(lookup(b).stock,3);
});
test('unknown receipt in another browser, invalid customer data, invalid carts and missing token fail closed',async()=>{
 await bad(orders.getOrder,{params:{id:a},user:null},404);
 for(const invalid of [null,[],{},[null]])await bad(orders.createOrder,{body:{items:invalid,customer}});
 for(const field of ['name','phone','address'])await bad(orders.createOrder,{body:{items:[line(b,'small')],customer:{...customer,[field]:' '}}});
 await assert.rejects(orders.createOrder({user:null,body:{items:[line(b,'small')],customer},get:()=>null},{},e=>{throw e;}),e=>e.status===400);
});
test('confirmed pickup leaves inventory untouched; duplicate confirmation does not repeat history',async()=>{
 await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:null});
 const params={id:lastOrder._id};await call(orders.updateStatus,{params,body:{status:'Packed'}});
 for(let i=0;i<2;i++)await call(orders.courierOutcome,{params,body:{reference:'Carrier-2201',pickedUp:true}});
 assert.equal(lastOrder.statusHistory.filter(h=>h.status==='Picked up').length,1);
 await bad(orders.verifiedCancel,{body:{...customer,orderNo:lastOrder.orderNo}},409);
 await call(orders.updateStatus,{params,body:{status:'Delivered'}});assert.equal(lookup(b).stock,3);
});
test('guest can reopen the owned receipt and a different guest cannot',async()=>{
 await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:null});
 const params={id:lastOrder._id};
 assert.equal((await call(orders.getOrder,{user:null,params})).data.orderNo,lastOrder.orderNo);
 await assert.rejects(orders.getOrder({user:null,params,get:()=> 'b'.repeat(64)},{json(){}},e=>{throw e;}),e=>e.status===404);
});
test('inventory restoration refuses to cancel an order with a missing product record',async t=>{
 await call(orders.createOrder,{body:{customer,items:[line(b,'small')]},user:null});
 t.mock.method(mock.Product,'updateOne',async()=>({matchedCount:0}));
 await bad(orders.verifiedCancel,{body:{...customer,orderNo:lastOrder.orderNo}},409);
 assert.equal(lastOrder.status,'Pending');assert.equal(lookup(b).stock,3);
});
test('seller list applies status only when supplied; buyer history filters by owner',async t=>{
 const filters=[];
 t.mock.method(mock.Order,'find',q=>{filters.push(q);return {sort(){return {populate:async()=>[],then(resolve){resolve([]);}}}}});
 await call(orders.listOrders);await call(orders.listOrders,{query:{status:'Packed'}});
 await call(orders.myOrders,{user:{_id:'owner'}});
 assert.deepEqual(filters,[{},{status:'Packed'},{buyer:'owner'}]);
});
