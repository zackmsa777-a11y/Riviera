#include "DriveModel.h"
#include <cstdio>
#include <cassert>
#include <random>
using namespace Riviera;
int main(){
  for(bool aid:{true,false}){
    for(int fps:{24,30,45,60,90,120,144}){
        CarState d;d.assist=aid;
        double peak=0,hd=0,ts=0,cross=0;
        for(int frame=0;frame<fps*5;frame++){
            double t=double(frame)/fps;
            Controls c;c.gas=1.;c.steering=t>=1.98&&t<2.85?1.:t>=2.85&&t<3.32?-1.:0.;c.hand=t>=2.35&&t<2.85;
            ts+=1./fps;
            while(ts>=Step-1.e-10){
                d.Update(c);ts-=Step;
                peak=std::max(peak,std::abs(d.Slip())*180./Pi);
                cross=std::max(cross,std::abs(d.lane));
                hd=std::max(hd,d.bestDrift);
            }
        }
        assert(hd>12.&&d.hits==0);
        printf("%3d Hz, assist=%d. Peak %5.2f deg, drift %4.2f m, end %6.2f deg, lateral %4.2f m, hits %d\n",fps,aid,peak,hd,d.Slip()*180./Pi,cross,d.hits);
    }
  }
  int hits=0;
  for(double v:{8.,16.,26.,42.,62.,84.,110.,-18.})
  for(double angle:{2.,5.,10.,15.,20.,25.,30.,40.,50.,60.,70.,80.,90.})
  for(double edge:{-1.,1.}){
    CarState a;
    a.speed=v;a.lane=edge*8;a.heading=angle*Pi/180.*edge*Sign(v);
    a.Barrier(Step);
    assert(std::abs(a.lane)<=7.111 && std::hypot(a.speed,a.side)<=std::abs(v)+.001);
    for(int k=0;k<270;k++)a.Update({});
    assert(std::isfinite(a.speed)&&std::abs(a.lane)<=7.111&&a.strain>=0&&a.strain<=1);
    a.Reset(true);
    assert(a.dirty && a.speed==0 && a.strain==0 && a.worst==0 && a.crush[0][1]==0.);
    ++hits;
  }
  CarState turning;
  turning.speed=33.;turning.side=12.;turning.drift=15.;turning.driftGrace=.8;
  turning.lane=7.3;turning.Barrier(Step);
  assert(turning.drift==0.&&turning.bestDrift==0.&&turning.recovering);
  // A secondary collision sends the same car through the scoring window
  // again long after impact. There is no intentional slide here.
  turning.hitTime=1.22;turning.side=9.;turning.speed=23.;turning.lane=0.;
  turning.yawRate=.932;turning.wall=0.;
  turning.Update({});
  assert(turning.recovering&&turning.drift==0.&&!turning.sliding);
  turning.speed=turning.side=turning.yawRate=0.;
  for(int i=0;i<48;i++)turning.Update({});
  assert(!turning.recovering);
  turning.speed=23.;turning.side=8.;turning.lane=0.;turning.heading=0.;
  turning.Update({.97,0.,.42,true});
  assert(turning.sliding&&turning.drift>0.);
  printf("Passed post-impact slide rejection, catch and re-arm.\n");
  CarState parked;
  for(int k=0;k<197;k++)parked.Update({1.,0.,0.,true});
  assert(parked.rpm>6700&&parked.Kmh()==0.);
  for(int k=0;k<20;k++)parked.Update({0.,0.,0.,true});
  assert(parked.flame>0&&parked.bursts>0);
  CarState random;
  std::mt19937 rng(6121);Controls input;
  for(int i=0;i<360000;i++){
    if(i%63==0)input={rng()%3?1.:0.,rng()%5==1?1.:0.,double(int(rng()%21)-10)/10.,rng()%5==1};
    if(i%1889==0){random.Reset(false);random.speed=rng()%113;random.assist=(rng()&1)!=0;}
    random.Update(input);
    assert(std::isfinite(random.speed+random.side+random.s+random.lane+random.heading));
    assert(std::abs(random.lane)<=7.111&&random.s>=0&&random.s<1600);
  }
  printf("Passed %d impacts and repair, %d throttle bursts, 360000 random steps\n",hits,parked.bursts);
  return 0;
}
