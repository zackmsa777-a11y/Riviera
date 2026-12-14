#include "Footage.h"
#include <cstdio>
using namespace Riviera;
int main(){
 static CarState saved[1801]; 
 for(int f=0;f<1800;f++){
   auto c=CoastDrive(saved[f],f).pedals;
   saved[f+1]=saved[f];
   for(int k=0;k<3;k++)saved[f+1].Update(c);
 }
 double record=-1.e4;
 for(int st=1380;st<1570;st+=5)for(int n=19;n<49;n+=3)for(int hold=0;hold<=24;hold+=4)
 for(int count=4;count<43;count+=4){
    CarState car=saved[st];
    double peak=0.,side=0.,length=0.,avg=0.;
    for(int f=st;f<1800&&!car.hits;f++){
        int t=f-st;
        auto c=FollowRoad(car,45.2,.94*std::sin(car.s*.024));
        if(t<n+hold+count){c.hand=t>=hold&&t<hold+n;c.steering=t<hold+n?1.:-1.;c.gas=1.;c.brake=0.;}
        for(int k=0;k<3;k++)car.Update(c);
        double beta=std::abs(car.Slip())*180./Pi;
        peak=std::max(peak,beta);
        side=std::max(side,std::abs(car.lane));
        if(beta>12)avg+=beta/60.;
        length=std::max(car.drift,length);
        if(peak>43.||side>6.3)break;
    }
    if(car.hits||side>6.3||peak>43||std::abs(car.Slip())>.116)continue;
    double score=length+.64*avg-std::abs(peak-30)*.59-std::max(0.,side-4.2)*5.;
    if(score>record){record=score;printf("%.2f  %d %d %d %d  Peak %.2f, lane %.2f, length %.2f\n",score,st,n,hold,count,peak,side,length);}
 }
}

