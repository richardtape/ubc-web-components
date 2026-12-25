import {createMermaid} from '@mermaid-js/mermaid-base'
import fs from 'node:fs'
import {sources} from './sources.mjs'
import {rewrite} from './rewrite.mjs'
import {notAllowed,escape as e} from '/Users/rich/Developer/ubc-web-components/.superpowers/worktrees/diagram/content/src/safe.ts'
const m=createMermaid([]);const ps=[];for(const t of ['flowchart','sequence','state','class','er'])ps.push((await import('@mermaid-js/diagram-'+t)).default)
await m.registerPlugins(ps)
const marked=`flowchart TD
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  C --> E[(Database)]:::important
  E --> F[Send the page]`
const src={small:sources.flowSmall,marked,large:sources.flowLarge,sequence:sources.sequence,state:sources.state,class:sources.klass,er:sources.er}
const current={marked:'C'}
const geo={
 plain:{down:{},across:{},narrow:{flowchart:{nodeSpacing:12,rankSpacing:26,padding:6,wrappingWidth:70,minNodeWidth:40}}},
 board:{down:{flowchart:{curve:'linear',padding:18,nodeSpacing:40,rankSpacing:44},state:{curve:'linear',padding:14}},across:{flowchart:{curve:'linear',padding:18,nodeSpacing:40,rankSpacing:44}},narrow:{flowchart:{curve:'linear',nodeSpacing:14,rankSpacing:30,padding:7,wrappingWidth:70,minNodeWidth:40}}}}
const seq={showSequenceNumbers:true,mirrorActors:false,messageMargin:30}
// ---- throwaway words
function words(k,p){const M=p.parse.model
 if(M.vertices){const n=new Map(M.vertices.map((v,i)=>[v.id,i+1])),t=id=>M.vertices.find(v=>v.id===id).text
  const cls=v=>(v.id===current[k]?' (you are here)':'')+(v.classes??[]).map(c=>` (${c})`).join('')
  const li=v=>{const go=M.edges.filter(x=>x.start===v.id).map(x=>`${x.text?`<i>${e(x.text)}:</i> `:''}<span data-n="${n.get(x.end)}">${e(t(x.end))}</span>`)
   return `<li value="${n.get(v.id)}"><b>${e(t(v.id))}</b>${cls(v)} ${go.length?'<span class="go">goes to</span> '+go.join(', or '):'<span class="go">nothing follows</span>'}</li>`}
  const inG=new Set(M.subgraphs.flatMap(g=>g.nodes??g.members??[]));let o=''
  for(const g of M.subgraphs){const ids=g.nodes??g.members??[];o+=`<h4>${e(g.title??g.text??g.id)}</h4><ol>${M.vertices.filter(v=>ids.includes(v.id)).map(li).join('')}</ol>`}
  const rest=M.vertices.filter(v=>!inG.has(v.id));return o+(o&&rest.length?'<h4>Outside the groups</h4>':'')+`<ol>${rest.map(li).join('')}</ol>`}
 if(M.participants){const nm=id=>M.participants.find(x=>x.id===id).label;let i=0
  const st=l=>l.map(s=>s.kind==='message'?`<li value="${++i}"><b>${e(nm(s.from))}</b> <span class="go">to</span> <b>${e(nm(s.to))}</b>: ${e(s.text)}</li>`:s.kind==='note'?`<li class="note"><b>Note</b> on ${s.participants.map(x=>e(nm(x))).join(' and ')}: ${e(s.text)}</li>`:s.sections.map((x,j)=>`<li class="note"><b>${s.fragment==='loop'?'Repeat':j?'Otherwise':'If'}</b>: ${e(x.label)}<ol>${st(x.statements)}</ol></li>`).join('')).join('')
  return `<ol>${st(M.statements)}</ol>`}
 if(M.transitions){const S=M.states.filter(s=>s.kind==='plain');const n=id=>S.findIndex(s=>s.id===id)+1
  const go=id=>M.transitions.filter(x=>x.from===id).map(x=>`${x.label?`<i>${e(x.label)}:</i> `:''}${n(x.to)?`<span data-n="${n(x.to)}">${e(x.to)}</span>`:'the end'}`).join(', or ')
  return `<ol><li class="note"><b>Start</b> <span class="go">goes to</span> ${go('root_start')}</li>${S.map((s,i)=>`<li value="${i+1}"><b>${e(s.id)}</b> <span class="go">goes to</span> ${go(s.id)}</li>`).join('')}</ol>`}
 if(M.classes?.[0]?.methods){const vis={'+':'public','-':'private'};return `<ol>${M.classes.map((c,i)=>`<li value="${i+1}"><b>${e(c.label)}</b>${[...c.attributes,...c.methods].map(a=>`<br>${a.kind==='method'?`can ${e(a.name)}(${e(a.parameters)})`:`has ${e(a.name)}`} <span class="go">${vis[a.visibility]??''}</span>`).join('')}</li>`).join('')}</ol><ul><li>Dog is a kind of Animal.</li><li>1 Dog owns 0..* Toy.</li></ul>`}
 const card={onlyOne:'one',zeroOrMore:'zero or more',oneOrMore:'one or more'}
 return `<ol>${M.entities.map((c,i)=>`<li value="${i+1}"><b>${e(c.name)}</b>${c.attributes.map(a=>`<br>${e(a.name)} <span class="go">${e(a.type)}${a.keys.length?', '+{PK:'primary key',FK:'foreign key',UK:'unique'}[a.keys[0]]:''}${a.comment?', '+e(a.comment):''}</span>`).join('')}</li>`).join('')}</ol><ul>${M.relationships.map(r=>`<li>${card[r.from.cardinality]==='one'?'One':card[r.from.cardinality]} ${e(r.from.name)} ${e(r.label)} ${card[r.to.cardinality]} ${e(r.to.name)}.</li>`).join('')}</ul>`}
