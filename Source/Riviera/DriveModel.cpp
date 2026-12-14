#include "DriveModel.h"

void Riviera::CarState::Update(const Controls& c,double dt)
{
    using namespace std;
    body.Advance(dt,patches);
    double gas=Clamp(c.gas),reverse=Clamp(c.brake),steeringInput=Clamp(c.steering,-1.,1.);
    double v=abs(speed),dir=Sign(speed);
    const double travel=hypot(speed,side);
    hand+=(double(c.hand)-hand)*Damp(c.hand?29.:8.9,dt);
    lock+=(hand*hand-lock)*Damp(c.hand?24.:10.,dt);
    // Fast rack return with extra lock when catching the tail. Analog axes retain their full travel.
    double beta=atan2(side,max(v,5.));
    double rate=steeringInput?(beta*steeringInput>0?10.1+2.8*slide:7.+.92*slide):11.7;
    steer+=(steeringInput-steer)*Damp(rate,dt);
    double lockLimit=.495/(1.+.0108*v*v);
    double extra=min(.725-lockLimit,abs(beta)*((assist?.421:.334)+(assist?.592:1.045)*Clamp(beta*steer*15.))*min(1.,slide*2.+.25));
    rack+=(steer*(lockLimit+extra)-rack)*Damp(33.,dt);
    double delta=rack+alignment*.009*Clamp(v*.21)/(1.+.00069*v*v);
    parked=c.hand&&v<.32&&abs(side)<.32&&reverse<=0&&cut<=0;
    revTime=parked&&gas>.90?revTime+dt:0.;
    if(parked)speed=v=dir=0.;
    bool braking=(reverse>0&&speed>.045)||(gas>0&&speed<-.045);
    brake+=((braking?(speed>0?reverse:gas):0.)-brake)*Damp(braking?28.:16.,dt);
    hold=braking?.22:max(0.,hold-dt);
    int was=gear;
    double rpm0=rpm;
    // A spin can briefly give a forward-moving car negative longitudinal
    // wheel speed. Release the clutch. Select reverse only at walking speed.
    const bool openClutch=(speed<-.12&&was>=0&&travel>1.86)||
                         (travel>6.&&std::abs(side)>v*1.72&&was>=0);
    if(openClutch)gear=0;
    else if(speed<-.12)gear=-1;
    else if(manual){
        while(selected>1&&v*7900./Ratios[selected]<930.){selected--;shift=max(shift,.053);}
        gear=selected;
    }else if(v<.12)gear=0;
    else{
        gear=max(1,gear);
        if(gear<7&&v>=Ratios[gear]){gear++;shift=.086;}
        if(gear>1&&v<Ratios[gear-1]*.86){gear--;shift=.064;}
    }
    shift=max(0.,shift-dt);
    double target=Clamp(v/(gear<0?18.:Ratios[max(1,gear)])*7900.,890.,8000.);
    if(openClutch)target=936.+gas*1862.;
    if(!braking&&!openClutch){
        double freeRpm=890.+(gear<0?1280.:2310.)*pow(speed<-.12?reverse:gas,.89);
        double blend=Clamp((target-890.)/max(1.,freeRpm-890.));
        target=max(target,freeRpm-125.*blend*(1.-blend));
    }
    if(!parked&&gear>0)target=min(8030.,target*(1.+min(.052,.407*launchSlip)*gas));
    if(parked){
        target=890.+(6320.+227.*sin(revTime*34.)+118.*sin(revTime*54.))*pow(gas,.83);
        if(!manual)gear=0;
    }
    rpm+=(target-rpm)*Damp(parked?(target>rpm?6.25:4.34):openClutch?4.66:13.,dt);
    // One pressure envelope drives both exhaust lighting and the audio transient.
    bool lift=gas<.12&&throttle>.43;
    throttle+=(gas-throttle)*Damp(15.,dt);
    boost+=(throttle*min(1.,rpm/5300.)-boost)*Damp(3.5,dt);
    overrun*=exp(-dt*7.);
    if(lift)overrun=max(overrun,boost*.74);
    cooldown=max(0.,cooldown-dt);limiter=max(0.,limiter-dt);fireAge+=dt;
    bool changed=gear!=was&&gear>0&&was>0&&v>5&&shift>0&&rpm0>3300;
    bool released=lift&&rpm0>3760&&boost>.29&&(parked||v>8);
    bool topped=((parked&&gas>.94&&rpm>6800)||(gear>0&&rpm>7830&&gas>.93&&shift<=0&&v>10))&&limiter<=0;
    if(cut<=0&&(changed||(cooldown<=0&&(released||topped))))
    {
        bursts++;fireAge=0;
        flame=(changed?(gear>was?1.06:.63):topped?.81:1.01)*(.42+.58*boost)*(.80+.20*min(1.,rpm0/6400.))*(1.-.68*strain);
        cooldown=topped?.054:changed?.118:.214;
        if(topped)limiter=.395+.053*sin(bursts*2.399963);
    }
    if(rpm<5300.)limiter=0.;
    if(cut>0)flame*=exp(-dt*30.);
    double push=parked||braking||openClutch||hold>0?0.:gas>0?gas*min(11.45,491./max(v,1.)):-5.4*reverse*Clamp((18.-v)/.69);
    if(manual&&push>0.){
        double pct=v/Ratios[selected];
        double torque=min(1.,(.45+pct*1.76)*min(1.,35./Ratios[selected]));
        push*=selected==1?1.:torque;
        push*=Clamp((1.007-pct)/.041);
    }
    cut=max(0.,cut-dt);
    push*=Clamp(1.-cut*7.5)*(shift>0?.22:1.)*(1.-.84*hand)*(1.-.42*Clamp((wall-.09)*3.))*Power(v);
    // Prescribed axle torque before the contact patches are solved. Loads are
    // fractions of the total weight. Forces below are divided by vehicle mass.
    const double stop=max(13.1*brake,push?.15:.63)+(strain+worst*.54)*min(.95,v*.067)
                      +(manual&&!gas&&!reverse&&!c.hand&&speed>1.?1.42*pow(v/Ratios[selected],2.):0.);
    const double command=Clamp(push-dir*stop,-13.3,12.15);
    const double frontLoad=Clamp(.455-transferX*.016,.269,.695);
    double share=braking?Clamp(.635-.0065*transferX,.564,.713)
                         :Clamp(.428-.0108*transferX-(assist?.018:.062),.267,.506);
    double ax=0.,split=0.;
    const double grip=12.97+.00068*v*v;
    beta=atan2(side,max(v,3.));
    double initiating=Clamp((abs(steer)-.04)*4.)*Clamp((v-4.)*.36)*hand;
    if(initiating>slide)slide+=(initiating-slide)*Damp(15.,dt);
    else {
        double sustain=gas*Clamp((abs(beta)-.065)*7.4)*Clamp((v-5.)*.2);
        slide=max(initiating,slide-dt*(v<6.?5.:1.19-(assist?.89:.34)*sustain));
    }
    const double response=Damp(Clamp(v*2.2,25.,66.),dt);
    double scrub=0.,heat=0.,motorSlip=0.;
    frontF=rearF=0.;
    for(auto& h:patches)
    {
        const bool front=h.axle>0;
        const double lever=front?1.48:-1.23;
        const double weight=.5*(1.-h.edge*transferY);
        h.load=(front?frontLoad:1.-frontLoad)*weight;
        const double across=lane+lever*sin(heading)+h.edge*.86*cos(heading);
        h.grit=Clamp((abs(across)-6.847)/.731);
        const double adhesion=(1.-.39*h.wear-.13*h.flat)*(1.-.218*h.grit*h.grit)*(1.+.074*h.edge*transferY);
        const double powerSlip=slide*Clamp(gas)*Clamp((abs(beta)-.023)*6.)*(1.-hand);
        const double rearScale=1.-(assist?.267:.159)*slide-.124*hand-(assist?.12:0.)*powerSlip;
        h.grip=h.load*grip*adhesion*(front?1.:rearScale)*h.normal;
        const double toe=h.edge*h.wear*(front?.032:-.018);
        h.turn=(front?atan2(tan(delta),1.-h.edge*.86*tan(delta)/2.71):0.)+toe;
        const double ux=speed-h.edge*.86*yawRate,uy=side+lever*yawRate;
        const double st=sin(h.turn),ct=cos(h.turn);
        const double rolling=h.ground=ux*ct+uy*st;
        h.slip=-atan2(uy*ct-ux*st,max(abs(rolling),3.91));
        const double stiff=(front?108.:123.)*weight*(1.-.31*h.wear-.22*h.flat);
        const double lat=h.grip*tanh(stiff*h.slip/max(1.e-7,h.grip));
        const double loss=(braking?.46:.156)*h.wear+(braking?.195:.074)*h.flat;
        const double drag=dir*min(1.,v*.32)*(.037*h.wear+.079*h.flat);
        double torque=command*(front?share:1.-share)*(.45*weight+.275)*(1.-loss)-drag;
        const double radius=h.Radius(),scale=max(4.,abs(rolling));
        if(!h.synchronized){h.synchronized=true;h.wheelRate=rolling/radius;}
        double surface=h.wheelRate*radius;
        const double lastRatio=(surface-rolling)/scale;
        // Torque reduction on the driven wheel and ABS on service brakes.
        // A handbrake command can still fully lock either rear independently.
        const double priority=front?.78:braking?.51:assist?.48:.223;
        const double budget=sqrt(max(.0001,h.grip*h.grip-priority*lat*lat));
        const double traction=(assist?.929:.982)-.045*slide;
        if(torque*rolling>=0.){
            double limiterFx=traction*budget;
            const double spin=Clamp((abs(lastRatio)-(assist?.098:.183))*6.3);
            torque=Clamp(torque,-limiterFx,limiterFx)*(1.-.28*spin);
        }else if(braking)torque=Clamp(torque,-.973*budget,.973*budget);
        if(abs(rolling)<.52&&(!push||parked||hold>0.))torque*=Clamp(abs(rolling)/.46);
        // Backward Euler on wheel inertia. Inverting the force here avoids the
        // explicit brush model's sign chatter as a car rolls to rest.
        const double inertia=front?2.11:2.58;
        const double step=dt*1995.*radius*radius/inertia;
        const double rotorDrag=front?0.:hand*8.9;
        const double free=surface+step*torque;
        double wheel=free;
        double lower=-h.grip,upper=h.grip;
        double drive=0.;
        for(int it=0;it<13;it++){
            drive=(lower+upper)*.5;
            double rem=free-drive*step;
            wheel=Sign(rem)*max(0.,abs(rem)-rotorDrag*step);
            double slip=(wheel-rolling)/scale;
            double k=slip*(front?16.2:14.8);
            double fx=h.grip*(k/sqrt(1.+k*k))*(1.-.113*Clamp((abs(slip)-.18)*1.65));
            if(fx>drive)lower=drive;else upper=drive;
        }
        if(parked||(!push&&v<.021&&abs(side)<.08&&abs(yawRate)<.11))wheel=drive=0.;
        h.wheelRate=Clamp(wheel,-118.,159.)/radius;
        h.ratio=Clamp((wheel-rolling)/scale,-2.,2.);
        h.torque=torque;
        h.drive=drive;
        h.capacity=sqrt(max(0.,h.grip*h.grip-drive*drive));
        // Relax lateral force first. Enforce the traction circle on the final
        // answer so the contact never returns more than its available grip.
        const double fy=h.capacity*tanh(stiff*h.slip/max(.0001,h.capacity));
        h.force=Clamp(h.force+(fy-h.force)*response,-h.capacity,h.capacity);
        double lateral=h.force*ct+h.drive*st;
        double forward=h.drive*ct-h.force*st;
        if(front)frontF+=lateral;else rearF+=lateral;
        ax+=forward;split-=h.edge*.86*forward;
        const double tyreSlip=hypot(h.slip*1.1,h.ratio*.438);
        const double load=Clamp(.65+h.load*1.4,.64,1.28)*Clamp(h.normal);
        double bark=Clamp((tyreSlip-.073)*4.35)*Clamp(travel*.169)*load;
        h.level+=(bark-h.level)*Damp(bark>h.level?19.:9.,dt);
        const double dragSlip=max(0.,abs(wheel-rolling)-scale*.108)+max(0.,abs(uy*ct-ux*st)-scale*.045)*.89;
        double rubber=Clamp((dragSlip-1.61)*.179)*Clamp(travel*.172)*load;
        h.trail+=(rubber-h.trail)*Damp(rubber>h.trail?26.:8.,dt);
        scrub=max(scrub,h.level);
        heat+=abs(h.ratio)*.25;
        motorSlip+=max(0.,h.ratio*dir)*(front?share:1.-share)*.5;
    }
    transferX+=(ax-transferX)*Damp(17.,dt);
    transferY+=(Clamp((frontF+rearF)*.039,-.559,.559)-transferY)*Damp(18.,dt);
    meanSlip=heat;launchSlip+=(motorSlip-launchSlip)*Damp(14.,dt);
    const double gravity=9.81*Slope(s)*cos(heading)*min(1.,v*.5);
    double next=speed+dt*(ax-dir*.00036*v*v-gravity);
    if(dir&&Sign(next)!=dir&&(braking||hand>.1||!push))next=0.;
    // Reverse gearing caps drive torque, never the velocity carried by
    // a spin. Projecting a 90-degree slide onto the longitudinal axis
    // must not discard its transverse momentum.
    speed=Clamp(next,-116.,116.);
    // Air load normal to a sliding door is distinct from tyre grip.
    if(travel>v+1.)side/=1.+dt*.00116*abs(side)*Clamp((abs(beta)-.742)/.323);
    double frontal=frontF;
    double yawAcc=(1.48*frontal-1.23*rearF+split)/1.73-yawRate*((assist?.73:1.45)-hand*.44)*(1.-.61*Clamp(rotationTime*3.));
    double stability=assist?Clamp((hitTime-.12)/.32)*Clamp(1.-releaseTime*3.2)*Clamp((1.086-abs(beta))/.356):0.;
    yawAcc+=stability*slide*(-yawRate*1.375+beta*2.7216+Sign(beta)*Clamp((abs(beta)-.44)*10.)*2.9);
    // Taper yaw when countersteer has caught the tail and the tires start to bite.
    yawAcc-=stability*4.*slide*Clamp(beta*yawRate*6.)*yawRate;
    yawRate+=yawAcc*dt;
    if(stability&&v>5.){
        double maxYaw=grip/v+slide*.77+hand*.39;
        yawRate+=(Clamp(yawRate,-maxYaw,maxYaw)-yawRate)*Damp(22.,dt)*stability;
        side*=exp(-dt*stability*(1.1-.96*slide)*(1.-hand));
    }
    double phi=yawRate*dt,sv=side+(frontal+rearF)*dt;
    side=sv*cos(phi)-speed*sin(phi);
    speed=speed*cos(phi)+sv*sin(phi);
    const double rollingSpeed=hypot(speed,side);
    if(rollingSpeed<5.){
        double a=(1.-rollingSpeed/5.)*Damp(36.,dt)*Clamp(hitTime*5.,.12,1.);
        yawRate+=(speed*tan(delta)/2.71-yawRate)*a;side+=(yawRate*1.23-side)*a;
    }
    if(abs(speed)<.052&&abs(side)<.13&&abs(yawRate)<.21&&(!push||hold>0.||hand>.48)){
        speed=side=yawRate=frontF=rearF=0.;
        for(auto& h:patches)h.force=0.;
    }
    tyreNoise+=(Clamp(scrub)-tyreNoise)*Damp(17.,dt);
    double ds=(speed*cos(heading)-side*sin(heading))*dt/(1.-lane*(Yaw(s+.5)-Yaw(s-.5)));
    lane+=(speed*sin(heading)+side*cos(heading))*dt;
    heading=Arc(heading+yawRate*dt-(Yaw(s+ds)-Yaw(s)));s=Wrap(s+ds);
    Barrier(dt);
    for(auto& h:patches){
        double loss=Clamp((h.wear-.35)*1.69);
        h.flat+=(loss-h.flat)*Damp(1.95+loss*4.18,dt);
        h.spin=Arc(h.spin+h.wheelRate*dt);
        double spring=434.-156.*h.wear,damping=23.8-9.8*h.wear;
        double thump=sin(h.spin)*h.flat*min(.006,abs(speed)*.00066);
        h.dampingVelocity+=(spring*(thump-h.compression)-damping*h.dampingVelocity)*dt;
        h.compression=Clamp(h.compression+h.dampingVelocity*dt,-.046,.061);
        h.sag=Clamp(h.compression+.042*h.wear+.025*h.flat,-.039,.077);
    }
    steam=max(0.,steam-dt*(.047+.052*Clamp(travel/22.)));
    pitch+=(Clamp(ax*.00095,-.014,.011)-pitch)*Damp(9.,dt);
    roll+=((frontF+rearF)*.00135-roll)*Damp(8.,dt);
    net+=ds;
    if(lapTime>0.||abs(speed)>.15)lapTime+=dt;
    if(net>=Lap-1.e-7)
    {
        net-=Lap;
        if(!outLap){
            lap++;lastLap=lapTime;lastDirty=dirty;
            if(!dirty&&(bestLap==0.||lapTime<bestLap))bestLap=lapTime;
        }
        outLap=false;dirty=false;lapTime=0.;
    }
    double angle=abs(Slip());
    // A crash can cross the drift-angle window several times as the car
    // spins. Only arm scoring again after the tyres have actually hooked up.
    const bool holding=rollingSpeed<2.35||(angle<.078&&std::abs(yawRate)<.486&&speed>0.);
    if(recovering){
        settle=holding&&hitTime>.31&&wall<.035?settle+dt:0.;
        if(settle>=.173){recovering=false;settle=0.;}
    }
    sliding=!recovering&&releaseTime<=0.&&speed>6.5&&angle>(sliding?.098:.16)&&angle<1.32&&hitTime>.48&&wall<.06;
    if(sliding){
        driftGrace=.8;drift+=hypot(speed,side)*dt;driftTime+=dt;
        driftPeak=max(driftPeak,angle*180./Pi);
    }
    else{
        driftGrace=max(0.,driftGrace-dt);
        // Bank a personal best once the slide has been caught. Contact in
        // the middle of the manoeuvre cancels the unbanked amount.
        if(driftGrace<.566&&drift>2.5&&holding&&!recovering&&wall<.06)bestDrift=max(drift,bestDrift);
        if(driftGrace<=0.)drift=driftTime=driftPeak=0.;
    }
}
