import { generate, hint, hasMoves, amount, pour, complete, isWon } from './puzzle.js';
import { palette, clamp, ease, paintSky, bottle, surface, tilt, stream, burst } from './fluid.js';

const $ = id => document.getElementById(id);
const canvas = $('liquids');
const field = $('board');
const ctx = canvas.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function language() {
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'en' || requested === 'ru') return requested;
  try {
    const saved = localStorage.getItem('portfolio-language');
    if(saved === 'en' || saved === 'ru') return saved;
  } catch { /* Storage is optional. */ }
  return /^ru(?:-|$)/i.test(navigator.language) ? 'ru' : 'en';
}
const lang = language();
const t = (en, ru) => lang === 'ru' ? ru : en;
document.documentElement.lang = lang;
if(lang==='ru'){
  document.querySelectorAll('[data-ru]').forEach(el => {el.textContent=el.dataset.ru});
  document.querySelectorAll('[data-ru-label]').forEach(el => el.setAttribute('aria-label',el.dataset.ruLabel));
}
const levelTitle = n => t('Level ','Уровень ')+n;
const names = lang==='en' ? ['red','yellow','mint','blue','purple','pink','orange','cyan'] :
  ['красный','жёлтый','мятный','синий','фиолетовый','розовый','оранжевый','голубой'];
const key = 'prisma.v1';
function read(k) { try {return JSON.parse(localStorage.getItem(k))} catch {return null} }
function write(k,v) { try {localStorage.setItem(k,JSON.stringify(v))} catch { /* Play without persistence. */ } }
const progress = read(key) || {};
let soundOn = progress.sound !== false;
let level = Math.max(1, Number(progress.level) || 1);
const solved = new Set(progress.solved || []);
let variant, board, route, history, steps, selected=-1, marked=-1, pageStart=1;
let slots = [], scale=1, width=0, height=0, frame;
let anim, finished, shake, lift, winTimer, noticeTimer;
let audio;
const moveForms = t({one:'move',other:'moves'},{one:'ход',few:'хода',many:'ходов',other:'хода'});
const rules = new Intl.PluralRules(lang);
const plural = n => n+' '+moveForms[rules.select(n)];
function save() {
  write(key,{level,sound:soundOn,solved:[...solved]});
  write(key+'.'+level,{variant,steps});
}

// Sounds are short, synthesized locally, and only activated by a gesture.
function unlock() {
  if(!soundOn)return;
  try {
    if(!audio)audio = new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});
  }catch{audio=null}
}
function tone(hz,delay=0,length=.14,strength=.062,ratio=1.16) {
  if(!audio || !soundOn)return;
  const t=audio.currentTime+delay, osc=audio.createOscillator(), gain=audio.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*ratio,t+length*.46);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(strength,t+.009);
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+length+.01);
}
document.addEventListener('pointerdown',unlock,{passive:true});
document.addEventListener('keydown',unlock);
function soundIcon() {
  $('volume').querySelector('use').setAttribute('href',soundOn?'#sound':'#muted');
  $('volume').setAttribute('aria-label',soundOn?t('Mute sound','Выключить звук'):t('Turn on sound','Включить звук'));
}
$('volume').onclick=()=>{
  soundOn=!soundOn;soundIcon();save();unlock();tone(572);
  if(!soundOn && audio) audio.suspend().catch(()=>{});
};

