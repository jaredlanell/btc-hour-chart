/* Planetary hours and sky events. The core maths is the same code as the Market astro clock. */
const A=window.Astronomy;
const H=36e5,D=864e5,VS='\uFE0E';
const PL=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'];
const GL={Sun:'☉',Moon:'☽',Mercury:'☿',Venus:'♀',Mars:'♂',Jupiter:'♃',Saturn:'♄',Uranus:'♅',Neptune:'♆',Pluto:'♇'};
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const ASP=[{n:'conjunct',a:0,s:'☌',k:'c'},{n:'sextile',a:60,s:'⚹',k:'s'},{n:'square',a:90,s:'□',k:'h'},{n:'trine',a:120,s:'△',k:'s'},{n:'opposite',a:180,s:'☍',k:'h'}];
const CH=['Saturn','Jupiter','Mars','Sun','Venus','Mercury','Moon'];
const DAYR=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
const ymdStr=a=>a[0]+'-'+String(a[1]).padStart(2,'0')+'-'+String(a[2]).padStart(2,'0');
const pf={};
function parts(ms,tz){const f=pf[tz]||(pf[tz]=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',weekday:'short'}));const o={};for(const p of f.formatToParts(new Date(ms)))o[p.type]=p.value;return o}
function offset(ms,tz){const o=parts(ms,tz);return Date.UTC(+o.year,o.month-1,+o.day,+o.hour%24,+o.minute,+o.second)-Math.floor(ms/1000)*1000}
function zoned(y,m,d,h,mi,tz){const gu=Date.UTC(y,m-1,d,h,mi);let t=gu-offset(gu,tz);return gu-offset(t,tz)}
function ymdOf(ms,tz){const o=parts(ms,tz);return [+o.year,+o.month,+o.day]}
function addDays([y,m,d],n){const t=new Date(Date.UTC(y,m-1,d+n));return [t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()]}
const n180=x=>((x+180)%360+360)%360-180;
const n360=x=>(x%360+360)%360;
function lon(b,t){const d=new Date(t);if(b==='Moon')return A.EclipticGeoMoon(d).lon;if(b==='Sun')return A.SunPosition(d).elon;return A.Ecliptic(A.GeoVector(b,d,true)).elon}
const speed=(b,t)=>n180(lon(b,t+6*H)-lon(b,t-6*H));
function aspects(p,q,t0,t1,step){
  const out=[],diff=t=>n360(lon(p,t)-lon(q,t));
  let tp=t0,dp=diff(t0);
  for(let t=t0+step;t<t1+step;t+=step){
    const d=diff(t);
    for(const as of ASP)for(const ang of (as.a%180?[as.a,360-as.a]:[as.a])){
      const g0=n180(dp-ang),g1=n180(d-ang);
      if(Math.abs(g0)<25&&Math.abs(g1)<25&&g0<0!==g1<0){
        let a=tp,b=t,ga=g0;
        for(let i=0;i<22;i++){const m=(a+b)/2,gm=n180(diff(m)-ang);if(gm<0===ga<0){a=m;ga=gm}else b=m}
        out.push({t:(a+b)/2,p,q,as});
      }
    }
    tp=t;dp=d;
  }
  return out.filter(e=>e.t>=t0&&e.t<t1);
}
function ingresses(t0,t1){
  const out=[],sg=t=>Math.floor(lon('Moon',t)/30)%12;
  let tp=t0,sp=sg(t0);
  for(let t=t0+2*H;t<=t1;t+=2*H){
    const s=sg(t);
    if(s!==sp){let a=tp,b=t;for(let i=0;i<20;i++){const m=(a+b)/2;if(sg(m)===sp)a=m;else b=m}out.push({t:b,sign:s})}
    tp=t;sp=s;
  }
  return out;
}
function stations(t0,t1){
  const out=[];
  for(const b of PL.slice(2)){
    let tp=t0,vp=speed(b,t0);
    for(let t=t0+12*H;t<t1+12*H;t+=12*H){
      const v=speed(b,t);
      if(vp<0!==v<0){let a=tp,c=t,va=vp;for(let i=0;i<20;i++){const m=(a+c)/2,vm=speed(b,m);if(vm<0===va<0){a=m;va=vm}else c=m}const ts=(a+c)/2;if(ts>=t0&&ts<t1)out.push({t:ts,b,rx:v<0})}
      tp=t;vp=v;
    }
  }
  return out;
}
function phases(t0,t1){const out=[];let q=A.SearchMoonQuarter(new Date(t0));while(q&&q.time.date.getTime()<t1){out.push({t:q.time.date.getTime(),q:q.quarter});q=A.NextMoonQuarter(q)}return out}
function compute(t0,t1){
  const w0=t0-3*D,w1=t1+3*D;
  const ing=ingresses(w0,w1);
  let masp=[];for(const q of PL.slice(2).concat('Sun'))masp=masp.concat(aspects('Moon',q,w0,w1,2*H));
  masp.sort((a,b)=>a.t-b.t);
  const voc=[];
  for(let i=0;i+1<ing.length;i++){const a=ing[i].t,b=ing[i+1].t,last=masp.filter(x=>x.t>a&&x.t<b).pop();voc.push({s:last?last.t:a,e:b,last,sign:ing[i].sign,to:ing[i+1].sign,a})}
  const pa=[],PP=PL.filter(p=>p!=='Moon');
  for(let i=0;i<PP.length;i++)for(let j=i+1;j<PP.length;j++)pa.push(...aspects(PP[i],PP[j],t0,t1,6*H));
  return {ing,masp,voc,pa,st:stations(t0,t1),ph:phases(t0,t1)};
}
function pHours(t0,t1,la,lo){
  const obs=new A.Observer(la,lo,0),out=[];
  const r0=A.SearchRiseSet('Sun',obs,+1,new Date(t0-1.6*D),2);
  if(!r0)return null;
  let rise=r0.date.getTime(),guard=0;
  while(rise<t1&&guard++<5){
    const st=A.SearchRiseSet('Sun',obs,-1,new Date(rise),1.5);if(!st)return null;
    const nx=A.SearchRiseSet('Sun',obs,+1,st.date,1.5);if(!nx)return null;
    const s=st.date.getTime(),n=nx.date.getTime();
    const idx=CH.indexOf(DAYR[new Date(rise+lo/15*H).getUTCDay()]);
    for(let i=0;i<24;i++){
      const a=i<12?rise+(s-rise)*i/12:s+(n-s)*(i-12)/12,b=i<12?rise+(s-rise)*(i+1)/12:s+(n-s)*(i-11)/12;
      if(b>t0&&a<t1)out.push({s:a,e:b,r:CH[(idx+i)%7],day:i<12,dr:CH[idx]});
    }
    rise=n;
  }
  return out;
}

/* ---------- added for the BTC chart ---------- */
const CT='America/Chicago',LA=41.8781,LO=-87.6298;
const OBS=new A.Observer(LA,LO,0),RAD=Math.PI/180;
/* Ascendant for Chicago, then the Lot of Fortune: Asc + Moon - Sun by day, Asc + Sun - Moon by night */
function asc(t){const r=(A.SiderealTime(new Date(t))*15+LO)*RAD,e=23.436*RAD;return n360(Math.atan2(Math.cos(r),-(Math.sin(r)*Math.cos(e)+Math.tan(LA*RAD)*Math.sin(e)))/RAD)}
const isDay=t=>n180(lon('Sun',t)-asc(t))<0;
function fortune(t){const a=asc(t),s=lon('Sun',t),m=lon('Moon',t);return n360(n180(s-a)<0?a+m-s:a+s-m)}
function fortunes(t0,t1){
  const out=[],st=6*6e4;
  for(const p of PL){
    const f=t=>n180(fortune(t)-lon(p,t));let tp=t0,vp=f(t0);
    for(let t=t0+st;t<t1+st;t+=st){const v=f(t);
      if(Math.abs(v)<30&&Math.abs(vp)<30&&vp<0!==v<0&&isDay(t)===isDay(tp)){let a=tp,b=t;for(let i=0;i<14;i++){const m=(a+b)/2;if(f(m)<0===vp<0)a=m;else b=m}if(b>=t0&&b<t1)out.push({t:b,p})}
      tp=t;vp=v}
  }
  return out;
}
function angles(t0,t1){
  const out=[],add=(p,x,n)=>{const t=x&&x.getTime();if(t>=t0&&t<t1)out.push({t,p,n})};
  for(const p of PL){
    const d=new Date(t0),r=A.SearchRiseSet(p,OBS,+1,d,1.1),s=A.SearchRiseSet(p,OBS,-1,d,1.1),c=A.SearchHourAngle(p,OBS,0,d),l=A.SearchHourAngle(p,OBS,12,d);
    add(p,r&&r.date,'rises');add(p,s&&s.date,'sets');add(p,c&&c.time.date,'at its highest');add(p,l&&l.time.date,'at its lowest');
  }
  return out;
}

/* Scheduled US data and Fed dates, copied from the Market briefing (New York time) */
const ECON=[['CPI inflation report',8,30,'2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10'],
['Jobs report',8,30,'2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03'],
['PCE inflation and GDP',8,30,'2026-12-23 2027-01-28 2027-02-25 2027-03-31 2027-04-29 2027-05-27 2027-06-25 2027-07-29 2027-08-25 2027-09-30 2027-10-28 2027-11-24 2027-12-22'],
['Producer prices (PPI)',8,30,'2027-01-14 2027-02-12 2027-03-12 2027-04-14 2027-05-13 2027-06-11 2027-07-15 2027-08-10 2027-09-10 2027-10-15 2027-11-12 2027-12-15'],
['Retail sales',8,30,'2027-01-15 2027-02-17 2027-03-16 2027-04-16 2027-05-14 2027-06-16 2027-07-16 2027-08-16 2027-09-16 2027-10-15 2027-11-16 2027-12-15'],
['Fed rate decision',14,0,'2027-01-27 2027-03-17 2027-04-28 2027-06-09 2027-07-28 2027-09-15 2027-11-17 2028-01-26'],
['FOMC minutes',14,0,'2026-12-30']];
const NYT='America/New_York';
const ECE=ECON.flatMap(([n,h,m,d])=>d.split(' ').map(x=>({n,t:zoned(...x.split('-').map(Number),h,m,NYT)})));
const SHUT=new Set('2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24'.split(' '));
const EARLY=new Set('2026-12-24 2027-11-26'.split(' '));

/* One Chicago calendar day: the planetary hours that start in it, each with its events, best first.
   Rank: US data and Fed 100, stock open and close 90, sky events 50 to 80, Fortune 40, other market clocks 34 to 37, rise/high/set 20, lowest 14.
   An event involving the planet that rules the hour gets a small lift. */
const dayCache={};
function skyDay(ymd){
  const key=ymdStr(ymd);if(dayCache[key])return dayCache[key];
  const n=addDays(ymd,1),t0=zoned(...ymd,0,0,CT),t1=zoned(...n,0,0,CT),e1=t1+1.6*H;
  const hrs=pHours(t0,t1,LA,LO).filter(h=>h.s>=t0&&h.s<t1),R=compute(t0,e1),ev=[],put=(t,n,w,b=[])=>ev.push({t,n,w,b});
  for(const x of ECE)put(x.t,x.n,100);
  for(const d of [ymd,n]){const k=ymdStr(d),wd=new Date(Date.UTC(d[0],d[1]-1,d[2])).getUTCDay();if(wd%6===0||SHUT.has(k))continue;
    put(zoned(...d,9,30,NYT),'US stocks open',90);put(zoned(...d,EARLY.has(k)?13:16,0,NYT),'US stocks close',90)}
  for(const d of [ymd,n]){
    put(zoned(...d,9,0,'Asia/Tokyo'),'Tokyo stocks open',34);put(zoned(...d,8,0,'Europe/London'),'London open',35);put(zoned(...d,16,30,'Europe/London'),'London close',35);
    put(Date.UTC(d[0],d[1]-1,d[2]),'New Bitcoin day opens (UTC)',36);put(zoned(...d,9,0,CT),'30-minute opening range ends',37);
  }
  for(const x of R.pa)put(x.t,x.p+' '+x.as.n+' '+x.q,80,[x.p,x.q]);
  for(const x of R.st)put(x.t,x.b+' turns '+(x.rx?'retrograde':'direct'),78,[x.b]);
  for(const x of R.ph)put(x.t,['New Moon','First quarter Moon','Full Moon','Last quarter Moon'][x.q],76,['Moon']);
  for(const x of R.ing)put(x.t,'Moon enters '+SIGNS[x.sign],65,['Moon']);
  for(const v of R.voc)if(v.last)put(v.s,'Moon goes void of course',60,['Moon']);
  for(const x of R.masp)put(x.t,'Moon '+x.as.n+' '+x.q,x.q==='Neptune'?56:62,['Moon',x.q]);
  for(const x of fortunes(t0,e1))put(x.t,x.p+' exact with Fortuna',40,[x.p]);
  for(const x of angles(t0,e1))put(x.t,x.p+' '+x.n,x.n==='at its lowest'?14:20,[x.p]);
  for(const h of hrs)h.ev=ev.filter(e=>e.t>=h.s&&e.t<h.e).map(e=>({...e,w:e.w+(e.b.includes(h.r)?5:0)})).sort((a,b)=>b.w-a.w||a.t-b.t);
  /* Quiet window: a Saturn hour with no exact aspect, sign change, station, Moon phase, US data or stock bell in it,
     and no US data or stock bell in the hour before. Strongest when the Moon is void of course all the way through. */
  for(const h of hrs){h.quiet=h.r==='Saturn'&&!h.ev.some(e=>e.w>=50)&&!ev.some(e=>e.w>=90&&e.t>=h.s-H&&e.t<h.s);h.voidMoon=R.voc.some(v=>v.s<=h.s&&v.e>=h.e)}
  return dayCache[key]=hrs;
}

/* Sunrise and sunset for one Chicago day, each with a start and an end. Civil twilight: the Sun 6 degrees below the horizon. */
const sunCache={};
function sunDay(ymd){
  const k=ymdStr(ymd);if(sunCache[k])return sunCache[k];
  const d=new Date(zoned(...ymd,0,0,CT)),ms=x=>x.date.getTime();
  return sunCache[k]=[{k:'rise',a:'First light',b:'Sunrise',s:ms(A.SearchAltitude('Sun',OBS,+1,d,1,-6)),e:ms(A.SearchRiseSet('Sun',OBS,+1,d,1))},
    {k:'set',a:'Sunset',b:'Last light',s:ms(A.SearchRiseSet('Sun',OBS,-1,d,1)),e:ms(A.SearchAltitude('Sun',OBS,-1,d,1,-6))}];
}
