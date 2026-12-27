// Input and output mockups. Every model terminates in a physical connector.
// Dimensions here are for the illustration only.
int aqua=mat(0x379b9f,.20f,35),blue=mat(0x36889f,.21f,50),water=mat(0x3caec5,.44f,63),
 cyan=mat(0x8be9eb,.52f,42,.10f),lightAqua=mat(0xaad5ca,.14f,30),fur=mat(0xe8a657,.06f,18),
 fur2=mat(0xf8e0af,.05f,22),wood=mat(0x92633d,.069f,29),ochre=mat(0xd4a564,.07f,31),yellow=mat(0xffc85a,.12f,30);
void hubFan(bool on){
 rod({.81f,.05f,2.4f},{.81f,.05f,3.28f},.093f,nickel,28,.028f);
 Local holder({.81f,.05f,3.48f},.07f);
 rod({0,.265f,0},{0,-.035f,0},1.03f,rubber,66,.058f);
 ring({0,-.047f,0},Y,1,.085f,bone,75);
 ring({0,-.085f,0},Y,.917f,.026f,steel,73);
 for(int k=0;k<5;k++){
    Local blade({0,-.092f,0},TAU*k/5+.37f*on,Y);
    for(int j=0;j<12;j++){
      auto c=[](float t,float side){
         float w=.263f*sqrtf(max(0.f,1.f-4*(t-.5f)*(t-.5f)));
         float u=-.17f*t*t+.29f*sinf(t*PI)+w*side;
         return V{u,.07f*side*t,.135f+.713f*t};
      };
      float a=j/12.f,b=(j+1)/12.f;
      quad(c(a,-1),c(a,1),c(b,1),c(b,-1),on?orange:lightAqua);
    }
 }
 rod({0,-.119f,0},{0,-.252f,0},.181f,steel,42,.034f);
 rod({0,-.244f,0},{0,-.270f,0},.118f,on?amber:plastic,30,.011f);
}
void hubBell(bool on){
 Local bell({.74f,.08f,2.43f});
 rod({0,0,-.04f},{0,0,.16f},1.03f,rubber,68,.071f);
 rod({0,0,.12f},{0,0,.32f},.44f,nickel,55);
 revolve({},Z,{{.27f,.96f},{.31f,1.f},{.38f,.985f},{.65f,.92f},{.87f,.78f},{1.07f,.53f},{1.14f,.32f},{1.17f,0}},on?orange:brass,90);
 ring({0,0,.347f},Z,.99f,.032f,gold,80);
 rod({0,0,1.1f},{0,0,on?1.228f:1.4f},.082f,nickel,30);
 float top=on?1.22f:1.38f;
 rod({0,0,top},{0,0,top+.147f},.27f,warm,50,.056f);
}
void hubLamp(bool on){
 rod({.725f,0,2.39f},{.725f,0,2.64f},.61f,plastic,58,.054f);
 for(int i=0;i<4;i++)ring({.725f,0,2.57f+i*.069f},Z,.403f,.065f,steel);
 revolve({.725f,0,2.804f},Z,{{0,.412f},{.16f,.507f},{.39f,.736f},{.555f,.842f},{.712f,.869f},{.89f,.865f},{1.04f,.824f},{1.22f,.725f},{1.36f,.58f},{1.47f,.42f},{1.55f,.26f},{1.6f,0}},
         on?mat(0xffd673,.40f,35,1.3f):mat(0xc1c7b4,.25f,18),76);
}
void bases(V origin,float r){
 rod(origin,origin+Z*.12f,r*.96f,rubber,64,.039f);
 rod(origin+Z*.092f,origin+Z*.30f,r,porcelain,68,.06f);
}
void neck(V p){
 rod(p-X*.11f,p+X*.12f,.145f,rubber,25,.034f);
 rod(p+X*.11f,p+X*.226f,.107f,brass,19,.023f);
}
void thermometer(bool high){
 Local u({-3,.22f,0},.09f);
 bases({},1.33f);
 block({0,.07f,2.14f},{1.69f,.84f,3.84f},.33f,moss,6);
 block({0,-.354f,2.15f},{1.52f,.18f,3.61f},.088f,bone,4);
 block({-.13f,-.461f,2.36f},{.29f,.095f,2.752f},.047f,rim);
 rod({-.13f,-.517f,1.08f},{-.13f,-.517f,3.625f},.102f,warm,27,.055f);
 float height=high?3.34f:1.895f;
 rod({-.13f,-.549f,1.08f},{-.13f,-.549f,height},.072f,high?orange:blue,24,.04f);
 rod({-.13f,-.43f,1.036f},{-.13f,-.561f,1.036f},.374f,rim,51,.054f);
 rod({-.13f,-.549f,1.036f},{-.13f,-.635f,1.036f},.309f,high?orange:blue,45,.04f);
 for(int i=0;i<16;i++){
    block({.318f,-.457f,1.407f+i*.14f},{i%5==0?.366f:.19f,.022f,.026f},.007f,rubber,1);
 }
 ring({-.431f,-.455f,3.55f},Y,.045f,.012f,plastic,16);
 for(int k=0;k<6;k++)block({-.497f,-.459f,1.637f+k*.165f},{.035f,.02f,.12f},.004f,high?tomato:blue,1);
 neck({1.235f,0,.19f});
}
void reservoir(bool full){
 Local u({-3.02f,.22f,0},.04f);
 bases({},1.49f);
 rod({0,.53f,.2f},{0,.53f,3.65f},.61f,lightAqua,54);
 float height=full?3.245f:1.28f;
 rod({0,0,.29f},{0,0,height},1.174f,water,88,.023f);
 rod({0,0,height},{0,0,height+.026f},1.17f,cyan,88,.008f);
 for(int i=0;i<3;i++)ring({0,-.36f,height+.031f},Z,.164f+.176f*i,.011f,lightAqua);
 ring({0,0,.40f},Z,1.212f,.082f,moss);
 ring({0,0,3.65f},Z,1.22f,.09f,porcelain);
 for(int i=0;i<4;i++){
    float a=TAU*i/4+.18f;
    V p={1.218f*cosf(a),1.218f*sinf(a),0};
    rod(p+Z*.33f,p+Z*3.68f,.038f,steel,14);
 }
 block({-.233f,-1.196f,2.02f},{.52f,.081f,3.065f},.033f,bone);
 for(int j=0;j<21;j++)block({-.199f,-1.242f,.61f+.14f*j},{j%5==0?.369f:.19f,.012f,.029f},0,plastic);
 rod({.673f,-.46f,.43f},{.673f,-.46f,3.53f},.055f,steel,20);
 ball({.673f,-.46f,height+.091f},{.17f,.17f,.159f},orange,22);
 neck({1.416f,0,.194f});
}
void arcade(bool down){
 Local u({-3.12f,.09f,0},.05f);
 block({0,0,.167f},{3.53f,2.96f,.31f},.151f,rubber,5);
 block({0,0,.788f},{3.63f,3.05f,1.16f},.298f,porcelain,5);
 for(float x:{-1.44f,1.44f})for(float y:{-1.164f,1.164f})rod({x,y,1.35f},{x,y,1.37f},.081f,nickel,15);
 ring({0,0,1.36f},Z,1.184f,.114f,plastic,64);
 rod({0,0,1.31f},{0,0,1.54f},1.115f,black,72,.10f);
 float h=down?1.73f:2.278f;
 rod({0,0,1.418f},{0,0,h},.977f,tomato,80,.1f);
 rod({0,0,h-.155f},{0,0,h+.164f},1.064f,orange,80,.152f);
 ring({0,0,h+.163f},Z,.833f,.016f,tomato);
 for(int i=0;i<8;i++)block({-.627f+.18f*i,-1.525f,.732f},{.118f,.028f,.24f},.011f,down?amber:darkLens,1);
 neck({1.817f,0,.68f});
}
void microphone(bool loud){
 Local u({-3.13f,.12f,0},.118f);
 bases({},1.382f);
 rod({0,0,.29f},{0,0,.747f},.17f,nickel,21);
 for(float k:{-1.f,1.f}){
    block({k*1.104f,0,1.515f},{.198f,.38f,1.955f},.093f,moss);
    rod({.88f*k,0,2.36f},{1.29f*k,0,2.36f},.218f,nickel,32,.064f);
 }
 block({0,0,.632f},{2.354f,.38f,.24f},.115f,moss);
 block({0,0,2.515f},{1.865f,1.396f,3.038f},.6f,steel,6);
 for(int j=0;j<12;j++){
   const float y=1.81f+j*.139f;
   block({0,-.702f,y},{1.28f-j*.002f,.073f,.072f},.034f,black,2);
 }
 block({0,-.754f,2.575f},{.133f,.105f,1.746f},.045f,steel);
 for(int i=0;i<6;i++)block({-.435f+.173f*i,-.696f,1.571f},{.124f,.045f,.104f},.022f,i<(loud?6:2)?amber:plastic,1);
 neck({1.303f,0,.20f});
}
void photo(bool bright){
 Local u({-3.105f,.24f,0},.09f);
 bases({},1.55f);
 rod({0,0,.245f},{0,0,1.389f},1.205f,plastic,72,.162f);
 for(int i=0;i<4;i++)ring({0,0,.561f+i*.177f},Z,1.194f,.036f,nickel);
 ring({0,0,1.342f},Z,1.027f,.109f,orange,80);
 ball({0,0,1.324f},{.97f,.97f,.69f},bright?pale:warm,46);
 for(int i=0;i<13;i++){
    float a=TAU*i/13.f;
    V n={cosf(a),sinf(a),.0f};
    rod(n*1.018f+Z*1.55f,n*1.21f+Z*1.68f,.023f,bright?amber:nickel,9);
 }
 neck({1.469f,0,.195f});
}
void door(bool open){
 Local u({-3.07f,.1f,0},.145f);
 block({0,.06f,.164f},{3.52f,2.111f,.272f},.106f,moss);
 for(float x:{-1.22f,1.22f})block({x,.335f,2.18f},{.288f,.457f,3.89f},.058f,porcelain);
 block({0,.335f,4.05f},{2.73f,.46f,.273f},.053f,porcelain);
 block({1.237f,.078f,3.11f},{.215f,.125f,.51f},.041f,plastic);
 block({1.24f,-.001f,3.12f},{.088f,.058f,.207f},.021f,open?amber:neon);
 for(float z:{.99f,3.36f})rod({-1.091f,.077f,z-.28f},{-1.091f,.077f,z+.28f},.093f,gold,20,.031f);
 {
   Local hinge({-1.06f,.136f,.32f},open?-.837f:0);
   block({1.054f,0,1.789f},{2.10f,.205f,3.55f},.061f,wood);
   for(float z:{.954f,2.481f})block({1.054f,-.107f,z},{1.68f,.074f,1.237f},.031f,ochre);
   block({1.95f,-.154f,2.744f},{.2f,.12f,.42f},.032f,plastic);
   rod({1.768f,-.155f,1.708f},{1.768f,-.323f,1.708f},.12f,brass,24);
   ball({1.768f,-.346f,1.708f},{.138f,.126f,.138f},gold,20);
 }
 neck({1.72f,0,.16f});
}
void motion(bool active){
 Local u({-3.1f,.19f,0},.027f);
 // Fresnel motion dome and a miniature ceramic cat on a demonstration plinth.
 block({0,0,.164f},{4.02f,2.707f,.314f},.147f,warm);
 rod({-1.53f,.342f,.28f},{-1.53f,.342f,1.942f},.141f,nickel);
 block({-1.53f,.342f,2.2f},{.85f,.75f,1.31f},.21f,porcelain,4);
 ball({-1.29f,.045f,2.29f},{.361f,.31f,.361f},bone,12);
 rod({-1.5f,-.024f,1.878f},{-1.5f,-.062f,1.878f},.073f,active?neon:darkLens,24);
 {
  Local cat({active?.052f:.764f,-.17f,.29f},active?-.177f:.066f);
  ball({0,.07f,.972f},{.646f,.689f,.907f},fur,26);
  ball({0,-.387f,.869f},{.50f,.27f,.67f},fur2,24);
  for(float s:{-1.f,1.f}){
    ball({s*.311f,-.437f,.227f},{.25f,.319f,.25f},fur2,18);
    revolve({s*.413f,-.11f,2.25f},unit({s*.31f,0,1}),{{0,.33f},{.31f,.184f},{.605f,.031f},{.619f,0}},fur,26);
  }
  ball({0,-.1f,2.021f},{.847f,.705f,.703f},fur,32);
  for(float s:{-1.f,1.f}){
    ball({s*.146f,-.771f,1.931f},{.182f,.073f,.137f},fur2,16);
    ball({s*.343f,-.746f,2.164f},{.064f,.055f,.088f},black,18);
    ball({s*.34f,-.791f,2.198f},{.022f,.014f,.019f},bone,10);
  }
  ball({0,-.847f,1.995f},{.081f,.048f,.052f},rubber,14);
  cord({{.36f,.281f,.53f},{1.331f,.761f,.292f},{1.33f,.665f,1.426f},{.899f,.257f,1.722f}},.122f,fur,12);
 }
 neck({1.973f,0,.166f});
}

