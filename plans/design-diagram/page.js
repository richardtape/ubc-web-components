{
const names={small:'How a request is answered',marked:'How a request is answered',large:'How an answer is saved',sequence:'Waiting for feedback',state:'The life of a process',class:'Animals and toys',er:'Customers and orders'}
const kinds=/^(small|marked|large)$/
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
function dia(look,what,screen,words='closed'){
  const flow=kinds.test(what),lay=screen==='phone'?'narrow':flow&&screen==='wide'?'across':'down'
  const d=D[`${look==='board'?'board':'plain'}/${lay}/${what}`],z=look==='board'&&screen==='laptop'?1.12:1
  const svg=d.s.replace(/width="100%"/,`width="${Math.round(d.w*z)}" height="${Math.round(d.h*z)}"`)
  const draw=`<div class="draw" role="img" aria-label="${names[what]}">${svg}</div>`,made='<p class="made">This text was made from the drawing’s source. No person has checked it.</p>'
  const name=`<p class="name">${names[what]}</p>`,list=W[what]
  if(screen==='wide')return `<div class="dg ${look}">${look==='figure'?draw+`<div class="foot">${name}</div>`:name+draw}</div>`
  if(look==='key')return `<div class="dg key">${name}<div class="two">${words==='first'?`<div>${list}${made}</div>${draw}`:`${draw}<div>${list}${made}</div>`}</div></div>`
  const det=`<details${words==='closed'?'':' open'}><summary>Read as text: ${names[what]}</summary>${list}${made}</details>`
  if(look==='board')return `<div class="dg board">${name}${words==='first'?det+draw:draw+det}</div>`
  return `<div class="dg figure">${words==='first'?name+det+draw:draw+`<div class="foot">${name}${det}</div>`}</div>`
}
const $=i=>document.getElementById(i),ids=['look','what','screen','words','scheme']
function show(){const [l,w,s,t,c]=ids.map(i=>$(i).value);const p=$('pane');p.className='pane '+(s==='phone'?'phone ':s==='wide'?'wide ':'')+(c==='dark'?'dark':'');p.style.colorScheme=c;p.innerHTML=dia(l,w,s,t)}
ids.forEach(i=>$(i).addEventListener('change',show));show()
const text={figure:['<h3 style="margin-top:0">What happens when you press Send</h3><p>Your page asks the server for the class list. The server looks at your token first, and only then opens the database.</p>','<p>A token that is too old gets 401, and the page asks you to sign in again.</p>'],key:['<h3 style="margin-top:0">Follow one request</h3><p>Read step 2 with care. Everything after it depends on the answer.</p>',''],board:['','']}
for(const s of document.querySelectorAll('section[data-look]')){const l=s.dataset.look
 s.insertAdjacentHTML('beforeend',`<div class="scenes"><div class="scene"><p>Laptop</p><div class="shot">${text[l][0]}${dia(l,'small','laptop',l==='figure'?'open':'closed')}${text[l][1]}</div></div><div class="scene phone"><p>Phone, 20 boxes</p><div class="shot" tabindex="0" role="region" aria-label="Phone example, ${l}">${dia(l,'large','phone')}</div></div></div>
 <div class="scene beam"><p>Projector</p><div class="shot">${dia(l,'small','wide')}</div></div>
 <h3>Other types</h3><div class="grid">${['sequence','state','class','er'].map(k=>`<div class="shot">${dia(l,k,k==='sequence'?'phone':'laptop')}</div>`).join('')}</div>`)}
$('marks').innerHTML=['figure','key','board'].map(l=>`<div class="shot">${dia(l,'marked','phone')}</div>`).join('')
const bad=(why,k)=>`<div class="shot bad"><strong>We could not draw this diagram.</strong> ${why} Here is what was written:<pre>${esc(S[k])}</pre></div>`
$('bad').innerHTML=bad('Line 2: a box has no closing bracket.','mistake')+bad('We draw five kinds of diagram: flowchart, sequence, state, class and entity relationship.','gantt')
$('dark').innerHTML=['figure','key','board'].map(l=>`<div class="shot dark">${dia(l,'marked','phone')}</div>`).join('')
}
