"use strict";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const P=window.ROL_DATA; // viene de js/datos.js
/* baja: desde esa fecha la persona ya no aparece en el rol ni se manda a TimeBlock (jubilación, renuncia, cambio de área) */
const bajaLun=b=>{const [y,m,d]=b.split("-").map(Number),x=new Date(y,m-1,d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
const actW=(p,W)=>!p.baja||W<bajaLun(p.baja),act=p=>actW(p,S.week);
const AREAS=[...new Set(P.map(p=>p.area))];
const ROT_AREAS=["ENVASE","PALETIZADORA","GRANEL"];
const MSUN={ENVASE:2,PALETIZADORA:2,GRANEL:0};
const MINS={ENVASE:{T1:3,T2:2,T3:2},PALETIZADORA:{T1:1,T2:1,T3:2},GRANEL:{T1:1,T2:1,T3:1}};
const DN=["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const KINFO={T1:"Turno 1",T2:"Turno 2",T3:"Turno 3",D:"Descanso",V:"Vacaciones",INC:"Incapacidad",PER:"Permiso",CAP:"Capacitación",A:"Agregado",FES:"Festivo",F:"Falta",ASU:"Asueto",SUS:"Suspensión",X:"Otro",N:"Sin dato"};
const SHORT={T1:"1",T2:"2",T3:"3",D:"D",V:"V",INC:"INC",PER:"PER",CAP:"CAP",A:"A",FES:"FES",F:"F",ASU:"ASU",SUS:"SUS",X:"·",N:"—"};
/* Días de descanso obligatorio (Ley Federal del Trabajo, art. 74) */
function nthMon(y,m,n){const d=new Date(y,m,1);const off=(8-d.getDay())%7;return new Date(y,m,1+off+7*(n-1))}
const FEST_C={};function isFest(s){const y=+s.slice(0,4);if(!FEST_C[y]){const l=[y+"-01-01",y+"-05-01",y+"-09-16",y+"-12-25",d2s(nthMon(y,1,1)),d2s(nthMon(y,2,3)),d2s(nthMon(y,10,3))];if((y-2024)%6===0)l.push(y+"-10-01");FEST_C[y]=new Set(l)}return FEST_C[y].has(s)}
function d2s(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function addD(s,n){const d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return d2s(d)}
function fDs(s){return +s.slice(8,10)+" "+MES[+s.slice(5,7)-1]}
const S={week:"2026-11-09",min:"2026-10-26",max:"2027-01-04",area:"",edits:{},apr:{},imp:{},meta:{},tx:{},tab:"rol",memo:new Map()};
P.forEach(p=>{Object.keys(p.days).forEach(d=>{if(p.days[d][0]==="F"&&isFest(d))p.days[d]=["FES",p.days[d][1]||""]});p.days0=Object.assign({},p.days)});
{const t=new Date(),mo=d2s(new Date(t.getFullYear(),t.getMonth(),t.getDate()-((t.getDay()+6)%7)));if(mo>=S.min&&mo<=S.max)S.week=mo}

/* turno fijo: las últimas 6 semanas con turno, todas iguales */
function computeFixed(){P.forEach(p=>{const wk=new Map();Object.entries(p.days).forEach(([d,c])=>{if(!/^T/.test(c[0]))return;const dt=new Date(d+"T12:00:00"),dw=(dt.getDay()+6)%7;if(dw===6)return;const m=addD(d,-dw);(wk.get(m)||wk.set(m,[]).get(m)).push(+c[0][1])});
  const ws=[...wk.keys()].sort().slice(-6).map(k=>maj(wk.get(k)));p.fixed=ws.length>=6&&ws.every(t=>t===ws[0])?ws[0]:null})}
computeFixed();
function maj(a){const c={};a.forEach(x=>c[x]=(c[x]||0)+1);let b=null;for(const k in c)if(b===null||c[k]>c[b])b=k;return b===null?null:+b}

const ROT3={3:2,2:1,1:3},ROT4={3:2,2:1,1:4,4:3},R4_AREAS=["ENVASE","MANTENIMIENTO"];
function rot(p,t){return (R4_AREAS.includes(p.area)?ROT4:ROT3)[t]||t}
const num=c=>c==="A"?4:/^T[123]$/.test(c)?+c[1]:0;
function weekTurn(p,W,depth){const ts=[];for(let i=0;i<6;i++){const v=num(cell(p,W,i,depth).c);if(v)ts.push(v)}return maj(ts)}
function weekAll(p,W,code,depth){for(let i=0;i<6;i++)if(cell(p,W,i,depth).c!==code)return false;return true}
function propTurn(p,W,depth){depth=depth||0;if(depth>25)return null;const W1=addD(W,-7);
  if(!p.fixed&&cell(p,W1,6,depth+1).c==="T3"&&weekTurn(p,W1,depth+1)!==3)return 3;
  for(let k=1;k<=12;k++){const t=weekTurn(p,addD(W,-7*k),depth+k);if(t){if(p.fixed)return p.fixed;let x=t;for(let j=0;j<k;j++)x=rot(p,x);return x}}return null}
function cell(p,W,i,depth){
  const key=p.id+"|"+W+"|"+i;if(S.memo.has(key))return S.memo.get(key);
  const day=addD(W,i);let r;
  const e=(S.edits[W]||{})[p.id];
  if(e&&e[i])r={c:e[i].c,n:e[i].n||"",src:"e"};
  else if(p.days[day])r={c:p.days[day][0],n:p.days[day][1]||"",src:"x"};
  else if(W<"2026-08-03"||(depth||0)>25)r={c:"N",n:"",src:"n"};
  else if(weekAll(p,addD(W,-7),"INC",(depth||0)+1))r={c:"INC",n:"",src:"p"};
  else{const t=propTurn(p,W,depth);if(!t)r={c:"N",n:"",src:"n"};else{const sun=isSun(p,W,t,depth);let rest=-1;
    if(sun){const peers=P.filter(q=>q.area===p.area&&actW(q,W)&&!captured(q,W)&&!weekAll(q,addD(W,-7),"INC",(depth||0)+1)).filter(q=>{const tq=q===p?t:propTurn(q,W,depth);return tq&&isSun(q,W,tq,depth)});rest=peers.indexOf(p)%2===1?4:5}
    const code=t===4?"A":"T"+t;r={c:i===6?(sun?"T3":"D"):(i===rest?"D":code),n:"",src:"p"};if(r.c!=="T3"&&r.c!=="D"&&isFest(day))r.c="FES"}}
  S.memo.set(key,r);return r}
const SUN_AREAS=["ENVASE","PALETIZADORA","MANTENIMIENTO"];
function captured(p,W){for(let i=0;i<7;i++)if(p.days[addD(W,i)])return true;return false}
function isSun(p,W,t,depth){if(!SUN_AREAS.includes(p.area)||t===3||p.fixed)return false;let tn=rot(p,t);const cap=capturedTurn(p,addD(W,7));if(cap)tn=cap;return tn===3}
function capturedTurn(p,W){const e=(S.edits[W]||{})[p.id]||{},ts=[];for(let i=0;i<6;i++){const c=e[i]?e[i].c:(p.days[addD(W,i)]||[])[0];const v=c?num(c):0;if(v)ts.push(v)}return maj(ts)}
function weekCells(p,W){return DN.map((_,i)=>cell(p,W,i,0))}
function people(){return P.filter(p=>act(p)&&(!S.area||p.area===S.area))}

/* ---------- alertas ---------- */
const H={T1:[7,15],T2:[15,23],T3:[23,31]};
function alerts(W){const out=[];
  ROT_AREAS.forEach(a=>{const ps=P.filter(p=>p.area===a&&actW(p,W));for(let i=0;i<6;i++)if(!isFest(addD(W,i)))["T1","T2","T3"].forEach(t=>{const n=ps.filter(p=>cell(p,W,i,0).c===t).length,m=MINS[a][t],an=a[0]+a.slice(1).toLowerCase();if(!n)out.push({lvl:"bad",t:`${an}: nadie en ${KINFO[t].toLowerCase()} el ${DN[i].toLowerCase()} ${fDs(addD(W,i))}.`,a,i,turn:t});else if(n<m)out.push({lvl:"w",t:`${an}: ${n} en ${KINFO[t].toLowerCase()} el ${DN[i].toLowerCase()} ${fDs(addD(W,i))} (lo normal es ${m}).`,a,i,turn:t})});
    const ns=ps.filter(p=>cell(p,W,6,0).c==="T3").length,ms=MSUN[a],an=a[0]+a.slice(1).toLowerCase();if(ns<ms)out.push({lvl:ns?"w":"bad",t:`${an}: ${ns} para el tercer turno del domingo ${fDs(addD(W,6))} (lo normal es ${ms}).`,a,i:6,turn:"T3"})});
  P.filter(p=>actW(p,W)).forEach(p=>{const cs=weekCells(p,W);if(cs.every(c=>c.c==="N"))return;
    if(!cs.some(c=>/^(D|FES|V|INC|PER|ASU|SUS)$/.test(c.c)))out.push({lvl:"bad",t:`${p.nombre}: sin día de descanso esta semana.`,p:p.id});
    const prevSun=cell(p,addD(W,-7),6,0);const seq=[prevSun,...cs];
    for(let i=1;i<seq.length;i++){const a=seq[i-1].c,b=seq[i].c;if(H[a]&&H[b]){const gap=(H[b][0]+24)-H[a][1];if(gap<=8)out.push({lvl:"w",t:`${p.nombre}: ${KINFO[a]} → ${KINFO[b]} el ${DN[i-1].toLowerCase()}, solo ${gap} h de descanso entre jornadas.`,p:p.id,i:i-1})}}});
  const im=S.imp[W];if(im&&im.difs)im.difs.filter(d=>d.seq).forEach(d=>{const p=P.find(q=>q.id===d.pid);if(p)out.push({lvl:"w",t:`${p.nombre}: ${difTxt(d)}. Revisa que esté bien.`,p:d.pid})});
  return out.concat(txAlerts(W))}
const tl=n=>n===4?"agregado":n+".º turno";
const difTxt=d=>d.seq?`en el Excel regresa al turno de hace dos semanas (${d.seq.map(tl).join(" → ")}), no sigue la rotación`:"";

/* ---------- Excel del rol: lo cargado manda sobre la propuesta ---------- */
function applyImports(){P.forEach(p=>{p.days=Object.assign({},p.days0)});
  Object.keys(S.imp).forEach(W=>{const im=S.imp[W],rs=Object.values(im.dias);
    const fes=[0,1,2,3,4,5,6].map(i=>{const tot=rs.filter(r=>r.c[i]).length,nf=rs.filter(r=>r.c[i]==="F").length;return isFest(addD(W,i))||(tot>0&&nf/tot>=.6)});
    P.forEach(p=>{const r=im.dias[p.id];if(!r)return;r.c.forEach((c,i)=>{if(c)p.days[addD(W,i)]=[c==="F"&&fes[i]?"FES":c,r.n[i]||""]})})});
  computeFixed()}
const nrm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase().replace(/[^A-Z0-9 ]/g," ").replace(/\s+/g," ").trim();
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let pr=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,pr+(a[i-1]===b[j-1]?0:1));pr=t}}return d[b.length]}
const STOP=new Set(["DE","DEL","LA","LAS","LOS","Y"]);
const toks=s=>nrm(s).split(" ").filter(t=>t.length>=3&&!STOP.has(t)&&!/^\d+$/.test(t));
/* Lo que se escribe en la celda del Excel → código de la página */
function xcode(v){if(v===null||v===undefined||v==="")return null;
  if(typeof v==="number")return [1,2,3].includes(v)?["T"+v,""]:["X",String(v)];
  const raw=String(v).trim();if(!raw)return null;const u=nrm(raw);
  let m=u.match(/^([123])(?: (.*))?$/);if(m)return ["T"+m[1],raw.replace(/^\s*[123]\s*/,"")];
  const W1=u.split(" ")[0],rest=raw.replace(/^\s*\S+\s*/,"");
  if(/^(D|DESC|DESCANSO)$/.test(u))return ["D",""];
  if(/^(V|VAC|VACACIONES)$/.test(W1))return ["V",rest];
  if(/^(INC|INCAP|INCAPACIDAD)$/.test(W1))return ["INC",rest];
  if(/^(ASU|ASUETO)$/.test(W1))return ["ASU",rest];
  if(/^(SUS|SUSP|SUSPENSION)$/.test(W1))return ["SUS",rest];
  if(/^(P|PER|PERMISO|PGS|PSG|PDE)$/.test(W1))return ["PER",/^P(GS|SG|DE)$/.test(W1)?raw:rest];
  if(/^(TSL|CAP|CURSO|CAPACITACION)$/.test(W1))return ["CAP",W1==="TSL"?"TSL":rest];
  if(/^(FES|FESTIVO|DF)$/.test(W1))return ["FES",rest];
  if(/^(F|FALTA)$/.test(W1))return ["F",rest];
  if(/^(A|AGREGADO)$/.test(W1))return ["A",rest];
  return ["X",raw]}
