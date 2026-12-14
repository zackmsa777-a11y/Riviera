import unreal as u
from pathlib import Path
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
A=u.EditorAssetLibrary
path='/Game/Drive/Textures'
for label in ('Ciel','Minuit'):
    item=u.AssetImportTask()
    f=base/('Local/Art/textures/'+label+'.hdr')
    for k,v in dict(automated=True,replace_existing=True,save=True,filename=f.as_posix(),destination_path=path,destination_name=label).items():item.set_editor_property(k,v)
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([item])
    texture=A.load_asset(path+'/'+label)
    if not texture or not isinstance(texture,u.TextureCube):raise ValueError('Not cubemap '+label)
    texture.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_HDR)
    texture.set_editor_property('max_texture_size',256)
    texture.set_editor_property('srgb',False)
    A.save_loaded_asset(texture,False)
u.log_warning('RIVIERA DONE HDR sky lighting')
