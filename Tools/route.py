"""Author a self-contained Unreal map. All scenery stays editable in the Level Outliner."""
import unreal as u
import json, sys, os, math, struct
from pathlib import Path
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
art=base/'Local/Art'
model=json.loads((art/'model.json').read_text())
A=u.EditorAssetLibrary
def log(x): u.log_warning('RIVIERA '+str(x))
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
editor=u.get_editor_subsystem(u.UnrealEditorSubsystem)
V,R=u.Vector,u.Rotator
name='/Game/Drive/Maps/'+os.getenv('RIVIERA_MAP','Rivage')
if A.does_asset_exist(name):raise RuntimeError('Map exists, choose a new name to avoid replacing local changes')
assert levels.new_level(name)
world=editor.get_editor_world()
def spawn(cls,label,pt=V(),rot=R(),folder='Light'):
 a=actors.spawn_actor_from_class(cls,pt,rot)
 a.set_actor_label(label)
 a.set_folder_path('Corniche/'+folder)
 return a
def tagged(a,tag):
 a.set_editor_property('tags',[u.Name(tag)])
 return a
def tune(comp,**kw):
 for k,v in kw.items():
  try:comp.set_editor_property(k,v)
  except Exception as err:log('tune '+k+' '+str(err))
def static(mesh,label,pt,rot=R(),scale=V(1,1,1),shadow=True,folder='Road'):
 a=spawn(u.StaticMeshActor,label,pt,rot,folder)
 c=a.static_mesh_component
 c.set_static_mesh(mesh)
 c.set_cast_shadow(shadow)
 c.set_collision_enabled(u.CollisionEnabled.NO_COLLISION)
 c.set_mobility(u.ComponentMobility.STATIC)
 a.set_actor_scale3d(scale)
 return a
s=spawn(u.DirectionalLight,'Soleil',V(0,0,2400),R(0,-18,145))
sc=s.get_component_by_class(u.DirectionalLightComponent)
sc.set_mobility(u.ComponentMobility.MOVABLE)
sc.set_intensity(6.24)
sc.set_light_color(u.LinearColor(1,.736,.469))
tune(sc,dynamic_shadow_distance_movable_light=12300.,dynamic_shadow_cascades=3,cascade_distribution_exponent=2.45,light_source_angle=1.29,shadow_bias=.39,shadow_slope_bias=.51,contact_shadow_length=.036)
tagged(s,'Sun')
sky=spawn(u.SkyLight,'Mediterranean ambient',V(0,0,210))
sk=sky.get_component_by_class(u.SkyLightComponent)
sk.set_mobility(u.ComponentMobility.MOVABLE)
sk.set_intensity(1.18)
tune(sk,lower_hemisphere_is_black=False,sky_distance_threshold=105.,cubemap_resolution=256,real_time_capture=False)
tagged(sky,'Sky')
fog=spawn(u.ExponentialHeightFog,'Sea haze',V(0,0,-1060))
fc=fog.get_component_by_class(u.ExponentialHeightFogComponent)
fc.set_mobility(u.ComponentMobility.MOVABLE)
tune(fc,fog_density=.0095,fog_height_falloff=.126,fog_inscattering_luminance=u.LinearColor(.49,.576,.71),fog_cutoff_distance=140000.,start_distance=5200.,fog_max_opacity=.78)
tagged(fog,'Haze')
spawn(u.PlayerStart,'Départ',V(0,0,100),folder='Start')
road=struct.unpack('<7f',(base/'Content/Data/Terrain.bin').read_bytes()[:28])
dz=road[4]
for i,a in enumerate(model['groups']):
 group=a['group']
 key=a['name']
 folder='Chiron' if group not in ['Special','Road','Scenery'] else group
 path='/Game/Drive/'+folder+'/SM_'+key
 m=A.load_asset(path)
 if not m:raise RuntimeError('No mesh '+path)
 if group=='Road':
  body=static(m,key,V(*a['origin']),shadow=a['mat'] not in ['stripe','asphalt','gravel'],folder='Ribbons/'+a['mat'])
  tune(body.static_mesh_component,ld_max_draw_distance=41500.)
 elif group=='Scenery':
  assert u.RivieraForge.place_instances(world,m,(art/'models'/(key+'.rix')).as_posix(),key,a['cull'],a['cast'])
 elif group=='Special':
  if key=='Atmosphere':
   env=static(m,'Azur',V(0,0,0),scale=V(3450,3450,3450),shadow=False,folder='Light')
   tagged(env,'Panorama')
   tune(env.static_mesh_component,never_distance_cull=True,receives_decals=False,affect_distance_field_lighting=False)
 elif group not in ('Aero','Struts','WheelColumn','Cockpit','Needle','Mirror','Pillars'):
  xyz=a.get('pivot',[0,0,0,0,0,0,1])
  pt=V(xyz[0],xyz[1],xyz[2]+dz+1.2)
  body=static(m,key,pt,R(0,math.degrees(road[5]),0),shadow=True,folder='Preview only/Chiron')
  body.set_actor_hidden_in_game(True)
  tagged(body,'Showroom')
try:editor.set_level_viewport_camera_info(V(-490,0,dz+162),R(0,-7.5,0))
except Exception as e:log(e)
assert levels.save_current_level()
log('DONE Corniche '+name)

