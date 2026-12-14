#include "Footage.h"
#include <cstdio>
#include <array>
#include <algorithm>
using namespace Riviera;
int main(){
    for(double accel:{.0,1.}){
    CarState init;
    double peak=-1000;
    for(int prep=1;prep<667;prep++){
        { auto c=FollowRoad(init,45.2);if(accel>.5)c={1.,0.,c.steering,false};for(int i=0;i<3;i++)init.Update(c); }
        if(init.hits)break;
        if(prep<81||prep%3)continue;
        for(double steering:{-1.,-.6667,-.4,-.21,-.1,0.,.1,.21,.4,.6667,1.}){
            auto car=init;double b=0.;
            for(int t=0;t<230;t++){
                auto c=Controls{1.,0.,steering,false};
                for(int i=0;i<3;i++)car.Update(c);
                if(car.hits>0){
                    const double score=car.closing-.011*std::abs(prep+t-300.)+car.steam*.1;
                    if(score>peak){
                        peak=score;
                        printf("gas=%.0f prep %d turn %.3f peak %.2f at %d s %.1f side %d heading %.1f steam %.2f strain %.2f\n",accel,prep,steering,car.closing,prep+t,car.s,car.hitSide,car.heading*180./Pi,car.steam,car.strain);
                    }
                    break;
                }
            }
        }
    }}
}
