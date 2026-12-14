#pragma once
#include "TestWheel.h"

namespace Riviera
{
struct DirectorInput
{
    Controls pedals{};
    int camera=0;
    bool night=false;
    bool rear=false;
    double orbit=0.,pitch=0.;
};
inline double Pan(double x){x=Clamp(x);return x*x*(3.-2.*x);}
// One continuous drive. The camera orbit uses the same orbit limits as the
// right stick. Position, speed and orientation come from the tyre solver.
inline DirectorInput CoastDrive(const CarState& car,int frame)
{
    DirectorInput d;
    auto& c=d.pedals;
    int launch=87,k=frame-launch;
    if(k<0){c.gas=frame>=10&&frame<71;c.hand=true;}
    else if(k<232){
        c.gas=1.;
        c.hand=k>=186&&k<218;
        c.steering=k>=151&&k<218?1.:k>=218?-1.:0.;
    }else{
        const double bend=Pan((frame-413)/116.)*(1.-Pan((frame-758)/113.));
        c=FollowRoad(car,45.2-7.9*bend,(.94-.66*bend)*std::sin(car.s*.024));
    }
    if(frame>=1410&&frame<1478){
        c.hand=frame>=1434&&frame<1474;
        c.steering=frame<1474?1.:-1.;
        c.gas=1.;c.brake=0.;
    }
    if(frame>=413&&frame<703){
        double t=Pan((frame-413)/263.);
        d.orbit=-t*2.846;
        d.pitch=-.646*Pan(t*2.63);
    }
    d.camera=frame<703?0:frame<1128?3:0;
    d.night=frame>=973;
    return d;
}
inline void TunnelGrid(CarState& car)
{
    // The approach to the gallery is a partial lap. Cross the flag to start
    // the timer. The demonstration uses the normal throttle and steering.
    car.s=1251.;car.lane=-1.56;car.net=car.s;car.outLap=true;car.dirty=true;
}
inline DirectorInput TunnelDrive(const CarState& car,int frame)
{
    DirectorInput d;
    auto& c=d.pedals;
    c=FollowRoad(car,61.,.22-2.2*std::cos((car.s-1301.)*.023));
    if(car.s>1348.&&car.s<1474.){c.gas=1.;c.brake=0.;}
    if(frame>=735&&frame<802)c={1.,0.,frame>=787?-1.:1.,frame>=751&&frame<787};
    return d;
}
// A grazing contact, a recovery under power, then a heavy barrier strike
// on the next bend. No external impulses, resets or position adjustments.
inline DirectorInput ImpactDrive(const CarState& car,int frame)
{
    DirectorInput d;
    auto& c=d.pedals;
    if(frame<119)c={1.,0.,frame<78?0.:-.555,false};
    else if(frame<378)c=FollowRoad(car,45.2,-2.74);
    else if(frame<712){
        c=FollowRoad(car,45.2,-2.4);
        if(frame>=497)c={1.,0.,c.steering,false};
    }else if(car.hits<2){
        // A missed braking point and hard handbrake leave the nose
        // sliding obliquely across the bend. Release on contact.
        c=frame<771?Controls{1.,0.,.42,false}:Controls{1.,0.,-1.,true};
    }
    else if(car.speed>1.1)c={0.,.98,Clamp(-.71*car.heading,-1.,1.),false};
    else c.hand=true;
    d.camera=frame>=375&&frame<644?3:frame>=644&&frame<995?1:0;
    if(frame>=1007){
        double t=Pan((frame-1007)/153.);
        d.orbit=2.803*t;d.pitch=-.281*t;
    }
    return d;
}
}
