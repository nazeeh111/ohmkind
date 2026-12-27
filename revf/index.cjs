'use strict'
// No imported file supplies code. This entrypoint reads only the local release.
const fs=require('node:fs'),path=require('node:path')
const html=fs.readFileSync(path.join(__dirname,'../Ohmkind.html'),'utf8')
const src=html.split('<script>')[1]?.split('</script>')[0]
if(!src||!/\nmountD\(\)\s*$/.test(src))throw Error('Build the trusted local application first.')
const names=[
 'openCaseF inspectionListF historyPairF earlierSurveyF startGuideF liveGuidesF guideReadF guideSpokenF experimentF refreshExperimentF trialStepsF changedMarksF alternativeRowsF historyStartF trialNoteF trialDescriptorF runCopyF shortestHoldF searchWordsF createF makeWorkF validDeviceF ideaF validLaneF deckF importLaneF packetF proposalVersionF versionF validPatternF copyF inputsF outputsF presetsF presetF promiseF sentenceF activeF pagesF',
 'projectF validateBookF proposedF makeProposalF inspectProposalF briefPacketF controlsF differenceF summaryF checkedF modelChangeF testWorkF reviewF outcomeF defaultPatternF',
 'parseDriveF replayF starterCsvF fitWaitF recordingActionF simulationF filterF simulationF sourceF verifyLogicF controllerF boundsF switchF checkInputF combinationsF suggestF tickF eventsF csvF hostF traceForF presetTraceF pointNowF currentE',
 'pitchF trackF padF holeF gapF mmF cardF makeCardF copperF shiftStepF shiftedF autoCardF checkCardF frameF loadF',
 'downloadF filesF paperF zipF printCardF readerF renderF wordmarkF sceneF drawBoardF filterSketchF Canvas stageE endE groupE',
 'responseF passbandF partDrawerF combinationsStockF reviewFolderF shelfFileF snapshotProjectF livePathF lessonF exampleRuleF exampleChoicesF exampleLevelsF lessonSampleF leadStudyF receiverInfoF receiverWordsF draftReceiverF probeStudyF probeSetF probeLessonF metersD loadingBudgetD comparableCaptureF repairDeltaF recordSourceF selectedCaseF testTraceF practiceF challengeF trailF firstTimingF highLevelF motionF respondF waitInfoF darkTraceF welcomeF introF renderScreen renderA11y handle assignField fileReadE shortcutE keyMove pointCommand liveE advanceE defaultLoad',
 'parseBench validLabCircuitE makeProject provePlan benchFactsE benchE specValue parseProgram loadedModel runSeries widthOf'
].join(' ').split(' ')
const api=new Function(src.replace(/\nmountD\(\)\s*$/,'')+'\nreturn {'+names.join(',')+'}')()
function action(s,key,arg){
 const result=api.handle(s,key,arg)
 if(s.alert)throw Error(s.alert)
 return result
}
function open(obj){
 const validated=api.validateBookF(obj)
 const s=api.createF()
 action(s,'f-page:open')
 api.assignField(s,'textF',JSON.stringify(validated))
 action(s,'f-open')
 action(s,'f-confirm')
 return s
}
module.exports=Object.freeze({...api,action,open})