function loadLevel(n,reshuffle=false,restart=false) {
  clearTimeout(winTimer);clearTimeout(noticeTimer);
  if($('win').open)$('win').close();
  if($('levels').open)$('levels').close();
  const previous = read(key+'.'+n);
  level=n;variant=(previous?.variant || 0)+(reshuffle?1:0);
  const start = generate(level,variant);
  board=start.board;route=start.solution;history=[];steps=[];
  if(previous && !reshuffle && !restart && Array.isArray(previous.steps)) {
    for(const move of previous.steps) {
      if(!Array.isArray(move))break;
      const after=pour(board,...move);if(!after)break;
      history.push(board);board=after;steps.push(move);
    }
  }
  selected=marked=-1;anim=finished=shake=lift=null;
  $('level').textContent=levelTitle(level);
  field.replaceChildren();
  board.forEach((_,i)=>{
    const btn=document.createElement('button');btn.className='tube';
    btn.addEventListener('click',()=>tap(i));
    field.append(btn);
  });
  layout();refresh();save();
  if(isWon(board))showWin();
}
function message(text,warning=false) {
  clearTimeout(noticeTimer);
  $('notice').textContent=text;
  $('notice').classList.toggle('warn',warning);
}
function defaultMessage() {
  if(isWon(board))return message(t('All colors sorted','Все цвета собраны'));
  if(!hasMoves(board))return message(t('No moves left. Undo your last move','Ходов нет. Отмени последний ход'),true);
  if(marked>=0)return message(t('Pour into the marked tube','Перелей в отмеченную колбу'));
  if(selected>=0){
    if(!board.some((_,i)=>amount(board,selected,i)))return message(t('No space for this color yet','Для этого цвета пока нет места'),true);
    return message(t('Tap a highlighted tube','Выбери подсвеченную колбу'));
  }
  message(t('Sort each color into its own tube','Собери каждый цвет в одну колбу'));
}
function flash(text,warning=false) {
  message(text,warning);noticeTimer=setTimeout(defaultMessage,2200);
}
function refresh() {
  $('moves').textContent=plural(steps.length);
  $('undo').disabled=steps.length===0;
  board.forEach((tube,i)=>{
    const btn=field.children[i];btn.setAttribute('aria-pressed',String(i===selected));
    const label=tube.length?t('top to bottom: ','сверху вниз: ')+tube.slice().reverse().map(c=>names[c]).join(', '):t('empty','пустая');
    btn.setAttribute('aria-label',t('Tube ','Колба ')+(i+1)+', '+label+(complete(tube)?t(', complete',', собрана'):'')+(i===marked?t(', hint',', подсказка'):''));
  });
  defaultMessage();redraw();
}
function layout(){
  const view=$('game').getBoundingClientRect(), zone=field.getBoundingClientRect();
  const dpr=Math.min(3,window.devicePixelRatio || 1);
  width=view.width;height=view.height;
  for(const canvas of [$('sky'),$('liquids')]){
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  }
  paintSky($('sky').getContext('2d'),width,height);
  const cols=Math.ceil(board.length/2);
  scale=Math.min(zone.height/391,zone.width/(cols*82),1.52);
  const xPitch = Math.min(zone.width/cols,scale*101);
  const yPitch = Math.min(zone.height/2,scale*206);
  slots=board.map((_,i)=>{
    const row=i>=cols?1:0, n=row?board.length-cols:cols;
    const x=zone.width/2+(i%cols-(n-1)/2)*xPitch;
    const y=zone.height/2+(row-.5)*yPitch;
    const hitWidth=Math.max(42,xPitch-2),hitHeight=yPitch-3;
    Object.assign(field.children[i].style,{left:(x-hitWidth/2)+'px',top:(y-hitHeight/2)+'px',width:hitWidth+'px',height:hitHeight+'px'});
    return {x:x+zone.left-view.left,y:y+zone.top-view.top-75*scale};
  });
  redraw();
}
function redraw() { if(!frame) frame=requestAnimationFrame(draw) }
function place(x,y) {ctx.save();ctx.translate(x,y);ctx.scale(scale,scale)}
function draw(now) {
  frame=0;ctx.clearRect(0,0,width,height);
  if(anim && now>=anim.end) finishAnimation(now);
  if(finished && now>=finished.start+600)finished=null;
  if(shake && now-shake.start>280)shake=null;
  if(lift && now-lift.start>148)lift=null;
  let flight;
  if(anim) {
    const {from,to,old,n,start,hold,end}=anim;
    const f=clamp((now-start-176)/hold), fill=ease(f);
    const phase=ease(clamp(Math.min((now-start)/176,(end-now)/168)));
    const dest=slots[to], origin=slots[from];
    // Choose the side with clearance for the bottom of the tilted tube.
    const left=dest.x>width-dest.x;
    const dir=dest.x>164*scale && width-dest.x>164*scale ?
      (origin.x<dest.x?1:-1) : left?1:-1;
    const units=old[from].length-fill*n;
    const angle=tilt(units)*dir*phase;
    const px=dest.x,py=dest.y-21*scale;
    const endX=px-(20*dir*Math.cos(angle)-5*Math.sin(angle))*scale;
    const endY=py-(20*dir*Math.sin(angle)+5*Math.cos(angle))*scale;
    const x=origin.x+(endX-origin.x)*phase;
    const y=origin.y+(endY-origin.y)*phase-scale*(Math.sin(Math.PI*phase)*29+(now<start+176?14*(1-phase):0));
    flight={x,y,angle,units,px,py,f,dest,received:old[to].length+fill*n};
  }
  board.forEach((tube,i)=>{
    if(anim?.from===i)return;
    const isSelected=selected===i, isMarked=marked===i, receiving=anim?.to===i;
    const {x,y}=slots[i];
    const up=isSelected?(lift ? ease(clamp((now-lift.start)/148)):1)*15:0;
    const dx=shake?.i===i?Math.sin((now-shake.start)/16)*4*(1-clamp((now-shake.start)/280)):0;
    place(x+dx*scale,y-up*scale);
    bottle(ctx,tube,i,{
      units:receiving?flight.received:tube.length,
      selected:isSelected,marked:isMarked,hinting:marked>=0,
      target:selected>=0 && amount(board,selected,i)>0,
      done:complete(tube)&&!receiving,
      ripple:receiving?Math.sin(flight.f*19)*Math.sin(flight.f*Math.PI):0
    });
    ctx.restore();
  });
  if(anim){
    const {from,old}=anim;
    const {x,y,angle,units,px,py,f,received,dest}=flight;
    place(px,py);
    stream(ctx,0,0,(dest.y-py)/scale+surface(received),palette[old[from].at(-1)],f);
    ctx.restore();
    place(x,y);bottle(ctx,old[from],from,{angle,units});ctx.restore();
  }
  if(finished){
    const {i,start}=finished;place(slots[i].x,slots[i].y);
    burst(ctx,(now-start)/600,palette[board[i][0]]);ctx.restore();
  }
  if(anim||shake||lift||finished)redraw();
}
function finishAnimation(now) {
  const {to}=anim;anim=null;
  if(complete(board[to])) {
    if(!reduce.matches)finished={i:to,start:now};
    if(isWon(board)){
      [523,659,784,1046].forEach((hz,i)=>tone(hz,.099*i,.43,.062,1));
      solved.add(level);save();
      winTimer=setTimeout(showWin,reduce.matches?0:640);
    }else{
      tone(659,0,.24,.055,1);tone(988,.11,.32,.045,1);
    }
  }
}
function select(i,target=-1){
  selected=i;marked=target;lift=reduce.matches?null:{start:performance.now()};
  tone(target===-1?402:654,0,.14,.05,1.35);
  refresh();
}
function clearSelection() {selected=marked=-1;lift=null;refresh()}
function tap(i){
  if(isWon(board))return;
  // A fast follow-up tap can skip the tail of the animation.
  if(anim)finishAnimation(performance.now());
  if(i===selected)return clearSelection();
  if(complete(board[i])){tone(692);flash(t('This color is already sorted','Этот цвет уже собран'));return}
  if(selected>=0 && amount(board,selected,i)>0){
    const from=selected,n=amount(board,from,i),old=board;
    selected=marked=-1;lift=shake=finished=null;
    history.push(board);steps.push([from,i]);board=pour(old,from,i);
    const start=performance.now(),hold=178+n*59;
    anim={from,to:i,n,old,start,hold,end:start+176+hold+168};
    if(reduce.matches)finishAnimation(start);
    else for(let j=0;j<=n;j++)tone(436+j*72,.145+j*.069,.123,.039,1.49);
    refresh();save();
    return;
  }
  if(board[i].length) return select(i);
  if(!reduce.matches)shake={i,start:performance.now()};
  tone(245,0,.14,.044,.74);flash(t('Tap a tube with liquid first','Сначала выбери колбу с жидкостью'));redraw();
}
$('undo').onclick=()=>{
  if(!history.length)return;
  clearTimeout(winTimer);anim=finished=shake=null;
  board=history.pop();steps.pop();clearSelection();save();tone(496,0,.15,.051,.73);
};
$('restart').onclick=()=>{loadLevel(level,false,true);tone(432);tone(572,.073)};
$('hint').onclick=()=>{
  if(isWon(board))return;
  if(anim)finishAnimation(performance.now());
  const onRoute=steps.every(([i,j],k)=>i===route[k]?.[0] && j===route[k]?.[1]);
  const move=(onRoute && route[steps.length]) || hint(board);
  if(move)select(move[0],move[1]);
  else {clearSelection();flash(t('Try undoing your last move','Попробуй отменить ход'),true);tone(280,0,.18,.05,.79)}
};
function menuPage(start) {
  pageStart=start;
  $('choices').replaceChildren();$('previous').disabled=pageStart===1;
  for(let n=start;n<start+12;n++){
    const btn=document.createElement('button');
    btn.textContent=n;
    if(n===level)btn.setAttribute('aria-current','true');
    btn.setAttribute('aria-label',levelTitle(n)+(solved.has(n)?t(', complete',', пройден'):''));
    if(solved.has(n))btn.insertAdjacentHTML('beforeend','<svg><use href="#tick"/></svg>');
    btn.onclick=()=>{
      if(n===level){$('levels').close();return}
      loadLevel(n);
      if(isWon(board))loadLevel(n,false,true);
    };
    $('choices').append(btn);
  }
}
$('menu').onclick=()=>{
  if(isWon(board))return showWin();
  menuPage(1+Math.floor((level-1)/12)*12);$('levels').showModal();tone(401);
};
$('previous').onclick=()=>menuPage(pageStart-12);
$('more').onclick=()=>menuPage(pageStart+12);
$('dismiss').onclick=()=>$('levels').close();
$('levels').addEventListener('click',e=>{if(e.target===$('levels'))$('levels').close()});
$('mix').onclick=()=>{loadLevel(level,true);tone(500);tone(610,.08)};
function showWin(){
  if(!isWon(board)||$('win').open)return;
  $('result').textContent=levelTitle(level)+'  ·  '+plural(steps.length);
  $('win').showModal();
}
$('next').onclick=()=>{
  loadLevel(level+1);
  if(isWon(board))loadLevel(level,false,true);
  tone(448);tone(672,.08);
};
$('replay').onclick=()=>loadLevel(level,false,true);
$('win').addEventListener('cancel',e=>e.preventDefault());
document.addEventListener('keydown',e=>{
  if($('levels').open||$('win').open)return;
  if(e.key==='Escape')clearSelection();
  if(e.key.toLowerCase()==='z' && (e.metaKey||e.ctrlKey)){e.preventDefault();$('undo').click()}
});
soundIcon();
loadLevel(level);
new ResizeObserver(layout).observe(field);
window.addEventListener('resize',layout);
