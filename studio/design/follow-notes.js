// Compare two independent sets of notes. Neither is inspection evidence.
// Match by point AND frequency, never by list order. Test the final set
// jointly because every row must describe the same component values.
const followKey=r=>r.part?'part,'+r.part:r.hz?'ac,'+r.node+','+r.hz:'dc,'+r.node
function followList(v){
 const {d,tests}=v.bank
 const out=tests.filter(t=>t.node===d.out)
 const list=v.rows.slice()
 if(!list.some(t=>!t.part&&!t.hz&&t.node===d.out))list.push(out[0])
 if(!list.some(t=>t.hz&&t.node===d.out)){
    const choices=out.filter(t=>t.hz).map(t=>({...t,test:tests.indexOf(t)}))
    const point=choices.find(t=>t.hz===100&&typeof fxScreen(v.bank,v.bank.boxes[0],t.test)==='object')||
       choices.find(t=>typeof fxScreen(v.bank,v.bank.boxes[0],t.test)==='object')
    if(point)list.push(point)
 }
 return list
}
function followFit(b,r){
 if(!r.part&&(!fxGet(b,b.boxes[0],r.test)||typeof fxScreen(b,b.boxes[0],r.test)!=='object'))return 'unsuitable'
 return fxAlive(b,b.boxes[0],r)?'within':'outside'
}
function followCompare(v,text){
 const {d,load}=v.bank
 const {bank,rows}=fxParse(d,text,load,v.bank,34)
 const byKey=new Map(rows.map(t=>[followKey(t),t]))
 const first=followList(v)
 const checks=first.map((r,i)=>{
    const key=followKey(r),t=byKey.get(key)
    byKey.delete(key)
    return {key,before:i<v.rows.length?r:null,after:t||null,status:t?followFit(bank,t):'missing'}
 })
 for(const [key,t] of byKey)checks.push({key,before:null,after:t,status:followFit(bank,t)})
 const rejected=checks.filter(c=>c.status==='outside')
 const unstable=checks.filter(c=>c.status==='unsuitable')
 const missing=checks.filter(c=>c.status==='missing')
 const consistent=!rejected.length&&fxJoint(bank,bank.boxes[0],rows)
 const firstFailed=!v.answer.groups.some(g=>!g.ref)
 const changing=rows.some(t=>t.hz&&t.node===d.out)
 const verdict=unstable.length?'loading':!consistent?'outside':missing.length||!changing?'partial':
    !firstFailed?'unclear':'compatible'
 return {verdict,checks,consistent,changing,firstFailed,hardwarePermit:false,repairEvidence:false}
}
function followNotes(v){
 const t=v.follow,z=t.result
 const messages={
    loading:['Check the receiver model.','At least one point fails the loading, signal level or impedance screen. The comparison is inconclusive.'],
    outside:['The signal still needs work.','The new readings cannot all be explained by this design within tolerance. Check the highlighted rows and the connections.'],
    partial:['Some checks are missing.','Repeat every earlier observation. Include the steady output and an output tone. DC alone cannot check a filter.'],
    unclear:['Both sets allow a normal circuit.','The earlier notes did not establish a failure. This cannot confirm a repair.'],
    compatible:['Back inside the modeled limits.','The earlier notes ruled out ordinary variation. The new readings allow it. This comparison cannot establish the cause or verify a physical repair.']
 }
 const list=z?z.checks:followList(v).map((r,i)=>({key:followKey(r),before:v.rows[i]}))
 const describe={within:'In range',outside:'Outside',missing:'Missing',unsuitable:'Review load'}
 const summary=z?messages[z.verdict]:['Check a repair','Keep the first readings intact. Add a separate set from the same circuit with the same receiver. This compares notes only.']
 const card=`<div class="fx-follow">${list.map(q=>`<div>
 <div><b>${esc(q.key)}</b><span class="${q.status==='within'?'':'fx-check'}">${esc(describe[q.status]||'')}</span></div>
 <div><span>${q.before?'Was '+esc(fxValue(v,q.before)):'Output check'}</span>
 <span>${q.after?'Now '+esc(fxValue(v,q.after)):''}</span></div></div>`).join('')}</div>`
 return `<div class="fx-enter fx-advice" tabindex="-1">${lead(...summary)}
 ${!z?`<label for="fxAfter">Readings after the change</label>
 <textarea id="fxAfter" data-field="fxAfter" rows="4" maxlength="4096" spellcheck="false" placeholder="ac,point,Hz,dB,degrees&#10;dc,point,volts&#10;part,ID,value">${esc(t.text)}</textarea>
 <p>Append the measured values to each label below, separated by commas. The order does not matter.</p>`:''}
 ${t.error?`<p class="fx-check" role="alert">${esc(t.error)}</p>`:''}
 <div class="dg-actions">${z?btn('fx:revise','Edit follow-up','edit','dg-primary')+btn('fx:export','Save comparison','save','dg-out'):btn('fx:check','Compare readings','right','dg-primary')}
 ${btn('fx:prior','First readings','left','dg-out')}</div>${card}
 <p>Unverified notes. Board changes, timestamps, wiring, contact and independent instrument checks are outside this comparison. Leave hardware disconnected.</p></div>`
}
