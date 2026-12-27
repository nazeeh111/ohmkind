// Ohmkind studio. Portable, deterministic CPU renderer for the tabletop instruments.
// C++17 and the platform zlib. Dimensions in design units, not engineering drawings.
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <thread>
#include <utility>
#include <vector>
#include <zlib.h>
using std::abs;
using std::array;
using std::min;
using std::max;
using std::string;
using std::vector;
constexpr float PI=3.141592653589793f, TAU=2*PI;
struct V {
 float x=0,y=0,z=0;
 float at(int i)const{return i==0?x:i==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator-()const{return {-x,-y,-z};}
 V operator*(float m)const{return {x*m,y*m,z*m};}
 V operator/(float m)const{return (*this)*(1/m);}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V& operator+=(V b){x+=b.x;y+=b.y;z+=b.z;return *this;}
};
constexpr V X{1,0,0},Y{0,1,0},Z{0,0,1},white{1,1,1};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
float norm(V q){return sqrtf(dot(q,q));}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V q){return q/max(norm(q),1.e-12f);}
V lerp(V a,V b,float k){return a*(1-k)+b*k;}
float sat(float t){return min(max(t,0.f),1.f);}
V mn(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V mx(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
float linear(int level){float u=level/255.f;return u<.04045f?u/12.92f:powf((u+.055f)/1.055f,2.4f);}
V rgb(uint32_t h){return {linear((h>>16)&255),linear((h>>8)&255),linear(h&255)};}
uint32_t hash32(uint32_t v){v^=v>>16;v*=0x7feb352d;v^=v>>15;v*=0x846ca68b;return v^(v>>16);}
struct Rng{
 uint32_t value;
 float next(){value=hash32(value+0x9e3779b9u);return (value>>8)*5.9604645e-8f;}
 float vary(float a,float b){return a+next()*(b-a);}
};
struct Paint {V albedo;float shine,polish,glow;int emboss;};
vector<Paint> materials;
int mat(uint32_t h,float shine=.11f,float polish=35,float glow=0,int emboss=0){
 materials.push_back({rgb(h),shine,polish,glow,emboss});return int(materials.size())-1;
}
struct Pose{
 V x=X,y=Y,z=Z,p{};
 V normal(V v)const{return x*v.x+y*v.y+z*v.z;}
 V apply(V v)const{return p+normal(v);}
};
Pose pose;
struct Local{
 Pose old;
 Local(V p,float angle=0,V a=Z):old(pose){
    auto roll=[&](V v){return old.normal(v*cosf(angle)+cross(a,v)*sinf(angle)+a*dot(a,v)*(1-cosf(angle)));};
    pose={roll(X),roll(Y),roll(Z),old.apply(p)};
 }
 ~Local(){pose=old;}
};
struct Tri{V a,e,f,na,nb,nc;int material;};
vector<Tri> faces;
void tri(V a,V b,V c,V na,V nb,V nc,int m){
 V e=b-a,f=c-a;
 if(dot(cross(e,f),cross(e,f))<1.e-17f)return;
 faces.push_back({pose.apply(a),pose.normal(e),pose.normal(f),pose.normal(na),pose.normal(nb),pose.normal(nc),m});
}
void tri(V a,V b,V c,int m){V n=unit(cross(b-a,c-a));tri(a,b,c,n,n,n,m);}
void quad(V a,V b,V c,V d,int m){tri(a,b,c,m);tri(c,d,a,m);}
void patch(V a,V b,V c,V d,V na,V nb,V nc,V nd,int m){
 tri(a,b,c,na,nb,nc,m);tri(c,d,a,nc,nd,na,m);
}
void block(V p,V dims,float r,int m,int n=3){
 r=min(r,min({dims.x,dims.y,dims.z})*.499f);
 for(V N:{X,-X,Y,-Y,Z,-Z}){
    V A=abs(N.x)>.5f?Y:X,B=cross(N,A);
    float u=abs(dot(A,dims))*.5f,v=abs(dot(B,dims))*.5f,w=abs(dot(N,dims))*.5f;
    if(r<=0){quad(p+N*w-A*u-B*v,p+N*w+A*u-B*v,p+N*w+A*u+B*v,p+N*w-A*u+B*v,m);continue;}
    auto side=[&](int i,float d){return i<=n?-d+i*r/n:d-(2*n+1-i)*r/n;};
    auto point=[&](int i,int j){
      float a=side(i,u),b=side(j,v);
      float x=std::clamp(a,r-u,u-r),y=std::clamp(b,r-v,v-r);
      V q=unit(N*r+A*(a-x)+B*(b-y));
      return std::make_pair(p+N*(w-r)+A*x+B*y+q*r,q);
    };
    for(int i=0;i<2*n+1;i++)for(int j=0;j<2*n+1;j++){
       auto a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
       patch(a.first,b.first,c.first,d.first,a.second,b.second,c.second,d.second,m);
    }
 }
}
void revolve(V p,V axis,const vector<std::pair<float,float>>& profile,int m,int n=52,int grooves=0,float depth=0){
 V q=unit(axis),x=unit(cross(q,abs(q.x)<.9f?X:Y)),y=cross(q,x);
 for(size_t z=1;z<profile.size();z++){
    auto [a,r]=profile[z-1];auto [b,s]=profile[z];
    for(int i=0;i<n;i++){
       auto dir=[&](int k){return x*cosf(TAU*k/n)+y*sinf(TAU*k/n);};
       auto radius=[&](int k){return (grooves?cosf(grooves*TAU*k/n)*depth:0.f);};
       V left=dir(i),right=dir(i+1);
       V A=p+q*a+left*(r+radius(i)),B=p+q*a+right*(r+radius(i+1));
       V C=p+q*b+right*(s+radius(i+1)),D=p+q*b+left*(s+radius(i));
       V nl=unit(left*(b-a)+q*(r-s)),nr=unit(right*(b-a)+q*(r-s));
       if(grooves)quad(A,B,C,D,m);else patch(A,B,C,D,nl,nr,nr,nl,m);
    }
 }
}
void rod(V a,V b,float r,int m,int steps=16,float bevel=0){
 const float len=norm(b-a);
 if(len<.000001f)return;
 if(bevel>0){
    const float k=min({bevel,len*.45f,r*.85f});
    revolve(a,b-a,{{0,0},{0,r-k},{k*.3f,r-k*.3f},{k,r},{len-k,r},{len-.3f*k,r-k*.3f},{len,r-k},{len,0}},m,steps);
 }else revolve(a,b-a,{{0,0},{0,r},{len,r},{len,0}},m,steps);
}
void ball(V p,V radii,int m,int n=14){
 auto v=[&](int i,int j){float t=TAU*i/n,u=PI*(float(j)/(n/2)-.5f);return V{cosf(t)*cosf(u),sinf(t)*cosf(u),sinf(u)};};
 auto normal=[&](V q){return unit(V{q.x/radii.x,q.y/radii.y,q.z/radii.z});};
 for(int i=0;i<n;i++)for(int j=0;j<n/2;j++){
    V a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);
    patch(p+radii*a,p+radii*b,p+radii*c,p+radii*d,normal(a),normal(b),normal(c),normal(d),m);
 }
}
void ring(V center,V normal,float big,float small,int m,int sides=60){
 vector<std::pair<float,float>> profile;
 for(int i=0;i<=9;i++)profile.emplace_back(small*sinf(TAU*i/9),big+small*cosf(TAU*i/9));
 revolve(center,normal,profile,m,sides);
}
void cord(const vector<V>&pts,float r,int mat,int segments=10){
 V prev=pts.front();
 for(size_t i=0;i+1<pts.size();i+=3){
    const V a=pts[i],b=pts[i+1],c=pts[i+2],d=pts[i+3];
    for(int j=1;j<=segments;j++){
       float u=float(j)/segments,w=1-u;
       V p=a*(w*w*w)+b*(3*w*w*u)+c*(3*u*u*w)+d*(u*u*u);
       rod(prev,p,r,mat,10);if(j<segments||i+4<pts.size())ball(p,white*r,mat,8);
       prev=p;
    }
 }
}
struct Box{
 V lo=white*1e6f,hi=white*-1e6f;
 void grow(V p){lo=mn(lo,p);hi=mx(hi,p);}
 bool hit(V o,V inv,float t)const{
    const V a=(lo-o)*inv,b=(hi-o)*inv,m=mn(a,b),M=mx(a,b);
    return min(t,min(M.z,min(M.x,M.y)))>=max(0.f,max(m.z,max(m.x,m.y)));
 }
};
struct Tree{Box box;int start,count,low,high,split;};
vector<Tree> bvh;
int tree(int a,int b){
 int index=(int)bvh.size();bvh.emplace_back();
 Tree h{};h.start=a;h.count=b-a;
 Box mid;
 for(int i=a;i<b;i++){
    const auto &t=faces[i];
    h.box.grow(t.a);h.box.grow(t.a+t.e);h.box.grow(t.a+t.f);mid.grow(t.a+(t.e+t.f)/3);
 }
 h.box.lo=h.box.lo-white*.00001f;h.box.hi=h.box.hi+white*.00001f;
 if(b-a>7){
    V w=mid.hi-mid.lo;
    int k=w.x>=w.y&&w.x>=w.z?0:w.y>=w.z?1:2;
    int pivot=(a+b)/2;
    std::nth_element(faces.begin()+a,faces.begin()+pivot,faces.begin()+b,[k](const Tri&A,const Tri&B){
       return 3*A.a.at(k)+A.e.at(k)+A.f.at(k)<3*B.a.at(k)+B.e.at(k)+B.f.at(k);
    });
    h.low=tree(a,pivot);h.high=tree(pivot,b);h.count=0;h.split=k;
 }
 bvh[index]=h;return index;
}
struct Intersection{float t,u,v;int j;};
template<bool any>
Intersection trace(V origin,V dir,float distance){
 auto inv=[](float f){return abs(f)<1.e-12f?1.e15f:1.f/f;};
 V q={inv(dir.x),inv(dir.y),inv(dir.z)};
 int todo[80]={0},num=1;
 Intersection hit{distance,0,0,-1};
 while(num){
    const Tree& n=bvh[todo[--num]];
    if(!n.box.hit(origin,q,hit.t))continue;
    if(!n.count){
       bool first=dir.at(n.split)>0;
       todo[num++]=first?n.high:n.low;
       todo[num++]=first?n.low:n.high;
       continue;
    }
    for(int j=n.start;j<n.start+n.count;j++){
       const auto& t=faces[j];
       const V p=cross(dir,t.f);const float det=dot(t.e,p);
       if(abs(det)<1.e-10f)continue;
       V v=origin-t.a;
       float a=dot(v,p)/det;
       if(a<0||a>1)continue;
       V g=cross(v,t.e);
       float b=dot(dir,g)/det;
       if(b<0||a+b>1)continue;
       float z=dot(t.f,g)/det;
       if(z<=.00005f||z>=hit.t)continue;
       hit={z,a,b,j};
       if(any)return hit;
    }
 }
 return hit;
}
constexpr float cosine=0.915659f,sine=.401958f,baseZ=1.89f,span=11.6f;
constexpr V look{0,-cosine,sine},up{0,sine,cosine};
const V key=unit({-3.4f,-4.5f,7.8f});
const V soft=unit({4.8f,3.8f,6.0f});
int floorMaterial=0;
float exposure=1;
struct Pixel{V color;float ao,direct,fill;V dir,shine,side;int id;V normal;};
Pixel light(V o,float u,float v,Rng& rng,int rays){
 auto res=trace<false>(o,-look,70);
 const bool floor=res.j<0;
 V n=Z;
 int m=floorMaterial;
 if(floor)res.t=o.z/sine;
 else{
   const Tri&t=faces[res.j];m=t.material;
   n=unit(t.na*(1-res.u-res.v)+t.nb*res.u+t.nc*res.v);
   if(dot(n,look)<0)n=-n;
 }
 V p=o-look*res.t;
 const auto& paint=materials[m];
 V albedo=paint.albedo;
 if(floor){
    // A seamless paper sweep, with a broad diagonal bank of light.
    float pool=expf(-.018f*p.x*p.x-.022f*p.y*p.y);
    float side=sat(.63f-.043f*p.x+.015f*p.y);
    albedo=lerp(rgb(0x9baea8),rgb(0xe4e6d7),pool*.45f+side*.54f);
    if(paint.emboss==3)albedo=lerp(rgb(0x202d38),rgb(0x506474),.60f*pool+.40f*side);
 }else if(paint.emboss==1){
    albedo=albedo*(1.f+.013f*sinf(p.z*220)+.005f*sinf(95*p.x-52*p.y));
 }
 V p1=p+n*.001f;
 V cross1=unit(cross(n,abs(n.z)>.87f?X:Z)),cross2=cross(n,cross1);
 float ambient=0,shade=0,edge=0;
 float phase=TAU*rng.next();
 const int samples=max(1,rays);
 const float direct=sat(dot(key,n)),rim=sat(dot(soft,n));
 for(int i=0;i<samples;i++){
    const float f=(i+rng.next())/samples,z=sqrtf(f),t=phase+2.39996323f*i;
    float cx=z*cosf(t),cy=z*sinf(t);
    V sun=unit(key+V{cx,cy,0}*.40f);
    if(direct>0&&trace<true>(p1,sun,20).j<0)shade+=1;
    if(rim>0&&trace<true>(p1,unit(soft+V{cy,cx,0}*.45f),18).j<0)edge+=1;
    V dome=cross1*cx+cross2*cy+n*sqrtf(1-f);
    auto occluder=trace<false>(p1,dome,1.65f);
    ambient+=sqrtf(occluder.t/1.65f);
 }
 ambient/=samples;shade/=samples;edge/=samples;
 float specK=powf(sat(dot(n,unit(key+look))),paint.polish);
 float specR=powf(sat(dot(n,unit(soft+look))),paint.polish);
 float fres=powf(1-sat(dot(n,look)),4.0f);
 V lightA=albedo*(.23f+.085f*max(0.f,n.z))+white*(fres*paint.shine*.54f);
 V lamp=(albedo*direct+white*(specK*paint.shine))*V{.73f,.691f,.634f};
 V back=(albedo*rim+white*(specR*paint.shine))*V{.249f,.289f,.316f};
 const float grain=.003f*(rng.next()-.5f);
 if(m==floorMaterial)lightA=lightA+white*grain;
 V shine=albedo*paint.glow;
 return {lightA,ambient,shade,edge,lamp,shine,back,m,n};
}
unsigned char encode(float x){
 x=max(0.f,x*exposure);
 if(x>.84f)x=.84f+.16f*(1-expf(-6.f*(x-.84f)));
 float v=x<=.0031308f?12.92f*x:1.055f*powf(x,1.f/2.4f)-.055f;
 return (unsigned char)std::clamp(int(v*255+.5f),0,255);
}
void word(vector<unsigned char>&out,uint32_t x){for(int i=24;i>=0;i-=8)out.push_back((x>>i)&255);}
void chunk(vector<unsigned char>&out,const string& tag,const vector<unsigned char>&data){
 word(out,data.size());size_t i=out.size();
 out.insert(out.end(),tag.begin(),tag.end());out.insert(out.end(),data.begin(),data.end());
 word(out,crc32(0,out.data()+i,data.size()+4));
}
void png(const string&name,int w,int h,const vector<unsigned char>&data){
 vector<unsigned char> out={137,80,78,71,13,10,26,10},hdr;
 word(hdr,w);word(hdr,h);hdr.insert(hdr.end(),{8,2,0,0,0});
 chunk(out,"IHDR",hdr);
 uLongf n=compressBound(data.size());vector<unsigned char> z(n);
 if(compress2(z.data(),&n,data.data(),data.size(),6)!=Z_OK)throw std::runtime_error("compression");
 z.resize(n);chunk(out,"IDAT",z);chunk(out,"IEND",{});
 std::ofstream f(name,std::ios::binary);f.write((const char*)out.data(),out.size());
 if(!f.good())throw std::runtime_error("write PNG");
}
void render(string name,int width,int height,int rays,int aa,int crop,int workers){
 const auto start=std::chrono::steady_clock::now();
 tree(0,(int)faces.size());
 const int minX=crop>0?width/2:0,w=crop?width/2:width;
 std::cerr<<faces.size()<<" triangles. "<<w<<" x "<<height<<", "<<rays<<" samples x "<<aa<<"².\n";
 const int W=w*aa,H=height*aa;
 vector<Pixel> px((size_t)W*H);
 std::atomic<int> scan(0);
 auto act=[&]{
    while(true){
       int y=scan.fetch_add(1);if(y>=H)break;
       for(int x=0;x<W;x++){
          int realx=x+minX*aa;
          float u=(float(realx+.5f)/(width*aa)-.5f)*span;
          float v=(H*.5f-y-.5f)*span/(width*aa);
          V o=V{u,0,baseZ}+up*v+look*27.f;
          Rng rand{hash32(realx+uint32_t(y)*uint32_t(width*aa))};
          px[y*W+x]=light(o,u,v,rand,rays);
       }
    }
 };
 vector<std::thread> pool;
 for(int i=0;i<workers;i++)pool.emplace_back(act);
 for(auto&t:pool)t.join();
 vector<unsigned char> raw(height*(3*w+1));
 const int radius=rays<3?2:1;
 for(int y=0;y<height;y++)for(int x=0;x<w;x++){
    V value{};
    for(int j=0;j<aa;j++)for(int i=0;i<aa;i++){
       const int u=x*aa+i,v=y*aa+j;
       const auto&b=px[v*W+u];
       float n=0,shade=0,ao=0,side=0;
       for(int l=max(0,v-radius);l<=min(H-1,v+radius);l++)for(int k=max(0,u-radius);k<=min(W-1,u+radius);k++){
          const auto&p=px[l*W+k];
          if(b.id!=p.id||dot(b.normal,p.normal)<.93f)continue;
          float weight=1.f/(1+(k-u)*(k-u)+(l-v)*(l-v));
          n+=weight;shade+=p.direct*weight;ao+=p.ao*weight;side+=p.fill*weight;
       }
       value+=b.color*(ao/max(.01f,n))+b.dir*(shade/max(.01f,n))+b.shine+b.side*(side/max(.01f,n));
    }
    value=value/(aa*aa);
    size_t o=(size_t)y*(w*3+1)+1+3*x;
    raw[o]=encode(value.x);raw[o+1]=encode(value.y);raw[o+2]=encode(value.z);
 }
 png(name,w,height,raw);
 std::cerr<<"Rendered "<<name<<" in "<<std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count()<<" s\n";
}