// ---- marks on a node: its number, "Here", "!"
function marks(svg,k){let n=0,o='',at=0;const start=/<g class="(ubc-dia-node [^"]*)" transform="[^"]*">/g
 for(let h;h=start.exec(svg);){let d=1,end=start.lastIndex;const g=/<(\/?)g\b[^>]*>/g;g.lastIndex=end;for(let t;d&&(t=g.exec(svg));){d+=t[1]?-1:1;end=t.index}
  o+=svg.slice(at,h.index)+mark(h[0],h[1],svg.slice(start.lastIndex,end),k,()=>++n);at=end;start.lastIndex=end}
 return o+svg.slice(at)}
function mark(open,c,inner,k,next){
  if(/state-(start|end)/.test(inner))return open+inner
  const n=next(),s=inner.match(/<(rect|polygon|path)([^>]*)>/);if(!s)return open+inner;let x,y
  const N=v=>Number(s[2].match(new RegExp(` ${v}="([^"]*)"`))?.[1])
  if(s[1]==='rect'){x=N('x');y=N('y')}else if(s[1]==='polygon'){const p=s[2].match(/points="([^"]*)"/)[1].split(' ').map(q=>q.split(',').map(Number));x=Math.min(...p.map(q=>q[0]));y=Math.min(...p.map(q=>q[1]));if(p.length===4){x/=2;y/=2}}else{const q=s[2].match(/M(-?[\d.]+),(-?[\d.]+)/);x=+q[1];y=+q[2]}
  let o=`<g class="ubc-dia-number"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13">${n}</text></g>`
  if(cur.ids[n-1]&&cur.ids[n-1]===current[k]){o+=`<g class="ubc-dia-here"><rect x="${-x-34}" y="${y-13}" width="46" height="21" rx="3"/><text x="${-x-11}" y="${y+2.5}" text-anchor="middle" font-size="13">Here</text></g>`;open=open.replace('class="','class="ubc-dia-current ')}
  if(/ubc-dia-warning/.test(c))o+=`<g class="ubc-dia-alert"><circle cx="${-x}" cy="${y}" r="11"/><text x="${-x}" y="${y+5}" text-anchor="middle" font-size="15">!</text></g>`
  return open+inner+o}
const cur={};const D={},W={},names=new Set()
for(const [g,ls] of Object.entries(geo))for(const [l,c] of Object.entries(ls)){
 m.initialize({theme:'neutral',deterministic:true,...c,sequence:l==='narrow'?{...seq,actorMargin:14,width:84,messageMargin:26,wrap:true}:seq})
 for(let [k,s] of Object.entries(src)){const flow=/^(small|marked|large)$/.test(k);if(l==='across'&&!flow)continue
  if(flow)s=s.replace(/^flowchart \w+/,'flowchart '+(l==='across'?'LR':'TD'))
  const p=await m.prepare(s);cur.ids=(p.parse.model.vertices??[]).map(v=>v.id)
  const r=await m.render('x',s,l==='narrow'?{availableWidth:340}:{});const x=rewrite(r.svg);x.names.forEach(n=>names.add(n))
  const out=marks(x.svg,k);const f=notAllowed(out,'diagram');console.log(g,l,k,Math.round(r.width)+'x'+Math.round(r.height),f.join('|'))
  D[`${g}/${l}/${k}`]={s:out,w:Math.round(r.width),h:Math.round(r.height)};W[k]??=words(k,p)}}
fs.writeFileSync('site/drawings.js','window.D='+JSON.stringify(D)+'\nwindow.W='+JSON.stringify(W)+'\nwindow.S='+JSON.stringify({...src,mistake:sources.mistake,gantt:sources.gantt}))
console.log([...names].map(n=>n.slice(10)).join(' '));console.log(W.large.slice(0,900));console.log(fs.statSync('site/drawings.js').size)
