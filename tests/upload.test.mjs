import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {uploadAboutMedia,uploadDir} from '../server/src/middleware/upload.js';
import {uploadFile} from '../server/src/controllers/uploadController.js';
const files={ 'image/png':['png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH/8AAAAASUVORK5CYII=','base64')], 'image/jpeg':['jpg',Buffer.from('ffd8ffe0','hex')], 'image/webp':['webp',Buffer.from('RIFF0000WEBP','ascii')], 'image/gif':['gif',Buffer.from('GIF89a','ascii')]};
async function send(type,bytes,{field='file',boundary='bambooUnitTest'}={}){
 const raw=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="image.bin"\r\nContent-Type: ${type}\r\n\r\n`),bytes,Buffer.from(`\r\n--${boundary}--\r\n`)]);
 const req=Readable.from([raw]);req.headers={'content-type':`multipart/form-data; boundary=${boundary}`,'content-length':raw.length};
 await new Promise((resolve,reject)=>uploadAboutMedia(req,{},e=>e?reject(e):resolve()));return req;
}
for(const [type,[ext,bytes]] of Object.entries(files))test(`image upload accepts ${type} signature and writes exact bytes`,async()=>{const req=await send(type,bytes);const loc=path.join(uploadDir,req.file.filename);try{assert(req.file.filename.endsWith('.'+ext));assert.deepEqual(await readFile(loc),bytes);let response,status;await uploadFile(req,{status(s){status=s;return this},json(v){response=v}},e=>{throw e});assert.equal(status,201);assert.equal(response.url,'/uploads/'+req.file.filename);assert.equal(response.type,'image');}finally{await unlink(loc);}});
test('image upload rejects disguised text',()=>assert.rejects(()=>send('image/png',Buffer.from('not a PNG')),e=>e.status===400));
test('image-only upload rejects video',()=>assert.rejects(()=>send('video/mp4',Buffer.from('video')),e=>e.status===400));
test('image upload rejects invalid field name',()=>assert.rejects(()=>send('image/png',files['image/png'][1],{field:'wrong'}),e=>e.status===400));
test('image upload rejects file larger than 10 MiB',()=>assert.rejects(()=>send('image/png',Buffer.alloc(10*1024*1024+1)),e=>e.status===413));
