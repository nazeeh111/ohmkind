#include "studio.hpp"
// Entirely original desktop model. The external mechanics are illustrative.
const int floor0=mat(0xb7bfb8),floor1=mat(0x455268,.05f,12,0,3);
const int porcelain=mat(0xf3f1de,.18f,38),bone=mat(0xfffbe9,.19f,60),warm=mat(0xcccbb8,.14f,36),rim=mat(0xadae9f,.06f),
 rubber=mat(0x202b2c,.027f,28),plastic=mat(0x304142,.13f,48),moss=mat(0x126560,.1f,36),
 lens=mat(0x102528,.026f,180,.12f),steel=mat(0xabac9f,.59f,84),nickel=mat(0x657574,.9f,60),
 black=mat(0x101b1b,.012f,45),gold=mat(0xd49d4f,.83f,74),orange=mat(0xff602d,.12f,37,0,1),
 tomato=mat(0xc34221,.06f,14),pale=mat(0xfff7c7,.20f,38,.42f),whiteLed=mat(0xf9fddc,.1f,42,.83f),
 neon=mat(0x4effa4,.30f,34,1.20f),amber=mat(0xff9829,.17f,34,1.18f),brass=mat(0xb88b43,.52f,54),
 darkLens=mat(0x294443,.18f,58),cordColor=mat(0x263a38,.066f,50),soilA=mat(0x513322,.027f,18),soilB=mat(0x2b201b,.04f,24);
const int foliage[]={mat(0x608e4a,.11f,34),mat(0x669d38,.09f,45),mat(0x33754d,.12f,37),mat(0x427942,.10f,31),
 mat(0x1a643e,.10f,25),mat(0x31673b,.10f,38),mat(0x90b749,.15f,38),mat(0x19583a,.10f,35),mat(0x629c5b,.1f,37)};
