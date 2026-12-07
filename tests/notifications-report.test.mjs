import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { currentMonth, previousMonth, reportMonthRange, isReportMonth, MONTH_NAMES, REPORT_YEARS } from '../shared/reportMonths.mjs';

const buyer = 'a'.repeat(24), seller='b'.repeat(24), admin='c'.repeat(24), pending='d'.repeat(24), legacy='e'.repeat(24);
let rows, users, queries, writes, aggregates, fail;
const matches=(row,filter)=>Object.entries(filter).every(([k,v])=>k==='$or'?v.some(f=>matches(row,f)):v===null?row[k]==null:row[k]===v);
const model={
  User:{find(filter){queries.push(filter);return {select(){return this},lean:async()=>users.filter(x=>matches(x,filter))}}},
  Notification:{
    async bulkWrite(ops,options){writes.push({ops,options});if(fail)throw Error('simulated write failure');for(const {updateOne:x} of ops){if(!rows.some(r=>matches(r,x.filter)))rows.push({_id:String(rows.length+1).padStart(24,'0'),...x.update.$setOnInsert});}},
    find(filter){return {sort(sort){assert.deepEqual(sort,{createdAt:-1,_id:-1});return this},limit(n){assert.equal(n,100);return this},lean:async()=>rows.filter(r=>matches(r,filter)).slice().sort((a,b)=>b.createdAt-a.createdAt||b._id.localeCompare(a._id)).slice(0,100)}},
    async countDocuments(filter){return rows.filter(r=>matches(r,filter)).length},
    async findOneAndUpdate(filter,update,opts){assert.equal(opts.returnDocument,'after');const row=rows.find(r=>matches(r,filter));if(row)Object.assign(row,update);return row||null},
    async updateMany(filter,update){for(const row of rows.filter(r=>matches(r,filter)))Object.assign(row,update)}
  },
  Order:{async aggregate(pipeline){aggregates.push(pipeline);return pipeline.some(p=>p.$unwind)?[{_id:'lamp',name:'Bamboo lamp',unitsSold:2,revenue:1000},{_id:'craft',name:'Craft',unitsSold:1,revenue:500}]:[{orders:2,grossTotal:1800,vat:150}]}},
  Product:{}, Review:{}, mongoose:{isValidObjectId:x=>typeof x==='string'&&/^[0-9a-f]{24}$/.test(x)}
};
globalThis.__notificationTest=model;
const hook=registerHooks({resolve(spec,ctx,next){const name=spec==='mongoose'?'mongoose':spec.match(/^\.\.\/models\/(User|Notification|Order|Product|Review)\.js$/)?.[1];return name?{url:'data:text/javascript,'+encodeURIComponent(`export default globalThis.__notificationTest.${name}`),shortCircuit:true}:next(spec,ctx)}});
const {notify,monthlyReportNotice}=await import('../server/src/utils/notifications.js');
const controller=await import('../server/src/controllers/notificationController.js');
const report=await import('../server/src/controllers/reportController.js');
const call=async(fn,{user={_id:buyer,role:'buyer'},params={},query={}}={})=>{let value;await fn({user,params,query},{json(x){value=x}},e=>{throw e});return value};
const notice=(extra={})=>({recipient:buyer,eventKey:'placed:1',title:'Order placed',message:'Test message',link:'/orders/1',...extra});
const create=extra=>notify(notice(extra));
beforeEach(()=>{rows=[];users=[{_id:buyer,role:'buyer'},{_id:seller,role:'seller',staffStatus:'approved'},{_id:admin,role:'admin',staffStatus:'approved'},{_id:pending,role:'seller',staffStatus:'pending'},{_id:legacy,role:'seller'}];queries=[];writes=[];aggregates=[];fail=false});
after(()=>{hook.deregister();delete globalThis.__notificationTest});

