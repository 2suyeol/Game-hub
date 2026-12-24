import {FlatView} from "./game-view-flat.js";
/* 게임 센터용 화면 스크립트 (원래 display.js에서 서버·QR 연결 부분을 게임 센터 입력으로 바꿈)
   조준: 게임 센터가 보내는 조이콘 방향 값을 원래 motion.js의 행렬 계산으로 변환
   발사: A / 일시정지: B / 홈: + 길게 (게임 센터가 처리) */
const $=id=>document.getElementById(id);
const game=new OrbitGame();
// 3D가 끊기면(그래픽 장치 초기화, 3D를 못 쓰는 컴퓨터, 인터넷 끊김) 멈추지 않고 평면 화면으로 이어서 함
const flat=new FlatView($("gameCanvas"));let solid=null,view=flat;
try{if(window.OrbitView)view=solid=new OrbitView($("gameCanvas"));}catch(error){console.error("3D 화면을 쓸 수 없음:",error);}
flat.show(view===flat);
function useView(next){if(view===next)return;view=next;flat.show(next===flat);next.clearEffects();}
function pickView(){
  if(!solid||!solid.available)useView(flat);
  else if(!["playing","countdown","paused"].includes(game.phase))useView(solid);      // 하던 판은 끝까지 같은 화면으로
}
const aimSmoother=new PhoneInput.AimSmoother(),timing=PhoneInput.timing;
let shown=null,target=null,stopped=false,manualPaused=false,lastFrame=0,active=false,autoFire=true;
// 입력 상태
let reference=null,sample=null,sampleAt=-1e9,pointerAt=-1e9,connected=true;
const points=()=>Records.points("orbit",game.score);      // 10,000점 만점으로 바꾼 점수
let firing=false,fireCount=0,controllerVersion=1,lastPhase="",recorded=true,begun=false;

// 노트북 조작: 마우스(트랙패드)나 방향키로 조준. 조이콘을 크게 움직이면 조이콘으로 돌아감
let laptop=!Hub.inHub,laptopFrom=null;
const aimKeys=new Set();

