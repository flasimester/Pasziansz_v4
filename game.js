
(function(){
"use strict";
const $=id=>document.getElementById(id),board=$('board'),modal=$('modal'),suit=c=>Math.floor(c/13),rank=c=>c%13,top=a=>a[a.length-1],icon=s=>'<svg><use href="#s'+s+'"/></svg>',key='fernKlondike1'
let p,initial,historyList,seconds,selected,drag,hintIndex=0,timeout
let lost=false,checkTimer
let archive=[],updated=Date.now()
function shuffleDeal(ordered=false){
 const deck=Array.from({length:52},(_,i)=>i)
 for(let i=51;i;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const state=Array.from({length:13},()=>[])
 for(let i=6;i<13;i++){
  const column=deck.splice(- (i-5))
  if(ordered)column.sort((a,b)=>rank(b)-rank(a))
  state[i]=column.map((c,j)=>j===column.length-1?c:~c)
 }
 state[0]=deck
 return state
}
function drawOne(state){
 if(state[0].length)state[1].push(state[0].pop())
 else state[0]=state[1].splice(0).reverse()
}
// Only accept a shuffle after actually playing it through with the game's rules.
// This solver may reject a winnable deal. It never accepts a partial solution.
function winningLine(start,foundationsOnly=false){
 let state=start.map(col=>col.slice()),passes=0
 const line=[]
 while(!won(state)){
  let best=null,priority=-1
  for(let a=12;a>=1;a--){
   if(a>=2&&a<6)continue
   const col=state[a],j=col.length-1,c=col[j]
   if(!col.length)continue
   const target=2+suit(c)
   if(legal(a,j,target,state)){
    best=[a,j,target]
    break
   }
   if(foundationsOnly)continue
   let first=j
   if(a>=6)while(first>0&&col[first-1]>=0)first--
   const score=a===1?1:first===0?2:3+first
   if(score<=priority)continue
   for(let b=6;b<13;b++){
    if(a>=6&&!first&&!state[b].length)continue
    if(legal(a,first,b,state)){
     best=[a,first,b]
     priority=score
     break
    }
   }
  }
  if(best){
   state=afterMove(...best,state)
   line.push(best)
   passes=0
  }else{
   if(passes++>=state[0].length+state[1].length)return null
   drawOne(state)
   line.push([0])
  }
 }
 return line
}
function verifiedDeal(){
 for(let i=0;i<32;i++){
  const candidate=shuffleDeal()
  if(winningLine(candidate))return candidate
 }
 // With low ranks exposed first, the smallest remaining rank is always
 // accessible either on the tableau or through unlimited draw-one passes.
 const fallback=shuffleDeal(true)
 if(!winningLine(fallback,true))throw Error('A leosztás ellenőrzése sikertelen.')
 return fallback
}
function deal(){
 const next=verifiedDeal()
 archiveGame('Left early')
 initial=next
 reset(false)
}
function reset(restart=true){if(restart)archiveGame('Restarted');p=initial.map(col=>col.slice());historyList=[];seconds=0;changed()}
function save(){try{localStorage.setItem(key,JSON.stringify({p,initial,historyList,seconds,archive,updated}))}catch{}}
function won(state=p){return state.slice(2,6).every(a=>a.length===13)}
function ready(){return p.slice(6).flat().every(c=>c>=0)&&!won()}
function legal(a,j,b,state=p){
 if(b<2||a===b||a<1||j<0||j>=state[a].length)return false
 let c=state[a][j],d=top(state[b])
 if(c<0||a<6&&j!==state[a].length-1)return false
 if(b<6)return j===state[a].length-1&&suit(c)===b-2&&rank(c)===state[b].length
 return d===undefined?rank(c)===12:rank(d)===rank(c)+1&&suit(d)%2!==suit(c)%2
}
function move(a,j,b){
 if(lost||!legal(a,j,b))return false
 historyList.push(p.map(col=>col.slice()))
 p[b].push(...p[a].splice(j))
 if(top(p[a])<0)p[a].push(~p[a].pop())
 changed();return true
}
function draw(){
 if(lost)return
 if(!p[0].length&&!p[1].length)return
 historyList.push(p.map(col=>col.slice()))
 drawOne(p)
 changed()
}
function undo(){if(!lost&&historyList.length){p=historyList.pop();changed()}}
function changed(){updated=Date.now();hintIndex=0;selected=null;lost=false;stopCascade();clear();render();save();checkOutcome()}
function clock(){$('time').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}
const suits=['pikk','kőr','treff','káró']
const ranks=['A',2,3,4,5,6,7,8,9,10,'J','Q','K']
const fullRanks=['ász','kettes','hármas','négyes','ötös','hatos','hetes','nyolcas','kilences','tízes','bubi','dáma','király']
function pileName(i){
 if(i===0)return 'Húzópakli'
 if(i===1)return 'Dobópakli'
 return i<6?'Alaprakás ('+suits[i-2]+')':(i-5)+'. oszlop'
}
function render(){
 clock();$('count').textContent=historyList.length+' lépés'
 $('undo').disabled=lost||!historyList.length
 $('hint').disabled=lost
 board.inert=lost
 if(lost)$('msg').textContent='Vesztettél · Nincs több lépés'
 let small=innerWidth<=720,down=small?3.9:2.55,up=small?5.4:3.55
 const phone=small&&innerHeight>=innerWidth
 let budget=0
 if(phone){
  const w=board.clientWidth/100
  const gap=parseFloat(getComputedStyle(board).rowGap)
  const remaining=innerHeight-board.getBoundingClientRect().top-window.scrollY-document.querySelector('footer').offsetHeight-18
  budget=(remaining-gap)/w-41.6
  down=Math.max(3,Math.min(11.6,budget/8.35))
  up=Math.max(7.1,Math.min(10.3,budget/6))
 }
 board.innerHTML=p.map((pile,i)=>{
 let y=0,html='',n=pile.length
 if(i===2)html+='<div></div>'
 let cards=''
 let stepDown=down,stepUp=up
 if(phone&&i>=6){
  const hidden=pile.filter(c=>c<0).length,shown=n-hidden-1
  if(hidden)stepDown=Math.min(down,Math.max(1.7,(budget-shown*up)/hidden))
  if(shown>0)stepUp=Math.min(up,Math.max(6.6,(budget-hidden*stepDown)/shown))
 }
 pile.forEach((c,j)=>{
 if(i<6&&j<n-1)return
 let back=i===0||c<0,s=suit(c),r=ranks[rank(c)],corner=r+icon(s)
 cards+='<div role="img" data-j="'+j+'" class="card '+(back?'back':(s%2?'red s':'s')+s)+'" style="top:'+y+'cqw" aria-label="'+(back?'Lefordított lap':suits[s]+' '+fullRanks[rank(c)])+'">'+(back?'':'<span class="corner">'+corner+'</span>'+icon(s)+'<span class="corner bottom">'+corner+'</span>')+'</div>'
 if(j<n-1)y+=back?stepDown:stepUp
 })
 return html+'<div role="group" aria-label="'+pileName(i)+'" class="pile '+(i>=6?'table':'')+'" id="p'+i+'" data-i="'+i+'" style="height:calc(var(--h) + '+y+'cqw)"><div class="slot">'+(i===0?'↻':i>=2&&i<6?icon(i-2):'')+'</div>'+cards+'</div>'
 }).join('')
}
function clear(){clearTimeout(timeout);$('msg').textContent=lost?'Vesztettél · Nincs több lépés':'';document.querySelectorAll('.suggest,.picked').forEach(el=>el.classList.remove('suggest','picked'))}
function mark(a,j,cl){let el=$('p'+a).querySelector('[data-j="'+j+'"]')||$('p'+a).lastElementChild;while(el){el.classList.add(cl);el=el.nextElementSibling}}
// Empty columns are interchangeable. Keep the deck order and foundation suits distinct.
function positionKey(state){
 return JSON.stringify([state.slice(0,6),state.slice(6).map(col=>col.join(',')).sort()])
}
function afterMove(a,j,b,state=p){
 const next=state.map(col=>col.slice())
 next[b].push(...next[a].splice(j))
 if(top(next[a])<0)next[a].push(~next[a].pop())
 return next
}
// Unlimited draw-one passes make every stock and waste card accessible.
// Until one is played or a hidden card flips, only the visible stacks change.
function* checkDeadlock(start){
 const deck=start[0].concat(start[1])
 const queue=[start],seen=new Set([positionKey(start)])
 for(let index=0;index<queue.length;index++){
  const state=queue[index]
  queue[index]=null
  if(state.slice(2,6).every(col=>col.length===13))return false
  for(const c of deck){
   const drawn=state.slice()
   drawn[1]=[c]
   for(let b=2;b<13;b++)if(legal(1,0,b,drawn))return false
  }
  for(let a=2;a<13;a++){
   const col=state[a]
   for(let j=col.length-1;j>=0&&col[j]>=0;j--){
    for(let b=2;b<13;b++){
     if(!legal(a,j,b,state))continue
     if(col[j-1]<0)return false
     if(a>=6&&j===0&&!state[b].length&&b>=6)continue
     const next=afterMove(a,j,b,state)
     const key=positionKey(next)
     if(seen.has(key))continue
     // A resource limit is inconclusive, never evidence of a loss.
     if(seen.size>=50000)return null
     seen.add(key)
     queue.push(next)
    }
    if(a<6)break
   }
  }
  yield
 }
 return true
}
function checkOutcome(){
 clearTimeout(checkTimer)
 lost=false
 if(won()){victory();return}
 if(ready()){checkTimer=setTimeout(autoFinish,160);return}
 const search=checkDeadlock(p)
 function step(){
  const until=performance.now()+6
  do{
   const result=search.next()
   if(result.done){
    if(result.value===true)endLoss()
    return
   }
  }while(performance.now()<until)
  checkTimer=setTimeout(step,12)
 }
 step()
}
// Every tableau card is face up: play the rest out, one visible step at a time.
function autoFinish(){
 if(drag||modal.open||$('journal').open){checkTimer=setTimeout(autoFinish,150);return}
 const next=winningLine(p,true)?.[0]
 if(!next)return
 if(next[0])move(...next)
 else draw()
}
function endLoss(){
 if(drag||modal.open||$('journal').open){
  checkTimer=setTimeout(endLoss,150)
  return
 }
 lost=true
 selected=null
 clear()
 render()
 save()
 modal.innerHTML='<h2>Vesztettél</h2><p>Nincs több olyan lépés, amellyel előrébb juthatnál.</p><p>'+historyList.length+' lépés · '+$('time').textContent+'</p><section><button id="review">Játéktér</button><button id="retry">Újrakezdés</button><button class="primary" id="fresh">Új játék</button></section>'
 $('review').onclick=()=>modal.close()
 $('retry').onclick=()=>{modal.close();reset()}
 $('fresh').onclick=()=>{modal.close();deal()}
 modal.showModal()
}
function hintMoves(){
 if(lost)return []
 const seen=new Set(historyList.map(positionKey))
 seen.add(positionKey(p))
 const options=[]
 function offer(move,next,priority){
  const key=positionKey(next)
  if(seen.has(key))return
  seen.add(key)
  options.push({move,priority})
 }
 const canBuild=c=>c>=0&&rank(c)===p[2+suit(c)].length
 for(let a=1;a<13;a++)p[a].forEach((c,j)=>{
  if(c<0)return
  const under=p[a][j-1]
  for(let b=2;b<13;b++){
   if(!legal(a,j,b))continue
   const next=afterMove(a,j,b)
   let priority
   if(b<6)priority=rank(c)<2?0:2
   else if(a===1)priority=3
   else if(a<6){
    // Only borrow a foundation card when another card can use it.
    if(!next.some((col,k)=>(k===1||k>=6)&&col.some((v,l)=>
     legal(k,l,b,next)&&(k===1||l===0||col[l-1]<0||canBuild(col[l-1])))))continue
    priority=6
   }else if(under<0)priority=1
   else if(j===0)priority=4
   else if(canBuild(under))priority=2
   else{
    // Swapping equal parents only helps if the uncovered card can move onward.
    const useful=next.some((col,k)=>k>=6&&k!==b&&(j>1||col.length)&&legal(a,j-1,k,next)&&
     (j===1||p[a][j-2]<0||canBuild(p[a][j-2])))
    if(!useful)continue
    priority=5
   }
   offer([a,j,b],next,priority)
  }
 })
 if(p[0].length||p[1].length){
  const next=p.map(col=>col.slice())
  drawOne(next)
  offer([0],next,5)
 }
 return options.sort((x,y)=>x.priority-y.priority).map(o=>o.move)
}
function hint(){
 if(lost)return
 selected=null;clear()
 const moves=hintMoves(),m=moves[hintIndex++%moves.length]
 if(!m)$('msg').textContent=won()?'Nyertél!':'Nincs új tipp. Próbálj másik lépést, vagy vond vissza az előzőt.'
 else if(!m[0]){mark(0,0,'suggest');$('msg').textContent=p[0].length?'Húzz egy lapot!':'Fordítsd vissza a paklit!'}
 else{mark(m[0],m[1],'suggest');mark(m[2],p[m[2]].length-1,'suggest')}
 timeout=setTimeout(clear,2400)
}
function tap(a,j){
 clear()
 if(!a){draw();selected=null;return}
 if(selected){
 let [x,y]=selected;selected=null
 if(move(x,y,a))return
 if(x===a&&y===j){if(a>=6||a===1)move(a,j,suit(p[a][j])+2);return}
 }
 if(p[a][j]>=0){selected=[a,j];mark(a,j,'picked')}
}
board.onpointerdown=e=>{
 if(lost||drag||e.button!==0)return
 let pile=e.target.closest('.pile'),card=e.target.closest('.card')
 if(!pile)return
 e.preventDefault();clear();board.setPointerCapture(e.pointerId)
 drag={a:+pile.dataset.i,j:card?+card.dataset.j:-1,x:e.clientX,y:e.clientY,id:e.pointerId,card}
}
board.onpointermove=e=>{
 let d=drag;if(!d||d.id!==e.pointerId||!d.a||!(p[d.a][d.j]>=0))return
 let dx=e.clientX-d.x,dy=e.clientY-d.y
 if(!d.g&&Math.hypot(dx,dy)>6){
 selected=null;let g=d.g=document.createElement('div'),r=d.card.getBoundingClientRect()
 g.id='ghost';g.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+board.clientWidth+'px'
 for(let el=d.card;el;el=el.nextElementSibling){let copy=el.cloneNode(true);copy.style.top=(el.offsetTop-d.card.offsetTop)+'px';g.append(copy);el.style.opacity=.28}
 document.body.append(g)
 }
 if(d.g)d.g.style.transform='translate('+dx+'px,'+dy+'px)'
}
function release(e){
 let d=drag;if(!d||e.pointerId!==d.id)return
 drag=null;let target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pile')
 if(d.g){
 if(!target){
  const r=d.g.firstElementChild.getBoundingClientRect()
  target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('.pile')
 }
 d.g.remove();if(e.type==='pointercancel'||!target||!move(d.a,d.j,+target.dataset.i))render()}
 else if(e.type==='pointerup'&&target&&+target.dataset.i===d.a)tap(d.a,d.j)
 else{selected=null;clear()}
}
board.onpointerup=board.onpointercancel=release
function popup(title,body,label,action){
 modal.innerHTML='<h2>'+title+'</h2>'+body+'<section>'+(action?'<button id="cancel">Mégse</button>':'')+'<button class="primary" id="ok">'+label+'</button></section>'
 if(action)$('cancel').onclick=()=>modal.close()
 $('ok').onclick=()=>{modal.close();action?.()}
 modal.showModal()
}
// Windows-style win: kings first, each card bounces away and leaves a trail.
let cascade
function stopCascade(){
 if(!cascade)return
 cancelAnimationFrame(cascade.frame)
 cascade.canvas.remove()
 cascade=null
}
function sprite(c,w,h,dpr){
 const cv=document.createElement('canvas'),g=cv.getContext('2d'),s=suit(c),r=String(ranks[rank(c)])
 cv.width=Math.ceil(w*dpr);cv.height=Math.ceil(h*dpr);g.scale(dpr,dpr)
 const phone=matchMedia('(max-width:720px) and (orientation:portrait)').matches
 const path=new Path2D(document.querySelector('#s'+s+' path').getAttribute('d'))
 const pip=(x,y,size)=>{g.save();g.translate(x,y);g.scale(size/100,size/100);g.fill(path);g.restore()}
 g.beginPath()
 const radius=w*.09
 g.moveTo(radius,.5);g.arcTo(w-.5,.5,w-.5,h-.5,radius);g.arcTo(w-.5,h-.5,.5,h-.5,radius);g.arcTo(.5,h-.5,.5,.5,radius);g.arcTo(.5,.5,w-.5,.5,radius);g.closePath()
 g.fillStyle=faces[look.face][1];g.fill();g.strokeStyle='#0006';g.lineWidth=1;g.stroke()
 g.fillStyle=g.strokeStyle=suitColor(s)
 g.textBaseline='middle'
 const f=w*(phone?.36:.2),mini=f*.8
 g.font='bold '+f+'px Arial,sans-serif'
 const tw=g.measureText(r).width
 const corner=(x,y)=>{g.fillText(r,x,y+f*.55);pip(x+tw+2,y+f*.55-mini/2,mini)}
 if(phone){
  corner((w-tw-2-mini)/2,h*.05)
  pip(w*.27,h*.44,w*.46)
 }else{
  corner(w*.07,h*.04)
  g.save();g.translate(w,h);g.rotate(Math.PI);corner(w*.07,h*.04);g.restore()
  pip(w*.31,h/2-w*.19,w*.38)
 }
 return cv
}
function startCascade(done){
 stopCascade()
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
 const dpr=Math.min(2,devicePixelRatio||1),W=innerWidth,H=innerHeight
 canvas.id='cascade';canvas.width=W*dpr;canvas.height=H*dpr
 canvas.setAttribute('aria-label','Győzelmi animáció, koppints a kihagyáshoz')
 document.body.append(canvas)
 g.scale(dpr,dpr)
 const piles=[2,3,4,5].map(i=>$('p'+i).querySelector('.slot').getBoundingClientRect())
 const queue=[]
 for(let r=12;r>=0;r--)for(let s=0;s<4;s++)queue.push([s,s*13+r])
 const state=cascade={canvas,frame:0}
 const start=performance.now()
 let card,last=start,lag=0,ended=false
 function finish(){
  if(ended||cascade!==state)return
  ended=true
  cancelAnimationFrame(state.frame)
  done()
 }
 state.finish=finish
 function launch(){
  const next=queue.shift()
  if(!next)return false
  const [s,c]=next,box=piles[s],w=box.width,h=box.height
  // The pile underneath shows the next lower card.
  const el=$('p'+(s+2)).querySelector('.card')
  if(el){
   if(rank(c)){
    const r=ranks[rank(c)-1]
    el.querySelectorAll('.corner').forEach(n=>n.innerHTML=r+icon(s))
   }else el.remove()
  }
  card={img:sprite(c,w,h,dpr),x:box.left,y:box.top,w,h,
   vx:w*(.05+Math.random()*.07)*(Math.random()<.75?-1:1),
   vy:-h*Math.random()*.11}
  return true
 }
 function step(){
  g.drawImage(card.img,card.x,card.y,card.w,card.h)
  card.x+=card.vx;card.y+=card.vy;card.vy+=card.h*.012
  if(card.y+card.h>H){card.y=H-card.h;card.vy*=-.82}
  return card.x+card.w>0&&card.x<W||launch()
 }
 function frame(now){
  lag+=Math.min(100,now-last);last=now
  while(lag>=1000/60){
   lag-=1000/60
   if(!step()){finish();return}
  }
  state.frame=requestAnimationFrame(frame)
 }
 // A short delay keeps the winning tap from skipping the animation.
 canvas.onpointerdown=e=>{e.preventDefault();if(performance.now()-start>600)finish()}
 launch()
 state.frame=requestAnimationFrame(frame)
}
function victory(){
 const show=()=>{
  popup('Nyertél!','Mind a négy színt kiraktad.<p>'+historyList.length+' lépés · '+$('time').textContent+'</p>','Új játék',deal)
  modal.addEventListener('close',()=>{if(cascade){stopCascade();render()}},{once:true})
 }
 if(!look.anim||matchMedia('(prefers-reduced-motion:reduce)').matches)show()
 else startCascade(show)
}
$('new').onclick=()=>historyList.length&&!lost&&!won()?popup('Új játékot kezdesz?','A mostani játszma véget ér, és új lapokat kapsz.','Új játék',deal):deal()
$('restart').onclick=()=>popup('Újrakezded a játékot?','Ugyanezt a leosztást kapod vissza az első lépés előtti állapotban.','Újrakezdés',reset)
$('undo').onclick=undo;$('hint').onclick=hint
document.onkeydown=e=>{if(cascade&&!modal.open){if(e.key==='Escape'){e.preventDefault();cascade.finish()}return};if(modal.open||$('journal').open||drag)return;if(e.key==='Escape'){selected=null;clear()}if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}if(['h','t'].includes(e.key))hint()}
// Appearance settings, stored separately from the game.
const lookKey='fernKlondikeLook'
const felts={green:['Zöld','#206455','#10493f','#0d4039','#0b3e36'],blue:['Kék','#24568a','#17406b','#113354','#0f2e4d'],red:['Bordó','#81313f','#63202d','#4e1823','#471520'],purple:['Lila','#59427e','#432f63','#35244f','#302147'],grey:['Szürke','#49545a','#343e44','#283136','#242c31'],black:['Fekete','#24282a','#141718','#0b0d0e','#090a0b']}
const faces={cream:['Krém','#fffcf3','#202e2b','#c73535'],white:['Fehér','#ffffff','#111111','#d0021b'],sepia:['Homok','#f1e2c0','#33281c','#a92e22'],dark:['Sötét','#22272b','#f1f3f4','#ff7b72']}
const backs={green:['Zöld','#174d46'],blue:['Kék','#1d4e89'],red:['Piros','#8c2432'],purple:['Lila','#4b2e83'],black:['Fekete','#1c1f22'],orange:['Narancs','#a4501a']}
const defaults={felt:'green',face:'cream',back:'green',four:false,anim:true}
let look={...defaults}
try{look={...defaults,...JSON.parse(localStorage.getItem(lookKey))}}catch{}
if(!felts[look.felt])look.felt=defaults.felt
if(!faces[look.face])look.face=defaults.face
if(!backs[look.back])look.back=defaults.back
const backArt=atob(getComputedStyle(document.documentElement).getPropertyValue('--back-art').trim())
const lookStyle=document.head.appendChild(document.createElement('style'))
function suitColor(s){
 const f=faces[look.face],dark=look.face==='dark'
 if(look.four&&s===2)return dark?'#6fd68a':'#1d7a34'
 if(look.four&&s===3)return dark?'#72b7ff':'#1565c0'
 return s%2?f[3]:f[2]
}
function applyLook(){
 const [,a,b,c,bar]=felts[look.felt],face=faces[look.face][1],back=backs[look.back][1]
 const art='url(data:image/svg+xml;base64,'+btoa(backArt.replaceAll('#174d46',back))+')'
 lookStyle.textContent='html{background:'+b+'!important}body{background:radial-gradient(ellipse at 50% 38%,'+a+','+b+' 72%,'+c+') fixed '+b+'!important}'
  +'@media(max-width:720px) and (orientation:portrait){footer{background:'+bar+'!important}}'
  +'.card{background-color:'+face+'!important}'
  +[0,1,2,3].map(s=>'.card.s'+s+'{color:'+suitColor(s)+'!important}').join('')
  +'.card.back,.table .card.back{background:'+back+' '+art+' center/100% 100% !important}'
 document.querySelector('meta[name="theme-color"]').content=b
}
// Close a dialog when both the press and the release land outside it.
function closeOutside(d){
 const outside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
 let pressed=false
 d.onpointerdown=e=>{pressed=e.target===d&&outside(e)}
 d.onclick=e=>{if(pressed&&e.target===d&&outside(e))d.close();pressed=false}
}
function lookMenu(){
 const row=(title,group,list)=>'<h3>'+title+'</h3><div class="swatches">'+Object.entries(list).map(([id,v])=>'<button data-group="'+group+'" data-id="'+id+'" aria-pressed="'+(look[group]===id)+'"><span style="background:'+v[1]+'"></span>'+v[0]+'</button>').join('')+'</div>'
 const check=(id,label)=>'<label class="option"><input type="checkbox" data-check="'+id+'"'+(look[id]?' checked':'')+'>'+label+'</label>'
 const draw=()=>{
  modal.innerHTML='<h2>Kinézet</h2>'+row('Háttér','felt',felts)+row('Lap színe','face',faces)+row('Hátlap','back',backs)+check('four','Négyszínű pakli')+check('anim','Győzelmi animáció')+'<section><button id="lookReset">Alapértelmezett</button><button class="primary" id="ok">Kész</button></section>'
  modal.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{look[el.dataset.group]=el.dataset.id;update('[data-group="'+el.dataset.group+'"][data-id="'+el.dataset.id+'"]')})
  modal.querySelectorAll('[data-check]').forEach(el=>el.onchange=()=>{look[el.dataset.check]=el.checked;update('[data-check="'+el.dataset.check+'"]')})
  $('lookReset').onclick=()=>{look={...defaults};update('#lookReset')}
  $('ok').onclick=()=>modal.close()
 }
 const update=focus=>{try{localStorage.setItem(lookKey,JSON.stringify(look))}catch{};applyLook();const y=modal.scrollTop;draw();modal.querySelector(focus).focus();modal.scrollTop=y}
 selected=null;clear();draw();modal.showModal();closeOutside(modal)
 modal.addEventListener('close',()=>{modal.onclick=modal.onpointerdown=null},{once:true})
}
applyLook()
$('look').onclick=lookMenu
closeOutside($('journal'))
let saved
try{saved=JSON.parse(localStorage.getItem(key))}catch{}
if(saved){({initial,p,historyList,seconds,archive=[],updated=Date.now()}=saved);render();checkOutcome()}else deal()
setInterval(()=>{if(!lost&&historyList.length&&!document.hidden&&!modal.open&&!$('journal').open&&!won()){seconds++;clock();save()}},1000)
let resizeTimer
window.addEventListener('resize',()=>{
 clearTimeout(resizeTimer)
 resizeTimer=setTimeout(()=>{if(!drag){selected=null;render()}},90)
})
function record(outcome){
 const moves=historyList.map((before,i)=>{
  const after=historyList[i+1]||p
  const from=before.findIndex((a,k)=>a.length>after[k].length)
  const to=after.findIndex((a,k)=>a.length>before[k].length)
  return [from,to,before[from][after[from].length],before[from].length-after[from].length]
 })
 return {outcome:won()?'Won':lost?'Lost':outcome,updated,seconds,moves}
}
function archiveGame(outcome){
 if(!historyList?.length&&!lost)return
 archive.unshift(record(outcome))
 archive.length=Math.min(50,archive.length)
}
const outcomes={'Won':'Győzelem','Lost':'Vereség','In progress':'Folyamatban','Restarted':'Újrakezdve','Left early':'Félbehagyva'}
function describe([from,to,c,n]){
 if(to===0)return ['Pakli visszafordítása','']
 const label=ranks[rank(c)]+'♠♥♣♦'[suit(c)]
 return [from===0?'Laphúzás':pileName(from)+' → '+pileName(to),label+(n>1?' +'+(n-1):'')]
}
function entry(game,current){
 const item=document.createElement('details'),head=document.createElement('summary'),log=document.createElement('div')
 const add=(parent,tag,str)=>{const child=document.createElement(tag);child.textContent=str;parent.append(child);return child}
 const title=add(head,'span',outcomes[game.outcome]||'Korábbi játszma')
 add(title,'small',current?'Jelenlegi játszma':new Date(game.updated).toLocaleString('hu-HU',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}))
 const n=game.moves.length
 add(head,'span',n+' lépés')
 add(head,'span',[Math.floor(game.seconds/60),game.seconds%60].map(v=>String(v).padStart(2,'0')).join(':'))
 log.className='log'
 item.append(head,log)
 item.ontoggle=()=>{
  if(!item.open||log.childElementCount)return
  if(!n)add(log,'p','Itt láthatod majd a lépéseidet.')
  for(let i=n-1;i>=0;i--){
   const [action,card]=describe(game.moves[i]),row=add(log,'div','')
   row.className='line';add(row,'small',i+1);add(row,'span',action)
   if(/[♥♦]/.test(card))add(row,'b',card).className='red'
   else add(row,'b',card)
  }
 }
 item.open=current&&(!archive.length||n>0)
 return item
}
$('history').onclick=()=>{
 selected=null;clear()
 $('records').replaceChildren(entry(record('In progress'),true),...archive.map(g=>entry(g,false)))
 $('journal').showModal()
 $('records').scrollTop=0
}
$('closeJournal').onclick=()=>$('journal').close()

})();
