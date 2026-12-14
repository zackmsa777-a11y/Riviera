#pragma once
// The contact solver is in SI units. It has no dependency on render delta or Unreal's unit scale.
#include <array>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include "ChassisResponse.h"

namespace Riviera
{
constexpr double Pi=3.14159265358979323846, Lap=1600., Step=1./180.;
inline double Clamp(double x,double lo=0.,double hi=1.) {return std::min(hi,std::max(lo,x));}
inline double Sign(double v){return double(v>0)-double(v<0);}
inline double Damp(double rate,double dt){return 1.-std::exp(-rate*dt);}
inline double Wrap(double s){return s-std::floor(s/Lap)*Lap;}
inline double Arc(double v){return std::atan2(std::sin(v),std::cos(v));}
inline double Yaw(double s)
{
    return s*(Pi/800.)-.17*std::sin(s*(Pi/100.))+.263*(1.-std::cos(s*(Pi/200.)))+.076*(1.-std::cos(s*(Pi/50.)));
}
// The verge placement pass and the roller both read these crest dimensions.
constexpr double CrestRise=1.276;
constexpr double CrestRadius=24.07;
inline double Crest(double station)
{
    const double s=station>Lap*.5?station-Lap:station;
    const double q=Clamp((86.-std::abs(s))/27.);
    return CrestRise*std::exp(-s*s/(CrestRadius*CrestRadius))*q*q*(3.-2.*q);
}
inline double Slope(double s)
{
    double crest=(s<88.||s>Lap-88.)?.5*(Crest(s+1.)-Crest(s-1.)):0.;
    return crest+5.*(Pi/400.)*std::cos(s*(Pi/400.)-.44)+1.15*(Pi/200.)*std::cos(s*(Pi/200.)+.5)
        +.53*(Pi/100.)*std::cos(s*(Pi/100.)+2.)-.16*(Pi/50.)*std::sin(s*(Pi/50.));
}
struct Controls
{
    double gas=0,brake=0,steering=0;
    bool hand=false;
};
struct Contact
{
    double axle,edge;
    double wear=0,flat=0,spin=0,compression=0,dampingVelocity=0,sag=0;
    double load=0,slip=0,force=0,capacity=0,drive=0;
    double wheelRate=0,ratio=0,level=0,trail=0,ground=0,turn=0,grip=0;
    double grit=0,crown=0,drum=0,torque=0;
    double normal=1.,clearance=0.;
    bool synchronized=false;
    double Radius() const {return (axle>0?.351:.359)-.021*flat;}
};
struct CarState
{
    std::array<Contact,4> patches{{{1,-1},{1,1},{-1,-1},{-1,1}}};
    ChassisResponse body;
    double s=0, lane=0, heading=0, speed=0, side=0, yawRate=0;
    double steer=0,rack=0,hand=0,lock=0,brake=0,hold=0,shift=0,slide=0;
    double pitch=0,roll=0,rpm=890,frontF=0,rearF=0,throttle=0,boost=0,tyreNoise=0;
    double overrun=0,flame=0,fireAge=1,cooldown=0,limiter=0,revTime=0;
    double hitTime=5,hitLevel=0,closing=0,where=0,hitR=0,cut=0,grind=0,wall=0,steam=0,leakSide=0;
    double releaseTime=0,rotationTime=0,hitStation=0,railLoad=0,contactS=0,contactV=0;
    double transferX=0,transferY=0,meanSlip=0,launchSlip=0;
    double strain=0,limp=0,alignment=0,worst=0,crush[2][3]{};
    double net=0,lapTime=0,bestLap=0,lastLap=0,drift=0,driftTime=0,driftPeak=0,bestDrift=0,driftGrace=0;
    double settle=0.;bool recovering=false;
    int gear=0,selected=1,hits=0,bursts=0,lap=0,hitSide=0;
    bool manual=false,assist=true,parked=false,dirty=false,lastDirty=false,sliding=false,outLap=false;
    static constexpr double Ratios[8]={0,22,35,49,65,82,100,116};

