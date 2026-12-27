// A close-up lesson uses the same locations and component glyphs as the active build.
function lesson(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<890,wide=n?w:Math.floor(w*.57),right=n?m:m+wide+20,side=n?w:w-wide-20
 g.label(m,y+32,'Read the board',24,C.ink,600)
 const top=g.para(m,y+62,w,'Every lead has an address. The letter gives the row and the number gives the strip.',15,22)+12
 const a=m+20,z=wide-40,box=wide<490?316:294
 g.panel(m,top,wide,box)
 g.label(a,top+34,'Find B5',17,C.ink,600)
 const px=m+wide/2,py=top+112,gap=Math.min(62,(wide-78)/5)
 for(let j=-2;j<3;j++){
   const x=px+j*gap
   g.mid(x,py-50,5+j,13,C.quiet,500,true)
   g.rect(x-gap*.4,py-35,gap*.8,111,j===0?C.pale:C.shade,9,j===0?C.teal:C.line)
   g.line(x,py-22,x,py+61,j===0?'#6aaba0':'#c8d1ce',2)
   for(let k=0;k<3;k++){
     const cy=py-16+k*36
     g.rect(x-9,cy-9,18,18,'#fff',4,C.edge)
     g.rect(x-5,cy-5,10,10,'#233935',2)
     if(j===-2)g.mid(x-gap*.5-12,cy,rows[k],13,C.quiet,550,true)
     if(j===0&&k===1){g.circle(x,cy,14,'none',C.green,2.6);g.circle(x+14,cy-11,4.5,'#c9502a','white',1)}
   }
 }
 g.para(a,py+112,z,'Holes A5 through E5 share copper. B5 and B6 sit next to each other but are on separate strips.',14,20,C.quiet)
 const b=top+box+16
 g.panel(m,b,wide,272)
 g.label(a,b+35,'One adapter, one lead',17,C.ink,600)
 const dist=Math.min(62,(z-6)/6),dx=px-dist*2.5
 g.rect(dx-dist*.46,b+55,dist*5.92,48,C.shade,8)
 ;['Tag','Return','Key','Force','Node','Sense'].forEach((l,i)=>{
    const x=dx+i*dist,col=i<2?C.blue:i===2?C.amber:C.green
    if(i===2)g.rect(x-7,b+72,14,14,col,2)
    else {g.circle(x,b+79,8,col);g.circle(x,b+79,3,'#fff')}
    g.mid(x,b+119,l,wide<410?10:12,col,500)
 })
 g.para(a,b+154,z,'The two tag pins identify the adapter. The blocked third position sets orientation. The other three pins separate the circuit contact from the electrical test pickups. Use a keyed adapter only.',14,20,C.quiet,6)
 const ty=n?b+288:top
 const list=[
 ['R1','The resistor','Either end can go first. The bands indicate its value. The two ends need different strips.',{kind:'R',value:1e4}],
 ['C1','The capacitor','On the practice capacitor, the stripe marks the negative lead. Check the markings on the actual part.',{kind:'C'}],
 ['V1','The source','The positive and return symbols show where the disconnected leads belong. No physical power is enabled.',{kind:'V'}]]
 let pos=ty
 for(const [,label,body,p] of list){
    const h=80+wrap(body,side-44,14).length*20
    g.panel(right,pos,side,h)
    partArt(g,p,right+46,pos+33,.55)
    g.label(right+88,pos+39,label,16,C.ink,600)
    g.para(right+20,pos+71,side-40,body,14,20)
    pos+=h+12
 }
 g.button(right,pos,side,44,'cancel','Back to my build','main','back')
 g.button(right,pos+54,side,40,'tour:start','Watch a contact fail','basic','play')
 return Math.max(b+272,pos+94)
}
