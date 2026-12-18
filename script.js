const $=id=>document.getElementById(id);
let machine=null, languageSymbols=null;
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function parseLanguage(raw){
 const compact=raw.toLowerCase().replace(/\s+/g,"").replace(/≥/g,">=").replace(/ⁿ/g,"^n");
 const match=compact.match(/^(?:l=)?\{([a-z0-9])\^?n([a-z0-9])\^?n\|n>=1\}$/);
 if(!match || match[1]===match[2]) return null;
 return [match[1],match[2]];
}
function buildMachine(a,b){
 const M="@"; // marker for a-symbols already matched
 const N="%"; // marker for b-symbols already matched
 return {
  states:["q0","q1","q2","q3","qf"],
  symbols:[a,b,M,N,"B"],
  start:"q0",accept:["qf"],
  rules:[
   ["q0",M,"q0",M,"R"],["q0",a,"q1",M,"R"],["q0",N,"q3",N,"R"],
   ["q1",a,"q1",a,"R"],["q1",b,"q2",N,"L"],
   ["q2",a,"q2",a,"L"],["q2",M,"q2",M,"L"],["q2",N,"q2",N,"L"],
   ["q2","B","q0","B","R"],["q3",N,"q3",N,"R"],["q3","B","qf","B","R"]
  ]
 };
}
function renderFunctions(){
 $("functions").classList.remove("placeholder");
 $("functions").innerHTML=machine.rules.map(r=>`<div class="formula">δ(${escapeHTML(r[0])}, ${escapeHTML(r[1])}) = (${escapeHTML(r[2])}, ${escapeHTML(r[3])}, ${r[4]})</div>`).join("");
}
function renderTable(){
 $("table").classList.remove("placeholder");
 let out='<table><thead><tr><th>State</th>'+machine.symbols.map(s=>`<th>${escapeHTML(s)}</th>`).join("")+'</tr></thead><tbody>';
 for(const state of machine.states){
  out+=`<tr><th>${machine.accept.includes(state)?"★ ":""}${state}</th>`;
  for(const sym of machine.symbols){
   const r=machine.rules.find(x=>x[0]===state&&x[1]===sym);
   out+=`<td>${r?`(${r[2]}, ${r[3]}, ${r[4]})`:"—"}</td>`;
  }
  out+="</tr>";
 }
 $("table").innerHTML=out+"</tbody></table>";
}
function renderDiagram(){
 $("diagram").classList.remove("placeholder");
 const pos={q0:[100,150],q1:[270,70],q2:[440,150],q3:[270,270],qf:[570,270]};
 const a=languageSymbols[0],b=languageSymbols[1],M="@",N="%";
 const edges=[
  ["q0","q0",`${M}→${M},R`,100,85],["q0","q1",`${a}→${M},R`,180,90],
  ["q1","q1",`${a}→${a},R`,270,15],["q1","q2",`${b}→${N},L`,360,90],
  ["q2","q2",`${a}/${M}/${N}→same,L`,440,235],["q2","q0",`B→B,R`,250,190],
  ["q0","q3",`${N}→${N},R`,180,235],["q3","q3",`${N}→${N},R`,270,320],
  ["q3","qf",`B→B,R`,420,270]
 ];
 let s=`<svg viewBox="0 0 680 370" xmlns="http://www.w3.org/2000/svg"><defs><marker id="arrow" markerWidth="9" markerHeight="9" refX="8" refY="3" orient="auto"><path d="M0 0 L0 6 L9 3z" fill="#c084fc"/></marker></defs>`;
 s+=`<path d="M35 150 L65 150" stroke="#c084fc" stroke-width="2" marker-end="url(#arrow)"/>`;
 for(const [from,to,label,lx,ly] of edges){
  const [x1,y1]=pos[from],[x2,y2]=pos[to];
  if(from===to) s+=`<path d="M${x1-16} ${y1-24} C${x1-65} ${y1-85},${x1+65} ${y1-85},${x1+16} ${y1-24}" fill="none" stroke="#c084fc" stroke-width="1.6" marker-end="url(#arrow)"/>`;
  else s+=`<path d="M${x1} ${y1} Q${(x1+x2)/2} ${(y1+y2)/2-18} ${x2} ${y2}" fill="none" stroke="#c084fc" stroke-width="1.6" marker-end="url(#arrow)"/>`;
  s+=`<text x="${lx}" y="${ly}" font-size="11" text-anchor="middle">${escapeHTML(label)}</text>`;
 }
 for(const st of machine.states){const [x,y]=pos[st],fin=st==="qf";s+=`<circle cx="${x}" cy="${y}" r="27" fill="${fin?"#3b2050":"#241633"}" stroke="${fin?"#e879f9":"#a855f7"}" stroke-width="2"/>`;if(fin)s+=`<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="#e879f9"/>`;s+=`<text x="${x}" y="${y+5}" text-anchor="middle" font-size="14" font-weight="bold">${st}</text>`;}
 $("diagram").innerHTML=s+"</svg>";
}
function simulate(n){
 const [a,b]=languageSymbols,M="@",N="%";
 let tape=["B",...Array(n).fill(a),...Array(n).fill(b),"B"],head=1,state="q0",ids=[];
 function id(){return tape.slice(0,head).join("")+state+tape.slice(head).join("");}
 ids.push(id());
 for(let step=0;step<1000;step++){
  if(state==="qf")return {ids,accepted:true};
  const read=tape[head]??"B",r=machine.rules.find(x=>x[0]===state&&x[1]===read);
  if(!r)return {ids,accepted:false};
  tape[head]=r[3];state=r[2];head+=r[4]==="R"?1:-1;
  if(head<0){tape.unshift("B");head=0;}
  if(head>=tape.length)tape.push("B");
  ids.push(id());
 }
 return {ids,accepted:false};
}
$("generate").addEventListener("click",()=>{
 const raw=$("language").value.trim();
 $("message").textContent="";
 const parsed=parseLanguage(raw);
 if(!parsed){
  $("message").textContent="Please enter a supported format with two different symbols, such as L = { 0^n 1^n | n >= 1 }. This version supports equal-count blocks xⁿyⁿ (n ≥ 1); it cannot infer an arbitrary language from text alone.";
  return;
 }
 languageSymbols=parsed;
 machine=buildMachine(...parsed);
 renderFunctions();renderTable();renderDiagram();
 const sampleN=2,sim=simulate(sampleN),sample=parsed[0].repeat(sampleN)+parsed[1].repeat(sampleN);
 $("sampleInfo").textContent=`Automatically generated sample input: ${sample} (n=2). The ID places the current state immediately before the symbol being scanned. Markers @ and % represent matched symbols; B is blank.`;
 $("ids").classList.remove("placeholder");
 $("ids").innerHTML=sim.ids.map((v,i)=>`<div class="id">${i+1}. ${escapeHTML(v)}</div>`).join("");
 $("result").classList.remove("placeholder");
 $("result").textContent=sim.accepted?"Result: ACCEPTED":"Result: REJECTED";
});
