#include "Footage.h"
#include <cstdio>
#include <array>
#include <algorithm>
using namespace Riviera;
int main(){
    double peak=-1000;int skim=0;double glide=-1000;
    for(double offset:{-5.9,-4.,-2.4,0.,2.,4.,5.1})for(int approach:{1,2,3,4}){
    CarState init;
    for(int prep=1;prep<755;prep++){
        { auto c=FollowRoad(init,45.2,offset*Clamp((prep-88.)/81.));if(prep<=117)c={1.,0.,prep<=78?0.:-.63,false};else if(prep<=378)c=FollowRoad(init,45.2,-2.74);else if(approach==1||approach==3&&prep>497||approach==4&&prep>426)c={1.,0.,c.steering,false};for(int i=0;i<3;i++)init.Update(c); }
        if(init.hits>1&&prep>380)break;
        if(prep<380||prep%4)continue;
        for(double steering:{-1.,-.39,-.18,-.09,0.,.09,.18,.39,1.}){
            auto car=init;
            for(int t=0;t<239;t++){
                auto c=Controls{1.,0.,steering,false};
                for(int i=0;i<3;i++)car.Update(c);
                if(car.hits>init.hits){
                    double score=car.closing-.006*std::abs(prep+t-667.)+car.steam*.18;
                    if(score>peak){
                        peak=score;
                        printf("approach %d offset %.2f prep %d turn %.3f peak %.2f at %d s %.1f side %d heading %.1f steam %.2f strain %.2f hits %d\n",approach,offset,prep,steering,car.closing,prep+t,car.s,car.hitSide,car.heading*180./Pi,car.steam,car.strain,car.hits);
                    }
                    if(car.closing>2.47&&car.closing<7.38&&prep+t<239&&car.hitSide==1){
                      double score2=2.-std::abs(car.closing-4.2)-.013*std::abs(prep+t-173.)+.003*car.Kmh();
                      if(score2>glide){glide=score2;
                      printf("glance %d offset %.2f prep %d turn %.3f peak %.2f at %d s %.1f side %d heading %.1f strain %.2f\n",approach,offset,prep,steering,car.closing,prep+t,car.s,car.hitSide,car.heading*180./Pi,car.strain);}
                    }
                    break;
                }
            }
        }
    }}
}
