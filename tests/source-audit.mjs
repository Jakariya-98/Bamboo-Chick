import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readdirSync,readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const require=createRequire(import.meta.url), globalModules=execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim();
let ts;try{ts=require('typescript')}catch{ts=require(process.env.TYPESCRIPT_PATH||path.join(globalModules,'typescript'))}
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const files=['client/src','server/src','shared','tests'].flatMap(d=>walk(path.join(root,d))).filter(f=>/\.(mjs|js|jsx)$/.test(f));
let issues=0,links=0;
for(const file of files){const content=readFileSync(file,'utf8');const result=ts.transpileModule(content,{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});const errors=result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error);for(const d of errors){issues++;console.log('ERROR',path.relative(root,file),ts.flattenDiagnosticMessageText(d.messageText,' '));}
const sf=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true);for(const st of sf.statements){const spec=st.moduleSpecifier?.text;if(!spec||!(spec.startsWith('.')||spec.startsWith('@/')))continue;links++;const resolved=spec.startsWith('@/')?path.join(root,'client/src',spec.slice(2)):path.resolve(path.dirname(file),spec);if(!['','.jsx','.js','.mjs','.css','/index.js','/index.jsx'].some(ext=>existsSync(resolved+ext))){issues++;console.log('MISSING IMPORT',path.relative(root,file),spec);}}console.log(errors.length?'FAIL':'PASS',path.relative(root,file));}
console.log(`Source syntax: ${files.length} files; local import references: ${links}; issues: ${issues}`);if(issues)process.exitCode=1;
