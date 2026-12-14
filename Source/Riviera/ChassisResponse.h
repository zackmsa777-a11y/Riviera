#pragma once
#include <algorithm>
#include <array>
#include <cmath>

// Additional degrees of freedom during contact with the roadside.
// All lengths are in metres. Angular rates are in radians per second.
namespace Riviera
{
struct RailPanel
{
    double at=0.,deformation=0.,rest=0.,velocity=0.,stretch=0.;
    int edge=0;
    double AtHeight(double station,int side) const
    {
        if(edge!=side||deformation<.001)return 0.;
        // The concrete footing remains where it was at wheel height. The
        // softer rail yields above it in approximately a 2 to 4 m radius.
        double x=std::abs(station-at);
        x=std::min(x,1600.-x);
        const double span=1.17+3.56*deformation;
        double u=std::clamp((x/span-.071)/.929,0.,1.);
        return deformation*(1.-u*u*(3.-2.*u))*(side>0?.398:.287);
    }
};

struct ChassisResponse
{
    double rise=0.,roll=0.,pitch=0.,vz=0.,wr=0.,wp=0.,arrival=0.,flight=0.;
    double lastLanding=0.,sleep=0.;
    bool active=false;
    int landings=0;
    std::array<RailPanel,4> rail{};
    double Recess(double station,int side) const
    {
        double d=0.;
        for(const auto& p:rail)d=std::max(d,p.AtHeight(station,side));
        return d;
    }
    double MaxBend()const
    {
        double d=0.;
        for(const auto& p:rail)d=std::max(d,p.deformation);
        return d;
    }
    double VerticalEnergy()const{return vz*vz+.49*wr*wr+1.36*wp*wp;}
    void Strike(double speed,double along,double cross,double shed,int side,double station,double slide)
    {
        using namespace std;
        // The right edge near the start is bare limestone. Other sections
        // are corrugated steel or a railing on a stone footing.
        const bool rock=side>0&&(station<92.||station>1516.);
        if(speed>2.7&&!rock){
            RailPanel* slot=&rail[0];
            for(auto& p:rail){
                if(p.AtHeight(station,side)>.015){slot=&p;break;}
                if(p.rest<slot->rest)slot=&p;
            }
            double yield=clamp((speed-2.68)*.0205,0.,side>0?.653:.61);
            if(yield>slot->rest){
                slot->at=station;slot->edge=side;slot->rest=yield;
                slot->stretch=.486*clamp(slide/23.,-1.,1.)*side;
                slot->deformation=yield*.409;
                slot->velocity=yield*42.7;
            }
        }
        if(speed<10.2||shed<1.)return;
        // Reserve some of the collision's lost planar kinetic energy for a
        // kerb strike and pitching moment. A shallow brush cannot launch it.
        const double push=min({(speed-10.2)*.078,2.066,.119*sqrt(shed)});
        const double z=vz+push*(rock?.718:.958);
        const double p=wp+push*clamp(along/1.51,-1.,1.)*.231;
        const double r=wr+push*clamp(cross*1.12,-1.,1.)*.296;
        const double request=z*z+.49*r*r+1.36*p*p;
        const double gain=min(1.,sqrt((VerticalEnergy()+.024*shed)/max(1.e-8,request)));
        vz=clamp(z*gain,-2.7,2.57);wr=clamp(r*gain,-1.18,1.18);wp=clamp(p*gain,-.91,.91);
        active=true;sleep=0.;
    }

    template<typename Wheels> void Advance(double dt,Wheels& hubs)
    {
        using namespace std;
        for(auto& p:rail){
            if(p.rest<=0.||(!p.velocity&&p.deformation==p.rest))continue;
            p.velocity+=((p.rest-p.deformation)*1464.-29.7*p.velocity)*dt;
            p.deformation=clamp(p.deformation+dt*p.velocity,0.,.839);
            if(abs(p.velocity)<.004&&abs(p.deformation-p.rest)<.0005){p.velocity=0;p.deformation=p.rest;}
        }
        lastLanding+=dt;
        if(!active)return;
        double az=-9.81,ap=0.,ar=0.;
        int touching=0;
        for(auto& h:hubs){
            const double x=h.axle>0?1.48:-1.23,y=h.edge*.861;
            const double staticWeight=(h.axle>0?1.23:1.48)/(2.*2.71);
            const double extension=rise+pitch*x+roll*y;
            const double speed=vz+wp*x+wr*y;
            const double droop=.065-.013*h.wear;
            const double gap=extension-droop;
            h.clearance=max(0.,gap);
            // One-sided suspension with progressive bump stop and rebound
            // damping. Grip is removed at full droop until contact returns.
            const double damp=(speed<0.?1.142:.827)*(1.-h.wear*.308);
            const double stop=max(0.,-extension-.047);
            double force=9.81*(1.-extension/droop)-damp*sqrt(9.81/droop)*speed+stop*736.;
            if(gap>=0.)force=0.;
            force=clamp(force,0.,83.);
            if(force>0.)touching++;
            h.normal=clamp(force/9.81,0.,2.28);
            az+=staticWeight*force;
            ap+=staticWeight*force*x;
            ar+=staticWeight*force*y;
        }
        if(touching<=2)flight+=dt;
        else{
            if(flight>.035&&vz<-.37&&lastLanding>.2){
                arrival=-vz;lastLanding=0.;++landings;
            }
            flight=0.;
        }
        vz+=az*dt;
        wr+=dt*(ar/.49-.814*wr);
        wp+=dt*(ap/1.36-.724*wp);
        rise+=dt*vz;roll+=dt*wr;pitch+=dt*wp;
        if(VerticalEnergy()<.00023&&abs(rise)+abs(roll)+abs(pitch)<.002)sleep+=dt;
        else sleep=0.;
        if(sleep>.139){
            active=false;rise=roll=pitch=vz=wr=wp=flight=0.;
            for(auto& h:hubs){h.normal=1.;h.clearance=0.;}
        }
    }
};
}
