// throwaway: Mermaid svg -> what notAllowed accepts
export function rewrite(svg){
 const root=svg.match(/^<svg ([^>]*)>/)[1]
 const style=(root.match(/ style="([^"]*)"/)?.[1]??'').replace(/&quot;/g,"'")
 const vars=new Map();for(const d of style.split(';')){const i=d.indexOf(':');if(d.startsWith('--_'))vars.set(d.slice(0,i),d.slice(i+1))}
 const names=new Set()
 const full=v=>{for(let n=0;n<20&&/var\(--_/.test(v);n++)v=v.replace(/var\((--_\w+)\)/g,(_,k)=>vars.get(k)??'');return v}
 const short=v=>{const w=full(v);const m=w.match(/^var\((--mermaid-\w+)/);if(m){names.add(m[1]);return `var(${m[1].replace('--mermaid-','--ubc-dia-')})`}return w}
 const unk=new Set()
 let s=svg.replace(/<(\/?)([\w]+)((?: [\w:-]+="[^"]*")*)\s*(\/?)>/g,(all,c,t,at,e)=>{ if(c)return all
  let o='';for(const [,k,v] of at.matchAll(/ ([\w:-]+)="([^"]*)"/g)){
   if(/^(data-|aria-|role|style|font-family|xmlns:|xml:|cursor)/.test(k))continue
   if(t==='svg'&&!/^(xmlns|viewBox|width|height)$/.test(k))continue
   if(k==='class'){o+=` class="${v.split(/\s+/).filter(x=>/^[\w-]+$/.test(x)).map(x=>'ubc-dia-'+x).join(' ')}"`;continue}
   if(k==='font-size'&&v.includes('var('))continue
   o+=` ${k}="${v.includes('var(')?short(v):v}"`}
  return `<${t}${o}${e}>`}).replace(/<\/?a( [^>]*)?>/g,"")
 return {svg:s,names:[...names],raw:[...vars.keys()]}
}
