{
const $=i=>document.getElementById(i),el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null));return e};
const ls={get(k,d=null){try{return JSON.parse(localStorage.getItem('rpm.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('rpm.'+k,JSON.stringify(v));return true}catch{return false}}};
const MARK={right:['✓','Right'],partly:['~','Partly right'],wrong:['✗','Not yet'],blank:['–','Nothing to mark'],check:['?','Could not be sure']};
// text with $math$ and $$display math$$, always as text or KaTeX, never as markup
function tex(node,s){node.replaceChildren();
  String(s).replace(/\\\$/g,'\u0001').split(/(\$\$[^$]*\$\$|\$[^$]*\$)/).forEach(p=>{const d=p.startsWith('$$'),m=d||p.startsWith('$');
    if(!m){node.append(p.replace(/\u0001/g,'$'));return}
    const e=el(d?'div':'span'),src=p.slice(d?2:1,d?-2:-1);try{katex.render(src,e,{displayMode:d,throwOnError:false,trust:false})}catch{e.textContent=src}node.append(e)});return node}

let now=ls.get('now'),n=ls.get('idx',0),waiting=null,db=null,uid=null,dbState='wait',pages=[],sample=null,sampleState='wait';
let strokes=[],H=1100,undo=[],redo=[],tool='pen',finger=ls.get('finger',false),shown=null,busy=null,savedAs=null,dirty=false,confirmed='';
// A test (mode "test") is marked in one go at the end. test = {id, done, first: {question index: first verdict}}
let test=ls.get('test');const over=()=>now?.mode==='test'&&test?.id===now.id&&test.done,testing=()=>now?.mode==='test'&&!over();
const Q=()=>now?.questions[n],key=()=>`${now?.id}.${n}`;

// ---------- paper
const paper=$('paper'),cv=$('ink'),g=cv.getContext('2d'),desk=$('desk');let sc=1,px=1;
function layout(){const w=paper.clientWidth;if(!w)return;sc=w/W;px=Math.min((devicePixelRatio||1)*sc,Math.sqrt(13e6/(W*H)));
  paper.style.height=H*sc+'px';cv.style.width=w+'px';cv.style.height=H*sc+'px';cv.width=Math.round(W*px);cv.height=Math.round(H*px);
  $('lines').style.height=H+'px';for(const i of['lines','marks'])$(i).style.transform=`scale(${sc})`;redraw()}
// Pen colours come from the swatches, so they follow light and dark paper. There is no red: red is for the marking.
const repaint=()=>{redraw();showFigure()};
const swatches=[...document.querySelectorAll('#colors button')];let ink={},color=ls.get('pen','');
const mix=()=>{ink={};for(const b of swatches)ink[b.dataset.c]=getComputedStyle(b).color;$('pen').style.setProperty('--tip',ink[color]||ink[''])};
const draw=(g,s,from)=>{g.fillStyle=g.strokeStyle=ink[s.c||'']||ink[''];drawStroke(g,s,from)};
if(!swatches.some(b=>b.dataset.c===color))color='';
const showColor=()=>{swatches.forEach(b=>b.ariaPressed=String(b.dataset.c===color));mix()};showColor();
const popup=on=>{$('colors').hidden=!on;$('pen').ariaExpanded=String(on)};
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.penbox'))popup(false)},true);
swatches.forEach(b=>b.onclick=()=>{color=b.dataset.c;ls.set('pen',color);showColor();setTool('pen');popup(false)});
function redraw(){g.setTransform(px,0,0,px,0,0);g.clearRect(0,0,W,H);mix();strokes.forEach(s=>draw(g,s));$('hint').hidden=!!strokes.length;buttons()}
const paperSize=new ResizeObserver(()=>layout());paperSize.observe(paper);
function buttons(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('clear').disabled=!strokes.length;$('correct').textContent=busy?'Stop':testing()?'Finish test':'Correct';$('correct').disabled=!busy&&(!Q()||!testing()&&!strokes.length);$('save').disabled=!!busy||!strokes.length||!dirty&&!!savedAs;$('save').classList.toggle('done',!dirty&&!!savedAs);$('save').ariaLabel=$('save').title=!dirty&&savedAs?'Saved':'Save'}
function change(next){undo.push(strokes);if(undo.length>120)undo.shift();redo=[];strokes=next;dirty=true;save();buttons()}
$('undo').onclick=()=>{if(busy||!undo.length)return;redo.push(strokes);strokes=undo.pop();dirty=true;redraw();save()};
$('redo').onclick=()=>{if(busy||!redo.length)return;undo.push(strokes);strokes=redo.pop();dirty=true;redraw();save()};
$('clear').onclick=()=>{if(busy)return;change([]);redraw();showAttempt(null);save()};
const grow=h=>{if(h>H&&H<6000){H=Math.min(6000,h);layout()}};
function setTool(t){tool=t;$('pen').ariaPressed=String(t==='pen');$('rub').ariaPressed=String(t==='rub')}
// like Apple's own tools: the first tap picks the pen, a tap on the pen in use opens its colours
$('pen').onclick=()=>{if(tool==='pen')popup($('colors').hidden);else setTool('pen')};$('rub').onclick=()=>{popup(false);setTool('rub')};
$('marksT').onclick=()=>{const v=$('marks').hidden;$('marks').hidden=!v;$('marksT').ariaPressed=String(v)};

// ---------- pen: the pencil or mouse writes, a finger moves the page, a resting palm does nothing
let live=null,pan=null,lastPen=-1e9,erased=null;
const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/sc,(e.clientY-r.top)/sc]};
const width=e=>e.pointerType==='pen'&&e.pressure>0?1.7+3.4*Math.pow(e.pressure,.7):3.3;
function addPt(s,e){const[x,y]=pt(e),p=s.p,n=p.length;if(n&&Math.hypot(x-p[n-3],y-p[n-2])<1.4)return;const w=width(e);p.push(x,y,n?p[n-1]*.6+w*.4:w)}
let rubAt=null;
function rub(e){const p=pt(e),a=rubAt||p,n=Math.ceil(Math.hypot(p[0]-a[0],p[1]-a[1])/10)||1;rubAt=p;for(let k=1;k<=n;k++)rubPt(a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n)}
function rubPt(x,y){const R=13;const keep=strokes.filter(s=>{const b=box(s);if(x<b.x0-R||x>b.x1+R||y<b.y0-R||y>b.y1+R)return true;
    for(let i=0;i<s.p.length;i+=3){const a=Math.max(0,i-3),dx=s.p[i]-s.p[a],dy=s.p[i+1]-s.p[a+1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-s.p[a])*dx+(y-s.p[a+1])*dy)/L)):0;if(Math.hypot(x-s.p[a]-t*dx,y-s.p[a+1]-t*dy)<R)return false}return true});
  if(keep.length!==strokes.length){strokes=keep;redraw()}}
