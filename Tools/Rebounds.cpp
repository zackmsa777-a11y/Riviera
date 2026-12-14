#include "Footage.h"
#include <random>
#include <cstdio>
#include <cassert>
using namespace Riviera;
int main(){
    std::mt19937 rng(1627363);
    auto u=[&](){return double(rng())/4294967296.;};
    auto energy=[](const CarState& c){return c.speed*c.speed+c.side*c.side+1.82*c.yawRate*c.yawRate+c.body.VerticalEnergy();};
    constexpr int cases=250000;
    int hit=0,bounces=0,strong=0;
    double maxEnergy=0,minReturn=9e9,maximum=0,totalEnergy=0;
    for(int n=0;n<cases;n++){
        double left=rng()%2?1:-1;
        CarState c;
        c.heading=Pi*(2.*u()-1.);
        c.lane=left*8.;
        c.speed=-18.+134.*u();
        c.side=u()*81.-40.5;
        c.yawRate=u()*11.-5.5;
        c.s=1600.*u();
        double e=energy(c);
        c.Barrier(Step);
        const double retained=energy(c)/e;
        assert(std::isfinite(retained)&&std::abs(c.lane)<=7.111);
        if(retained>1.0000001){printf("Failure energy ratio %.8f at %d\n",retained,n);return 1;}
        maxEnergy=std::max(retained,maxEnergy);
        if(!c.hits)continue;
        ++hit;
        if(c.closing>23.){
            ++strong;
            double v=-(c.speed*std::sin(c.heading)+c.side*std::cos(c.heading))*left;
            if(v>0.)bounces++;
            minReturn=std::min(minReturn,v);
            maximum=std::max(maximum,v);
            totalEnergy+=retained;
        }
        assert(c.dirty&&c.hitSide==left&&c.hitStation>=0.&&c.hitStation<1600.);
        if(n%29==0){
            for(int k=0;k<370;k++){
                c.Update({0.,.62,0.,false});
                assert(std::isfinite(c.s)&&std::isfinite(c.Kmh())&&std::abs(c.lane)<7.111);
            }
            c.Reset(true);
            assert(c.grind==0&&c.releaseTime==0&&c.rotationTime==0&&c.hits==0&&c.steam==0&&c.worst==0&&c.strain==0);
        }
    }
    printf("PASS %d barrier states. %d impacts. Max kinetic energy after/before %.8f. High speed >23m/s normal %d, mean retained %.2f%%, %d with centre moving clear. Outward range %.2f to %.2f m/s.\n",cases,hit,maxEnergy,strong,totalEnergy*100./strong,bounces,minReturn,maximum);
}

