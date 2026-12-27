 Rng shape{80143u};
 // Compound fern leaves on a curved rachis, two ranks of tapering pinnae.
 for(int k=0;k<13;k++){
    float theta=2.399963f*k+.27f;
    if(k>3&&cosf(theta)>.69f&&sinf(theta)<.4f&&sinf(theta)>-.84f)theta+=.79f;
    float width=k<4?.53f:k<8?.67f:.54f;
    float reach=k<4?.56f:k<8?1.48f:1.967f;
    if(k>=8&&sinf(theta)<-.68f)reach=1.648f;
    float height=k<4?2.28f:k<8?1.43f:.10f;
    const V ray{cosf(theta),sinf(theta),0},side{-sinf(theta),cosf(theta),0};
    const V root=V{-.19f,.012f,1.76f}+ray*.105f;
    height+=shape.vary(-.18f,.13f);
    height-=dry?(k<7?.10f:.27f):0;
    reach+=shape.vary(-.26f,.08f);
    const float arch=(k<4?.17f:k<8?.69f:1.08f);
    const float twist=shape.vary(-.16f,.20f);
    const float yaw=shape.vary(-.25f,.25f);
    auto stalk=[&](float t){
       return root+ray*(reach*(.17f*t+.83f*t*t))+Z*(height*t+arch*sinf(PI*t))+side*(yaw*t*t);
    };
    int green=foliage[(k*7+5)%9];
    int twig=foliage[(k%3==0)?6:0];
    int n=k<4?11:13;
    for(int j=0;j<28;j++){
       float t=j/28.f;
       rod(stalk(t),stalk((j+1.f)/28),.021f-.014f*t,twig,6);
    }
    for(int j=0;j<n;j++)for(int sg:{-1,1}){
       float t=.23f+j*(.735f/n)+(sg==1?.018f:0);
       V base=stalk(t),tangent=unit(stalk(t+.018f)-stalk(t-.018f));
       V lateral=unit(side+Z*(twist+cosf(t*5+.5f*k)*.14f));
       float size=(.18f+.82f*powf(max(0.f,sinf((t-.17f)*PI/.82f)),.66f))*width;
       V out=unit(lateral*float(sg)+tangent*(.64f+.39f*t))*size;
       V plane=unit(tangent-out*(dot(out,tangent)/dot(out,out)));
       float ww=(k<4?.103f:.11f)*(.88f+.285f*sinf(t*PI))*(.68f+.32f*size/width);
       const float wave=shape.vary(-.034f,.044f);
       auto point=[&](float y,float x){
          float f=powf(max(0.f,sinf(PI*y)),.69f);
          return base+out*y+Z*((.054f+wave)*sinf(PI*y)-.027f*y*y+f*(.028f*abs(x)+.039f*x*sinf(4*y+k)))+plane*(f*ww*x);
       };
       V middle[9];
       for(int i=0;i<9;i++)middle[i]=point(i/8.f,0);
       for(int i=0;i<8;i++)for(int s:{-1,1}){
          const float b=s*(1.f-.08f*(i%2));
          quad(middle[i],point(i/8.f,b),point((i+1)/8.f,b),middle[i+1],green);
       }
    }
    auto stemTip=stalk(.975f);
    V end=unit(stalk(1)-stemTip);
    leaf(stemTip,{end.x*.205f,end.y*.205f,0},side,end.z*.205f,.02f,.055f,green,twig,k);
 }

