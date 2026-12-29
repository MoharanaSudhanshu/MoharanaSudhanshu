import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const photoPath = resolve(here, config.photo);
const cardsDir = join(here, 'cards');
await mkdir(cardsDir, { recursive: true });

let live = null;
try { live = JSON.parse(await readFile(join(here, 'data/github.json'), 'utf8')); } catch {}
const sample = !live || live.source !== 'github';
const data = live || {
  source: 'sample', stats: { commits: 126, prs: 8, issues: 5, stars: 34, repos: 14 },
  calendar: { totalContributions: 126, weeks: [] },
  languages: [{name:'Python',percent:42},{name:'JavaScript',percent:28},{name:'TypeScript',percent:12},{name:'Java',percent:8},{name:'CSS',percent:6},{name:'Other',percent:4}],
  commits: []
};
const light = { bg:'#FBF3EC', border:'#EAD3CC', text:'#1E0B0C', muted:'#7A5E5A', shades:['#F1E2DD','#F7C6BF','#F5A39B','#F08A80','#E95A58','#E1141A','#9A0B10'], accent:'#E1141A' };
const dark = { bg:'#140A0B', border:'#2E1A1C', text:'#FBF3EC', muted:'#A98F8B', shades:['#24100F','#5A0D12','#7C1016','#9A1218','#C8141B','#E1141A','#FF5A5E'], accent:'#FF5A5E' };
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
let simpleIcons = {};
try { simpleIcons = await import('simple-icons'); } catch {}
const iconKey = name => 'si' + name.replace(/[^a-z0-9]/gi,'').replace(/(^|[A-Z])/g, m => m.toUpperCase());
function logo(name,x,y,size=20,color='var(--text)') {
  const key = ({'Node.js':'siNodedotjs','C++':'siCplusplus','C':'siC','JavaScript':'siJavascript','React':'siReact','Express':'siExpress','MongoDB':'siMongodb','MySQL':'siMysql','FastAPI':'siFastapi','TensorFlow':'siTensorflow','PyTorch':'siPytorch','LangChain':'siLangchain','Git':'siGit','Docker':'siDocker','Python':'siPython','Java':'siOpenjdk','GitHub':'siGithub','LinkedIn':'siLinkedin'})[name] || ('si'+name.replace(/[^a-z0-9]/gi,''));
  const item=simpleIcons[key];
  if(item?.path) return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}"><path d="${item.path}"/></svg>`;
  return `<g transform="translate(${x} ${y})" stroke="${color}" stroke-width="1.8" fill="none"><rect x="2" y="2" width="${size-4}" height="${size-4}" rx="4"/><path d="M5 10h${size-10}M5 14h${size-10}"/></g>`;
}
const hash = s => createHash('sha1').update(String(s)).digest('hex').slice(0,7);
const rect = (x,y,w,h,fill,rx=5,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const txt = (x,y,value,size=16,color='var(--text)',extra='') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${esc(value)}</text>`;
const frame = (w,h,c,body,label) => { body=body.replaceAll('var(--bg)',c.bg).replaceAll('var(--border)',c.border).replaceAll('var(--text)',c.text).replaceAll('var(--muted)',c.muted).replaceAll('var(--accent)',c.accent); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><defs><linearGradient id="glow" x1="0" x2="1"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white" stop-opacity=".75"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><style>
@font-face{font-family:JetBrainsMono;src:url(data:font/ttf;base64,${fontBase64}) format('truetype');font-weight:400}
:root{--bg:${c.bg};--border:${c.border};--text:${c.text};--muted:${c.muted};--accent:${c.accent}}
*{box-sizing:border-box}text{font-family:JetBrainsMono,'DejaVu Sans Mono',monospace;letter-spacing:-.35px}.card{fill:var(--bg);stroke:var(--border);stroke-width:2}.muted{fill:var(--muted)}.tile{transform-box:fill-box;transform-origin:center;animation:cycle 12s infinite;animation-delay:var(--d,0s)}.flip{animation-name:flipCycle}@keyframes flipCycle{0%,3%{opacity:1;transform:rotateY(0deg)}7%{opacity:0;transform:rotateY(90deg)}20%,78%{opacity:1;transform:rotateY(0deg)}88%{opacity:0;transform:rotateY(90deg)}100%{opacity:1;transform:rotateY(0deg)}}
@keyframes cycle{0%,3%{opacity:1;transform:scale(1)}7%{opacity:0;transform:scale(.72)}20%,78%{opacity:1;transform:scale(1)}88%{opacity:0;transform:scale(.72)}100%{opacity:1;transform:scale(1)}}
.sweep{animation:sweep 12s ease-in-out infinite;transform-box:fill-box}@keyframes sweep{0%,18%{transform:translateX(-280px);opacity:0}27%{opacity:.28}45%{transform:translateX(420px);opacity:0}100%{transform:translateX(420px);opacity:0}}
@media(prefers-reduced-motion:reduce){.tile,.sweep{animation:none!important;opacity:1!important;transform:none!important}.sweep{display:none}}
</style></defs>${rect(1,1,w-2,h-2,c.bg,18,`class="card" stroke="${c.border}"`)}${body}</svg>`; };

