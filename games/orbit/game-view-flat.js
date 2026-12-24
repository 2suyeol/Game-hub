/* 평면 화면: 3D 화면(game-view-3d.js)을 쓸 수 없을 때 대신 그림.
   그래픽 장치 없이 그리기 때문에(willReadFrequently) 장치가 초기화되어도 지워지지 않음. 적의 자리와 크기는 3D와 같음 */
const COLOR={fighter:'#68dcff',scout:'#ffc875',guard:'#c29aff'};
const half={fighter:[[0,-.55],[.24,-.15],[1,.22],[.95,.46],[.3,.32],[0,.5]],scout:[[0,-.8],[.34,.05],[.82,.6],[0,.34]],guard:[[0,-.82],[.66,-.56],[.95,.05],[.62,.68],[0,.84]]};
const SHAPE={};for(const k in half)SHAPE[k]=[...half[k],...half[k].slice(1,-1).reverse().map(([x,y])=>[-x,y])];
const HIT={kill:'#ffb955',hit:'#b492ff',escape:'#ff5473'};
export class FlatView{
  constructor(behind){
    this.behind=behind;this.canvas=document.createElement('canvas');this.canvas.id='flatCanvas';this.canvas.hidden=true;behind.after(this.canvas);
    this.c=this.canvas.getContext('2d',{willReadFrequently:true});this.effects=[];this.clock=0;
    this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stars=Array.from({length:110},(_,i)=>[(i*.618034)%1,(i*.754878)%1,.25+(i*7%10)/14,i%9?1:2]);
  }
  show(on){this.canvas.hidden=!on;this.behind.style.visibility=on?'hidden':'';this.effects=[];}
  clearEffects(){this.effects=[];}
  dispose(){}
  accept(events){
    for(const e of events){
      if(e.type==='shot')this.effects.push({at:e.position,age:0,life:.13});
      else if(HIT[e.type])this.effects.push({at:e.position,r:e.radius||1.5,color:HIT[e.type],age:0,life:e.type==='kill'?.55:.32});
    }
    this.effects.splice(0,this.effects.length-40);
  }
  draw(game,dt,aim){
    const box=this.behind.getBoundingClientRect(),W=Math.max(1,Math.round(Math.min(1280,box.width))),H=Math.max(1,Math.round(W*box.height/Math.max(1,box.width))),c=this.c,A=box.width/Math.max(1,box.height);
    if(this.canvas.width!==W||this.canvas.height!==H){this.canvas.width=W;this.canvas.height=H;}
    this.clock+=this.calm?0:dt;
    const put=p=>{const q=SpaceMath.project(p,A);return q&&[q.x*W,q.y*H,H/(2*Math.max(1,-p.z)*SpaceMath.TAN)];};
    let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#030713');g.addColorStop(1,'#0b1836');c.fillStyle=g;c.fillRect(0,0,W,H);
    c.fillStyle='#dcebff';for(const [x,y,a,s] of this.stars){c.globalAlpha=a;c.fillRect((x+this.clock*.002*s)%1*W,y*H,s,s);}c.globalAlpha=1;
    const sx=W*.2,sy=H*.36,sr=H*.12;g=c.createRadialGradient(sx,sy,sr*.2,sx,sy,sr*2.2);g.addColorStop(0,'#ffd27a');g.addColorStop(.42,'#f08a24');g.addColorStop(.47,'#f08a2455');g.addColorStop(1,'#f08a2400');
    c.fillStyle=g;c.fillRect(sx-sr*2.2,sy-sr*2.2,sr*4.4,sr*4.4);
    if(['playing','countdown','paused'].includes(game.phase))for(const e of [...game.enemies].sort((a,b)=>b.depth-a.depth)){
      const p=put(e.position);if(!p)continue;const r=Math.max(7,p[2]*e.radius),col=COLOR[e.type]||COLOR.fighter;
      c.save();c.translate(p[0],p[1]);
      c.fillStyle='#1d3350';c.strokeStyle=col;c.lineWidth=Math.max(1.5,r*.09);c.lineJoin='round';
      c.beginPath();(SHAPE[e.type]||SHAPE.fighter).forEach(([x,y],i)=>i?c.lineTo(x*r,y*r):c.moveTo(x*r,y*r));c.closePath();c.fill();c.stroke();
      c.fillStyle=col;c.beginPath();c.arc(0,0,r*.2,0,7);c.fill();
      if(e.hp>1){c.globalAlpha=.5;c.beginPath();c.arc(0,0,r*1.12,0,7);c.stroke();}
      c.restore();
    }
    const to=[(aim?.x??.5)*W,(aim?.y??.5)*H],tips=[.33,.67].map(x=>{
      const bx=x*W,by=H*.93,a=Math.atan2(to[1]-by,to[0]-bx),L=H*.17;
      c.save();c.translate(bx,by);c.rotate(a);c.fillStyle='#7ea6c6';c.fillRect(0,-H*.017,L,H*.034);c.fillStyle='#cfe6f7';c.fillRect(L*.82,-H*.022,L*.18,H*.044);c.restore();
      c.fillStyle='#4f7596';c.beginPath();c.arc(bx,by,H*.055,0,7);c.fill();
      return [bx+Math.cos(a)*L,by+Math.sin(a)*L];
    });
    c.fillStyle='#2b4560';c.beginPath();c.moveTo(W*.2,H);c.lineTo(W*.28,H*.94);c.lineTo(W*.72,H*.94);c.lineTo(W*.8,H);c.fill();
    for(const f of this.effects){
      f.age+=dt;const t=Math.min(1,f.age/f.life),p=put(f.at);if(!p)continue;
      if(f.r){
        const r=Math.max(9,p[2]*f.r);c.globalAlpha=(1-t)**2;c.fillStyle=f.color;c.beginPath();c.arc(p[0],p[1],r*(.6+t*(this.calm?.5:1.5)),0,7);c.fill();
        c.globalAlpha=1-t;c.strokeStyle='#fff2c7';c.lineWidth=2;c.beginPath();c.arc(p[0],p[1],r*(.5+t*(this.calm?.8:2.6)),0,7);c.stroke();
      }else{
        c.globalAlpha=1-t*.7;c.lineCap='round';
        for(const s of tips){const k=Math.max(0,t-.45),at=q=>[s[0]+(p[0]-s[0])*q,s[1]+(p[1]-s[1])*q],a=at(k),b=at(Math.min(1,t+.25));
          for(const [w,col] of [[7,'#32cfff66'],[2.5,'#eaffff']]){c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();}}
      }
      c.globalAlpha=1;
    }
    this.effects=this.effects.filter(f=>f.age<f.life);
  }
}
