import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createHash, timingSafeEqual } from 'node:crypto';
import { passwordValid } from '../shared/rules.mjs';
// Isolated login/controller tests: User persistence and JWT library are doubles.
// No production database, token or stored hash is accessed.
// Public fixture values only; no private .env required by any unit test.
const config = {SELLER_EMAIL:'seller@bamboochick.com', ADMIN_EMAIL:'admin@bamboochick.com', SELLER_PASSWORD:'Fixture-Only#Seller123', ADMIN_PASSWORD:'Fixture-Only#Admin123456'};
const hash = s => createHash('sha256').update(s).digest();
const accounts = ['seller','admin'].map(role=>{
  const email=config[role.toUpperCase()+'_EMAIL'], password=config[role.toUpperCase()+'_PASSWORD'];
  return {role,email,_id:role,staffStatus:'approved',matchPassword:async plain=>timingSafeEqual(hash(plain),hash(password))};
});
const tokens=new Map();
const User={updateOne:async()=>({matchedCount:1}),findOneAndUpdate:async()=>({lockedUntil:null}),findOne:({email})=>({select:async()=>accounts.find(u=>u.email===email)}),findById:async id=>accounts.find(u=>u._id===id)};
const jwt={sign(payload){const token=`test-token-${payload.id}`;tokens.set(token,payload);return token},verify(token){if(!tokens.has(token))throw Error('invalid token');return tokens.get(token)}};
globalThis.__staffTest={User,jwt};
const hooks=registerHooks({resolve(spec,ctx,next){const name=spec==='../models/User.js'?'User':spec==='jsonwebtoken'?'jwt':null;if(name)return{url:'data:text/javascript,'+encodeURIComponent(`export default globalThis.__staffTest.${name};`),shortCircuit:true};return next(spec,ctx)}});
const {login}=await import('../server/src/controllers/authController.js');
const {protect,authorize}=await import('../server/src/middleware/auth.js');
after(()=>{hooks.deregister();delete globalThis.__staffTest});
async function signIn(role,email,password){let data;await login({body:{role,email,password}},{json:x=>{data=x}},e=>{throw e});return data;}
async function openPanel(token,roles){const req={headers:{authorization:`Bearer ${token}`}};await protect(req,{},e=>{if(e)throw e});authorize(...roles)(req,{},e=>{if(e)throw e});return req.user.role;}
const pw=role=>config[role.toUpperCase()+'_PASSWORD'];
for(const {role,email} of accounts){
  test(`${role}: fixture email is correct and password satisfies actual shared policy`,()=>{assert.equal(email,`${role}@bamboochick.com`);assert.ok(passwordValid(role,pw(role)));});
  test(`${role}: login returns token and correct role`,async()=>{const r=await signIn(role,email,pw(role));assert.equal(r.user.role,role);assert.ok(r.token);});
  test(`${role}: authenticated panel guard allows correct account`,async()=>{const r=await signIn(role,email,pw(role));assert.equal(await openPanel(r.token,[role]),role);});
  test(`${role}: wrong password rejected`,async()=>{await assert.rejects(signIn(role,email,pw(role)+'X'),e=>e.status===401);});
  test(`${role}: wrong selected role rejected`,async()=>{await assert.rejects(signIn(role==='admin'?'seller':'admin',email,pw(role)),e=>e.status===401);});
  test(`${role}: weak password rejected`,async()=>{await assert.rejects(signIn(role,email,'weak'),e=>e.status===401);});
  test(`${role}: pending account denied`,async()=>{const u=accounts.find(x=>x.role===role);u.staffStatus='pending';try{await assert.rejects(signIn(role,email,pw(role)),e=>e.status===403);}finally{u.staffStatus='approved';}});
}
test('seller token cannot enter admin panel',async()=>{const r=await signIn('seller',accounts[0].email,pw('seller'));await assert.rejects(openPanel(r.token,['admin']),e=>e.status===403);});
test('admin token cannot enter seller panel',async()=>{const r=await signIn('admin',accounts[1].email,pw('admin'));await assert.rejects(openPanel(r.token,['seller']),e=>e.status===403);});
test('invalid token cannot enter staff panel',async()=>{await assert.rejects(openPanel('invalid',['seller','admin']),e=>e.status===401);});
test('passwords are distinct',()=>assert.ok(pw('seller')!==pw('admin')));
test('invalid roles, absent fields and unknown accounts cannot sign in',async()=>{
 for(const [role,email,password] of [['buyer','a','pw'],['seller',null,'pw'],['seller','a',null]])await assert.rejects(signIn(role,email,password),e=>e.status===400);
 await assert.rejects(signIn('seller','missing@example.test','pw'),e=>e.status===401);
});
test('active lock, fifth failure and simultaneous lock refuse sign-in',async()=>{
 const u=accounts[0],old=User.findOneAndUpdate,update=User.updateOne;
 try{
  u.lockedUntil=new Date(Date.now()+120000);await assert.rejects(signIn(u.role,u.email,pw(u.role)),e=>e.status===429);delete u.lockedUntil;
  for(const result of [null,{lockedUntil:new Date(Date.now()+120000)}]){
    User.findOneAndUpdate=async()=>result;await assert.rejects(signIn(u.role,u.email,'bad'),e=>e.status===429);
  }
  User.updateOne=async()=>({matchedCount:0});await assert.rejects(signIn(u.role,u.email,pw(u.role)),e=>e.status===429);
 }finally{delete u.lockedUntil;User.findOneAndUpdate=old;User.updateOne=update;}
});
