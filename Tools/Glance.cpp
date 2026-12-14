#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(){
    int top=0;
    for(int edge:{-1,1})
    for(int on=30;on<120;on+=4)for(double f:{.42,.541,.63,.73,.84,.93,.999})for(int off=on+24;off<on+142;off+=5){
        CarState car;
        double strike=0.,scuff=0.,wall=0.,peak=0.,v=0.;
        int first=0,last=0;
        for(int k=0;k<380;k++){
          auto c=k<off?Controls{1.,0.,k<on?0.:edge*f,false}:FollowRoad(car,45.2,-2.74);
          int prev=car.hits;
          for(int q=0;q<3;q++)car.Update(c);
          if(k>211&&!car.hits)break;
          if(car.hits>prev){
            if(!strike){strike=car.closing;first=k;v=car.Kmh();}
            peak=std::max(peak,car.closing);
            last=k;
          }
          if(car.grind>.35)wall+=1./60.;
          if(strike>8||peak>8||car.hits>4)break;
        }
        if(!strike||peak>8.||std::abs(car.lane)>5.||last>279||v<50.||wall<.124)continue;
        double score=135.-std::abs(first-160)*.29-std::abs(wall-.25)*74.-std::abs(peak-5.21)*3.-5*std::abs(car.lane+2.74)-4*car.hits;
        if(score>top){
           top=int(std::ceil(score));printf("score %.1f on=%d off=%d steer %.3f first=%d last=%d hits %d speed %.1f hit %.2f peak %.2f scrape %.2f end s %.1f lane %.2f\n",score,on,off,edge*f,first,last,car.hits,v,strike,peak,wall,car.s,car.lane);
        }
    }
}
