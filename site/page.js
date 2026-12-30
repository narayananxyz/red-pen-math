// Pen strokes, the paper, row finding and drawing the red marks. Page units: 1000 wide, any height.
const W=1000, RULE=56;
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};

// A stroke is {p:[x,y,w, x,y,w, ...], c}. c is the pen colour (b blue, p purple, g green), missing for black.
// Saved form: the colour letter, then numbers in half units, as differences, in one short string.
const pack=ss=>ss.map(s=>{let a=0,b=0;const o=[];for(let i=0;i<s.p.length;i+=3){const x=Math.round(s.p[i]*2),y=Math.round(s.p[i+1]*2);o.push(x-a,y-b,Math.round(s.p[i+2]*2));a=x;b=y}return(s.c||'')+o.join(' ')}).join('|');
const unpack=t=>t?t.split('|').map(q=>{const c=/^[a-z]/.test(q)?q[0]:'';if(c)q=q.slice(1);const o=q.split(' ').map(Number),p=[];let a=0,b=0;for(let i=0;i<o.length;i+=3){a+=o[i];b+=o[i+1];p.push(a/2,b/2,o[i+2]/2)}return c?{p,c}:{p}}):[];

const box=s=>{if(s.b)return s.b;let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<s.p.length;i+=3){const x=s.p[i],y=s.p[i+1];a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return s.b={x0:a,y0:b,x1:c,y1:d}};
const union=bs=>bs.reduce((u,b)=>({x0:Math.min(u.x0,b.x0),y0:Math.min(u.y0,b.y0),x1:Math.max(u.x1,b.x1),y1:Math.max(u.y1,b.y1)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});

function drawStroke(g,s,from=0){
  const p=s.p;g.lineCap=g.lineJoin='round';
  if(p.length<=3){g.beginPath();g.arc(p[0],p[1],p[2]*.6,0,7);g.fill();return}
  for(let i=Math.max(3,from);i<p.length;i+=3){
    const mx=(p[i-3]+p[i])/2,my=(p[i-2]+p[i+1])/2;
    g.beginPath();g.lineWidth=p[i+2];
    if(i>=6){g.moveTo((p[i-6]+p[i-3])/2,(p[i-5]+p[i-2])/2);g.quadraticCurveTo(p[i-3],p[i-2],mx,my)}else{g.moveTo(p[0],p[1]);g.lineTo(mx,my)}
    if(i+3>=p.length)g.lineTo(p[i],p[i+1]);
    g.stroke();
  }
}

// Groups strokes into written rows, top to bottom. Fractions stay in one row.
function findRows(strokes){
  const b=strokes.map(box),n=b.length;if(!n)return[];
  const h=b.map(q=>q.y1-q.y0),hs=h.filter(v=>v>10).sort((x,y)=>x-y),med=Math.min(80,Math.max(20,hs[hs.length>>1]||36));
  const f=b.map((_,i)=>i),find=i=>{while(f[i]!==i)i=f[i]=f[f[i]];return i},join=(i,j)=>{f[find(i)]=find(j)};
  const tall=h.map(v=>v>3.2*med);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    if(tall[i]||tall[j])continue;
    const A=b[i],B=b[j],ov=Math.min(A.y1,B.y1)-Math.max(A.y0,B.y0)+4,hm=Math.max(6,Math.min(h[i],h[j]));
    const gap=Math.max(A.x0-B.x1,B.x0-A.x1);
    if(ov>=.5*hm&&gap<4.5*med)join(i,j);
  }
  for(let i=0;i<n;i++){ // fraction bars: join what is right above and right below
    const A=b[i],w=A.x1-A.x0;if(w<1.6*med||h[i]>.22*w)continue;
    const up=[],dn=[];
    for(let j=0;j<n;j++){if(j===i||h[j]<.3*med)continue;const B=b[j],o=Math.min(A.x1,B.x1)-Math.max(A.x0,B.x0);
      if(o<.5*(B.x1-B.x0||1))continue;
      const m=(B.y0+B.y1)/2;
      if(m<A.y0&&B.y1<=A.y1+.3*med&&A.y0-B.y1<1.3*med)up.push(j);else if(m>A.y1&&B.y0>=A.y0-.3*med&&B.y0-A.y1<1.3*med)dn.push(j)}
    if(up.length&&dn.length)for(const j of up.concat(dn))join(i,j);
  }
  const make=()=>{const g={};b.forEach((_,i)=>(g[find(i)]??=[]).push(i));return Object.values(g)};
  const dist=(A,B)=>Math.max(0,A.x0-B.x1,B.x0-A.x1)+1.4*Math.max(0,A.y0-B.y1,B.y0-A.y1);
  for(let pass=0;pass<2;pass++){const gs=make();
    for(const g of gs){const G=union(g.map(i=>b[i]));if(g.length>2||(G.y1-G.y0>.5*med&&!tall[g[0]]))continue;
      let best=null,d=1.2*med;for(const k of gs)if(k!==g&&find(k[0])!==find(g[0])){const e=dist(G,union(k.map(i=>b[i])));if(e<d){d=e;best=k}}
      if(best)join(g[0],best[0])}}
  return make().map(g=>({ids:g,...union(g.map(i=>b[i]))})).sort((p,q)=>{const a=(p.y0+p.y1)/2,c=(q.y0+q.y1)/2;return Math.abs(a-c)<.5*med?p.x0-q.x0:a-c});
}

