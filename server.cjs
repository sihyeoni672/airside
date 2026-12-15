const fs=require('fs'), http=require('http'), run=require('util').promisify(require('child_process').execFile)
function parse(s,a,d,date,h){
 const state=JSON.parse(s.split('__NEXT_DATA__ = ')[1].split(';__NEXT')[0]).props.initialState
 const r=state.flightTracker.route,k=d==='arrivals'?'arrival':'departure'
 if(!r.header[k+'Airport']||r.header[k+'Airport'].fs!==a||r.header.date!==date.slice(8)+'-'+new Date(date).toLocaleString('en-US',{month:'short',timeZone:'UTC'})+'-'+date.slice(0,4)||state.error.LOAD_FLIGHT_TRACKER_ROUTE)throw Error('date')
 const rows=[]
 for(const f of r.flights){
 if(f.isCodeshare)continue
 const time=f[k+'Time'].time24
 if(+time.slice(0,2)<h||+time.slice(0,2)>=h+6)continue
 rows.push([time,f.carrier.fs.replace('*','')+f.carrier.flightNumber,f.airport.fs,f.airport.city,f.carrier.name])
 }
 return rows
}
async function get(a,d,date){
 const [y,m,n]=date.split('-'),rows=[],missing=[]
 for(let h=0;h<24;h+=6){
 try{
 const s=(await run(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--max-time','15','https://www.flightstats.com/v2/flight-tracker/'+d+'/'+a+'?year='+y+'&month='+Number(m)+'&date='+Number(n)+'&hour='+h])).stdout
 rows.push(...parse(s,a,d,date,h))
 }catch{missing.push(h)}
 }
 return {date,rows,missing}
}
{
if(!fs.existsSync('auto-data.js'))fs.copyFileSync('initial-data.js','auto-data.js')
if(!fs.existsSync('personal.js'))fs.writeFileSync('personal.js','window.myTrips={}')
const collector=require('./collector.cjs')(get)
if(process.argv.includes('--once')){
 collector.update().catch(e=>{console.error(e);process.exitCode=1})
}else{
let busy=false
http.createServer(async(req,res)=>{
if(req.headers.host!=='127.0.0.1:47862')return res.writeHead(403).end()
if(req.url==='/auto'){
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 return res.end(JSON.stringify(collector.state()))
}
if(['/', '/personal.js', '/mobile.css', '/auto-data.js', '/airport-ref.js','/summer.js','/app.js','/may.js','/extra-may.js'].includes(req.url)){
res.setHeader('Content-Type',req.url==='/'?'text/html;charset=utf-8':req.url==='/mobile.css'?'text/css;charset=utf-8':'text/javascript;charset=utf-8')
return res.end(fs.readFileSync(req.url==='/'?'index.html':req.url.slice(1)))}
const match=req.url.match(/^\/fetch\/(CXR|PUS)\/(arrivals|departures)\/(20\d\d-\d\d-\d\d)$/)
if(!match||req.headers['x-trip']!=='1'||busy)return res.writeHead(400).end()
busy=true
try{res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(await collector.fetchDay(...match.slice(1))))}finally{busy=false}
}).listen(47862,'127.0.0.1',()=>{
 if(!process.argv.includes('--test')){
  const tick=()=>collector.update().catch(console.error)
  tick();setInterval(tick,5*60000)
 }
 console.log('http://127.0.0.1:47862');if(!process.argv.includes('--test'))require('child_process').execFile('explorer.exe',['http://127.0.0.1:47862'])})
}







}
