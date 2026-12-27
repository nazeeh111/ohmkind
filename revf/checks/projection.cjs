'use strict'
// Read the finished SVG. Board markings live in the local plane of each face,
// and the screen on the instrument is also transformed. Project the four
// corners of each estimated text box into the root viewBox in document order.
const assert=require('node:assert/strict')
const eye=[1,0,0,1,0,0]
function compose([a,b,c,d,e,f],[A,B,C,D,E,F]){
 return [a*A+c*B,b*A+d*B,a*C+c*D,b*C+d*D,a*E+c*F+e,b*E+d*F+f]
}
function transform(value){
 let result=eye
 const tail=value.replace(/(\w+)\(([^()]*)\)/g,(_,fn,args)=>{
   const p=args.trim().split(/[\s,]+/).map(Number),[v,x=0,y=0]=p
   assert(p.every(Number.isFinite))
   let m
   if(fn==='matrix'&&p.length===6)m=p
   else if(fn==='translate'&&p.length<=2)m=[1,0,0,1,v,x]
   else if(fn==='scale'&&p.length<=2)m=[v,0,0,p[1]??v,0,0]
   else if(fn==='rotate'&&[1,3].includes(p.length)){
      const a=Math.cos(v*Math.PI/180),b=Math.sin(v*Math.PI/180)
      m=[a,b,-b,a,x-a*x+b*y,y-b*x-a*y]
   }else throw Error('Unsupported text transform '+fn)
   result=compose(result,m)
   return ''
 })
 assert.equal(tail.replace(/[\s,]/g,''),'')
 return result
}
function check(view,measure,fail){
 const stack=[eye]
 let projected=0,count=0
 for(let m of view.svg.matchAll(/<\/g>|<g\b[^>]*>|<text\b[^>]*>[^<]*<\/text>/g)){
    const tag=m[0]
    if(tag==='</g>'){assert(stack.length>1);stack.pop();continue}
    const outer=stack.at(-1),op=tag.match(/\btransform="([^"]+)"/)?.[1]
    const matrix=op?compose(outer,transform(op)):outer
    if(tag.startsWith('<g')){if(!tag.endsWith('/>'))stack.push(matrix);continue}
    count++
    const projectedText=matrix!==eye
    if(projectedText)projected++
    const attr=Object.fromEntries([...tag.matchAll(/ ([\w-]+)="(.*?)"/g)].map(m=>[m[1],m[2]]))
    const str=tag.slice(tag.indexOf('>')+1,-7).replace(/&(?:lt|gt|amp|quot|apos|#39);/g,m=>({'&lt;':'<','&gt;':'>','&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'"})[m])
    const z=Number(attr['font-size']),anchor=attr['text-anchor']
    const w=measure(str,z,Number(attr['font-weight'])>=550,/mono/.test(attr['font-family']))+Math.max(0,str.length-1)*Number(attr['letter-spacing']||0)
    const x=Number(attr.x)-(anchor==='middle'?w/2:anchor==='end'?w:0),y=Number(attr.y)
    const [a,b,c,d,e,f]=matrix
    let invalid=false
    for(let u of [x,x+w])for(let v of [y-.8*z,y+.22*z]){
        const px=a*u+c*v+e,py=b*u+d*v+f
        if(![px,py].every(Number.isFinite)||z<=0||px < -4||py < -4||px>view.w+4||py>view.h+4)invalid=true
    }
    if(invalid)fail('label outside frame',str,x,y)
 }
 assert.equal(stack.length,1)
 assert(count>=view.texts.length,'A text label is missing from the rendered SVG')
 return {count,projected}
}
// Negative controls deliberately misplace a rotated mark and a plain label.
const mini='<text x="0" y=".6" font-size="2.5" text-anchor="middle">GUIDE</text>'
const test=(op,offset)=>{let errors=0
 check({svg:'<g transform="translate('+offset+' 50)"><g transform="'+op+'">'+mini+'</g></g>',w:100,h:100,texts:[]},()=>7,()=>errors++)
 return errors
}
assert.equal(test('rotate(90) scale(4)',50),0)
assert.equal(test('matrix(6 0 0 6 0 0)',5),1)
assert.equal(test('rotate(45 3 4) scale(6)',105),1)
assert.equal(test('translate(0 0)',117),1)
module.exports=check