const blobOf=c=>new Promise(r=>c.toBlob(r,'image/png'));
// Pictures for Claude: the page as written, then each row on its own strip with a 0-100 ruler under it.
async function pictures(strokes,rows,max=5){
  const u=union(strokes.map(box)),out=[],pad=24;
  const w=u.x1-u.x0+2*pad,h=u.y1-u.y0+2*pad,k=Math.min(1.6,1500/Math.max(w,h),Math.sqrt(1.15e6/(w*h)));
  const c=document.createElement('canvas');c.width=Math.max(60,w*k);c.height=Math.max(60,h*k);
  let g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(k,k);g.translate(pad-u.x0,pad-u.y0);g.fillStyle=g.strokeStyle='#000';
  strokes.forEach(s=>drawStroke(g,s));out.push(await blobOf(c));
  const L=70,R=30,rowH=r=>Math.max(50,r.y1-r.y0)+20+R;
  const total=rows.reduce((t,r)=>t+rowH(r),0),limit=Math.max(1000,total/(max-1)*1.15);
  let batch=[],bh=0;const batches=[batch];
  for(const[i,r]of rows.entries()){if(bh+rowH(r)>limit&&batch.length&&batches.length<max-1){batches.push(batch=[]);bh=0}batch.push(i);bh+=rowH(r)}
  for(const bt of batches){if(!bt.length)continue;
    const H=bt.reduce((t,i)=>t+rowH(rows[i]),0),s=Math.min(1,Math.sqrt(1.18e6/((W+L)*H)));
    const c=document.createElement('canvas');c.width=(W+L+20)*s;c.height=H*s;g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(s,s);
    let y=0;
    for(const i of bt){const r=rows[i],hh=rowH(r);
      g.fillStyle='#0a50d0';g.font='bold 24px sans-serif';g.textAlign='left';g.fillText('L'+(i+1),8,y+hh/2);
      g.save();g.translate(L,y+10-r.y0);g.fillStyle=g.strokeStyle='#000';r.ids.forEach(q=>drawStroke(g,strokes[q]));g.restore();
      g.strokeStyle='#0a50d0';g.fillStyle='#0a50d0';g.lineWidth=1;g.font='13px sans-serif';g.textAlign='center';
      const ry=y+hh-R+6;g.beginPath();g.moveTo(L,ry);g.lineTo(L+W,ry);for(let t=0;t<=100;t+=5){g.moveTo(L+t*10,ry);g.lineTo(L+t*10,ry+(t%10?4:7))}g.stroke();
      for(let t=0;t<=100;t+=10)g.fillText(t,L+t*10,ry+20);
      g.strokeStyle='#999';g.beginPath();g.moveTo(0,y+hh-.5);g.lineTo(W+L+20,y+hh-.5);g.stroke();y+=hh}
    out.push(await blobOf(c))}
  return out;
}