    double Kmh() const {return std::hypot(speed,side)*3.6;}
    double Slip() const {return std::atan2(side,std::max(1.,std::abs(speed)));}
    double Power(double v) const {return (1.-.336*strain)*(1.-.73*limp)*(limp>0?Clamp((51.-40.*limp-v)*.22):1.);}
    void Reset(bool rejoin)
    {
        CarState fresh;
        fresh.manual=manual;fresh.assist=assist;fresh.bestDrift=bestDrift;fresh.bestLap=bestLap;
        if(rejoin){fresh.s=s;fresh.outLap=outLap;fresh.net=net;fresh.lap=lap;fresh.lapTime=lapTime;fresh.dirty=true;}
        *this=fresh;
    }
    void Select(int add)
    {
        if(!manual||speed<-.1||shift>0)return;
        int next=std::clamp(selected+add,1,7);
        double required=std::abs(speed)*7900/Ratios[next];
        if(next==selected||required>7920||(add>0&&required<966))return;
        selected=next;shift=.088;
    }
    void Damage(double severity,double rx,double lx,double sinAngle,double scrub)
    {
        double pressure=1.-std::exp(-.045*std::max(0.,severity-1.35));
        double broad=Clamp(1.-std::abs(rx)*1.15),sideHit=Clamp(1.-std::abs(sinAngle)*6.);
        int which=rx>0?1:0,zone=lx>=0?0:2;
        auto dent=[](double& value,double impulse,double friction)
        {value=Clamp(value+(1.-value)*impulse+std::max(0.,1.-value/.42)*friction);};
        dent(crush[which][zone],pressure,scrub*.53);
        dent(crush[1-which][zone],pressure*broad,0);
        dent(crush[which][1],pressure*(1.-broad)*(.26+.51*sideHit),scrub);
        if(sideHit>.57)dent(crush[which][2-zone],pressure*sideHit*.65,scrub*.61);
        if(severity<=1.32)return;
        double shock=1.-std::exp(-std::max(0.,severity-12.5)*.047);
        strain+=shock*(1.-strain);limp=Clamp((strain-.702)*3.35);
        alignment=Clamp(alignment+shock*rx*(lx>0?1.:.35),-1,1);
        double intrusion=1.-std::exp(-std::max(0.,severity-15.8)*.056);
        for(auto& h:patches)
        {
            double portion=(h.axle*lx>0?1.:sideHit*.91)*(h.edge*rx>=0?1.:broad);
            h.dampingVelocity=Clamp(h.dampingVelocity+Clamp((severity-1.32)*.058)*(portion*1.91-.42),-1.18,2.32);
            h.wear+=(1.-h.wear)*intrusion*portion;
            worst=std::max(worst,h.wear);
            h.force*=.35;
        }
        if(lx>.64&&severity>23.&&Clamp((severity-23.)/17.)>steam){steam=Clamp((severity-23.)/17.);leakSide=rx;}
    }
    // An elongated rounded body contacts the barrier at one or both ends. Apply friction
    // at the actual contact point so a glancing impact produces yaw without adding energy.
    void Barrier(double dt)
    {
        using namespace std;
        wall=max(0.,wall-1.35*dt);hitTime+=dt;grind*=exp(-12.*dt);hitLevel*=exp(-7.4*dt);
        releaseTime=max(0.,releaseTime-dt);rotationTime=max(0.,rotationTime-dt);
        railLoad*=exp(-dt*24.);contactV*=exp(-dt*13.);
        if(abs(lane)<5.68)return;
        double e=Sign(lane),sn=sin(heading),cs=cos(heading);
        constexpr double half=1.34,rx=1.035,rz=.911,I=1.82;
        const double envelope=hypot(rx*cs,rz*sn);
        const double reach=(sn*e>=0.?half:-half)+e*rz*rz*sn/envelope;
        const double whereAlong=reach*cs-e*rx*rx*cs*sn/envelope;
        const double recess=body.Recess(Wrap(s+whereAlong),int(e));
        // Even with the upper steel displaced, the lower running surface
        // is stopped by the concrete curb. A hard corner gains extra travel.
        const double limit=min(7.11,8.145+recess-envelope-half*abs(sn));
        if(abs(lane)<limit)return;
        lane=limit*e;
        double r=e*rx*rx*cs/envelope,l=e*rz*rz*sn/envelope;
        double normal=speed*sn+side*cs,tangent=speed*cs-side*sn;
        const double arriving=normal*normal+tangent*tangent+I*yawRate*yawRate;
        double edgeSpeed=abs(tangent),lead=sn*e>=0?1.:-1.,peak=0,lever=0,total=0;
        for(int pass=0;pass<2;pass++)for(int j=0;j<2;j++)
        {
            double longitudinal=l+(j?-lead:lead)*half;
            double cross=r*cs+longitudinal*sn,along=longitudinal*cs-r*sn;
            if(j&&abs(lane)+e*cross<8.142+body.Recess(Wrap(s+along),int(e)))continue;
            double approach=e*(normal+along*yawRate);
            if(approach<=0)continue;
            double slip=tangent-cross*yawRate;
            double high=Clamp((approach-7.)/14.);
            const double initialEnergy=normal*normal+tangent*tangent+I*yawRate*yawRate;
            const double hardReturn=(e>0?.263:.244)/(1.+max(0.,approach-32.)*.0067);
            double restitution=pass==0?((1.-high)*(e>0?.225:.14)*Clamp((approach-.5)/3.)/(1.+approach*.036)+high*hardReturn):0.;
            double mu=(e>0?.24:.40)*Clamp(abs(slip)*.8)*(1.-.174*high);
            double coupling=Clamp(mu*Sign(slip)*e*along*cross/I,-.4,.4);
            double jn=(1.+restitution)*approach/(1.+along*along/I-coupling);
            double jt=Clamp(-(slip+cross*e*along*jn/I)/(1.+cross*cross/I),-jn*mu,jn*mu);
            // Once the shell buckles the instantaneous centre of pressure
            // moves. Project both impulses again at the angular limit.
            // This satisfies the separation speed at the contact corner
            // instead of discarding its impulse at high closing speed.
            const double cap=4.2+high*(.54+1.07*abs(sn));
            double spin=yawRate-(e*along*jn+cross*jt)/I;
            if(abs(spin)>cap){
                spin=Clamp(spin,-cap,cap);
                jn=max(0.,(1.+restitution)*approach+e*along*(spin-yawRate));
                jt=Clamp(cross*spin-tangent,-jn*mu,jn*mu);
            }
            normal-=e*jn;tangent+=jt;yawRate=spin;
            const double energy=normal*normal+tangent*tangent+I*yawRate*yawRate;
            if(energy>initialEnergy&&energy>1.e-9){
                const double ratio=sqrt(initialEnergy/energy);
                normal*=ratio;tangent*=ratio;yawRate*=ratio;
            }
            total+=jn;
            const double station=Wrap(s+along);
            if(approach>peak||total==jn){contactS=station;contactV=slip;}
            if(approach>peak){peak=approach;lever=longitudinal;}
        }
        wall=min(.72,wall+2.35*dt);
        tangent*=exp(-dt*((e>0?.16:.21)+Clamp((wall-.045)*4)*(e>0?.39:.47)));
        if(wall>.18&&edgeSpeed>2)dirty=true;
        speed=tangent*cs+normal*sn;side=normal*cs-tangent*sn;
        grind=max(grind,Clamp((edgeSpeed-1.)/15.)*(.32+.68*Clamp(total/(dt*10.))));
        double force=Clamp((peak-.85)/13.5);
        bool strike=peak>1.32&&(hitTime>.094||force>hitLevel+.22);
        if(strike)
        {
            dirty=true;hits++;hitTime=0;hitSide=int(e);hitLevel=force;where=lever;hitR=r;closing=peak;
            cut=max(cut,min(.84,.058+peak*.031));
            hitStation=contactS;
            double dissipated=max(0.,arriving-(speed*speed+side*side+I*yawRate*yawRate));
            body.Strike(peak,lever,r,dissipated,int(e),hitStation,contactV);
            // Give the bent suspension and rolling contact time to settle
            // before the driver's optional yaw assist ramps back in.
            const double strong=Clamp((peak-7.5)/26.);
            releaseTime=max(releaseTime,strong*(.53+.42*strong));
            rotationTime=max(rotationTime,strong*(.31+.384*strong));
            frontF*=.35;rearF*=.35;slide*=.48;
            // A collision ends the current drift chain immediately.
            if(peak>3.){recovering=true;settle=0.;sliding=false;drift=driftTime=driftPeak=driftGrace=0.;}
        }
        railLoad=max(railLoad,Clamp(total/(dt*19.)));
        Damage(strike?peak:0.,r,lever,sn,grind*dt*.31);
    }
    void Update(const Controls& c,double dt=Step);
};
}
