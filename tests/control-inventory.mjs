// Structural checks only: one case per literal button and link, not DOM click tests.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);let ts;try{ts=require('typescript')}catch{ts=require(process.env.TYPESCRIPT_PATH||execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim()+'/typescript')}
const root=fileURLToPath(new URL('../',import.meta.url));
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
let buttonCount=0,linkCount=0,controlCount=0;
for(const f of walk(path.join(root,'client/src')).filter(x=>x.endsWith('.jsx')).sort()){
 const sf=ts.createSourceFile(f,readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
 const location=n=>path.relative(root,f)+':'+(sf.getLineAndCharacterOfPosition(n.getStart()).line+1);
 function visit(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){
 const tag=n.tagName.getText(sf),props=n.attributes.properties;
 const attr=k=>props.find(p=>ts.isJsxAttribute(p)&&p.name.getText(sf)===k);
 const val=k=>attr(k)?.initializer?.getText(sf)||'';
 const form=()=>{for(let a=n.parent;a;a=a.parent)if(ts.isJsxElement(a)&&a.openingElement.tagName.getText(sf)==='form')return a.openingElement;return null};
 const line=location(n);const label=(val('aria-label')||val('title')||(ts.isJsxOpeningElement(n)?n.parent.children.map(x=>x.getText(sf)).join(' '):'')).replace(/\s+/g,' ').slice(0,90);
 if(tag==='button'){
  const id=++buttonCount;const formNode=form();const isForm=Boolean(formNode?.attributes.properties.some(p=>ts.isJsxAttribute(p)&&p.name.getText(sf)==='onSubmit'));const action=attr('onClick')?'onClick':isForm&&val('type')!=='"button"'&&val('type')!=="'button'"?'form onSubmit':'missing';
  test(`Button ${id} ${line} ${label}: structural expected handler (${action})`,()=>assert.notEqual(action,'missing'));
 }else if(['Link','NavLink','Navigate'].includes(tag)){
  const id=++linkCount;test(`Router ${id} ${line} ${tag}: expected to prop ${val('to').slice(0,100)}`,()=>assert(attr('to')?.initializer||props.some(ts.isJsxSpreadAttribute)));
 }else if(['input','select','textarea'].includes(tag)&&attr('value')){
  const id=++controlCount;test(`Controlled field ${id} ${line} ${tag}: expected onChange/readOnly/disabled`,()=>assert(attr('onChange')||attr('readOnly')||attr('disabled')||props.some(ts.isJsxSpreadAttribute)));
 }}ts.forEachChild(n,visit)}visit(sf);
}
test(`Inventory counts: ${buttonCount} buttons, ${linkCount} router elements, ${controlCount} controlled fields`,()=>assert(buttonCount>0&&linkCount>0&&controlCount>0));