// Marks from the marker -> fixed drawing items, placed in empty space.
function noteHTML(el,t,r){ // text only, with ^2, ^{..} and ^(..) raised; every word a little uneven
  el.replaceChildren();
  for(const w of String(t).trim().split(/\s+/)){const s=document.createElement('span');
    s.style.transform=`rotate(${((r()-.5)*4).toFixed(2)}deg) translateY(${((r()-.5)*3).toFixed(1)}px)`;
    let i=0;for(const m of w.matchAll(/\^(?:\{([^}]*)\}|\(([^)]*)\)|(-?[\w.]+))/g)){s.append(w.slice(i,m.index));const u=document.createElement('sup');u.textContent=m[1]??m[2]??m[3];s.append(u);i=m.index+m[0].length}
    s.append(w.slice(i));el.append(s,' ')}
}
function placeMarks(strokes,rows,marks,layer,height,seed){
  const C=10,cols=W/C,r=rng(seed);let maxB=height;
  const inkB=strokes.length?union(strokes.map(box)).y1:0;maxB=Math.max(maxB,inkB+700);
  const R=Math.ceil(maxB/C),g=new Uint8Array(cols*R);
  const put=(x0,y0,x1,y1)=>{for(let y=Math.max(0,y0/C|0);y<=Math.min(R-1,y1/C|0);y++)for(let x=Math.max(0,x0/C|0);x<=Math.min(cols-1,x1/C|0);x++)g[y*cols+x]=1};
  for(const s of strokes)for(let i=0;i<s.p.length;i+=3){const a=Math.max(0,i-3),n=Math.ceil(Math.hypot(s.p[i]-s.p[a],s.p[i+1]-s.p[a+1])/C)||1;
    for(let k=0;k<=n;k++){const x=s.p[a]+(s.p[i]-s.p[a])*k/n,y=s.p[a+1]+(s.p[i+1]-s.p[a+1])*k/n;put(x-7,y-7,x+7,y+7)}}
  const inkOnly=g.slice(),items=[],notes=[];
  const clear=(x0,y0,x1,y1)=>{for(let k=1;k<30;k++)if(inkOnly[((y0+(y1-y0)*k/30)/C|0)*cols+((x0+(x1-x0)*k/30)/C|0)])return false;return true}; // an arrow never crosses the writing
  // a row with a mistake gets an X at its end, once, and never a tick
  const bad=new Set(marks.filter(m=>m.type!=='tick').map(m=>m.line|0)),crossed=new Set;
  const endX=(row,line)=>{if(crossed.has(line))return;crossed.add(line);const x=Math.min(row.x1+18,W-50),y=(row.y0+row.y1)/2-18;items.push({k:'x',x,y});put(x-6,y-6,x+44,y+44)};
  for(const m of marks){const row=rows[(m.line|0)-1];if(!row||m.type==='tick'&&bad.has(m.line|0))continue;
    if(m.type!=='tick')endX(row,m.line|0);if(m.type==='x')continue;
    let a=Math.max(0,Math.min(100,+m.from||0))*10,z=Math.max(0,Math.min(100,m.to==null?100:+m.to))*10;if(z<a)[a,z]=[z,a];
    const hit=row.ids.map(i=>box(strokes[i])).filter(b=>{const c=(b.x0+b.x1)/2;return c>=a-8&&c<=z+8});
    let t=hit.length?union(hit):{x0:Math.max(row.x0,Math.min(a,row.x1-20)),x1:Math.min(row.x1,Math.max(z,row.x0+20)),y0:row.y0,y1:row.y1};
    if(m.type==='tick'){let x=Math.min(row.x1+14,W-60),y=(row.y0+row.y1)/2-24;
      for(let k=0;k<12&&items.some(q=>q.k==='tick'&&Math.abs(q.x-x)<40&&Math.abs(q.y-y)<34);k++)x-=50;
      const s=m.big?1.7:1;items.push({k:'tick',x,y:y-(s-1)*20,s});put(x,y-10,x+50*s,y+50*s);t={x0:x,y0:y,x1:x+44*s,y1:y+44*s}}
    else if(m.type==='circle'){const e={x0:t.x0-12-(t.x1-t.x0)*.08,x1:t.x1+12+(t.x1-t.x0)*.08,y0:t.y0-10,y1:t.y1+10};items.push({k:'ell',...e});put(e.x0-4,e.y0-4,e.x1+4,e.y1+4);t=e}
    else if(m.type==='cross'){items.push({k:'line',x0:t.x0,x1:t.x1,y:t.y1+8});put(t.x0,t.y1+4,t.x1,t.y1+14)}
    else {items.push({k:'line',x0:t.x0,x1:t.x1,y:t.y1+8});put(t.x0,t.y1+4,t.x1,t.y1+14)}
    if(m.note)notes.push({t,text:String(m.note).slice(0,220)});
  }
  const sat=()=>{const S=new Int32Array((cols+1)*(R+1));for(let y=0;y<R;y++){let q=0;for(let x=0;x<cols;x++){q+=g[y*cols+x];S[(y+1)*(cols+1)+x+1]=S[y*(cols+1)+x+1]+q}}return S};
  const probe=document.createElement('div');probe.className='note';probe.style.visibility='hidden';layer.append(probe);
  let H=height;
  for(const n of notes){const S=sat(),ns=(r()*1e9)|0;let best=null;
    for(const w of [250,340,460,640]){
      probe.style.width='max-content';probe.style.maxWidth=w+'px';noteHTML(probe,n.text,rng(ns));
      const pw=Math.ceil(probe.offsetWidth)+4,ph=probe.offsetHeight,cw=Math.ceil((pw+14)/C),ch=Math.ceil((ph+10)/C);
      for(let y=0;y+ch<R;y++)for(let x=1;x+cw<cols;x++){
        if(S[(y+ch)*(cols+1)+x+cw]-S[y*(cols+1)+x+cw]-S[(y+ch)*(cols+1)+x]+S[y*(cols+1)+x])continue;
        const X=x*C+6,Y=y*C+5,dx=Math.max(0,n.t.x0-X-pw,X-n.t.x1),dy=Math.max(0,n.t.y0-Y-ph,Y-n.t.y1);
        const cost=dx*.7+dy*1.5+(Y+ph<n.t.y0?18:0)+(X<64?12:0)+ph*.12+Math.abs((Y+ph/2)-(n.t.y0+n.t.y1)/2)*.15;
        if(!best||cost<best.cost)best={cost,x:X,y:Y,w:pw,h:ph,dx,dy}}
    }
    if(!best)continue;
    items.push({k:'note',x:best.x,y:best.y,w:best.w,t:n.text,s:ns});put(best.x-4,best.y-2,best.x+best.w+6,best.y+best.h+4);H=Math.max(H,best.y+best.h+60);
    if(Math.max(best.dx,best.dy)>34){const cx=Math.max(best.x,Math.min((n.t.x0+n.t.x1)/2,best.x+best.w)),cy=Math.max(best.y,Math.min((n.t.y0+n.t.y1)/2,best.y+best.h));
      const ex=Math.max(n.t.x0,Math.min(cx,n.t.x1)),ey=Math.max(n.t.y0,Math.min(cy,n.t.y1)),d=Math.hypot(ex-cx,ey-cy)||1,ux=(ex-cx)/d,uy=(ey-cy)/d;
      if(clear(cx,cy,ex-ux*12,ey-uy*12))items.push({k:'arr',x0:cx+ux*5,y0:cy+uy*5,x1:ex-ux*7,y1:ey-uy*7})}
  }
  probe.remove();
  for(const q of items)for(const k in q)if(typeof q[k]==='number')q[k]=Math.round(q[k]*10)/10;
  return{items,height:H};
}
function drawMarks(layer,items,seed){
  layer.replaceChildren();const r=rng(seed||7),j=a=>(r()-.5)*2*a,NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('width',W);svg.setAttribute('height',10);svg.style.cssText='position:absolute;left:0;top:0;overflow:visible';
  const path=(d,w=3.6)=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.style.stroke='var(--mark)';p.setAttribute('stroke-width',w);p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');svg.append(p)};
  layer.append(svg);
  for(const q of items){
    if(q.k==='tick'){const s=q.s;path(`M${q.x+j(2)} ${q.y+24*s} Q${q.x+8*s} ${q.y+30*s+j(2)} ${q.x+13*s} ${q.y+42*s} Q${q.x+22*s} ${q.y+14*s} ${q.x+42*s+j(3)} ${q.y+j(4)}`,4)}
    else if(q.k==='x'){path(`M${q.x+j(2)} ${q.y+j(2)} Q${q.x+18} ${q.y+15} ${q.x+34+j(2)} ${q.y+34+j(2)}`);path(`M${q.x+33+j(2)} ${q.y+j(3)} Q${q.x+15} ${q.y+18} ${q.x+j(2)} ${q.y+35}`)}
    else if(q.k==='line'){const n=Math.max(2,Math.round((q.x1-q.x0)/60));let d=`M${q.x0-4} ${q.y+j(2)}`;for(let i=1;i<=n;i++){const x=q.x0+(q.x1-q.x0)*i/n;d+=` Q${x-(q.x1-q.x0)/n/2} ${q.y+j(4)} ${x+4} ${q.y+j(2)}`}path(d)}
    else if(q.k==='ell'){const cx=(q.x0+q.x1)/2,cy=(q.y0+q.y1)/2,a=(q.x1-q.x0)/2+4,b=(q.y1-q.y0)/2+4,s0=-2.2+j(.3);let d='';const N=26;
      for(let i=0;i<=N+2;i++){const t=s0+i/N*6.283,e=1+i*.0025+j(.012),c=Math.cos(t),s=Math.sin(t),f=1/Math.pow(Math.abs(c)**2.6+Math.abs(s)**2.6,1/2.6);d+=(i?'L':'M')+(cx+a*e*f*c).toFixed(1)+' '+(cy+b*e*f*s).toFixed(1)}path(d,3.4)}
    else if(q.k==='arr'){const mx=(q.x0+q.x1)/2+j(10),my=(q.y0+q.y1)/2+j(10);path(`M${q.x0} ${q.y0} Q${mx} ${my} ${q.x1} ${q.y1}`,2.6);const t=Math.atan2(q.y1-my,q.x1-mx);path(`M${q.x1-13*Math.cos(t-.5)} ${q.y1-13*Math.sin(t-.5)} L${q.x1} ${q.y1} L${q.x1-13*Math.cos(t+.5)} ${q.y1-13*Math.sin(t+.5)}`,2.6)}
    else if(q.k==='note'){const e=document.createElement('div');e.className='note';e.style.cssText=`left:${+q.x}px;top:${+q.y}px;width:${+q.w+4}px`;noteHTML(e,q.t,rng(q.s));layer.append(e)}
  }
}
