// Responsive vector components. Layout and hit targets use the same units.
const C={page:'#f3f5f4',paper:'#ffffff',ink:'#182e31',pin:'#103c3d',quiet:'#53686b',line:'#dce3e1',edge:'#b9c9c6',shade:'#edf2f0',
  green:'#056862',teal:'#007369',pale:'#e5f4ee',amber:'#af511c',warm:'#fff1e1',bad:'#a93e29',blue:'#305c94',cold:'#eaf1fc'}
function esc(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'')}
function widthOf(str,size,bold=false,mono=false){
 if(mono)return [...String(str)].length*size*.62
 let n=0
 for(const c of String(str))n+=(' ilIj.,:;!|\'’.'.includes(c)?.27:'mwWM@%&Ω'.includes(c)?.88:'frt()[]/·'.includes(c)?.36:/[A-Z]/.test(c)?.69:/[0-9]/.test(c)?.57:c.charCodeAt(0)>255?.73:.535)
 return n*size*(bold?1.045:1)
}
function ellipsis(s,n,z=14,bold=false){
 s=String(s);if(widthOf(s,z,bold)<=n)return s
 while(s&&widthOf(s+'…',z,bold)>n)s=s.slice(0,-1)
 return s+'…'
}
function wrap(s,width,size,bold=false){
 const words=String(s).trim().split(/\s+/),lines=[];let cur=''
 for(let word of words){
   if(cur&&widthOf(cur+' '+word,size,bold)>width){lines.push(cur);cur=''}
   while(widthOf(word,size,bold)>width&&word.length>1){
      let cut=word.length-1;while(cut>1&&widthOf(word.slice(0,cut),size,bold)>width)cut--
      lines.push(word.slice(0,cut));word=word.slice(cut)
   }
   cur=cur?cur+' '+word:word
 }
 return [...lines,cur]
}
const glyphs={
  bench:'M3 5h18v14H3z M7 9h1m3 0h1m4 0h1M7 14h1m3 0h1m4 0h1',
  tester:'M7 3v5m10-5v5M5 9h4v5H5zm10 0h4v5h-4zM7 14v3a5 5 0 0 0 10 0v-3',
  tune:'M3 7h6m4 0h8M9 4v6m-6 7h12m4 0h2m-6-3v6',
  history:'M4 11a8 8 0 1 1 1 5M4 5v6h5M12 7v5l3 2',
  usb:'M7 5v5m10-5v5M5 10h14v2a7 7 0 0 1-14 0zM12 19v3',
  chevron:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  save:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',
  lamp:'M9 17h6m-5 4h4M8 14c0-2-3-3-3-6a7 7 0 0 1 14 0c0 3-3 4-3 6Z',
  info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 11v5m0-9v.6',
  undo:'M9 5l-6 6 6 6M4 11h10a6 6 0 0 1 6 6v2',
  board:'M4 4h16v16H4zM8 4v16m8-16v16M8 8h8m-8 8h8',
  wrench:'M13 9a6 6 0 0 1 7-7l-4 4 2 2 4-4a6 6 0 0 1-8 7L6 20a2 2 0 1 1-3-3Z',
  probe:'M4 20l5-5m-2-2 4 4m-2-6 7-7 4 4-7 7M18 6l3-3',
  play:'M6 4l14 8-14 8Z',
  refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  edit:'M4 16 16 4l4 4L8 20H4zM14 6l4 4',
  scope:'M2 12h5l3-8 4 16 3-8h5',
  more:'M5 12v.1m7-.1v.1m7-.1v.1',
  book:'M12 6C8 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-1-10 1v14',
  lock:'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
  warning:'M12 3 2 20h20ZM12 9v5m0 3v.1',
  wire:'M6 7h9a3 3 0 1 1 0 6H9a3 3 0 1 0 0 6h9M4 5v4m16 8v4',
  dot:'M12 12v.1',plus:'M12 5v14M5 12h14',minus:'M5 12h14'
}
class Canvas{
 constructor(w){this.w=w;this.body='';this.buttons=[];this.texts=[];this.fields=[];this.seq=0}
 add(s){this.body+=s}
 rect(x,y,w,h,fill=C.paper,r=0,stroke='none',sw=1){this.add('<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>')}
 circle(x,y,r,fill,stroke='none',sw=1){this.add('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>')}
 path(d,color=C.ink,sw=1.6,fill='none',dash=''){
   this.add('<path d="'+d+'" stroke="'+color+'" stroke-width="'+sw+'" fill="'+fill+'" stroke-linejoin="round" stroke-linecap="round"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>')
 }
 line(x,y,a,b,color=C.line,sw=1,dash=''){this.path('M'+x+' '+y+'L'+a+' '+b,color,sw,'none',dash)}
 label(x,y,t,z=14,c=C.ink,weight=400,anchor='start',mono=false){
   const f=mono?'Menlo, Consolas, monospace':'Helvetica Neue, Helvetica, Arial, sans-serif'
   this.texts.push({x,y,t:String(t),z,anchor,mono,weight})
   this.add('<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+z+'" font-family="'+f+'" font-weight="'+weight+'" fill="'+c+'">'+esc(t)+'</text>')
 }
 mid(x,y,t,z=14,c=C.ink,b=500,mono=false){this.label(x,y+z*.34,t,z,c,b,'middle',mono)}
 para(x,y,w,str,size=14,lh=21,c=C.quiet,n=20,b=400){
   const ls=wrap(str,w-4,size,b>450)
   ls.slice(0,n).forEach((l,i)=>this.label(x,y+i*lh,ls.length>n&&i===n-1?ellipsis(l+'…',w,size):l,size,c,b))
   return y+Math.min(ls.length,n)*lh
 }
 icon(key,x,y,z=18,c=C.quiet){
   this.add('<g transform="translate('+(x-z/2)+' '+(y-z/2)+') scale('+z/24+')">')
   this.path(glyphs[key]||glyphs.info,c,key==='more'?4:1.9)
   this.add('</g>')
 }
 panel(x,y,w,h){this.rect(x,y,w,h,C.paper,16,C.line)}
 hit(x,y,w,h,id,label,r=8){
   if(!id)return
   this.buttons.push({x,y,w,h,id,label,r})
 }
 button(x,y,w,h,id,title,style='basic',icon='',end=''){
   const dark=style==='main',soft=style==='soft',plain=style==='link',off=style==='off',fg=dark?'#ffffff':off?'#78847f':soft||plain?C.green:C.ink
   this.rect(x,y,w,h,dark?C.green:soft?C.pale:plain?'none':off?C.shade:C.paper,9,style==='basic'?C.edge:'none')
   let sz=14
   if(widthOf(title,sz,true)>w-16-(icon?24:0)-(end?24:0))sz=13
   const t=title?ellipsis(title,w-12-(icon?22:0)-(end?22:0),sz,true):''
   let mx=x+w/2,cy=y+h/2,dx=widthOf(t,sz,true)/2
   if(t){
     this.mid(mx+(icon?11:0)-(end?11:0),cy,t,sz,fg,550)
     if(icon)this.icon(icon,mx-dx-5-(end?11:0),cy,17,fg)
     if(end)this.icon(end,mx+dx+5+(icon?11:0),cy,17,fg)
   }else if(icon)this.icon(icon,mx,cy,18,fg)
   if(!off)this.hit(x,y,w,h,id,title||id)
 }
 tag(x,y,t,fg=C.green,bg=C.pale){
   let w=widthOf(t,12,true)+20
   this.rect(x,y,w,24,bg,6)
   this.mid(x+w/2,y+12,t,12,fg,550)
   return w
 }
 field(x,y,w,h,key,label,value,kind='text'){
   this.rect(x,y,w,h,'#f8faf9',8,C.edge)
   this.fields.push({x,y,w,h,key,label,value,kind})
 }
 svg(height,sim=false){
   const fields=sim?this.fields.map(f=>{
     const preview=new Canvas(f.w)
     if(f.kind==='textarea')String(f.value).split('\n').slice(0,Math.floor((f.h-12)/20)).forEach((s,i)=>preview.label(f.x+12,f.y+23+20*i,ellipsis(s,f.w-24,14),14,C.ink,400,'start',true))
     else preview.label(f.x+12,f.y+f.h/2+5,ellipsis(String(f.value),f.w-20,15),15)
     return preview.body
   }).join(''):''
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+this.w+'" height="'+height+'" viewBox="0 0 '+this.w+' '+height+'"><rect width="'+this.w+'" height="'+height+'" fill="'+C.page+'"/>'+this.body+fields+'</svg>'
 }
}
function logo(g,x,y){
 g.rect(x,y,34,34,C.green,10)
 g.path('M'+(x+9)+' '+(y+24)+'v-15h10a4 4 0 0 1 0 8h-4m4 0h3a4 4 0 0 1 0 8h-6','#fff',2.4)
 g.circle(x+9,y+24,2.4,'#f3bd81')
 g.circle(x+15,y+17,2,'white')
}
function colorsForR(value){
 const digits=['#252321','#823f23','#bb3c28','#df7623','#e3b237','#148860','#376eaf','#834a97','#8d9192','#f1efe6']
 const exp=Math.floor(Math.log10(value))-1,num=Math.round(value/10**exp)
 return [digits[Math.floor(num/10)]||digits[1],digits[num%10],digits[exp]||'#a97a31','#a97826']
}
function partArt(g,p,cx,cy,scale=1,theta=0,ghost=false){
 g.add('<g transform="translate('+cx+' '+cy+') rotate('+theta+') scale('+scale+')" opacity="'+(ghost?.7:1)+'">')
 const k=p.kind
 if(k==='R'){
   g.rect(-39,-10,78,25,'#b6ada0',9)
   g.rect(-39,-13,78,25,'#e2bf87',9,'#ab8252',1.2)
   g.rect(-31,-8,62,17,'#eed1a3',4)
   colorsForR(p.value).forEach((c,i)=>g.rect([-27,-14,-1,20][i],-12,7,23,c,1))
   g.add('<rect x="-34" y="-9" width="68" height="3" rx="1.5" fill="white" opacity=".32"/>')
   g.line(-29,10,29,10,'#ae8756',1.4)
 }else if(k==='C'&&p.polar===false){
   g.rect(-23,-14,46,31,'#94612b',7)
   g.rect(-23,-17,46,31,'#deb967',7,'#a37331',1.2)
   g.rect(-20,-14,40,5,'#f3d895',2)
   g.mid(0,1,'C',13,'#53391d',600)
 }else if(k==='C'){
   g.rect(-27,-14,54,32,'#919b9e',6)
   g.rect(-27,-17,54,32,'#284b6d',6,'#173b59',1.4)
   g.rect(-24,-13,48,5,'#456887',2)
   g.rect(10,-16,10,30,'#dfe5e5')
   g.mid(15,-1,'−',13,C.ink,600)
   g.mid(-11,0,'+',14,'white',600)
 }else if(k==='L'){
   g.rect(-32,-8,64,16,'#415259',8)
   for(let i=-25;i<=25;i+=8){
     g.line(i+4,-12,i-2,12,'#a3562c',7);g.line(i+4,-10,i+2,-3,'#edb273',3)
   }
 }else if(k==='E'){
   for(const x of [-26,-11,11,26])g.rect(x-2,-21,5,42,'#8c9897',2)
   g.rect(-36,-15,72,31,'#233137',4)
   g.circle(-28,-7,2.3,'#aebfbd')
   g.mid(0,0,p.ref,14,'#fff',500,true)
 }else if(k==='V'){
   g.rect(-32,-14,64,28,'#3a5059',8)
   g.circle(-16,0,10,'#c45640');g.circle(16,0,10,'#1d2a32')
   g.mid(-16,0,'+',15,'white',600);g.mid(16,0,'−',15,'white',600)
 }else{
   g.line(-32,0,32,0,'#167c77',8);g.line(-31,-2,31,-2,'#86c3ae',2)
 }
 g.add('</g>')
}
