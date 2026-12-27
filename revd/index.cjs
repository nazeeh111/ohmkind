'use strict'
// Load the packaged local application bundle, without invoking browser I/O.
// Imported netlists, commands and programs remain data.
const fs=require('node:fs'),path=require('node:path')
const html=fs.readFileSync(path.join(__dirname,'../BenchGuide-D.html'),'utf8')
const code=html.split('<script>')[1]?.split('</script>')[0]
if(!code||!/\nmountD\(\)\s*$/.test(code))throw Error('Rebuild with python3 revd/build.py.')
const api=[
  'loadingBudgetD budgetCSVD experimentD experimentComparisonD experimentTraceD readExperimentD paperD initial changeSurface fitD miniPoint distributeD controlStep systemD findControlD resultD',
  'transitionD stepD runSeries loadedModel renderScreen jump enter visit projectD',
  'exercise responseD inspectD diagnosisD measureD makeRawD parseBench planLayout adapt',
  'provePlan mapNets groupPins prediction envelope withValues defaultLoad metersD identify',
  'identifyD practiceSweep editable activePart site3D Camera3 selectLead selectPart parseProgram',
  'digitalRun simulationSketch handle exportD restoreD KIT KITLIST stableKey bindingD',
  'coldEvidence snapshotD scoreTrace commandList lessonBank cameraCorners measurePixels cameraDelta openFileD',
  'partsCSV sweepExperiment autoDesign compileGrid renderA11y inspectOptical keyMove panelSummary pointCommand',
  'guideSites probePoints makeProject parseDesign loadVariant parseBrief goalsPage programs makeSurvey',
  'newMystery reviewD verifyRepair importedSurvey practiceCase startOptical cameraTick confirmLead optMap',
  'positionSurvey overlayDots cameraRecord clearOptical cameraIO lampLink decodeInput resolveSweep downloadData',
  'assignField clip widthOf pending labNote adjustLayout contactStatus tagKey sockets',
  'pinName pinsOf sectionsD labelsD cachedControl tune exampleGrid partValue metricD limitsD validSpec evaluateSpec projectSpec observedSpec specValue',
  'recordD stepSpan responseFor parseVCD sampleVCD decodeUART laneStats controllerVCD makeVCD networkTrace uiScalar designDeck netCSV assignBodiesD observedDeck coachingD stationState stationStep stationDemo stationFollower bandReadingD stripeNumbersD stripeColorsD markingD traceD receiverProfile orderedBlocksD checkSequenceD'
].join(' ').split(' ')
const core=new Function(code.replace(/\nmountD\(\)\s*$/,'')+'\nreturn {'+api.join(',')+'}')()
function open(input,file='circuit.cir',out=''){
 const s=core.initial()
 core.openFileD(s,typeof input==='string'?input:core.decodeInput(input,file),file,out)
 return s
}
function action(s,id,detail){
 const result=core.handle(s,id,detail)
 if(s.alert)throw Error(s.alert)
 return result
}
function summary(s){
 const w=s.w,r=w.report
 return {title:w.d.name,revision:w.rev,format:w.d.format,normalized:w.d.normalized,output:w.d.out,linear:w.d.canSim,
    surface:w.surface||'guide',modelOnly:w.d.modelOnly,acPractice:w.d.acPractice,
    equivalent:core.provePlan(w.d,w.plan.map),fitWarnings:core.fitD(w),plan:w.plan.map,placed:w.placed,
    observed:r?.graph?.nodes||null,finding:r?.finding||null,pin:r?.pin||null,checks:r?.checks||null,
    loadedAgreement:r?.loadedAgreement??null,receiver:r?.receiver||null,repair:w.trace||null,
    origin:w.observed?.at(-1)?.origin||'model',physicalOutputs:false}
}
function recipe(plan){
 if(plan.format!=='BenchGuide-D-recipe-1'||!Array.isArray(plan.steps)||plan.steps.length>128)throw Error('Expected a bounded D recipe.')
 const s=plan.source?open(plan.source,'recipe.cir',plan.out||''):core.initial()
 if(plan.kit)action(s,'kit:'+plan.kit)
 let events=[]
 for(let [i,step] of plan.steps.entries()){
    if(!step||typeof step!=='object')throw Error('Expected an action at step '+(i+1))
    if(step.place){
       action(s,'go:build');action(s,'pin:'+step.place);action(s,'hole:'+step.at)
       if(s.w.placed[step.place]!==step.at||s.w.conflict)throw Error('Invalid placement at step '+(i+1))
    }else if(step.change){
       action(s,'part:'+step.change);core.assignField(s,'value',step.value);action(s,'value')
    }else if(step.case){
       if(!['contact','wiring','short','occupancy','polarity','performance','capacitance','healthy'].includes(step.case))throw Error('Unknown fault case.')
       action(s,'fault:'+step.case)
    }else if(step.repair===true){
       action(s,'repair')
       if(['identity','capacitance'].includes(s.w.report?.finding)){
          if(![.1,1,10].includes(step.ratio))throw Error('Choose a component ratio for this replacement.')
          action(s,'replace:'+step.ratio)
       }
       action(s,'repair-do')
    }else if(['inspect','assemble','undo','layout','remove','pin-design','undo-design'].includes(step.action))action(s,step.action)
    else throw Error('Unrecognized operation at step '+(i+1))
    const r=summary(s)
    if('expect' in step&&r.finding!==step.expect)throw Error('Step '+(i+1)+' expected '+step.expect+', got '+r.finding)
    if('verified' in step&&!!r.repair?.accepted!==step.verified)throw Error('Step '+(i+1)+' unexpected verification state.')
    events.push({index:i+1,revision:r.revision,finding:r.finding,pin:r.pin,verified:!!r.repair?.accepted})
 }
 return {events,result:summary(s),project:core.exportD(s)}
}
module.exports=Object.freeze({...core,open,action,summary,recipe})