// A quick back-and-forth scribble over writing erases it. Returns what is left, or null when it is ordinary writing.
function scribbled(s){
  const p=s.p,b=box(s),w=b.x1-b.x0,h=b.y1-b.y0,diag=Math.hypot(w,h);if(p.length<45||diag<28)return null;
  const k=w>=h?0:1;let len=0,turns=0,dir=0,ref=p[k];const step=Math.max(8,.3*Math.max(w,h));
  for(let i=3;i<p.length;i+=3){len+=Math.hypot(p[i]-p[i-3],p[i+1]-p[i-2]);const v=p[i+k]-ref;
    if(dir>=0&&v>0||dir<=0&&v<0){if(Math.abs(v)>step||dir){ref=p[i+k];dir=dir||Math.sign(v)}}else if(Math.abs(v)>step){turns++;dir=-dir;ref=p[i+k]}}
  if(turns<5||len<4*diag)return null;
  const left=strokes.filter(q=>{let n=0,t=0;for(let i=0;i<q.p.length;i+=3){t++;if(q.p[i]>b.x0-8&&q.p[i]<b.x1+8&&q.p[i+1]>b.y0-8&&q.p[i+1]<b.y1+8)n++}return n<.6*t});
  return left.length<strokes.length?left:null}
// Starts a stroke. The pencil always wins: a palm that is already writing (finger writing on), or an old stroke whose end
// never arrived, must not keep it waiting until the hand is lifted.
function begin(e){
  if(live){if(live.pen)endStroke();else{if(live.er)strokes=erased;erased=null;live=null;redraw()}pens('took over')}
  pan=null;try{cv.setPointerCapture(e.pointerId)}catch{}
  const er=tool==='rub'||(e.buttons&32)||e.button===5||e.pointerType==='eraser';live={id:e.pointerId,er,s:color?{p:[],c:color}:{p:[]},pen:e.pointerType==='pen'};
  if(live.pen){penGap();lastPen=performance.now();pens(touches.size?'pen down with hand resting':'pen down')}
  if(er){erased=strokes;rubAt=null;rub(e)}else{addPt(live.s,e);$('hint').hidden=true}}
const touches=new Set;
for(const t of['pointerdown','pointerup','pointercancel'])addEventListener(t,e=>{if(e.pointerType==='touch'){touches[t==='pointerdown'?'add':'delete'](e.pointerId);if(t==='pointerdown')pens('hand or finger down');if(desk.contains(e.target))hand(t==='pointerdown',e.pointerId)}},true);
desk.addEventListener('pointerdown',e=>{
  const pen=e.pointerType==='pen',touch=e.pointerType==='touch',resting=performance.now()-lastPen<4000; // just after the pencil, a touch is the hand
  if(touch&&(!finger||resting)){if(!finger&&!live&&performance.now()-lastPen>600&&!pan)pan={id:e.pointerId,x:e.clientX,y:e.clientY,go:false,v:0,t:e.timeStamp};return}
  if(e.pointerType==='mouse'&&e.button!==0||live&&!pen||!paper.contains(e.target))return;
  e.preventDefault();if(busy||!Q())return;begin(e);
});
// With a hand on the glass, Safari can hand over the hand's in-between points with the pencil's move. Those are left out.
function points(e){const ev=e.getCoalescedEvents?.()||[],z=ev.at(-1);if(!z)return[e];
  if(ev.some(q=>q.pointerId!==e.pointerId)||Math.hypot(z.clientX-e.clientX,z.clientY-e.clientY)>6){pens('wrong points');return[e]}return ev}
