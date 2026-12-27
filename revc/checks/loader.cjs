const fs=require('node:fs')
module.exports=function init(libs,expose,banner=''){
 const files=['revb/web/asc.js',...libs.split(' ').map(x=>'revc/app/'+x+'.js')]
 return new Function(banner+'\n'+files.map(f=>fs.readFileSync(f,'utf8')).join('\n')+'\nreturn {'+expose+'}')()
}
