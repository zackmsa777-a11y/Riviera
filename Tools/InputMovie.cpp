#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(int argc,char** argv){
    bool tunnel=argc>1&&argv[1][0]=='t';
    bool crash=argc>1&&!tunnel;
    CarState car;if(tunnel)TunnelGrid(car);
    double peak=0.,maxSlip=0.,vmax=0.,slip2=0.,time=0.;
    std::puts("n,speed,s,lane,heading,slip,turn,gas,brake,hand,camera,rpm,hits,grind,closing,wear,steam,damage,fireCount,drift,bank,orbit,night,rise,roll,pitch,clearance,fl,fr,rl,rr,landings,bend,gear");
    int n=crash?1200:1800;
    for(int f=0;f<n;f++){
        auto take=crash?ImpactDrive(car,f):tunnel?TunnelDrive(car,f):CoastDrive(car,f);
        auto c=take.pedals;
        for(int i=0;i<3;i++)car.Update(c);
        peak=std::max(peak,std::abs(car.lane));maxSlip=std::max(maxSlip,std::abs(car.Slip()));
        if(f>1300)slip2=std::max(slip2,std::abs(car.Slip()));
        if(std::abs(car.Slip())>.182)time+=1./60.;
        vmax=std::max(vmax,car.Kmh());
        printf("%d,%.2f,%.2f,%+.2f,%+.2f,%+.2f,%+.3f,%.2f,%.2f,%d,%d,%.0f,%d,%.3f,%.2f,%.3f,%.2f,%.3f,%d,%.2f,%.2f,%.3f,%d,%.4f,%.4f,%.4f,%.4f,%.3f,%.3f,%.3f,%.3f,%d,%.4f,%d\n",f,car.Kmh(),car.s,car.lane,car.heading*180./Pi,car.Slip()*180./Pi,c.steering,c.gas,c.brake,int(c.hand),take.camera,car.rpm,car.hits,car.grind,car.closing,car.worst,car.steam,car.strain,car.bursts,car.drift,car.bestDrift,take.orbit,int(take.night),
            car.body.rise,car.body.roll,car.body.pitch,
            std::max({car.patches[0].clearance,car.patches[1].clearance,car.patches[2].clearance,car.patches[3].clearance}),
            car.patches[0].normal,car.patches[1].normal,car.patches[2].normal,car.patches[3].normal,car.body.landings,car.body.MaxBend(),car.gear);
    }
    fprintf(stderr,"Peak lane %.3f, max slip %.3f deg, slip2 %.2f, speed %.1f, drift %.2fm sliding %.2fs, hits %d\n",peak,maxSlip*180./Pi,slip2*180./Pi,vmax,car.bestDrift,time,car.hits);
    return crash?car.hits<2:car.hits;
}