function cellDate(c){if(!c)return null;const v=c.v;
  if(typeof v==="number"&&v>30000&&v<80000){const d=XLSX.SSF.parse_date_code(v);return d.y+"-"+String(d.m).padStart(2,"0")+"-"+String(d.d).padStart(2,"0")}
  if(typeof v==="string"){const m=v.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);if(m)return m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0")}
  return null}
function readRol(wb,W){
  const order=[...wb.SheetNames].sort((a,b)=>(nrm(b)==="ROL OFICIAL")-(nrm(a)==="ROL OFICIAL"));
  for(const name of order){const ws=wb.Sheets[name];if(!ws||!ws["!ref"])continue;const rg=XLSX.utils.decode_range(ws["!ref"]);
    const at=(r,c)=>ws[XLSX.utils.encode_cell({r,c})];
    for(let r=rg.s.r;r<=Math.min(rg.e.r,rg.s.r+12);r++){
      let cN=-1,cNom=-1,cA=-1;
      for(let c=rg.s.c;c<=Math.min(rg.e.c,rg.s.c+8);c++){const t=nrm(at(r,c)&&at(r,c).v);if(cN<0&&t.startsWith("NOMBRE"))cN=c;else if(cNom<0&&t.includes("NOMINA"))cNom=c;else if(cA<0&&t==="AREA")cA=c}
      if(cN<0)continue;
      const cols=[];for(let i=0;i<7;i++){const want=addD(W,i);let f=-1;for(let rr=Math.max(rg.s.r,r-2);rr<=r&&f<0;rr++)for(let c=cN+1;c<=rg.e.c;c++)if(cellDate(at(rr,c))===want){f=c;break}cols.push(f)}
      if(cols.every(c=>c<0))continue;
      const rows=[];let area="";
      for(let rr=r+1;rr<=rg.e.r;rr++){const a=cA>=0&&at(rr,cA)?String(at(rr,cA).v).trim().toUpperCase():"";if(a)area=a;
        const nm=at(rr,cN)?String(at(rr,cN).v).trim():"";if(!nm)continue;if(nrm(nm).startsWith("SECUENCIA"))break;
        const nomV=cNom>=0&&at(rr,cNom)?at(rr,cNom).v:null;
        const cs=cols.map(c=>c<0?null:xcode(at(rr,c)&&at(rr,c).v));if(cs.every(x=>!x))continue;
        rows.push({nombre:nm,area,nom:typeof nomV==="number"&&nomV>1000?nomV:(+String(nomV||"").replace(/\D/g,"")>1000?+String(nomV).replace(/\D/g,""):null),cs})}
      return {hoja:name,cols,rows}}}
  return null}
