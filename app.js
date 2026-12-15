const $=id=>document.getElementById(id),put=(id,v)=>$(id).textContent=v
let incoming=true
const names={PUS:'김해',CXR:'깜란'}
const codes='ICN CJU GMP PUS CJJ TAE USN RSU KWJ MWX HIN KUV WJU YNY KPO'.split(' ')
const vietnam='HAN SGN PQC DAD HPH DLI HUI VCA VDO VII VDH VCL BMV UIH THD TBB VCS PXU DIN CAH VKG CXR'.split(' ')
const meta={},carriers={}
for(const v of airportRef)for(let [,f,c,city,name] of v.rows){
 meta[c]=city;carriers[f.replace(/^TWB/,'TW').replace(/^VJC/,'VJ').replace(/^TVJ/,'VZ').replace(/^TTW/,'IT').slice(0,2)]=name
}
Object.assign(meta,{ICN:'인천',PUS:'부산',CXR:'깜란',GMP:'김포',CJU:'제주',HAN:'하노이',SGN:'호찌민',DAD:'다낭'})
Object.assign(meta,{HPH:'하이퐁',RMQ:'타이중',KIX:'오사카',KUL:'쿠알라룸푸르',TPE:'타이베이',SIN:'싱가포르'});Object.assign(carriers,{RF:'Aero K',VU:'Vietravel Airlines',JX:'STARLUX',MH:'Malaysia Airlines',TR:'Scoot',VJ:'VietJet Air',TW:'T’way Air'})
let a='CXR',memory={}
let autoState=window.airsideCache||{entries:{}}
const localServer=location.hostname==='127.0.0.1'&&location.port==='47862'
const hiddenCache=new Set()
function applyCache(state){
 let changed=false
 for(const [k,item] of Object.entries(state.entries)){
  if(hiddenCache.has(k)||!item.rows.length||autoState.entries[k]?.at===item.at&&memory[k])continue
  memory[k]=item.rows.map(([t,f,c,city,name])=>({t,f,c,city,name,arrival:k.includes('도착')}))
  changed=true
 }
 autoState=state
 return changed
}
async function poll(){
 try{
  const response=await fetch('/auto',{cache:'no-store'})
  if(!response.ok)throw Error()
  const state=await response.json()
  if(applyCache(state)){compute();draw()}
 }catch(error){console.warn('운항표 갱신 실패',error)}
 setTimeout(poll,autoState.running?15000:60000)
}
const itinerary=window.myTrips||{}
function myFlight(n){
 const id=itinerary[iso(n)]
 return id&&month[n-1].find(r=>r.f===id||r.f===id.replace('VJ','VJC'))
}
const datedSchedules=[...routeMay,...may,...schedules.map(row=>[...row.slice(0,6),row[6]||'1234567','2027-05-01','2027-05-31']),...extraMay]
function planned(date){

 const output=[]
 for(const [f,from,to,start,end,offset,days='1234567',first='2026-01-01',last='2027-12-31',url] of datedSchedules){
   if(a!==from&&a!==to)continue
   const arrival=a===to,dep=new Date(Date.parse(date)-(arrival?offset:0)*86400000),iso=dep.toISOString().slice(0,10)
   if(iso<first||iso>last||!days.includes(dep.getUTCDay()||7))continue
   const c=arrival?from:to
   const canonical=id=>id.slice(0,2)+Number(id.slice(2))
   if(output.some(x=>canonical(x.f)===canonical(f)&&x.arrival===arrival&&x.c===c))continue
   output.push({arrival,url,t:arrival?end:start,c,f,city:meta[c]||'',name:carriers[f.slice(0,2)]||''})
 }
 return output
}

