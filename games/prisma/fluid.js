// Bottle geometry is defined in one local coordinate system. The screen-space
// gravity vector rotates relative to it, keeping the fluid horizontal.
export const palette = ['#ff596d','#ffcb43','#28dfb6','#4094ff','#a37aff','#ff75c5','#ff8b38','#45defb'];
const PI = Math.PI;
const tau = PI * 2;
const rim = 5, R = 20, bottom = 145, neck = bottom - R;
const unitArea = ((neck-19)*2*R + PI*R*R/2)/4;
export const clamp = n => Math.max(0, Math.min(1,n));
export const ease = n => n * n * (3 - 2 * n);
const mix = (a,b,f) => a+(b-a)*f;
const shade = (color,k) => {
  const num = parseInt(color.slice(1),16);
  return 'rgb('+[16,8,0].map(shift => Math.round(mix((num>>shift)&255, k>0?255:0, Math.abs(k)))).join(',')+')';
};
function line(ctx,x1,y1,x2,y2,color,width=1) {
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function circle(ctx,x,y,r,color) {
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
}
function grad(ctx,x1,y1,x2,y2,stops) {
  const g=ctx.createLinearGradient(x1,y1,x2,y2);
  for(const [t,col] of stops)g.addColorStop(t,col);
  return g;
}
function glass(r,top) {
  const p = new Path2D();
  p.moveTo(-r,top);p.lineTo(-r,neck);p.arc(0,neck,r,PI,0,true);p.lineTo(r,top);return p;
}
const outside = glass(23.5,rim+2);
const inside = glass(R,rim);
const lip = new Path2D();
lip.moveTo(-23.3,1);lip.lineTo(23.3,1);
lip.bezierCurveTo(28.4,1,28.4,8.5,23.3,8.5);lip.lineTo(-23.3,8.5);
lip.bezierCurveTo(-28.4,8.5,-28.4,1,-23.3,1);
lip.closePath();

// Integrate a vertical slice of the tube, including its rounded base. The
// height of each boundary is found by preserving the volume beneath it.
const N=40;
const sliceDX = 2*R/N;
const slices = Array.from({length:N},(_,i) => {
  const x = -R + (i+.5)*sliceDX;
  return {x,base:neck+Math.sqrt(R*R-x*x)};
});
function below(plane,s,c) {
  let total=0;
  for(let i=0;i<N;i++) {
    const {x,base}=slices[i];
    const y = (plane - x*s)/c;
    if(y < base)total += base-Math.max(rim,y);
  }
  return total * sliceDX;
}
export function tilt(units) {
  let lo=0, hi=PI/2;
  for(let k=0;k<15;k++) {
    const a=(lo+hi)/2, s=Math.sin(a), c=Math.cos(a);
    if(below(R*s+rim*c,s,c)>units*unitArea)lo=a;else hi=a;
  }
  return (lo+hi)/2;
}
export function surface(units,angle=0) {
  if(!angle && units>=1)return 19+(4-units)*unitArea/(2*R);
  const s=Math.sin(Math.abs(angle)), c=Math.cos(angle);
  let lo=-R, hi=bottom+R;
  for(let k=0;k<15;k++){
    const y=(lo+hi)/2;
    if(below(y,s,c)>units*unitArea)lo=y;else hi=y;
  }
  return (lo+hi)/2;
}
function star(ctx,x,y,r,fill) {
  ctx.beginPath();ctx.moveTo(x,y-r);
  ctx.quadraticCurveTo(x+r*.1,y-r*.1,x+r*.82,y);
  ctx.quadraticCurveTo(x+r*.1,y+r*.1,x,y+r);
  ctx.quadraticCurveTo(x-r*.1,y+r*.1,x-r*.82,y);
  ctx.quadraticCurveTo(x-r*.1,y-r*.1,x,y-r);
  ctx.fillStyle=fill;ctx.fill();
}

export function paintSky(ctx,w,h) {
  ctx.clearRect(0,0,w,h);
  let seed=942;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0; i<Math.floor(w*h/2320);i++) {
    const x = w*rand(), y=h*rand();
    ctx.globalAlpha=.13+rand()*.45;
    circle(ctx,x,y,.3+rand()*.75,'#b1b2fa');
  }
  ctx.globalAlpha=1;
  for(const [u,v,r] of [[.096,.18,4],[.29,.477,2.7],[.925,.373,3.8],[.834,.759,3.4],[.135,.723,2.3],[.697,.147,2],[.044,.542,2],[.963,.888,2]]){
    const x=w*u,y=h*v;
    ctx.shadowColor='#aca6ff';ctx.shadowBlur=6;
    star(ctx,x,y,r,'#c7c6ff92');
    ctx.shadowBlur=0;
  }
}
function liquids(ctx,tube,count,a,idx,ripple) {
  if(count<.001)return;
  ctx.save();
  ctx.clip(inside);
  ctx.rotate(-a);
  let up=Math.ceil(count-.001);
  const still=Math.abs(a)<.001;
  // Overpaint the next band up to its curved meniscus. No subpixel seams.
  while(up>0) {
    let at=up-1;
    while(at>0 && tube[at-1]===tube[at])at--;
    const color=palette[tube[at]];
    const top=surface(Math.min(up,count),a);
    const lower=at===0 ? bottom+1 : surface(at,a);
    const glow = grad(ctx,0,top,0,Math.max(top+1,lower),[[0,shade(color,.16)],[.24,color],[1,shade(color,-.065)]]);
    ctx.fillStyle=glow;
    const edge=new Path2D();
    edge.moveTo(-170,top);edge.lineTo(-R-1,top);
    const wave=still ? (1.45 + .62*Math.sin(idx*3+up*2.7)) * ((idx+up)%2?-1:1) + (up>=count?ripple*3.4:0):0;
    edge.bezierCurveTo(-3,top-wave*1.93,2,top+wave*1.93,R+1,top);
    edge.lineTo(170,top);
    const cover=new Path2D(edge);
    cover.lineTo(170,175);cover.lineTo(-170,175);cover.closePath();
    ctx.fill(cover);
    ctx.strokeStyle=up>=count?'#ffffff70':'#ffffff21';ctx.lineWidth=up>=count?1.12:.9;ctx.stroke(edge);
    if(still && lower-top>14){
      const phase=(idx*31+at*47+tube[at]*17);
      const x=6*Math.sin(phase*1.9)+3, y=top+7+(phase%7);
      circle(ctx,x,y,1.52,'#ffffff3c');circle(ctx,x-.32,y-.5,.7,'#ffffff81');
      circle(ctx,x+3.6,y-4,.83,'#ffffff66');
      if(lower-top>41)circle(ctx,-4-Math.cos(phase)*5,top+30,1.09,'#ffffff42');
    }
    up=at;
  }
  ctx.restore();
}
export function bottle(ctx,tube,idx,opt={}) {
  const {angle=0,units=tube.length,selected=false,target=false,marked=false,done=false,ripple=0}=opt;
  const hi=selected||marked||target;
  const col=tube.length?palette[tube[0]]:'#8088e0';
  if(!angle) {
    ctx.save();ctx.translate(0,155);ctx.scale(1,.17);
    const halo=ctx.createRadialGradient(0,0,0,0,0,35);
    halo.addColorStop(0,col+(tube.length?'51':'28'));halo.addColorStop(1,col+'00');
    ctx.fillStyle=halo;ctx.fillRect(-35,-35,70,70);ctx.restore();
  }
  ctx.save();
  ctx.rotate(angle);ctx.lineCap='round';ctx.lineJoin='round';
  ctx.fillStyle=angle?'#1c1e39f7':hi?'#9998ff28':'#aaaaef0d';
  ctx.fill(outside);
  liquids(ctx,tube,units,angle,idx,ripple);
  ctx.save();ctx.clip(outside);
  ctx.fillStyle=grad(ctx,-24,0,24,0,[[0,'#c6eaff4d'],[.065,'#e1eaff22'],[.1,'#29196311'],[.24,'#ffffff0d'],[.5,'#fff0'],[.84,'#14225c0e'],[.92,'#34285e25'],[.97,'#aecbff46'],[1,'#ffffff44']]);
  ctx.fillRect(-25,rim,50,148);
  // Polished left edge and short capacity marks.
  line(ctx,-16.3,16,-16.3,108,'#ffffff30',2.4);
  line(ctx,-16.3,16,-16.3,32,'#ffffff68',2.4);
  ctx.strokeStyle='#ffffff4d';ctx.lineWidth=2.1;ctx.beginPath();ctx.arc(0,neck,16.3,2.11,2.94);ctx.stroke();
  for(let i=1;i<4;i++)line(ctx,13.4,19+i*unitArea/40,19.5,19+i*unitArea/40,'#ffffff77',1.45);
  ctx.restore();
  const edge=hi?'#ffffff':done?shade(col,.63):grad(ctx,-20,0,23,144,[[0,'#e0e5ff'],[.44,'#adb9ee'],[.84,'#a4a9e3'],[1,'#d7dcff']]);
  if(hi || done) {ctx.shadowColor=marked?'#ffdf78':done?col:'#9e9aff';ctx.shadowBlur=marked?14:9}
  ctx.strokeStyle=edge;ctx.lineWidth=hi?2.45:1.9;ctx.stroke(outside);ctx.shadowBlur=0;
  ctx.fillStyle=grad(ctx,0,1,0,9,[[0,'#61648a'],[.3,'#3b3e60'],[1,'#282b4b']]);
  ctx.fill(lip);ctx.lineWidth=1.8;ctx.strokeStyle=hi?'white':done?shade(col,.63):'#d9deff';ctx.stroke(lip);
  line(ctx,-21,3.6,-10,3.6,'#ffffff6b',1.28);
  if(done && !angle) {
    ctx.beginPath();ctx.moveTo(-6,-14);ctx.lineTo(-1.5,-9.6);ctx.lineTo(6.8,-18);
    ctx.strokeStyle=shade(col,.45);ctx.lineWidth=2.8;ctx.stroke();
  }
  if(target && !marked && !opt.hinting) {
    ctx.beginPath();ctx.moveTo(-4.6,-17);ctx.lineTo(0,-12.4);ctx.lineTo(4.6,-17);
    ctx.strokeStyle='#e2e4ff';ctx.lineWidth=2.25;ctx.stroke();
  }
  if(marked) {
    ctx.beginPath();ctx.moveTo(-6,-21);ctx.lineTo(0,-15);ctx.lineTo(6,-21);
    ctx.strokeStyle='#ffdc78';ctx.lineWidth=3.1;ctx.stroke();
  }
  ctx.restore();
}

