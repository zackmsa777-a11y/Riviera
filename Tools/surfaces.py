"""Rebuild the Corniche's editable material graphs with the Unreal editor commandlet."""
import unreal as u
import json, os
from pathlib import Path
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
art=base/'Local/Art'
data=json.loads((art/'model.json').read_text())
A=u.EditorAssetLibrary
M=u.MaterialEditingLibrary
F=u.AssetToolsHelpers.get_asset_tools()
path='/Game/Drive/Surfaces'
def msg(s):u.log_warning('RIVIERA '+str(s))
def node(kind,x=-600,y=0,**kw):
 o=M.create_material_expression(mat,getattr(u,'MaterialExpression'+kind),x,y)
 for k,v in kw.items():o.set_editor_property(k,v)
 return o
def setmat(**kw):
 for k,v in kw.items():mat.set_editor_property(k,v)
def wire(a,b,t='',o=''):
 if not M.connect_material_expressions(a,o,b,t):raise RuntimeError('Cannot connect '+str(a)+' '+str(b)+' '+t)
def param(name,v=1.):
 if name not in params:
  p=dict(parameter_name=name,default_value=u.LinearColor(*v) if isinstance(v,tuple) else float(v))
  params[name]=node('VectorParameter' if isinstance(v,tuple) else 'ScalarParameter',-1720,170*len(params),**p)
 return params[name]
def val(f):
 if type(f) in (int,float):return node('Constant',-355,135*len(outputs),r=float(f))
 if type(f)==tuple:return node('Constant3Vector',-355,135*len(outputs),constant=u.LinearColor(*f))
 return f
def tex(name,label=None):
 tag=label or name
 if tag not in params:
  img=A.load_asset('/Game/Drive/Textures/'+name)
  if img is None:raise ValueError(name)
  params[tag]=node('TextureObjectParameter',-2080,240*len(params),parameter_name=tag,texture=img,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL if name.endswith('_N') else u.MaterialSamplerType.SAMPLERTYPE_COLOR)
 return params[tag]
def code(body,d=3,**kw):
 c=node('Custom',-930+120*(len(snips)%2),330*len(snips),description=key+' / '+str(len(snips)+1),code=body,output_type=getattr(u.CustomMaterialOutputType,'CMOT_FLOAT'+str(d)))
 inputs=[]
 for name in kw:
  i=u.CustomInput()
  i.set_editor_property('input_name',name)
  inputs.append(i)
 c.set_editor_property('inputs',inputs)
 snips.append(c)
 for k,v in kw.items():wire(v,c,k)
 return c
def prop(name,v):
 v=val(v)
 if not M.connect_material_property(v,'',getattr(u.MaterialProperty,'MP_'+name)):raise RuntimeError('Cannot wire '+key+' '+name)
 outputs.append(v)
def gen(kind):
 if kind not in coords:coords[kind]=node(kind,-1310,-80-len(coords)*160)
 return coords[kind]
def uv():return gen('TextureCoordinate')
def vert():return gen('VertexColor')
def local():return gen('LocalPosition')
def ws():return gen('WorldPosition')
def now():return gen('Time')
def eye():return gen('CameraVectorWS')
def color(v=None):return code("return pow(max(float3(0,0,0),Tint.rgb),2.2);",Tint=v or vert())
def surf(base,rough=.45,metal=.0,glow=None):
 prop('BASE_COLOR',base);prop('ROUGHNESS',rough);prop('METALLIC',metal)
 if glow is not None:prop('EMISSIVE_COLOR',glow)
def emissive(col,opacity=None,blend='TRANSLUCENT'):
 setmat(shading_model=u.MaterialShadingModel.MSM_UNLIT)
 prop('EMISSIVE_COLOR',col)
 if opacity is not None:
  setmat(blend_mode=getattr(u.BlendMode,'BLEND_'+blend))
  prop('OPACITY_MASK' if blend=='MASKED' else 'OPACITY',opacity)
def sample(t,st=None,label=None):
 return code('return Texture2DSample(Art,ArtSampler,ST).rgb;',Art=tex(t,label),ST=st or uv())
def mask(t,st=None,label=None):
 return code('return Texture2DSample(Art,ArtSampler,ST).a;',1,Art=tex(t,label),ST=st or uv())
def texture_normal(t,strength=.65,st=None):
 n=code('float2 slope = Texture2DSample(Norm,NormSampler,ST).xy*2.-1.; return normalize(float3(slope*'+str(strength)+',1));',Norm=tex(t+'_N'),ST=st or uv())
 prop('NORMAL',n)
def deformation():
 v=code((base/'Tools/Deform.hlsl').read_text(),P=local(),LeftHit=param('LeftHit',(0,0,0,0)),RightHit=param('RightHit',(0,0,0,0)))
 t=node('Transform',-387,765,transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_LOCAL,transform_type=u.MaterialVectorCoordTransform.TRANSFORM_WORLD)
 wire(v,t)
 prop('WORLD_POSITION_OFFSET',t)
def reflection(luster,with_depth=False):
 if not isinstance(luster,tuple):luster=(luster,luster,luster)
 result=code((base/'Tools/RoadLight.hlsl').read_text(),4,Panel=local() if key in ('coach','paint') else val((0.,0.,0.)),XYZ=ws(),Pos0=param('AtEven',(0.,0.,127.,1.)),Pos1=param('AtOdd',(800.,0.,127.,1.)),Direction=gen('ReflectionVectorWS'),N=gen('PixelNormalWS'),View=eye(),First=tex('Asphalt','Even'),Second=tex('Asphalt','Odd'),AfterA=tex('Asphalt','MoonEven'),AfterB=tex('Asphalt','MoonOdd'),Survey=param('Survey',(0.,0.,0.,1.)),TintStrength=val(luster))
 return result if with_depth else code("return A.rgb;",A=result)
