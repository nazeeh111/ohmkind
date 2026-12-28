'use strict'
// Exercises the exact shipped script. Never evaluate user input or circuit files.
const fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8')
const body=source.split('<script>')[1].split('</script>')[0]
if(!/\nmountD\(\)\s*$/.test(body))throw Error('Rebuild the application before testing.')
const names=[
 'DockBG','createF','openBG','renderScreen','renderA11y','handle','assignField','keyMove','pointCommand','shortcutE','advanceE','fileReadE',
 'makeWorkF','presetF','presetsF','inputsF','outputsF','projectF','copyF','boardForF','practiceF','currentE','traceForF','pointNowF','starterCsvF','loadDriveF',
 'replayF','simulationF','reviewF','recordResultF','parseBench','makeProject','bindingD','diagnosisD','reviewD','provePlan','benchFactsE','validDeviceF','checkedF','stampF','packetF','proposedF','parseDriveF','tuneBG','stateBG','modelChangeF',
 'currentStressBG','testShiftBG','shiftedPlotBG','cueBG','saveDeskBG','openDeskBG','caseBG','housingSTLBG','vcdBG','copperBG','sendBG','stagePinsBG','targetBG','dossierBG','responseF','defaultLoad','widthOf','downloadF','checkCardF','Canvas','sceneF','practiceSweep','identifyD','measureD','decodeInput','acceptArtworkBG'
]
const api=new Function(body.replace(/\nmountD\(\)\s*$/,'')+'\nreturn {'+names.join(',')+'}')()
// The CLI does not need the illustrations until it renders a scene.
function loadIllustrations(){
 const payload=source.split('<script type="application/json" id="benchguide-illustrations">')[1]?.split('</script>')[0]
 if(!payload)throw Error('Rebuild the single-file app and its illustration bank.')
 api.acceptArtworkBG(payload)
}
function start(id='fern',hash=''){
 const s=api.createF(id)
 api.openBG(s,hash)
 return s
}
function action(s,id,arg){
 const result=api.handle(s,id,arg)
 if(s.alert)throw Error(id+' · '+s.alert)
 return result
}
function render(s,width=1440,height=900){
 s.screenHeight=height
 return api.renderScreen(s,width,true)
}
module.exports=Object.freeze({...api,start,action,render,loadIllustrations})
