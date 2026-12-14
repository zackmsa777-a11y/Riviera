import bpy, sys
from pathlib import Path
path=Path(__file__).resolve().parents[1]/'Local'/'References'
print('RIV path',path,sys.argv)
for k in sys.argv[sys.argv.index('--')+1:]:
 f=path/k/(k+'.gltf')
 if not f.exists(): print('RIV wrong',f);continue
 print('RIV ',k,flush=True)
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.context.scene.collection.children.link(bpy.data.collections.new("Riviera reference "+k))
 bpy.ops.import_scene.gltf(filepath=str(f))
 for i,obj in enumerate(bpy.context.scene.objects):
  if obj.type!='MESH':continue
  print('RIV ',obj.name,'p',','.join('%.2f'%x for x in obj.matrix_world.translation),'dim',','.join('%.2f'%x for x in obj.dimensions),len(obj.data.polygons),' '.join(x.name for x in obj.data.materials if x),flush=True)
  if i>=14:break
