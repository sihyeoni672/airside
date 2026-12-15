const fs=require('fs')
const file='auto-data.js',prefix='window.airsideCache='
const hour=3600000
function createCollector(get){
 let cache={entries:{},attempts:{}},running=false,queue=Promise.resolve()
 try{cache=JSON.parse(fs.readFileSync(file,'utf8').slice(prefix.length))}catch{}
 function save(){
  fs.writeFileSync(file+'.tmp',prefix+JSON.stringify(cache))
  fs.renameSync(file+'.tmp',file)
 }
 function fetchDay(a,d,date){
  const job=queue.then(async()=>{
   const v=await get(a,d,date)
   const k=a+(d==='arrivals'?'도착':'출발')+date
   const old=cache.entries[k]
   cache.attempts[k]=Date.now()
   if(v.date===date&&v.rows.length&&!v.missing.length){
    cache.entries[k]={at:Date.now(),rows:v.rows}
   }
   save()
   return v
  })
  queue=job.catch(()=>{})
  return job
 }
 async function update(){
  if(running)return
  running=true
  try{
   const keys=new Set()
   const jobs=[]
   for(let offset=0;offset<3;offset++)for(const a of ['CXR','PUS']){
    const date=new Date(Date.now()+hour*((a==='PUS'?9:7)+24*offset)).toISOString().slice(0,10)
    for(const d of ['arrivals','departures']){
     const k=a+(d==='arrivals'?'도착':'출발')+date
     keys.add(k)
     if(Date.now()-(cache.attempts[k]||0)>=6*hour)jobs.push([a,d,date])
    }
   }
   for(const k of Object.keys(cache.attempts))if(!keys.has(k)&&Date.now()-cache.attempts[k]>3*24*hour){delete cache.entries[k];delete cache.attempts[k]}
   for(const job of jobs){
    const v=await fetchDay(...job)
    console.log(...job,v.rows.length,'flights, missing:',v.missing.join(',')||'none')
   }
  }finally{running=false}
 }
 return {fetchDay,update,state:()=>({entries:cache.entries,attempts:cache.attempts,running})}
}
module.exports=createCollector
