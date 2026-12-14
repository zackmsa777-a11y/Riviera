"""Import colour and normal maps for the CC0 surface scans."""
from pathlib import Path
import unreal as u
import os
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
source=base/'Local'/'References'
def fetch(name,role):
 d=source/name
 image=list(d.glob('*'+role+'*.jpg'))+list((d/'textures').glob(name+'_'+role+'*.jpg'))
 return image[0]
images={"SeaState":base/"Local/Art/textures/SeaState.tga"}
for group,name in [('Scarp','coastal_cliff_02'),('Ochre','boulder_01'),('Gazania','flower_gazania'),('Fescue','grass_medium_01'),('Shrub','shrub_04')]:
 images[group]=fetch(name,'diff')
 if group in ('Scarp','Ochre'):images[group+'_N']=fetch(name,'nor_gl')
for group,name in [('Slabs','namaqualand_cliff_02'),('Shale','rock_face_01'),('Lime','rock_face_02'),('Marble','marble_cliff_02'),('Shingle','sand_rocks_small_01')]:
 images[group]=fetch(name,'diff')
 images[group+'_N']=fetch(name,'nor_gl')
images['PineBark']=fetch('pine_tree_01','bark_diff')
images['Twig']=fetch('pine_tree_01','twig_diff')
for v in ('1','2'):
 for key,tag in [('Carob','diff'),('Canopy','leaves_diff'),('Boughs','branches_diff')]:
  images[key+v]=fetch('island_tree_0'+v,tag)
for group,name in [('Circuit','asphalt_track'),('Macadam','asphalt_02')]:
 images[group]=fetch(name,'Diffuse');images[group+'_N']=fetch(name,'nor_dx');images[group+'_R']=fetch(name,'Rough')
A=u.EditorAssetLibrary
path='/Game/Drive/Textures'
tasks=[]
for label,f in images.items():
 if A.does_asset_exist(path+'/'+label):continue
 task=u.AssetImportTask()
 for k,v in dict(automated=True,replace_existing=False,save=True,filename=f.as_posix(),destination_path=path,destination_name=label).items():task.set_editor_property(k,v)
 tasks.append(task)
if tasks:u.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks)
for label,f in images.items():
 tex=A.load_asset(path+'/'+label)
 if not tex:raise RuntimeError('Missing '+label)
 normal=label.endswith('_N')
 tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP if normal else u.TextureCompressionSettings.TC_DEFAULT)
 tex.set_editor_property('srgb',not normal)
 if normal:tex.set_editor_property('flip_green_channel','nor_gl' in f.name)
 for prop in ['address_x','address_y']:tex.set_editor_property(prop,u.TextureAddress.TA_WRAP)
 if label.endswith('_R'):tex.set_editor_property('max_texture_size',1024)
 A.save_loaded_asset(tex,False)
u.log_warning('RIVIERA DONE '+str(len(tasks))+' new environment textures')