function matchRow(row,used){
  if(row.nom){const p=P.find(q=>q.nom===row.nom);if(p)return p}
  const ex=toks(row.nombre);if(ex.length<2)return null;
  const sc=P.map(p=>{const pt=new Set([...toks(p.nombre),...toks((p.tb||"").replace(/\[.*\]/,""))]);let m=0;
    ex.forEach(t=>{if(pt.has(t)||[...pt].some(u=>t.length>=5&&u.length>=5&&lev(t,u)<=1))m++});
    return {p,m,s:m/ex.length+(row.area&&p.area===row.area?.25:0)}}).filter(x=>x.m>=2).sort((a,b)=>b.s-a.s);
  if(!sc.length)return null;if(sc[1]&&sc[0].s-sc[1].s<.2)return null;return sc[0].p}
async function importExcel(file){
  if(typeof XLSX==="undefined")return toast("No se pudo cargar la librería de Excel. Revisa el internet y recarga.");
  const W=S.week;let wb;
  try{wb=XLSX.read(await file.arrayBuffer(),{type:"array"})}catch(e){return toast("No pude abrir ese archivo. ¿Es un Excel (.xlsx)?")}
  const R=readRol(wb,W);
  if(!R)return toast(`No encontré la semana del ${fDs(W)} al ${fDs(addD(W,6))} en el Excel. Revisa que el renglón de fechas de arriba la tenga.`);
  const keepImp=S.imp[W];delete S.imp[W];applyImports();S.memo.clear();
  const prev={};P.forEach(p=>{if(p.fixed)return;prev[p.id]=[weekTurn(p,addD(W,-14),0),weekTurn(p,addD(W,-7),0)]});
  if(keepImp)S.imp[W]=keepImp;applyImports();S.memo.clear();
  const dias={},faltan=[],rep=[];
  R.rows.forEach(row=>{const p=matchRow(row);if(!p){faltan.push(row.nombre.replace(/\s+/g," ")+(row.area?" ("+row.area.toLowerCase()+")":""));return}
    if(dias[p.id]){rep.push(row.nombre.trim());return}
    dias[p.id]={c:row.cs.map(x=>x?x[0]:""),n:row.cs.map(x=>x&&x[1]?x[1]:"")}});
  const sin=P.filter(p=>!dias[p.id]&&actW(p,W)).map(p=>p.nombre);
  const hadEd=Object.keys(S.edits[W]||{}).length,wasApr=!!S.apr[W];
  const difs=[];Object.entries(dias).forEach(([pid,r])=>{const ts=r.c.slice(0,6).map(c=>num(c)).filter(Boolean),ex=maj(ts);const pv=prev[pid];if(ex&&pv&&pv[0]&&pv[1]&&ex===pv[0]&&ex!==pv[1]&&ex!==rot(P.find(q=>q.id===pid),pv[1])&&ts.length>=3)difs.push({pid,seq:[pv[0],pv[1],ex]})});
  S.imp[W]={archivo:file.name,hoja:R.hoja,ts:Date.now(),por:ME.id||"",dias,faltan,repetidos:rep,sin,difs,dc:R.cols.filter(c=>c>=0).length};
  delete S.edits[W];delete S.apr[W];
  const m=S.meta[W]=S.meta[W]||{};m.cargas=(m.cargas||0)+1;
  applyImports();save(W);S.tab="rol";render();
  toast(`Listo: ${Object.keys(dias).length} personas cargadas del Excel para el ${fDs(W)} – ${fDs(addD(W,6))}.`+(hadEd||wasApr?" Los cambios y la aprobación anteriores de esta semana se quitaron.":""))}
$("#bImp").onclick=()=>{if(S.apr[S.week])return toast("El rol de esta semana está aprobado. Toca \"Hacer cambios\" para volver a cargar el Excel.");$("#fImp").value="";$("#fImp").click()};
$("#fImp").onchange=e=>{const f=e.target.files&&e.target.files[0];if(f)importExcel(f)};
function dropImport(W){delete S.imp[W];delete S.edits[W];delete S.apr[W];applyImports();save(W);render();toast("Se quitó lo cargado del Excel. La semana vuelve a la propuesta.")}

/* ---------- guardado e historial ---------- */
/* Con la página publicada se guarda en la base de datos de la página (la ven todos los que la abren).
   Abierta como archivo suelto, se guarda solo en este navegador. */
const LSK="cemex.rol.semanas.v1";let DB=null,USER=null;const ME={id:null};
const ST={mode:"none",pend:new Set(),busy:new Set(),t:null,err:false,loaded:false,names:{}};
function weekDoc(W){const im=S.imp[W],m=S.meta[W]||{};const ed={};Object.entries(S.edits[W]||{}).forEach(([pid,o])=>{ed[pid]={};Object.entries(o).forEach(([i,v])=>ed[pid][i]=v.c)});
  return {semana:W,excel:im||null,cambios:ed,aprobado:S.apr[W]||null,subido:m.subido||null,cargas:m.cargas||0,tiempoExtra:S.tx[W]||{},actualizado:Date.now(),por:ME.id||""}}
function hasData(W){return !!(S.imp[W]||S.apr[W]||Object.keys(S.edits[W]||{}).length||(S.meta[W]||{}).subido||Object.keys(S.tx[W]||{}).length)}
function loadDoc(d){const W=d.semana;if(!W||ST.pend.has(W)||ST.busy.has(W))return;
  if(d.excel)S.imp[W]=d.excel;else delete S.imp[W];
  const ed={};Object.entries(d.cambios||{}).forEach(([pid,o])=>{ed[pid]={};Object.entries(o).forEach(([i,c])=>ed[pid][i]={c})});
  if(Object.keys(ed).length)S.edits[W]=ed;else delete S.edits[W];
  if(d.aprobado)S.apr[W]=d.aprobado;else delete S.apr[W];
  if(d.tiempoExtra&&Object.keys(d.tiempoExtra).length)S.tx[W]=JSON.parse(JSON.stringify(d.tiempoExtra));else delete S.tx[W];
  S.meta[W]={subido:d.subido||null,cargas:d.cargas||0,actualizado:d.actualizado||null,por:d.por||""}}
