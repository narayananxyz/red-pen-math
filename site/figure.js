// The graph or drawing that belongs to a question. It is data, never markup, and is drawn the same way for the student and for Claude.
// Positions are "x,y" strings in graph units.
const FIG_FORMAT=`{"x":[-6,6],"y":[-4,8],"alt":"what is drawn, without giving the answer away","items":[...]}
Optional: "axes":false for a drawing with no axes, such as a triangle (both directions then use one scale); "equal":true for a graph with one scale, such as a circle; "xstep" and "ystep" for grid spacing; "xpi":true to label x in multiples of pi, with "xstep" as a fraction of pi; "xlabel" and "ylabel".
Items, drawn in order:
{"fn":"x^2-3"} a curve y = f(x) in calculator syntax, with optional "from" and "to"
{"px":"3*cos(t)","py":"3*sin(t)","from":0,"to":6.2832} a curve given by t
{"line":["0,0","4,0","4,3"]} straight pieces, with optional "close":true, "fill":true, "arrow":true
{"points":["1,2"]} dots, with optional "open":true
{"vline":2} a vertical line
{"shade":"x+1","side":"above"} the region above or below y = f(x)
{"text":"5 cm","at":"2,-0.5"} a label in plain text, centered there
Any item may have "dash":true and "color":"blue", "purple" or "green".`;
const figNum=v=>{const n=typeof v==='string'?math.number(calc(v,{})):Number(v);if(!Number.isFinite(n))throw Error('figure number');return n};
const figPt=v=>{const a=Array.isArray(v)?v:String(v).split(',');if(a.length!==2)throw Error('figure point');return a.map(figNum)};
const figFn=(src,name)=>{calc(src,{[name]:1.2345});const c=math.compile(String(src).replace(/−/g,'-').replace(/×|·/g,'*').replace(/√/g,'sqrt'));return v=>{try{const y=c.evaluate({[name]:v,ln:u=>math.log(u)});return typeof y==='number'&&Number.isFinite(y)?y:null}catch{return null}}};
const niceStep=r=>{const e=Math.pow(10,Math.floor(Math.log10(r/9)));return e*[1,2,5,10].find(m=>r/(e*m)<=13)};
const FIG_LIGHT={bg:'#fff',ink:'#15171f',grid:'#d5dbe8',axis:'#4a5068',blue:'#1557d6',purple:'#7a22c4',green:'#0b7a42'},FIG_DARK={bg:'#12162b',ink:'#f2f4ff',grid:'#2b3561',axis:'#b4bde6',blue:'#6cb0ff',purple:'#c997ff',green:'#62d795'};

