#pragma once
#include "DriveModel.h"
#include <array>
#include <vector>
#include <cstring>

namespace Riviera
{
// The same stereo engine is used by the audio device and by the offline sound tests.
struct ChironMix
{
    static constexpr int Rate=48000;
    std::array<std::vector<int16_t>,29> Loops;
    bool Rich=false,Hazards=false,Dyno=false;
    double Order=0,OrderLow=0,OrderHigh=0,Acceleration=0,PreviousRpm=890;
    double DragHead=0,DragBass=0,DragMix=0,DragVolume=0,DragSpeed=0,DragPan=0,DragTime=3;
    double Inlet=0,FlameEcho=1.,Muffler=0.,Muffler2=0.;
    double Post=0,LastPost=4,PostAmplitude=0,KnockTime=5,KnockGain=0;
    double BodyRing=0,FlutterAge=3,Surge=0,BlowPitch=1.;
    double ArrivalTime=4.,ArrivalPower=0.,ArrivalPan=0.,ArrivalPitch=1.;
    double OrderI=0.,OrderQ=0.,Transmission=0.,Turbulence=0.;
    double BurstEnergy=0.,BurstAttack=0.,BurstColour=0.,BurstSpeed=1.;
    int LastLanding=0;
    int PostType=27;
    double Tyre[4]{},Asphalt[4]{},Knock[4]{},TreadL=0,TreadR=0,Edge=0,Coupled=0;
    double HitAngle=0,ImpactRate=1.,VolumeDuck=0,HitTail=2,OldPan=0,OldRate=1.,OldHit=0;
    std::array<double,8> Cursor{};
    std::vector<float> DelayL=std::vector<float>(8192),DelayR=std::vector<float>(8192);
    int Pos=0,LastHit=0,LastBurst=0,LastGear=0;
    uint32_t NoiseSeed=881949;
    double Time=0,Phase=0,TurboPhase=0,Hit=4,HitAmp=0,HitPan=0,Flame=3,Fuel=0,Shift=4;
    double Rpm=890,Pedal=0,Speed=0,Skid=0,Cabin=0,Boost=0,Waste=0,Fade=0,Amp=0,Roof=0;
    double Low=0,High=0,Breathe=0,Wind=0,BassL=0,BassR=0,Road=0,Body=0,Cut=0,Slush=0,Left=0,Right=0;
    bool Read(const uint8_t* Source,int Size)
    {
        int offset=20;
        if(Size<20)return false;
        for(int i=0;i<5;i++)
        {
            int32_t N;std::memcpy(&N,Source+i*4,4);
            if(N<2||N>500000||offset+2*N>Size)return false;
            Loops[i].resize(N);std::memcpy(Loops[i].data(),Source+offset,2*N);
            offset+=2*N;
        }
        Hazards=offset+4<=Size&&std::memcmp(Source+offset,"RV3S",4)==0;
        if(Hazards||(offset+4<=Size&&std::memcmp(Source+offset,"RV2S",4)==0))
        {
            offset+=4;
            for(int i=5;i<(Hazards?19:15);i++)
            {
                if(offset+4>Size)return false;
                int32_t n=0;std::memcpy(&n,Source+offset,4);offset+=4;
                if(n<2||n>300000||offset+2*n>Size)return false;
                Loops[i].resize(n);
                std::memcpy(Loops[i].data(),Source+offset,2*n);offset+=n*2;
            }
            Rich=true;
            if(Hazards&&offset+4<=Size&&std::memcmp(Source+offset,"RV4S",4)==0){
                offset+=4;
                for(int id=19;id<=28;id++){
                    if(offset+4>Size)return false;
                    int32_t n;std::memcpy(&n,Source+offset,4);offset+=4;
                    if(n<3||n>300000||offset+2*n>Size||(id>=21&&id<=25&&n%200))return false;
                    Loops[id].resize(n);
                    std::memcpy(Loops[id].data(),Source+offset,n*2);offset+=2*n;
                }
                Dyno=true;
            }
        }
        return true;
    }
    // Separate playback heads keep overlapping lift-off crackles independent of the crank.
    double Event(int id,double seconds,double rate)
    {
        if(seconds<0.)return 0.;
        const auto& wave=Loops[id];
        double p=seconds*Rate*rate;
        if(p+1.>=wave.size())return 0.;
        int i=int(p);
        return (wave[i]+(wave[i+1]-wave[i])*(p-i))*(1./32768.);
    }
    double Sample(int Id,double Mult)
    {
        auto& data=Loops[Id];
        double& x=Cursor[Id];
        int i=int(x),j=i+1==int(data.size())?0:i+1;
        double p=(data[i]+(data[j]-data[i])*(x-i))*(1./32768.);
        x+=Mult*(Id<5?(22050./Rate):1.);
        if(x>=data.size())x-=data.size();
        return p;
    }
    // Each recording has an integral number of identically aligned 200-sample
    // periods. Read adjacent load bands at the same angular position.
    double OrderSample(int id,double position) const
    {
        auto& wave=Loops[id];
        int64_t both=int64_t(position);
        int i=int(both%int64_t(wave.size()));
        int j=i+1==int(wave.size())?0:i+1;
        return (wave[i]+(wave[j]-wave[i])*(position-both))*(1./32768.);
    }
    double Random()
    {
        NoiseSeed=1664525u*NoiseSeed+1013904223u;
        return double(NoiseSeed>>8)/8388608.-1.;
    }
    void Render(int16_t* Out,int Count,const CarState& Car,double Bearing,int Camera,double Volume)
    {
        using namespace std;
        if(Car.hits>LastHit){
            if(Hit<.89){OldHit=HitAmp;HitTail=Hit;OldPan=HitPan;OldRate=ImpactRate;}
            const double successive=Hit<.342?.496+.32*Clamp(Car.closing/17.):1.;
            Hit=0.;HitAmp=(.067+.947*sqrt(Clamp((Car.closing-.93)/23.)))*successive;
            HitPan=Car.hitSide*(.63-.18*Clamp(Car.closing/34.));HitAngle=Car.where;
            ImpactRate=.899+.118*sin(1.71*Car.hits+.324*Car.closing)+.039*Sign(HitAngle);
            VolumeDuck=max(VolumeDuck,HitAmp*.574);
            if((Car.closing>4.&&HitAmp>.521)||DragTime>.29){
                DragTime=0.;DragPan=Car.hitSide*.69;
                DragHead=.01+.053*abs(sin(Car.hits*1.937));DragBass=.007;
            }
            if(Car.closing>6.&&(KnockTime>.68||HitAmp>KnockGain)){KnockTime=0.;KnockGain=HitAmp;}
        }
        if(Car.body.landings>LastLanding){
            ArrivalTime=0.;ArrivalPower=Clamp((Car.body.arrival-.257)/2.24);
            ArrivalPitch=.934-.157*ArrivalPower;
            ArrivalPan=Clamp(Car.body.roll*7.3,-.37,.37);
            VolumeDuck=max(VolumeDuck,.312*ArrivalPower);
        }
        if(Car.body.landings<LastLanding)ArrivalTime=4.;
        LastLanding=Car.body.landings;
        if(Car.bursts>LastBurst){
            Flame=0.;Fuel=Car.flame;
            const double pulse=sin(2.79948*Car.bursts+Car.boost*7.);
            // A rich upshift barks through an open valve. Fuel burning
            // on lift makes a softer crackle from inside the muffler.
            BurstEnergy=Clamp(.451*Fuel+.362*Car.boost+.328*Pedal-.17*Car.overrun);
            BurstSpeed=.684+.179*BurstEnergy+.16*pulse+.099*Car.rpm/8000.;
            BurstAttack=.0035+.017*Clamp(.97-BurstEnergy-.441*pulse);
            BurstColour=0.;
            FlameEcho=.694+.217*pulse+.127*BurstEnergy;
            if(Car.boost>.25&&FlutterAge>.18){
                FlutterAge=0.;Surge=(.69+.28*pulse)*Car.boost;BlowPitch=.736+.119*pulse;
            }
        }
        if(LastGear!=Car.gear&&Car.gear>0&&LastGear>0)Shift=0.;
        if(Car.hits<LastHit||Car.bursts<LastBurst){Hit=4.;Flame=3.;Shift=3.;HitTail=4.;VolumeDuck=0.;DragTime=KnockTime=FlutterAge=LastPost=5.;DragVolume=0;}
        LastHit=Car.hits;LastBurst=Car.bursts;LastGear=Car.gear;
        const double tunnel=Clamp(min((Car.s-1382.)/12.,(1493.-Car.s)/12.));
        const double tire=Car.tyreNoise,pan=Camera>=2?0.:.25*sin(Bearing);
        const double back=Camera==2?-.4:cos(Bearing);
        const double overall=(Camera==1?.82:1.)*Volume;
        const double gravel=Clamp((abs(Car.lane)-6.026)*1.45);
        int cliff=int(2976.-269.*Car.lane);
        double accelTarget=Clamp((Car.rpm-PreviousRpm)*Rate/(max(1,Count)*4630.),-1.,1.);
        PreviousRpm=Car.rpm;
        double railPressure=Car.grind*(.61+.39*Car.railLoad);
        double scuffSpeed=Clamp(abs(Car.contactV)/41.);
        if(railPressure>.092){
            DragPan=Car.lane>0?.64:-.64;
            if(DragTime>1.)DragTime=.217;
        }
        for(int k=0;k<Count;k++)
        {
            constexpr double dt=1./Rate;
            Time+=dt;Flame+=dt;Hit+=dt;Shift+=dt;HitTail+=dt;VolumeDuck*=.999846;
            DragTime+=dt;KnockTime+=dt;LastPost+=dt;FlutterAge+=dt;
            Acceleration+=(accelTarget-Acceleration)*.000748;
            double t=Time,blip=(Flame<.42?Fuel*exp(-Flame*11.1):0.);
            Rpm+=(Car.rpm-Rpm)*.00124;
            Pedal+=(Car.throttle-Pedal)*.001;
            Boost+=(Car.boost-Boost)*.001;Waste+=(Car.overrun-Waste)*.0014;
            Speed+=(abs(Car.speed)-Speed)*.00046;Skid+=(tire-Skid)*.0011;
            Roof+=(tunnel-Roof)*.00055;
            Cabin+=(double(Camera==3)-Cabin)*.00061;
            Cut+=(double(Car.shift>0.||Car.cut>.15)-Cut)*.003;
            Fade+=(overall-Fade)*.00084;
            const double q=Rpm/8000.,roll=min(1.,Speed/46.);
            double rough=.48*sin(t*4.11)+.29*sin(t*6.74)+.23*sin(t*2.7+sin(t*3.83));
            double hz=Rpm/120.*(1.+rough*(.003+.011*Clamp((1720.-Rpm)/870.))+.0029*sin(t*37.)+.0031*sin(t*17.2));
            Phase+=dt*hz*2.*Pi;if(Phase>2.*Pi)Phase-=2.*Pi;
            TurboPhase+=(16.*hz+1600.*Boost+155.)*dt*2.*Pi;
            if(TurboPhase>2.*Pi)TurboPhase-=2.*Pi;
            double n=Random(),r=Random();
            High+=.35*(n-High);Low+=.025*(n-Low);Road+=.058*(r-Road);
            Breathe+=.24*(r-Breathe);Wind+=.011*(r-Wind);Body+=.008*(n-Body);
            double bottom=Sample(0,.89+q*2.76);
            Slush+=.058*(bottom-Slush);
            double a=Sample(1,(.235+q*.832)*(1.+.005*sin(t*11.)+.005*rough));
            double b=Sample(2,(.262+q*.938)*(1.+.009*sin(t*6.3)-.004*rough));
            BassL+=.0197*(a-BassL);BassR+=.02*(b-BassR);
            double duck=(1.-.295*blip)*(1.-VolumeDuck);
            double gain=(.118+.513*Pedal+.086*q)*(1.-.823*Cut)*duck*(1.+.04*rough+.031*sin(t*34.));
            a=(a-BassL)*gain;b=(b-BassR)*gain*.84;
            // Two offset banks over the crankshaft fundamental, with a firing order component.
            double torque=Pedal*(.69+.63*Boost);
            double scavenge=.58*sin(Phase-.19)+.26*sin(3.*Phase)+.16*sin(5.*Phase+.41);
            double pulseTrain=1.+.29*scavenge+.16*rough;
            double mechanical=.035*sin(4.*Phase)+.039*sin(8.*Phase+.38*scavenge)+.031*sin(16.*Phase+.51*scavenge);
            mechanical+=.015*sin(12.*Phase+.63)+.019*sin(24.*Phase+.69)+.017*sin(5.*Phase);
            mechanical*=pulseTrain;
            double engine=mechanical*(.47+.76*torque)*duck*(1.-.61*Cut)+Slush*(.448+.13*Pedal-.18*q)*duck;
            engine+=Low*(.105+Pedal*.257)*(1.-.53*Cut)+sin(TurboPhase)*(.002+.021*q*q*Boost)*(1.+1.49*Breathe);
            // The two field recordings are flattened to constant RPM at import. Restore
            // the crank-order relationship and crossfade across the induction bands.
            double induction=0.,exhaust=0.;
            if(Rich){
                double bankA=Sample(5,.329+q*1.429);
                double bankB=Sample(6,.643+q*1.816);
                double lope=Sample(7,.721+q*2.046);
                double idle=Clamp((2360.-Rpm)/1340.);
                double air=(.172+.342*Pedal+.249*Boost)*(1.-.822*Cut)*duck;
                double valve=1.-.29*idle+.106*rough;
                induction=(.19+.72*Clamp((q-.3)*2.24))*(bankB*.536)*air;
                exhaust=air*bankA*valve*(1.-.27*q)+lope*(.061+idle*.316+min(.17,Waste*.19));
                engine=engine*.648+exhaust*.915+induction;
                a*=.749;b*=.749;
            }
            if(Dyno){
                // Intake and exhaust banks share the speed variations of the
                // flywheel. The induction bank opens as the boost rises.
                double valve=Clamp(.154+Boost*.836+.369*Acceleration-.377*Waste);
                double rotor=Clamp((q-.237)*4.947+.281*valve,.001,3.999);
                int band=int(rotor);
                double w=rotor-band;
                w=w*w*(3.-2.*w);
                double pitch=hz*(1.+.0011*Low+.00139*rough*(1.-Pedal));
                Order+=pitch*(200.*4./Rate);
                // A physical loop reset would click. A shared phase across
                // all stems supports long pulls without restarting at shifts.
                double foundation=OrderSample(21+band,Order)*(1.-w)+OrderSample(22+band,Order)*w;
                // Track the strongest donor order in quadrature. Reduce its
                // sustained drone without taking the transient out of a pull.
                const double argument=Order*(2.*Pi/200.);
                const double si=sin(argument),co=cos(argument);
                OrderI+=.00118*(foundation*co-OrderI);
                OrderQ+=.00118*(foundation*si-OrderQ);
                double tooth=2.*(OrderI*co+OrderQ*si);
                foundation=(foundation-tooth*(.467-.193*abs(Acceleration)))*(1.+.191*scavenge);
                foundation+=tooth*.143*sin(2.*Phase+.434);
                double top=OrderSample(22+min(3,band),Order*2.);
                Inlet+=(top-Inlet)*(.158+.356*valve);
                OrderLow+=(foundation-OrderLow)*.046;
                OrderHigh+=(foundation-OrderHigh)*.244;
                double tailpipe=OrderLow*1.091+(OrderHigh-OrderLow)*.859+(foundation-OrderHigh)*.207;
                double airbox=Inlet*(.158+.174*valve+.141*q)+.024*top;
                double gate=duck*(1.-.825*Cut)*Clamp((Rpm-889.)/1200.);
                double power=gate*(.217+.474*Pedal+.292*Boost+.071*rough);
                double bite=Clamp(.53+.72*Acceleration);
                double exhaustTone=tailpipe*(.812+.18*bite)+airbox*(.226+.37*bite);
                Muffler+=(exhaustTone-Muffler)*(.164+.073*valve);
                Muffler2+=(Muffler-Muffler2)*.197;
                Turbulence+=.17*(n-Turbulence);
                const double edgeTone=(Turbulence-Low)*(.106+.376*q)*valve*pulseTrain;
                Transmission+=.038*(Muffler-Transmission);
                double resonance=.166*exhaustTone+.324*Muffler+.636*Muffler2+edgeTone*.51;
                resonance+=.248*Transmission*(1.+.857*scavenge);
                engine=engine*(.964-.224*power)+resonance*power;
                a*=.897;b*=.912;
                if(FlutterAge<1.)engine+=Event(26,FlutterAge,BlowPitch)*Surge*.142*(1.-.33*Cabin);
            }
            double hiss=(High-Low)*(.037*Boost+Waste*(.247+.112*sin(t*68.))+Car.steam*.12);
            double road=(Road-Wind)*(.119+.028*sin(Car.s*1.84))*roll+Wind*.539*roll*roll+gravel*.146*roll*Breathe;
            double leftTire=0.,rightTire=0.,leftAsphalt=0.,rightAsphalt=0.;
            for(int track=0;track<4;track++){
                const auto& h=Car.patches[track];
                double speedScale=min(1.3,abs(h.ground)/29.);
                Tyre[track]+=(h.level-Tyre[track])*.0013;
                double pulse=Clamp((h.grit+.31*h.flat)*speedScale,.0,1.);
                double weight=Clamp(h.load*3.65,.08,1.53);
                double loadGain=.772+.263*weight;
                double src=(track&1?r:n)*(track<2?1.:.77);
                Asphalt[track]+=(src-Asphalt[track])*(.052+.006*track+.112*pulse+.043*speedScale);
                Knock[track]+=(Asphalt[track]-Knock[track])*(.016+.004*track);
                double rumble=(Knock[track]*.131+(Asphalt[track]-Knock[track])*(.068+.057*speedScale+.104*pulse))
                              *speedScale*weight;
                if(track&1){rightTire+=Tyre[track]*loadGain;rightAsphalt+=rumble;}
                else{leftTire+=Tyre[track]*loadGain;leftAsphalt+=rumble;}
            }
            TreadL+=(leftAsphalt-TreadL)*.27;TreadR+=(rightAsphalt-TreadR)*.27;
            Coupled+=(Car.meanSlip-Coupled)*.001;
            Edge+=(gravel-Edge)*.0012;
            double e1=Sample(3,.764+.055*sin(t*4.1)+.119*roll-.073*Coupled)*(.37*Skid+.344*leftTire)*.433;
            double e2=Sample(4,1.066+roll*.163-.039*rough+.094*Coupled)*(.373*Skid+.366*rightTire)*.522;
            double scrape=Car.grind*(.68+.32*roll)*(.51*(Breathe-Wind)+(Car.lane>0?.066*sin(t*7452.)+.14*n:1.23*Low));
            double crash=0.;
            if(Hit<1.14){
                double x=Hit;
                crash=HitAmp*(1.82*exp(-x*21.)*sin(x*(658.-814.*min(.23,x)))+1.81*(n*.48+Low*3.6)*exp(-x*14.));
                crash+=HitAmp*(.27*sin(x*4918.)+.21*sin(x*7332.))*exp(-x*8.6)*(HitPan>0?1.:.27);
                for(double delay:{.047,.088,.15,.183,.269,.334})
                    if(x>delay)crash+=HitAmp*(1.-delay*2.36)*exp((delay-x)*68.)*(.48*n+.31*sin(19630.*x));
            }
            double oldBody=0.;
            if(Hazards){
                if(Hit<2.6){
                    double body=Event(15,Hit,ImpactRate*(HitPan>0?.51:.361));
                    double glass=Event(17,Hit,ImpactRate*1.017);
                    double crunch=Event(18,Hit-.011,ImpactRate*.911);
                    double light=Event(16,Hit-.032,ImpactRate*.69);
                    double intrusion=Clamp((HitAmp-.426)*1.96);
                    double wallLoss=HitPan>0?.386:.722;
                    crash=crash*.497+HitAmp*(body*.594+light*.341*wallLoss
                         +intrusion*(glass*1.09+crunch*(.511+.19*Sign(HitAngle))));
                }
                if(HitTail<2.37)oldBody=OldHit*(.29*Event(17,HitTail,OldRate*1.017)+.172*Event(18,HitTail,OldRate*.911));
                scrape*=.93+.28*sin(t*123.2)*sin(t*32.4);
            }
            if(Dyno){
                // Hysteresis keeps the rail singing across adjacent short contacts.
                DragVolume+=(railPressure-DragVolume)*(railPressure>DragVolume?.0028:.000117);
                DragSpeed+=(scuffSpeed-DragSpeed)*.00192;
                DragMix+=((Car.lane>0?.871:.469)-DragMix)*.00034;
                if(DragVolume>.00036||KnockTime<1.77){
                    double flow=.36+.572*DragSpeed+.074*rough;
                    if(DragHead>.873)DragHead-=.74;
                    if(DragBass>1.64)DragBass-=1.567;
                    DragHead+=dt*(.284+.458*flow);
                    DragBass+=dt*(.498+.462*flow);
                    double squeal=Event(19,DragHead,1.);
                    if(DragHead>.74)squeal+=(Event(19,DragHead-.74,1.)-squeal)*Clamp((DragHead-.74)/.133);
                    double grind=Event(20,DragBass,.841);
                    if(DragBass>1.567)grind+=(Event(20,DragBass-1.567,.841)-grind)*Clamp((DragBass-1.567)/.073);
                    DragMix=Clamp(DragMix);
                    Post+=dt*(.5+Speed/2.602);
                    if(Post>=1.){
                        Post-=1.;
                        PostType=Random()>.24?27:28;
                        LastPost=0.;
                        PostAmplitude=DragVolume*(.241+.091*Random());
                    }
                    double support=Event(PostType,LastPost,(.474+.288*DragSpeed))*PostAmplitude;
                    double texture=grind*(1.033-.7*DragMix)+squeal*(.28+.414*DragMix);
                    scrape=.237*scrape+texture*DragVolume*(.883+.618*roll)+support;
                    // One damaged component continues to vibrate on the body
                    // as the driver pulls away, even after a short brush.
                    if(KnockTime<1.715){
                        double ring=Event(19,KnockTime-.092,.511)*.421+Event(27,KnockTime-.238,.37)*.377;
                        ring+=Event(28,KnockTime-.597,.391)*.139;
                        BodyRing+=.246*(ring-BodyRing);
                        scrape+=BodyRing*KnockGain*KnockGain;
                    }
                }
            }
            ArrivalTime+=dt;
            double bottomOut=0.;
            if(ArrivalTime<.426){
                const double u=ArrivalTime*ArrivalPitch;
                const double first=exp(-29.4*u)*(.75*sin((613.-1237.*u)*u)+3.2*Low+.379*Breathe);
                const double second=u>.034?exp(-22.84*(u-.034))*(.373*sin((u-.034)*356.)+1.74*Body):0.;
                const double loose=Dyno?.36*Event(27,u-.014,.453)+.159*Event(28,u-.072,.376):0.;
                bottomOut=ArrivalPower*(first+second+loose);
            }
            double fire=0.;
            if(Flame<.55){
                double g=LastBurst*2.39996323;
                double taste=sin(g);
                double pitch=BurstSpeed+.101*taste;
                double ramp=Clamp(Flame/BurstAttack);ramp=ramp*ramp*(3.-2.*ramp);
                double s=LastBurst%5==0?.817:1.;
                double raw=0.;
                if(Rich){
                    int start=8+((LastBurst*7+(Car.gear>1?2:1))%4);
                    raw=Event(start,Flame,pitch)*(.903+.221*taste);
                    double first=.077+.049*sin(2.*g+.731)+.036*(1.-BurstEnergy);
                    if(Fuel>.31&&taste<.87)raw+=.509*Event(12+LastBurst%3,Flame-first,1.06+.118*sin(g+.47));
                    if(Fuel>.57&&taste<-.12)raw+=.433*Event(12+(LastBurst+2)%3,Flame-.142-.036*cos(4.*g),.873-.19*taste);
                    if(Fuel>.71&&taste<-.65)raw+=.314*Event(10,Flame-.228-.039*taste,.776);
                }
                BurstColour+=(raw-BurstColour)*(.139+.603*BurstEnergy);
                raw=(1.-.293*BurstEnergy)*BurstColour+.302*BurstEnergy*raw;
                double ms=Flame*(.716+.188*taste+.177*BurstEnergy);
                double thump=exp(-ms*31.)*(.56*sin(ms*(639.-903.*ms))+.146*(High-Low)+.244*Low);
                fire=Fuel*s*ramp*(1.-.247*Cabin)*(raw*(.924+.212*taste)+thump*(Rich?.71+.43*BurstEnergy:1.44))*(.38+.79*FlameEcho);
            }
            if(Shift<.26)engine+=exp(-Shift*36.)*(.21*sin(Shift*521.)+.099*n);
            for(int channel=0;channel<2;channel++)
            {
                double sign=channel==0?-1.:1.;
                double out=(engine+a*(.58-sign*.248)+b*(.58+sign*.248)+hiss+fire*(.68+.066*sign))*(1.+sign*pan);
                out+=road*(1.+sign*.109)+e1*(.76-sign*.416)+e2*(.674+sign*.374);
                out+=TreadL*(.764-sign*.43)+TreadR*(.764+sign*.43)+oldBody*(1.+sign*OldPan);
                out+=Edge*Breathe*.088*roll;
                out+=bottomOut*(1.+sign*ArrivalPan);
                out+=crash*(1.+sign*HitPan)+scrape*(.899+sign*DragPan*.86);
                auto& delay=channel?DelayR:DelayL;
                auto& other=channel?DelayL:DelayR;
                double gallery=delay[(Pos-(channel?3629:3153))&8191]*.349+other[(Pos-5581)&8191]*.313;
                double echo=(.159+.009*Car.lane)*(1.+sign*.42*cos(Bearing))*delay[(Pos-cliff)&8191];
                delay[Pos]=float(Clamp(out+Roof*gallery*.69,-1.2,1.2));
                out+=gallery*Roof+echo*(1.-Roof);
                double& lp=channel?Right:Left;
                lp+=(out-lp)*(.812-.559*Cabin-.137*(1.-back)*(1.-Cabin));
                out=lp*(1.-.15*Cabin)*Fade;
                Out[k*2+channel]=int16_t(29620.*tanh(out*1.46));
            }
            Pos=(Pos+1)&8191;
        }
    }
};
}
