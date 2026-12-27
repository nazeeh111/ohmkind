// Two-layer lattice router based on the B maze search. Surface and plated pads are distinct.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <iostream>
#include <map>
#include <queue>
#include <tuple>
#include <utility>
#include <vector>
using namespace std;
int W,H,S;
double h=.3175;
int X(int q){return q%W;} int Y(int q){return q%S/W;} int L(int q){return q/S;}
vector<int> tr,vi;
void mark(int &loc,int net){if(!loc)loc=net;else if(loc!=net)loc=-1;}
void stop(int q,int n,double w,double d,bool circle,bool pad){
  int x=X(q),y=Y(q);
  int b=ceil((max(w,d)/2+.55)/h);
  for(int i=-b;i<=b;i++)for(int j=-b;j<=b;j++){
    int u=x+i,v=y+j;
    if(u<0||u>=W||v<0||v>=H)continue;
    int k=u+v*W;
    double gap=circle?hypot(i,j)*h-w/2:hypot(max(0.,abs(i)*h-w/2),max(0.,abs(j)*h-d/2));
    if(gap<.08+.150-1e-7)mark(tr[k+L(q)*S],n);
    if(gap<.325+.15-1e-7)mark(vi[k],pad?-1:n);
  }
}
int main(){
  cin>>W>>H;S=W*H;tr.resize(2*S);vi.resize(S);
  map<int,vector<int>> terms;
  int n,x,y,kind;double w,d;
  // 0 = surface rectangle, 1 = through-hole, 2 = circular mounting keepout.
  while(cin>>n>>x>>y>>kind>>w>>d){
    int a=x+y*W;
    for(int t=0;t<=(kind?1:0);++t)stop(a+t*S,n,w,d,kind!=0,true);
    if(n>0){terms[n].push_back(a);if(kind==1)vi[a]=-2;}
  }
  for(auto &it:terms){
    n=it.first;auto left=it.second;
    vector<int> tree;
    auto add=[&](int k){tree.push_back(k);if(vi[k%S]==-2)tree.push_back(k%S+(1-L(k))*S);};
    add(left.back());left.pop_back();
    while(!left.empty()){
      vector<unsigned char> goal(2*S,0);
      for(int k:left){goal[k]=1;if(vi[k%S]==-2)goal[k+S]=1;}
      vector<int> score(2*S,10000000),prev(2*S,-1);
      auto estimate=[&](int k){
         int a=10000;for(int tg:left)a=min(a,abs(X(k)-X(tg))+abs(Y(k)-Y(tg)));
         return a*10;
      };
      priority_queue<pair<int,int>> pq;
      for(int t:tree){score[t]=0;pq.push({-estimate(t),t});}
      int found=-1;
      while(!pq.empty()){
        int q=pq.top().second,t=-pq.top().first;pq.pop();
        t-=estimate(q);if(t!=score[q])continue;
        if(goal[q]){found=q;break;}
        for(int z:{q-1,q+1,q-W,q+W,q%S+(1-L(q))*S}){
          if(z<0||z>=2*S||X(z)<3||Y(z)<3||X(z)>W-4||Y(z)>H-4)continue;
          if(tr[z]&&tr[z]!=n)continue;
          bool change=L(q)!=L(z);
          if(change&&vi[z%S]&&vi[z%S]!=n)continue;
          int cost=change?94:10+(prev[q]>=0&&q-prev[q]!=z-q?9:0)+(abs(q-z)==1?L(q):1-L(q));
          if(t+cost<score[z]){score[z]=t+cost;prev[z]=q;pq.push({-score[z]-estimate(z),z});}
        }
      }
      if(found<0){cerr<<n<<"\n";return 2;}
      left.erase(find(left.begin(),left.end(),found%S));
      cout<<n;
      for(int q=found;q>=0;q=prev[q]){
        cout<<" "<<q;add(q);
        stop(q,n,.16,.16,true,false);
        if(prev[q]>=0&&L(prev[q])!=L(q)){
          for(int r:{q%S,q%S+S})stop(r,n,.65,.65,true,true);
          vi[q%S]=-2;
        }
      }
      cout<<"\n";
    }
  }
}
