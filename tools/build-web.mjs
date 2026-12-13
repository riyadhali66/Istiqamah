import {cp,mkdir,rm,readFile,readdir} from 'node:fs/promises';
import {build} from 'esbuild';
const root=new URL('../',import.meta.url),dest=new URL('www/',root);
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
const files=['index.html','sw.js','manifest.webmanifest','privacy.html','js','css','data','vendor','media','assets'];
for(const f of await readdir(root))if(/^(icon|brand-mark).*\.(svg|png|webp)$/.test(f))files.push(f);
for(const f of files)await cp(new URL(f,root),new URL(f,dest),{recursive:true});
await build({entryPoints:[new URL('tools/native-plugin-entry.js',root).pathname],bundle:true,format:'iife',target:'es2022',outfile:new URL('js/native-plugins.js',dest).pathname,legalComments:'inline'});
console.log('App-only www ready; native plugins bundled locally.');
// Verify the app-only copy contains the offline book, without shipping the master.
const shell = await readFile(new URL('sw.js', dest), 'utf8');
for (const dir of ['data/guides-v2', 'assets/guides-3d']) {
  for (const name of await readdir(new URL(dir, dest))) {
    if (!shell.includes(`"./${dir}/${name}"`)) throw Error(`Missing offline asset: ${name}`);
  }
}