function figPlan(f){
  if(!f||!Array.isArray(f.x)||!Array.isArray(f.y)||!Array.isArray(f.items)||!f.items.length||f.items.length>60)throw Error('figure shape');
  const[x0,x1]=f.x.map(figNum),[y0,y1]=f.y.map(figNum);if(!(x1>x0&&y1>y0))throw Error('figure range');
  const axes=f.axes!==false,equal=!axes||!!f.equal,wide=Math.max(Math.abs(y0),Math.abs(y1))>=1000?48:30,m=axes?{l:wide,r:24,t:24,b:24}:{l:16,r:16,t:16,b:16},w=380,iw=w-m.l-m.r;
  const ih=equal?Math.max(110,Math.min(380,iw*(y1-y0)/(x1-x0))):270,k=equal?Math.min(iw/(x1-x0),ih/(y1-y0)):0;
  const sx=k||iw/(x1-x0),sy=k||ih/(y1-y0),ox=m.l+(iw-sx*(x1-x0))/2,oy=m.t+(ih-sy*(y1-y0))/2;
  return{x0,x1,y0,y1,axes,w,h:ih+m.t+m.b,X:v=>ox+(v-x0)*sx,Y:v=>oy+(y1-v)*sy};
}
function drawFigure(g,f,C){
  const p=figPlan(f),{x0,x1,y0,y1,X,Y}=p,L=X(x0),R=X(x1),T=Y(y1),B=Y(y0);
  g.fillStyle=C.bg;g.fillRect(0,0,p.w,p.h);g.lineCap=g.lineJoin='round';
  const seg=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
  const word=(s,x,y,col=C.ink)=>{g.lineWidth=4;g.strokeStyle=C.bg;g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y)};
  const show=v=>String(+v.toPrecision(6)).replace('-','−');
  const piName=q=>{for(const d of[1,2,3,4,6,12]){const n=Math.round(q*d);if(Math.abs(n-q*d)<1e-6)return(n<0?'−':'')+(Math.abs(n)===1?'':Math.abs(n))+'π'+(d>1?'/'+d:'')}return show(q)+'π'};
  const each=(a,b,s,fn)=>{if(!(s>0)||(b-a)/s>80)throw Error('figure step');for(let i=Math.ceil(a/s-1e-9);i*s<=b+1e-9*s;i++)fn(i*s,i)};
  const labels=[];
  if(p.axes){
    const xu=f.xpi?Math.PI:1,xs=(f.xstep?figNum(f.xstep):f.xpi?.5:niceStep(x1-x0))*xu,ys=f.ystep?figNum(f.ystep):niceStep(y1-y0);
    g.strokeStyle=C.grid;g.lineWidth=1;each(x0,x1,xs,v=>seg(X(v),T,X(v),B));each(y0,y1,ys,v=>seg(L,Y(v),R,Y(v)));
    const ax=Math.min(Math.max(0,x0),x1),ay=Math.min(Math.max(0,y0),y1);
    g.strokeStyle=g.fillStyle=C.axis;g.lineWidth=1.6;seg(L-6,Y(ay),R+8,Y(ay));seg(X(ax),B+6,X(ax),T-8);
    for(const[a,b,c,d]of[[R+12,Y(ay),-8,0],[X(ax),T-12,0,8]]){g.beginPath();g.moveTo(a,b);g.lineTo(a+c-d/2,b+d-c/2*-1);g.lineTo(a+c+d/2,b+d+c/2*-1);g.fill()}
    {g.font='12px Lexend, sans-serif';const xSkip=Math.ceil(26/(X(xs)-X(0))),ySkip=Math.ceil(15/(Y(0)-Y(ys)));
      g.textAlign='center';g.textBaseline='top';each(x0,x1,xs,(v,i)=>{if((i||ay!==0&&ax!==0)&&i%xSkip===0)word(f.xpi?(i?piName(v/Math.PI):'0'):show(v),X(v),Y(ay)+5,C.axis)});
      g.textAlign='right';g.textBaseline='middle';each(y0,y1,ys,(v,i)=>{if((i||ay!==0)&&i%ySkip===0)word(show(v),X(ax)-6,Y(v),C.axis)});
      g.font='italic 14px Lexend, sans-serif';g.textAlign='right';g.textBaseline='bottom';word(String(f.xlabel||'x').slice(0,40),R+16,Y(ay)-7);g.textAlign='left';g.textBaseline='middle';word(String(f.ylabel||'y').slice(0,40),X(ax)+9,T-10)}
  }
  const trace=(pts,limit)=>{g.beginPath();let on=null;for(const q of pts){if(!q){on=null;continue}const[a,b]=q;if(on&&Math.abs(b-on[1])<limit)g.lineTo(a,b);else g.moveTo(a,b);on=q}g.stroke()};
  const clip=fn=>{g.save();g.beginPath();g.rect(L-1,T-1,R-L+2,B-T+2);g.clip();fn();g.restore()},far=v=>Math.max(-1e5,Math.min(1e5,v));
  const sample=(fn,a,b,n=700)=>Array.from({length:n+1},(_,i)=>{const v=a+(b-a)*i/n,y=fn(v);return y===null?null:[v,y]});
  for(const it of f.items){
    const col=C[['blue','purple','green'].includes(it.color)?it.color:'ink'];g.strokeStyle=g.fillStyle=col;g.lineWidth=2.4;g.setLineDash(it.dash?[7,6]:[]);
    if(it.fn!=null){const a=it.from==null?x0:figNum(it.from),b=it.to==null?x1:figNum(it.to),q=sample(figFn(it.fn,'x'),a,b);if(!q.some(v=>v&&v[0]>=x0&&v[0]<=x1&&v[1]>=y0&&v[1]<=y1))throw Error('curve is outside the figure');
      clip(()=>trace(q.map(v=>v&&[X(v[0]),far(Y(v[1]))]),1.2*(B-T)))}
    else if(it.px!=null){const u=figFn(it.px,'t'),v=figFn(it.py,'t'),a=figNum(it.from??0),b=figNum(it.to??6.283185307);
      clip(()=>trace(Array.from({length:501},(_,i)=>{const t=a+(b-a)*i/500,x=u(t),y=v(t);return x===null||y===null?null:[far(X(x)),far(Y(y))]}),1e4))}
    else if(it.line){const q=it.line.map(figPt).map(([a,b])=>[X(a),Y(b)]);if(q.length<2)throw Error('figure line');
      g.beginPath();q.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));if(it.close)g.closePath();if(it.fill){g.globalAlpha=.16;g.fill();g.globalAlpha=1}g.stroke();
      if(it.arrow){const[a,b]=q.slice(-2),t=Math.atan2(b[1]-a[1],b[0]-a[0]);g.setLineDash([]);g.beginPath();g.moveTo(...b);for(const s of[2.7,-2.7])g.lineTo(b[0]+11*Math.cos(t+s),b[1]+11*Math.sin(t+s));g.closePath();g.fill()}}
    else if(it.points)for(const[a,b]of it.points.map(figPt)){g.setLineDash([]);g.beginPath();g.arc(X(a),Y(b),4.6,0,7);if(it.open){g.fillStyle=C.bg;g.fill();g.lineWidth=2;g.stroke()}else g.fill()}
    else if(it.vline!=null){const v=X(figNum(it.vline));seg(v,T,v,B)}
    else if(it.shade!=null){if(!['above','below'].includes(it.side))throw Error('figure side');const e=it.side==='above'?T:B,q=sample(figFn(it.shade,'x'),x0,x1,300).filter(Boolean);
      clip(()=>{g.globalAlpha=.16;g.beginPath();q.forEach(([a,b],i)=>i?g.lineTo(X(a),far(Y(b))):g.moveTo(X(a),far(Y(b))));g.lineTo(X(q.at(-1)[0]),e);g.lineTo(X(q[0][0]),e);g.closePath();g.fill();g.globalAlpha=1})}
    else if(it.text!=null){const[a,b]=figPt(it.at);labels.push(()=>{g.font='15px Lexend, sans-serif';g.textAlign='center';g.textBaseline='middle';word(String(it.text).slice(0,60),X(a),Y(b),col)})}
    else throw Error('figure item');
  }
  g.setLineDash([]);labels.forEach(l=>l());
}
// A canvas of the figure. Throws when the figure cannot be drawn as described.
function figCanvas(f,scale,C){const p=figPlan(f),c=document.createElement('canvas');c.width=Math.round(p.w*scale);c.height=Math.round(p.h*scale);const g=c.getContext('2d');g.scale(scale,scale);drawFigure(g,f,C);return c}
const figPicture=f=>blobOf(figCanvas(f,2,FIG_LIGHT));
