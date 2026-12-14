#include "Footage.h"
#include <cstdio>
#include <algorithm>
#include <vector>
using namespace Riviera;
Controls gas(const CarState& d){
    auto c=FollowRoad(d,61.,.22-2.2*std::cos((d.s-1301.)*.023));
    if(d.s>1348.&&d.s<1474.){c.gas=1.;c.brake=0.;}
    return c;
}
int main(){
    CarState d;d.s=1251.;d.lane=-1.56;d.net=d.s;d.dirty=true;
    struct R{int turn,brake,release,catchFrames;double lane,peak,run,timing,station,loss;};
    std::vector<R> winners;
    for(int frame=0;frame<886;frame++){
        if(frame>=665&&frame%7==0)for(int hand:{0,8,16})for(int duration:{22,29,36,42,48})for(int catchFrames:{0,5,10,15}){
            CarState car=d;double peak=0.,maxY=0.,angle=0.,station=0.;
            for(int f=frame;f<1150;f++){
                auto c=gas(car);
                if(f<frame+hand+duration+catchFrames){
                    bool brake=f>=frame+hand&&f<frame+hand+duration;
                    c={1.,0.,f>=frame+hand+duration?-1.:1.,brake};
                }
                for(int i=0;i<3;i++)car.Update(c);
                if(car.hits)break;
                if(std::abs(car.Slip())>peak){peak=std::abs(car.Slip());station=car.s;}
                maxY=std::max(maxY,std::abs(car.lane));
                if(std::abs(car.Slip())>.29)angle+=1./60.;
            }
            if(car.hits||car.bestDrift<26.||peak*180/Pi>46.||angle<.64||maxY>6.56)continue;
            double loss=std::abs(station-55.)*.125+std::abs(peak*180./Pi-34.)*.41+std::abs(angle-1.69)*3.+maxY*.95-car.bestDrift*.145;
            winners.push_back({frame,frame+hand,frame+hand+duration,catchFrames,maxY,peak*180./Pi,car.bestDrift,angle,station,loss});
        }
        auto c=gas(d);for(int q=0;q<3;q++)d.Update(c);
    }
    printf("%d winning drives\n",int(winners.size()));std::sort(winners.begin(),winners.end(),[](auto a,auto b){return a.loss<b.loss;});
    for(int i=0;i<std::min(8,int(winners.size()));i++){auto x=winners[i];printf("%d %d %d %d  maxy %.2f peak %.2f run %.2f held %.2f station %.2f\n",x.turn,x.brake,x.release,x.catchFrames,x.lane,x.peak,x.run,x.timing,x.station);}
}