function useSample(o){
  if(laptop){
    laptopFrom=laptopFrom||{a:o.a,b:o.b};
    if(Math.abs((o.a-laptopFrom.a+540)%360-180)<4&&Math.abs(o.b-laptopFrom.b)<4)return;
    laptop=false;
  }
  sample={alpha:o.a,beta:o.b,gamma:o.g};sampleAt=performance.now();
  if(!reference)reference=PhoneMotion.matrix(sample);      // 처음 들어온 방향을 화면 가운데로
  const p=PhoneMotion.aim(reference,sample);
  if(p){target={x:p.x,y:p.y};aimSmoother.push(target);}
}
Hub.on("motion",o=>{if(PhoneMotion.valid({alpha:o.a,beta:o.b,gamma:o.g}))useSample(o);});
Hub.on("calibrate",()=>{if(sample){reference=PhoneMotion.matrix(sample);aimSmoother.clear();target={x:.5,y:.5};aimSmoother.push(target);}});
Hub.on("pointer",p=>{if(laptop||!Hub.inHub||performance.now()-sampleAt<timing.inputGrace)return;pointerAt=performance.now();target={x:p.x,y:p.y};aimSmoother.push(target);});
Hub.on("button",b=>{if(Hub.inHub)onButton(b);});      // 게임 센터 밖에서는 아래 노트북 조작이 처리
function onButton(b){
  if(b.key==="A"){
    if(b.down&&!firing){firing=true;fireCount++;}
    else if(!b.down)firing=false;
  }else if(b.key==="B"&&b.down&&game.tut){skipTutorial();
  }else if(b.key==="B"&&b.down&&["playing","countdown","paused"].includes(game.phase)){
    manualPaused=!manualPaused;
  }
}
function useLaptop(point){
  if(!laptop){laptop=true;laptopFrom=null;}
  if(point){target=point;aimSmoother.push(target);}
  Hub.activity();
}
addEventListener("mousemove",e=>{
  if(!e.movementX&&!e.movementY)return;
  const r=$("gameCanvas").getBoundingClientRect();
  useLaptop({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});
});
addEventListener("mousedown",e=>{
  if(e.button!==0||e.target.closest("button"))return;
  const r=$("gameCanvas").getBoundingClientRect();
  useLaptop({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});onButton({key:"A",down:true});
});
addEventListener("mouseup",()=>onButton({key:"A",down:false}));
const AIM_KEYS={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]};
const FIRE_KEYS=["Space","KeyZ","Enter"];
addEventListener("keydown",e=>{
  if(e.code==="Escape"){Hub.exit();return;}
  if(AIM_KEYS[e.code]){e.preventDefault();useLaptop(target||{x:.5,y:.5});aimKeys.add(e.code);}
  else if(FIRE_KEYS.includes(e.code)){e.preventDefault();if(!e.repeat){useLaptop(target||{x:.5,y:.5});onButton({key:"A",down:true});}}
  else if((e.code==="KeyX"||e.code==="KeyP")&&!e.repeat){useLaptop();onButton({key:"B",down:true});}
});
addEventListener("keyup",e=>{aimKeys.delete(e.code);if(FIRE_KEYS.includes(e.code))onButton({key:"A",down:false});});
addEventListener("blur",()=>{aimKeys.clear();firing=false;});
function moveByKeys(dt){
  if(!aimKeys.size||!target)return;
  let x=0,y=0;for(const k of aimKeys){x+=AIM_KEYS[k][0];y+=AIM_KEYS[k][1];}
  target={x:Math.max(0,Math.min(1,target.x+x*.5*dt)),y:Math.max(.14,Math.min(.88,target.y+y*.7*dt))};
  aimSmoother.push(target);
}
Hub.on("controller",d=>{connected=d.connected;firing=false;if(d.connected)controllerVersion++;});
/* 순위표: 시작 화면과 결과 화면 옆에 다섯 명까지. mine은 방금 등록한 기록 */
let mine=null,boardKey="";
function board(){
  const all=Records.ranks("orbit"),on=all.length>0&&(game.phase==="ready"||game.phase==="over"&&recorded);
  $("board").hidden=!on;
  if(game.phase==="playing")mine=null;
  const key=JSON.stringify([mine,all.length,all[0]]);if(!on||key===boardKey)return;boardKey=key;
  const h=document.createElement("h2");h.textContent="순위";
  $("board").replaceChildren(h,...all.slice(0,5).map((r,i)=>{
    const row=document.createElement("div");if(mine&&r.sid===mine.sid)row.className="me";
    for(const [t,v] of [["i",i+1],["span",r.sid],["b",r.score.toLocaleString("ko-KR")]]){const c=document.createElement(t);c.textContent=v;row.append(c);}
    return row;
  }));
}
Hub.on("form",d=>{
  if(game.phase!=="over"||recorded)return;
  mine=Records.add("orbit",{sid:d.values.sid,score:game.score,info:`격추 ${game.kills}대${game.reason==="time"?", 방어 성공":""}`});
  recorded=true;game.needTutorial=true;updatePad(true);
});
Hub.on("formSkip",()=>{mine=null;recorded=true;game.needTutorial=true;updatePad(true);});
Hub.on("exit",()=>{stopped=true;try{solid?.dispose();}catch{}});

/* 튜토리얼: 규칙은 game-engine.js, 여기서는 안내만 */
const TUT=[
  {move:"aim",text:"적을 겨누기"},
  {move:"aim",hold:"A",text:"겨눈 채 A 누르고 있기"},
  {move:"aim",hold:"A",text:"가까이 오기 전에 맞히기"}
];
function skipTutorial(){manualPaused=false;game.endTutorial();}
function tutorialUi(){
  const t=game.tut,on=!!t&&game.phase==="playing";$("tutPanel").hidden=!on;
  if(on&&TUT[t.step])JoyGuide.show(TUT[t.step]);else JoyGuide.hide();
  if(!on)return;
  $("tutStep").textContent=t.done?"연습 끝!":`${t.step+1} / ${TUT.length}   ·   ${Math.min(t.kills,t.goal)} / ${t.goal}대`;
  $("tutSkip").textContent=(laptop?"X 키":"B")+" 건너뛰기";
}

