#include "Footage.h"
#include "ChironMix.h"
#include <cstdio>
using namespace Riviera;
int main(int argc, char** argv){
    ChironMix mix;
    if(argc<3) return 1;
    bool crash=argc>3;
    FILE* bank=fopen(argv[1],"rb");
    if(!bank) return 2;
    fseek(bank,0,SEEK_END);
    auto size=ftell(bank);
    fseek(bank,0,SEEK_SET);
    std::vector<uint8_t> bytes(size);
    if(fread(bytes.data(),1,size,bank)!=size)return 3;
    fclose(bank);
    if(!mix.Read(bytes.data(),int(size)))return 4;
    FILE* out=fopen(argv[2],"wb");
    if(!out)return 5;
    CarState car;
    int16_t pcm[1600];
    for(int frame=0;frame<(crash?1200:1800);frame++){
        auto c=crash?ImpactDrive(car,frame):CoastDrive(car,frame);
        for(int i=0;i<3;i++)car.Update(c.pedals);
        mix.Render(pcm,800,car,c.orbit,c.camera,1.);
        fwrite(pcm,sizeof(int16_t),1600,out);
    }
    fclose(out);
    printf("extended audio bank %s, bursts %d\n",mix.Rich?"loaded":"absent",car.bursts);
    return mix.Rich?0:6;
}

