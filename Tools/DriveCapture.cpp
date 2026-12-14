#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(){
    CarState car;
    double peak=0.,maxSlip=0.;
    std::puts("frame,kmh,position,lane,bearing,slip,turn,gas,brake,gear,rpm,hits,fires,drift");
    for(int frame=0;frame<1800;frame++){
        auto c=CoastDrive(car,frame).pedals;
        for(int i=0;i<3;i++)car.Update(c);
        peak=std::max(peak,std::abs(car.lane));maxSlip=std::max(maxSlip,std::abs(car.Slip()));
        if(frame%60==0||frame==1799)std::printf("%d,%.1f,%.2f,%+.2f,%+.2f,%+.2f,%+.2f,%.2f,%.2f,%d,%.0f,%d,%d,%.1f\n",frame,car.Kmh(),car.s,car.lane,car.heading*180./Pi,car.Slip()*180./Pi,c.steering,c.gas,c.brake,car.gear,car.rpm,car.hits,car.bursts,car.bestDrift);
    }
    std::printf("Max lane %.3f,Max slip %.3f\n",peak,maxSlip*180./Pi);
    return car.hits;
}

