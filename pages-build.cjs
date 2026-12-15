const fs=require('fs')
fs.mkdirSync('_site',{recursive:true})
for(const file of ['index.html','mobile.css','airport-ref.js','summer.js','may.js','extra-may.js','auto-data.js']){
 fs.copyFileSync(file,'_site/'+file)
}
fs.writeFileSync('_site/personal.js','window.myTrips={}')
fs.copyFileSync('app.js','_site/app.js')
