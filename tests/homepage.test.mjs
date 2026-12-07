import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Readable } from 'node:stream';
import { readFile, unlink, mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { uploadAboutMedia, uploadDir } from '../server/src/middleware/upload.js';
import { uploadFile } from '../server/src/controllers/uploadController.js';
import { validateSlides, validateWhy } from '../server/src/utils/homepagePolicy.js';
import { DEFAULT_WHY, visibleSlides, slideIndex, moveSlide } from '../shared/homepage.mjs';
const id = i => (i+1).toString(16).padStart(24,'0');
const fixtures = Array.from({length:26}, (_,i)=>({_id:id(i),name:`Fixture product ${i+1}`,category:'Bamboo Lamps',isActive:true,images:[],basePrice:100+i}));
const writing = {eyebrow:'TEST ONLY - Our materials',title:'Test heading\nSecond line',description:'Test description with bamboo and care.',stats:[{value:'25',label:'Test products'},{value:'7 days',label:'Test delivery'},{value:'4.8/5',label:'Test rating, not a real claim'}]};
let products, store, writes, uploaded;
const db = { Product:{find(query){return {select(){return this},async lean(){return products.filter(p=>p.isActive && query._id.$in.includes(p._id));}}}}, Setting:{getStore:async()=>store} };
globalThis.__homeTestDb=db;
const hook = registerHooks({resolve(spec,ctx,next){const model=spec.match(/^\.\.\/models\/(Product|Setting)\.js$/)?.[1];if(model)return {url:'data:text/javascript,'+encodeURIComponent(`export default globalThis.__homeTestDb.${model}`),shortCircuit:true};return next(spec,ctx)}});
const {updateHomeSlides,updateWhyBamboo}=await import('../server/src/controllers/homepageController.js');
const run=async(fn,body)=>{let output;await fn({body},{json(v){output=v;return this}},e=>{throw e});return output};
beforeEach(()=>{products=structuredClone(fixtures);writes=0;uploaded=[];store={homeSlides:[],whyBamboo:structuredClone(DEFAULT_WHY),vatRate:15,homeImage:'/site-images/home.webp',set(k,v){this[k]=structuredClone(v)},async save(){writes++}}});
after(()=>{hook.deregister();delete globalThis.__homeTestDb});
// Generate fully decodable RGB PNG fixtures (no stock image or real product data).
function png(i){
 const crc=b=>{let n=0xffffffff;for(const v of b){n^=v;for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0)}return (n^0xffffffff)>>>0};
 const chunk=(name,data)=>{const t=Buffer.from(name), l=Buffer.alloc(4), c=Buffer.alloc(4);l.writeUInt32BE(data.length);c.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([l,t,data,c])};
 const w=160,h=100,head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;
 const pixels=Buffer.alloc(h*(1+3*w));for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*(1+3*w)+1+3*x;const stripe=(Math.floor(x/12)+Math.floor(y/15)+i)%2;pixels[k]=60+i*5+stripe*35;pixels[k+1]=110+stripe*50;pixels[k+2]=85+stripe*30;}
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}
async function upload(bytes,type='image/png'){
 const boundary='BambooHomepageTestBoundary';const raw=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="fixture.png"\r\nContent-Type: ${type}\r\n\r\n`),bytes,Buffer.from(`\r\n--${boundary}--\r\n`)]);
 const req=Readable.from([raw]);req.headers={'content-type':`multipart/form-data; boundary=${boundary}`,'content-length':raw.length};
 await new Promise((resolve,reject)=>uploadAboutMedia(req,{},e=>e?reject(e):resolve()));uploaded.push(req.file.filename);
 let result,status;await uploadFile(req,{status(n){status=n;return this},json(v){result=v}},e=>{throw e});assert.equal(status,201);assert.equal(result.type,'image');assert.deepEqual(await readFile(path.join(uploadDir,req.file.filename)),bytes);return result.url;
}
const cleanup=async()=>Promise.all(uploaded.map(file=>unlink(path.join(uploadDir,file))));
test('25 real PNG multipart uploads: exact file bytes, mock save, ordered public selection, every image SHA256',async()=>{
 const entries=[],evidence=[];try{for(let i=0;i<25;i++){const bytes=png(i),url=await upload(bytes);entries.push({productId:id(i),image:url});evidence.push({productId:id(i),url,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});if(process.env.BC_HOME_EVIDENCE){await mkdir(process.env.BC_HOME_EVIDENCE,{recursive:true});await writeFile(path.join(process.env.BC_HOME_EVIDENCE,`fixture-${String(i+1).padStart(2,'0')}.png`),bytes);}}
 const result=await run(updateHomeSlides,{slides:entries});assert.deepEqual(result.homeSlides,entries);assert.deepEqual(store.homeSlides,entries);assert.equal(writes,1);assert.equal(store.vatRate,15);assert.deepEqual(visibleSlides(store.homeSlides,products).map(s=>s.image),entries.map(s=>s.image));assert.equal(visibleSlides(store.homeSlides,products).length,25);if(process.env.BC_HOME_EVIDENCE)await writeFile(path.join(process.env.BC_HOME_EVIDENCE,'upload-hashes.json'),JSON.stringify(evidence,null,2));
 }finally{await cleanup()}
});
test('admin saves all nine text fields, mock persistence and unrelated settings unchanged',async()=>{const result=await run(updateWhyBamboo,{whyBamboo:writing});assert.deepEqual(result.whyBamboo,writing);assert.deepEqual(store.whyBamboo,writing);assert.equal(writes,1);assert.equal(store.vatRate,15);assert.deepEqual(store.homeSlides,[]);if(process.env.BC_HOME_EVIDENCE){await mkdir(process.env.BC_HOME_EVIDENCE,{recursive:true});await writeFile(path.join(process.env.BC_HOME_EVIDENCE,'saved-text.json'),JSON.stringify(result,null,2))}});
test('existing catalogue photo can be reused without override',async()=>{products[0].images=['example.jpg'];const result=await run(updateHomeSlides,{slides:[{productId:id(0),image:''}]});assert.equal(visibleSlides(result.homeSlides,products)[0].image,'example.jpg')});
test('invalid image MIME/signature is rejected, no write',async()=>{await assert.rejects(()=>upload(Buffer.from('bad file')),e=>e.status===400);assert.equal(writes,0);assert.equal(uploaded.length,0)});
test('missing override file rejected before settings write',async()=>{await assert.rejects(()=>run(updateHomeSlides,{slides:[{productId:id(0),image:'/uploads/not-a-real-test-photo.png'}]}),e=>e.status===400);assert.equal(writes,0)});
test('product without photo rejected before settings write',async()=>{await assert.rejects(()=>run(updateHomeSlides,{slides:[{productId:id(0)}]}),e=>e.status===400);assert.equal(writes,0)});
test('inactive selected product rejected, then filtered from public view',async()=>{products[0].isActive=false;const entry={productId:id(0),image:'/uploads/fixture.png'};await assert.rejects(()=>run(updateHomeSlides,{slides:[entry]}),e=>e.status===400);assert.deepEqual(visibleSlides([entry],products),[]);assert.equal(writes,0)});
test('26 products rejected; 25 accepted by validator; empty list allowed',()=>{assert.throws(()=>validateSlides(fixtures.map(p=>({productId:p._id}))),e=>e.status===400);assert.equal(validateSlides(fixtures.slice(0,25).map(p=>({productId:p._id}))).length,25);assert.deepEqual(validateSlides([]),[])});
test('duplicate product IDs rejected case-insensitively',()=>assert.throws(()=>validateSlides([{productId:id(10)},{productId:id(10).toUpperCase()}]),e=>e.status===400));
for(const image of ['../../secret.png','/uploads/../secret.png','https://example.test/a.png','/uploads/file.svg',123])test(`invalid slider override ${image}: expected HTTP 400`,()=>assert.throws(()=>validateSlides([{productId:id(0),image}]),e=>e.status===400));
for(const [name,changes] of [['empty title',{title:' '}],['too long description',{description:'x'.repeat(601)}],['two boxes',{stats:writing.stats.slice(0,2)}],['four boxes',{stats:[...writing.stats,writing.stats[0]]}],['wrong type',{eyebrow:123}],['oversized value',{stats:[{...writing.stats[0],value:'a'.repeat(25)},...writing.stats.slice(1)]}]])test(`reject Why Bamboo ${name}; expected 400`,()=>assert.throws(()=>validateWhy({...writing,...changes}),e=>e.status===400));
test('validate Why Bamboo trims outer whitespace and ignores unapproved fields',()=>assert.deepEqual(validateWhy({...writing,title:' '+writing.title+' ',vatRate:99}),writing));
test('public carousel order and wraparound with 25 entries',()=>{const entries=fixtures.slice(0,25).map(p=>({productId:p._id,image:'/uploads/test.png'}));assert.equal(visibleSlides(entries,products).length,25);assert.equal(slideIndex(-1,25),24);assert.equal(slideIndex(25,25),0);assert.equal(slideIndex(1,0),0);assert.equal(moveSlide(entries,0,1)[1].productId,id(0));assert.equal(moveSlide(entries,0,-1),entries)});
test('clearing slider persists empty selection without changing text',async()=>{store.homeSlides=[{productId:id(0),image:'/uploads/old.png'}];await run(updateHomeSlides,{slides:[]});assert.deepEqual(store.homeSlides,[]);assert.deepEqual(store.whyBamboo,DEFAULT_WHY)});