test('Dhaka current month crosses UTC boundary at 18:00Z',()=>{assert.equal(currentMonth(new Date('2026-11-30T17:59:59Z')),'2026-11');assert.equal(currentMonth(new Date('2026-11-30T18:00:00Z')),'2026-12')});
test('previous report month uses Dhaka boundary',()=>{assert.equal(previousMonth(new Date('2026-11-30T17:59:59Z')),'2026-10');assert.equal(previousMonth(new Date('2026-11-30T18:00:00Z')),'2026-11')});
test('January rolls back to previous December',()=>assert.equal(previousMonth(new Date('2026-12-31T18:00:00Z')),'2026-12'));
test('all 151 years and 12 months in picker supported by backend',()=>{assert.equal(REPORT_YEARS.length,151);assert.equal(MONTH_NAMES.length,12);assert.equal(REPORT_YEARS[0],2000);assert.equal(REPORT_YEARS.at(-1),2150);for(const y of REPORT_YEARS)for(let m=1;m<=12;m++)assert(isReportMonth(`${y}-${String(m).padStart(2,'0')}`))});
for(const value of ['2026-00','2026-13','2026-1','2026-12-extra','1999-12','2151-01','2026-12\n',null,{},['2026-12']])test(`reject malformed or out-of-range month ${JSON.stringify(value)}`,()=>{assert(!isReportMonth(value));assert.throws(()=>reportMonthRange(value),RangeError)});
test('monthly range is inclusive start, exclusive end in Dhaka',()=>{const r=reportMonthRange('2026-11');assert.equal(r.start.toISOString(),'2026-10-31T18:00:00.000Z');assert.equal(r.end.toISOString(),'2026-11-30T18:00:00.000Z');assert.equal(r.label,'2026-11')});
test('leap February and December rollover',()=>{let r=reportMonthRange('2024-02');assert.equal((r.end-r.start)/86400000,29);r=reportMonthRange('2026-12');assert.equal(r.end.toISOString(),'2026-12-31T18:00:00.000Z')});
test('historical daylight saving uses IANA Dhaka offset',()=>{const r=reportMonthRange('2009-07');assert.equal(r.start.toISOString(),'2009-06-30T17:00:00.000Z')});
test('single recipient does not query or broadcast to other users',async()=>{await create();assert.equal(queries.length,0);assert.equal(rows.length,1);assert.equal(rows[0].recipient,buyer);assert(rows[0].createdAt instanceof Date);assert(rows[0].updatedAt instanceof Date);assert.equal(rows[0].readAt,null)});
test('role broadcast includes approved and legacy sellers, not pending',async()=>{await create({recipient:undefined,role:'seller'});assert.deepEqual(rows.map(x=>x.recipient),[seller,legacy]);assert.equal(writes[0].options.ordered,false)});
test('buyer broadcast only targets buyers',async()=>{await create({recipient:undefined,role:'buyer'});assert.deepEqual(rows.map(x=>x.recipient),[buyer])});
test('missing and invalid roles never trigger broad query',async()=>{await create({recipient:undefined});await create({recipient:undefined,role:'unknown'});assert.equal(queries.length,0);assert.equal(rows.length,0)});
test('repeat event preserves existing read state and original payload',async()=>{await create();rows[0].readAt=new Date('2026-12-01');await create({message:'different'});assert.equal(rows.length,1);assert.equal(rows[0].message,'Test message');assert.equal(rows[0].readAt.toISOString(),'2026-12-01T00:00:00.000Z');assert.deepEqual(writes[0].ops[0].updateOne.filter,{recipient:buyer,eventKey:'placed:1'})});
test('same event for different recipients remains separate',async()=>{await create();await create({recipient:seller});assert.equal(rows.length,2)});
test('notification failure does not propagate after primary write',async()=>{fail=true;const original=console.error;let logged=false;console.error=()=>{logged=true};try{await assert.doesNotReject(create());assert(logged)}finally{console.error=original}});
test('empty recipient group does not bulk write',async()=>{users=[];await create({recipient:undefined,role:'buyer'});assert.equal(writes.length,0)});
test('monthly admin notice dedupes and points at matching report',async()=>{let now=new Date('2026-12-01T00:00:00Z');await monthlyReportNotice(undefined,now);await monthlyReportNotice(admin,now);assert.equal(rows.length,1);assert.equal(rows[0].recipient,admin);assert.equal(rows[0].link,'/admin/report?month=2026-11');assert.equal(rows[0].eventKey,'monthly:2026-11')});
test('list is scoped to logged-in recipient, sorts and counts unread',async()=>{await create();await create({recipient:seller});await create({eventKey:'second'});rows[0].readAt=new Date();const data=await call(controller.list);assert.equal(data.items.length,2);assert.equal(data.unread,1);assert(data.items.every(x=>x.recipient===buyer))});
test('list displays maximum 100 but unread count includes older records',async()=>{for(let i=0;i<105;i++)await create({eventKey:'event:'+i});const data=await call(controller.list);assert.equal(data.items.length,100);assert.equal(data.unread,105)});
test('admin listing generates monthly notice, seller listing does not',async()=>{await call(controller.list,{user:{_id:seller,role:'seller'}});assert.equal(rows.length,0);const result=await call(controller.list,{user:{_id:admin,role:'admin'}});assert.equal(result.items.length,1);assert.equal(result.items[0].recipient,admin)});
test('read only changes own notification',async()=>{await create();const result=await call(controller.read,{params:{id:rows[0]._id}});assert(result.readAt instanceof Date)});
test('read rejects invalid, missing and other-user IDs',async()=>{await create({recipient:seller});for(const id of ['bad','f'.repeat(24),rows[0]._id])await assert.rejects(()=>call(controller.read,{params:{id}}),e=>e.status===404);assert.equal(rows[0].readAt,null)});
test('mark all read cannot touch another user or overwrite old read timestamp',async()=>{await create();await create({recipient:seller});await create({eventKey:'old'});rows[2].readAt=new Date('2026-11-01');assert.deepEqual(await call(controller.readAll),{ok:true});assert(rows[0].readAt instanceof Date);assert.equal(rows[1].readAt,null);assert.equal(rows[2].readAt.toISOString(),'2026-11-01T00:00:00.000Z')});
test('monthly report shares boundary and excludes cancelled orders in both queries',async()=>{const data=await call(report.monthlySales,{query:{month:'2026-11'}});assert.equal(data.month,'2026-11');assert.equal(data.orders,2);assert.equal(data.productRevenue,1500);assert.equal(data.grossTotal,1800);assert.deepEqual(data.products.map(p=>p.share),[66.7,33.3]);for(const p of aggregates){assert.equal(p[0].$match.status.$ne,'Cancelled');assert.equal(p[0].$match.createdAt.$gte.toISOString(),'2026-10-31T18:00:00.000Z');assert.equal(p[0].$match.createdAt.$lt.toISOString(),'2026-11-30T18:00:00.000Z')}});
test('invalid report request rejected before DB aggregation',async()=>{await assert.rejects(()=>call(report.monthlySales,{query:{month:'2026-13'}}),e=>e.status===400);assert.equal(aggregates.length,0)});
test('all notification routes require protect middleware',()=>{const src=readFileSync(new URL('../server/src/routes/index.js',import.meta.url),'utf8');for(const path of ['/notifications','/notifications/read-all','/notifications/:id/read'])assert(src.includes(`'${path}', protect, notifications.`))});
test('notification model unique per recipient event and startup initializes index',()=>{const schema=readFileSync(new URL('../server/src/models/Notification.js',import.meta.url),'utf8');assert.match(schema,/recipient: 1, eventKey: 1.*unique: true/);const server=readFileSync(new URL('../server/src/server.js',import.meta.url),'utf8');assert.match(server,/Notification\.init\(\)/)});