function save(W){ST.pend.add(W);(S.meta[W]=S.meta[W]||{}).actualizado=Date.now();clearTimeout(ST.t);ST.t=setTimeout(flush,700);saveLbl()}
async function flush(){const ws=[...ST.pend];ST.pend.clear();
  if(ST.mode==="db"){for(const W of ws){if(ST.busy.has(W)){ST.pend.add(W);continue}ST.busy.add(W);
      try{const ref=DB.collection("semanas").doc(W);if(hasData(W))await ref.set(weekDoc(W));else await ref.delete();ST.err=false}
      catch(e){ST.err=true;ST.pend.add(W);if(e&&e.code==="unavailable")setTimeout(flush,1500+Math.random()*1500)}
      finally{ST.busy.delete(W)}}}
  else if(ST.mode==="api"){for(const W of ws){if(ST.busy.has(W)){ST.pend.add(W);continue}ST.busy.add(W);
      try{if(hasData(W)){await api("PUT","",{col:"semanas",id:W,data:weekDoc(W)});ETAG[W]="?"}else{await api("DELETE","",{col:"semanas",id:W});delete ETAG[W]}ST.err=false}
      catch(e){ST.err=true;ST.pend.add(W);if(e&&e.code==="clave")askClave();else setTimeout(flush,4000)}finally{ST.busy.delete(W)}}}
  else{try{const all=JSON.parse(localStorage.getItem(LSK)||"{}");ws.forEach(W=>{if(hasData(W))all[W]=weekDoc(W);else delete all[W]});localStorage.setItem(LSK,JSON.stringify(all));ST.err=false}catch(e){ST.err=true}}
  if(ST.pend.size&&!ST.err)ST.t=setTimeout(flush,400);saveLbl()}
