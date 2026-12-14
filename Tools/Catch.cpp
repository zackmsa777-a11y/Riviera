#include "DriveModel.h"
#include <cstdio>
using namespace Riviera;
int main(){
  for(bool assist:{true,false}){
    CarState car;car.assist=assist;
    for(int i=0;i<6*180;i++){
      double t=i/180.;
      Controls c;c.gas=1.;c.steering=t>=1.98&&t<2.85?1.:t>=2.85&&t<3.32?-1.:0.;c.hand=t>=2.35&&t<2.85;
      car.Update(c);
      if(i%18==17){
        auto& f=car.patches[0];auto& r=car.patches[2];
        printf("%d %.1f %.2f %.3f %.2f %.2f %.3f %.2f %.2f %.2f %.2f %.2f %.2f %.2f %.2f %d %.2f %.2f\n",int(assist),double(i+1)/180.,car.Kmh(),car.lane,car.heading*180./Pi,car.Slip()*180./Pi,car.yawRate,car.frontF,car.rearF,car.transferX,car.rack*180./Pi,f.ratio,r.ratio,f.trail,r.trail,car.hits,car.s,car.tyreNoise);
      }
    }
  }
}
