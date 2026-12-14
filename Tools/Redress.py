"""Refresh the instanced scenery in the generated level, leaving all other actors intact."""
import unreal as u
from pathlib import Path
import json,os
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
art=base/'Local/Art'
A=u.EditorAssetLibrary
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
editor=u.get_editor_subsystem(u.UnrealEditorSubsystem)
entries=json.loads((art/'model.json').read_text())['groups']
pick=os.getenv('RIVIERA_ONLY','').split()
groups={item['name']:item for item in entries if item['group']=='Scenery' and (not pick or item['name'] in pick)}
name='/Game/Drive/Maps/Rivage'
assert levels.load_level(name)
world=editor.get_editor_world()
ready={}
for key in groups:
 mesh=A.load_asset('/Game/Drive/Scenery/SM_'+key)
 file=art/'models'/(key+'.rix')
 if not mesh or not file.exists() or not file.stat().st_size:raise ValueError('Incomplete '+key)
 ready[key]=(mesh,file.as_posix())
count=0
for actor in actors.get_all_level_actors():
 if actor.get_actor_label() in groups and actor.get_component_by_class(u.HierarchicalInstancedStaticMeshComponent):
  assert actors.destroy_actor(actor)
  count+=1
for key,(mesh,transforms) in ready.items():
 g=groups[key]
 assert u.RivieraForge.place_instances(world,mesh,transforms,key,g['cull'],g['cast'])
if count<(len(groups)-2 if pick else min(41,len(groups))):raise ValueError('Unexpected map contents, declining to save')
# Road paint is applied as part of the scanned surface. Keep old meshes editable and hidden.
for actor in actors.get_all_level_actors():
 label=actor.get_actor_label()
 if label.startswith("Route_stripe_") or label=="Detail_stripe":
  actor.set_actor_hidden_in_game(True)
  actor.set_is_temporarily_hidden_in_editor(True)
assert levels.save_current_level()
u.log_warning('RIVIERA DONE Replaced '+str(count)+' and placed '+str(len(groups)))
