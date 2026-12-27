import {collections,byId} from './honors.js';
import {insignia} from './insignia.js';
// نفس الرسم للبطاقات والرموز. نقطة الأصل وسط مساحة 128 × 128.
export const symbols = {
  ...Object.fromEntries(collections.map((p,i)=>[p.id,['👑','🛡️','🦅','🌙','💎','🔥','⭐','🌿','⚡','🌸','☄️','🧭','🏆'][i]])),
  r_shield:'🛡️',r_pass:'🔄',r_double:'⚔️',c_shield:'⛑️',c_life:'❤️',x_life:'🔁',
  h_shield:'🙈',h_move:'🌀',m_shield:'🛡️',m_radar:'📡',f_shield:'🕵️',s_hint:'💡',q_half:'❌',q_boost:'🚀',
  race:'🏎️', rroulette:'🔄', troulette:'🎡', teams:'⚔️', price:'🏷️', country:'🌍',
  replica:'🔤', bomb:'💣', chain:'🔗', cipher:'🔐', bluff:'🎭', connect4:'🔴',
  fast:'⚡', split:'↔️', join:'🧩', reverse:'🔃', order:'🔀', fix:'✏️', capital:'🏛️',
  flag:'🏳️', plural:'📚', singular:'📘', company:'🏢', translate:'🌐', cut:'💬',
  games:'🎮', shop:'🛒', daily:'🎁', badges:'🏅', frames:'🖼️', points:'🪙',
  profile:'👤', event:'📅', vote:'🗳️', tasks:'📋', clan:'🛡️', next:'⬅️', prev:'➡️',
  enter:'🚪', leave:'👋', plus:'➕', trash:'🗑️', preview:'👁️', channel:'#️⃣',
  rock:'🪨', paper:'📄', scissors:'✂️', down:'🔽', text:'📝', redpiece:'🔴', goldpiece:'🟡'
};
export function symbol(t,key,C){
  const {ctx:c,box}=t, B=C.blue,N=C.ink,G=C.gold,W=C.paper,L=C.glow1,P=Math.PI;
  const grad=c.createLinearGradient(-24,-49,22,52);
  grad.addColorStop(0,L);grad.addColorStop(0.68,B);grad.addColorStop(1,N);
  c.lineCap=c.lineJoin='round';
  function shape(pts,color,thickness=0){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(thickness){c.lineWidth=thickness;c.strokeStyle=color;c.stroke()}
    else{c.closePath();c.fillStyle=color;c.fill()}
  }
  const line=(x,y,a,b,color=B,width=10)=>shape([[x,y],[a,b]],color,width);
  function arc(x,y,r,color,width=10,start=0,end=P*2){
    c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*P);c.fill()}
  function turn(x,y,a,fn){c.save();c.translate(x,y);c.rotate(a);fn();c.restore()}
  function txt(s,x,y,z,col=W){
    c.font=z+'px A800, L800';c.textAlign='center';c.textBaseline='alphabetic';
    c.direction=/[ء-ي]/.test(s)?'rtl':'ltr';c.fillStyle=col;
    const m=c.measureText(s);c.fillText(s,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  }
  function star(x,y,r,col){shape(Array.from({length:10},(_,i)=>{const a=i*P/5-P/2,d=i%2?r*.48:r;return [x+d*Math.cos(a),y+d*Math.sin(a)]}),col)}
  const head=(x,y,dir,col)=>shape([[x-14*dir,y-14],[x,y],[x-14*dir,y+14]],col,10);
  const wheel=(r)=>{for(let j=0;j<8;j++){c.beginPath();c.moveTo(0,0);c.arc(0,0,r,j*P/4,(j+1)*P/4);c.fillStyle=j%2?N:L;c.fill()}dot(0,0,r*.24,G)};
  const person=(x,y,r,col)=>{dot(x,y,r,col);box(x-r*1.55,y+r*1.2,r*3.1,1.75*r,col,r*.8)};
  const check=(x,y,col)=>shape([[x-18,y],[x-5,y+12],[x+19,y-15]],col,10);
  function book(x,y,a,col){turn(x,y,a,()=>{box(-20,-41,40,82,col,7);box(-13,-29,26,8,W,3);box(-13,22,26,7,W,3)})}
  if(byId.has(key)){dot(0,0,55,N);insignia(c,byId.get(key),0,0,88,N);return}
  switch(key){
    case 'r_shield':case 'c_shield':case 'm_shield':case 'f_shield':case 'h_shield':{
      shape([[-46,-37],[0,-51],[46,-37],[42,8],[28,33],[0,52],[-28,33],[-42,8]],key==='c_shield'?C.red:grad);
      if(key==='r_shield')star(0,-1,31,G);
      if(key==='c_shield')check(0,0,W);
      if(key==='h_shield'){
        shape([[-33,-3],[-17,-18],[0,-22],[17,-18],[33,-3],[16,12],[0,16],[-16,12]],W);
        dot(0,-3,12,B);line(-22,22,22,-28,G,7)
      }
      if(key==='m_shield'){
        for(let i=0;i<8;i++)turn(0,-3,i*P/4,()=>line(0,-27,0,-15,W,6));
        dot(0,-3,19,W);dot(-6,-9,6,B);
      }
      if(key==='f_shield'){box(-31,-7,62,8,G,4);shape([[-23,-9],[-16,-28],[0,-23],[16,-28],[23,-9]],W);for(const k of [-1,1])dot(12*k,11,6,W)}
      break;
    }
    case 'r_pass':turn(0,3,0,()=>wheel(32));arc(0,3,48,B,9,-.32,4.52);shape([[-14,-60],[19,-45],[-12,-28]],G);break;
    case 'r_double':for(const k of [-1,1])turn(0,0,.78*k,()=>{box(-6,17,12,41,N,5);shape([[-10,25],[-10,-44],[0,-63],[10,-44],[10,25]],grad);box(-21,20,42,10,G,4)});break;
    case 'c_life':for(const k of [-1,1])shape([[k*25,-16],[k*57,-23],[k*49,-1],[k*29,17]],B);for(const k of [-1,1])dot(k*14,-5,19,C.red);shape([[-32,0],[32,0],[0,38]],C.red);line(-13,-38,13,-38,G,9);break;
    case 'x_life':arc(0,0,46,grad,10,-.23,4.5);shape([[-13,-60],[17,-45],[-12,-29]],G);for(let k of [-1,1])line(-27,k*11,-9,-k*11,B,7);arc(16,0,11,N,7);break;
    case 'h_move':arc(-17,0,33,B,12);line(-12,0,47,0,G,13);head(47,0,1,G);break;
    case 'm_radar':dot(0,0,51,N);arc(0,0,42,L,4);arc(0,0,24,L,4);shape([[0,0],[0,-44],[31,-31]],'#72E8CF');line(0,0,31,-31,W,5);dot(-19,13,8,G);dot(17,26,5,W);break;
    case 's_hint':dot(0,-14,35,grad);box(-18,6,36,26,B,6);box(-14,38,28,9,N,4);shape([[4,-38],[-17,-8],[-3,-8],[-6,16],[16,-16],[2,-16]],G);break;
    case 'q_half':for(let k of [-1,1])turn(22*k,-4*k,k*.23,()=>{box(-24,-37,48,74,W,8);box(-21,-34,42,68,k===1?B:N,7);for(let j of [-1,1])line(-10,j*11,10,-j*11,W,6)});break;
    case 'q_boost':turn(0,0,.68,()=>{shape([[-14,0],[-33,17],[-34,40],[0,24],[34,40],[33,17],[14,0]],N);shape([[-20,24],[-20,-18],[-12,-40],[0,-55],[12,-40],[20,-18],[20,24]],grad);dot(0,-13,10,W);shape([[-10,30],[10,30],[0,56]],G)});break;

    case 'race': {
      // عداد السباق، الإبرة ذهبية حتى على نسخة الشات.
      dot(0,2,55,grad);dot(0,2,45,N);
      arc(0,2,46,W,3,.82*P,2.18*P);
      for(let j=0;j<9;j++)turn(0,2,(-.7+.175*j)*P,()=>line(0,-38,0,j%2?-34:-29,j>6?G:W,5));
      shape([[-8,1],[35,-28],[6,13]],G);dot(0,6,11,G);dot(0,6,4,N);
      line(-16,30,16,30,W,7);break;
    }
    case 'rroulette':wheel(33);arc(0,0,49,B,10,-.2,4.7);shape([[-3,-62],[23,-49],[-3,-36]],B);break;
    case 'troulette':turn(0,-16,0,()=>wheel(36));person(-28,20,12,N);person(28,20,12,B);break;
    case 'teams':person(-32,-16,16,B);person(32,-16,16,N);shape([[6,-48],[-14,6],[-2,6],[-6,48],[16,-7],[4,-7]],G);break;
    case 'price':turn(0,0,-.72,()=>{shape([[-38,-26],[0,-54],[38,-26],[38,49],[-38,49]],grad);dot(0,-29,7,W);txt('$',0,12,55)});break;
    case 'country':dot(-5,0,48,grad);shape([[-49,-15],[-23,-39],[-12,-23],[7,-24],[2,-10],[-17,0],[-28,-11]],W);shape([[-29,0],[-6,-6],[5,14],[-18,38],[-22,16]],W);dot(26,-20,25,G);shape([[3,-12],[26,24],[49,-12]],G);dot(26,-20,10,N);break;
    case 'replica':turn(-16,0,-.26,()=>box(-31,-44,62,88,N,9));box(-23,-43,74,92,W,11);box(-18,-38,64,82,grad,8);txt('أ',14,2,61);break;
    case 'bomb':dot(-7,11,40,grad);line(14,-26,23,-38,N,16);line(24,-38,34,-35,N,6);star(42,-37,17,G);arc(-7,11,27,W,7,3.55,4.35);break;
    case 'chain':turn(0,0,.78,()=>{for(const k of [-1,1]){c.beginPath();c.roundRect(-20,k*24-28,40,56,19);c.strokeStyle=k===1?N:B;c.lineWidth=13;c.stroke()}line(0,-15,0,15,W,15);line(0,-17,0,17,B,9)});break;
    case 'cipher':arc(0,-21,25,N,13,P,2*P);box(-40,-19,80,68,grad,12);dot(0,6,10,W);line(0,7,0,28,W,10);break;
    case 'bluff':shape([[-55,-32],[-9,-21],[0,-14],[9,-21],[55,-32],[48,11],[26,30],[0,15],[-26,30],[-48,11]],grad);for(const k of [-1,1])shape([[k*10,0],[k*39,-10],[k*31,9],[k*19,10]],W);break;
    case 'connect4':box(-51,-51,102,102,grad,16);for(let j=0;j<9;j++)dot((j%3-1)*32,(Math.floor(j/3)-1)*32,11,j%4?W:G);break;
    case 'fast':line(-48,-25,-13,-25,B,9);line(-56,-3,-23,-3,N,9);line(-42,19,-20,19,B,9);shape([[14,-50],[50,-50],[24,-9],[49,-9],[-7,54],[6,8],[-9,8]],grad);break;
    case 'split':case 'join':{
      const k=key==='join'?-1:1;
      for(const side of [-1,1]){const x=side*29;line(x-17,0,x+17,0,B,11);head(x+17*k*side,0,k*side,B)}
      if(k===1){line(0,-34,0,-14,N,8);line(0,14,0,34,N,8)}break;
    }
    case 'reverse':arc(0,0,41,grad,13,-P*.94,P*.15);arc(0,0,41,N,13,P*.2,P*.96);shape([[-57,-25],[-40,12],[-22,-22]],B);shape([[22,22],[40,-12],[57,25]],N);break;
    case 'order':for(const k of [-1,1]){shape([[-48,k*25],[-22,k*25],[18,-k*25],[46,-k*25]],k===1?B:N,11);head(46,-k*25,1,k===1?B:N)}break;
    case 'fix':txt('أ',-22,-7,65,N);check(23,11,B);line(-40,41,41,41,B,8);break;
    case 'capital':shape([[-55,-20],[0,-53],[55,-20]],grad);for(const x of [-34,0,34])line(x,-8,x,28,B,13);line(-46,43,46,43,N,12);break;
    case 'flag':line(-37,-49,-37,52,N,10);shape([[-32,-43],[7,-48],[48,-34],[48,18],[7,4],[-32,9]],grad);break;
    case 'plural':book(-34,0,0,N);book(-2,0,0,B);book(32,0,-.21,L);break;
    case 'singular':box(-39,-48,78,96,grad,10);line(-23,-42,-23,42,N,7);box(-10,-29,39,11,W,3);box(-10,-9,31,7,W,3);break;
    case 'company':box(-42,-51,55,101,grad,6);box(17,-16,28,66,N,5);for(let j=0;j<8;j++)box(-32+j%2*21,-39+Math.floor(j/2)*21,12,11,W,2);break;
    case 'translate':box(-55,-44,61,69,N,12);txt('A',-25,-11,45);box(-6,-21,65,72,W,12);box(0,-15,54,60,B,9);txt('ع',27,15,42);break;
    case 'cut':box(-49,-40,98,69,grad,18);shape([[-29,20],[-29,49],[6,20]],B);for(const x of [-25,0,25])dot(x,-6,7,W);break;
    case 'games':box(-54,-32,108,64,grad,24);line(-38,0,-10,0,W,9);line(-24,-14,-24,14,W,9);dot(18,7,7,W);dot(35,-7,7,G);break;
    case 'shop':shape([[-55,-41],[-40,-41],[-22,20],[34,20],[47,-19],[-32,-19]],B,10);dot(-16,42,8,N);dot(27,42,8,N);break;
    case 'daily':arc(-13,-30,13,B,8);arc(13,-30,13,B,8);box(-42,-10,84,59,grad,8);box(-50,-22,100,21,B,5);box(-7,-22,14,71,G,1);break;
    case 'badges':shape([[-30,-5],[-41,51],[-12,40],[0,16],[14,40],[41,51],[30,-5]],N);dot(0,-13,39,B);star(0,-13,27,G);break;
    case 'frames':box(-48,-48,96,96,grad,18);box(-35,-35,70,70,W,9);star(0,0,27,B);break;
    case 'points':dot(0,0,51,N);dot(0,0,42,G);star(0,0,32,N);break;
    case 'profile':person(0,-22,23,grad);break;
    case 'event':box(-45,-37,90,83,grad,12);for(let k of [-22,22])line(k,-48,k,-30,N,10);check(0,11,W);break;
    case 'vote':box(-49,4,98,45,N,8);box(-31,-49,62,59,B,5);check(0,-21,W);line(-24,24,24,24,W,7);break;
    case 'tasks':box(-40,-44,80,94,grad,10);box(-20,-52,40,21,N,6);check(0,9,W);break;
    case 'clan':shape([[-45,-39],[0,-52],[45,-39],[40,14],[0,54],[-40,14]],grad);star(0,-6,30,G);break;
    case 'prev':case 'next':{let k=key==='next'?-1:1;line(-40,0,40,0,B,13);shape([[k*14,-26],[k*40,0],[k*14,26]],B,13);break}
    case 'enter':case 'leave':{let k=key==='enter'?1:-1;shape([[0,-44],[41,-44],[41,44],[0,44]],N,10);line(-46,0,16,0,B,11);head(k===1?16:-46,0,k,B);break}
    case 'plus':line(-42,0,42,0,B,16);line(0,-42,0,42,B,16);break;
    case 'trash':box(-32,-22,64,71,grad,9);line(-39,-34,39,-34,N,11);line(-12,-48,12,-48,N,9);for(const x of [-11,11])line(x,-7,x,30,W,6);break;
    case 'preview':c.fillStyle=grad;c.beginPath();c.moveTo(-56,0);c.quadraticCurveTo(0,-76,56,0);c.quadraticCurveTo(0,76,-56,0);c.fill();dot(0,0,23,W);dot(0,0,13,N);break;
    case 'channel':for(const k of [-19,19]){line(k+9,-46,k-9,46,B,11);line(-43,k,43,k,B,11)}break;
    case 'rock':shape([[-53,14],[-32,-31],[13,-43],[49,-9],[51,29],[12,42],[-30,39]],grad);shape([[-32,-31],[13,-43],[-7,6],[-53,14]],L);break;
    case 'paper':box(-38,-48,76,96,grad,8);for(let y of [-25,-4,17])line(-21,y,21,y,W,7);break;
    case 'scissors':for(const k of [-1,1]){arc(22*k,29,15,N,10);line(16*k,14,-34*k,-44,B,11)}break;
    case 'down':shape([[-35,-19],[0,18],[35,-19]],B,15);break;
    case 'text':for(const y of [-27,0,27])line(y===27?-7:-42,y,42,y,B,13);break;
    case 'redpiece':case 'goldpiece':dot(0,0,54,key==='redpiece'?'#D52B43':'#F6C527');arc(0,0,43,'#FFFFFF80',5);break;
  }
}
