// 3D 화면을 불러오지 못하면(인터넷 끊김 등) 평면 화면으로 시작함. 고르는 일은 hub-display.js가 함
const late=new Promise((_,no)=>setTimeout(()=>no(new Error('시간 초과')),8000));
try{
  const {OrbitView}=await Promise.race([import('./game-view-3d.js'),late]);
  window.OrbitView=OrbitView;
}catch(error){console.error('3D 화면을 불러오지 못함:',error);}
try{
  await import('./hub-display.js');
}catch(error){
  document.getElementById('rendererError').hidden=false;
  document.getElementById('rendererMessage').textContent='게임을 시작하지 못했습니다. 새로고침해 주세요.';
  document.getElementById('gameCard').hidden=true;
  console.error('Orbit failed:',error);
  if(window.Hub)Hub.ready();
}
