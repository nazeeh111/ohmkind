// Original instrument mark. Two terminals also form the feet of the omega.
const edgeF='#253e42'
function wordmarkF(g,x,y,scale=1,full=true){
 groupE(g,x,y,0,scale)
 g.rect(0,1,39,39,'#143e38',12)
 g.path('M8 29h7v-2a10 10 0 1 1 9 0v2h7','#fff9e9',3)
 g.circle(7,29,2.65,'#ffaa58');g.circle(32,29,2.65,'#ffaa58')
 g.circle(16,18,1.8,'#fff9e9');g.circle(23,18,1.8,'#fff9e9')
 if(full)g.add('<text x="49" y="28.5" fill="#153a34" font-size="24" letter-spacing="-0.55" font-weight="600" font-family="Helvetica Neue,Helvetica,Arial,sans-serif">Ohmkind</text>')
 endE(g)
}