/* ---------- servidor propio (Netlify): todos los navegadores ven lo mismo ---------- */
const API="/api/datos";let CLAVE="";try{CLAVE=localStorage.getItem("cemex.rutinas.clave")||""}catch(e){}
async function api(method,qs,body){const r=await fetch(API+(qs||""),{method,cache:"no-store",headers:{"x-clave":CLAVE,"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
  if(r.status===401)throw {code:"clave"};if(!r.ok)throw {code:"http",status:r.status};return r.json()}
const ETAG={};
async function pull(){const {items}=await api("GET","?col=semanas");const need=items.filter(x=>ETAG[x.id]!==x.etag).map(x=>x.id);
  for(let i=0;i<need.length;i+=100){const {docs}=await api("GET","?col=semanas&ids="+need.slice(i,i+100).join(","));Object.entries(docs).forEach(([id,v])=>{if(v)loadDoc(Object.assign({},v,{semana:id}))})}
  let gone=0;Object.keys(ETAG).forEach(W=>{if(!items.some(x=>x.id===W)&&!ST.pend.has(W)&&!ST.busy.has(W)){delete ETAG[W];delete S.imp[W];delete S.edits[W];delete S.apr[W];delete S.tx[W];delete S.meta[W];gone++}});
  items.forEach(x=>ETAG[x.id]=x.etag);
  if(!ST.migr){ST.migr=true;try{const all=JSON.parse(localStorage.getItem(LSK)||"{}");Object.values(all).forEach(d=>{if(d&&d.semana&&!items.some(x=>x.id===d.semana)){loadDoc(d);save(d.semana)}})}catch(e){}}
  if(need.length||gone||ST.pend.size){ST.loaded=true;applyImports();render()}}
function askClave(){const ov=$("#claveOv");if(!ov.hidden)return;ov.hidden=false;$("#claveIn").value="";$("#claveIn").focus()}
$("#claveF").onsubmit=async e=>{e.preventDefault();CLAVE=$("#claveIn").value.trim();
  try{await api("GET","?ping=1");try{localStorage.setItem("cemex.rutinas.clave",CLAVE)}catch(x){}$("#claveOv").hidden=true;$("#claveErr").hidden=true;
    ST.mode="api";ST.err=false;await pull();if(ST.pend.size)flush();ST.loaded=true;applyImports();render();saveLbl();startPoll()}
  catch(x){$("#claveErr").hidden=false}};
let POLL=null;function startPoll(){if(POLL)return;POLL=setInterval(()=>{if(document.visibilityState==="visible"&&!ST.pend.size&&!ST.busy.size)pull().catch(e=>{if(e&&e.code==="clave")askClave()})},20000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")pull().catch(()=>{})})}
function saveLbl(){const el=$("#saveSt");if(!el)return;el.className="savest"+(ST.err?" bad":"");
  el.textContent=ST.err?"No se pudo guardar":ST.pend.size||ST.busy.size?"Guardando…":ST.mode==="db"||ST.mode==="api"?"Guardado":ST.mode==="local"?"Guardado en este navegador":"Sin guardar"}
async function startStore(){
  const use=n=>window.claude&&window.claude.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
  const [db,user]=await Promise.all([use("db"),use("user")]);USER=user;
  if(user){try{ME.id=await user.id()}catch(e){}}
  if(db){DB=db;ST.mode="db";saveLbl();let first=true;
    const tm=setTimeout(()=>{if(first){$("#saveSt").textContent="Sin conexión con lo guardado";}},10000);
    DB.collection("semanas").onSnapshot(snap=>{snap.docs.forEach(d=>{if(d.exists)loadDoc(Object.assign({},d.data(),{semana:d.id}))});
      snap.docChanges().forEach(ch=>{if(ch.type==="removed"&&!ST.pend.has(ch.doc.id)){const W=ch.doc.id;delete S.imp[W];delete S.edits[W];delete S.apr[W];delete S.meta[W]}});
      if(first&&!snap.metadata.fromCache){first=false;clearTimeout(tm)}ST.loaded=true;applyImports();render();saveLbl()},
      e=>{clearTimeout(tm);ST.err=true;saveLbl()});
    return}
  if(location.protocol.startsWith("http")){try{await api("GET","?ping=1");ST.mode="api";saveLbl();await pull();ST.loaded=true;applyImports();render();saveLbl();startPoll();return}
    catch(e){if(e&&e.code==="clave"){ST.mode="api";saveLbl();askClave();return}}}
  ST.mode="local";try{const all=JSON.parse(localStorage.getItem(LSK)||"{}");Object.values(all).forEach(loadDoc)}catch(e){ST.mode="none"}
  ST.loaded=true;applyImports();render();saveLbl()}
async function names(ids){ids=[...new Set(ids.filter(Boolean))].filter(i=>!(i in ST.names));if(!ids.length||!USER)return;
  try{const ps=await USER.profiles(ids);ids.forEach(i=>ST.names[i]=(ps[i]&&ps[i].name)||"");render()}catch(e){}}
const fTs=t=>{if(!t)return "";const d=new Date(t);return d.getDate()+" "+MES[d.getMonth()]+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")};
const who=id=>id&&ST.names[id]?" · "+ST.names[id]:"";
function impBanner(W){const im=S.imp[W];if(!im)return "";const n=Object.keys(im.dias).length;
  const det=[];if(im.faltan.length)det.push(`<li>Renglones del Excel que no encontré en la página: ${esc(im.faltan.join(", "))}.</li>`);
  if(im.repetidos&&im.repetidos.length)det.push(`<li>Renglones repetidos (se tomó el primero): ${esc(im.repetidos.join(", "))}.</li>`);
  if(im.sin.length)det.push(`<li>Sin datos en el Excel esta semana (se queda la propuesta): ${esc(im.sin.join(", "))}.</li>`);
  if(im.difs&&im.difs.filter(d=>d.seq).length)det.push(`<li><b>Revisa:</b> ${im.difs.filter(d=>d.seq).map(d=>{const p=P.find(q=>q.id===d.pid);return esc((p?p.nombre:d.pid)+": "+difTxt(d))}).join("; ")}.</li>`);
  if(im.dc<7)det.push(`<li>El Excel solo trae ${im.dc} de los 7 días de esta semana; los demás se quedan con la propuesta.</li>`);
  return `<div class="banner imp"><div><b>Esta semana viene del Excel</b> ${esc(im.archivo)} · hoja ${esc(im.hoja)} · ${n} personas · cargado el ${fTs(im.ts)}${esc(who(im.por))}. <button type="button" class="lnk" id="bDrop">Quitar lo del Excel</button></div>${det.length?`<ul class="sub">${det.join("")}</ul>`:""}</div>`}
function renderHist(){const ws=[...new Set([...Object.keys(S.imp),...Object.keys(S.apr),...Object.keys(S.edits).filter(W=>Object.keys(S.edits[W]).length),...Object.keys(S.meta).filter(W=>S.meta[W].subido),...Object.keys(S.tx)])].sort().reverse();
  $("#hCnt").textContent=ws.length;
  $("#histNote").textContent=ST.mode==="db"||ST.mode==="api"?"Se guarda en la página: lo ve cualquiera que la abra.":ST.mode==="local"?"Abierta como archivo: se guarda solo en este navegador. Publicada como página, se guarda para todos.":"No hay dónde guardar en esta vista.";
  names([...ws.map(W=>S.imp[W]&&S.imp[W].por),...ws.map(W=>S.apr[W]&&S.apr[W].por)]);
  $("#histBody").innerHTML=ws.length?ws.map(W=>{const im=S.imp[W],a=S.apr[W],m=S.meta[W]||{},ne=Object.values(S.edits[W]||{}).reduce((s,o)=>s+Object.keys(o).length,0);
    return `<tr><td><b>${fDs(W)} – ${fDs(addD(W,6))} ${addD(W,6).slice(0,4)}</b>${W===S.week?' <span class="tag p">en pantalla</span>':""}</td>
      <td>${im?`<span class="tag x">Excel</span> ${esc(im.archivo)}<div class="hint">${Object.keys(im.dias).length} personas${m.cargas>1?" · cargado "+m.cargas+" veces":""}</div>`:'<span class="tag p">Propuesta de la página</span>'}</td>
      <td>${im?fTs(im.ts)+esc(who(im.por)):"—"}</td><td>${ne||"—"}</td><td>${(()=>{const h=txTotal(W);return h?h+" h":"—"})()}</td>
      <td>${a?`<span class="tag ok">Aprobado</span> <span class="hint">${fTs(a.ts)}${esc(who(a.por))}</span>`:'<span class="hint">Pendiente</span>'}</td>
      <td>${m.subido?fTs(m.subido.ts):'<span class="hint">—</span>'}</td>
      <td><button type="button" data-w="${W}" style="padding:4px 10px">Abrir</button></td></tr>`}).join(""):`<tr><td colspan="8" class="hint">Todavía no hay semanas guardadas. Carga el Excel del rol o marca un cambio y aparecerá aquí.</td></tr>`;
  $$("#histBody [data-w]").forEach(b=>b.onclick=()=>{S.week=b.dataset.w;if(S.week<S.min)S.min=S.week;if(S.week>S.max)S.max=S.week;S.tab="rol";render()})}

/* ---------- tiempo extra ---------- */
const TXM={despues:"después del turno",antes:"antes del turno",dia:"todo el día"};
function txOf(W,pid,i){return ((S.tx[W]||{})[pid]||{})[i]||null}
function txSet(W,pid,i,v){S.tx[W]=S.tx[W]||{};const o=S.tx[W][pid]=S.tx[W][pid]||{};if(v)o[i]=v;else delete o[i];if(!Object.keys(o).length)delete S.tx[W][pid];if(!Object.keys(S.tx[W]).length)delete S.tx[W];save(W)}
function txWeek(W,pid){let h=0,d=0;Object.values((S.tx[W]||{})[pid]||{}).forEach(v=>{h+=+v.h||0;d++});return {h,d}}
function txTotal(W){let h=0;Object.keys(S.tx[W]||{}).forEach(pid=>h+=txWeek(W,pid).h);return h}
function txMonth(pid,ym){let h=0;Object.keys(S.tx).forEach(W=>{Object.entries((S.tx[W]||{})[pid]||{}).forEach(([i,v])=>{if(addD(W,+i).slice(0,7)===ym)h+=+v.h||0})});return h}
function txAlerts(W){const out=[];Object.keys(S.tx[W]||{}).forEach(pid=>{const p=P.find(q=>q.id===pid);if(!p)return;const o=S.tx[W][pid],{h,d}=txWeek(W,pid);
    Object.entries(o).forEach(([i,v])=>{if(+v.h>3&&v.m!=="dia")out.push({lvl:"w",t:`${p.nombre}: ${v.h} h de tiempo extra el ${DN[i].toLowerCase()} ${fDs(addD(W,+i))} (más de 3 h en un día).`,p:pid,i:+i});
      const c=cell(p,W,+i,0).c;if(c==="D"||c==="FES")out.push({lvl:"w",t:`${p.nombre}: trabaja su ${c==="D"?"descanso":"día festivo"} el ${DN[i].toLowerCase()} ${fDs(addD(W,+i))}; se paga aparte.`,p:pid,i:+i})});
    if(d>3)out.push({lvl:"w",t:`${p.nombre}: tiempo extra ${d} días esta semana (más de 3 veces).`,p:pid});
    if(h>9)out.push({lvl:"w",t:`${p.nombre}: ${h} h de tiempo extra en la semana; ${h-9} h pasan de 9 y se pagan triples.`,p:pid})});return out}
function txLabel(v){return `${v.h} h ${TXM[v.m]||""}${v.n?" · "+v.n:""}`}
function renderTx(W){const ids=Object.keys(S.tx[W]||{}),ym=addD(W,0).slice(0,7),mes=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"][+ym.slice(5)-1];
  $("#xCnt").textContent=ids.length;const tot=txTotal(W);
  $("#txSum").textContent=ids.length?`${ids.length} ${ids.length===1?"persona":"personas"} · ${tot} h en la semana`:"Sin tiempo extra esta semana.";
  const rows=P.filter(p=>ids.includes(p.id));
  $("#txTbl").innerHTML=`<thead><tr><th>Colaborador</th><th>Área</th>${DN.map((d,i)=>`<th>${d} ${fDs(addD(W,i))}</th>`).join("")}<th>Semana</th><th>Dobles</th><th>Triples</th><th>En ${mes}</th><th>Motivo</th></tr></thead><tbody>`+
    (rows.length?rows.map(p=>{const {h}=txWeek(W,p.id);const notas=[...new Set(Object.values(S.tx[W][p.id]).map(v=>v.n).filter(Boolean))].join(" · ");
      return `<tr><td><b>${esc(p.nombre)}</b></td><td>${esc(p.area[0]+p.area.slice(1).toLowerCase())}</td>${DN.map((_,i)=>{const v=txOf(W,p.id,i);return `<td class="txh ${v&&+v.h>3&&v.m!=="dia"?"over":""}" title="${v?esc(txLabel(v)):""}">${v?v.h:""}</td>`}).join("")}<td class="txh"><b>${h}</b></td><td class="txh">${Math.min(h,9)}</td><td class="txh ${h>9?"over":""}">${Math.max(0,h-9)||""}</td><td class="txh">${txMonth(p.id,ym)}</td><td>${esc(notas)}</td></tr>`}).join(""):`<tr><td colspan="14" class="hint">Nadie tiene tiempo extra esta semana.</td></tr>`)+"</tbody>";
  const A=txAlerts(W);$("#txAl").innerHTML=A.length?A.map(a=>`<li class="w"><i>!</i><span>${esc(a.t)}</span></li>`).join(""):`<li><i style="background:var(--ok-soft);color:var(--ok)">✓</i><span>Sin alertas de tiempo extra.</span></li>`}

/* ---------- render ---------- */
function render(){S.memo.clear();
  const W=S.week,apr=!!S.apr[W];
  $("#wLbl").textContent=`${fDs(W)} – ${fDs(addD(W,6))} ${addD(W,6).slice(0,4)}`;
  $("#wPrev").disabled=W<=S.min;$("#wNext").disabled=W>=S.max;
  $("#stPill").className="state "+(apr?"apr":"prop");$("#stPill").textContent=apr?"Aprobado":"Propuesta";
  $("#bApr").hidden=apr;$("#bReopen").hidden=!apr;$("#bUp").hidden=!apr;$("#bUp2").disabled=!apr;
  const nEd=Object.values(S.edits[W]||{}).reduce((s,o)=>s+Object.keys(o).length,0);
  $$("#steps .step").forEach(s=>{const n=+s.dataset.s;s.className="step"+(apr?" done":n===1&&!nEd?" on":n===2&&nEd?" on":"")});
  const A=alerts(W);const nb=A.filter(a=>a.lvl==="bad").length;
  $("#aCnt").textContent=A.length;$("#aCnt").className="cnt"+(nb?" bad":"");
  $$("#tabs [role=tab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.t===S.tab));
  $$("[data-view]").forEach(v=>v.hidden=v.id!=="v-"+S.tab);
  $("#areaChips").innerHTML=[["","Todas"],...AREAS.map(a=>[a,a[0]+a.slice(1).toLowerCase()])].map(([k,l])=>`<button type="button" class="chip" data-a="${esc(k)}" aria-pressed="${S.area===k}">${esc(l)}</button>`).join("");
  $$("#areaChips [data-a]").forEach(b=>b.onclick=()=>{S.area=b.dataset.a;render()});
  $("#legend").innerHTML=["T1","T2","T3","D","FES","V","INC","PER","CAP","A"].map(k=>`<span><span class="sw k-${k}">${SHORT[k]}</span>${KINFO[k]}</span>`).join("");
  $("#rolBanner").innerHTML=impBanner(W)+(apr?`<div class="banner ok"><b>Rol aprobado.</b> Ya se puede enviar a TimeBlock. Para cambiar algo, toca "Hacer cambios".</div>`:nb?`<div class="banner warn"><b>${nb} ${nb===1?"alerta":"alertas"} de cobertura o descanso.</b> Revísalas en "Cobertura y alertas" antes de aprobar.</div>`:"");
  if($("#bDrop"))$("#bDrop").onclick=()=>{if(S.apr[W])return toast("El rol está aprobado. Toca \"Hacer cambios\" primero.");dropImport(W)};
  const warnSet=new Set(A.filter(a=>a.p&&a.i!=null).map(a=>a.p+"|"+a.i));
  let h=`<thead><tr><th class="nm">Colaborador</th><th>Sem. ant.</th>${DN.map((d,i)=>`<th>${d}<br><span class="mono" style="font-weight:400">${fDs(addD(W,i))}</span></th>`).join("")}</tr></thead><tbody>`;
  const ps=people();let last=null;
  ps.forEach(p=>{if(p.area!==last){last=p.area;h+=`<tr class="ar"><td class="nm">${esc(p.area)}</td><td colspan="8"></td></tr>`}
    const pt=weekTurn(p,addD(W,-7),0);let pc="—";if(pt)pc="T"+pt;else{const cnt={};weekCells(p,addD(W,-7)).slice(0,6).forEach(c=>{if(c.c!=="N")cnt[c.c]=(cnt[c.c]||0)+1});const k=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];if(k)pc=SHORT[k]}
    h+=`<tr><td class="nm"><button type="button" class="who" data-p="${p.id}"><b>${esc(p.nombre)}${p.tb?'<span class="tbb y">TB</span>':'<span class="tbb n">sin TB</span>'}</b><small>${p.nom||"sin nómina"}${p.fixed?" · fijo T"+p.fixed:""}</small></button></td><td class="prev">${pc}</td>`+
      weekCells(p,W).map((c,i)=>`<td class="${warnSet.has(p.id+"|"+i)?"warnc":""}"><button type="button" class="c k-${c.c} ${c.src==="p"?"p":""} ${c.src==="e"?"e":""}" data-p="${p.id}" data-i="${i}" title="${esc(KINFO[c.c]+(c.n?" · "+c.n:""))}">${SHORT[c.c]}${c.n?`<small>${esc(c.n)}</small>`:""}${(()=>{const v=txOf(W,p.id,i);return v?`<span class="txb">+${v.h}h</span>`:""})()}</button></td>`).join("")+`</tr>`});
  $("#grid").innerHTML=h+"</tbody>";
  $$("#grid .c").forEach(b=>b.onclick=e=>openPop(b,b.dataset.p,+b.dataset.i));
  $$("#grid .who").forEach(b=>b.onclick=e=>openPop(b,b.dataset.p,null));
  renderCob(W,A);renderTB(W,apr);renderTx(W);renderHist();saveLbl();
  $("#fixedList").textContent="Turno fijo detectado: "+(P.filter(p=>p.fixed).map(p=>p.nombre+" (T"+p.fixed+")").join(", ")||"nadie")+".";
}
function renderCob(W,A){
  let h=`<table class="cov"><thead><tr><th style="text-align:left">Área · turno</th>${DN.map((d,i)=>`<th>${d} ${fDs(addD(W,i))}</th>`).join("")}</tr></thead><tbody>`;
  ROT_AREAS.forEach(a=>{const ps=P.filter(p=>p.area===a&&actW(p,W));["T1","T2","T3"].forEach(t=>{h+=`<tr><td class="l">${a[0]+a.slice(1).toLowerCase()} · ${t} <span class="hint">(${MINS[a][t]})</span></td>`+[0,1,2,3,4,5,6].map(i=>{const n=ps.filter(p=>cell(p,W,i,0).c===t).length;if(i===6){const m=t==="T3"?MSUN[a]:0;if(!m&&!n)return `<td class="hint">—</td>`;return `<td class="${n<m?(n?"lo":"z"):""}">${n}</td>`}return `<td class="${!n?"z":n<MINS[a][t]?"lo":""}">${n}</td>`}).join("")+"</tr>"})});
  $("#cov").innerHTML=h+"</tbody></table>";
  $("#alerts").innerHTML=A.length?A.map(a=>`<li class="${a.lvl==="w"?"w":""}"><i>${a.lvl==="w"?"!":"×"}</i><span>${esc(a.t)}</span></li>`).join(""):`<li><i style="background:var(--ok-soft);color:var(--ok)">✓</i><span>Sin alertas esta semana.</span></li>`;
}
const TBT={T1:"T01 EO 07:00-15:00",T2:"T02 EO 15:00-23:00",T3:"T03 EO 23:00-07:00",A:"T01 EO 07:00-15:00"};
const JUS={V:{m:"[VAC] Vacaciones",auto:true},INC:{m:"[ENF] Enfermedad general",auto:false,why:"pide serie y folio de la incapacidad del IMSS"},PER:{m:"[PGS] Permiso con goce de sueldo",auto:false,why:"el coordinador decide si es con goce (PGS), sin goce (PSG) o por defunción (PDE)"},CAP:{m:"[TCA] Tiempo de capacitación",auto:false,why:"pide hora de inicio y duración"},F:{m:"Falta",auto:false,why:"si fue disciplinaria va [FDI]; si no, no se pone justificante"},ASU:{m:"Asueto",auto:false,why:"revisar cómo lo maneja RH"},SUS:{m:"Suspensión",auto:false,why:"revisar con RH"},X:{m:"Otro",auto:false,why:"revisar"}};
function rng(W,a,b){return `${DN[a].toLowerCase()} ${fDs(addD(W,a))}${b>a?" – "+DN[b].toLowerCase()+" "+fDs(addD(W,b)):""}`}
function tbActions(p,W){const cs=weekCells(p,W),out=[];let i=0;
  const tc={};cs.forEach(c=>{if(TBT[c.c])tc[c.c]=(tc[c.c]||0)+1});const base=Object.keys(tc).sort((a,b)=>tc[b]-tc[a])[0]||"T1";
  while(i<7){let j=i;while(j+1<7&&cs[j+1].c===cs[i].c)j++;const c=cs[i].c,r=rng(W,i,j),del=addD(W,i),al=addD(W,j);
    if(TBT[c])out.push({auto:true,tipo:"redefinicion",del,al,turno:TBT[c],txt:`${c==="A"?"Agregado":"Redefinición"} ${r} · copiar de ${TBT[c]}`});
    else if(c==="FES"){/* TimeBlock ya trae el festivo: no se registra nada */}
    else if(c==="D"){const near=(i>0&&TBT[cs[i-1].c])?cs[i-1].c:(j<6&&TBT[cs[j+1].c])?cs[j+1].c:base;out.push({auto:true,tipo:"redefinicion",del,al,turno:TBT[near]+" Desc",txt:`Descanso ${r} · copiar de ${TBT[near]} Desc`})}
    else if(JUS[c]){const J=JUS[c];out.push({auto:J.auto,tipo:J.auto?"justificante":"manual",del,al,motivo:J.m,txt:`${J.m} ${r}`+(J.auto?"":" · a mano: "+J.why)})}
    i=j+1}
  Object.entries((S.tx[W]||{})[p.id]||{}).sort((a,b)=>a[0]-b[0]).forEach(([k,v])=>out.push({auto:false,tipo:"manual",del:addD(W,+k),al:addD(W,+k),txt:`Tiempo extra ${DN[k].toLowerCase()} ${fDs(addD(W,+k))}: ${txLabel(v)} · a mano en TimeBlock`}));
  return out}
function renderTB(W,apr){
  const tb=P.filter(p=>p.tb&&actW(p,W));let nA=0,nM=0;
  $("#tbBody").innerHTML=tb.map(p=>{const R=tbActions(p,W);R.forEach(r=>r.auto?nA++:nM++);
    return `<tr><td><b>${esc(p.tb)}</b></td><td>${esc(p.area[0]+p.area.slice(1).toLowerCase())}</td><td><div class="ops">${R.map(r=>`<span class="op ${r.auto?"":"j"}">${esc(r.txt)}</span>`).join("")||'<span class="hint">sin datos</span>'}</div></td></tr>`}).join("");
  $("#tbSum").innerHTML=`<b>${tb.length}</b> colaboradores · <b>${nA}</b> movimientos que hace el bot · <b>${nM}</b> que se hacen a mano (en amarillo).`;
  $("#tbBanner").innerHTML=apr?`<div class="banner ok"><b>Listo para subir.</b> Toca "Subir a TimeBlock" y luego el favorito Bot TimeBlock dentro de TimeBlock.</div>`:`<div class="banner warn"><b>Falta aprobar el rol.</b> Esta es la vista previa de lo que se mandaría; "Subir a TimeBlock" se activa al aprobar.</div>`;
  $("#bBot").disabled=!apr;
  const no=P.filter(p=>!p.tb&&actW(p,W));
  $("#noTb").innerHTML=`<h2>No están en TimeBlock</h2><p class="sub" style="margin:0">Aparecen en el Excel del rol pero no en la lista de TimeBlock de este usuario, así que no se mandan: ${no.map(p=>esc(p.nombre)+" ("+esc(p.area.toLowerCase())+")").join(", ")}.</p>`;
}

/* ---------- edición ---------- */
const OPTS=["T1","T2","T3","D","FES","V","INC","PER","CAP","A","F"];
let popCtx=null;
function openPop(anchor,pid,i){
  const apr=!!S.apr[S.week],whole=i===null;
  if(apr&&whole)return toast("El rol está aprobado. Toca \"Hacer cambios\" para editar. El tiempo extra sí se puede agregar: toca el día.");
  const p=P.find(x=>x.id===pid);popCtx={pid,i};const pop=$("#pop");
  const tx=whole?null:txOf(S.week,pid,i);
  pop.innerHTML=`<h3 id="popT">${esc(p.nombre)}<div class="sub" style="font-family:var(--font-b);font-weight:400">${whole?"Toda la semana":DN[i]+" "+fDs(addD(S.week,i))}</div></h3>
    ${apr?`<div class="sub">Rol aprobado: para cambiar el turno toca "Hacer cambios".</div>`:`<div class="opts">${OPTS.map(k=>`<button type="button" class="k-${k}" data-k="${k}">${KINFO[k]}</button>`).join("")}</div>
    <label><input type="checkbox" id="popAll" ${whole?"checked":""}> Aplicar de lunes a sábado</label>`}
    ${whole?"":`<div class="txbox"><b>Tiempo extra</b>
      <div class="txr"><label>Horas <input type="number" id="txH" min="0.5" max="16" step="0.5" value="${tx?tx.h:2}"></label>
      <select id="txM">${Object.entries(TXM).map(([k,l])=>`<option value="${k}" ${tx&&tx.m===k?"selected":""}>${l[0].toUpperCase()+l.slice(1)}</option>`).join("")}</select></div>
      <input id="txN" maxlength="80" placeholder="Motivo o a quién cubre (opcional)" value="${tx?esc(tx.n||""):""}">
      <div class="row"><button type="button" class="primary" id="txSave">${tx?"Guardar cambio":"Agregar tiempo extra"}</button>${tx?`<button type="button" id="txDel">Quitar</button>`:""}</div></div>`}
    <div class="row">${apr?"<span></span>":`<button type="button" id="popReset">Volver a la propuesta</button>`}<button type="button" id="popX">Cerrar</button></div>`;
  pop.hidden=false;
  const r=anchor.getBoundingClientRect(),pw=pop.offsetWidth,ph=pop.offsetHeight;
  let x=Math.min(Math.max(12,r.left),window.innerWidth-pw-12),y=r.bottom+6;if(y+ph>window.innerHeight-12)y=Math.max(12,r.top-ph-6);
  pop.style.left=x+"px";pop.style.top=y+"px";
  $$("#pop [data-k]").forEach(b=>b.onclick=()=>{setCode(pid,$("#popAll").checked?[0,1,2,3,4,5]:[i],b.dataset.k);closePop()});
  if($("#txSave"))$("#txSave").onclick=()=>{const h=Math.round(parseFloat($("#txH").value)*2)/2;if(!(h>0&&h<=16))return toast("Escribe las horas (por ejemplo 2 o 1.5).");
    txSet(S.week,pid,i,{h,m:$("#txM").value,n:$("#txN").value.trim()});closePop();render();toast(`Tiempo extra guardado: ${h} h.`)};
  if($("#txDel"))$("#txDel").onclick=()=>{txSet(S.week,pid,i,null);closePop();render();toast("Tiempo extra quitado.")};
  if($("#popReset"))$("#popReset").onclick=()=>{const e=(S.edits[S.week]||{})[pid];if(e){if(whole||$("#popAll").checked)delete S.edits[S.week][pid];else delete e[i];if(!Object.keys(S.edits[S.week][pid]||{}).length)delete S.edits[S.week][pid];save(S.week)}closePop();render()};
  $("#popX").onclick=closePop;($("#pop [data-k]")||$("#txH")||$("#popX")).focus();
}
function closePop(){$("#pop").hidden=true;popCtx=null}
function setCode(pid,idx,k){const W=S.week;S.edits[W]=S.edits[W]||{};const e=S.edits[W][pid]=S.edits[W][pid]||{};idx.forEach(i=>{if(i!==null&&i!==undefined)e[i]={c:k}});save(W);render();toast("Cambio marcado.")}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#pop").hidden)closePop()});
document.addEventListener("click",e=>{if(!$("#pop").hidden&&!e.target.closest("#pop")&&!e.target.closest(".c")&&!e.target.closest(".who"))closePop()});

/* ---------- acciones ---------- */
$("#wPrev").onclick=()=>{S.week=addD(S.week,-7);closePop();render()};
$("#wNext").onclick=()=>{S.week=addD(S.week,7);closePop();render()};
$$("#tabs [role=tab]").forEach(b=>b.onclick=()=>{S.tab=b.dataset.t;closePop();render()});
$("#bApr").onclick=()=>{const nb=alerts(S.week).filter(a=>a.lvl==="bad").length;
  if(nb&&!S.confirm){S.confirm=true;toast(`Hay ${nb} alertas. Toca "Aprobar rol" otra vez para aprobar de todos modos.`);setTimeout(()=>S.confirm=false,6000);return}
  S.confirm=false;S.apr[S.week]={ts:Date.now(),por:ME.id||""};save(S.week);closePop();render();toast("Rol aprobado y guardado.")};
$("#bReopen").onclick=()=>{delete S.apr[S.week];save(S.week);render()};
let DL=null;
async function saveFile(name,buf,type){
  if(DL){try{const r=await DL.save({filename:name,data:buf});if(r&&r.status==="saved")toast("Archivo descargado.");return}catch(e){if(e&&e.code!=="unavailable"){toast("No se descargó el archivo.");return}}}
  try{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([buf],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}catch(e){toast("La descarga no está disponible en esta vista.")}}
$("#bXls").onclick=()=>{if(typeof XLSX==="undefined")return toast("No se pudo cargar la librería de Excel.");
  const W=S.week,head=["Área","# Nómina","Nombre del Técnico",...DN.map((d,i)=>d+" "+fDs(addD(W,i)))];
  const rows=[head];let last=null;P.filter(act).forEach(p=>{rows.push([p.area!==last?p.area:"",p.nom||"",p.nombre,...weekCells(p,W).map(c=>/^T/.test(c.c)?c.c[1]+(c.n?" "+c.n:""):c.c==="N"?"":c.c==="X"?c.n:c.c)]);last=p.area});
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:14},{wch:10},{wch:34},...DN.map(()=>({wch:11}))];
  XLSX.utils.book_append_sheet(wb,ws,"Rol "+W);
  const tr=[["Área","# Nómina","Nombre","Fecha","Horas","Cuándo","Motivo"]];P.forEach(p=>Object.entries((S.tx[W]||{})[p.id]||{}).forEach(([i,v])=>tr.push([p.area,p.nom||"",p.nombre,addD(W,+i),+v.h,TXM[v.m]||"",v.n||""])));
  if(tr.length>1){const wt=XLSX.utils.aoa_to_sheet(tr);wt["!cols"]=[{wch:14},{wch:10},{wch:34},{wch:11},{wch:7},{wch:18},{wch:30}];XLSX.utils.book_append_sheet(wb,wt,"Tiempo extra")}saveFile(`Rol_turnos_${W}.xlsx`,XLSX.write(wb,{bookType:"xlsx",type:"array"}),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")};
function botPlan(){const W=S.week;return {tipo:"rol-timeblock",version:1,semana:W,aprobado:S.apr[W]?new Date(S.apr[W].ts).toISOString():null,
    colaboradores:P.filter(p=>p.tb&&actW(p,W)).map(p=>({timeblock:p.tb,nomina:p.nom,area:p.area,acciones:tbActions(p,W),tiempoExtra:Object.entries((S.tx[W]||{})[p.id]||{}).map(([i,v])=>({fecha:addD(W,+i),horas:v.h,cuando:v.m,nota:v.n||""})),dias:weekCells(p,W).map((c,i)=>({fecha:addD(W,i),codigo:c.c,nota:c.n||""}))}))}}
async function copyText(s){try{await navigator.clipboard.writeText(s);return true}catch(e){return false}}
async function upload(){if(!S.apr[S.week])return toast("Primero aprueba el rol.");const ok=await copyText(JSON.stringify(botPlan()));
  (S.meta[S.week]=S.meta[S.week]||{}).subido={ts:Date.now(),por:ME.id||""};save(S.week);
  if(ok)toast("Rol copiado. Ahora cambia a la pestaña de TimeBlock y toca ahí el favorito Bot TimeBlock (no en esta página).");else{toast("No se pudo copiar solo: se descargará el archivo.");$("#bBot").click()}}
$("#bUp").onclick=upload;$("#bUp2").onclick=upload;
const BOT="javascript:"+encodeURIComponent("("+window.BOT_TIMEBLOCK.toString()+")()"); // viene de js/bot.js
$("#botLink").href=BOT;$("#botLink").onclick=e=>{e.preventDefault();toast("Arrástralo a la barra de favoritos; desde aquí no se ejecuta.")};
$("#bBotCopy").onclick=async()=>{toast(await copyText(BOT)?"Código copiado. Crea un favorito y pégalo en la dirección.":"No se pudo copiar.")};
$("#bBot").onclick=()=>{const W=S.week;
  const out={tipo:"rol-timeblock",version:1,semana:W,aprobado:S.apr[W]?new Date(S.apr[W].ts).toISOString():null,
    colaboradores:P.filter(p=>p.tb&&actW(p,W)).map(p=>({timeblock:p.tb,nomina:p.nom,area:p.area,dias:weekCells(p,W).map((c,i)=>({fecha:addD(W,i),codigo:c.c,nota:c.n||""}))}))};
  saveFile(`TimeBlock_rol_${W}.json`,new TextEncoder().encode(JSON.stringify(out,null,1)),"application/json")};
function toast(t){const el=$("#toast");el.textContent=t;el.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>el.hidden=true,4000)}

render();
(async function(){const use=n=>window.claude&&window.claude.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);DL=await use("downloads")})();
startStore();
