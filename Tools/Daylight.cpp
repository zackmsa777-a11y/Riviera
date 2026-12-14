#include "Footage.h"
#include <cstdio>
using namespace Riviera;

int main(){
    CarState d;
    d.s=1251.;d.lane=-1.56;d.net=d.s;d.dirty=true;
    double v=0.,lat=0.,h=0.;
    for(int frame=0;frame<1800;frame++){
        auto ctrl=FollowRoad(d,61.,.22-2.2*std::cos((d.s-1301.)*.023));
        if(d.s>1348.&&d.s<1474.){ctrl.gas=1.;ctrl.brake=0.;}
        for(int i=0;i<3;i++)d.Update(ctrl);
        v=std::max(v,d.Kmh());lat=std::max(lat,std::abs(d.lane));h=std::max(h,std::abs(d.Slip()));
        if(frame%60==0)printf("f%04d s%4.1f up %.2f v%4.1f gear%d gas%.2f brake%.2f turn%.2f slip%+4.1f y%+.2f hits%d\n",frame,d.s,Slope(d.s),d.Kmh(),d.gear,ctrl.gas,ctrl.brake,ctrl.steering,d.Slip()*180./Pi,d.lane,d.hits);
    }
    printf("end %.2f peak speed %.2f and lateral offset %.2f slip %.2f over %d hits\n",d.s,v,lat,h*180./Pi,d.hits);
}