const pad=n=>String(n).padStart(2,'0'),iso=n=>period+'-'+pad(n)
const weekday=n=>'일월화수목금토'[new Date(iso(n)).getUTCDay()]
const direction=()=>incoming===null?'출도착':incoming?'도착':'출발'
const domestic=r=>(a==='CXR'?vietnam:codes).includes(r.c)
const labels=['미확인','적음','보통','많음','완전 혼잡']
const hourlyLevel=n=>!n?0:n<=3?1:n<=6?2:n<=10?3:4
let period='2027-05',monthLabel='5월',days=[]
const availableMonths=Array.from({length:13},(_,i)=>i?'2027-'+pad(i):'2026-12')
let periods=[],today='',rollover
function localDate(){
 const offset=a==='PUS'?9:7
 return new Date(Date.now()+offset*3600000).toISOString().slice(0,10)
}
function syncCalendar(){
 today=localDate()
 periods=availableMonths.filter(id=>id>=today.slice(0,7))
 $('period').replaceChildren(...periods.map(id=>new Option(id.slice(0,4)+'년 '+Number(id.slice(5))+'월',id)))
 $('period').disabled=!periods.length
 if(!periods.length)$('period').add(new Option('예정된 일정 없음',''))
 syncTimer()
}
function refreshDate(){
 if(localDate()!==today)changeMonth(period)
 else syncTimer()
}
function syncTimer(){
 clearTimeout(rollover)
 const localMs=Date.now()+(a==='PUS'?9:7)*3600000
 rollover=setTimeout(refreshDate,86400000-localMs%86400000+100)
}
window.addEventListener('focus',refreshDate)
window.addEventListener('pageshow',refreshDate)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate()})
function changeMonth(id){
 syncCalendar()
 if(!periods.length){
  period=availableMonths.at(-1);monthLabel='';days=[];day=0
  $('earlier').disabled=$('later').disabled=true
  select();return
 }
 if(!periods.includes(id))id=periods[0]
 period=id
 $('period').value=id
 monthLabel=Number(id.slice(5))+'월'
 const [year,num]=id.split('-').map(Number)
 days=Array.from({length:new Date(Date.UTC(year,num,0)).getUTCDate()},(_,i)=>i+1)
 $('earlier').disabled=id===periods[0]
 $('later').disabled=id===periods.at(-1)
 day=day?Math.max(firstDay(),Math.min(day,days.length)):0;position=0
 select()
}
$('period').onchange=()=>changeMonth($('period').value)
$('earlier').onclick=()=>changeMonth(periods[periods.indexOf(period)-1])
$('later').onclick=()=>changeMonth(periods[periods.indexOf(period)+1])
let day=0,month=[],avg=0,only=false,position=0
const key=(n,arr=incoming)=>a+(arr?'도착':'출발')+iso(n)
const directions=()=>incoming===null?[false,true]:[incoming]
const hasLive=n=>directions().some(arr=>memory[key(n,arr)])
let peaks=[],peakAvg=0
const minute=r=>parseInt(r.t)*60+Number(r.t.slice(3))
const clock=m=>pad(Math.floor(m/60))+':'+pad(m%60)
function busiest(rows){
 const times=rows.map(minute)
 let start=0,count=0,left=0
 for(let i=0;i<times.length;i++){
  while(times[i]-times[left]>=60)left++
  if(i-left+1>count){count=i-left+1;start=Math.min(times[left],1380)}
 }
 return {start,count,label:clock(start)+'–'+clock(start+59)}
}
function firstDay(){return period===today.slice(0,7)?Number(today.slice(-2)):1}
function compute(){
 month=days.map(n=>{
 if(iso(n)<today)return []
 const base=planned(iso(n))
 return directions().flatMap(arr=>memory[key(n,arr)]||base.filter(r=>r.arrival===arr)).sort((x,y)=>x.t.localeCompare(y.t))
 })
 peaks=month.map(busiest)
 peakAvg=peaks.reduce((sum,p)=>sum+p.count,0)/(peaks.filter(p=>p.count).length||1)
 const total=month.reduce((v,list)=>v+list.length,0)
 avg=total/(month.filter(list=>list.length).length||1)
}
// 2025 NABO airport statistics: PUS arrivals 51908, departures 51922.
// CXR: Tuoi Tre 2026-10-15 daily movements; directional split estimated.
function baseline(){
 if(a==='CXR')return incoming===null?168:84
 return (incoming===null?103830:incoming?51908:51922)/365
}
const countLevel=n=>!n?0:n<=40?1:n<90?2:n<=150?3:4
const dailyLevel=index=>countLevel(month[index].length)
let selectedHour=null
function numbers(values){
 $('numbers').replaceChildren(...values.map(([label,v])=>{const box=document.createElement('div'),small=document.createElement('small'),b=document.createElement('b');small.textContent=label;b.textContent=v;box.append(small,b);return box}))
}
function draw(){
 $('monthly').hidden=!!day;$('daily').hidden=!day;$('back').hidden=!day
 if(!days.length){
  put('title','예정된 운항표가 없습니다');put('source','');$('range').hidden=true;put('days','');put('numbers','');$('split').hidden=true;$('monthly').hidden=true;return
 }
 put('title',names[a]+'공항 '+direction()+' · '+monthLabel+(day?' '+day+'일':''))
 put('back','← '+monthLabel+' 목록')
 document.title='AIRSIDE · '+period+' '+names[a]+' '+direction()
 const liveDates=(day?[day]:days).filter(n=>n>=firstDay()&&hasLive(n))
 put('source',day&&liveDates.length?(directions().every(arr=>memory[key(day,arr)])?'날짜별 조회편 기준':'예정표 + 조회편'):liveDates.length?'자동 조회 '+liveDates.length+'일 · 나머지 예정표':'일부 예정편 기준')
 $('split').hidden=!day||incoming!==null
 const norm=baseline()
 $('range').hidden=false
 if(day){detail();return}
 const totals=month.map(x=>x.length),max=Math.max(...totals)
 numbers([['평소 하루',norm.toFixed(1)+'편'],[monthLabel+' 확인 평균',avg.toFixed(1)+'편'],['최다 확인',max+'편']])

 $('days').innerHTML='<div class="day label"><span>날짜</span><span>편수</span><span>혼잡도</span><span>평균 대비</span><span></span></div>'
 days.filter(n=>n>=firstDay()).forEach(n=>{
 const count=totals[n-1],delta=Math.round(count-avg),l=dailyLevel(n-1),b=document.createElement('button'),trip=myFlight(n)
 b.className='day k'+l+(trip?' trip':'')
 const value=count?(delta>0?'+':'')+delta+'편':'—'
 const width=l*25
 b.title=monthLabel+' 혼잡도 · '+labels[l]
 b.innerHTML='<b>'+Number(period.slice(5))+'/'+pad(n)+' '+weekday(n)+(trip?'<span class="tag">'+itinerary[iso(n)]+'</span>':'')+'</b><span>'+(count?count+'편':'—')+'</span><span class="peakCell"><small>'+labels[l]+'</small><span class="rail"><i style="width:'+width+'%"></i></span></span><span class="badge">'+value+'</span><span class="more">상세보기 ›</span>'
 b.onclick=()=>openDay(n);$('days').append(b)
 })
}
function openDay(n){
 if(localDate()!==today)refreshDate()
 if(n<firstDay()||n>days.length)return
 if(!day)position=scrollY
 day=n;only=false;put('status','')
 selectedHour=null
 draw();window.scrollTo(0,0)
}
function detail(){
 const flights=month[day-1],h=selectedHour,trip=myFlight(day)
 $('myFlight').hidden=!trip
 if(trip){
  put('myFlight','✈ 내 항공편　'+itinerary[iso(day)]+'　'+names[a]+' '+(trip.arrival?'도착':'출발')+' '+trip.t+'　›')
  $('myFlight').onclick=()=>{selectedHour=parseInt(trip.t);only=true;detail();document.querySelector('tr.hit')?.scrollIntoView({block:'center'})}
 }
 const bins=Array.from({length:24},(_,i)=>flights.filter(r=>parseInt(r.t)===i))
 const total=flights.length,l=dailyLevel(day-1)
 const arrivals=flights.filter(r=>r.arrival).length
 put('split','출발 '+(total-arrivals)+'편　·　도착 '+arrivals+'편')
 numbers([['하루 '+direction(),(total||'—')+'편'],[monthLabel+' 확인 평균',avg.toFixed(1)+'편'],['혼잡도',labels[l]]])
 $('numbers').lastElementChild.querySelector('b').style.color=['#ccd6dd','#74e8b4','#ffda68','#ffb065','#ff7979'][l]
 const peak=peaks[day-1]
 put('peak','최다 60분　'+peak.label+' · '+peak.count+'편')
 $('peak').hidden=!total
 $('peak').classList.toggle('on',h===-1)
 put('peakAvg',peakAvg?monthLabel+' 평균 '+peakAvg.toFixed(1)+'편':'확인된 운항편 없음')
 put('date',monthLabel+' '+day+'일 ('+weekday(day)+')')
 $('prev').disabled=day===firstDay();$('next').disabled=day===days.length
 $('hours').replaceChildren(...bins.map((bin,i)=>{
 const b=document.createElement('button'),k=hourlyLevel(bin.length)
 b.className='k'+k+(i===h?' picked':'')
 b.innerHTML=pad(i)+'시<i></i><b>'+(bin.length?bin.length+'편':'—')+'</b>'+labels[k]
 if(trip&&bin.includes(trip))b.classList.add('myHour')
 b.onclick=()=>{only=!(only&&h===i);selectedHour=only?i:null;detail()};return b
 }))
 const list=h===-1?flights.filter(r=>minute(r)>=peak.start&&minute(r)<peak.start+60):only?bins[h]:flights
 put('list',(h===-1?'최다 60분 ':only?pad(h)+'시 ':'하루 ')+direction()+' '+(list.length||'—')+'편')
 $('toggle').disabled=!only;put('toggle','하루 전체')
 put('endpoint',incoming===null?'출발지 / 목적지':incoming?'출발지':'목적지')
 $('rows').replaceChildren(...list.map(r=>{
 const tr=document.createElement('tr')
 if(r===trip)tr.className='hit'
 for(const value of [r.t,r.f,r.c+' '+r.city,domestic(r)?'국내':'국제',r.name])tr.insertCell().textContent=value
 if(incoming===null){
 const tag=document.createElement('span');tag.className='moving '+(r.arrival?'':'depart');tag.textContent=r.arrival?'도착':'출발';tr.cells[0].prepend(tag)
 }
 const link=document.createElement('a');link.href=r.url||'https://www.flight.info/'+encodeURIComponent(r.f);link.target='_blank';link.textContent=r.f;tr.cells[1].replaceChildren(link)
 return tr
 }))
 $('actions').hidden=!localServer
 $('refresh').hidden=!localServer
 $('restore').hidden=!hasLive(day)
}
function select(){
 for(const b of document.querySelectorAll('nav button')){
 const active=b.dataset.airport?b.dataset.airport===a:b.dataset.in===String(incoming)
 b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
 }
 only=false;selectedHour=null;put('status','');compute();draw()
}
for(const b of document.querySelectorAll('[data-airport]'))b.onclick=()=>{a=b.dataset.airport;changeMonth(period)}
for(const b of document.querySelectorAll('[data-in]'))b.onclick=()=>{incoming=JSON.parse(b.dataset.in);select()}
$('home').onclick=()=>{
 a='CXR';incoming=true;day=0
 changeMonth('2027-05')
 window.scrollTo(0,0)
}
$('back').onclick=()=>{day=0;draw();window.scrollTo(0,position)}


