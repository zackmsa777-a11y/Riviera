#include "DriveModel.h"
#include <cstdio>
using namespace Riviera;

// Fixed input, no closed-loop follow. A driver correcting early should
// arrest the rotation and a late correction should build more angle.
int main(){
    for(bool aid:{true,false}){
        for(double hold:{.31,.50,.66,.84}){
            for(double counter:{.47,.069,.0}){
                CarState d;d.assist=aid;double peak=0.,second=0.,offset=0.,side=0.,time=0.,drift=0.;
                double release=2.35+hold;
                for(int i=0;i<900;i++){
                    double s=i/180.;
                    Controls c;c.gas=1.;
                    c.steering=s>=1.98&&s<release?1.:s>=release&&s<release+counter?-1.:0.;
                    c.hand=s>=2.35&&s<release;
                    d.Update(c);
                    if(d.hits)break;
                    peak=std::max(peak,std::abs(d.Slip())*180./Pi);
                    if(s>=3.8)second=std::max(second,std::abs(d.Slip())*180./Pi);
                    if(std::abs(d.Slip())>.19)time+=1./180.;
                    side=std::max(side,std::abs(d.lane));
                    offset=std::abs(d.Slip())*180./Pi;
                    drift=std::max(drift,d.drift);
                }
                std::printf("%d hold %.2f catch %.2f peak%5.1f late%5.1f end%5.1f maxY %.1f drift %4.1f slide%.2fs hits%d\n",aid,hold,counter,peak,second,offset,side,drift,time,d.hits);
            }
        }
    }
}