void screw(V p,float r=.055f){
 rod(p,p-Y*.02f,r,rubber,18);
 rod(p-Y*.019f,p-Y*.026f,r*.74f,steel,18,.004f);
 rod(p-Y*.027f-X*r*.46f-Z*r*.27f,p-Y*.027f+X*r*.46f+Z*r*.27f,r*.105f,plastic,6);
}
void pod(bool on){
 // Chassis, recessed screen, front panel, separate bumper and feet.
 for(float x:{-1.72f,1.72f})for(float y:{-.85f,.85f})
    rod({x,y,.012f},{x,y,.27f},.205f,rubber,24,.05f);
 block({0,0,1.18f},{4.49f,2.52f,2.05f},.28f,rubber,4);
 block({0,0,1.29f},{4.56f,2.54f,2.02f},.26f,moss,5);
 block({0,-.07f,1.39f},{4.57f,2.53f,1.97f},.25f,porcelain,6);
 block({0,-.01f,2.371f},{4.09f,2.04f,.015f},.007f,warm,1);
 block({0,-.01f,2.385f},{4.05f,2.02f,.033f},.014f,porcelain,2);
 // An optical head on the top left, a guard ring and small witness marks.
 V cap={-1.62f,-.04f,2.4f};
 rod(cap,cap+Z*.07f,.322f,warm,48,.03f);
 ring(cap+Z*.063f,Z,.253f,.038f,plastic,50);
 ball(cap+Z*.076f,{.226f,.226f,.184f},bone,22);
 for(int i=0;i<4;i++){float u=.57f+.102f*i;block({-u,-.62f,2.409f},{.032f,.38f,.022f},.01f,rim,1);}
 for(int i=0;i<7;i++)block({-1.5f+i*.174f,.64f,2.402f},{.09f,.31f,.01f},.004f,plastic,1);
 // Display. Runtime data is projected onto the inner glass.
 block({-.62f,-1.334f,1.38f},{2.79f,.128f,1.56f},.063f,warm,4);
 block({-.62f,-1.369f,1.38f},{2.71f,.133f,1.497f},.066f,rubber,4);
 block({-.62f,-1.436f,1.38f},{2.58f,.033f,1.365f},.015f,darkLens,3);
 block({-.62f,-1.453f,1.38f},{2.52f,.023f,1.295f},.010f,lens,3);
 for(int j=0;j<7;j++){
    V c={-.969f+.12f*j,-1.478f,1.856f};
    block(c,{.074f,.012f,.021f},0,j<(on?7:2)?(on?amber:neon):moss);
 }
 // High-friction rotary cap, tactile markers and a travel stop.
 V p={1.467f,-1.324f,1.602f};
 for(int k=-11;k<=11;k++){
    const float t=.194f*k;
    V v={sinf(t),0,cosf(t)};
    rod(p+v*.445f-Y*.016f,p+v*(k%3==0?.526f:.48f)-Y*.016f,.011f,k%3==0?plastic:rim,6);
 }
 rod(p,p-Y*.081f,.41f,rim,44,.02f);
 rod(p-Y*.076f,p-Y*.145f,.384f,rubber,56,.02f);
 revolve(p-Y*.12f,-Y,{{0,.35f},{.029f,.362f},{.203f,.362f},{.214f,.354f}},orange,120,40,.014f);
 rod(p-Y*.32f,p-Y*.358f,.355f,orange,65,.017f);
 V pointer=p-Y*.359f,v={.49f,0,.8717f};
 rod(pointer+v*.177f,pointer+v*.334f,.017f,black,10);
 for(float x:{1.177f,1.377f,1.577f,1.777f})for(float z:{.727f,.851f}){
    rod({x,-1.334f,z},{x,-1.348f,z},.044f,rim,16);
    rod({x,-1.347f,z},{x,-1.352f,z},.031f,plastic,12);
 }
 for(float x:{-2.04f,2.04f})for(float z:{.566f,2.126f})screw({x,-1.328f,z},.052f);
 // Low sensor connector on the actual left side of the housing.
 rod({-2.25f,-.425f,1.02f},{-2.45f,-.425f,1.02f},.139f,rubber,22,.026f);
 rod({-2.415f,-.425f,1.02f},{-2.516f,-.425f,1.02f},.106f,brass,22,.019f);
}
void droplet(V p,float scale,int m){
 // A raised enamel inlay.
 auto point=[&](float a){return p+V{.76f*sinf(a)*(1-.48f*cosf(a)),0,cosf(a)}*scale;};
 for(int i=0;i<36;i++)tri(p,point(i*TAU/36),point((i+1)*TAU/36),m);
}
void signalFlag(bool on){
 block({1.01f,.08f,2.425f},{2.016f,.39f,.093f},.04f,warm,3);
 block({1.01f,.08f,2.476f},{1.898f,.204f,.064f},.03f,plastic,3);
 const float h=on?4.329f:2.57f;
 V mast={.195f,.08f,0};
 rod(mast+Z*2.44f,mast+Z*h,.049f,steel,32);
 rod(mast+Z*(h-.035f),mast+Z*(h+.08f),.081f,tomato,28,.02f);
 block({1.043f,.067f,h-.44f},{1.65f,.11f,.93f},.052f,orange,4);
 block({1.052f,.066f,h+.013f},{1.714f,.153f,.091f},.032f,orange,4);
 if(on){
    droplet({1.034f,.005f,h-.45f},.294f,bone);
    for(int i=0;i<2;i++)screw({.305f,.007f,h-.14f-i*.62f},.039f);
 }
}
void flagCable(){
 // Both halves share exactly the same world-space tangents at the seam.
 const V base=pose.apply({-2.50f,-.425f,1.02f});
 Pose save=pose;pose={};
 cord({{-.49f,-1.23f,.065f},{-.24f,-1.13f,.065f},{-.22f,-.98f,.098f},{0,-.87f,.222f},
       {.209f,-.765f,.342f},{base.x-.49f,base.y,.95f},base},.065f,cordColor,15);
 pose=save;
}
#include "modules.hpp"
void instrument(string output,bool on){
 Local main({2.93f,.04f,0},-.162f);
 pod(on);flagCable();
 if(output=="flag")signalFlag(on);
 else if(output=="lamp")hubLamp(on);
 else if(output=="fan")hubFan(on);
 else if(output=="bell")hubBell(on);
 else throw std::runtime_error("Unknown output");
}
void leaf(V root,V along,V side,float rise,float arch,float width,int color,int midrib,int phase){
 const int nr=15,nw=8;
 
 auto point=[&](float a,float s){
    const float t=std::clamp(a,.0001f,.9999f),wave=sinf(PI*t),r=width*powf(wave,.68f)*(.75f+.44f*t);
    const float f=s*(1.f+.05f*sinf(5*PI*t+phase));
    return root+along*t+Z*(rise*t+arch*wave)+side*(f*r)+Z*(r*(.29f*f*f+.20f*f*sinf(4*t+phase)-.14f*abs(s)+.047f*cosf(10*PI*t+phase)*s*s));
 };
 auto normal=[&](float t,float k){return unit(cross(point(t,k+.01f)-point(t,k-.01f),point(t+.008f,k)-point(t-.008f,k)));};
 for(int i=0;i<nr;i++){
    float t=float(i)/nr,v=(i+1.f)/nr;
    for(int j=0;j<nw;j++){
       float s=j*2.f/nw-1,u=s+2.f/nw;
       patch(point(t,s),point(t,u),point(v,u),point(v,s),normal(t,s),normal(t,u),normal(v,u),normal(v,s),color);
    }
    if(i<nr-2)rod(point(t,0)+Z*.003f,point(v,0)+Z*.003f,.0095f*(1-.58f*t),midrib,5);
 }
}
void plant(bool dry){
 static int pottery=mat(0xcc623b,.05f,32,0,1),foot=mat(0xb54f2e,.06f,30,0,1),unglazed=mat(0xef9163,.056f,27,0,1);
 Local pot({-3.04f,.2f,0});
 // Drainage saucer, raised bottom, matte fluted porcelain body.
 revolve({},Z,{{.01f,0},{.01f,1.26f},{.04f,1.39f},{.11f,1.43f},{.21f,1.46f},{.247f,1.42f},{.24f,1.33f},{.158f,1.275f},{.14f,0}},foot,100);
 revolve({},Z,{{.15f,0},{.15f,1.19f},{.26f,1.259f},{1.62f,1.47f},{1.72f,1.48f}},pottery,352,88,.014f);
 revolve({},Z,{{1.53f,1.46f},{1.54f,1.513f},{1.566f,1.542f},{1.793f,1.554f},{1.849f,1.52f},{1.88f,1.468f},{1.858f,1.40f},{1.785f,1.365f},{1.612f,1.35f}},pottery,116);
 ring({0,0,1.857f},Z,1.471f,.025f,unglazed,96);
 rod({0,0,1.62f},{0,0,1.79f},1.372f,dry?soilA:soilB,80);
 Rng gen{3781};
 int bits[]={mat(0x925b38,.012f),mat(0x725039,.02f),mat(0xc7a675),mat(0x533726),mat(0x3c281c)};
 for(int i=0;i<209;i++){
    float a=gen.vary(0,TAU),r=1.31f*sqrtf(gen.next()),k=gen.vary(.017f,.068f);
    ball({r*cosf(a),r*sinf(a),1.79f},{k,k*.82f,k*.55f},bits[int(gen.next()*4.99f)],6);
 }
 for(int i=0;i<21;i++){
    float t=.88f+i*2.39996f;
    float k=i%3==0?.8f:i%3==1?1.18f:.54f;
    float high=i%3==0?1.76f:i%3==1?.82f:1.44f;
    float wide=(i%3==0?.48f:.45f)*gen.vary(.67f,1.01f);
    V radial={cosf(t),sinf(t),0};
    V base={-.17f,0,1.775f};
    if(radial.x>.5f&&radial.y<.2f&&radial.y>-.8f)continue;
    V stem=base+radial*gen.vary(.16f,.60f)+Z*gen.vary(.30f,.844f);
    V end=radial*gen.vary(.88f,1.52f)*k;
    const float available=4.24f-stem.z-.3f*max(stem.y,0.f);
    float rise=min(available,gen.vary(.34f,1.03f)*high);
    if(i%3==1)rise*=.15f;
    if(dry)rise-=.215f;
    V edge=unit(cross(Z,radial)+Z*gen.vary(-.21f,.22f));
    cord({base,base+Z*.23f,stem-radial*.25f,stem},.021f,foliage[2],5);
    leaf(stem,end,edge,rise,.22f+gen.vary(.06f,.29f),wide,foliage[(i*4+3)%9],foliage[6],i);
 }
 // A second spray of shorter leaves keeps the probe and lead visible.
 for(int j=0;j<5;j++){
    float angle=-2.65f+j*.55f;
    V direction={cosf(angle),sinf(angle),0};
    V base={-.15f,-.11f,1.804f};
    leaf(base,direction*(1.27f+j*.061f),unit(cross(Z,direction)+Z*.07f),.24f+.09f*j-(dry?.17f:0),.59f,.315f,foliage[j%4],foliage[6],j);
 }
 {
    Local mount({1.14f,-.35f,1.804f},.18f,Y);
    block({0,0,.294f},{.37f,.092f,.78f},.034f,moss,2);
    for(float dx:{-.112f,.112f})block({dx,-.047f,.234f},{.03f,.012f,.508f},.004f,gold,1);
    block({0,0,.73f},{.52f,.26f,.44f},.088f,rubber,4);
    block({0,-.133f,.743f},{.26f,.031f,.092f},.015f,dry?amber:neon,2);
    rod({.259f,0,.69f},{.445f,0,.69f},.097f,rubber,20,.016f);
 }
}
void sensorCable(V start){
 cord({start,{-.28f,start.y,start.z},{-.96f,-.28f,.102f},{-.65f,-1.05f,.077f},
   {-.627f,-1.197f,.06f},{-.582f,-1.265f,.065f},{-.49f,-1.23f,.065f}},.065f,cordColor,18);
}
int main(int argc,char**argv){
 if(argc!=10){std::cerr<<"model OUTPUT.png SENSOR HIGH OUTPUT_TYPE ON WIDTH RAYS AA CROP\n";return 2;}
 string save=argv[1],sensor=argv[2],output=argv[4];
 int high=atoi(argv[3]),on=atoi(argv[5]),w=atoi(argv[6]),n=atoi(argv[7]),aa=atoi(argv[8]),crop=atoi(argv[9]);
 if(w<256||w>3200||w%40||aa<1||aa>3||n<1||n>192||std::ifstream(save).good())return 3;
 floorMaterial=floor0;
 instrument(output,on);
 if(sensor=="soil"){plant(!high);sensorCable({-1.35f,-.15f,2.405f});}
 else if(sensor=="heat"){thermometer(high);sensorCable({-1.55f,.35f,.19f});}
 else if(sensor=="level"){reservoir(high);sensorCable({-1.40f,.284f,.194f});}
 else if(sensor=="push"){arcade(high);sensorCable({-1.097f,.19f,.68f});}
 else if(sensor=="sound"){microphone(high);sensorCable({-1.622f,.299f,.2f});}
 else if(sensor=="door"){door(high);sensorCable({-1.168f,.381f,.16f});}
 else if(sensor=="light"){photo(high);sensorCable({-1.44f,.39f,.195f});}
 else if(sensor=="motion"){motion(high);sensorCable({-.91f,.25f,.166f});}
 else throw std::runtime_error("Unknown input");
 render(save,w,w*19/40,n,aa,crop,6);
}
