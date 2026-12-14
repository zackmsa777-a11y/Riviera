#include "RivieraDrive.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/PlayerController.h"
#include "UnrealClient.h"
using namespace Riviera;

void ARivieraDrive::UpdateView(double dt)
{
    const double v=std::abs(Car.speed),rad=180./Riviera::Pi;
    const double shake=Car.hitLevel,clock=Car.hitTime;
    FVector origin=GetActorLocation(),pos;
    FRotator a=GetActorRotation(),rotation;
    const double yaw=Yaw(Car.s)+Car.heading;
    const double slip=atan2(Car.side,FMath::Max(6.,v));
    double target=yaw+Clamp(slip*Clamp(Car.speed*.18,-.78,1.)*(.56+.19*Car.slide),-.81,.81)-Car.steer*.021*Clamp(v/74.);
    // During an impact the camera follows the moving centre of mass.
    // Looking along the nose during a fast spin whips the view through 180 degrees.
    if(Car.hits==0)InertialView=0.;
    const double translation=hypot(Car.speed,Car.side);
    const double follow=Clamp((Car.releaseTime-.04)*5.)*Clamp((translation-4.)*.125);
    InertialView+=(follow-InertialView)*Damp(follow>InertialView?27.:2.93,dt);
    if(InertialView>.001){
        const double motion=yaw+atan2(Car.side,Car.speed);
        const double anchor=Yaw(Car.s)+Clamp(Arc(motion-Yaw(Car.s)),-.86,.86)*.53;
        const double weight=FMath::Max(InertialView,Clamp(std::abs(Car.yawRate)*.46)*Clamp(InertialView*11.));
        target=anchor+Arc(target-anchor)*(1.-weight);
    }
    if(bResetView||LastCamera!=Camera){
        CameraYaw=target;LastCamera=Camera;bResetView=false;
    }
    CameraYaw=target+Clamp(Arc(CameraYaw-target)*exp(-dt*(10.9-2.4*Car.slide)),-.48,.48);
    VelocityFov+=(Clamp(FMath::Lerp(v,translation,InertialView)/74.)-VelocityFov)*Damp(5.,dt);
    double jolt=shake*(6.8*sin(clock*107.)+2.5*sin(clock*57.));
    double speedVib=VelocityFov*.3*(sin(Car.s*1.23)+.4*sin(Car.s*.49));
    double kick=shake*Car.hitSide*exp(-clock*2.);
    int mode=(Camera>1&&(bBackward||bOrbiting||bHoldView||std::abs(Orbit)>.09))?0:Camera;
    double fov;
    if(mode==3)
    {
        FVector Seat(10.5+1.7*kick,-36.5+.93*Car.roll+5.2*kick,98.2+.17*jolt+.27*speedVib);
        pos=Coachwork->GetComponentTransform().TransformPosition(Seat);
        rotation=FRotator(a.Pitch-8.82+Car.pitch*39.+jolt*.026,a.Yaw+.15*slip*rad*Clamp(v/19.),a.Roll-Car.roll*36.+kick*1.6);
        fov=90.4+VelocityFov*3.2;
    }
    else if(mode==2)
    {
        pos=Coachwork->GetComponentTransform().TransformPosition(FVector(100.7,0.,114.3+jolt*.41+speedVib*.81));
        rotation=FRotator(a.Pitch-7.33+Car.pitch*35.+jolt*.04,a.Yaw,a.Roll-Car.roll*29.+kick*1.36);
        fov=80.6+VelocityFov*7.5;
    }
    else
    {
        double radius=mode==0?5.521+.987*VelocityFov:7.67+.69*VelocityFov;
        double baseHeight=mode==0?1.476+.301*VelocityFov:2.61+.16*VelocityFov;
        int preset=Run==TEXT("Framing")&&Frames>=105?(Frames-105)/144:0;
        if(preset==1){radius=5.81;baseHeight=1.508;}
        if(preset==2){radius=4.776;baseHeight=1.438;}
        double lift=mode==0&&!bPhoto?.02672*pow(std::abs(cos(Orbit)),1.434):0.;
#if WITH_EDITOR
        if(Run==TEXT("GoldenStudy"))lift=.02672;
#endif
        baseHeight+=lift*5.056;
        double high=Clamp(baseHeight+OrbitLift,.22,7.2);
        double az=CameraYaw+Orbit+(bBackward?Pi:0.);
        double local=az-Yaw(Car.s),x=-sin(local)*radius,z=cos(local)*radius;
        double curve=(Yaw(Car.s+.5)-Yaw(Car.s-.5))*z*z*.5;
        double available=FMath::Max(.55,x>0?8.01-Car.lane+curve:8.04+Car.lane-curve);
        double blendIn=FMath::Max(.44,available-1.14);
        double length=radius;
        if(std::abs(x)>blendIn){
            x=Sign(x)*(blendIn+(available-blendIn)*(1.-exp(-(std::abs(x)-blendIn)/FMath::Max(.05,available-blendIn))));
            length=hypot(x,z);high+=FMath::Min(3.06,(radius-length)*.95);
            az=Yaw(Car.s)+atan2(-x,z);
        }
        if(Car.s>1372&&Car.s<1512)high=FMath::Min(4.82,high);
        double grade=FMath::DegreesToRadians(a.Pitch)*cos(az-yaw)-FMath::DegreesToRadians(a.Roll)*sin(az-yaw);
        const FVector Forward(cos(az),sin(az),0.),Right(-sin(az),cos(az),0.);
        pos=origin-Forward*(length*100)+Right*(kick*12.+PanX*100.)+FVector(0,0,100.*(high-grade*length+PanY)+jolt+speedVib);
        double pitch=-atan2(high-baseHeight+radius*(mode==0?(preset==1?.122:preset==2?.141:.10725+lift):.208),length);
        double zoom=Clamp((Zoom-1.)*2.54);
        double tight=Clamp((radius-length)*1.25);
        pitch+=(-atan2(high-.56,length-1.23*pow(std::abs(cos(az-yaw)),2.4))-pitch)*FMath::Max(tight,zoom);
        if(bPhoto)pitch=-atan2(high-.61,FMath::Max(.33,length-.31*pow(std::abs(cos(az-yaw)),2.4)));
        rotation=FRotator((pitch+grade)*rad+jolt*.059,az*rad+shake*.67*sin(clock*76.),a.Roll*.29-Car.roll*14.+kick*2.14);
        fov=((mode==0?(preset==1?62.15:preset==2?80.04:66.93):79.2)+VelocityFov*(mode==0?14.62:8.9)+shake*1.6+tight*21.)/Zoom;
    }
    if(bPhoto){
        fov=(64.+4.2*VelocityFov)/Zoom;
        auto& P=Lens->PostProcessSettings;
        P.bOverride_DepthOfFieldFocalDistance=true;
        P.bOverride_DepthOfFieldFstop=true;
        P.bOverride_DepthOfFieldSensorWidth=true;
        P.DepthOfFieldSensorWidth=36.f;
        double distance=FVector::DotProduct(origin+FVector(0,0,62)-pos,rotation.Vector());
        double skin=81.+106.*pow(std::abs(cos(rotation.Yaw/rad-yaw)),2.);
        P.DepthOfFieldFocalDistance=Aperture?float(FMath::Max(52.,distance-skin+FocusShift*100)):0.f;
        P.DepthOfFieldFstop=Aperture==1?2.8f:1.4f;
    }
    if(bIntro||IntroFade>0.){
        double t=IntroTime;
        double offset=(IntroFade==1.?0.:1.-IntroFade);
        double travel=offset*offset*(3.-2.*offset);
        double az=(-37.-8.*sin(t*.208)-143.*travel)*Pi/180.;
        double radius=(639.+31.*cos(t*.31))*(1.-travel)+travel*506.6;
        double h=91.+13.*sin(t*.213)+travel*61.6;
        FVector hero=origin+a.RotateVector(FVector(cos(az)*radius,sin(az)*radius,h));
        FRotator angle=(origin+a.RotateVector(FVector(0,0,65.))-hero).Rotation();
        angle.Yaw-=10.75*(1.-travel);
        pos=FMath::Lerp(hero,pos,FMath::Square(travel));
        rotation=FQuat::Slerp(angle.Quaternion(),rotation.Quaternion(),FMath::Square(travel)).Rotator();
        fov=55.+(fov-55.)*travel;
    }
    if(Run==TEXT("Studio")){
        double az=Frames<440?144:Frames<480?-41:Frames<660?29:Frames<770?-36:Frames<880?111:Frames<991?154:-53;
        double radius=Frames<440?518.:Frames<660?563.:Frames<770?636.:707.;
        double h=Frames<440?83.:Frames<660?126.:Frames<770?92.:113.;
        double aim=Frames<440?-62.:Frames<660?31.:0.;
        pos=origin+a.RotateVector(FVector(cos(az*Pi/180.)*radius,sin(az*Pi/180.)*radius,h));
        rotation=(origin+a.RotateVector(FVector(aim,0,60.))-pos).Rotation();fov=55.;
    }
    if(Run==TEXT("Driver")&&Camera==0){
        int id=(Frames-88)/53;
        const FVector offset=id==9?FVector(258,-94,139):id==10?FVector(58,-231,117):FVector(357,-178,114);
        pos=origin+a.RotateVector(offset);
        rotation=(origin+a.RotateVector(FVector(13,-34,93))-pos).Rotation();fov=id==9?23.:id==10?36.:43.;
    }
    const bool galleryPhoto=Run==TEXT("Photos")&&Frames>=145;
    const bool checking=Run==TEXT("PortraitStudy")&&Frames>=119;
    if(galleryPhoto||checking){
        int variant=(Frames-119)/32;
        double az=Frames>=350?134:Frames>=247?-38:36;
        double height=Frames>=350?98:Frames>=247?87:95;
        double radius=Frames>=350?643.:610.;
        if(checking){
            az=variant>=12?134.:141.;
            height=variant>=12?98.:128.;
            radius=variant>=12?643.:610.;
        }
        pos=origin+a.RotateVector(FVector(cos(az*Pi/180.)*radius,sin(az*Pi/180.)*radius,height));
        rotation=(origin+FVector(0,0,65)-pos).Rotation();fov=55.;
    }
    if(!bPhoto){
        // A wide aperture on the title camera lets the shell separate from
        // the rocks. Rack to infinity before entering either driving view.
        auto& pp=Lens->PostProcessSettings;
        const bool framing=galleryPhoto||checking;
        const bool portrait=framing||((bIntro||IntroFade>.31)&&Quality>0);
        pp.bOverride_DepthOfFieldFocalDistance=portrait;
        pp.bOverride_DepthOfFieldFstop=portrait;
        pp.bOverride_DepthOfFieldSensorWidth=portrait;
        if(portrait){
            double range=FVector::DotProduct(origin+FVector(0.,0.,65.)-pos,rotation.Vector());
            pp.DepthOfFieldFocalDistance=float(FMath::Max(184.,range-99.));
            pp.DepthOfFieldFstop=float(framing?1.61:1.56+14.*FMath::Pow(1.-IntroFade,2.));
            pp.DepthOfFieldSensorWidth=framing?51.f:49.f;
        }
        else pp.DepthOfFieldFocalDistance=0.f;
    }
    if(APlayerController* PC=Cast<APlayerController>(GetController())){
        int32 X=0,Y=0;PC->GetViewportSize(X,Y);
        if(X>0&&Y>0){
            const double aspect=double(X)/Y;
            double wide=2.*atan(tan(fov/rad*.5)*aspect/(16./9.))*rad;
            fov=FMath::Max(fov,wide);
        }
    }
    Lens->SetWorldLocationAndRotation(pos,rotation);
    Lens->SetFieldOfView(float(Clamp(fov,8.,121.)));
}

