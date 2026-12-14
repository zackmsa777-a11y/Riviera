#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(){
    puts("at,steer,hit,v,s,closing,wear,peakYaw,heading,delta,move,grind,end,finalLane,finalS,finalHeading,hits");
    CarState base;
    for(int f=0;f<580;f++){
        auto c=ImpactDrive(base,f).pedals;
        for(int k=0;k<3;k++)base.Update(c);
    }
    for(int trigger=580;trigger<825;trigger+=4){
        if(base.hits>1)break;
        for(int j=0;j<=40;j++){
            auto car=base;
            double peak=0,hitSpeed=0,heading=0,delta=0,closing=0,move=0,grind=0,station=0;
            int hit=-1,end=1199;
            double steer=j*.05-1.;
            for(int f=trigger;f<1156;f++){
                Controls c;
                if(hit<0)c={1.,0.,steer,false};
                else if(car.speed>1.1)c={0.,.98,Clamp(-.71*car.heading,-1.,1.),false};
                else c.hand=true;
                double before=car.Kmh();
                for(int k=0;k<3;k++)car.Update(c);
                if(car.hits>1&&hit<0){hitSpeed=before;hit=f;station=car.s;closing=car.closing;heading=car.heading;}
                if(hit<0&&f>925)break;
                if(hit<0)continue;
                if(car.Kmh()<.48){end=f;break;}
                peak=std::max(peak,std::abs(car.yawRate));
                delta=std::max(delta,std::abs(Arc(car.heading-heading)));
                move=std::max(move,7.11-std::abs(car.lane));
                grind+=car.grind/60.;
            }
            if(hit>0)printf("%d,%.3f,%d,%.2f,%.2f,%.2f,%.2f,%.3f,%.1f,%.2f,%.3f,%.3f,%d,%.3f,%.1f,%.1f,%d\n",trigger,steer,hit,hitSpeed,station,closing,car.worst,peak,heading*180./Pi,delta*180./Pi,move,grind,end,car.lane,car.s,car.heading*180./Pi,car.hits);
        }
        for(int i=0;i<4;i++){
            auto c=FollowRoad(base,45.2,-2.4);
            c.gas=1.;c.brake=0.;
            for(int k=0;k<3;k++)base.Update(c);
        }
    }
}

