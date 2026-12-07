import {spawnSync} from 'node:child_process';
// Exact compiler API version tested offline; install only after registry metadata check.
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const opts = {stdio:'inherit', shell:process.platform === 'win32'};
for (const args of [['view','typescript@5.8.3','version','engines','dist.integrity'],['install','-D','--save-exact','typescript@5.8.3']]) {
  const result=spawnSync(npm,args,opts);
  if (result.status !== 0) process.exit(result.status || 1);
}
