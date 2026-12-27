// Two-layer grid maze router. Coordinates are multiples of 0.635 mm.
// Obstacles for traces and via centers use separate Euclidean keepouts.
#include <iostream>
#include <vector>
#include <map>
#include <queue>
#include <algorithm>
#include <cmath>
using namespace std;
int W,H,S;
vector<int> tr,vi;
int X(int p){return p%W;}
int Y(int p){return (p%S)/W;}
int L(int p){return p/S;}
void block(vector<int>& grid,int p,int r2,int net){
 for(int dx=-3;dx<=3;dx++)for(int dy=-3;dy<=3;dy++){
   if(dx*dx+dy*dy>r2||X(p)+dx<0||X(p)+dx>=W||Y(p)+dy<0||Y(p)+dy>=H)continue;
   int &v=grid[p+dx+dy*W];if(!v||v==net)v=net;else v=-1;
 }
}
void hole(int p,int n,bool pad){
 for(int z=0;z<2;z++)block(tr,p%S+z*S,pad?3:1,n);
 block(vi,p%S,pad?5:2,-1);
}
int main(){
 cin>>W>>H; S=W*H;tr.resize(S*2);vi.resize(S);
 map<int,vector<int>> pins;
 int n,x,y;
 while(cin>>n>>x>>y){
  pins[n].push_back(y*W+x);hole(y*W+x,n,true);
 }
 for(auto &kv:pins){
  int net=kv.first;auto left=kv.second;
  vector<int> tree={left.back(),left.back()+S};left.pop_back();
  while(!left.empty()){
   vector<int> dist(2*S,10000000),par(2*S,-1);
   priority_queue<pair<int,int>> pq;
   vector<bool> target(S);
   for(int t:left)target[t]=true;
   for(int p:tree){dist[p]=0;pq.push({0,p});}
   int end=-1;
   while(!pq.empty()){
    auto [d,p]=pq.top();pq.pop(); if(-d!=dist[p])continue;
    if(target[p%S]){end=p;break;}
    for(int q:{p-1,p+1,p-W,p+W,p%S+(1-L(p))*S}){
     if(q<0||q>=2*S||X(q)<3||Y(q)<3||X(q)>=W-3||Y(q)>=H-3)continue;
     if(tr[q]!=0&&tr[q]!=net)continue;
     bool via=L(p)!=L(q);if(via&&vi[p%S])continue;
     int cost=via?65:10+(par[p]>=0&&p-par[p]!=q-p?7:0)+(abs(q-p)==1?L(p):1-L(p));
     if(-d+cost<dist[q]){dist[q]=-d+cost;par[q]=p;pq.push({-dist[q],q});}
    }
   }
   if(end<0){cerr<<"unrouted net "<<net<<"\n";return 2;}
   left.erase(find(left.begin(),left.end(),end%S));
   tree.push_back(end%S+(1-L(end))*S);
   cout<<net;
   for(int p=end;p>=0;p=par[p]){
     tree.push_back(p);cout<<" "<<p;
     block(tr,p,0,net);block(vi,p%S,1,-1);
     if(par[p]>=0&&L(p)!=L(par[p]))hole(p,net,false);
   }
   cout<<"\n";
  }
 }
}
