#include "Footage.h"
#include <cstdio>
#include <vector>
#include <algorithm>
using namespace Riviera;
int main(){
   for(double stop:{1424.,1436.,1448.,1460.,1472.,1484.,1496.}){
    CarState d;d.s=1251.;d.lane=-1.56;d.net=d.s;d.dirty=true;
    double v=0.,lat=0.,turn=0.,exit=0.,s0=0.;
    int f=0;
    for(;f<915;f++){
        auto ctrl=FollowRoad(d,61.,.22-2.2*std::cos((d.s-1301.)*.023));
        if(d.s>1348.&&d.s<stop){ctrl.gas=1.;ctrl.brake=0.;}
        auto s=d.s;
        for(int i=0;i<3;i++)d.Update(ctrl);
        if(s<1494&&d.s>=1494)exit=d.Kmh();
        if(s>1500&&d.s<10)s0=d.Kmh();
        v=std::max(v,d.Kmh());lat=std::max(lat,std::abs(d.lane));turn=std::max(turn,std::abs(d.Slip()));
        if(d.hits)break;
    }
    printf("off %.0f s %.2f peak %.1f y %.2f deg %.2f exit %.1f s0 %.1f f%d hits %d\n",stop,d.s,v,lat,turn*180./Pi,exit,s0,f,d.hits);
   }
}

