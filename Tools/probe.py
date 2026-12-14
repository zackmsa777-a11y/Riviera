import unreal as u
for obj in [u.MaterialEditingLibrary, u.MaterialExpressionCustom, u.Material, u.EditorAssetLibrary, u.LevelEditorSubsystem, u.EditorActorSubsystem, u.MaterialExpressionTextureObjectParameter, u.Texture2D, u.CustomInput]:
 u.log_warning("RIVIERA " + str(obj) + ' | '+','.join(v for v in dir(obj) if not v.startswith('_')))
u.log_warning("RIVIERA "+ str(u.MaterialExpressionCustom.__doc__))
u.log_warning("RIVIERA "+ str(u.MaterialShadingModel.__dict__.keys()))
u.log_warning("RIVIERA "+str(u.MaterialProperty.__dict__.keys()))
