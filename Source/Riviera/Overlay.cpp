#include "RivieraDrive.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "CanvasItem.h"
#include "RenderUtils.h"
#include "Styling/CoreStyle.h"
#include "Fonts/FontMeasure.h"
#include "Framework/Application/SlateApplication.h"
#include "Rendering/SlateRenderer.h"

using namespace Riviera;
namespace {
FString FormatDuration(double t)
{
    return t>0.?FString::Printf(TEXT("%d:%05.2f"),int(t/60.),fmod(t,60.)):FString(TEXT("--:--.--"));
}
FLinearColor Ink(float r,float g,float b,float a=1.f){return {r,g,b,a};}
const auto Ice=Ink(.22f,.84f,1.f),Pearl=Ink(.98f,.99f,1.f),Gun=Ink(.006f,.012f,.023f),Mist=Ink(.58f,.699f,.826f),Fire=Ink(1.f,.107f,.043f);
}
void ARivieraHUD::DrawHUD()
{
    Super::DrawHUD();
    if(!Canvas||!PlayerOwner)return;
    const auto* D=Cast<ARivieraDrive>(PlayerOwner->GetPawn());
    if(!D||D->Road.Num()<1601||D->PhotoSkip>0)return;
    auto& S=D->Car;
    double k=FMath::Min(Canvas->SizeX/1920.,Canvas->SizeY/1080.);
    if(k<.05)return;
    double W=Canvas->SizeX/k,H=Canvas->SizeY/k;
    TArray<FCanvasUVTri> geometry;
    geometry.Reserve(2980);
    auto tri=[&](FVector2D a,FVector2D b,FVector2D c,FLinearColor ca,FLinearColor cb,FLinearColor cc){
        auto& face=geometry.AddDefaulted_GetRef();
        face.V0_Pos=a;face.V1_Pos=b;face.V2_Pos=c;
        face.V0_UV=face.V1_UV=face.V2_UV=FVector2D::ZeroVector;
        face.V0_Color=ca;face.V1_Color=cb;face.V2_Color=cc;
    };
    auto submit=[&](){
        if(geometry.Num()==0)return;
        FCanvasTriangleItem item(geometry,GWhiteTexture);
        item.BlendMode=SE_BLEND_Translucent;
        Canvas->DrawItem(item);geometry.Reset();
    };
    auto line=[&](double x,double y,double u,double v,double thick,FLinearColor color){
        const FVector2D a(x*k,y*k),b(u*k,v*k);
        FVector2D w=(b-a).GetSafeNormal();
        if(w.IsNearlyZero())return;
        FVector2D normal(-w.Y,w.X);
        double r=thick*k*.5;
        double inner=FMath::Max(.018,r-.54),outer=r+.59;
        color.A*=float(FMath::Min(1.,2.12*r));
        FLinearColor transparent=color;transparent.A=0.f;
        auto band=[&](double f,double t,FLinearColor start,FLinearColor end){
            FVector2D p=a+normal*f,q=b+normal*f,l=a+normal*t,h=b+normal*t;
            tri(p,q,h,start,start,end);tri(h,l,p,end,end,start);
        };
        band(-outer,-inner,transparent,color);
        band(-inner,inner,color,color);
        band(inner,outer,color,transparent);
    };
    auto rect=[&](double x,double y,double w,double h,FLinearColor color){
        DrawRect(color,float(x*k),float(y*k),float(w*k),float(h*k));
    };
    auto text=[&](const FString& label,double x,double y,double sz,FLinearColor color=FLinearColor::White,int align=0,const TCHAR* font=TEXT("Bold"),int spacing=0,bool shadow=true){
        auto face=FCoreStyle::GetDefaultFontStyle(font,FMath::Max(6,FMath::RoundToInt(sz*k)));
        face.LetterSpacing=spacing;
        FCanvasTextItem item(FVector2D(x*k,y*k),FText::FromString(label),face,color);
        // In 5.9 the runtime text path validates the UFont even with explicit Slate data.
        item.Font=GEngine->GetMediumFont();
        item.bCentreY=true;
        if(align==0)item.bCentreX=true;
        if(align>0&&FSlateApplication::IsInitialized()){
            auto measure=FSlateApplication::Get().GetRenderer()->GetFontMeasureService();
            item.Position.X-=measure->Measure(label,face).X;
        }
        if(shadow)item.EnableShadow(Ink(0,0,0,.76f),FVector2D(.8*k,1.8*k));
        Canvas->DrawItem(item);
    };
    auto arc=[&](double x,double y,double r,double start,double end,double width,FLinearColor color,int pieces){
        FVector2D last = FVector2D::ZeroVector;
        for(int i=0;i<=pieces;i++){
            double a=(start+(end-start)*i/pieces)*Pi/180.;
            FVector2D p(x+cos(a)*r,y+sin(a)*r);
            if(i)line(last.X,last.Y,p.X,p.Y,width,color);last=p;
        }
    };
    if(D->bPhoto)
    {
        if(!D->bPhotoUI)return;
        rect(52,49,6,49,Ice);
        text(TEXT("PHOTO MODE"),77,73,26,Pearl,-1,TEXT("BlackItalic"),120);
        text(FString::Printf(TEXT("%.1fx     /     EV %+.1f     /     %s"),D->Zoom,D->EV,D->Aperture==1?TEXT("f/2.8"):D->Aperture?TEXT("f/1.4"):TEXT("DEEP FOCUS")),W-56.,72,17,Pearl,1,TEXT("Bold"),86);
        if(D->Aperture)text(FString::Printf(TEXT("FOCUS OFFSET    %+.2f m"),D->FocusShift),W-56.,110.,14,Ice,1,TEXT("Bold"),48);
        rect(48,H-133,W-96,93,Ink(.004f,.009f,.016f,.858f));
        rect(48,H-133,5,93,Ice);
        if(D->bPad){
            text(TEXT("RS   Orbit       LS   Pan       LT / RT   Zoom       UP / DOWN   Exposure       RB   Aperture       LEFT / RIGHT   Focus"),82,H-105,16,Pearl,-1,TEXT("Medium"));
            text(TEXT("X   Time of day      RS CLICK   Paint      Y   Hide controls      LB   Reset      B   Exit photo mode"),82,H-69,16,Mist,-1,TEXT("Medium"));
        }else{
            text(TEXT("DRAG   Orbit       RIGHT DRAG   Pan       SCROLL   Zoom       E / X   Exposure       B   Aperture       Z / V   Focus"),82,H-105,16,Pearl,-1,TEXT("Medium"));
            text(TEXT("N   Time of day       P   Paint       H   Hide controls       R   Reset       TAB   Exit photo mode"),82,H-69,16,Mist,-1,TEXT("Medium"));
        }
        rect(W-385,H-116,308,60,D->PhotoTime>0?Pearl:Ice);
        text(D->PhotoTime>0?TEXT("PHOTO SAVED"):D->bPad?TEXT("A    SAVE PHOTO"):TEXT("ENTER    SAVE PHOTO"),W-231,H-86,16,Gun,0,TEXT("BlackItalic"),89,false);
        return;
    }
    if(D->bMenu)
    {
        rect(0,0,W,H,Ink(.002f,.007f,.017f,.48f));
        rect(0,0,808,H,Ink(.004f,.009f,.018f,.926f));
        double y=(H-1016)*.5;
        text(TEXT("R I V I E R A"),82,y+50,16,Ice,-1,TEXT("BlackItalic"),100);
        text(D->bIntro?TEXT("SETTINGS"):TEXT("PAUSED"),77,y+126,58,Pearl,-1,TEXT("BlackItalic"));
        text(TEXT("CHIRON  /  W16"),728,y+147,14,Mist,1,TEXT("Bold"),130);
        const TCHAR* labels[]={D->bIntro?TEXT("Back"):TEXT("Resume"),TEXT("Time of day"),TEXT("Paint"),TEXT("Camera"),TEXT("Stability assist"),TEXT("Gearbox"),TEXT("Graphics"),TEXT("Motion blur"),TEXT("Sound"),TEXT("Controller vibration"),TEXT("Repair and rejoin"),TEXT("Restart lap"),TEXT("Return to title"),TEXT("Quit to desktop")};
        const TCHAR* paints[]={TEXT("French blue"),TEXT("Atlantic"),TEXT("Pearl"),TEXT("Rouge"),TEXT("Obsidian")};
        const TCHAR* modes[]={TEXT("Chase"),TEXT("Chase far"),TEXT("Hood"),TEXT("Cockpit")};
        const TCHAR* settings[]={TEXT("Performance"),TEXT("Adaptive"),TEXT("High")};
        const TCHAR* vibrate[]={TEXT("Off"),TEXT("Light"),TEXT("Full")};
        const TCHAR* choices[]={TEXT(""),D->bNight?TEXT("Night"):TEXT("Golden hour"),paints[D->Finish],modes[D->Camera],S.assist?TEXT("On"):TEXT("Off"),S.manual?TEXT("Manual"):TEXT("Automatic"),settings[D->Quality],D->bBlur?TEXT("On"):TEXT("Off"),D->bMuted?TEXT("Off"):TEXT("On"),vibrate[D->Vibration],TEXT(""),TEXT(""),D->bConfirmed&&D->MenuRow==12?TEXT("Confirm"):TEXT(""),D->bConfirmed&&D->MenuRow==13?TEXT("Confirm"):TEXT("")};
        for(int slot=0;slot<Riviera::Menu::Size(D->bIntro);slot++){
            int32 i=Riviera::Menu::Item(slot,D->bIntro);
            double at=y+Riviera::Menu::Top+Riviera::Menu::Pitch*slot;
            bool chosen=i==D->MenuRow;
            if(chosen){rect(72,at-23,664,46,Ice);rect(62,at-23,5,46,Pearl);}
            else if(i>0)rect(82,at-26,646,1,Ink(.23f,.28f,.35f,.24f));
            text(labels[i],97,at,20,chosen?Gun:Pearl,-1,TEXT("Bold"),2,false);
            FString value(choices[i]);
            if(chosen&&i>0&&i<Riviera::Menu::SettingCount)value=TEXT("<   ")+value+TEXT("   >");
            text(value,707,at,16,chosen?Gun:Mist,1,TEXT("Medium"),13,false);
        }
        text(D->bPad?TEXT("D-PAD   Select         A   Apply         B   Back"):TEXT("ARROWS   Select         ENTER   Apply         ESC   Resume"),80,y+962,15,Mist,-1);
        double x=W-114;
        text(TEXT("DRIVER CONTROLS"),x,H-455,20,Ice,1,TEXT("BlackItalic"),100);
        const TCHAR* rows[]={TEXT("W / S    Throttle and brake"),TEXT("A / D    Steer       SPACE    Handbrake"),TEXT("C    Camera       Q    Look back"),TEXT("N    Day or night       P    Paint       Y    Wing"),TEXT("G    Manual       E / X    Shift       V    Assist"),TEXT("T    Telemetry       H    HUD       F    Fullscreen"),TEXT("Drag to orbit     |     Scroll to zoom when parked"),TEXT("TAB    Photo mode       F12    Save photo")};
        const TCHAR* padRows[]={TEXT("RT / LT    Throttle and brake"),TEXT("LEFT STICK    Steer       A    Handbrake"),TEXT("Y    Camera       LB    Look back"),TEXT("X    Day or night       RS    Paint"),TEXT("RB    Manual       D-PAD LEFT / RIGHT    Shift"),TEXT("D-PAD UP    Telemetry       DOWN    Assist"),TEXT("RIGHT STICK    Orbit       VIEW    Repair"),TEXT("LEFT STICK CLICK    Photo mode")};
        for(int i=0;i<8;i++)text(D->bPad?padRows[i]:rows[i],x,H-402+i*42,17,Pearl,1,TEXT("Medium"));
        return;
    }
    if(D->PhotoTime>0)text(TEXT("PHOTO SAVED"),W*.5,H-90.,16,Ice,0,TEXT("BlackItalic"),128);
    if(D->bHide)return;
    if(D->bIntro)
    {
        double x=111,y=H*.5-56;
        for(int i=0;i<303;i++){
            double q=double(i)/303.;
            rect(q*1212.,0,4.,H,Ink(.003f,.008f,.019f,float(.858*(1.-q*q)*(.978-q*.651))));
        }
        double glide=FMath::Max(0.,1.-D->IntroTime*1.5);
        x-=glide*glide*25.;
        for(int i=0;i<3;i++)line(x+4+13*i,y-137,x+19+13*i,y-164,7,i==2?Pearl:Ice);
        submit();
        text(TEXT("CÔTE D’AZUR"),x+67,y-151,17,Pearl,-1,TEXT("Bold"),289);
        text(TEXT("RIVIERA"),x-6,y-44,108,Pearl,-1,TEXT("BlackItalic"),-34);
        text(TEXT("BUGATTI  CHIRON"),x+6,y+62,26,Pearl,-1,TEXT("Bold"),154);
        text(TEXT("W16    /    8.0 L    /    1 500 PS"),x+6,y+110,17,Mist,-1,TEXT("Medium"),114);
        if(S.bestLap>0.||S.bestDrift>0.){
            text(TEXT("PERSONAL BESTS"),x+6,y+181,13,Ice,-1,TEXT("Bold"),161);
            text(FString::Printf(TEXT("LAP   %s      /      DRIFT   %.0f m"),*FormatDuration(S.bestLap),S.bestDrift),x+6,y+216,16,Pearl,-1,TEXT("Bold"),53);
        }
        double button=H-175;
        rect(x+4,button-34,271,68,D->HoverButton==0&&!D->bPad?Pearl:Ice);
        rect(x-6,button-34,5,68,Pearl);
        text(D->bPad?TEXT("A"):TEXT("ENTER"),x+52,button,13,Gun,0,TEXT("Black"),47,false);
        rect(x+96,button-15,1.5,30,Ink(.001f,.011f,.024f,.38f));
        text(TEXT("DRIVE"),x+180,button,21,Gun,0,TEXT("BlackItalic"),96,false);
        // Replay buttons run the same inputs and physics as the downloadable films.
        const TCHAR* demos[]={TEXT("COAST RUN"),TEXT("CRASH TEST"),TEXT("TUNNEL RUN")};
        const TCHAR* padKey[]={TEXT("LEFT"),TEXT("RIGHT"),TEXT("UP")};
        const TCHAR* driveKey[]={TEXT("1"),TEXT("2"),TEXT("3")};
        for(int i=0;i<3;i++){
            const double bx=x+300+i*236;
            const bool hover=D->HoverButton==i+1&&!D->bPad;
            rect(bx,button-34,222,68,hover?Ink(.011f,.073f,.146f,.95f):Ink(.004f,.011f,.024f,.806f));
            if(hover)rect(bx,button+30,222,4,Ice);
            text(D->bPad?padKey[i]:driveKey[i],bx+33,button,13,Ice,0,TEXT("Black"),37,false);
            rect(bx+63,button-14,1,28,Ink(.68f,.793f,.939f,.39f));
            text(demos[i],bx+80,button-8,16,Pearl,-1,TEXT("BlackItalic"),59,false);
            text(i==1?TEXT("DEMO    /    20 S"):TEXT("DEMO    /    30 S"),bx+81,button+14,11,Mist,-1,TEXT("Bold"),87,false);
        }
        text(D->bPad?TEXT("X    TIME OF DAY       RS    PAINT"):TEXT("N   TIME OF DAY       P   PAINT       ESC   SETTINGS"),x+6,button+83,13,Pearl,-1,TEXT("Bold"),115);
        text(TEXT("LA CORNICHE"),W-105,H-131,18,Pearl,1,TEXT("Bold"),178);
        text(D->bNight?TEXT("NIGHT   /   1.6 KM"):TEXT("GOLDEN HOUR   /   1.6 KM"),W-105,H-91,13,Ice,1,TEXT("Bold"),155);
        return;
    }
    if(D->IntroFade>.05)return;
    // Analog outer scale, a gear indicator, and a contour of the next section of road.
    double x=W-191.,y=H-166.;
    if(!D->bInside){
        double progress=Clamp(S.rpm/8000.);
        const auto shade=Ink(0,0,.002f,.62f);
        arc(x,y,147,167,373,5.,shade,88);
        arc(x,y,147,167,373,1.92,Pearl,88);
        arc(x,y,147,347,373,4.,Fire,18);
        arc(x,y,145,167,167+206*progress,1.76,progress>.87?Fire:Pearl,58);
        for(int i=0;i<=32;i++){
            double a=(167+206.*i/32.)*Pi/180.;
            int l=i%4==0?132:141;
            auto color=i>=28?Fire:Pearl;
            if(i%4)color.A*=.73f;
            line(x+cos(a)*l,y+sin(a)*l,x+cos(a)*146,y+sin(a)*146,i%4?1.03:2.33,color);
            if(i%4==0)text(FString::FromInt(i/4),x+cos(a)*114.,y+sin(a)*114.,17,color,0,TEXT("BoldItalic"));
        }
        double a=(167.+206.*progress)*Pi/180.;
        line(x+cos(a)*17.,y+sin(a)*17.,x+cos(a)*147.,y+sin(a)*147.,6,shade);
        line(x+cos(a)*17.,y+sin(a)*17.,x+cos(a)*147.,y+sin(a)*147.,3.65,Pearl);
        text(TEXT("x 1000 RPM"),x,y-56,12,Mist,0,TEXT("BoldItalic"),23);
        text(FString::Printf(TEXT("%03d"),FMath::RoundToInt32(S.Kmh())),x-26,y+51,58,Pearl,0,TEXT("Italic"),-25);
        line(x+53,y+106,x+70,y+25,1.74,Pearl);
        text(TEXT("KM/H"),x-23,y+101,14,Pearl,0,TEXT("BoldItalic"),245);
        text(S.gear<0?FString(TEXT("R")):S.gear?FString::FromInt(S.gear):FString(TEXT("N")),x+102,y+64,37,S.manual?Ice:Pearl,0,TEXT("BoldItalic"));
        if(S.manual)text(TEXT("M"),x+105,y+104,11,Ice);
    }
    // Display the real centre line. Look ahead to frame the next sector even
    // when it curves away from the car. Preserve the car's heading during a slide.
    const FVector origin=D->Place(S.s,S.lane);
    const double tt=Yaw(S.s),body=tt+S.heading;
    FVector tangent=D->Place(S.s+574.)-origin;
    double dir=tt+Arc(atan2(tangent.Y,tangent.X)-tt)*.663+S.heading*.136;
    const double mx=D->bInside?121.:157.,my=H-(D->bInside?91.:113.);
    auto pt=[&](double ahead){
        FVector v=D->Place(S.s+ahead)-origin;
        const double scale=D->bInside?.003728:.00514;
        return FVector2D(mx+(-sin(dir)*v.X+cos(dir)*v.Y)*scale,my-(cos(dir)*v.X+sin(dir)*v.Y)*scale);
    };
    FVector2D road[150];
    for(int i=0;i<150;i++)road[i]=pt(i*5.-124.);
    for(int pass=0;pass<2;pass++){
        for(int i=1;i<150;i++){
            FVector2D p=road[i-1],q=road[i];
            float a=float(Clamp((150.-i)/19.)*Clamp(i/24.)*Clamp((q.X-23.)/46.));
            if(i<25)a*=.64f;
            line(p.X,p.Y,q.X,q.Y,pass?5.:9.88,pass?Ink(1,1,1,a):Ink(.001f,.004f,.009f,.759f*a));
        }
    }
    auto marker=[&](double w,double h){
        double phi=body-dir;
        return FVector2D((mx+w*cos(phi)-h*sin(phi))*k,(my+w*sin(phi)+h*cos(phi))*k);
    };
    for(int layer=0;layer<2;layer++){
        const FLinearColor c=layer?Pearl:Ink(.003f,.006f,.012f,.91f);
        const double extra=layer?0.:3.13;
        FVector2D tip=marker(0.,-17.-extra*1.63);
        FVector2D left=marker(-12.-extra,12.+extra),right=marker(12.+extra,12.+extra),tail=marker(0.,7.+extra);
        tri(tip,right,tail,c,c,c);tri(tip,tail,left,c,c,c);
    }
    submit();
    double sector=400.-fmod(S.s,400.);
    if(sector<48.)sector+=400.;
    if(sector<=400.){
        auto f=pt(sector);
        // Put the pennant on the outside of the bend, clear of the route stroke.
        const FVector2D next=pt(sector+2.)-f;
        double outward=next.X>0.?-1.:1.;
        double staff=f.X+outward*3.2;
        line(f.X,f.Y,staff,f.Y-27.,4.36,Gun);
        line(f.X,f.Y,staff,f.Y-27.,2.18,Pearl);
        submit();
        for(int i=0;i<4;i++)for(int j=0;j<3;j++)
            rect(staff+outward*(3.3+i*4.5)-2.34,f.Y-28.+j*4.5+sin(i*1.63),4.78,4.78,(i+j)%2?Pearl:Gun);
    }
    if(S.driftGrace>0.&&S.drift>2.5)
    {
        text(FString::Printf(TEXT("%s   %.0f m"),S.sliding?TEXT("DRIFT"):TEXT("DRIFT RESULT"),S.drift),W*.5,73,29,Pearl,0,TEXT("BlackItalic"));
        text(FString::Printf(TEXT("%.1f s    /    PEAK  %.0f°"),S.driftTime,S.driftPeak),W*.5,117,16,Ice,0,TEXT("Bold"),68);
    }
    if(S.strain>.017||S.hitLevel>.07){
        const TCHAR* level=S.limp>.2?TEXT("POWER LIMITED"):S.worst>.3?TEXT("SUSPENSION DAMAGE"):TEXT("BODY DAMAGE");
        text(FString::Printf(TEXT("%s    /    %s TO REPAIR"),level,D->bPad?TEXT("VIEW"):TEXT("BACKSPACE")),W-63,67,15,Ink(1.f,.547f,.145f),1,TEXT("Bold"),57);
    }
    if(!S.assist||S.manual)text(!S.assist?(S.manual?TEXT("MANUAL    /    STABILITY OFF"):TEXT("STABILITY OFF")):TEXT("MANUAL"),W-63,107,14,Ice,1,TEXT("Bold"),80);
    if(D->Showcase){
        const double py=D->bInfo?309.:52.;
        rect(55,py,338,85,Ink(.002f,.006f,.016f,.72f));
        rect(55,py,4,85,Ice);
        text(D->Showcase==1?TEXT("COAST RUN"):D->Showcase==2?TEXT("CRASH TEST"):TEXT("TUNNEL RUN"),77,py+26,18,Pearl,-1,TEXT("BlackItalic"),86);
        text(TEXT("LIVE DEMO"),373,py+26,12,Ice,1,TEXT("Bold"),98);
        text(D->bPad?TEXT("STEER OR PRESS RT TO DRIVE"):TEXT("PRESS W OR STEER TO DRIVE"),78,py+58,13,Mist,-1,TEXT("Bold"),64);
        rect(59,py+82,334.*D->ShowStep/(D->Showcase==2?3600.:5400.),3,Ice);
    }
    if(D->bInfo)
    {
        rect(55,52,347,236,Ink(.002f,.007f,.014f,.776f));
        rect(55,52,5,236,Ice);
        text(TEXT("CORNICHE   /   LIVE"),78,82,16,Ice,-1,TEXT("BlackItalic"),94);
        text(FString::Printf(TEXT("LAP %02d     %s%s"),S.lap+1,*FormatDuration(S.lapTime),S.dirty?TEXT(" *"):TEXT("")),78,124,18,Pearl,-1);
        text(TEXT("BEST          ")+FormatDuration(S.bestLap),78,158,17,Mist,-1);
        text(FString::Printf(TEXT("SLIP  %+.1f°      PB  %.0f m"),S.Slip()*180./Pi,S.bestDrift),78,195,16,Pearl,-1);
        text(FString::Printf(TEXT("%.0f FPS     /     %.0f%%  SCALE"),D->FrameRate,D->ScalePercent),78,249,15,Mist,-1);
    }
    if(S.lap>0&&S.lapTime<4.2)
        text(TEXT("LAP  ")+FormatDuration(S.lastLap)+(S.lastDirty?TEXT("  *"):TEXT("  CLEAN")),W*.5,174.,20,Pearl,0,TEXT("BoldItalic"));
}