desk.addEventListener('pointermove',e=>{
  // a pencil that is down without a stroke (its start was lost) starts one here
  if(e.pointerType==='pen'&&live?.id!==e.pointerId&&e.pressure>0&&(e.buttons&33)&&!busy&&Q()&&paper.contains(e.target)){pens('start was lost');begin(e);return}
  if(live&&e.pointerId===live.id){if(live.pen)lastPen=performance.now();
    const all=points(e);
    if(live.er){all.forEach(rub);return}
    const from=live.s.p.length;all.forEach(q=>addPt(live.s,q));draw(g,live.s,from);return}
  if(pan&&e.pointerId===pan.id&&!live){const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(!pan.go&&Math.hypot(dx,dy)<9)return;pan.go=true;desk.scrollTop-=dy;desk.scrollLeft-=dx;const dt=Math.max(1,e.timeStamp-pan.t);pan.v=.7*pan.v+.3*(dy/dt);pan.x=e.clientX;pan.y=e.clientY;pan.t=e.timeStamp}
});
function up(e){
  if(live&&e.pointerId===live.id){if(live.pen&&e.type==='pointercancel')pens('cancelled');endStroke();return}
  if(pan&&e.pointerId===pan.id){let v=e.timeStamp-pan.t<60?pan.v*16:0;pan=null;const go=()=>{if(live||pan||Math.abs(v)<.5)return;desk.scrollTop-=v;v*=.94;requestAnimationFrame(go)};go()}
}
function endStroke(){const l=live;live=null;if(l.pen)lastPen=performance.now();
    if(l.er){const was=erased;erased=null;if(was!==strokes){const now=strokes;strokes=was;change(now)}return}
    if(l.s.p.length){const left=scribbled(l.s);if(left){change(left);redraw();return}
      draw(g,l.s);change([...strokes,l.s]);const y=box(l.s).y1;if(y>H-160)grow(H+400)}}
desk.addEventListener('pointerup',up);desk.addEventListener('pointercancel',up);
// Every touch on the paper is cancelled from start to end. Otherwise Safari takes a short pencil stroke for a tap, waits for a
// second tap and swallows the next stroke, or takes a resting hand for a long press.
for(const t of['touchstart','touchmove','touchend','touchcancel'])desk.addEventListener(t,e=>{if(e.cancelable)e.preventDefault();else if(t==='touchstart')pens('touch not cancelable')},{passive:false});
for(const t of['selectstart','dragstart','dblclick'])desk.addEventListener(t,e=>e.preventDefault());
desk.addEventListener('click',e=>{if(e.isTrusted&&e.pointerType!=='mouse')pens('tap on paper')});
desk.addEventListener('contextmenu',e=>e.preventDefault());
// Buttons answer when the finger or pencil lifts. The browser's own click is lost while a palm rests on the paper.
{const taps=new Map;let done=null;const btn=e=>e.target.closest?.('button');
addEventListener('pointerdown',e=>{const b=btn(e);if(b&&e.pointerType!=='mouse')taps.set(e.pointerId,{b,x:e.clientX,y:e.clientY})},true);
addEventListener('pointercancel',e=>taps.delete(e.pointerId),true);
addEventListener('pointerup',e=>{const t=taps.get(e.pointerId);taps.delete(e.pointerId);if(!t||t.b.disabled||!t.b.isConnected||Math.hypot(e.clientX-t.x,e.clientY-t.y)>24)return;
  done={x:e.clientX,y:e.clientY,t:performance.now()};t.b.click()},true);
addEventListener('click',e=>{if(e.isTrusted&&e.detail&&done&&performance.now()-done.t<700&&Math.hypot(e.clientX-done.x,e.clientY-done.y)<30){e.stopImmediatePropagation();e.preventDefault();done=null}},true)}
addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.target.closest?.('input')){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}});