def generate(k):
 spec=data['spec'].get(k,{})
 if k in {g['mat'] for g in data['groups'] if g['group']=='Scenery'}:setmat(used_with_instanced_static_meshes=True)
 if k in ('metal','whitePost','zinc','signBlack','guide'):
  strikes={n+str(i):param('Guard'+n+str(i),(0.,0.,0.,0.)) for i in range(4) for n in ['Loc','Bend']}
  prop('WORLD_POSITION_OFFSET',code((base/'Tools/Armco.hlsl').read_text(),World=ws(),**strikes))
 if k in ('coach','paint','carbon','weave'):
  isblue=k in ('coach','paint')
  setmat(shading_model=u.MaterialShadingModel.MSM_CLEAR_COAT)
  tint=param('Lacquer',(.003,.092,.78,1) if k=='coach' else (.002,.025,.209,1) if k=='paint' else (.005,.009,.015,1))
  scuff=code((base/'Tools/Strike.hlsl').read_text(),1,P=local(),Lhit=param('LeftHit',(0,0,0,0)),Rhit=param('RightHit',(0,0,0,0)),Grain=tex('Macadam'),Chips=tex('Flint'))
  # Follow the curvature of a dent in the vertex stage. Evaluate two local
  # tangents on either side of a contact over the width of a folded flange.
  # The resulting normals interpolate continuously over adjacent triangles.
  setmat(tangent_space_normal=False)
  localN=node('Transform',-1175,628,transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_WORLD,transform_type=u.MaterialVectorCoordTransform.TRANSFORM_LOCAL)
  wire(gen('VertexNormalWS'),localN)
  contour=code("""struct RivieraFold {
 float3 offsetAt(float3 P,float3 LeftHit,float3 RightHit) {
"""+(base/'Tools/Deform.hlsl').read_text()+"""
 }
};
float3 n=normalize(Normal);
float2 ends=smoothstep(51.,159.,float2(Loc.x,-Loc.x));
float3 damage=lerp(A,B,smoothstep(-32.,32.,Loc.y));
float d=dot(damage,float3(ends.x,1.-ends.x-ends.y,ends.y));
[branch] if(d<.027)return n;
RivieraFold panel;
float3 ref=abs(n.z)<.913?float3(0,0,1):float3(1,0,0);
float span=2.98;
float3 u=normalize(cross(n,ref))*span;
float3 v=cross(n,u);
float3 along=u*2.+panel.offsetAt(Loc+u,A,B)-panel.offsetAt(Loc-u,A,B);
float3 across=v*2.+panel.offsetAt(Loc+v,A,B)-panel.offsetAt(Loc-v,A,B);
float3 arrow=cross(along,across);
float3 bent=arrow*rsqrt(max(1.e-8,dot(arrow,arrow)));
float alignment=dot(bent,n);
return normalize(lerp(n,bent,.914*smoothstep(-.415,.03,alignment)));""",Loc=local(),Normal=localN,A=param('LeftHit',(0,0,0,0)),B=param('RightHit',(0,0,0,0)))
  worldN=node('Transform',-595,686,transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_LOCAL,transform_type=u.MaterialVectorCoordTransform.TRANSFORM_WORLD)
  wire(contour,worldN)
  filterN=node('VertexInterpolator',-340,763)
  wire(worldN,filterN)
  prop('NORMAL',code('return normalize(N);',N=filterN))
  gloss=reflection((.364,.516,.925) if isblue else (.167,.194,.232),True)
  finish=param("DepthTuning",(.723,1.073,.439,1.) if isblue else (0.,0.,0.,1.))
  pigment=code('''float3 base=Tone.rgb;
float2 st=UVPos.yz*.061+UVPos.xx*float2(.018,.063);
float grain=Texture2DSample(Grain,GrainSampler,st).r;
float flake=.973+.259*(grain-.14);
float spine=smoothstep(61.,124.,-UVPos.x)*(1.-smoothstep(42.,95.,abs(UVPos.y)))*smoothstep(69.,88.,UVPos.z);
float shoulder=1.-smoothstep(71.,93.,abs(UVPos.y));
float shade=1.-.821*spine-.064*shoulder;
float l=dot(Illum.rgb,float3(.22,.63,.15));
float roof=Illum.a*(1.-Night);
float rim=smoothstep(.014,.146,l);
float occlusion=.083+1.012*rim;
float3 shoulderColor=lerp(float3(.512,.666,1.106),float3(.823,1.094,1.234),rim);
float isDeep=saturate((base.b-base.r)*3.1);
base*=shade*lerp(float3(1.,1.,1.),shoulderColor,isDeep)*lerp(.219,1.,occlusion);
base*=1.-roof*Tune.r;
// Blue absorbs the green end of the sky at the roof crease. Retain sharp
// white glints from the exposed top film over the darker blue pigment.
float dome=smoothstep(92.,108.,UVPos.z)*(1.-smoothstep(51.,78.,abs(UVPos.y)))*isDeep;
base*=lerp(1.,float3(.801,.597,.852),dome*(1.-Night));
float aft=smoothstep(182.,199.,-UVPos.x);
float y=abs(UVPos.y);
float cover=(1.-smoothstep(86.,90.,y))*(1.-smoothstep(42.,44.,UVPos.z))*aft;
float edge=smoothstep(11.,25.,UVPos.z)*(1.-smoothstep(37.,49.,UVPos.z))*aft;
float2 weave=float2(UVPos.y*.77+UVPos.x*.31,UVPos.z)*4.33;
float2 a=float2(weave.x+weave.y,weave.x-weave.y);
float detail=1.-smoothstep(.436,1.6,fwidth(a.x)+fwidth(a.y));
float turn=fmod(abs(floor(a.x)+floor(a.y)),2.);
float twill=lerp(cos(a.x*6.283),cos(a.y*6.283),turn);
float3 layer=float3(.011,.014,.019)*(1.+.379*twill*detail);
base=lerp(base,layer,cover);
base+=edge*float3(.006,.006,.008);
return lerp(base*flake,lerp(float3(.048,.049,.055),float3(.47,.455,.449),saturate(grain*4.28)),Abrasion);''',Tone=tint,UVPos=local(),Grain=tex('Asphalt'),Abrasion=scuff,Illum=gloss,Tune=finish,Night=param("Night",0))
  glints=code("""float3 Gloss=Layer.rgb;
float3 paint=sqrt(max(float3(.005,.007,.009),Color));
float blue=saturate((Color.b-Color.r)*3.04);
float3 dielectric=lerp(float3(.982,.929,.868),paint,.336);
float sky=saturate(1.37*(Gloss.b-Gloss.r)/(Gloss.b+.002));
float centre=smoothstep(60.,119.,-P.x)*(1.-smoothstep(39.,77.,abs(P.y)))*smoothstep(68.,86.,P.z);
float rolloff=dot(Gloss,float3(.25,.61,.14));
float ink=lerp(.053,1.142,smoothstep(.011,.144,rolloff));
ink=lerp(ink,.672+.627*smoothstep(.002,.093,rolloff),Night);
float3 tint=lerp(dielectric,float3(.104,.166,.23),centre*.788);
float3 coated=pow(max(Gloss*float3(1.19,1.29,1.11),0.),1.163)*1.54;
float3 radiance=lerp(coated,Gloss*float3(1.64,1.49,1.08),smoothstep(.45,1.8,rolloff));
float y=abs(P.y);
float cover=(1.-smoothstep(86.,90.,y))*(1.-smoothstep(42.,44.,P.z))*smoothstep(182.,199.,-P.x);
float3 warm=lerp(tint,float3(1.534,1.35,.923),cover);
float3 skyTone=lerp(float3(1.,1.,1.),float3(.332,.474,.968),sky*blue);
float coatHaze=smoothstep(.56,1.17,abs(rolloff));
float3 crystal=lerp(skyTone,lerp(skyTone,float3(.465,.537,.948),.491),coatHaze*blue);
float3 shine=radiance*warm*ink*crystal;
float sunset=1.-smoothstep(.17,.914,Night);
float lower=smoothstep(179.,197.,-P.x)*(1.-smoothstep(32.,39.,P.z));
float3 lift=float3(.008,.008,.009)*lower*(.39+.61*sunset);
shine=shine/(1.+.233*max(rolloff-.491,0.));
float3 jet=lerp(shine,Gloss*float3(.863,.725,.475),cover*.737);
float edge=smoothstep(74.,101.,y);
float3 mercury=pow(max(float3(.0,.0,.0),Gloss),.72)*float3(.286,.362,.548)*(.53+.58*edge);
float3 wash=(float3(.0021,.0064,.017)*(.371+.629*edge)+mercury)*blue;
float moon=smoothstep(.467,1.,Night);
float bokeh=smoothstep(.03,.467,Gloss.r-Gloss.b*.31);
wash+=float3(1.693,.859,.433)*bokeh*blue*moon*.824;
// Local shadowing in the paint film and a dielectric highlight on the lacquer
// are separate. Lift detail in reflected dark objects without lifting the sky.
float canopy=Layer.a*(1.-Night);
float shimmer=smoothstep(.0021,.051,rolloff);
float3 detail=Gloss*float3(2.14,2.53,3.38)*(.521+2.102*shimmer);
float3 crystalEdge=pow(saturate(Gloss*.916),.721)*float3(.182,.234,.371);
jet+=canopy*(detail*Tune.g+crystalEdge*Tune.b);
// A lacquer with an almost colourless top film holds the bright streaks
// reflected in the clearcoat, independent of the darker metallic base.
float peak=max(Gloss.r,max(Gloss.g,Gloss.b));
float3 highLight=(.031+Gloss)*smoothstep(.208,.633,peak);
float3 shadowTint=lerp(float3(1.,1.,1.),float3(.294,.557,.852),blue);
jet+=highLight*shadowTint*(1.-Night)*(.246+.096*edge)*(1.-cover);
float side=smoothstep(74.,92.,y)*(1.-smoothstep(123.,165.,abs(P.x)))*smoothstep(29.,47.,P.z)*(1.-smoothstep(81.,101.,P.z));
float headland=(1.-smoothstep(.16,.62,sky))*(1.-Night);
float weight=side*headland;
float3 stone=dot(jet,float3(.232,.609,.159))*float3(.737,.824,1.066);
jet=lerp(jet,stone,.523*weight);
jet*=1.-.241*weight;
jet*=1.-.17*side*(1.-Night)*smoothstep(.05,.238,rolloff);
float dome=smoothstep(94.,108.,P.z)*(1.-smoothstep(52.,79.,y))*blue;
float bodyLobe=smoothstep(.216,.473,rolloff);
jet*=lerp(1.,float3(.893,.624,.821),dome*(1.-Night)*(.68+.32*bodyLobe));
// Vertical faces receive softened, darker bounce from the lower hemisphere.
float flared=smoothstep(75.,87.,y)*smoothstep(25.,46.,P.z)*(1.-smoothstep(76.,98.,P.z));
float flank=saturate(max(side,flared))*(1.-Night);
float3 softer=dot(jet,float3(.271,.618,.111))*float3(.794,.951,1.091);
jet=lerp(jet,softer,.512*flank*blue);
jet*=1.-.286*side*(1.-Night);
jet*=1.-.476*flared*(1.-Night)*smoothstep(.036,.169,rolloff);
// The sun grazes a much broader specular lobe on exposed blue metallic
// flake than on the optically smooth clear film above it.
float3 sunDirection=normalize(float3(.646,-.735,.214));
float3 normal=normalize(Outward);
float diffuseLight=saturate(dot(normal,sunDirection));
float upper=smoothstep(50.,87.,P.z);
float skyLight=smoothstep(.016,.208,rolloff);
float exposed=blue*(1.-Night)*upper*(1.-.78*canopy);
float lit=diffuseLight*exposed*skyLight;
float shell=1.-smoothstep(.16,.74,centre);
float cloud=smoothstep(.42,.94,sky);
float pigmentScatter=(.391+.609*cloud)*(.32+.68*shell);
float3 scatter=float3(.067,.119,.371)*(1.+.77*skyLight)*pigmentScatter;
float3 rim=float3(.319,.394,.508)*smoothstep(.21,.963,peak)*exposed;
jet+=lit*(scatter*Lobe.r+jet*Lobe.g)+rim*Lobe.b;
return (jet+lift+Night*wash)*(1.-saturate(Scratch*.96));""",Outward=gen('PixelNormalWS'),Lobe=param('Lobe',(1.453,2.261,.616,1.)),Color=tint,Layer=gloss,Tune=finish,Scratch=scuff,P=local(),Night=param('Night',0))
  if k=='weave':
   pigment=code("""float2 p=float2(P.y+P.x,P.x-P.y)*1.582;
float distance=fwidth(p.x)+fwidth(p.y);
float contrast=1.-smoothstep(.37,1.637,distance);
float sel=fmod(abs(floor(p.x)+floor(p.y)),2.);
float plait=.637*lerp(cos(p.x*6.283),cos(p.y*6.283),sel)+.311*(sel-.5);
return (C+.013)*float3(.84,.937,.998)*(1.+contrast*.69*plait);""",P=local(),C=pigment)
  optical=param('PaintTest',(.335,1.403,.691,1.) if isblue else (1.,1.,1.,1.))
  metal=param('PaintMet',.617)
  if isblue:
   roofPanel=code("""float arch=smoothstep(76.,107.,P.z)*(1.-smoothstep(51.,82.,abs(P.y)));
float hood=smoothstep(62.,87.,P.z)*(1.-smoothstep(41.,81.,abs(P.y)))*smoothstep(112.,171.,P.x);
return saturate(arch+.243*hood)*(1.-Night)*saturate((Tint.b-Tint.r)*5.71);""",1,P=local(),Night=param('Night',0),Tint=tint)
   screen=param('SkyCoat',(.469,.692,.319,1.))
   glints=code("return C*Active.g*lerp(1.,K.r,Panel);",Active=optical,C=glints,K=screen,Panel=roofPanel)
   pigment=code("return C*Active.b*lerp(1.,K.g,Panel);",Active=optical,C=pigment,K=screen,Panel=roofPanel)
   prop('SPECULAR',code('return lerp(.5,K.b,Panel);',1,K=screen,Panel=roofPanel))
  surf(pigment,code("return .139+.56*Scratch;",1,Scratch=scuff),code("return .764*Frac;",1,Frac=metal) if isblue else .441,glints)
  prop('CUSTOM_DATA0',code('return (1.-Scratch)*Active.r;',1,Scratch=scuff,Active=optical));prop('CUSTOM_DATA1',.052 if isblue else .174)
  if k!='weave':deformation()
 elif k=='Leather':
  # Measured grain and microsurface for seats, dashboard, wheel and pillars.
  st=code('return ST*float2(2.413,2.027)+float2(.275,.071);',2,ST=uv())
  dyed=code("""float3 a=Texture2DSampleBias(Skin,SkinSampler,ST,-.68).rgb;
float trail=Texture2DSampleBias(Rug,RugSampler,ST,-.574).r;
float3 pigment=pow(max(.00032,Tint.rgb),1.037);
float blue=saturate((Tint.b-Tint.r)*3.86);
float3 indigo=lerp(pigment,pigment*float3(.88,.476,.567),blue);
float fold=lerp(.833,1.114,saturate((trail-.19)*2.64));
float3 base=indigo*lerp(float3(.649,.737,.731),float3(.913,.992,1.051),Suit);
float grain=clamp((a.r-.084)*6.1,-.34,.25);
float wheel=smoothstep(.28,.419,Suit)*(1.-smoothstep(.689,.762,Suit));
float palm=1.-smoothstep(.657,1.48,length((float2(abs(P.y),P.z)-float2(17.87,5.74))/float2(5.83,6.337)));
float vert=smoothstep(.668,.837,Suit);
float3 dye=lerp(float3(.54,.642,.551),float3(.671,.788,.816),wheel);
dye=lerp(dye,float3(.816,.939,1.04),vert);
return (base+float3(.0013,.0012,.001))*dye*(1.+grain)*(.758+.238*fold)*(1.-.897*wheel*palm);""",Skin=tex('Hide'),Rug=tex('Hide_R'),ST=st,Tint=color(),P=local(),Suit=param('RaceSuit',0))
  roughness=code("""float f=Texture2DSampleBias(Rug,RugSampler,ST,-.58).r;
return clamp(.398+.412*f,.477,.746);""",1,ST=st,Rug=tex('Hide_R'))
  surf(dyed,roughness,.008)
  prop('SPECULAR',code('return .061+.063*Suit;',1,Suit=param('RaceSuit',0)))
  texture_normal('Hide',.204,st)
 elif k in ('CabinMetal','CabinChrome'):
  bright=k=='CabinChrome'
  grain=code("""float2 uv=float2(ST.x*.387+P.z*.00129,ST.y*7.37+P.y*.117);
float  scratch=Texture2DSampleBias(Tex,TexSampler,uv,-.837).r;
float  oxide=Texture2DSampleBias(Tex,TexSampler,ST*.571,-.33).g;
return clamp((scratch-.141)*3.71+(oxide-.172)*.634,-.48,.53);""",1,Tex=tex('Asphalt'),ST=uv(),P=local())
  finishMetal=code('return (Tone*float3(.852,.908,.983)+float3(.001,.002,.003))*(1.+.321*Grain);',Tone=color(),Grain=grain)
  lustre=code("""float3 v=normalize(R);
float h=smoothstep(-.4,.574,v.z+.13*v.y);
float stripe=smoothstep(.019,.031,v.z+.227*v.x)-smoothstep(.063,.132,v.z+.227*v.x);
float3 light=lerp(float3(.007,.009,.012),float3(.147,.193,.262),h)+float3(.32,.299,.236)*stripe;
float t=pow(1.-saturate(abs(dot(N,V))),3.);
return light*lerp(.65,1.,t)*lerp(.832,1.236,.33+G)*Strength*lerp(1.,.12,Night);""",R=gen('ReflectionVectorWS'),N=gen('PixelNormalWS'),V=eye(),G=grain,Strength=val(.497 if bright else .068),Night=param('Night',0))
  surf(finishMetal,code('return Mean+Grain*.123;',1,Mean=val(.248 if bright else .371),Grain=grain),.844 if bright else .603,lustre)
 elif k=='BlackSatin':
  basecoat=code("""float2 st=float2(P.x*.36+P.y,P.z+.179*P.x)*1.783;
float2 grid=float2(st.x+st.y,st.y-st.x);
float vis=1.-smoothstep(.36,1.44,max(fwidth(grid.x),fwidth(grid.y)));
float direction=fmod(abs(floor(grid.x)+floor(grid.y)),2.);
float braid=lerp(cos(grid.x*6.283),cos(grid.y*6.283),direction);
float v=vis*(.391*braid+.196*(direction-.5));
float band=smoothstep(36.,61.,P.z)*(1.-smoothstep(61.,70.,P.z));
return albedo*(.716+v)+float3(.008,.009,.012)*(.76+v)+float3(.013,.001,.0004)*band;""",P=local(),albedo=color())
  setmat(shading_model=u.MaterialShadingModel.MSM_CLEAR_COAT)
  surround=code("""float wing=smoothstep(1.98,2.104,-P.x*.01)*(1.-smoothstep(39.,50.,abs(P.y)));
float shell=smoothstep(58.,66.,P.z);
float recess=(1.-smoothstep(.091,.124,abs(.48-P.z*.01)))*smoothstep(.29,.332,abs(P.y)*.01);
return 1.-wing*saturate(.36+.485*shell+.28*recess);""",1,P=local())
  black=code("return Tint*Gain;",Tint=basecoat,Gain=surround)
  shine=code("return Glow*Factor;",Glow=reflection((.284,.294,.31)),Factor=surround)
  surf(black,.255,.452,shine)
  prop('SPECULAR',code("return .312*Factor;",1,Factor=surround))
  prop('CUSTOM_DATA0',code("return .61*Factor;",1,Factor=surround));prop('CUSTOM_DATA1',.172);deformation()
 elif k in ('Scarp','Ochre','Shale','Slabs','Lime','Shingle','Marble','Talus'):
  scanName='Shingle' if k=='Talus' else k
  grit=code("""float3 scanned=Texture2DSample(A,ASampler,ST).rgb;
float neutral=dot(scanned,float3(.24,.57,.19));
float3 tones=pow(lerp(scanned,neutral,.43),float3(.748,.75,.77))*float3(1.156,1.06,.959);
float macros=Texture2DSample(Ridge,RidgeSampler,(WP.xz+WP.yy*float2(.406,.185))*.00097).r;
float detail=Texture2DSample(Ridge,RidgeSampler,(WP.xz+WP.yy*float2(.907,.281))*.00973).r;
float3 axis=pow(abs(normalize(N)),float3(5.,5.,5.));axis/=max(.001,dot(axis,1.));
float3 wp=WP*.00484+float3(7.574,6.104,.713);
float3 ly=Texture2DSampleBias(Crack,CrackSampler,wp.xz,-.558).rgb;
float3 lx=Texture2DSampleBias(Crack,CrackSampler,wp.yz,-.558).rgb;
float3 lz=Texture2DSampleBias(Crack,CrackSampler,wp.xy,-.558).rgb;
float3 dry=lx*axis.x+ly*axis.y+lz*axis.z;
float veins=saturate(.582+(.491-dry.r)*1.427);
float3 flint=lerp(float3(1.157,1.164,1.185),float3(.479,.423,.374),veins);
float3 facets=tones*flint+dry*float3(.171,.183,.153);
return facets*(.696+macros*.552+detail*.485)*float3(1.039,.956,.899);""",A=tex(scanName),Ridge=tex('Stone'),ST=uv(),WP=ws(),Crack=tex('Flint'),N=gen('VertexNormalWS'))
  bounce=code("""float3 sky=float3(.396,.391,.374);float3 land=float3(.571,.381,.225);
float w=saturate(.47+.44*N.z+.157*N.x);
float lobe=lerp(.48,1.26,smoothstep(-.53,.27,dot(N,float3(.786,-.542,.302))));
return A*lerp(land,sky,w)*lobe*lerp(1.,.045,night);""",A=grit,N=gen('PixelNormalWS'),night=param('Night',0))
  surf(grit,.83,.024,bounce)
  texture_normal(scanName,.83 if k!='Shingle' else .57)
 elif k=='Limestone':
  # The same chart drives the displacement in Relief.py. Match the veins
  # to the shape and vary temperature across different blocks of strata.
  pigment=code("""float3 marble=Texture2DSampleBias(Layer,LayerSampler,ST,-.49).rgb;
float value=dot(marble,float3(.287,.583,.13));
float3 geo=Texture2DSampleBias(Chip,ChipSampler,ST*3.28,-.286).rgb;
float fine=dot(geo,float3(.27,.56,.17));
float valley=pow(saturate(T.r*1.19),1.41);
float warm=saturate((T.g-.043)*1.31);
float3 neutral=float3(.694,.756,.832);
float3 amber=float3(1.842,1.026,.477);
float3 tone=lerp(neutral,amber,warm);
float albedo=pow(saturate(value*1.24),.754);
float strata=saturate(albedo*1.413-.065);
float3 surface=lerp(float3(.039,.048,.07),tone,strata);
surface=lerp(surface,marble*float3(1.693,1.921,2.14),.16);
float chips=saturate(.19+fine*2.31);
float3 porous=surface*(.704+.434*chips)*(.92+.171*T.b);
return porous*valley*.678;""",Layer=tex('Marble'),Chip=tex('Flint'),ST=uv(),T=vert())
  bounce=code("""float3 sky=float3(.231,.266,.314);
float3 dirt=float3(.349,.211,.096);
float direct=saturate(dot(N,float3(.79,-.578,.223)));
float sun=smoothstep(.279,.873,direct);
float scatter=lerp(.47,1.,saturate(.31+.667*direct+.65*N.z));
float3 ambient=lerp(dirt,sky,saturate(.55+.57*N.z));
return A*(.24+scatter)*(ambient+sun*float3(.998,.421,.089))*lerp(1.,.059,Night);""",A=pigment,N=gen('PixelNormalWS'),Night=param('Night',0))
  surf(pigment,.721,.007,bounce)
  prop('NORMAL',code("""float2 broad=Texture2DSampleBias(A,ASampler,S,-.637).xy*2.-1.;
float2 detail=Texture2DSample(B,BSampler,S*3.28).xy*2.-1.;
return normalize(float3(1.054*broad+.511*detail,1.));""",A=tex('Marble_N'),B=tex('Flint_N'),S=uv()))
 elif k=='Maquis':
  setmat(shading_model=u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
  albedo=code("""float altitude=smoothstep(-4.,41.,P.z);
float variation=.88+.11*sin(dot(W.xy,float2(.00431,.00971)))+.053*cos(W.z*.15);
float petal=smoothstep(.495,.698,Dye.r)*(1.-smoothstep(.087,.136,Dye.b));
return Dye.rgb*variation*lerp(.135,1.183,altitude)*lerp(1.,float3(1.66,1.12,.441),petal);""",Dye=color(),P=local(),W=ws())
  surf(albedo,.873,.015,code("return C*smoothstep(.09,.461,C.r)*float3(.431,.318,.12)*lerp(1.,.069,T);",C=albedo,T=param("Night",0)))
  prop('SPECULAR',.194)
  prop('SUBSURFACE_COLOR',code('return A*float3(.649,.617,.331);',A=albedo))
 elif k=='PineBark':
  col=code("""float3 surface=Texture2DSample(Art,ArtSampler,ST*float2(1.,2.31)).rgb;
float lift=saturate(P.z/737.);
return pow(surface,.817)*lerp(float3(.963,.817,.731),float3(1.298,1.154,.977),lift);""",Art=tex('PineBark'),P=local(),ST=uv())
  surf(col,.873,.018,code("return C*float3(.273,.213,.186)*lerp(1.,.028,Night);",C=col,Night=param("Night",0)))
  texture_normal('CarobBark',1.277,code('return ST*float2(2.48,5.73);',2,ST=uv()))
 elif k=='Pine':
  setmat(shading_model=u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE,blend_mode=u.BlendMode.BLEND_MASKED,opacity_mask_clip_value=.31)
  albedo=code("""float3 branch=Texture2DSampleBias(Twig,TwigSampler,UV,-.63).rgb;
float heat=fmod(dot(position.xy,float2(.0012,.0044)),6.28);
float bronze=saturate(.326+.186*sin(heat)+.302*saturate(P.z*.00125));
float energy=dot(branch,float3(.41,.528,.062));
float3 pine=lerp(float3(.263,.428,.127),float3(.814,.645,.253),bronze);
return pine*pow(max(.001,energy),.684)*(.936+.904*V.r)*smoothstep(113.,637.,P.z);""",Twig=tex('Twig'),UV=uv(),V=vert(),P=local(),position=ws())
  glow=code('return Col*float3(.761,.681,.432)*lerp(1.,.037,Night);',Col=albedo,Night=param('Night',0))
  surf(albedo,.831,.017,glow)
  prop('SUBSURFACE_COLOR',code('return C*float3(.634,.603,.279);',C=albedo))
  prop('OPACITY_MASK',code("""float3 t=Texture2DSampleBias(Twig,TwigSampler,UV,-.64).rgb;
float green=max(t.r,t.g);
float2 q=(UV-float2(.124,.243))/float2(.094,.197);
return smoothstep(.001,.018,green)*(1.-smoothstep(.89,1.032,length(q*float2(.833,1.))));""",1,Twig=tex('Twig'),UV=uv()))
  prop('WORLD_POSITION_OFFSET',code("""float turn=dot(pos.xy,float2(.0031,-.0027));
float t=Clock+turn;
float quiver=sin(1.64*t+pos.z*.015)+.67*sin(2.74*t+pos.x*.024)+.13*sin(8.6*t);
return float3(2.56,1.43,.81)*quiver*saturate((.449-UV.y)*2.35)*saturate(P.z/864.);""",Clock=now(),pos=ws(),UV=uv(),P=local()))
 elif k.startswith('Carob'):
  # Trunk UVs on the scanned trees include both the bark and old branch knots.
  st=code('return float2((P.x*.614+P.y)*.0179,(P.z+.079*P.y)*.0093);',2,P=local())
  bark=code("""float3 extra=Texture2DSample(Bark,BarkSampler,ST).rgb;
float3 grain=Texture2DSampleBias(Tree,TreeSampler,UV,-.346).rgb;
float3 wood=lerp(grain*float3(1.37,1.31,1.22),extra*float3(1.633,1.53,1.549),.56);
float bounce=saturate((L.z+88.)*.0061);
float thin=saturate(.319+N.x*.419-N.y*.482+.119*N.z);
return pow(max(.0001,wood),.84)*(.716+.298*bounce)*(.768+.632*thin);""",Tree=tex(k),Bark=tex('CarobBark'),UV=uv(),L=local(),ST=st,N=gen('VertexNormalWS'))
  surf(bark,.841,.01,code('return Wood*float3(.151,.134,.121)*lerp(1.,.039,Night);',Wood=bark,Night=param('Night',0)))
  texture_normal('CarobBark',.842,st)
 elif k in ('Fescue','Gazania','Shrub') or k.startswith(('Carob','Canopy','Boughs')):
  leaf=k.startswith('Canopy') or k in ('Fescue','Gazania','Shrub')
  tree=k.startswith(('Carob','Canopy','Boughs'))
  sunlight=code("""float3 scan=Texture2DSample(A,ASampler,ST).rgb;
float luminance=dot(scan,float3(.213,.715,.072));
float variation=.808+.192*sin(dot(W,float3(.0178,.01835,.015)));
float lift=smoothstep(-10.,treeHeight,P.z);
float3 gold=float3(.205,.124,.028);
return lerp(scan,scan*float3(1.27,1.09,.916)+gold*luminance,warm)*variation*(.72+.512*lift);""",A=tex(k),W=ws(),P=local(),ST=uv(),warm=val(.927 if k=='Fescue' else .53 if leaf else .281),treeHeight=val(360 if tree else 18))
  tint=code("""float3 v=B.rgb;return v*(.433+.163*N.z)*lerp(1.,.034,night);""",B=sunlight,N=gen('VertexNormalWS'),night=param('Night',0)) if leaf else None
  surf(sunlight,.78 if leaf else .884,0.,tint)
  if leaf:
   setmat(shading_model=u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
   prop('SUBSURFACE_COLOR',code('return pow(max(A,0.),.928)*float3(.73,.646,.341);',A=sunlight))
   prop('WORLD_POSITION_OFFSET',code("""float t=clock*.77;
float sway=sin(t*1.64+dot(w.xy,float2(.0009,.0011)))+.58*sin(t*2.77+dot(w.xy,float2(.003,-.007)))+.32*cos(t*4.51+w.z*.067);
float frond=sin(t*6.48+w.z*.216+w.x*.069);
return float3(1.84,.62,.29)*(sway+.35*frond)*saturate(p.z/Scale);""",w=ws(),p=local(),clock=now(),Scale=val(391 if tree else 31)))
 elif k=='asphalt':
  # Surface and chip scans have very different linear luminance distributions.
  # Calibrate each before blending. Keep UV derivatives continuous around bends.
  setmat(fully_rough=False)
  st=uv()
  basecol=code("""float x=abs(ST.x-1.25)*6.2;
float s=(1.-ST.y)*6.25;
float roof=smoothstep(1388.,1398.,s)*(1.-smoothstep(1477.,1487.,s));
float3 a=Texture2DSample(Tex,TexSampler,ST).rgb;
float n=Texture2DSample(Tex,TexSampler,ST*.22).r;
float v=Texture2DSample(Tex,TexSampler,ST*4.18).r;
float2 crossUV=float2(ST.x*.939+ST.y*.341,ST.y*.939-ST.x*.341);
float3 surface=Texture2DSampleBias(Road,RoadSampler,ST*float2(1.37,1.356),-.47).rgb;
float3 binder=Texture2DSampleBias(Mix,MixSampler,ST*float2(3.18,3.116),-.36).rgb;
float patch=Texture2DSample(Road,RoadSampler,crossUV*.406).g;
float mottle=Texture2DSample(Mix,MixSampler,ST*.219).r;
float3 chip=Texture2DSampleBias(Mix,MixSampler,crossUV*float2(1.64,1.54),-.71).rgb;
float aggregate=Texture2DSampleBias(Mix,MixSampler,ST*float2(4.34,4.296),-.83).r;
float pebble=Texture2DSampleBias(Road,RoadSampler,crossUV*2.614,-.74).g;
// Particle distribution from hydrated binder, fine indigo-grey stone and weathered patches.
float grit=saturate((aggregate-.0027)*58.7);
float fines=smoothstep(.038,.229,pebble);
float crystal=smoothstep(.126,.324,surface.g);
float seal=saturate(.32+.27*sin(ST.x*13.6+patch*.36)+2.3*(patch-.1)+19.*(mottle-.009));
float3 colour=lerp(float3(.823,.861,.967),float3(1.053,.967,.884),seal);
float3 albedo=(.279*surface+1.43*binder+.07*a+.0134)*colour;
albedo*=clamp(.669+.291*fines+.473*grit,.534,1.35);
albedo+=float3(.048,.046,.041)*crystal*(.34+grit);
albedo+=.067*smoothstep(.018,.052,aggregate)*fines;
albedo*=.845+8.97*min(chip.r,.027)+1.23*patch;
float wheelTracks=abs(abs(x-2.78)-.923+.04*cos(s*.631)+.023*sin(.97*s));
float lines=(1.-smoothstep(.06,.63,wheelTracks))*saturate(.577+mottle*30.);
albedo*=1.-lines*.213;
float seam=smoothstep(.044,.012,abs(x-6.913-.035*cos(s*.788)-.048*n));
albedo*=1.-.27*seam;
float edge=smoothstep(4.95,7.48,x);
float dust=smoothstep(6.28,7.77,x)*.67;
float3 dirt=Texture2DSample(Dirt,DirtSampler,ST*float2(2.171,1.24)).rgb;
albedo=lerp(albedo,dirt*.39,dust*(.52+1.92*pebble));
albedo+=float3(.055,.034,.012)*smoothstep(6.94,7.76,x)*v;
float fracture=abs(sin(s*.078)+.058*sin(s*1.73)+.126*x+.11*sin(x*1.5)+.047*sin(s*4.+.36*x)+n*.068+chip.r*.337);
float lineMask=smoothstep(.002,.013,fracture);
float fissure=.2+.8*smoothstep(.116,.239,Texture2DSample(Tex,TexSampler,ST*.062).g);
float fade=saturate((1.-lineMask)*fissure);
albedo*=1.-.659*fade;
float xgate=x-.033*(surface.r-.1)-.71*(chip.r-.009);
float dash=abs(frac((s-3.1)*.125+.5)-.5)*8.;
float ax=min(.148,max(.002,fwidth(x)*.704));
float ay=min(.838,max(.007,fwidth(s)*.642));
float border=abs(xgate-6.996+(.47*chip.g-.004)*.634);
float verge=1.-smoothstep(.091-ax,.091+ax,border);
float centre=(1.-smoothstep(.093-ax,.093+ax,xgate))*(1.-smoothstep(2.228-ay,2.228+ay,dash))*(1.-smoothstep(1593.,1594.,s));
float coat=max(centre,verge);
float damage=1.-smoothstep(.0035,.01174,chip.g*.71+.29*aggregate);
float pigment=saturate(.974-.473*damage-.275*smoothstep(.162,.344,pebble)-.12*n);
float3 marking=float3(.589,.581,.54)*(.749+chip*8.63+.31*surface);
float intensity=saturate(coat*pigment)*(1.-smoothstep(61.,158.,length(EyeP.xy-P.xy)*.01)*.407);
// Oxidised, older binder is polished by the wheels. Sample across the chart
// at independent scales to keep tiles from appearing as rectangular slabs.
float weather=saturate(2.57*(patch-.086)+18.7*(mottle-.009)+.139*sin(.93*s+.14*x)+.24);
float tyrePolish=lines*(.449+.374*smoothstep(.04,.214,n));
float glintMask=saturate(.677+.72*grit-tyrePolish*.623);
float3 detail=lerp(float3(.041,.039,.044),albedo,.73+.231*glintMask);
float3 weathered=detail*lerp(float3(.885,.921,1.013),float3(1.323,1.21,1.119),weather);
float abrasion=smoothstep(.079,.181,n)*saturate(.726+.321*grit-.738*tyrePolish);
albedo=lerp(weathered,weathered*1.37+float3(.008,.007,.005),.48*abrasion);
albedo*=1.-tyrePolish*.196;
float micro=clamp(.935+.239*(grit-.271)+.153*(fines-.559)+.086*aggregate,.658,1.316);
albedo*=lerp(micro,1.,smoothstep(.027,.117,fwidth(s)))*1.029;
float3 surfaceCol=lerp(albedo*float3(1.076,1.048,1.021),marking,intensity);
return surfaceCol*(1.-.26*roof)*(1.-.254*fade);""",Tex=tex('Asphalt'),ST=st,Road=tex('Macadam'),Mix=tex('Circuit'),Dirt=tex('Shingle'),P=ws(),EyeP=gen('CameraPositionWS'))
  surf(basecol,code("""float x=abs(ST.x-1.25)*6.2;
float s=(1.-ST.y)*6.25;
float a=Texture2DSample(Road,RoadSampler,ST*.681).r;
float b=Texture2DSample(Asph,AsphSampler,ST*.173).g;
float c=Texture2DSample(Asph,AsphSampler,ST*3.27).r;
float polished=1.-smoothstep(.026,.61,abs(abs(x-2.78)-.923+.04*cos(s*.631)+.023*sin(s*.97)));
return clamp(.671+.133*a+.207*smoothstep(.061,.219,b)+.118*(c-.093)-.071*polished,.574,.933);""",1,Road=tex('Macadam'),Asph=tex('Asphalt'),ST=st),.006)
  prop('SPECULAR',.139)
  prop('NORMAL',code("""float2 a=(Texture2DSample(A,ASampler,ST*float2(1.37,1.356)).rg*2.-1.);
float2 b=(Texture2DSample(B,BSampler,ST*float2(3.18,3.116)).rg*2.-1.);
float2 c=(Texture2DSample(C,CSampler,ST*5.7).rg*2.-1.);
float wear=smoothstep(.027,.199,length(c))*.414+.511;
return normalize(float3(a*.643+b*(.762+.327*wear)+c*.262,1.));""",A=tex('Macadam_N'),B=tex('Circuit_N'),C=tex('Asphalt_N'),ST=st))
 elif k=='Regatta':
  # Wind loads the canvas while ocean swells heel the boat.
  waves=code("""float sway=Clock*.719+sin(W.x*.000008+W.y*.000021)*1.47;
float height=max(0.,P.z);
float roll=.044*sin(sway)+.013*sin(sway*1.88+.17);
float speed=.0377*Clock;
float3 floatation=float3(cos(sway*.49)*17.,sin(sway*.793)*11.,18.*sin(1.97*sway)+9.*cos(sway*1.063));
float flutter=sin(P.x*.019+P.z*.006+Clock*2.661)*.007;
return floatation+float3(-.948,-.319,.08)*height*(roll+flutter)+float3(-1762.,-1056.,0.)*sin(speed);""",W=ws(),P=local(),Clock=now())
  prop('WORLD_POSITION_OFFSET',waves)
  canvas=code("""float mast=smoothstep(3050.,3260.,P.z)*saturate(1.16*(C.r-C.g));
float sun=smoothstep(.177,.716,C.r);
float3 day=lerp(float3(.055,.091,.122),C*float3(1.427,1.207,1.08),.754+.12*sun);
float3 moon=C*float3(.052,.081,.121)+float3(.001,.005,.011)+float3(3.7,.771,.194)*mast;
return lerp(day,moon,Night);""",P=local(),C=color(),Night=param("Night",0))
  emissive(canvas)
 elif k=='Atmosphere':
  setmat(is_sky=True)
  emissive(code((base/'Tools/Atmosphere.hlsl').read_text(),ViewDir=eye(),Night=param('Night',0),Clock=now(),EyeP=gen('CameraPositionWS'),East=tex('DayCoast'),Moon=tex('NightCoast'),Bay=tex('DayCity'),Port=tex('NightCity'),Cape=tex('DayIsland'),West=tex('NightIsland'),Wave=tex('Asphalt'),Wind=tex('SeaState')))
 elif k in ('rock','talus'):
  setmat(tangent_space_normal=False)
  xyz=code('float3 p=W*.00247;return p+.08*sin(p.yzx*3.4+p.zxy*1.7)+.033*sin(p.zxy*8.65);',W=ws())
  N=gen('VertexNormalWS')
  albedo=code("""float3 f=normalize(cross(ddy(World),ddx(World)));
float3 n=pow(abs(f),3.);
n/=max(.001,n.x+n.y+n.z);
float3 col=Texture2DSample(T,TSS,P.yz).rgb*n.x+Texture2DSample(T,TSS,P.xz).rgb*n.y+Texture2DSample(T,TSS,P.xy).rgb*n.z;
float3 broad=Texture2DSample(T,TSS,float2(P.x+P.y,P.z)*.39).rgb;
return col*float3(.79,.825,.91)*(.57+.81*broad)*lerp(.55,1.,smoothstep(-.59,-.22,Obj.z));""".replace('TSS','TSampler'),T=tex('Stone'),P=xyz,World=ws(),Obj=local())
  surf(albedo,.866)
  prop('NORMAL',code("""float3 f=normalize(cross(ddy(World),ddx(World)));
float3 n=pow(abs(f),3.);n/=max(.001,n.x+n.y+n.z);
float2 x=Texture2DSample(Bump,BumpSampler,P.yz).xy*2.-1.;
float2 y=Texture2DSample(Bump,BumpSampler,P.xz).xy*2.-1.;
float2 z=Texture2DSample(Bump,BumpSampler,P.xy).xy*2.-1.;
float3 v=float3(0.,x)*n.x+float3(y.x,0,y.y)*n.y+float3(z,0)*n.z;
f*=sign(dot(f,ToEye));
return normalize(lerp(f,normalize(SmoothN),.28)+v*.91);""",P=xyz,World=ws(),Bump=tex('Stone_N'),SmoothN=N,ToEye=eye()))
 elif k=='Cutstone':
  offset=code("""float p=sin(dot(floor(W*.00093),float3(31.031,2.717,9.05)));
float3 anchor=W*.01;
return float2(.338*(anchor.x+.537*anchor.y)+ST.x*.421,.317*anchor.y+.671*ST.y);""",2,W=ws(),ST=uv())
  stone=code("""float3 salt=Texture2DSampleBias(Marble,MarbleSampler,Pos,-.65).rgb;
float3 quartz=Texture2DSampleBias(Flint,FlintSampler,Pos*2.78,-.427).rgb;
float shade=dot(.919*salt+.419*quartz,float3(.299,.548,.153));
float wear=smoothstep(.031,.39,shade);
float stain=smoothstep(4.,12.,P.z);
float3 color=lerp(float3(.064,.052,.046),float3(.393,.314,.229),wear);
return (color*.771+salt*.522)*Tone.rgb*lerp(.496,1.,stain)*lerp(.793,1.16,smoothstep(.046,.361,quartz.r));""",Marble=tex('Marble'),Flint=tex('Flint'),Pos=offset,Tone=vert(),P=local())
  surf(stone,.79,.015)
  texture_normal('Flint',.457,offset)
 elif k=='concrete':
  stone=code("""float2 wall=float2(W.x+W.y*.57+W.z*.143,W.z+W.y*.652)*.00183;
float3 old=Texture2DSample(Slab,SlabSampler,ST).rgb;
float3 p=Texture2DSample(Rock,RockSampler,wall).rgb;
float3 q=Texture2DSample(Chip,ChipSampler,wall*4.12).rgb;
float t=.396+.159*cos(dot(W,float3(.002,.0016,.0003)));
float3 gray=dot(p,float3(.47,.43,.1))*float3(.861,.847,.842);
return lerp(gray*.919+q*.689,old*.65,t)*(.665+.447*smoothstep(-125.,455.,W.z));""",W=ws(),ST=uv(),Slab=tex('Brick'),Rock=tex('Marble'),Chip=tex('Flint'))
  surf(stone,.839,.008)
  texture_normal('Brick',.469)
 elif k in ('stripe','wall','gravel','zinc'):
  t={'stripe':'Asphalt','wall':'Brick','gravel':'Verges','concrete':'Brick','zinc':'Asphalt'}[k]
  a={'stripe':'float3(.46,.449,.423)*(0.545+2.134*v)','zinc':'float3(.326,.333,.353)*(.72+.48*v)','gravel':'v*.694','wall':'v*float3(.58,.519,.47)','concrete':'v*float3(.75,.784,.789)'}[k]
  alb=code('float3 v=Texture2DSample(Tex,TexSampler,ST).rgb;return '+a+';',Tex=tex(t),ST=uv())
  surf(alb,.33 if k=='zinc' else .79,.46 if k=='zinc' else .02)
  texture_normal(t,.17 if k=='zinc' else .34 if k=='stripe' else .78)
 elif k.startswith('Tree'):
  albedo=sample(k)
  setmat(blend_mode=u.BlendMode.BLEND_MASKED,opacity_mask_clip_value=.32)
  prop('OPACITY_MASK',mask(k))
  surf(code('return Tree*float3(.548,.679,.683);',Tree=albedo),.92,0.,code('return Tree*float3(.79,1.055,.843)*(.284-.266*Dark);',Tree=albedo,Dark=param('Night',0)))
 elif k in ('lit','lightBox','guide'):
  if k=='guide':surf(color(),.62,.12,code("""float2 ray=(World.xy-Eye.xy)*.01;
float distance=length(ray);
float catchlight=.42+Night*(.14+2.34*(1.-smoothstep(41.,117.,distance)));
return V*catchlight;""",V=color(),Eye=gen('CameraPositionWS'),World=ws(),Night=param('Night',0)))
  else:emissive(code('return float3(1,.44,.124)*(5.41+Dark*8.621);',Dark=param('Night',1 if k=='lightBox' else 0)))
 elif k=='Honeycomb':
  pattern=code("""float2 a=P.yz*.476;
float2 h=float2(1.73205,1.);
float2 r=(frac(a/h)-.5)*h;float2 s=(frac(a/h+.5)-.5)*h;
float2 q=dot(r,r)<dot(s,s)?r:s;
float d=max(dot(abs(q),float2(.866025,.5)),abs(q.y));
float spread=min(.49,max(fwidth(a.x),fwidth(a.y)));
float rim=smoothstep(.374-spread*.51,.418+spread*.51,d);
float edge=smoothstep(.31-spread*.36,.356+spread*.49,d)*(1.-smoothstep(.41,.46,d));
float shadow=lerp(.21,1.,smoothstep(32.,39.,P.z)*(1.-smoothstep(64.,81.,P.z)));
float collar=lerp(.19,1.,smoothstep(49.,58.,abs(P.y))*(1.-smoothstep(83.,94.,abs(P.y))));
float ambient=1.-smoothstep(.581,.93,abs(P.y)*.01);
float recess=smoothstep(24.,44.,P.z)*(1.-smoothstep(49.,68.,P.z));
float dim=lerp(.147+.228*recess+.039*ambient,.921*collar*shadow*(1.-.631*(1.-smoothstep(2.41,5.74,abs(P.z-63.)))),1.-step(0.,P.x));
return dim*(lerp(float3(.0006,.0007,.0008),float3(.034,.037,.042),rim)+float3(.356,.357,.328)*edge*(.49-q.y)*(1.-smoothstep(.32,.53,spread)));""",P=local())
  surf(pattern,.489,.493,code("return Pattern*.192;",Pattern=pattern))
  prop('SPECULAR',.177)
  deformation()
 elif k in ('led','tail'):
  baseLight=(3.7,5.7,6.7,1.) if k=='led' else (2.47,.0014,.0197,1.)
  signal=code("""float3 hit=lerp(L,R,smoothstep(-.02,.02,Pos.y));
float dmg=Pos.x>0?hit.x:hit.z;
float cell=floor(abs(Pos.y)*.194);
float power=1.-smoothstep(.46,.55,dmg+.15*frac(.61*cell));
float k=Pos.x>0?1.:1.+Stop*1.7;
float3 light=Glow.rgb*k;
if(Pos.x>0.){
 // Four optical modules per side. The narrow perimeter is the DRL, the
 // small ellipsoid behind it is the projection lens. Keep the black bezel.
 float y=abs(Pos.y);
 float i=clamp(floor((y-48.76)/9.61),0.,3.);
 float2 st=float2((y-53.53-9.61*i)/3.38,(Pos.z-55.74-.988*i-.073*(y-53.53-9.61*i))/2.79);
 float2 ab=abs(st);
 float shape=length(max(ab-.59,0.))-.294;
 float edge=1.-smoothstep(.067,.174,abs(shape));
 float r=length(st*float2(1.17,1.));
 float lens=1.-smoothstep(.366,.516,r);
 float inner=exp(-r*r*27.);
 float glint=exp(-dot(st-float2(-.16,.197),st-float2(-.16,.197))*78.);
 float reflection=(.57+.43*cos(27.*r))*(1.-smoothstep(.28,.685,r));
 float hot=lerp(.96,1.89,Night);
 light=float3(.009,.019,.041)+float3(.147,.361,.502)*(reflection+lens*.37);
 light+=Glow.rgb*hot*(edge*.644+lens*.31+inner*1.63+glint*.69);
}
if(Pos.x<0.){
 float tip=saturate((abs(Pos.y)-77.4)/2.6);
 float edge=saturate((abs(Pos.y)-73.1)/6.9);
 float row=abs(Pos.z-65.+.00048*Pos.y*Pos.y-.87*edge*edge-.42*tip*tip);
 // Clear lens over a thin, intensely illuminated light guide. The vertical
 // edge softens as the projected bar reaches subpixel size, keeping the
 // stop light legible in the mirror and through fast camera pans.
 float distanceToGuide=Pos.z-65.+.00048*Pos.y*Pos.y-.87*edge*edge-.42*tip*tip;
 float radius=max(.043,Prism.g);
 float aa=clamp(fwidth(distanceToGuide)*.47,.053,.392);
 float inner=1.-smoothstep(radius-aa,radius+aa,row);
 float taper=1.-.62*smoothstep(.65,.923,row);
 float cellShade=.956+.044*cos(Pos.y*13.6);
 float ray=inner*min(1.,(radius+.05)/aa);
 float jacket=.16+.71*exp(-6.42*row*row)+.13*exp(-1.46*row*row);
 float lit=lerp(1.,.53,Night);
 float3 border=light*float3(1.221,.013,.674)*taper*jacket*Prism.b;
 float3 strip=float3(15.11,1.98,1.976)*Prism.r*ray*(1.+.44*Stop);
 light=(border+strip)*cellShade*lit;
}
if(Pos.x<0&&abs(Pos.y)>67&&abs(Pos.y)<80)light=lerp(light,float3(9,10,12),Back);
return lerp(float3(.018,.003,.006),light,power);""",Pos=local(),Prism=param('Prism',(3.927,.128,.603,1.)),Glow=param('Glow',baseLight),L=param('LeftHit',(0,0,0,0)),R=param('RightHit',(0,0,0,0)),Stop=param('Brake',0),Back=param('Reverse',0),Night=param('Night',0))
  emissive(signal);deformation()
 elif k in ('lens','glass'):
  tinted=k=='glass'
  setmat(blend_mode=u.BlendMode.BLEND_TRANSLUCENT)
  setmat(translucency_lighting_mode=u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
  maskHit=code('return smoothstep(.61,.83,max(L.x,R.x))*Texture2DSample(T,TSampler,ST).a;',1,L=param('LeftHit',(0,0,0,0)),R=param('RightHit',(0,0,0,0)),T=tex('Fracture'),ST=uv())
  surf((.003,.012,.026) if tinted else (.092,.144,.212),.084,.55,code('return float3(.65,.71,.79)*Crack+Sky*lerp(.32,1.,smoothstep(-90.,-65.,P.x));',Crack=maskHit,P=local(),Sky=reflection((.758,.879,1.03) if tinted else (.51,.63,.77))))
  prop('OPACITY',code("return saturate(Value*lerp(.844,1.,smoothstep(-90.,-65.,P.x))+Crack*.81);",1,Value=param("Transparency",.841 if tinted else .12),Crack=maskHit,P=local()))
  if not tinted:deformation()
 elif k in ('RearView','doorMirror'):
  if k=='RearView':st=code('return float2(.5+(ST.x-.676)*1.163,ST.y);',2,ST=uv())
  else:st=code('return float2(saturate(.5-sign(P.y)*.297-((P.y-sign(P.y)*110.3)*.021)),saturate(.5-(P.z-89.2)*.069));',2,P=local())
  emissive(code("""float3 scene=Texture2DSample(Image,ImageSampler,ST).rgb;
float3 deep=scene/(1.+.096*scene)*float3(.787,.877,.954);
float3 film=lerp(float3(.0022,.0047,.0087),float3(.0119,.016,.024),smoothstep(.14,.819,ST.y));
return lerp(float3(.058,.104,.17),deep*Light+film*(1.-Light),Active);""",Image=tex('DayCoast','LiveMirror'),Active=param('MirrorOn',0),ST=st,Light=param('ThroughGlass',1.)))
 elif k=='Disc':
  surf(code("""float r=length(P.xz);float a=atan2(P.x,P.z)/6.2831853;
float2 p=float2(frac(46*a+floor(r*1.42)*.31),frac(1.42*r))-.5;
float dotmask=smoothstep(.128,.24,length(p));
float grain=sin(r*19.);
return float3(.202,.208,.219)*(.18+.82*dotmask)*(.935+.07*grain);""",P=local()),.39,.721,code("""float r=length(P.xz);
float a=smoothstep(.26,1.02,Temp)*smoothstep(9.,14.,r)*(1.-smoothstep(19.2,22.,r));
return float3(1.88,.096,.009)*a*a*(.82+.171*cos(r*8.75));""",P=local(),Temp=param('Temperature',0.)))
 elif k=='Rubber':
  alpha=code("""float edge=smoothstep(0.,.109,ST.x)*(1.-smoothstep(.91,1.,ST.x));
float tread=1.-.38*smoothstep(.734,.96,cos(ST.x*31.4159));
return Density.r*edge*tread*(.77+.34*Texture2DSample(Grain,GrainSampler,ST*float2(.072,.64)).r);""",1,ST=uv(),Density=vert(),Grain=tex('Asphalt'))
  emissive((.002,.0023,.003),alpha)
 elif k in ('Vapour','Shade','Glow'):
  if k=='Shade':
   emissive((.0004,.0005,.0009),code('float2 p=abs(ST-.5)*2.;return saturate(Strength*(1.-smoothstep(.156,1.,length(pow(p,2.22)))));',1,ST=uv(),Strength=param('Density',.97)))
  elif k=='Glow':
   emissive(param('Tint',(1,.01,.025,1)),code('return Amp*pow(saturate(1.-2.*distance(ST,float2(.5,.5))),2.8);',1,ST=uv(),Amp=param('Density',1)),'ADDITIVE')
  else:
   emissive(param('Tint',(.66,.683,.722,1)),code("""float2 p=ST-.5;float d=length(p)*2.;
float2 warp=sqrt(Texture2DSample(Cloud,CloudSampler,ST*.049+T*.003).rb)-.48;
float2 f=ST+warp*.439;
float a=sqrt(Texture2DSample(Cloud,CloudSampler,f*.129+T*.009).b);
float b=sqrt(Texture2DSample(Cloud,CloudSampler,f.yx*.247-T*.011).g);
float steam=smoothstep(.326,.767,a*.546+b*.46);
return Amp*(1.-smoothstep(.009,.959,d+warp.g*.972))*(.071+1.943*steam);""",1,Cloud=tex('SeaState'),ST=uv(),T=now(),Amp=param('Density',.36)))
 elif k=='Plume':
  plume=code("""float layer=floor(ST.x);
float u=frac(ST.x);
float a=u*6.283;
float z=ST.y;
float t=Clock+Seed;
float2 uv=float2(z*.683-t*3.13,Seed+.14*sin(a+.77*z)+.11*cos(t*31.)+layer*.176);
float noise=Texture2DSample(Gas,GasSampler,uv).g;
float lumps=Texture2DSample(Gas,GasSampler,uv*.329+float2(.096,.081)*cos(a)).r;
float folds=sin(a*5.+cos(3.*a)-z*8.16+noise*16.4+t*38.);
float whiskers=.5+.5*cos(a*11.+z*9.+t*68.+lumps*21.);
float fraction=.13+noise*1.68+lumps*.931+.12*folds+.156*whiskers;
float drop=smoothstep(.06,.73,fraction);
float blue=1.-smoothstep(.033,.297,z+.108*folds-.106*fraction);
float hot=smoothstep(.238,.643,z+.173*lumps-.057*folds);
float3 fire=lerp(float3(2.76,.317,.025),float3(2.37,.751,.112),hot*fraction);
float3 front=lerp(float3(.27,.62,1.494),float3(.822,1.19,2.117),whiskers);
float3 tint=lerp(fire,front,blue);
tint*=lerp(float3(.873,1.078,1.219),float3(1.001,.992,.936),saturate(Seed*3.+z*.41+.17*folds));
float core=layer>1.4?1.:0.;
float attenuation=layer<.8?.316:layer<1.7?.919:.884;
float power=drop*(.123+whiskers*.859)*(.346+fraction*1.347)*(1.-smoothstep(.33,.971,z+.218-.277*fraction+.163*folds));
if(layer>4.4){
   tint=lerp(float3(2.28,2.717,3.821),float3(.612,1.314,2.641),smoothstep(.16,.681,z));
   power=(1.-smoothstep(.15,.959,z))*(1.433+noise*1.15);
}
return max(float3(0.,0.,0.),(tint+float3(.312,.429,.467)*core)*power*Amp*attenuation);""",ST=uv(),Gas=tex('Asphalt'),Clock=now(),Seed=param('Turbine',0),Amp=param('Heat',1))
  emissive(plume,.41,'ADDITIVE')
  offset=code("""float z=saturate(-P.x*.01);
float phi=Seed*21.41;
float stretch=1.+.316*sin(Clock*19.+Seed*14.31);
float3 tip=float3(-z*12.*sin(Clock*23.+phi),sin(z*9.-Clock*49.+phi)*7.*stretch,cos(z*11.-Clock*45.+phi)*7.+z*(13.+6.*sin(phi)));
float r=sin(P.x*.27+Clock*58.+phi)*.226+cos(P.z*.139+P.y*.09+Clock*43.+phi)*.216;
return (tip+float3(0.,P.yz*r))*smoothstep(0.,.74,z);""",P=local(),Clock=now(),Seed=param('Turbine',0))
  direction=node('Transform',-341,956,transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_LOCAL,transform_type=u.MaterialVectorCoordTransform.TRANSFORM_WORLD)
  wire(offset,direction);prop('WORLD_POSITION_OFFSET',direction)
 elif k in ('Spark','Shard'):
  if k=='Spark':emissive((13.,3.1,.31))
  else:surf((.039,.041,.058),.38,.71)
 elif spec.get('t'):
  t=spec['t']
  keyname='Cluster' if k=='LCD' else None
  value=sample(t,label=keyname)
  if k=='LCD':
   value=code('float3 v=Texture2DSample(Scr,ScrSampler,ST).rgb;return v*(.73-.34*Night);',Scr=tex('LCD','Cluster'),ST=uv(),Night=param('Night',0))
  if k=='Headrest':value=code('return Texture2DSample(Art,ArtSampler,ST).rgb*.029;',Art=tex(t),ST=uv())
  clip=k in ['Centre','ButtonA','ButtonB','CaliperPrint','WheelCaps','Badge','Switches','Headrest','LCD']
  if spec.get('basic') and k not in ('license','CaliperPrint','Badge','WheelCaps','Headrest'):
   emissive(value,mask(t) if clip else None,'MASKED')
  else:
   if k.startswith('Tyre'):
    rubber=code((base/'Tools/Tread.hlsl').read_text(),Base=value,Chip=tex('Macadam'),Stamp=tex('Sidewall'),Rear=val(1 if k=='TyreR' else 0),P=local())
    surf(rubber,.634,0.,code('return Side*.157;',Side=rubber))
    prop('SPECULAR',.196)
   elif k=='license':
    mark=code("""float2 st=(ST-.5)*float2(.976,1.212)+.5;
float3 raw=Texture2DSampleLevel(Tag,TagSampler,saturate(st),.08).rgb;
float ink=smoothstep(.194,.689,raw.r);
float cap=1.-smoothstep(.381,.432,abs(ST.x-.5));
float varnish=.954+.046*cos(ST.y*81.);
float3 base=float3(.006,.0067,.0071)*varnish;
return lerp(base,float3(.335,.326,.319)*varnish,ink*cap);""",Tag=tex(t),ST=uv())
    surf(mark,.632,.07,code('return Dye*float3(.121,.106,.099);',Dye=mark))
   else:surf(value,.332,.17)
   if clip:
    setmat(blend_mode=u.BlendMode.BLEND_MASKED)
    prop('OPACITY_MASK',mask(t))
   if k in ('license','Badge'):deformation()
 elif k in ('CabinLight','Needle'):emissive(color())
 else:
  metal=spec.get('metal',.52 if k=='metal' else 0)
  rough=spec.get('rough',.39 if k=='metal' else .8)
  luster={'chrome':1.56,'titanium':.98,'BlackSatin':.252,'enamel':.463,'Billet':1.334}
  glow=reflection(luster[k]) if k in luster else None
  if k in ('titanium','enamel','chrome'):
   mweight=code("""float3 p=P*.01;
float y=abs(p.y);
float shield=smoothstep(.162,.316,y)*smoothstep(1.861,2.09,p.x)*(1.-smoothstep(.27,.342,p.z));
float mirror=smoothstep(1.662,1.805,p.x)*smoothstep(.487,.604,y)*(1.-smoothstep(.33,.394,p.z));
float cover=smoothstep(.723,.933,-p.x)*(1.-smoothstep(1.545,1.719,-p.x))*(1.-smoothstep(.398,.449,y))*smoothstep(.74,.8,p.z);
float plate=smoothstep(2.128,2.17,-p.x)*(1.-smoothstep(.281,.311,y))*(1.-smoothstep(.064,.082,abs(p.z-.488)));
return saturate(1.-.766*max(shield,mirror)-(.437+.535*Night)*cover-.852*plate);""",1,P=local(),Night=param("Night",0))
   glow=code("return L*Gain;",L=glow,Gain=mweight)
   if k=='enamel':
    glow=code("""float w=abs(P.y);
float u=saturate((w-73.1)/6.9),v=saturate((w-77.4)/2.6);
float z=abs(P.z-65.+.00048*w*w-.87*u*u-.42*v*v);
float3 hit=lerp(L,R,smoothstep(-.2,.2,P.y));
float power=1.-smoothstep(.46,.55,hit.z+.15*frac(.61*floor(w*.194)));
float rail=(.482*exp(-.785*z*z)+.218*exp(-.157*z*z)+.077*exp(-.038*z*z))*(1.-smoothstep(79.98,81.22,w))*smoothstep(190.,197.,-P.x);
return Light+power*rail*float3(2.914,0.,.029);""",Light=glow,P=local(),L=param('LeftHit',(0,0,0,0)),R=param('RightHit',(0,0,0,0)))
   albedo=code("return C*(.097+.903*Gain);",C=color(),Gain=mweight)
   surf(albedo,code("return lerp(.412,Base,Gain);",1,Base=val(rough),Gain=mweight),metal,glow)
   prop('SPECULAR',code('return .164+.336*Gain;',1,Gain=mweight))
  else:surf(color(),rough,metal,glow)
  if k in ['chrome','BlackSatin','black','titanium','enamel','Billet']:deformation()
def run():
 global key,mat,outputs,params,coords,snips
 filt=os.getenv('RIVIERA_SURFACES','').split()
 for key in sorted({g['mat'] for g in data['groups']}|{"Rubber"}):
  if filt and key not in filt:continue
  fullpath=path+'/M_'+key
  msg(key)
  if A.does_asset_exist(fullpath):
   mat=A.load_asset(fullpath);M.delete_all_material_expressions(mat)
  else:mat=F.create_asset('M_'+key,path,u.Material,u.MaterialFactoryNew())
  outputs=[];params={};coords={};snips=[]
  setmat(two_sided=True,tangent_space_normal=True,blend_mode=u.BlendMode.BLEND_OPAQUE,shading_model=u.MaterialShadingModel.MSM_DEFAULT_LIT)
  try:generate(key)
  except Exception as ex:
   u.log_error("SURFACE "+key+" "+str(ex))
   raise
  mat.modify()
  if not A.save_loaded_asset(mat,False):raise ValueError('Save failed '+key)
 msg('DONE Materials')
run()
