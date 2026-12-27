// Procedural illustrations. All moving parts take their state from one sample.
function ellipseE(g,x,y,rx,ry,fill,line='none',sw=1){
 g.add('<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+sw+'"/>')
}
function groupE(g,u=0,v=0,a=0,scale=1){
 g.add('<g transform="translate('+u+' '+v+') rotate('+a+') scale('+scale+')">')
}
function screwE(g,x,y,r=4,fill='#e0e6dc'){
 g.circle(x,y,r,fill,'#324653',1.4)
 g.line(x-r*.42,y+r*.42,x+r*.42,y-r*.42,'#546373',1.3)
}
function podE(g,x,y,size,vin,on){
 // An analogue bar on the instrument face shows the instantaneous voltage.
 const edge='#193943'
 groupE(g,x,y,0,size)
 g.rect(0,5,126,46,edge,9)
 g.rect(0,0,126,46,'#167570',8,edge,2)
 for(const x of [8,118])for(const y of [8,38])screwE(g,x,y,2.6,'#dfcb8a')
 g.rect(15,10,77,26,'#112e3b',4,'#78b9a1',1)
 for(let i=0;i<10;i++){
    g.rect(20+6.8*i,15,4.6,16,vin*10>=i+.5?(i>=6?'#ffbc60':'#9ce5c2'):'#325059',1)
 }
 g.path('M58 6h7l-3.5 4Z','none',0,'#fff7cc')
 g.circle(104,23,7,'#142c35','#62b19e')
 g.circle(104,23,4.5,on?'#ffd770':'#46706a')
 endE(g)
}
function deskE(g,dark=false,warm=false){
 const board=dark?'#9a6e65':warm?'#e2a573':'#cc946c'
 g.rect(-90,201,900,110,board)
 g.rect(-90,201,900,7,dark?'#715665':'#b47e60')
 g.line(-90,201,810,201,'#473843',2.4)
 for(let j of [228,276])g.line(-90,j,810,j,dark?'#87635f':'#bb825a',1.25)
 for(let [u,v,len] of [[-5,218,39],[21,222,14],[283,219,23],[323,271,39],[110,268,47],[168,272,18],[548,260,28],[588,260,8],[692,233,29],[64,248,14],[231,283,33],[245,286,9],[652,283,39],[448,283,34],[481,280,13]])g.line(u,v,u+len,v,dark?'#76525a':'#ac7357',1.4)
 g.rect(-90,293,900,14,'#845748');g.line(-90,293,810,293,'#553e40',2)
}
function succulentE(g,x,y,a=1){
 groupE(g,x,y,0,a)
 const edge='#283e46'
 ellipseE(g,0,0,55,8,'#916455')
 for(const [rot,length,fill] of [[47,98,'#327569'],[-51,93,'#509b76'],[10,111,'#327b6a'],[-23,100,'#69a97b'],[32,84,'#76b97f'],[-68,74,'#428873'],[62,63,'#5c9e71'],[-12,78,'#91c67e']]){
    groupE(g,0,-40,rot,length/100)
    g.path('M0 4C-18 -18 -29 -57 1 -100C15 -77 27 -47 0 4Z',edge,2.2,fill)
    g.path('M0 -5Q-3 -31 1 -75','#285447',1.7)
    endE(g)
 }
 g.path('M-37 -48L-30 -6Q-30 2 0 2T30 -6L37 -48Z',edge,2.2,'#cd6e46')
 g.path('M-29 -42L-23 -5Q-2 1 16 -3L20 -42Z','none',0,'#f1995c')
 g.rect(-42,-54,84,16,'#f3a764',5,edge,2.1)
 g.line(-29,-49,12,-49,'#ffd28c',3)
 g.path('M-26 -23l7 -6 7 6 7 -6 7 6 7 -6 7 6 7 -6 6 6','#ffce8f',2.6)
 endE(g)
}
function booksE(g,x,y){
 groupE(g,x,y)
 const edge='#263748'
 ellipseE(g,0,1,117,10,'#8c5e52')
 for(const [u,v,w,c,spine] of [[-95,-19,192,'#247877',35],[-101,-39,177,'#965049',120],[-83,-56,166,'#426189',54]]){
    g.rect(u,v,w,20,c,5,edge,2)
    g.rect(u+7,v+3,w-9,14,'#ffe4b7',4,edge,1.5)
    g.line(u+15,v+8,u+w-8,v+8,'#ccab81',.9)
    g.line(u+40,v+12,u+w-32,v+12,'#ccab81',.9)
    if(v===-56)g.path('M'+(u+spine)+' '+(v+5)+'v24l7 -6 6 6v-24Z',edge,1.5,'#e16d44')
 }
 endE(g)
}
function catE(g,x,y,awake){
 // The cat's eyes follow the actual lamp state.
 groupE(g,x,y)
 const e='#303140',ginger='#e98544',yellow='#ffb85f',stripe='#bd5a32'
 g.path('M-65 -3Q-71 -32 -41 -48Q-11 -74 31 -59Q71 -48 67 -14Q65 1 41 0H-58Z',e,2.6,ginger)
 g.path('M-38 -39Q-4 -70 33 -53Q59 -43 61 -24Q12 -42 -8 -13L-41 -11Z','none',0,yellow)
 for(const u of [-3,13,28])g.path('M'+u+' -59q7 9 4 17q-9 -6 -12 -15','none',0,stripe)
 g.path('M44 -14C89 -25 89 50 116 14',e,20)
 g.path('M44 -14C89 -25 89 50 116 14',ginger,15)
 g.path('M104 23Q110 22 116 14','#ffe0a9',15)
 g.path('M72 -9l-10 11M84 7l-10 11',stripe,5)
 g.path('M-76 -15Q-83 -31 -73 -39L-72 -61L-51 -49Q-42 -51 -34 -48L-16 -60L-15 -37Q-8 -20 -21 -10Q-48 4 -76 -15Z',e,2.4,yellow)
 g.path('M-69 -44l1 -10 10 8ZM-29 -46l10 -8 -1 12Z','none',0,'#d36953')
 g.path('M-48 -50l2 12 5 -12M-55 -49l4 9 -1 -10M-38 -49l-3 10 8 -9','none',0,stripe)
 g.path('M-67 -14Q-68 -25 -45 -23Q-23 -29 -26 -12Q-44 0 -67 -14','none',0,'#ffe7bf')
 if(awake){
   g.circle(-60,-29,3.4,e);g.circle(-33,-29,3.4,e)
   g.circle(-61,-30,1,'#ffffff');g.circle(-34,-30,1,'#ffffff')
 }else g.path('M-66 -29q5 6 11 0M-39 -29q5 6 11 0',e,2.3)
 g.path('M-51 -24h8l-4 4Z',e,1.2,e)
 g.path('M-47 -21q-3 6 -7 2M-47 -21q3 6 7 2M-63 -21l-20 -4M-63 -19l-19 2M-30 -21l17 -5M-30 -18l18 3',e,1.45)
 for(const u of [-73,-27]){
   g.rect(u,-12,21,14,'#ffe1a6',7,e,2)
   g.line(u+7,-3,u+7,1,'#bf7745',1.4)
 }
 endE(g)
}
function windowE(g,night,shadow,at){
 const e='#344454'
 g.rect(178,-34,348,215,'#27394d',4)
 g.rect(175,-38,348,211,night?'#c5b9a4':'#efe0c0',4,e,3)
 g.rect(188,-36,322,196,night?'#486495':'#92c5d9',0,e,2)
 if(night){
    g.circle(412,43,26,'#ffe4a0')
    g.circle(423,35,22,'#486495')
    for(let i=0;i<20;i++)g.circle(193+(177*i)%306,8+(i*37)%83,i%2?.9:1.7,'#ffefba')
 }else{
    g.circle(422,41,24,'#fce395')
    g.circle(422,41,20,'#ffe8a3')
    for(const [x,y] of [[213,33],[336,68],[446,25]]){
      g.path('M'+x+' '+y+'q-4 -11 8 -11q12 -23 28 -4q13 -2 14 15Z','none',0,'#d6ebee')
    }
 }
 g.path('M189 131L233 80L270 104L305 90L350 118L394 95L451 118L480 87L509 100V159H189Z','none',0,night?'#3e547a':'#72a7ab')
 g.path('M189 130Q235 94 314 114T458 109L509 123V159H189Z','none',0,night?'#324762':'#527f83')
 for(const [u,v] of [[197,120],[225,106],[250,125],[294,113],[321,102],[367,98],[398,118],[446,111],[473,120]]){
    g.rect(u,v,26,159-v,night?'#213950':'#39616e')
    g.path('M'+(u-3)+' '+v+'l16 -13 16 13Z','none',0,night?'#26374c':'#385061')
    for(let i of [5,16])for(let j=6;v+j<151;j+=12)if((u+i+j)%3!==0)g.rect(u+i,v+j,5,6,night?'#f7c576':'#a6c5c4')
 }
 if(shadow&&!night){
    g.add('<g opacity=".28">');g.path('M198 159L310 -2H509V62L444 159Z','none',0,'#203559');endE(g)
    const dx=257+188*clip((at-.125)/.15625,0,1)
    groupE(g,dx,46,-10)
    g.path('M-43 -16Q-18 -21 0 0Q16 -22 44 -18Q18 -11 6 6L-7 5Q-24 -12 -43 -16Z',e,2,e)
    g.path('M-6 2L-17 14L0 9L19 15L5 2Z',e,1,e)
    endE(g)
 }
 g.rect(342,-5,12,167,'#e4d6b7',1,e,2)
 g.rect(164,159,369,16,'#f5dfb2',3,e,2.5);g.line(176,171,519,171,'#b69070',2.5)
}
function lampArtE(g,l,row){
 const on=!!row.gate,night=!!row.source&&l.trial!==0,e='#253644',metal='#3b5260',amber='#f7aa35',dark='#c66529'
 g.rect(-90,-25,900,360,night?'#405267':'#95aeac')
 g.path('M-90 165L57 -10L203 -10L26 200H-90ZM37 201L217 -10H262L91 201Z','none',0,night?'#475c71':'#a5bdb5')
 windowE(g,night,!!row.source,l.at)
 g.path('M547 -15V92Q548 101 560 100H650L695 54V-15Z','none',0,night?'#36485b':'#829c9d')
 g.rect(549,-34,128,125,'#b67c53',4,e,3)
 g.rect(557,-29,112,112,'#f3d9ad',1,e,1.6)
 g.circle(612,26,19,'#df784b')
 g.path('M566 66L589 35L613 54L636 22L663 64V75H566Z','none',0,'#4d8f88')
 g.path('M566 68L597 57L622 65L650 52L663 57V75H566Z','none',0,'#2e5965')
 deskE(g,night,on)
 succulentE(g,629,222,.9)
 g.path('M-32 259C8 237 46 270 108 240',e,5)
 g.path('M115 247C183 224 175 278 253 258M340 248C375 236 368 269 392 252',e,4)
 if(on){
   g.add('<g opacity=".55">')
   g.path('M205 140L318 84L539 251H208Z','none',0,'#ffdf8d')
   ellipseE(g,373,247,166,26,'#ffed9f')
   endE(g)
   g.add('<g opacity=".46">');g.path('M233 139L307 97L471 244L272 254Z','none',0,'#ffedab');endE(g)
 }
 booksE(g,470,249)
 catE(g,458,193,on)
 ellipseE(g,111,253,84,10,night?'#645467':'#926554')
 g.rect(45,234,135,18,'#9b4f2a',7,e,3)
 g.path('M46 236Q51 214 80 213H138Q169 214 179 236Q112 244 46 236Z',e,3,amber)
 g.line(63,227,133,227,'#ffda80',4)
 g.rect(80,199,35,18,dark,5,e,3)
 g.path('M99 206L50 93L181 38',e,20)
 g.path('M99 206L50 93L181 38',metal,13)
 g.path('M99 206L50 93L181 38','#99b7b7',3)
 g.path('M108 213L75 106L191 50',e,5)
 g.path('M70 96Q64 168 114 202M53 90Q40 47 100 47L200 29',e,3)
 for(const [u,v] of [[97,202],[54,95],[182,40]]){
    g.circle(u,v,14,amber,e,3);screwE(g,u,v,7,'#efe6ce')
 }
 groupE(g,249,80,-26)
 g.rect(-19,-70,38,37,dark,8,e,3)
 g.rect(-25,-51,51,20,amber,7,e,3)
 g.circle(0,31,26,on?'#fffbd0':'#b4c3c4',e,2.5)
 g.path('M-21 41Q-4 56 17 43',on?'#ffe28a':'#dde2d0',3.5)
 g.path('M-65 32Q-39 -30 -26 -37Q0 -47 26 -37Q41 -26 65 32Z',e,3,amber)
 g.path('M16 -39Q37 -33 62 30H30Q26 -10 16 -39Z','none',0,'#e5822d')
 g.path('M-44 11Q-36 -12 -20 -26','#ffda7b',7)
 g.rect(-70,23,140,13,'#f8b142',6,e,3)
 g.line(-60,27,8,27,'#ffdf82',3)
 endE(g)
 podE(g,223,217,.94,row.vin,on)
 // Photocell attached to the instrument on the desk.
 g.line(369,215,369,250,e,3)
 g.circle(369,212,14,'#e8c593',e,2.2);g.circle(369,212,10,row.source?'#5c534d':'#fff0af',e,1.5)
 g.path('M364 208h10l-10 4h10l-10 4h10','#a96843',1.6)
}
function sevenE(g,x,y,d,illuminated=true){
 const symbols=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg']
 const color=k=>illuminated&&symbols[d]?.includes(k)?'#ffcb63':'#294147'
 groupE(g,x,y)
 for(const [k,v] of [['a',0],['g',40],['d',80]])g.path('M5 '+v+'l5 -5h26l5 5 -5 5h-26Z','none',0,color(k))
 for(const [k,u,v] of [['f',0,0],['b',46,0],['c',46,40],['e',0,40]])g.path('M'+u+' '+(v+3)+'l5 5v24l-5 5 -5 -5v-24Z','none',0,color(k))
 endE(g)
}
function arcadeE(g,l,z){
 const e='#192e42',body='#f39b40',dark='#98442f',pressed=!!z.source
 g.rect(-90,-30,900,350,'#475976')
 g.path('M-70 148L135 -20H206L-52 210H-70ZM65 228L374 -20H623L322 216Z','none',0,'#526987')
 for(let i=0;i<31;i++){
    const u=(i*59+6)%742,v=5+(i*101)%182
    if(i%4)g.circle(u,v,1.5,'#bdc5d7')
    else g.path('M'+u+' '+v+'l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z','none',0,'#f7c477')
 }
 g.rect(-90,215,900,101,'#588f96');g.line(-90,215,810,215,e,3)
 for(let i=0;i<4;i++)g.line(-90,224+i*i*7,810,224+i*i*7,'#6ea4a3',1.5)
 for(let i=-8;i<9;i++)g.line(360+i*46,216,360+i*95,318,'#6ea4a3',1.4)
 g.path('M120 223C161 303 352 299 409 227M508 250Q557 277 590 235',e,6)
 ellipseE(g,520,250,146,13,'#3c727a')
 g.rect(413,213,32,37,'#334854',7,e,3);g.rect(579,213,32,37,'#334854',7,e,3)
 g.rect(380,36,283,201,dark,20,e,3)
 g.rect(380,30,270,196,body,19,e,3)
 g.rect(394,42,242,149,e,12)
 g.rect(403,51,224,131,'#112833',8,'#2c4750',3)
 for(let j=0;j<2;j++)sevenE(g,450+80*j,76,j?z.hits%10:Math.floor(z.hits/10))
 for(const x of [395,634])screwE(g,x,207,6)
 for(let i=0;i<11;i++)g.rect(447+i*13,200,6,15,'#924e3c',3)
 // Close-up of the two switch contacts and the return spring.
 ellipseE(g,169,252,121,10,'#3c727a')
 g.rect(63,106,211,148,'#345869',13,e,3)
 g.rect(63,101,204,141,'#d4d9c1',12,e,3)
 g.rect(79,120,172,106,'#e8efda',6,e,2)
 for(let u of [72,258])for(let v of [111,233])screwE(g,u,v,4)
 g.path('M90 218v-45h23M239 219v-29h-25',e,14)
 g.path('M90 218v-45h23M239 219v-29h-25','#e49e58',8)
 g.rect(200,187,25,10,'#e8ae64',4,e,2)
 const drop=pressed?25:0
 g.rect(143,87+drop,44,63,'#aa3e33',4,e,3)
 g.path('M153 125l-13 5 50 6 -50 7 50 7 -50 6 50 7',e,3)
 g.path('M113 173L213 '+(152+drop),e,13)
 g.path('M113 173L213 '+(152+drop),'#f8b555',8)
 g.circle(113,173,10,'#cb7045',e,2);screwE(g,113,173,4)
 g.rect(201,152+drop,24,10,'#e4954f',4,e,2)
 g.rect(48,95,234,24,'#d5e5d2',8,e,3)
 g.rect(60,89,210,19,'#678293',9,e,3)
 g.rect(79,28+drop,174,72-drop,'#a93330',20,e,3)
 g.rect(80,27+drop,171,46,'#e8583b',17,e,3)
 g.line(106,37+drop,191,37+drop,'#ffac71',5)
 if(pressed)for(const [x,y] of [[61,46],[50,75],[273,45],[282,67]])g.line(x,y,x<120?x-13:x+14,y-11,'#ffdb77',4)
 podE(g,290,207,.92,z.vin,z.gate)
}
function wallE(g){
 g.rect(-90,-25,900,350,'#98baba')
 for(let i=1;i<=3;i++){
   g.path('M-90 '+(i*67)+'h900M'+(i*60)+' '+(i*67)+'v-67h240v67h240v-67h240v67','#83a6a9',2)
 }
}
function fanE(g,l,z){
 const edge='#1b3440',hot=z.state>40,orange=hot?'#ef713b':'#edad57'
 wallE(g);deskE(g)
 succulentE(g,643,226,1.02)
 ellipseE(g,319,253,264,15,'#936c5b')
 for(let u of [98,486])g.rect(u,218,45,39,'#203c49',6,edge,3)
 g.rect(63,23,508,220,'#365164',16,edge,3)
 g.rect(63,17,495,216,'#e7e1c7',15,edge,3)
 g.rect(79,33,398,184,'#205859',9,edge,3)
 for(let x of [88,466])for(let y of [42,207])screwE(g,x,y,4)
 for(let j=0;j<13;j++){
    const x=110+j*12
    g.path('M'+x+' 38v24l22 17M'+x+' 206v-19l-22 -21','#448378',2)
    if(!(j%2))g.circle(x,54,3,'#eaca86')
 }
 g.rect(128,79,107,101,'#193440',7,edge,3)
 for(let n=0;n<9;n++){
    g.rect(122,88+n*10,112,4,'#edcc8a',1)
    g.rect(139+n*10,72,4,114,'#edcc8a',1)
 }
 g.rect(131,81,98,96,'#294959',5,edge,2)
 g.rect(137,88,86,82,orange,3,edge,2)
 for(let a=0;a<7;a++)g.rect(142+a*11.2,95,6,68,hot?'#aa372c':'#b46642',2)
 if(hot)for(let u of [146,176,206])g.path('M'+u+' 76q-9 -8 0 -16t0 -16','#ffd173',3.5)
 const u=367,v=125
 g.circle(u,v,85,edge,'#63818d',5)
 g.circle(u,v,78,'#152832','#0d202c',3)
 groupE(g,u,v,z.spin)
 for(let i=0;i<7;i++){
    groupE(g,0,0,i*360/7)
    g.path('M-8 -12Q23 -49 3 -70Q52 -74 45 -44Q39 -21 4 -6Z',edge,2,z.position>.12?'#74d2c0':'#86a4b3')
    g.path('M8 -68Q20 -42 2 -20',z.position>.12?'#bbeccb':'#adc3c4',3)
    endE(g)
 }
 g.circle(0,0,20,'#526877',edge,3)
 screwE(g,0,0,9)
 endE(g)
 if(z.position>.1)for(let j of [0,1,2])g.path('M298 '+(83+40*j)+'q-29 -12 -58 0l9 -9 -9 9 14 5','#e1f3dd',3)
 g.rect(493,36,49,179,'#334d5a',9,edge,2)
 for(let i=0;i<10;i++)g.rect(504,179-14*i,26,9,z.state>=20+i*2.5?(i>=8?'#ff9266':'#90e2c4'):'#1e3946',2)
 g.circle(517,200,6,z.gate?'#ffe795':'#657985',edge,1.7)
 g.rect(105,224,103,18,'#324353',4,edge,2)
 g.path('M156 236C148 293 226 285 267 259',edge,5)
 podE(g,245,213,1.1,z.vin,z.gate)
}
function tankE(g,l,z){
 const e='#1a394b',steel='#86abb8',top=246-2.98*z.state,level=z.state>56?'#f48f62':'#79cde0'
 wallE(g);deskE(g)
 ellipseE(g,306,257,209,14,'#936756')
 g.rect(97,37,390,217,'#c6e0df',13,e,3)
 g.rect(107,45,370,198,'#eaf3e7',6,e,2)
 // Inlet and moving surface. Reflections stay inside the glass.
 stageE(g,108,45,368,197)
 g.path('M109 247V'+top+'q23 -8 46 0t46 0t46 0t46 0t46 0t46 0t46 0t46 0V247Z','none',0,level)
 if(top<216)g.path('M108 '+(top+18)+'q30 9 60 0t60 0t60 0t60 0t60 0t72 0V247H108Z','none',0,'#429ebb')
 for(let i=0;i<16;i++){
    const u=137+i*23,v=237-((i*29+z.t*2.1)%139)
    if(v>top+10)g.circle(u,v,2+i%3,'none','#afebea',1.4)
 }
 g.rect(120,47,9,191,'#f0f8e9',4)
 g.rect(133,47,3,191,'#f0f8e9',1)
 g.line(208,46,208,top,'#6dbfd8',9+z.load*7)
 g.line(205,47,205,top,'#a5e8ed',3)
 for(let i=-2;i<=2;i++)g.circle(208+i*11,top-5-(i*i*3)%9,2.8,'#57b2cf')
 endE(g)
 g.line(108,246-2.98*56,477,246-2.98*56,'#b84524',2.8,'9 7')
 for(let i=1;i<14;i++)g.line(477,246-2.98*i*5,i%2?466:455,246-2.98*i*5,e,2)
 g.path('M365 38V223',e,6)
 g.rect(349,clip(top-8,46,219),32,17,'#ffb549',6,e,2.3)
 g.rect(336,25,58,21,'#d97c40',6,e,3)
 for(const [path,w] of [['M46 -24V22H208V48',26],['M421 216H548V149H699V322',30]]){
    g.path(path,e,w);g.path(path,steel,w-6);g.path(path,'#b6d1d1',4)
 }
 g.rect(186,36,43,16,'#437786',3,e,2)
 g.rect(403,196,27,39,'#386274',6,e,2)
 for(let i=0;i<3;i++)g.line(409,205+i*9,423,205+i*9,'#b1cad2',2)
 g.circle(552,171,43,'#d57544',e,3)
 g.circle(552,171,33,'#18384c',e,2)
 groupE(g,552,171,z.spin)
 for(let i=0;i<4;i++){
    groupE(g,0,0,i*90);g.path('M0 1Q18 -5 1 -29Q29 -29 21 -12Q15 -1 0 1Z',e,1,z.position>.1?'#94e8dd':'#78969f');endE(g)
 }
 screwE(g,0,0,7);endE(g)
 if(z.position>.1)for(let j=0;j<3;j++)g.path('M'+(603+j*22)+' 142l8 7 -8 7','#176781',3)
 g.path('M378 29C455 -9 566 31 555 111V126M560 218Q581 248 601 227',e,4)
 podE(g,542,207,1.03,z.vin,z.gate)
}
function illustrationE(g,l,row,x,y,w,h){
 stageE(g,x,y,w,h)
 const room=new Canvas(720),scale=Math.max(w/835,h/300)
 groupE(g,x+(w-720*scale)/2,y+(h-300*scale)/2,0,scale)
 const draw={lamp:lampArtE,key:arcadeE,heat:fanE,tank:tankE}[l.id]
 room.seq=g.seq
 draw(room,l,row)
 g.seq=room.seq
 g.add(room.body);endE(g);endE(g)
}
