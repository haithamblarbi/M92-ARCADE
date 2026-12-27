// رسومات متجهية بألوان البطاقات، بأحجام تتدرج من الإيموجي إلى إطار الملف.
const tau=Math.PI*2;
function pen(c){
  c.lineJoin=c.lineCap='round';
  const poly=(p,col,w=0)=>{
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
    else{c.closePath();c.fillStyle=col;c.fill()}
  };
  const circle=(x,y,r,col,w=0,a=0,b=tau)=>{
    c.beginPath();c.arc(x,y,r,a,b);
    if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}else{c.fillStyle=col;c.fill()}
  };
  const star=(x,y,r,n,col,inner=.51)=>poly(Array.from({length:2*n},(_,i)=>{
    const a=i*Math.PI/n,d=r*(i%2?inner:1);
    return [x+d*Math.sin(a),y-d*Math.cos(a)]
  }),col);
  return {poly,circle,star};
}
export function insignia(c,pack,x,y,size,ink='#101354',paper=false){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  const {poly:p,circle:o,star:s}=pen(c),a=paper?ink:pack.color,b=paper?'#F4BC3E':pack.accent;
  switch(pack.shape){
    case 'crown':
      p([[-47,-24],[-23,-5],[0,-40],[23,-5],[47,-24],[35,20],[-35,20]],a);
      for(const k of [-1,1])o(k*46,-27,6,b);
      p([[-32,33],[32,33]],a,9);s(0,1,12,4,ink);o(0,-41,6,b);break;
    case 'shield':
      p([[-41,-30],[0,-45],[41,-30],[36,10],[24,28],[0,45],[-24,28],[-36,10]],a);
      p([[-24,-4],[0,-20],[24,-4],[24,9],[0,-6],[-24,9]],ink);
      p([[-17,17],[0,6],[17,17],[0,28]],ink);break;
    case 'wing':
      for(const k of [-1,1])p([[0,5],[49*k,-35],[41*k,-6],[20*k,1],[36*k,3],[24*k,18],[7*k,19],[0,38]],a);
      s(0,-16,14,4,b);break;
    case 'moon':
      o(-3,0,42,a);o(12,-15,36,ink);s(20,-11,21,4,b);s(38,13,8,4,b);break;
    case 'gem':
      p([[-46,-13],[-22,-36],[22,-36],[46,-13],[0,41]],a);
      p([[-43,-11],[43,-11]],ink,5);p([[0,37],[-17,-10],[0,-35],[17,-10],[0,37]],ink,5);break;
    case 'flame':
      p([[-2,-49],[19,-25],[17,-4],[35,-19],[42,11],[30,35],[0,46],[-29,36],[-41,8],[-24,-23],[-20,0]],a);
      p([[-4,0],[13,16],[10,30],[-5,36],[-16,22]],ink);break;
    case 'star':s(0,0,48,5,a);s(0,0,19,5,ink);break;
    case 'leaf':
      for(const k of [-1,1])for(let i=0;i<4;i++){c.save();c.translate(k*(9+7*i),30-17*i);c.rotate(.7*k);c.fillStyle=a;c.beginPath();c.ellipse(0,0,7,16,0,0,tau);c.fill();c.restore()}
      s(0,-25,18,5,b);break;
    case 'bolt':p([[4,-45],[-36,7],[-6,7],[-14,46],[37,-11],[7,-11],[26,-45]],a);break;
    case 'flower':
      for(let j=0;j<6;j++){c.rotate(tau/6);o(0,27,17,a)}o(0,0,16,ink);o(0,0,9,b);break;
    case 'comet':
      p([[-44,15],[-13,-24],[-1,-14]],a);p([[-28,44],[8,-4],[22,10]],a);s(15,-12,36,4,b);break;
    case 'compass':o(0,0,39,a,7);p([[23,-26],[8,7],[-23,26],[-8,-7]],b);o(0,0,5,ink);break;
    case 'cup':
      for(const k of [-1,1])o(k*27,-17,15,a,8);
      p([[-29,-36],[29,-36],[21,3],[0,20],[-21,3]],a);
      p([[0,14],[0,34]],a,10);p([[-20,36],[20,36]],a,9);s(0,-13,14,5,ink);break;
  }
  c.restore();
}
export function regalia(t,pack,x,y,r,base='#0A0A4F'){
  if(!pack)return;
  const c=t.ctx,{color:a,accent:b,shape}=pack, king=shape==='crown', admin=shape==='shield';
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  const {poly:p,circle:o,star:s}=pen(c);
  o(0,0,111,base,16);o(0,0,107,a,5);
  const n=king?12:admin?6:({moon:3,wing:4,star:5,leaf:8,flower:6,gem:8,flame:7,comet:3,bolt:6,cup:10,compass:4})[shape];
  for(let j=0;j<n;j++){
    c.rotate(tau/n);
    o(0,0,116,a,king?7:5,-Math.PI/2+.08,-Math.PI/2+tau/n-.08);
    if(admin)p([[-15,-114],[0,-128],[15,-114]],b,6);
    else if(king||shape==='gem'||shape==='compass')s(0,-116,12,4,b,.54);
    else o(0,-116,5,b);
  }
  for(const k of [-1,1]){
    if(king||shape==='wing'||shape==='leaf'){
      for(let j=0;j<5;j++){
        c.save();c.rotate(k*(.26+j*.17));p([[k*122,0],[k*146,-19],[k*141,0],[k*122,14]],j%2?a:b);c.restore();
      }
    }
    if(admin||shape==='bolt')p([[k*118,-37],[k*143,-20],[k*143,18],[k*118,38],[k*131,0]],a);
  }
  o(0,-113,king?31:25,base);o(0,-113,king?31:25,a,3);
  insignia(c,pack,0,-113,king?56:42,base);
  c.restore();
}
// المؤثرات تتحرك على طرفي التصميم كي يبقى اسم العضو واضحًا.
export function motion(t,pack,p,cx,cy,dx,dy){
  const c=t.ctx,{color,accent,shape}=pack;
  c.save();c.translate(cx,cy);
  const {star,circle,poly}=pen(c);
  for(let k of [-1,1]){
    const x=k*dx;
    const burst=1-(1-p)**3;
    if(shape==='crown'){
      for(let j=0;j<2;j++){
        const sweep=p*tau+j*Math.PI;
        circle(x,0,dy*.64,accent,dy*.019,sweep,sweep+1.46);
        star(x+Math.cos(sweep+1.46)*dy*.64,Math.sin(sweep+1.46)*dy*.64,dy*.093,4,color);
      }
    }else if(shape==='shield'){
      for(let j=0;j<3;j++){
        const z=(p+j/3)%1;
        c.globalAlpha=1-z;
        circle(x,0,dy*(.42+z*.58),accent,dy*.04);
      }
      c.globalAlpha=1;
    }
    const orbit=['moon','compass','comet'].includes(shape);
    for(let i=0;i<12;i++){
      const a=i*tau/12+(orbit?p*2:p*.26), v=.64+(i%4)*.13;
      const u=orbit?burst:((p*1.02+i%3*.18)%1);
      const falling=['gem','flower','leaf','flame'].includes(shape);
      const xx=x+Math.sin(a)*dy*.8*v*(falling?1:u);
      const yy=falling?(u*2-1)*dy*(shape==='flame'?-1:1):Math.cos(a)*dy*v*u;
      const col=i%3?color:accent, size=dy*(.043+.038*Math.sin(Math.PI*u));
      if(Math.hypot(xx-x,yy)<dy*.45)continue;
      if(shape==='bolt'||shape==='wing'||shape==='shield')poly([[xx,yy],[xx-k*dy*.16,yy+dy*.12]],col,dy*.035);
      else if(shape==='flower'||shape==='leaf'||shape==='moon')circle(xx,yy,size*.64,col);
      else star(xx,yy,size,shape==='star'||shape==='cup'?5:4,col);
    }
    c.save();c.translate(x,dy*(1-burst)*.76);c.rotate(k*(1-burst)*.72);
    const scale=.8+.2*burst+.1*Math.sin(p*Math.PI);
    insignia(c,pack,0,0,dy*.79*scale);
    c.restore();
  }
  c.restore();
}
