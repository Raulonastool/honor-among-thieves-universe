import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const [c,w,a,d]=['CHARACTERS.json','WORLD.json','ASSET_MANIFEST.json','canon/development.json'].map(json);
const errors=[];const unique=(list,label)=>{const s=new Set();for(const x of list){if(!x.id||s.has(x.id))errors.push(label+': duplicate/missing ID '+x.id);s.add(x.id)}return s};
const chars=unique(c.playable,'characters');unique(a.assets,'assets');unique(d.characters,'development characters');unique(d.relationships,'relationships');unique(d.locations,'development locations');
for(const x of d.characters)if(!chars.has(x.id)||x.status!=='proposed')errors.push('Invalid development character '+x.id);
for(const r of d.relationships)if(!chars.has(r.from)||!chars.has(r.to)||r.from===r.to||r.status!=='proposed')errors.push('Invalid relationship '+r.id);
const factions=new Set(w.factions.map(x=>x.id));for(const target of Object.values(d.idAliases))if(!factions.has(target))errors.push('Invalid alias target '+target);
const assets=new Map(a.assets.map(x=>[x.path,x]));
for(const x of c.playable)for(const p of Object.values(x.art.portraits))for(const f of [p.master,p.web])if(!assets.has(f))errors.push('Missing portrait manifest entry '+f);
for(const x of a.assets){const f=path.resolve(root,x.path);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){errors.push('Missing/unsafe asset '+x.path);continue}const b=fs.readFileSync(f);if(x.bytes!==b.length)errors.push('Size mismatch '+x.path);if(x.sha256&&crypto.createHash('sha256').update(b).digest('hex')!==x.sha256)errors.push('Checksum mismatch '+x.path)}
for(const x of a.assets)if(!a.kinds?.[x.kind]||!x.label)errors.push('Missing kind or label '+x.path);
for(const x of a.assets)for(const id of x.characters||[])if(id.startsWith('char.')&&!chars.has(id))errors.push('Unknown character '+id+' on '+x.path);
if(a.count!==a.assets.length)errors.push('Asset count mismatch');
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log('Validated '+chars.size+' characters, '+d.relationships.length+' relationships, '+a.assets.length+' assets.');
