#include "DriverFeedback.h"
#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(){
    int bad=0;
    for(bool menu:{false,true})for(int i=0;i<Menu::Size(menu);i++){
        int a=Menu::Item(i,menu);
        if(Menu::StepBy(Menu::StepBy(a,1,menu),-1,menu)!=a||Menu::StepBy(Menu::StepBy(a,-1,menu),1,menu)!=a)++bad;
    }
    double maxSlip=0.,maxBang=0.,idle=0.,maxShip=0.,maxFlare=0.;
    int frames=0;
    for(int scene=0;scene<3;scene++){
        FeedbackState full,half,off,paused;
        CarState car;
        if(scene==2)TunnelGrid(car);
        for(int i=0;i<(scene==1?1200:1800);i++){
            auto frame=scene==0?CoastDrive(car,i):scene==1?ImpactDrive(car,i):TunnelDrive(car,i);
            for(int t=0;t<3;t++)car.Update(frame.pedals);
            full.Update(car,1./60.,2,true);
            half.Update(car,1./60.,1,true);
            off=full;off.Update(car,1./60.,0,true);
            paused=full;paused.Update(car,1./60.,2,false);
            if(off.bass+off.buzz+paused.bass+paused.buzz>0.)bad++;
            if(!(full.bass>=0.&&full.bass<=1.&&full.buzz>=0.&&full.buzz<=1.))bad++;
            if(half.bass>full.bass+.025||half.buzz>full.buzz+.025)bad++;
            if(scene==0&&i<10)idle=std::max(idle,full.bass+full.buzz);
            if(car.sliding)maxSlip=std::max(maxSlip,full.buzz);
            if(car.hitTime<.149)maxBang=std::max(maxBang,full.bass);
            if(car.fireAge<.06&&car.parked)maxFlare=std::max(maxFlare,full.bass);
            if(car.shift>.01)maxShip=std::max(maxShip,full.bass);
            frames++;
        }
    }
    if(idle>.001||maxSlip<.19||maxBang<.62||maxShip<.15||maxFlare<.07)bad++;
    std::printf("%s | %d live frames | idle %.3f shift %.3f rev-limiter %.3f slide %.3f impact %.3f | %d errors\n",bad?"FAIL":"PASS",frames,idle,maxShip,maxFlare,maxSlip,maxBang,bad);
    return bad!=0;
}