export function stream(ctx,x,y,base,color,f) {
  if(f<=0||f>=1)return;
  const end=mix(y,base,ease(clamp(f*6)));
  const start=mix(y,base,ease(clamp((f-.84)/.16)));
  ctx.save();ctx.lineCap='round';ctx.shadowColor=color;ctx.shadowBlur=4;
  line(ctx,x,start,x,end,color,5.25);
  ctx.shadowBlur=0;
  line(ctx,x-1.1,start,x-1.1,end,'#ffffff68',1);
  if(f>.16 && f<.9) {
    circle(ctx,x,end,3.6,color);
    for(let i=0;i<3;i++){
      const n=(f*3+i*.37)%1;
      circle(ctx,x+(i%2?-1:1)*n*(9+i*3),end-Math.sin(n*PI)*(6+3*i),1.9*(1-n),color);
    }
  }
  ctx.restore();
}

export function burst(ctx,t,color) {
  if (t<0 || t>=1) return;
  for(let j=0;j<13;j++) {
    const a=j*2.4;
    const d=19+(1-(1-t)**3)*(20+(j*17)%32);
    star(ctx,Math.sin(a)*d,37+Math.cos(a)*d-t*29,(1-t)*(j%2?7:4.7),j%3?'#fff':shade(color,.42));
  }
}