function updatePad(force){
  const key=laptop+"|"+!!game.tut+"|"+game.phase+"|"+recorded+"|"+manualPaused;
  if(key===lastPhase&&!force)return;lastPhase=key;
  if(game.phase==="over"&&!recorded){
    Hub.setPad("form",{title:game.reason==="time"?"방어 성공! 기록을 남기시겠어요?":"기록을 남기시겠어요?",big:points().toLocaleString("ko-KR")+"점",
      hint:`격추 ${game.kills}대, 명중률 ${game.shots?Math.round(game.hits/game.shots*100):0}%, 최고 연속 ${game.bestCombo}`,
      fields:[{id:"sid",label:"학번",inputmode:"numeric",maxlength:10}],submit:"기록 등록",skip:"등록 없이 넘어가기"});
  }else if(game.tut&&game.phase==="playing"){
    Hub.setPad("motion",{title:"연습 중"});
  }else if(game.phase==="playing"||game.phase==="countdown"){
    Hub.setPad("motion",{title:"방어 중",hint:laptop?"":"손목을 움직여 적을 겨누세요. 겨누면 자동 발사, A를 누르고 있으면 연사합니다. B는 일시정지."});
  }else if(game.phase==="paused"){
    Hub.setPad("motion",{title:"일시정지",hint:laptop?"":"B를 누르면 이어서 진행합니다."});
  }else{
    Hub.setPad("motion",{title:"오빗 디펜스",hint:laptop?"":"어깨 버튼 쪽을 화면 가운데로 향하고 X로 조준을 맞춘 뒤, A로 출격하세요."});
  }
}

function gameUi(){
  $("scoreValue").textContent=points().toLocaleString("ko-KR");
  $("timeValue").textContent=String(Math.ceil(game.time)).padStart(2,"0");
  tutorialUi();
  $("livesValue").textContent="●".repeat(game.lives)+"○".repeat(5-game.lives);
  $("livesValue").setAttribute("aria-label","방어력 "+game.lives);
  $("pauseGame").disabled=!["playing","countdown","paused"].includes(game.phase);
  $("pauseGame").textContent=manualPaused?"계속하기":"일시정지";
  $("comboLabel").hidden=game.combo<3||!!game.tut||game.phase!=="playing";
  $("comboLabel").textContent=game.combo+" CHAIN · ×"+Math.min(4,1+Math.floor(game.combo/5));
  $("countdown").hidden=game.phase!=="countdown";
  if(game.phase==="countdown")$("countdown").textContent=Math.max(1,Math.ceil(game.countdown));
  $("gameCard").hidden=["playing","countdown"].includes(game.phase);
  $("resultStats").hidden=game.phase!=="over";$("how").hidden=game.phase!=="ready";
  $("startGame").disabled=!active;
  if(game.phase==="ready"){
    $("gameEyebrow").textContent="오빗 디펜스 · 60초";$("gameTitle").textContent="다가오는 적을 막으세요!";
    $("gameHelp").textContent="60초 동안 버티면 성공, 적을 다섯 번 놓치면 끝나요.";
    const how=laptop?[["마우스","움직여서 적을 겨누면 저절로 쏩니다"],["클릭","누르고 있으면 더 빨리 쏩니다"],["X","일시정지"]]:[["X (▲)","화면 가운데를 가리키고 눌러 조준 맞추기"],["겨누기","조이콘을 움직여 적에게 맞추면 저절로 쏩니다"],["A (▶)","누르고 있으면 더 빨리 쏩니다"]];
    how.forEach((h,i)=>{$("how"+(i+1)+"k").textContent=h[0];$("how"+(i+1)).textContent=h[1];});
    $("startGame").textContent=active?(laptop?"클릭으로 시작":"A로 시작"):"조이콘이나 마우스를 움직여 조준을 시작하세요";
    $("gameTip").textContent="시작하면 하는 방법을 먼저 보여드려요.";
  }else if(game.phase==="paused"){
    $("gameEyebrow").textContent="일시정지";$("gameTitle").textContent="잠시 대기.";
    $("gameHelp").textContent=game.pauseReason;
    $("startGame").textContent=active?"계속하기":"조준을 기다리는 중";
    $("gameTip").textContent="시간과 적의 움직임은 멈춰 있습니다.";
  }else if(game.phase==="over"){
    $("gameEyebrow").textContent=game.reason==="time"?"60초 방어 완료":"방어막이 모두 사라졌어요";
    $("gameTitle").textContent=game.reason==="time"?"방어 성공!":"다시 도전!";
    $("gameHelp").textContent=!recorded?"학번을 적어 기록을 남겨주세요.":mine?`${mine.sid} 님은 ${mine.rank}위예요.${mine.up?"":` 내 최고 기록 ${mine.best.toLocaleString("ko-KR")}점`}`:laptop?"클릭이나 스페이스로 다시 출격합니다.":"A를 누르면 다시 출격합니다.";
    $("finalScore").textContent=points().toLocaleString("ko-KR");$("finalKills").textContent=game.kills;
    $("finalAccuracy").textContent=(game.shots?Math.round(game.hits/game.shots*100):0)+"%";$("finalCombo").textContent=game.bestCombo;
    $("startGame").textContent="다시 출격";
    $("gameTip").textContent=laptop?"":"A를 뗐다가 다시 누르면 재시작합니다.";
  }
}

