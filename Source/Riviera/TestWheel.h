#pragma once
#include "DriveModel.h"

namespace Riviera
{
// Automated driver for route tests and native footage. Generates only pedal
// and steering inputs. All forces, limits and timing come from the game.
inline Controls FollowRoad(const CarState& car,double target=29.5,double offset=0.)
{
    const double v=std::max(0.,car.speed);
    const double range=std::max(5.,v*.60);
    const double bend=Yaw(car.s+range)-Yaw(car.s);
    const double aim=bend*.92-car.heading-std::atan2((car.lane-offset),std::max(5.,v*.584))-.56*car.Slip()-.26*car.yawRate;
    for(int d=0;d<=92;d+=4){
        const double s=car.s+d;
        const double curvature=std::abs((Yaw(s+2.)-Yaw(s-2.))*.25);
        const double velocity2=8.7/std::max(.001,curvature);
        target=std::min(target,std::sqrt(velocity2+12.*std::max(0.,d-11.)));
    }
    Controls input;
    input.steering=Clamp(aim*5.88,-1.,1.);
    input.gas=Clamp(.136+(target-v)*.52);
    input.brake=Clamp((v-target-.4)*.48);
    return input;
}
}