$('prev').onclick=()=>openDay(day-1)
$('next').onclick=()=>openDay(day+1)


$('peak').onclick=()=>{only=selectedHour!==-1;selectedHour=only?-1:null;detail()}
$('toggle').onclick=()=>{only=false;selectedHour=null;detail()}
$('restore').onclick=()=>{for(const arr of directions()){hiddenCache.add(key(day,arr));delete memory[key(day,arr)]};compute();draw();put('status','')}
$('refresh').onclick=async()=>{
 if(location.protocol==='file:')return put('status','START.cmd에서 조회 가능')
 const airport=a,n=day,requestedDate=iso(day),dir=incoming,jobs=directions().map(arr=>[arr,key(day,arr)]),results={}
 const current=()=>iso(day)===requestedDate&&a===airport&&incoming===dir
 $('refresh').disabled=true;put('status','하루 전 노선 조회 중…')
 try{
 for(const [arr,k] of jobs){
 const res=await fetch('/fetch/'+airport+'/'+(arr?'arrivals':'departures')+'/'+requestedDate,{headers:{'x-trip':'1'}})
 const v=await res.json()
 if(!v.rows.length||v.missing.length)throw Error()
 results[k]=v.rows.map(([t,f,c,city,name])=>({t,f,c,city,name,arrival:arr}))
 }
 for(const k of Object.keys(results))hiddenCache.delete(k)
 Object.assign(memory,results);compute();draw();if(current())put('status','조회 완료')
 }catch{if(current())put('status','전체 시간대 미확인 · 기존 자료 유지')}
 finally{$('refresh').disabled=false}
}
applyCache(autoState)
changeMonth(period)
if(localServer)poll()
