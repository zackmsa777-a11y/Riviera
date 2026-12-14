#include "Footage.h"
#include <cstdio>
#include <algorithm>
using namespace Riviera;
int main(){
 static CarState saved[222];
 for(int frame=0;frame<87;frame++){auto c=CoastDrive(saved[0],frame);for(int k=0;k<3;k++)saved[0].Update(c.pedals);}
 for(int i=0;i<221;i++){auto state=saved[i];for(int k=0;k<3;k++)state.Update({1.,0.,0.,false});saved[i+1]=state;}
 struct Trial{double score=-1.e4; int st;int n;int hold;int count;double k; };
 Trial best;
 for(int st=106;st<=152;st+=3)for(int n=26;n<=53;n+=2)for(int hold=11;hold<=35;hold+=4)
 for(int count=8;count<=34;count+=3)for(double k:{-.55,-1.}){
    CarState car=saved[st];
    double peak=0.,wide=0.,length=0.,avg=0.,end=0.,catchPeak=0.,verge=0.;
    for(int f=st;f<=305&&!car.hits;f++){
        int t=f-st;
        Controls c;
        if(t<n+hold+count){c.hand=t>=hold&&t<hold+n;c.steering=t<hold+n?1.:k;c.gas=1.;}
        else c=FollowRoad(car,45.2,.94*std::sin(car.s*.024));
        for(int j=0;j<3;j++)car.Update(c);
        double beta=std::abs(car.Slip())*180./Pi;
        peak=std::max(peak,beta);
        if(t>hold+n+7&&car.Slip()>0.)catchPeak=std::max(catchPeak,beta);
        wide=std::max(wide,std::abs(car.lane));
        if(beta>12.)avg+=1./60.;
        length=std::max(car.drift,length);
        end=car.Kmh();
        if(peak>41.||wide>5.76||catchPeak>14.)break;
    }
    if(car.hits||wide>5.76||peak>41.||std::abs(car.Slip())>.112||catchPeak>14.)continue;
    double score=length+8.*avg-std::abs(peak-34)*.35-std::max(0.,wide-4.2)*4.-catchPeak*.11+end*.13;
    if(score>best.score){
        best={score,st,n,hold,count,k};
        printf("%.2f st=%d n=%d hold=%d count=%d correction=%.2f peak=%.2f lane=%.2f length=%.2f end=%.1f time=%.2f catch=%.1f\n",score,st,n,hold,count,k,peak,wide,length,end,avg,catchPeak);
    }
 }
}
