import { C,tools,face } from './art.js';

const fmt=n=>typeof n==='number'?n.toLocaleString('en-US'):n??'—';
const date=d=>d.slice(5).replace('-','/');
const pct=n=>n==null?'—':n+'%';

export function dashboard(d,{name,leader,avatar,period}) {
  const t=tools(1120,1500), {ctx,box,write,card}=t;
  const rt=(s,x,y,z=35,color=C.ink,max=900)=>write(s,x,y,z,color,'right',800,max);
  const lt=(s,x,y,z=35,color=C.ink,max=900)=>write(s,x,y,z,color,'left',800,max,'ltr');
  const circle=(x,y,r,color)=>box(x-r,y-r,r*2,r*2,color,r);
  const personal=!!d.member;
  const hasDetail=d.detailSince && d.detailSince<=d.to;
  rt(name,1076,65,54,C.paper,755);
  lt(C.brand,48,62,48,C.gold,230);
  rt(period,1073,128,31,C.silver,500);
  lt(d.from===d.to?d.to:d.from+'   –   '+d.to,46,126,30,C.silver,493);
  const tiles=personal?
    [['جولات جماعية',d.mine.played],['إجمالي الفوز',d.mine.fast+d.mine.wins],['نسبة الفوز',pct(d.winRate)],['أيام النشاط',d.activeDays]]:
    [['الجولات',d.count],['لاعبون نشطون',d.active],['أنواع الألعاب',d.gameCount],['قنوات نشطة',hasDetail?d.channelCount:'—']];
  tiles.forEach(([label,num],j)=>{
    const x=832-j*266;
    card(x,180,250,159);
    write(fmt(num),x+125,238,55,C.blue,'center',800,200,'ltr');
    write(label,x+125,296,31,C.ink,'center',800,208);
  });
  box(39,362,1043,194,C.ink+'EC',30);
  const title=personal?'ترتيب الفوز خلال الفترة':'متصدر النقاط العام';
  if(personal||d.champion)face(t,avatar,leader||'؟',987,458,54,C.gold);
  rt(title,900,407,29,C.gold,397);
  rt(leader||'لا توجد نقاط',900,463,43,C.paper,383);
  rt(personal?(d.rank?'المركز '+d.rank:'لا يوجد فوز'):(d.champion?fmt(d.champion[1])+' نقطة':''),900,515,29,C.silver,375);
  box(513,393,2,132,'#FFFFFF30',1);
  rt(personal?'الفوز حسب النوع':'تفاعل اللاعبين',475,410,31,C.paper,380);
  if(personal){
    rt('جماعية  '+fmt(d.mine.wins),475,465,38,C.gold,360);
    rt('مفتوحة  '+fmt(d.mine.fast),475,514,30,C.silver,380);
  } else {
    lt(pct(d.share),78,412,37,C.gold,137);
    box(80,459,394,15,'#FFFFFF36',8);
    const fill=394*(d.share??0)/100;
    if(fill>0)box(474-fill,459,fill,15,C.gold,Math.min(8,fill/2));
    rt(d.members?fmt(d.active)+' نشط من '+fmt(d.members)+' عضو':'العدد الإجمالي غير متاح',475,512,29,C.silver,402);
  }
  card(38,580,1044,427);
  const title2=personal?'نشاط اللاعب':'نشاط الألعاب';
  rt(title2,1026,641,42,C.ink);
  const delta=d.delta===null?'':(d.delta>0?'+':'')+d.delta+'%';
  if(delta) {
    lt(delta,90,637,34,d.delta<0?C.red:C.green,149);
    rt('مقابل الفترة السابقة',536,637,29,C.ink,292);
  }else if(!d.days)rt('آخر '+d.points.length+' يوم من السجل',450,641,28,C.blue,385);
  else if(d.partial)rt('السجل غير مكتمل',407,641,29,C.blue,316);
  const list=d.points, x=k=>list.length===1?566:151+842*k/(list.length-1);
  const peak=Math.max(1,...list.map(v=>v.value??0));
  const step=Math.ceil(peak/4),y=v=>905-203*v/(step*4);
  for(let j=0;j<=4;j++){
    const yy=y(step*j);
    ctx.strokeStyle='#1A276329';ctx.lineWidth=2;ctx.setLineDash([6,8]);
    ctx.beginPath();ctx.moveTo(148,yy);ctx.lineTo(1003,yy);ctx.stroke();
    rt(fmt(step*j),132,yy,24,C.ink,78);
  }
  ctx.setLineDash([]);
  const dots=list.flatMap((v,j)=>v.value===null?[]:[[x(j),y(v.value)]]);
  if(dots.length){
    const area=ctx.createLinearGradient(0,690,0,908);
    area.addColorStop(0,C.blue+'52');area.addColorStop(1,C.blue+'04');
    ctx.beginPath();ctx.moveTo(dots[0][0],905);
    for(const pt of dots)ctx.lineTo(...pt);
    ctx.lineTo(dots.at(-1)[0],905);ctx.closePath();ctx.fillStyle=area;ctx.fill();
    ctx.strokeStyle=C.blue;ctx.lineWidth=list.length>90?3:6;ctx.lineJoin='round';
    ctx.beginPath();dots.forEach(([xx,yy],k)=>k?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.stroke();
    dots.forEach(([xx,yy],j)=>{
      if(list.length>15 && j!==dots.length-1)return;
      circle(xx,yy,10,C.blue);circle(xx,yy,5,C.paper);
    });
  }
  const labels=Math.min(list.length,7);
  for(let j=0;j<labels;j++){
    const n=Math.round((list.length-1)*j/Math.max(1,labels-1));
    write(list[n].label,x(n),953,26,C.ink,'center',800,118,'ltr');
  }
  card(38,1029,1044,389);
  rt(personal?'توزيع نشاطك':'الألعاب الأكثر لعبًا',1026,1090,41);
  const colors=[C.blue,C.gold,'#7950C5','#148377','#DD5275','#8991B6'];
  const arc=(a,b,color)=>{ctx.strokeStyle=color;ctx.lineWidth=48;ctx.beginPath();ctx.arc(240,1228,109,a,b);ctx.stroke()};
  let angle=-Math.PI/2;
  arc(0,Math.PI*2,C.silver);
  d.slices.forEach(({name,n},i)=>{
    const size=Math.PI*2*n/d.count;
    arc(angle,angle+size,colors[i]);angle+=size;
    const y=1150+43*i;
    circle(1008,y,11,colors[i]);
    rt(name,976,y,29,C.ink,293);
    rt(fmt(n),654,y,29,C.ink,131);
    lt(pct(Math.round(1000*n/d.count)/10),420,y,28,C.blue,106);
  });
  if(!d.slices.length) rt('ما فيه نشاط مسجّل لهذه الفترة',1000,1235,35,C.ink,561);
  write(fmt(d.count),240,1216,43,C.ink,'center',800,152,'ltr');
  write(personal?'مرة':'جولة',240,1260,26,C.ink);
  const footer=d.high?'أعلى نشاط  '+date(d.high.date)+'   •   '+fmt(d.high.value):'لا يوجد يوم نشط في الرسم';
  rt(footer,1065,1457,31,C.paper,610);
  lt(personal?'M92':d.peak?'UTC   '+d.peak[0].padStart(2,'0')+':00':'UTC',52,1457,30,C.gold,265);
  if(d.peak&&!personal)rt('ساعة الذروة',426,1457,29,C.silver,182);
  return t.png();
}