// ---------- the question in hand. Unsaved work stays on this device, only until the next question comes.
let sayT=null;const say=t=>{const s=$('saved');s.textContent=t;s.hidden=!t;clearTimeout(sayT);if(t!=='Saving')sayT=setTimeout(()=>s.hidden=true,t==='Saved'?1800:6000)};
function save(){if(now&&!ls.set('page.'+key(),{s:pack(strokes),h:H,r:shown,as:savedAs,d:dirty}))say('This device is full')}
function forget(id){try{for(const k of Object.keys(localStorage))if(k.startsWith('rpm.page.')&&!k.startsWith(`rpm.page.${id}.`)||/^rpm\.(draft\.|students|attempts|sid|set$|n$)/.test(k))localStorage.removeItem(k)}catch{}}
const good=d=>d&&typeof d.id==='string'&&Array.isArray(d.questions)&&d.questions.length&&d.questions.every(q=>typeof q?.q==='string');
const unsaved=()=>now?.questions.some((_,i)=>{const p=ls.get(`page.${now.id}.${i}`);return p?.s&&p.d});
function arrive(d){if(!good(d)||d.id===now?.id)return;if(busy||live||now&&unsaved()){waiting=d;$('fresh').hidden=false;return}start(d)}
function start(d){now=d;n=0;waiting=null;$('fresh').hidden=true;$('pages').hidden=true;ls.set('now',d);forget(d.id);calcBox.clear();showCalc(false);open()}
$('freshOpen').onclick=()=>{if(!busy&&waiting)start(waiting)};
$('freshSave').onclick=async()=>{if(busy||!waiting)return;const d=waiting;if(await saveAll())start(d)};
// ---------- timer: from 0 when the page opens and on every question; it waits while the page is out of sight
let ran=0,since=0,timed=null;
const elapsed=()=>ran+(since?performance.now()-since:0);
function showTime(){const s=Math.floor(elapsed()/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60;$('time').textContent=(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')}
function restart(){ran=0;since=document.hidden?0:performance.now();showTime()}
$('reset').onclick=restart;setInterval(showTime,250);
document.addEventListener('visibilitychange',()=>{if(document.hidden){ran=elapsed();since=0}else if(!since)since=performance.now();showTime()});
function open(){
  const q=Q();for(const i of['ask','tools','desk'])$(i).hidden=!q;$('empty').hidden=!!q;for(const i of['clock','save','correct'])$(i).hidden=!q;if(q&&timed!==key()){timed=key();restart()}$('title').textContent=now?.title||'Red pen math';if(!q){$('result').hidden=true;showCalc(false);return empty()}
  ls.set('idx',n);undo=[];redo=[];confirmed='';const p=ls.get('page.'+key());strokes=unpack(p?.s);H=Math.max(1100,p?.h||0);savedAs=p?.as||null;dirty=!!p?.d;
  const many=now.questions.length>1;const set=now.questions.filter(x=>!x.like).length;$('meta').textContent=!many&&now.mode!=='test'?'':q.like?`Extra practice, like question ${q.like}`:`${now.mode==='test'?'Test, question':'Question'} ${n+1} of ${set}`;tex($('q'),q.q);if(q.calculator===true)$('meta').textContent+=($('meta').textContent?', calculator':'Calculator')+' allowed';showCalc();figOff=false;showFigure();
  $('prev').hidden=$('next').hidden=!many;$('prev').disabled=!n;$('next').disabled=n>=now.questions.length-1;
  layout();showAttempt(p?.r||null,true);if(over()&&!q.like&&!p?.r){const t=el('button',{textContent:'Test results'});t.onclick=()=>{if(!busy)results()};tell('This page is not corrected yet.');$('result').append(el('div',{className:'acts'},t))}desk.scrollTop=0;buttons();
}
// the calculator: only on questions sent with "calculator": true, and closed until its icon is tapped
const calcBox=makeCalculator($('calc'),ls),showCalc=on=>{const ok=Q()?.calculator===true;$('calcT').hidden=!ok;on=ok&&(on??!$('calc').hidden);$('calc').hidden=!on;$('calcT').ariaExpanded=String(on)};
$('calcT').onclick=()=>showCalc($('calc').hidden);calcBox.shut.onclick=()=>showCalc(false);
// the question's graph: beside the question, larger on a tap, and it can be put away to leave more paper
let figOff=false;const dark=()=>getComputedStyle(paper).backgroundColor!=='rgb(255, 255, 255)';
function figure(f){const e=el('div',{className:'figure'});try{const c=figCanvas(f,3,dark()?FIG_DARK:FIG_LIGHT);c.setAttribute('role','img');c.setAttribute('aria-label',String(f.alt||'Graph for this question'));e.append(c)}catch(x){console.warn('figure',x);e.append(el('p',{className:'dim',textContent:'The graph for this question could not be drawn. Ask Claude in chat to send the question again.'}))}return e}
function showFigure(){const f=Q()?.figure,b=$('fig');$('figT').hidden=!f;b.hidden=!f||figOff;b.replaceChildren();if(!f)return;$('figT').textContent=figOff?'Show graph':'Hide graph';if(!figOff)b.append(figure(f))}
$('figT').onclick=()=>{figOff=!figOff;showFigure()};
$('fig').onclick=()=>{const f=Q()?.figure;if(f&&$('fig').querySelector('canvas')){const e=figure(f);e.classList.add('big');dlgShow(e)}};
document.fonts?.ready.then(()=>showFigure());
function empty(){const T={wait:['Checking for your question',''],ok:['Ask Claude for a question','In a Claude chat, ask for the math you want, such as \u201cone factoring question\u201d. It opens here by itself.'],none:['No question here','This page could not reach your questions. Open it in the Claude app or at claude.ai, signed in.']}[dbState];$('emptyT').textContent=T[0];$('emptyP').textContent=T[1]}
const go=k=>{if(!busy&&now.questions[k]){n=k;open()}};
$('prev').onclick=()=>go(n-1);$('next').onclick=()=>go(n+1);
const at=p=>`data/users/${uid}/lists/${p}`;
async function keep(i){ // one page into the saved list; saving again replaces it
  const p=ls.get(`page.${now.id}.${i}`);if(!p?.s)return true;const q=now.questions[i],id=p.as||Date.now().toString(36)+Math.random().toString(36).slice(2,6),r=p.r;
  const doc={id,title:now.title||'',q:q.q,at:Date.now(),h:p.h,verdict:r?.verdict||null,message:r?.message||'',mistakes:r?.mistakes||[],items:r?.items||[],seed:r?.seed||0};if(q.figure)doc.figure=q.figure;
  await db.doc(at('ink/'+id)).set({s:p.s});await db.doc(at('saved/'+id)).set(doc);
  const c=ls.get(`page.${now.id}.${i}`)||p,same=c.s===p.s&&c.r?.seed===r?.seed;ls.set(`page.${now.id}.${i}`,{...c,as:id,d:!same});
  if(i===n){savedAs=id;dirty=!same;buttons()}return true}
async function saveAll(only){if(!db||!uid){say('Saving needs you to be signed in to Claude');return false}
  say('Saving');try{for(let i=0;i<now.questions.length;i++)if(only==null||i===only){if(only!=null||ls.get(`page.${now.id}.${i}`)?.d)await keep(i)}say('Saved');return true}
  catch(e){console.error(e);say(e?.code==='quota_exceeded'?'No room left. Delete some saved pages.':'Could not save. Tap Save again.');return false}}
$('save').onclick=async()=>{if(busy)return;save();$('save').disabled=true;await saveAll(n);buttons()};

// ---------- result and marks
function showAttempt(a,quiet){shown=a;const r=$('result');r.replaceChildren();r.hidden=!a;$('marksT').hidden=!a?.items?.length;$('marks').hidden=false;$('marksT').ariaPressed='true';
  drawMarks($('marks'),a?.items||[],a?.seed);if(!a)return;if(a.h)grow(a.h);
  const v=a.verdict,b=el('b',{textContent:MARK[v][1],className:v}),sol=el('button',{textContent:'Show solution'}),q=Q();
  sol.onclick=()=>{const o=r.querySelector('.sol');if(o){o.remove();sol.textContent='Show solution';return}sol.textContent='Hide solution';
    r.append(el('div',{className:'sol'},el('strong',{textContent:'Answer: '}),tex(el('span'),q.answer),el('ol',{},...(q.steps||[]).map(s=>tex(el('li'),s)))))};
  const acts=el('div',{className:'acts'},sol);
  if(sample||sampleState==='wait'){const m=el('button',{textContent:'Another like this'});m.onclick=another;acts.append(m)}
  if(over()){const t=el('button',{textContent:'Test results'});t.onclick=()=>{if(!busy)results()};acts.append(t)}
  if(n<now.questions.length-1){const x=el('button',{textContent:'Next question'});x.onclick=()=>$('next').click();acts.append(x)}
  r.append(b,el('p',{textContent:v==='check'?'Claude could not be sure of this page, so it was not marked. Compare your work with the solution, or tap Correct to try again.':a.message+(v==='partly'||v==='wrong'?' Fix it on the page, then tap Correct again.':'')}),acts);
  if(!quiet)desk.scrollTop=0;
}
const ERR={not_granted:'Claude was not allowed to read this page. Reload and choose Allow to get it corrected.',sampling_disabled:'Claude is not available for this account.',images_unavailable:'This view cannot send handwriting to Claude. Open the page in the Claude app or at claude.ai.',rate_limited:'Claude is busy or your usage limit is reached. Wait a little, then tap Correct again.',session_expired:'Please sign in to Claude again.',refused:'Claude could not mark this page. Check that only the math is on it.',invalid_json:'The marking came back garbled. Tap Correct again.'};
function tell(t){const r=$('result');r.hidden=false;r.replaceChildren(el('p',{textContent:t}))}
async function correct(){
  if(busy){busy.abort();return}
  if(testing()){finish();return}
  if(!sample){tell(sampleState==='wait'?'Still connecting to Claude. Try again in a few seconds.':'Correcting needs Claude. Open this page in the Claude app or at claude.ai, signed in.');return}
  const q=Q(),k=key(),ink=strokes,prev=shown;busy=new AbortController();const mineCtl=busy;
  paper.classList.add('busy');$('marks').className='old';buttons();
  const t0=Date.now(),log=note('Correct: '+q.q.slice(0,200));let stage='Reading your work';const tick=()=>tell(`${stage}… ${Math.round((Date.now()-t0)/1000)} s`);tick();const iv=setInterval(tick,1000);
  try{
    const a=await gradePage(sample,q,ink,{signal:mineCtl.signal,confirmed,before:prev?.mistakes?.map(m=>m.what).join(' ')||'',stage:s=>{if(s!==stage)log(s);stage=s}});
    clearInterval(iv);log('verdict '+a.verdict);
    if(a.verdict==='unclear'&&a.unclear.length&&!confirmed){askReading(a);return}
    if(a.verdict==='unclear')a.verdict='check';
    const seed=(Math.random()*1e9)|0,ok=a.verdict!=='check'&&a.verdict!=='blank';
    await document.fonts?.load('26px "Nothing You Could Do"').catch(()=>{});
    const pl=ok?placeMarks(ink,a.rows,a.marks,$('marks'),H,seed):{items:[],height:H};
    const res={verdict:a.verdict,message:a.message,mistakes:ok?a.mistakes:[],items:pl.items,seed,h:pl.height};
    confirmed='';if(key()===k){dirty=true;if(over()&&!q.like&&(!test.first[n]||test.first[n]==='check')){test.first[n]=res.verdict;ls.set('test',test)}showAttempt(res);save()}
  }catch(e){log('ended: '+(e?.code||e));if(e?.code==='cancelled'){if(shown)showAttempt(shown,true);else $('result').hidden=true}else{if(!e?.code)console.error(e);tell(ERR[e?.code]||'The connection to Claude failed. Your work is safe. Tap Correct again.')}}
  finally{clearInterval(iv);busy=null;paper.classList.remove('busy');$('marks').className='';buttons();if(waiting)$('fresh').hidden=false}
}
$('correct').onclick=correct;

// ---------- another question of the same type, written here by Claude and solved twice before it is shown
// A short diary of what was asked of Claude and how it went, so that a problem can be looked up later. No handwriting in it.
const diary=ls.get('diary',[]);let diaryT=null;
function note(what){const e={at:Date.now(),what,steps:[]};diary.push(e);while(diary.length>25)diary.shift();
  const keepIt=()=>{ls.set('diary',diary);clearTimeout(diaryT);diaryT=setTimeout(()=>{if(db&&uid)db.doc(at('log/recent')).set({entries:diary}).catch(()=>{})},800)};
  keepIt();return t=>{if(e.steps.length<40)e.steps.push(`${((Date.now()-e.at)/1000).toFixed(1)} s ${String(t).slice(0,160)}`);keepIt()}}
// Counts of how the pencil and a resting hand behave on this device, to find out why a stroke was lost. No handwriting in it.
const penLog={};let penT=null;
// gaps: ms from pencil up to the next pencil down. hands: [ms from pencil up to hand down, ms the hand stayed, ms from hand up to
// pencil down]. A short last number, time after time, means that the pencil was waiting for the hand.
const gaps=[],hands=[],held=new Map;
function penGap(){const t=performance.now();if(t-lastPen<5000)gaps.push(Math.round(t-lastPen));if(gaps.length>60)gaps.shift();const h=hands.at(-1);if(h&&h.length===2)h.push(Math.round(t-h.up))}
function hand(down,id){const t=performance.now();if(down){held.set(id,[t,t-lastPen]);return}const h=held.get(id);held.delete(id);if(!h||h[1]>5000)return;const x=[Math.round(h[1]),Math.round(t-h[0])];x.up=t;hands.push(x);if(hands.length>30)hands.shift()}
function pens(k){penLog[k]=(penLog[k]||0)+1;if(!penT)penT=setTimeout(()=>{penT=null;if(db&&uid&&!live)db.doc(at('log/pen')).set({at:Date.now(),device:navigator.userAgent,finger,counts:{...penLog},gaps:gaps.join(' '),hands:hands.map(h=>h.join(' ')).join(', ')}).catch(()=>{})},15000)}
async function another(){
  if(busy)return;if(!sample){tell('Still connecting to Claude. Try again in a few seconds.');return}
  if(now.questions.length>=60){tell('This set is full. Ask Claude in chat for a new one.');return}
  save();const q=Q(),like=q.like||n+1,missed=(shown?.mistakes||[]).map(m=>m.what).join(' ');busy=new AbortController();const ctl=busy;buttons();paper.classList.add('busy');
  const t0=Date.now();let stage='Writing a new question',made=null;const log=note('Another like this: '+q.q.slice(0,200));const tick=()=>tell(`${stage}… ${Math.round((Date.now()-t0)/1000)} s`);tick();const iv=setInterval(tick,1000);
  try{made=await newQuestion(sample,q,now.questions,missed,{signal:ctl.signal,log,stage:s=>{stage=s;tick()}});log('ready')}
  catch(e){log('ended: '+(e?.code||e));clearInterval(iv);if(e?.code==='cancelled')showAttempt(shown,true);else{if(!e?.code)console.error(e);showAttempt(shown,true);$('result').append(el('p',{className:'sol',textContent:e?.code==='unsure'?'The new question did not pass its answer check, so it was dropped. Tap Another like this to try again.':MAKE_ERR[e?.code]||'The connection to Claude failed. Tap Another like this to try again.'}))}}
  finally{clearInterval(iv);busy=null;paper.classList.remove('busy');buttons();if(waiting)$('fresh').hidden=false}
  if(made){now.questions.push({...made,like});if(!ls.set('now',now))say('This device is full');n=now.questions.length-1;open()}
}
const MAKE_ERR={slow:'Claude is answering very slowly right now, so this was stopped. Tap Another like this to try again.',not_granted:'Claude was not allowed to write a question. Reload and choose Allow.',sampling_disabled:ERR.sampling_disabled,rate_limited:'Claude is busy or your usage limit is reached. Wait a little, then try again.',session_expired:ERR.session_expired,images_unavailable:'This view cannot show the graph to Claude, so a new question cannot be checked here.',refused:'Claude could not write this question. Try again.'};

// ---------- test mode: nothing is marked until the whole test is finished
const page=i=>i===n?{s:pack(strokes),h:H}:ls.get(`page.${now.id}.${i}`);
const inTest=()=>now.questions.map((q,i)=>i).filter(i=>!now.questions[i].like);
function numbers(f){return el('div',{className:'nums'},...inTest().map(i=>{const[cls,t]=f(i),b=el('button',{className:cls},el('b',{textContent:i+1}),el('span',{textContent:t}));b.onclick=()=>{dlg.close();go(i)};return b}))}
function finish(){save();const all=inTest(),done=all.filter(i=>page(i)?.s).length,b=el('button',{textContent:'Finish and correct',className:'red'});
  b.onclick=()=>{dlg.close();gradeAll()};
  dlgShow(el('h2',{textContent:'Finish the test?'}),el('p',{textContent:`${done} of ${all.length} answered. Claude then corrects every page. Tap a number to go back to that question.`}),numbers(i=>page(i)?.s?['did','Answered']:['','Empty']),b)}
async function gradeAll(){
  if(busy)return;if(!sample){tell(sampleState==='wait'?'Still connecting to Claude. Try again in a few seconds.':'Correcting needs Claude. Open this page in the Claude app or at claude.ai, signed in.');return}
  save();const log=note('Test correction');if(!over()){test={id:now.id,done:true,first:{}};ls.set('test',test)}
  busy=new AbortController();const ctl=busy,todo=inTest().filter(i=>!test.first[i]),total=todo.length;let left=total,err=null;
  paper.classList.add('busy');buttons();
  const put=(i,p,r)=>{if(!ls.set(`page.${now.id}.${i}`,{...p,h:Math.max(p.h||0,r.h),r,d:!!p.s}))say('This device is full');test.first[i]=r.verdict;ls.set('test',test);left--};
  const t0=Date.now(),tick=()=>tell(`Correcting the test: ${total-left} of ${total} pages done… ${Math.round((Date.now()-t0)/1000)} s`);tick();const iv=setInterval(tick,1000);
  await document.fonts?.load('26px "Nothing You Could Do"').catch(()=>{});
  const work=async()=>{while(todo.length&&!err){const i=todo.shift(),q=now.questions[i],p=ls.get(`page.${now.id}.${i}`)||{s:'',h:1100};
    if(!p.s){put(i,p,{verdict:'blank',message:'This one was not answered.',mistakes:[],items:[],seed:0,h:0});continue}
    for(let turn=0;turn<2&&!err;turn++)try{const ss=unpack(p.s),a=await gradePage(sample,q,ss,{signal:ctl.signal,confirmed:'',before:''});
      if(a.verdict==='unclear')a.verdict='check';const ok=a.verdict!=='check'&&a.verdict!=='blank',seed=(Math.random()*1e9)|0,pl=ok?placeMarks(ss,a.rows,a.marks,$('marks'),p.h||1100,seed):{items:[],height:p.h||1100};
      put(i,p,{verdict:a.verdict,message:a.message,mistakes:ok?a.mistakes:[],items:pl.items,seed,h:pl.height});log(`question ${i+1}: ${a.verdict}`);break}
    catch(e){log(`question ${i+1}: ${e?.code||e}`);if(!e?.code)console.error(e);if(e?.code!=='invalid_json'&&e?.code!=='refused')err=e||{}}}};
  await Promise.all([work(),work()]);
  clearInterval(iv);busy=null;paper.classList.remove('busy');open();if(waiting)$('fresh').hidden=false;
  results(err?.code==='cancelled'||!left?'':(ERR[err?.code]||'Some pages could not be corrected.').replace('tap Correct again','tap Correct the rest'));
}
function results(note=''){const all=inTest(),v=i=>test.first[i],right=all.filter(i=>v(i)==='right').length,left=all.filter(i=>!v(i)).length;
  const keepAll=el('button',{textContent:'Save all pages'}),rest=el('button',{textContent:'Correct the rest',className:'red'});
  keepAll.onclick=async()=>{keepAll.disabled=true;keepAll.textContent='Saving';const ok=await saveAll();keepAll.textContent=ok?'Saved':'Save all pages';keepAll.disabled=ok;if(!ok)msg.textContent=$('saved').textContent;buttons()};rest.onclick=()=>{dlg.close();gradeAll()};
  const msg=el('p',{textContent:note||(left?`${left} not corrected yet.`:'Tap a number to see the red marks on that page.')});
  dlgShow(el('h2',{textContent:`${right} of ${all.length} right`}),msg,
    numbers(i=>{const now2=i===n?shown?.verdict:page(i)?.r?.verdict,t=v(i)?(v(i)==='blank'?'Not answered':MARK[v(i)][1]):'Not corrected';return[v(i)||'',v(i)&&v(i)!=='right'&&now2==='right'?t+', now fixed':t]}),
    el('div',{className:'row'},left?rest:null,all.some(i=>page(i)?.s)?keepAll:null))}
function askReading(a){const r=$('result');r.hidden=false;const yes=el('button',{textContent:'Yes, that is what I wrote',className:'red'}),no=el('button',{textContent:'No, I will rewrite it'});
  r.replaceChildren(el('b',{textContent:'I am not sure I can read this'}),el('p',{},'Did you write ',...a.unclear.flatMap((u,i)=>[i?' and ':'',tex(el('span'),`$${u.tex.replace(/\$/g,'')}$`)]),'?'),el('div',{className:'acts'},yes,no));
  yes.onclick=()=>{confirmed=a.unclear.map(u=>`row L${u.line}: ${u.tex}`).join('; ');correct()};no.onclick=()=>{r.hidden=true;confirmed=''}}

// ---------- dialogs
const dlg=$('dlg'),dlgShow=(...k)=>{const c=el('button',{textContent:'Close'});c.onclick=()=>dlg.close();$('dlgb').replaceChildren(...k.filter(Boolean),el('div',{className:'row'},el('span',{className:'grow'}),c));if(!dlg.open)dlg.showModal()};
// ---------- view: paper and colours, remembered on this device
const look={paper:ls.get('paper','graph'),color:ls.get('color','auto'),finger};
function dress(){$('lines').className=look.paper;const r=document.documentElement;if(look.color==='auto')r.removeAttribute('data-look');else r.dataset.look=look.color;repaint()}
$('view').onclick=()=>{const row=(k,name,opts)=>{const w=el('div',{className:'pick'});w.setAttribute('role','group');w.setAttribute('aria-label',name);
    for(const[v,t]of opts){const b=el('button',{textContent:t});b.ariaPressed=String(look[k]===v);b.onclick=()=>{look[k]=v;ls.set(k,v);if(k==='finger')finger=v;else dress();for(const x of w.children)x.ariaPressed=String(x===b)};w.append(b)}
    return[el('h3',{textContent:name}),w]};
  const more=el('button',{textContent:'Add more paper'});more.onclick=()=>{dlg.close();grow(H+600);save();desk.scrollTo({top:desk.scrollHeight,behavior:'smooth'})};
  dlgShow(el('h2',{textContent:'View'}),...row('paper','Paper',[['graph','Graph'],['lined','Lined'],['blank','Blank']]),...row('color','Colors',[['light','Light'],['dark','Dark'],['auto','Same as device']]),...row('finger','Write with',[[false,'Pencil only'],[true,'Pencil or finger']]),Q()?el('div',{className:'row'},more):null)};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>repaint());
const themeSeen=new MutationObserver(()=>repaint());themeSeen.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

// ---------- saved pages
const when=t=>new Date(t).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function showPages(){const p=$('pages');p.hidden=false;const back=el('button',{textContent:'Back',className:'red'});back.onclick=()=>p.hidden=true;
  p.replaceChildren(el('div',{className:'top'},el('h2',{textContent:'Saved pages'}),back),
    el('p',{className:'dim',textContent:pages.length?'Only you can see these.':dbState==='ok'?'Nothing saved yet. Tap Save on a page to keep it here.':'Saved pages are not available in this view.'}),
    ...[...pages].sort((a,b)=>b.at-a.at).slice(0,200).map(a=>{const see=el('button',{textContent:'See page'}),del=el('button',{textContent:'Delete'});see.onclick=()=>seePage(a);
      del.onclick=async()=>{if(del.dataset.sure!=='1'){del.dataset.sure='1';del.textContent='Tap again to delete';setTimeout(()=>{del.dataset.sure='';del.textContent='Delete'},4000);return}
        del.disabled=true;try{await db.doc(at('saved/'+a.id)).delete();await db.doc(at('ink/'+a.id)).delete();pages=pages.filter(x=>x.id!==a.id);if(savedAs===a.id){savedAs=null;dirty=true;save();buttons()}showPages()}catch{say('Could not delete')}};
      return el('div',{className:'try'},el('strong',{textContent:`${a.title||'Question'}${a.verdict?': '+(MARK[a.verdict]?.[1]||''):''}`}),el('div',{className:'row'},see,del),tex(el('p'),a.q),a.figure?figure(a.figure):null,el('p',{className:'dim',textContent:when(a.at)}),...(a.mistakes||[]).map(m=>el('p',{textContent:`${KINDS[m.kind]||''}: ${m.what}`})))}))}
$('list').onclick=()=>{if(!busy){showPages();$('pages').scrollTop=0}};
async function seePage(a){
  const host=el('div'),L=el('div');host.className='sheet';dlgShow(el('h2',{textContent:`${a.title||'Question'}, ${when(a.at)}`}),host);
  let d=null;if(db)try{const s=await db.doc(at('ink/'+a.id)).get();if(s.exists)d=s.data()}catch{}
  if(!d){host.textContent='This page is not on this device.';host.className='';return}
  const ss=unpack(d.s),k=host.clientWidth/W,h=Math.max(200,...ss.map(s=>box(s).y1+60),...(a.items||[]).map(i=>(i.y??i.y1??0)+110)),c=el('canvas');c.width=W*1.5;c.height=h*1.5;c.style.cssText='display:block;width:100%';host.style.height=h*k+'px';
  const x=c.getContext('2d');x.scale(1.5,1.5);mix();ss.forEach(s=>draw(x,s));L.style.cssText=`position:absolute;left:0;top:0;width:${W}px;transform-origin:0 0;transform:scale(${k})`;host.append(c,L);drawMarks(L,a.items||[],a.seed);
}

// ---------- start
if(!good(now))now=null;
if(!Q())n=0;
dress();
if(now)forget(now.id);
open();
const use=k=>window.claude?.use?window.claude.use(k).catch(()=>null):Promise.resolve(null);
use('sample').then(s=>{sample=s;sampleState=s?'ok':'none'});
const off=()=>{clearTimeout(slow);if(dbState!=='ok'){dbState='none';if(!now)empty()}},slow=setTimeout(()=>{if(dbState==='wait'){dbState='none';if(!now)empty()}},15000);
(async()=>{const[d,u]=await Promise.all([use('db'),use('user')]);uid=u?await u.id():null;if(!d||!uid)return off();db=d;
  db.doc(`data/users/${uid}/now`).onSnapshot(s=>{if(s.metadata.fromCache&&!s.exists)return;clearTimeout(slow);dbState='ok';if(s.exists)arrive(s.data());if(!now)empty()},off);
  db.collection(at('saved')).onSnapshot(s=>{pages=s.docs.map(x=>x.data())},()=>{});
})();
}