// Load a JetBrains Mono font and subset it per card. If packages have not yet been installed,
// use a local mono font for a working offline preview; npm install restores the requested font pipeline.
let subsetFont = null;
try { const mod = await import('subset-font'); subsetFont = mod.default || mod; } catch {}
let fontSource = null;
for (const p of [
  join(root,'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  join(here,'fonts/preview-mono.ttf')
]) { try { fontSource = await readFile(p); break; } catch {} }
if (!fontSource) throw new Error('No usable mono font found. Install project dependencies first.');
let fontBase64 = fontSource.toString('base64');
async function save(name,w,h,c,body,label,usedText='') {
  let localFont = fontSource;
  if (subsetFont) { try { localFont = await subsetFont(fontSource, usedText || label, { targetFormat:'woff2' }); } catch {} }
  fontBase64 = Buffer.from(localFont).toString('base64');
  const svg = frame(w,h,c,body,label);
  await writeFile(join(cardsDir,`${name}.svg`),svg);
}

// Photo -> 40 x 40 samples. High-luminance backdrop pixels become empty cells.
const photo = await sharp(photoPath).extract({left:160,top:45,width:220,height:220}).resize(40,40,{fit:'cover',position:'centre'}).removeAlpha().raw().toBuffer();
function portraitGrid(c) {
  let out='';
  const palette = c.shades;
  for(let y=0;y<40;y++) for(let x=0;x<40;x++) {
    const i=(y*40+x)*3, r=photo[i],g=photo[i+1],b=photo[i+2];
    const lum=.2126*r+.7152*g+.0722*b;
    const sat=Math.max(r,g,b)-Math.min(r,g,b);
    if(lum>205 && sat<55 && y<15) continue;
    const level=Math.max(0,Math.min(6,Math.floor((255-lum)/37)));
    const shade=(sat<22 && lum>170)?0:level;
    const delay=((x+y*40)%1600)/1600*1.2;
    out+=`<rect class="tile" style="--d:${delay.toFixed(3)}s" x="${x*7.6}" y="${y*7.6}" width="6.1" height="6.1" rx="1.5" fill="${palette[shade]}"/>`;
  }
  return out;
}
const glyphs={S:['01111','10000','10000','01110','00001','00001','11110'],U:['10001','10001','10001','10001','10001','10001','01110'],D:['11110','10001','10001','10001','10001','10001','11110'],H:['10001','10001','10001','11111','10001','10001','10001'],A:['01110','10001','10001','11111','10001','10001','10001'],N:['10001','11001','10101','10011','10001','10001','10001']};
function pixelName(c) {
  let out=''; const letters=config.shortName.toUpperCase().slice(0,8); const cell=13, gap=4; const startX=0;
  for(let n=0;n<letters.length;n++) { const rows=glyphs[letters[n]] || glyphs.S;
    for(let y=0;y<7;y++) for(let x=0;x<5;x++) {
      const on=rows[y][x]==='1'; const random=((x*17+y*13+n*23)%7)<3;
      const fill=on?c.shades[3]:(random?c.shades[0]:c.bg);
      const delay=(n*35+y*5+x)*.002;
      out+=`<rect class="tile" style="--d:${delay.toFixed(3)}s" x="${startX+n* (5*cell+gap)+x*cell}" y="${y*cell}" width="10" height="10" rx="2" fill="${fill}"/>`;
    }
  }
  return out;
}

for (const [mode,c] of [['light',light],['dark',dark]]) {
  let body=`<g transform="translate(54 52)">${portraitGrid(c)}</g>`;
  body+=`<g transform="translate(440 88)">${pixelName(c)}<rect class="sweep" x="-8" y="-12" width="230" height="115" fill="url(#glow)" pointer-events="none"/></g>`;
  body+=txt(440,225,config.name,25,'var(--text)','font-weight="700"');
  body+=txt(440,266,config.role,17,'var(--muted)');
  body+=txt(440,302,`⌖  ${config.location}`,15,'var(--muted)');
  body+=txt(54,390,'BUILDING WITH CURIOSITY  ·  SHIPPING WITH PURPOSE',12,'var(--muted)');
  body+=txt(1150,390,'01 / 09',12,'var(--muted)','text-anchor="end"');
  await save(`header-${mode}`,1280,420,c,body,`${config.name} profile header`,config.name+config.role+config.location);

  const about=config.about;
  let ab=txt(42,48,'$ git log --graph --oneline',18,'var(--text)','font-weight="700"');
  ab+=`<path d="M57 76 V${95+about.length*37}" stroke="${c.accent}" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 6"/>`;
  about.forEach((item,i)=>{
    const y=98+i*37, h=hash(item.message+item.date);
    ab+=`<circle class="tile" style="--d:${i*.16}s" cx="57" cy="${y-5}" r="5" fill="${c.accent}"/>`;
    ab+=txt(82,y,h,13,'var(--muted)');
    ab+=txt(170,y,item.message+(i===0?'  (HEAD -> main)':''),15,'var(--text)');
    ab+=txt(1215,y,item.date,12,'var(--muted)','text-anchor="end"');
  });
  await save(`about-${mode}`,1280,250,c,ab,'Git commit log about me',about.map(x=>x.message).join(' '));

  let st=txt(38,42,'STACK / TOOLS I USE',16,'var(--text)','font-weight="700"');
  const tileSize=130, gap=20, startX=38, startY=68;
  config.stack.forEach((name,i)=>{
    const x=startX+(i%8)*(tileSize+gap), y=startY+Math.floor(i/8)*88;
    st+=`<g class="tile flip" style="--d:${i*.09}s">${rect(x,y,130,68,c.bg,10,`stroke="${c.border}" stroke-width="1.5"`)}${logo(name,x+13,y+22,22,c.text)}<text x="${x+44}" y="${y+39}" font-size="12" fill="var(--text)">${esc(name)}</text></g>`;
  });
  await save(`stack-${mode}`,1280,260,c,st,'Technology stack',config.stack.join(' '));

  const metrics=[['COMMITS',data.stats.commits],['PULL REQUESTS',data.stats.prs],['ISSUES',data.stats.issues],['STARS',data.stats.stars],['REPOSITORIES',data.stats.repos]];
  let sb=sample?txt(590,31,'SAMPLE DATA',10,'var(--muted)','text-anchor="end"'):'';
  sb+=txt(30,42,'ACTIVITY / TOTALS',15,'var(--text)','font-weight="700"');
  const max=Math.max(1,...metrics.map(x=>x[1]));
  metrics.forEach(([label,value],i)=>{
    const x=32+i*119, base=216, blocks=Math.max(1,Math.ceil(Math.log1p(value)/Math.log1p(max)*7));
    sb+=txt(x+34,base-blocks*17-13,String(value),16,'var(--text)','text-anchor="middle" font-weight="700"');
    for(let j=0;j<blocks;j++) sb+=`<rect class="tile" style="--d:${(i*.12+j*.06).toFixed(2)}s" x="${x+j%2*3}" y="${base-(j+1)*17}" width="66" height="13" rx="3" fill="${c.shades[Math.min(4,1+Math.floor(j/2))]}"/>`;
    sb+=txt(x+34,239,label,9,'var(--muted)','text-anchor="middle"');
  });
  await save(`stats-${mode}`,630,260,c,sb,'GitHub activity statistics',metrics.map(x=>x.join(' ')).join(' '));

  const langs=(data.languages||[]).slice(0,6); const total=langs.reduce((s,l)=>s+(l.percent||0),0)||1;
  let lb=txt(28,40,'LANGUAGE MIX',15,'var(--text)','font-weight="700"');
  if(sample) lb+=txt(590,40,'SAMPLE DATA',10,'var(--muted)','text-anchor="end"');
  let counts=langs.map(l=>Math.round((l.percent||0)/total*100)); counts[counts.length-1]+=100-counts.reduce((a,b)=>a+b,0);
  let flat=[]; counts.forEach((n,i)=>{for(let j=0;j<n;j++)flat.push(i)});
  for(let i=0;i<100;i++) { const x=30+(i%10)*19, y=58+Math.floor(i/10)*18; lb+=`<rect class="tile" style="--d:${(i*.008).toFixed(3)}s" x="${x}" y="${y}" width="14" height="14" rx="2" fill="${c.shades[Math.min(4,1+Math.floor(flat[i]/1.5))]}"/>`; }
  langs.forEach((l,i)=>{ const x=260+(i%2)*165,y=83+Math.floor(i/2)*47; lb+=`<circle cx="${x}" cy="${y-4}" r="5" fill="${c.shades[Math.min(4,1+Math.floor(i/1.5))]}"/>`+txt(x+13,y,`${l.name}  ${counts[i]}%`,11,'var(--muted)'); });
  await save(`languages-${mode}`,630,260,c,lb,'Programming language distribution',langs.map(l=>l.name).join(' '));

  const weeks=data.calendar?.weeks||[];
  const days=weeks.flatMap(w=>w.contributionDays||[]).slice(-371);
  const fallbackDays=Array.from({length:364},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),contributionCount:(i*7%9===0?4:i*3%5===0?2:0)}));
  const cal=days.length?days:fallbackDays;
  let yr=txt(38,42,'CONTRIBUTION MAP / LAST 12 MONTHS',15,'var(--text)','font-weight="700"');
  let longest=0,run=0,bestEnd=0,bestStart=0;
  cal.forEach((d,i)=>{if(d.contributionCount>0){run++;if(run>longest){longest=run;bestEnd=i;bestStart=i-run+1}}else run=0;});
  let currentStreak=0; for(let i=cal.length-1;i>=0&&cal[i].contributionCount>0;i--) currentStreak++;
  const longestDates=longest?`${cal[bestStart]?.date||''} → ${cal[bestEnd]?.date||''}`:'—';
  const currentDates=currentStreak?`${cal[cal.length-currentStreak]?.date||''} → ${cal[cal.length-1]?.date||''}`:'No active streak';
  const maxC=Math.max(1,...cal.map(d=>d.contributionCount));
  cal.forEach((d,i)=>{const x=40+(i%53)*17,y=65+Math.floor(i/53)*17;const level=d.contributionCount===0?0:Math.min(4,Math.ceil(d.contributionCount/maxC*4));const active=i>bestEnd-longest&&i<=bestEnd;yr+=`<rect class="tile" style="--d:${(i*.002).toFixed(3)}s" x="${x}" y="${y}" width="12" height="12" rx="2" fill="${active?c.accent:c.shades[level]}"/>`;});
  const totalContrib=data.calendar?.totalContributions ?? data.stats.commits;
  yr+=txt(970,100,String(totalContrib),34,'var(--text)','font-weight="700"')+txt(970,126,'TOTAL CONTRIBUTIONS',11,'var(--muted)');
  yr+=txt(970,178,String(currentStreak),30,'var(--text)','font-weight="700"')+txt(970,202,'CURRENT STREAK · DAYS',11,'var(--muted)');
  yr+=txt(970,220,currentDates,9,'var(--muted)');
  yr+=txt(970,258,String(longest),27,'var(--text)','font-weight="700"')+txt(970,281,'LONGEST STREAK · DAYS',11,'var(--muted)');
  yr+=txt(970,299,longestDates,9,'var(--muted)');
  if(sample) yr+=txt(970,320,'SAMPLE DATA',10,'var(--muted)');
  await save(`streak-${mode}`,1280,330,c,yr,'Contribution calendar and streak',String(totalContrib));

  let ph=txt(40,58,'SELECTED PROJECTS',22,'var(--text)','font-weight="700"')+txt(40,82,'A few things I have been building.',12,'var(--muted)');
  await save(`projects-heading-${mode}`,1280,110,c,ph,'Selected projects');
  for(let i=0;i<config.projects.length;i++) {
    const p=config.projects[i]; let pb=txt(28,45,p.name,19,'var(--text)','font-weight="700"');
    pb+=txt(28,83,p.description,12,'var(--muted)');
    pb+=`<circle cx="34" cy="135" r="6" fill="${p.language==='JavaScript'?'#E7C64A':'#3572A5'}"/>`+txt(50,140,p.language,11,'var(--text)');
    p.tags.forEach((tag,j)=>{const x=28+j*135;pb+=rect(x,160,122,30,c.shades[0],7)+txt(x+10,180,tag,10,c.text);});
    pb+=txt(590,204,'OPEN REPOSITORY  ↗',10,'var(--muted)','text-anchor="end"');
    await save(`project-${i+1}-${mode}`,630,225,c,pb,`${p.name}: ${p.description}`,p.name+p.description+p.tags.join(' '));
  }

  const linkItems=[['INSTAGRAM',config.links.instagram,'IG'],['GITHUB',config.links.github,'GH'],['LINKEDIN',config.links.linkedin,'in'],['EMAIL',config.links.email,'@']];
  for(let i=0;i<linkItems.length;i++) {
    const [label,url,mark]=linkItems[i];let b=rect(2,2,296,86,c.bg,12,'stroke="var(--border)" stroke-width="2"');
    b+=`<circle cx="42" cy="44" r="20" fill="${c.shades[1]}"/>`+(label==='GITHUB'?logo('GitHub',31,33,22,c.text):label==='LINKEDIN'?logo('LinkedIn',31,33,22,c.text):txt(42,50,mark,16,'var(--text)','text-anchor="middle" font-weight="700"'));
    b+=txt(76,40,label,12,'var(--text)','font-weight="700"')+txt(76,60,url?'OPEN LINK  ↗':'ADD URL IN CONFIG',9,'var(--muted)');
    await save(`link-${i+1}-${mode}`,300,90,c,b,`${label} link`,label);
  }
  let fb=txt(40,40,'$ git push origin main',15,'var(--text)');
  for(let i=0;i<48;i++) fb+=`<rect class="tile" style="--d:${(i*.025).toFixed(3)}s" x="40" y="58" width="14" height="12" rx="2" transform="translate(${i*19} 0)" fill="${c.shades[Math.min(4,1+Math.floor(i/12))]}"/>`;
  fb+=txt(40,103,'Everything up-to-date',13,'var(--muted)');
  await save(`footer-${mode}`,1280,130,c,fb,'Git push complete');
}

