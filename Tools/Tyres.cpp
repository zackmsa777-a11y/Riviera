#include "DriveModel.h"
#include <cstdio>
#include <cassert>
#include <random>
#include <algorithm>
using namespace Riviera;
double maximumUse=0.,minLoad=1.,maxGap=0.;
int contactCount=0,unloaded=0;
bool verify(const CarState& c){
    double load=0.;
    for(auto &w:c.patches){
        double value=std::hypot(w.drive,w.force);
        if(!std::isfinite(value+w.wheelRate+w.level+w.trail+w.spin+w.ratio+w.grip+w.turn))return false;
        // Sound and deposited rubber include a load gain of up to 1.28.
        if(w.level<0.||w.trail<0.||w.level>1.28001||w.trail>1.28001)return false;
        if(w.grip<0||value>w.grip+.00002||w.load<0||!std::isfinite(w.normal+w.clearance))return false;
        if(w.normal==0.){if(w.grip!=0.||value>1.e-8)return false;++unloaded;}
        else{if(w.grip<=0.||w.clearance>0.)return false;
            maximumUse=std::max(maximumUse,value/w.grip);}
        minLoad=std::min(minLoad,w.load);
        load+=w.load;contactCount++;
    }
    return std::abs(load-1.)<.000001;
}
int main(){
    setvbuf(stdout,nullptr,_IONBF,0);
    int fails=0;
    auto test=[&](bool cond,const char *msg){std::printf("%s %s\n",cond?"PASS":"FAIL",msg);if(!cond)fails++;};
    CarState car;
    double take=0.,marked=0.,high=0.;
    for(int i=0;i<1300;i++){
        car.Update({1,0,0,false});
        assert(verify(car));
        if(!take&&car.Kmh()>=100)take=(i+1)*Step;
        for(auto& w:car.patches){
            marked=std::max(marked,w.trail);high=std::max(high,std::abs(w.ratio));
        }
        if(take)break;
    }
    std::printf("assisted launch 0-100 = %.3f s | maximum longitudinal tyre slip %.3f | peak rubber trail %.3f\n",take,high,marked);
    test(take>1.8&&take<4.8&&car.hits==0,"launch under its own torque");
    test(marked<.216,"no false drift smoke during assisted straight launch");
    double maxLock=0.,minSpeed=1.e6,minRot=1.e6,maxFront=0.,maxRear=0.;
    CarState stop;stop.speed=100/3.6;
    double dist=0.,braking=0.;
    for(int k=0;k<1100&&stop.speed>.104;k++){
        double before=stop.speed;
        stop.Update({0,1,0,false});braking+=Step;
        dist+=(before+stop.speed)*.5*Step;
        assert(verify(stop));
        for(auto& h:stop.patches)if(h.ground>5.){
            minSpeed=std::min(minSpeed,h.ground);
            minRot=std::min(minRot,h.wheelRate*h.Radius());
            maxLock=std::max(maxLock,-h.ratio);
        }
    }
    printf("service brake 100-0 = %.3f s | %.2f m | peak slip %.2f | slowest rim at %.2f m/s ground = %.2f m/s\n",braking,dist,maxLock,minSpeed,minRot);
    test(stop.speed<=.105&&dist>23.&&dist<48.&&minRot>0.&&maxLock<.48,"service braking and anti-lock control");
    CarState lock;lock.speed=25.;
    double loaded=0.,free=0.,lockMark=0.,diff=0.;
    for(int i=0;i<126;i++){
        lock.Update({0.,0.,.52,true});assert(verify(lock));
        if(i>43)for(auto& h:lock.patches){
            if(h.axle<0){loaded=std::max(loaded,std::abs(h.wheelRate));lockMark=std::max(lockMark,h.trail);}
            else free=std::max(free,std::abs(h.wheelRate)*h.Radius());
        }
        diff=std::max(diff,std::abs(lock.patches[0].wheelRate-lock.patches[1].wheelRate));
    }
    printf("handbrake | locked rear %.3f rad/s | driven front %.3f m/s | lateral wheel-speed difference %.3f rad/s | mark %.3f\n",loaded,free,diff,lockMark);
    test(loaded<.01&&free>8.&&lockMark>.23,"rear lock does not lock front wheels");
    test(diff>.38,"independent inner and outer wheel speeds");
    CarState outside;outside.speed=18;outside.lane=6.44;
    for(int i=0;i<9;i++) outside.Update({.55,0.,.14,false});
    test(outside.patches[1].grit>.27&&outside.patches[3].grit>.27&&outside.patches[0].grit==0&&outside.patches[2].grit==0,"shoulder fraction at each contact");
    printf("shoulder fraction front L %.2f R %.2f rear L %.2f R %.2f\n",outside.patches[0].grit,outside.patches[1].grit,outside.patches[2].grit,outside.patches[3].grit);
    CarState random;std::mt19937 rng(703);Controls input;
    for(int i=0;i<360000;i++){
        if(i%37==0)input={double(rng()%96)/95.,rng()%7==0?1.:0.,double(int(rng()%21)-10)/10.,rng()%7==0};
        if(i%891==0){random.Reset(false);random.speed=double(int(rng()%130)-18);random.s=double(rng()%1600);random.assist=bool(rng()&1);}
        random.Update(input);
        assert(verify(random));
    }
    printf("%d unloaded tyre evaluations returned zero grip and zero force.\n",unloaded);
    printf("PASS %d tyre contact evaluations | peak resultant / grip %.6f | smallest load fraction %.4f\n",contactCount,maximumUse,minLoad);
    return fails;
}
