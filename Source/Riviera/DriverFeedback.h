#pragma once
#include "DriveModel.h"

namespace Riviera
{
// The low-frequency motor carries weight and the high-frequency motor
// communicates a loss of grip. Keep constant-speed driving nearly quiet.
struct FeedbackState
{
    double bass=0.,buzz=0.;
    void Update(const CarState& c,double dt,int amount,bool active)
    {
        using namespace std;
        if(!active||amount<1){bass=buzz=0.;return;}
        double strength=amount==2?1.:.48;
        double slip=0.,gravel=0.,damage=0.;
        for(const auto& t:c.patches)
        {
            const double load=Clamp(t.normal)*Clamp(t.load*5.);
            const double scuff=Clamp((abs(t.slip)-.079)*3.5+max(0.,abs(t.ratio)-.13)*2.37);
            slip=max(slip,scuff*load);
            gravel=max(gravel,load*t.grit);
            damage=max(damage,load*t.flat*pow(.5+.5*cos(t.spin),4.));
        }
        const double motion=Clamp((c.Kmh()-3.)/26.);
        const double torque=c.throttle*Clamp((c.rpm-2340.)/5060.)*(.35+.65*c.boost);
        const double bang=Clamp((c.closing-.51)*.063+.18)*exp(-c.hitTime*9.7);
        const double flare=c.flame*exp(-c.fireAge*23.);
        const double ground=c.body.landings?Clamp(c.body.arrival/2.2)*exp(-c.body.lastLanding*16.):0.;
        const double shift=c.shift>0.?Clamp(c.shift*23.)*motion:0.;
        const double texture=.57+.22*sin(c.s*1.3)+.21*sin(c.s*2.7+.74);
        const double absPulse=c.brake*Clamp((c.meanSlip-.049)*14.)*(.53+.47*cos(c.lapTime*79.2));
        double heavy=torque*.116+flare*.19+shift*.234+motion*(gravel*.243*texture+slip*.185+damage*.161);
        double fine=motion*(slip*(.254+texture*.16)+gravel*.314*texture+.251*absPulse)+flare*.079;
        heavy+=bang*1.13+ground*.547+c.grind*.279;
        fine+=bang*.691+c.grind*(.374+.224*texture);
        bass+=(Clamp(heavy)*strength-bass)*Damp(heavy>bass?103.:21.,dt);
        buzz+=(Clamp(fine)*strength-buzz)*Damp(fine>buzz?81.:24.,dt);
        if(bass<.011)bass=0.;
        if(buzz<.011)buzz=0.;
    }
};

namespace Menu
{
    constexpr double Top=202.,Pitch=52.;
    constexpr int Count=14,SettingCount=10,Quit=13;
    inline int Size(bool intro){return intro?SettingCount+1:Count;}
    inline int Item(int row,bool intro){return intro&&row==SettingCount?Quit:row;}
    inline int StepBy(int row,int way,bool intro)
    {
        int count=Size(intro),place=intro&&row==Quit?SettingCount:row;
        return Item((place+count+way)%count,intro);
    }
}
}