function animate(now){
  if(stopped)return;
  requestAnimationFrame(animate);           // 먼저 예약: 한 번 오류가 나도 화면이 멈추지 않음
  pickView();
  const dt=lastFrame?Math.min(.1,(now-lastFrame)/1000):0;lastFrame=now;
  moveByKeys(dt);
  // 마우스는 가만히 두어도 조준이 유지됨
  const inputAge=laptop?0:Math.min(now-sampleAt,now-pointerAt);
  active=!!((connected||laptop)&&target&&inputAge<timing.inputGrace&&!document.hidden);
  if(!active){shown=null;}
  else shown=aimSmoother.step(dt);
  const rect=$("gameCanvas").getBoundingClientRect(),aspect=rect.width/rect.height,aimAt=shown;
  if(aimAt){
    $("aim").style.left=(Math.max(.02,Math.min(.98,aimAt.x))*100)+"%";
    $("aim").style.top=(Math.max(.04,Math.min(.96,aimAt.y))*100)+"%";
  }
  if(shown){
    $("aim").classList.toggle("is-outside",!SpaceMath.validPoint(shown));
    $("xValue").textContent=(shown.x*100).toFixed(1);$("yValue").textContent=(shown.y*100).toFixed(1);
    $("statusText").textContent=shown.x<0||shown.x>1||shown.y<0||shown.y>1?"화면 밖을 향하고 있습니다 · X를 눌러 조준을 맞춰보세요":laptop?"마우스·방향키로 조준 · 클릭·스페이스로 발사 · X 일시정지":autoFire?"3D 조준 연결됨 · 적을 겨누면 자동 사격 · A로도 발사":"3D 조준 연결됨 · A를 길게 눌러 연사";
  }else{
    $("xValue").textContent="—";$("yValue").textContent="—";
    $("statusText").textContent=connected?"조이콘이나 마우스를 움직이면 조준이 시작됩니다":"조이콘 연결이 끊겼습니다 · 다시 연결하면 이어집니다";
  }
  // 게임 센터 밖(개발 모드)에서 쓰던 일시정지 상태가 남지 않게, 게임이 끝나면 해제
  if(!["playing","countdown","paused"].includes(game.phase))manualPaused=false;
  const blocked=manualPaused||document.hidden;
  const isFiring=active&&firing&&inputAge<timing.fireGrace+200;
  const freshAim=active&&inputAge<timing.fireGrace;
  $("aim").hidden=!active;
  const before=game.phase;
  // 기록 입력 중에는 A로 재시작되지 않도록 발사 입력을 막음
  const holdForForm=game.phase==="over"&&!recorded;
  const events=game.tick(dt,{active,point:aimAt,firing:holdForForm?false:isFiring,freshAim,autoFire,fireCount:holdForForm?game.lastFireCount:fireCount,controllerVersion,aspect,blocked,
    blockReason:manualPaused?(laptop?"X 키를":"B를")+" 누르면 이어서 진행합니다.":"조준을 기다리는 중입니다. 조이콘을 움직이면 자동으로 이어집니다."});
  if(before!=="over"&&game.phase==="over")recorded=!Hub.inHub;   // 새로 끝난 판 (게임 센터 밖에는 입력칸이 없음)
  if(game.phase==="countdown"&&before!=="countdown"&&before!=="paused")view.clearEffects();
  const real=!game.tut&&["countdown","playing","paused"].includes(game.phase);      // 연습이 아닌 본게임
  if(real&&!begun)Hub.begin();begun=real;
  view.accept(events);
  const locked=active&&!blocked&&game.phase==="playing"?game.target(aimAt,aspect):null;
  guide(now,events,aspect);
  $("aim").classList.toggle("is-locked",!!locked);
  $("aim").classList.toggle("is-firing",events.some(e=>e.type==="shot"));
  $("targetReadout").textContent=locked?"조준 완료!":game.phase==="playing"?"전방 목표 "+game.enemies.length+"대":"전방 스캔 중";
  $("rangeReadout").textContent=locked?"거리 "+Math.round(locked.distance)+" m · "+(autoFire?"자동 사격":"수동 사격"):"함대 전진 · 반시계 순항";
  gameUi();                                  // 점수와 안내는 3D보다 먼저: 그림에 문제가 생겨도 보이게
  try{view.draw(game,document.hidden?0:dt,aimAt);}catch(error){if(view!==solid)throw error;console.error("3D 화면 오류:",error);solid=null;}
  if(view.navigation){
    const nav=view.navigation;
    for(const planet of nav.map){const dot=$("map-"+planet.id);dot.setAttribute("cx",planet.x);dot.setAttribute("cy",planet.y);}
    $("fleetMapMarker").setAttribute("transform","rotate("+(-nav.angle*180/Math.PI)+" 64 64)");
    $("voyageProgress").textContent=view.reduceMotion?"동작 줄이기 · 항로 정지":game.phase==="paused"?"일시정지 · 항로 대기":"항로 진행 "+Math.floor(nav.progress*100)+"%";
  }
  if(game.phase==="playing")Hub.activity();
  board();updatePad(false);
}
/* 노려야 할 적 표시, 놓침 알림 */
let alertUntil=0,alertTip=false;
function say(text,ms,tip){$("alert").textContent=text;alertUntil=performance.now()+ms;alertTip=!!tip;}
function guide(now,events,aspect){
  const playing=game.phase==="playing",t=game.tut,since=60-game.time;
  // 가장 가까운 적: 연습과 처음 15초에는 늘, 그 뒤로는 위험할 때만
  let e=null;if(playing&&!(t&&t.done))for(const q of game.enemies)if(!e||q.depth<e.depth)e=q;
  const near=e&&e.depth<38&&e.speed>0,p=e&&(t||since<15||near)?SpaceMath.project(e.position,aspect):null;
  $("lead").hidden=!p;
  if(p){$("lead").style.left=p.x*100+"%";$("lead").style.top=p.y*100+"%";$("lead").classList.toggle("is-near",near);$("leadText").textContent=near?"빨리 막으세요!":"여기를 겨누세요";}
  if(!t&&events.some(v=>v.type==="escape")&&game.phase==="playing")say(`놓쳤어요! 남은 방어막 ${game.lives}칸`,1500);
  if(events.some(v=>v.type==="launch")&&!t&&since<1)say(laptop?"적을 겨누면 저절로 쏩니다 · 누르고 있으면 더 빨리":"적을 겨누면 저절로 쏩니다 · A를 누르고 있으면 더 빨리",5000,true);
  $("alert").hidden=now>alertUntil||!playing||!!t;$("alert").classList.toggle("is-tip",alertTip);
}
function startOrResume(){
  if(!active)return;
  if(game.phase==="paused"){manualPaused=false;return;}
  manualPaused=false;view.clearEffects();game.start();
}
$("startGame").addEventListener("click",startOrResume);
$("autoFire").addEventListener("click",()=>{autoFire=!autoFire;$("autoFire").textContent=autoFire?"자동 사격 켜짐":"수동 사격";$("autoFire").setAttribute("aria-pressed",String(autoFire));});
$("pauseGame").addEventListener("click",()=>{manualPaused=!manualPaused;});
$("soundButton").addEventListener("click",()=>{try{const sound=solid.toggleSound();$("soundButton").textContent=sound?"소리 끄기":"소리 켜기";$("soundButton").setAttribute("aria-pressed",String(sound));}catch{$("statusText").textContent="이 브라우저에서 소리를 켤 수 없습니다";}});
document.addEventListener("visibilitychange",()=>{lastFrame=0;if(document.hidden)firing=false;});
window.addEventListener("pagehide",()=>{stopped=true;try{solid?.dispose();}catch{}});
requestAnimationFrame(animate);
window.focus();
Hub.ready();
// 점검용 (개발자 도구에서 window.orbit 으로 상태 확인)
window.orbit={game,get aim(){return shown;}};
