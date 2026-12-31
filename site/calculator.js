// A scientific calculator for questions that allow one ("calculator": true). It gives numbers only: no algebra, no solving.
// compute("2×√(9)+1") -> 7. Throws "syntax" for an unfinished entry and "undefined" for no real value.
function compute(src,{deg=true,ans=0}={}){
  const T=[],re=/\s*(\d+\.?\d*|\.\d+|Ans|sin|cos|tan|ln|log|√|∛|π|e|⁻¹|[()+−×÷^²])/y;
  for(let i=0;i<src.length;){re.lastIndex=i;const m=re.exec(src);if(!m)throw Error('syntax');T.push(m[1]);i=re.lastIndex}
  let k=0;const num=t=>/^[\d.]/.test(t||''),real=v=>{if(!Number.isFinite(v))throw Error('undefined');return v};
  const add=(a,b)=>{const s=a+b;return Math.abs(s)<1e-14*Math.max(Math.abs(a),Math.abs(b))?0:s}; // 1 − 0.9 − 0.1 is 0
  const snap=v=>Math.round(v*1e14)/1e14,ang=v=>deg?v*Math.PI/180:v;
  const F={'√':Math.sqrt,'∛':Math.cbrt,ln:Math.log,log:Math.log10,sin:v=>snap(Math.sin(ang(v))),cos:v=>snap(Math.cos(ang(v))),tan:v=>snap(Math.cos(ang(v)))?snap(Math.tan(ang(v))):NaN};
  const pow=(a,b)=>{ // (−8)^(1÷3) is −2, as on a school calculator
    if(a<0&&!Number.isInteger(b)){for(let q=3;q<100;q+=2){const p=Math.round(b*q);if(Math.abs(b*q-p)<1e-12*q){const v=Math.pow(-a,b);return p%2?-v:v}}return NaN}
    return Math.pow(a,b)};
  const sum=()=>{let v=product();while(T[k]==='+'||T[k]==='−')v=T[k++]==='+'?add(v,product()):add(v,-product());return v};
  const product=()=>{let v=signed();for(;;){const t=T[k];if(t==='×'){k++;v=real(v*signed())}else if(t==='÷'){k++;v=real(v/signed())}
    else if(t&&!'+−)^²⁻¹'.includes(t)){if(num(t)&&num(T[k-1]))throw Error('syntax');v=real(v*power())}else return v}};
  const signed=()=>T[k]==='−'?(k++,-signed()):power();
  const power=()=>{let v=atom();while(T[k]==='²'||T[k]==='⁻¹')v=real(T[k++]==='²'?v*v:1/v);if(T[k]==='^'){k++;v=real(pow(v,signed()))}return v};
  const group=()=>{if(T[k++]!=='(')throw Error('syntax');const v=sum();if(k<T.length&&T[k++]!==')')throw Error('syntax');return v}; // brackets left open at the end are closed
  const atom=()=>{const t=T[k];if(t==='(')return group();k++;if(num(t))return+t;if(t==='π')return Math.PI;if(t==='e')return Math.E;if(t==='Ans')return ans;if(F[t])return real(F[t](group()));throw Error('syntax')};
  const v=sum();if(k<T.length)throw Error('syntax');return real(v);
}
function showNumber(v){if(!v)return'0';const a=Math.abs(v);
  if(a>=1e10||a<1e-4){const[m,e]=v.toExponential(9).split('e');return`${+m}×10^${+e}`.replace(/-/g,'−')}
  return String(+v.toPrecision(10)).replace('-','−')}

// The panel. It floats over the paper, so the student can write with it open, and moves by its top bar.
function makeCalculator(host,mem){
  const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!=null)e.textContent=s;return e};
  let entry=[],ans=0,done=false,deg=mem.get('deg',true);
  const bar=el('div','cbar'),shut=el('button','ic','×'),line=el('div','cline'),out=el('output','cout','0'),keys=el('div','ckeys');
  shut.ariaLabel='Close calculator';bar.append(el('strong','','Calculator'),shut);host.append(bar,line,out,keys);
  const show=()=>{line.textContent=entry.join('');line.scrollTop=line.scrollHeight};
  const equals=()=>{if(!entry.length)return;try{ans=compute(entry.join(''),{deg,ans});out.textContent=showNumber(ans);done=true}
    catch(e){out.textContent=e.message==='undefined'?'No real answer':'Check the entry'}};
  const type=t=>{if(done){entry=/^([+−×÷^²]|⁻¹)$/.test(t)?['Ans']:[];done=false}if(entry.length<80)entry.push(t);show()};
  const back=()=>{if(done){done=false;out.textContent='0'}entry.pop();show()},wipe=()=>{entry=[];done=false;out.textContent='0';show()};
  const mode=b=>{b.textContent=deg?'Deg':'Rad';b.ariaLabel=b.title=deg?'Angles in degrees, tap for radians':'Angles in radians, tap for degrees'};
  const K=[['Deg',b=>{deg=!deg;mem.set('deg',deg);mode(b)}],['sin','sin('],['cos','cos('],['tan','tan('],['⌫',back,'Delete last'],
    ['ln','ln('],['log','log(','Log base 10'],['π','π','Pi'],['e','e'],['C',wipe,'Clear calculator'],
    ['x²','²','Squared'],['xʸ','^','To the power'],['√','√(','Square root'],['∛','∛(','Cube root'],['÷','÷','Divide'],
    ['(','(','Open bracket'],['7','7'],['8','8'],['9','9'],['×','×','Times'],[')',')','Close bracket'],['4','4'],['5','5'],['6','6'],['−','−','Minus or negative'],
    ['1/x','⁻¹','One over'],['1','1'],['2','2'],['3','3'],['+','+','Plus'],['Ans','Ans','Last answer'],['0','0'],['.','.','Decimal point'],['=',equals,'Equals']];
  for(const[t,a,name]of K){const b=el('button',/^[\d.]$/.test(t)?'num':t==='='?'eq':/^[()+−×÷]$/.test(t)?'op':'',t);if(name)b.ariaLabel=name;b.onclick=()=>typeof a==='string'?type(a):a(b);if(t==='Deg')mode(b);keys.append(b)}
  // moving it, always inside the window
  let grab=null;const place=(x,y)=>{host.style.right=host.style.bottom='auto';host.style.left=Math.max(4,Math.min(x,innerWidth-host.offsetWidth-4))+'px';host.style.top=Math.max(4,Math.min(y,innerHeight-host.offsetHeight-4))+'px'};
  bar.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();const r=host.getBoundingClientRect();grab={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};bar.setPointerCapture(e.pointerId)});
  bar.addEventListener('pointermove',e=>{if(grab?.id===e.pointerId)place(e.clientX-grab.x,e.clientY-grab.y)});
  for(const t of['pointerup','pointercancel'])bar.addEventListener(t,e=>{if(grab?.id===e.pointerId)grab=null});
  addEventListener('resize',()=>{if(!host.hidden&&host.style.left)place(parseFloat(host.style.left),parseFloat(host.style.top))});
  const KEY={'*':'×','/':'÷','-':'−'};
  addEventListener('keydown',e=>{if(host.hidden||e.metaKey||e.ctrlKey||e.altKey||!(host.contains(document.activeElement)||document.activeElement===document.body))return;
    const t=KEY[e.key]||e.key;if(/^[\d.()+−×÷^]$/.test(t))type(t);else if(t==='Enter'||t==='=')equals();else if(t==='Backspace')back();else return;e.preventDefault()});
  return{shut,clear:wipe};
}
