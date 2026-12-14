#include "TestWheel.h"
#include <cstdio>
#include <cassert>
using namespace Riviera;
int main()
{
    int bad=0;
    for(double aim:{27.,29.5,30.5,31.5,32.5})
    for(int fps:{24,35,60,90}){
        CarState c;
        double sim=0,peak=0.,slip=0.;
        for(int k=0;k<fps*80&&!c.lap;k++)
        {
            auto i=FollowRoad(c,aim);
            sim+=1./fps;
            while(sim>=Step-1.e-9){
                c.Update(i);sim-=Step;
                peak=std::max(peak,std::abs(c.lane));
                slip=std::max(slip,std::abs(c.Slip())*180./Pi);
            }
        }
        std::printf("%4.1f m/s %3d Hz %2d contacts | lateral %4.1f m | slip %4.1f deg | lap %5.2f s\n",aim,fps,c.hits,peak,slip,c.lastLap);
        if(aim==29.5&&(!c.lap||c.hits||peak>6.4))bad++;
    }
    return bad;
}
