// Builds library/ from the manifest, the character and world records, canon/proposals/*.md and games/*.json.
// node tools/build-library.mjs          write the pages
// node tools/build-library.mjs --check  fail if the pages are out of date
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const M=json('ASSET_MANIFEST.json'),C=json('CHARACTERS.json').playable,W=json('WORLD.json'),D=json('canon/development.json');
const G=fs.readdirSync(path.join(root,'games')).filter(f=>f.endsWith('.json')).sort().map(f=>json('games/'+f));
const errors=[],out={},gname=Object.fromEntries(G.map(g=>[g.id,g.name]));
const NOTE='<!-- Made by tools/build-library.mjs. Edit the records, not this page. -->\n';

// Ideas: every table row whose first cell looks like BT-01.
const ideas=[];
for(const f of fs.readdirSync(path.join(root,'canon/proposals')).filter(f=>f.endsWith('.md')).sort()){
  const src='canon/proposals/'+f,t=read(src),from=(t.match(/^# Proposals from (.+)$/m)||[])[1],game=G.find(g=>g.name===from);let spoiler=false;
  for(const l of t.split('\n')){
    if(l.startsWith('## '))spoiler=/spoiler/i.test(l);
    const c=l.split('|').slice(1,-1).map(x=>x.trim());
    if(c.length===4&&/^[A-Z]{2,4}-\d+$/.test(c[0])){
      if(ideas.some(i=>i.id===c[0]))errors.push('Duplicate idea '+c[0]);
      ideas.push({id:c[0],idea:c[1],buildsOn:c[2],suggestedUse:c[3],from:game?.id||from||f,source:src,spoiler,used:[],changed:[],skipped:[]});
    }}}
const known=new Set([...ideas,...C,...W.items,...W.locations,...W.factions,...W.documents,...D.locations,...D.relationships].map(x=>x.id));
const others={};
for(const g of G)for(const k of ['used','changed','skipped'])for(const x of g.ideas?.[k]||[]){
  if(!known.has(x.id)){errors.push(`${g.id}: unknown idea ${x.id}`);continue}
  if(k!=='used'&&!x.note)errors.push(`${g.id}: say why ${x.id} was ${k}`);
  const row={game:g.id,...(x.note?{note:x.note}:{})},i=ideas.find(i=>i.id===x.id);
  (i||(others[x.id]??={id:x.id,used:[],changed:[],skipped:[]}))[k].push(row);
}
for(const a of M.assets)if(!M.kinds[a.kind])errors.push('Missing kind '+a.path);

const up='../',esc=s=>String(s).replace(/\|/g,'\\|').replace(/"/g,'&quot;');
const status=a=>a.approval_status==='approved'?'approved':a.approval_status==='draft'?'draft':'original';
const home=a=>{const p=a.path;return /barrel-of-trouble/.test(p)?'Barrel of Trouble':/light-fingers/.test(p)?'Light Fingers':/crookhaven\//.test(p)?'Crookhaven Couriers':/late-mr-tuttle/.test(p)?'The Late Mr. Tuttle':/concepts/.test(p)?'Reference drawings':/assets\/vector\/(characters|treasures)/.test(p)?'Older drawings, replaced by the paintings':'Honor Among Thieves'};
function grid(list,base,w=90,cols=6){
  let s='';const by={};for(const a of list)(by[home(a)+'|'+status(a)]??=[]).push(a);
  const rank=k=>k.startsWith('Reference')?0:k.startsWith('Honor')?1:k.startsWith('Older')?3:2;
  for(const [k,v] of Object.entries(by).sort((a,b)=>rank(a[0])-rank(b[0]))){const [g,st]=k.split('|');s+=`\n**${g}** · ${st}\n\n|${'   |'.repeat(cols)}\n|${'---|'.repeat(cols)}\n`;
    for(let i=0;i<v.length;i+=cols){const r=v.slice(i,i+cols);s+='| '+r.map(a=>`<a href="${base+a.path}"><img src="${base+a.path}" width="${w}" alt="${esc(a.label)}"></a><br>${esc(a.label)}${a.license==='CC0-1.0'?'':'<br>*not included*'}`).join(' | ')+' |'+'  |'.repeat(cols-r.length)+'\n'}}
  return s||'\nNothing yet.\n';
}
const pic=a=>/\.(webp|png|svg)$/.test(a.path);
const isWeb=a=>!a.path.startsWith('assets/masters/')||/concepts\//.test(a.path);
const A=(k,f=()=>1)=>M.assets.filter(a=>a.kind===k&&pic(a)&&isWeb(a)&&f(a));
const names=a=>a.map(x=>gname[x.game]||x.game).join(', ');
const heard=i=>[i.used.length&&'Used by '+names(i.used),...i.changed.map(x=>`Changed in ${gname[x.game]}: ${x.note}`),...i.skipped.map(x=>`Skipped by ${gname[x.game]}: ${x.note}`)].filter(Boolean).join('<br>')||'Not yet';
const table=l=>`| ID | Idea | Started in | Use it in | Picked up since |\n|---|---|---|---|---|\n`+l.map(i=>`| ${i.id} | ${i.idea} | ${gname[i.from]||i.from} | ${i.suggestedUse} | ${heard(i)} |`).join('\n')+'\n';
const RIGHTS=b=>`**Free for anyone to use, change and sell,** except pictures marked *not included*. See [what you can use](${b}LICENSE.md).`;

// One page per character
for(const c of C){
  const n=c.id.slice(5),d=D.characters.find(x=>x.id===c.id),P=c.appearance,art=M.assets.filter(a=>a.kind==='character'&&pic(a)&&isWeb(a)&&a.characters.includes(c.id)),solo=art.filter(a=>a.characters.length===1);
  const mine=ideas.filter(i=>!i.spoiler&&new RegExp('\\b'+c.name+'\\b').test(i.idea+' '+i.buildsOn));
  const rel=D.relationships.filter(r=>r.from===c.id||r.to===c.id);
  out[`library/characters/${n}.md`]=`${NOTE}# ${c.full_form||c.name}

<img src="../../assets/web/portraits/${n}-neutral.webp" width="180" alt="${c.name}">

## Keep these the same
- **Who:** ${c.species.toLowerCase()}, ${c.pronouns}. ${c.role}.
- **Looks:** ${P.species_look}
- **Wears:** ${P.clothing}
- **Personality:** ${c.personality.traits.join(', ').toLowerCase()}.
- **Talks like this:** ${c.personality.speech}
- **Known for saying:** “${c.catchphrase}”

${Object.values(c.dialogue).map(x=>`> ${x}`).join('\n>\n')}

## Ideas for going deeper
Optional. Use them, change them or leave them.

- **Wants:** ${d.want}
- **Fears:** ${d.fear}
- **Could learn:** ${d.arc}
${rel.map(r=>{const o=C.find(x=>x.id===(r.from===c.id?r.to:r.from));return `- **With [${o.name}](${o.id.slice(5)}.md):** ${r.nature}.${r.description?' '+r.description:''} \`${r.id}\``}).join('\n')}

${mine.length?table(mine):''}
## Pictures
${RIGHTS('../../')} Start new art from the reference drawing, never from words alone.
${grid(solo,'../../',90,6)}
[All characters](../README.md#characters) • [Voice sheet](../../style/voices/${n}.md) • [Full record](../../CHARACTERS.json)
`;
}
const page=(f,title,intro,secs)=>out['library/'+f]=`${NOTE}# ${title}\n\n${intro}\n\n${RIGHTS(up)}\n${secs.map(([h,l,w,c])=>`\n## ${h}\n${grid(l,up,w,c)}`).join('')}\n[Back to the library](README.md)\n`;
page('people-and-creatures.md','People and creatures','Everybody who is not one of the eight. Most have no name yet, so name them if you like.',[['People',A('person',a=>!/\/folk\//.test(a.path)),90,6],['Creatures',A('creature'),90,6]]);
page('places.md','Places','Buildings, rooms and views.',[['Places',A('place'),200,3]]);
page('objects-and-items.md','Objects and items','Props to fill a room, and things to carry, steal or drink.',[['Objects',A('object'),80,6],['Items',A('item'),80,6]]);
page('surfaces-and-interface.md','Surfaces, interface and titles','Floors, walls, icons and title art.',[['Surfaces',A('surface'),110,5],['Interface',A('interface'),70,6],['Titles',A('title'),160,4]]);
const live=ideas.filter(i=>!i.spoiler),spoil=ideas.filter(i=>i.spoiler);
out['library/ideas.md']=`${NOTE}# Ideas anyone can pick up

Every idea started in one game. **Use it, change it or skip it. You don't need permission,** and two games may disagree.

When you choose, note it in your game's record so the next person can see it. [How to do that](../CONTRIBUTING.md#say-what-you-did-with-an-idea).

${[...new Set(live.map(i=>i.from))].map(f=>`## ${gname[f]||f}\n${table(live.filter(i=>i.from===f))}`).join('\n')}
## Older pieces that games have used or changed
| ID | What happened |
|---|---|
${Object.values(others).map(i=>`| \`${i.id}\` | ${heard(i)} |`).join('\n')}

## Ideas that give away a story
${spoil.map(i=>`- ${i.id}, from [${gname[i.from]}](../${i.source})`).join('\n')}

[Back to the library](README.md)
`;
out['library/ideas.json']=JSON.stringify({schema:1,note:'Made by tools/build-library.mjs. Edit canon/proposals/*.md and games/*.json instead.',ideas,others:Object.values(others)},null,2)+'\n';
const cnt=k=>M.assets.filter(a=>a.kind===k&&isWeb(a)&&!/\/folk\//.test(a.path)).length;
out['library/README.md']=`${NOTE}# The library

Pieces to build with, sorted by what they are instead of which game made them.

${RIGHTS(up)}

## Characters
Each page has what to keep the same, how they talk, and every picture of them alone.

| ${C.slice(0,4).map(c=>`[<img src="../assets/web/portraits/${c.id.slice(5)}-neutral.webp" width="110" alt="${c.name}"><br>${c.name}](characters/${c.id.slice(5)}.md)`).join(' | ')} |
|---|---|---|---|
| ${C.slice(4).map(c=>`[<img src="../assets/web/portraits/${c.id.slice(5)}-neutral.webp" width="110" alt="${c.name}"><br>${c.name}](characters/${c.id.slice(5)}.md)`).join(' | ')} |

## Everything else
| Shelf | What is there |
|---|---|
| [Ideas](ideas.md) | ${ideas.length} story ideas, and which games picked them up |
| [People and creatures](people-and-creatures.md) | ${cnt('person')} pictures of people and ${cnt('creature')} of creatures |
| [Places](places.md) | ${cnt('place')} buildings, rooms and views |
| [Objects and items](objects-and-items.md) | ${cnt('object')} objects and ${cnt('item')} items |
| [Surfaces, interface and titles](surfaces-and-interface.md) | ${cnt('surface')} textures, ${cnt('interface')} icons and emblems, and title art |
| Music (*not included*) | [The Rogue's Waltz](../assets/web/audio/rogues-waltz.mp3) and its [midnight version](../assets/web/audio/rogues-waltz-midnight-v1.mp3) |

**What the labels mean:** *approved* means Raul has approved the art. *Draft* means he hasn't yet. *Original* means it came with the original game or has no review recorded.

## For bots
- [ideas.json](ideas.json): every idea, where it started and who used, changed or skipped it.
- [ASSET_MANIFEST.json](../ASSET_MANIFEST.json): every file. Filter by \`kind\`, \`characters\`, \`locations\`, \`transparent\`, \`license\` and \`approval_status\`.
- Animation strips and source paintings are in the manifest but not shown on these pages. The [art kits](../style/README.md) describe frame sizes.

[Add something](../CONTRIBUTING.md)
`;
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
if(process.argv.includes('--check')){const old=Object.keys(out).filter(f=>!fs.existsSync(path.join(root,f))||read(f)!==out[f]);if(old.length){console.error('Library is out of date. Run node tools/build-library.mjs\n'+old.join('\n'));process.exit(1)}console.log('Library is up to date: '+ideas.length+' ideas.')}
else{for(const [f,t] of Object.entries(out)){fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),t)}console.log('Built '+Object.keys(out).length+' pages, '+ideas.length+' ideas.')}
