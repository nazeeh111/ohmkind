'use strict'
// Evaluate only the trusted, locally built application. User files and scenarios are data.
const fs=require('node:fs'),path=require('node:path')
const html=fs.readFileSync(path.join(__dirname,'../BenchGuide-E.html'),'utf8')
const source=html.split('<script>')[1]?.split('</script>')[0]
if(!source||!/\nmountD\(\)\s*$/.test(source))throw Error('Build the offline HTML with python3 -B reve/build.py first.')
const api=[
 'createE stationState stationStep feasibleTimesE issuesE settingsE labE currentE sampleE componentE guidedE actionE setE runE scanE compareE valueE settingE statsE focusEventsE reasonsE storiesE tasksForE assessTaskE tasksE momentE titleE snapshotE',
 'renderScreen renderA11y assignField handle panelSummary keyMove pointCommand roveE shortcutE advanceE pauseE liveE',
 'computeE variantE pulseRunE validLabCircuitE packLabE exportE restoreE downloadE paperE benchPaperE selectLabE',
 'equivalentShuntE proposeE trySparesE applySpareE evaluateSpec partValue specValue',
 'contactMapE benchE benchFactsE benchTraceE addSurveyE inspectIntakeE markEditE deckKeyE reportedE benchMessageE observedDeck importedSurvey diagnosisD bindingD mapNets envelope scoreTrace recordingsE KIT',
 'initial decodeInput openFileD exportD restoreD parseBench makeProject provePlan groupPins guideSites layoutNetsE netAtE probePoints',
 'partsE parseProgram designDeck withValues defaultLoad loadedModel transitionD runSeries systemD stepD',
 'widthOf frameE idsE tabsE mysteriesE menuNamesE mysteryListE buttonE buildBriefE cluesE locationE'
].join(' ').split(' ')
const core=new Function(source.replace(/\nmountD\(\)\s*$/,'')+'\nreturn {'+api.join(',')+'}')()
function action(s,id,arg){
 const result=core.handle(s,id,arg)
 if(s.alert)throw Error(s.alert)
 return result
}
function load(bytes,name='project.cir'){
 const s=core.createE(),src=typeof bytes==='string'?bytes:core.decodeInput(bytes,name)
 action(s,'e-menu:open')
 core.assignField(s,'source',src);s.e.filename=name
 action(s,'e-open')
 return s
}
module.exports=Object.freeze({...core,action,load})
