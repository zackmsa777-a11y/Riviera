#include "Footage.h"
#include <cstdio>
#include <vector>
using namespace Riviera;

// Input sweep on the game's road. No path follower, injected forces or camera
// assistance for the slide or the catch. All timings in 180 Hz ticks.
struct Maneuver{
    int start=356, hand=423, release=513, catchEnd=598;
    double turn=1.,counter=-1.,gas=1.;
};
struct Trace{
    double peak=0.,last=0.,lateral=0.,maxHeading=0.,distance=0.,duration=0.,speed=0.,progress=0.,best=0.,yaw=0.;
    bool hit=false,spin=false,clear=false;
};
Trace Slide(bool assist,Maneuver p,int duration=900){
    CarState car;
    car.assist=assist;
    Trace r;
    for(int t=0;t<duration;t++){
        Controls cmd;
        cmd.gas=t<p.release?1.:p.gas;
        cmd.steering=t<p.start?0.:t<p.release?p.turn:t<p.catchEnd?p.counter:0.;
        cmd.hand=t>=p.hand&&t<p.release;
        car.Update(cmd);
        if(car.hits){r.hit=true;break;}
        double deg=std::abs(car.Slip()*180./Pi);
        r.peak=std::max(r.peak,deg);
        r.maxHeading=std::max(r.maxHeading,std::abs(car.heading)*180./Pi);
        r.yaw=std::max(r.yaw,std::abs(car.yawRate));
        r.lateral=std::max(r.lateral,std::abs(car.lane));
        r.distance=std::max(r.distance,car.drift);
        r.duration=std::max(r.duration,car.driftTime);
        r.spin|=r.maxHeading>80.;
        r.last=deg;
    }
    r.progress=car.s;
    r.speed=car.Kmh();
    r.best=car.bestDrift;
    r.clear=!r.hit&&!r.spin&&r.last<3.&&r.speed>27.&&car.bestDrift>6.;
    return r;
}

// The opening turn is shorter than the combined acceleration and
// braking distances. Use the four straightest stretches of the loop.
double braking(double at,double station,bool assist=true){
    CarState car;
    car.s=station;
    car.assist=assist;
    double speed0=0.,odo=0.,m=0.;
    for(int t=0;t<1350;t++){
        car.Update({1.,0.,0.,false});
        if(car.Kmh()>=at){
            speed0=car.Kmh(); m=car.net;odo=0.;
            for(int j=0;j<1500;j++){
                double v0=car.Kmh();
                car.Update({0.,1.,0.,false});odo+=.5*(v0+car.Kmh())*Step/3.6;
                if(car.speed<.13||car.hits){
                    printf("At %.0f m. Launch %.3f s to %.2f km/h in %.2fm. Brake in %.3fs, %.2fm, %d contacts.\n",station,(t+1)*Step,speed0,m,(j+1)*Step,odo,car.hits);
                    return car.hits?-1.:odo;
                }
            }
        }
        if(car.hits)break;
    }
    return -1.;
}

void show(bool assist,Maneuver p,Trace r){
    printf("assist %d  hand %.3f  catch %.3f at %+.2f  gas %.2f  peak %5.1f  slide %5.2f m  %5.2f s  %5.2f m wide  end %4.1fdeg  hit %d  spin %d  bank %4.1f m  caught %d\n",assist,(p.release-p.hand)*Step,(p.catchEnd-p.release)*Step,p.counter,p.gas,r.peak,r.distance,r.duration,r.lateral,r.last,r.hit,r.spin,r.best,r.clear);
}
int main(){
    int failed=0;
    for(double s:{150.,550.,950.,1350.}){
        double m=braking(100.,s);
        failed+=m<23.||m>41.;
    }
    for(bool aid:{true,false}){
        Maneuver trial,zero;
        trial.start=357;zero=trial;zero.counter=0.;
        Trace control=Slide(aid,trial),missing=Slide(aid,zero);
        show(aid,trial,control);show(aid,zero,missing);
        if(!control.clear||missing.clear||control.peak<18.)failed++;
        for(double gas:{.0,.38,.69,1.}){
            trial.gas=gas;
            show(aid,trial,Slide(aid,trial));
        }
        int count=0,clean=0,wall=0,rotated=0;
        Trace top;
        Maneuver winner;
        for(int hold=48;hold<=132;hold+=6){
            for(int time=46;time<=150;time+=4){
                for(double yaw:{-1.,-.84,-.64,-.47,-.31}){
                    trial.release=trial.hand+hold;trial.catchEnd=trial.release+time;
                    trial.counter=yaw;
                    Trace run=Slide(aid,trial);
                    count++;clean+=run.clear;wall+=run.hit;rotated+=run.spin;
                    if(run.clear&&run.best>top.best){top=run;winner=trial;}
                }
            }
        }
        printf("No path feedback. %d inputs, %d caught and held, %d contact, %d spins. Longest example\n",count,clean,wall,rotated);
        show(aid,winner,top);
    }
    printf("%d failures\n",failed);
    return failed;
}