// README image blocks: each SVG gets light/dark variants; clickable project/link cards are wrapped individually.
const picture=(name,alt,width='100%')=>`<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}" /></picture>`;
const projectCards=config.projects.map((p,i)=>`<a href="${esc(p.url)}">${picture(`project-${i+1}`,`${p.name}: ${p.description}`,'100%')}</a>`);
const linkCards=linkItemsForReadme(config.links).map((l,i)=>l.url?`<a href="${esc(l.url)}">${picture(`link-${i+1}`,`${l.label} profile link`,'100%')}</a>`:picture(`link-${i+1}`,`${l.label} link — add URL in config`,'100%'));
const readme=`<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run build. -->\n${picture('header',`${config.name} — ${config.role}`)}\n\n${picture('about','About me as a git commit log')}\n\n${picture('stack','Technology stack')}\n\n<table><tr><td width="49%">${picture('stats','GitHub activity statistics')}</td><td width="49%">${picture('languages','Programming language distribution')}</td></tr></table>\n\n${picture('streak','Contribution calendar and streak')}\n\n${picture('projects-heading','Selected projects')}\n\n<table><tr><td width="49%">${projectCards[0]}</td><td width="49%">${projectCards[1]}</td></tr><tr><td width="49%">${projectCards[2]}</td><td width="49%">${projectCards[3]}</td></tr></table>\n\n<table><tr>${linkCards.map(x=>`<td width="23%">${x}</td>`).join('')}</tr></table>\n\n${picture('footer','Git push completed')}\n`;
await writeFile(join(root,'README.md'),readme);

function linkItemsForReadme(links) { return [
  {label:'Instagram',url:links.instagram}, {label:'GitHub',url:links.github},
  {label:'LinkedIn',url:links.linkedin}, {label:'Email',url:links.email}
]; }
console.log(`Rendered ${await countSvg()} SVG cards in light and dark mode${sample?' using labelled sample data':' using live GitHub data'}.`);
async function countSvg(){const {readdir}=await import('node:fs/promises');return (await readdir(cardsDir)).filter(x=>x.endsWith('.svg')).length;}
