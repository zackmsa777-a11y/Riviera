#include "Footage.h"
#include <cstdio>
#include <algorithm>
#include <vector>
using namespace Riviera;

// Compare candidate steering inputs for a controlled impact test with
// one initial glance, a high-energy compression, a spin and a safe stop.
int main()
{
    struct Run {int start,release,hit1,hit2,landings,contacts;double steering,maxspeed,first,side,second,tilt,end,lane,head,stop,timing;};
    std::vector<Run> best;
    for(int start=76;start<=84;start+=2)
    for(int release=115;release<=119;release++)
    for(int force=545;force<=680;force+=5){
        CarState car;
        int n=0,hit1=-1,hit2=-1;
        double peak=0.,speed=0.,p1=0.,p2=0.,air=0.;
        for(int i=0;i<1200;i++){
            if(i==258&&car.hits!=1)break;
            auto c=ImpactDrive(car,i).pedals;
            if(i<release)c={1.,0.,i<start?0.:-force*.001,false};
            else if(i<119)c=FollowRoad(car,45.2,-2.74);
            for(int q=0;q<3;q++)car.Update(c);
            if(car.hits!=n){
                if(car.hits==1){hit1=i;p1=car.closing;}
                if(car.hits==2){hit2=i;p2=car.closing;speed=car.Kmh();}
                n=car.hits;
            }
            peak=std::max(peak,car.Kmh());
            air=std::max(air,car.body.rise);
        }
        if(n==3&&p2>29&&car.Kmh()<.3&&car.body.landings){
            double angle=car.heading*180./Pi;
            double loss=std::abs(angle-18.)+std::abs(car.lane)*5.+std::abs(hit2-841)*.72+std::abs(p2-34.)*1.7+std::abs(p1-4.8);
            best.push_back({start,release,hit1,hit2,car.body.landings,n,force*.001,peak,p1,speed,p2,air,car.s,car.lane,angle,car.Kmh(),loss});
        }
    }
    std::sort(best.begin(),best.end(),[](auto& a,auto& b){return a.timing<b.timing;});
    printf("Valid drives %d\n",(int)best.size());
    for(size_t i=0;i<best.size()&&i<8;i++){auto& r=best[i];
        printf("%d %d %.3f  f%d %.2f  f%d %.2f V %.1f peak %.1f lift %.3f  end %.2f  y%+.2f yaw%+.2f\n",r.start,r.release,r.steering,r.hit1,r.first,r.hit2,r.second,r.side,r.maxspeed,r.tilt,r.end,r.lane,r.head);
    }
    return best.empty()?1:0;
}

