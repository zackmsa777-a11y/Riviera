"""Generate road-ready versions of CC0 Poly Haven scans. Run in an isolated background Blender."""
import bpy, sys, json, numpy as np, struct, time
from pathlib import Path
base=Path(__file__).resolve().parents[1]
path=base/'Local'/'References'
models=base/'Local'/'Art'/'models'
def log(*args): print('RIV',*args,flush=True)
def section(key,p,n,uv,tri):
    # Blender world in metres to a left-handed Unreal world.
    data=np.zeros((len(p),9),dtype='<f4')
    data[:,:3]=p*np.array([100,-100,100])
    data[:,3:6]=n*np.array([1,-1,1])
    data[:,6:8]=uv
    data[:,8:].view(np.uint8)[:]=255
    with open(models/('Detail_'+key+'.rvm'),'wb') as f:
        f.write(struct.pack('<ii',len(p),tri.size))
        f.write(data.tobytes())
        f.write(tri.astype('<u4').tobytes())
    log(key,len(tri),'triangles',np.min(p,axis=0).round(2),np.max(p,axis=0).round(2))
def leaves(gl,k,pr,key,target):
    raw=(path/k/(k+'.bin')).read_bytes()
    def read(typ,dim):
        a=gl['accessors'][pr['attributes'][typ]]
        start=gl['bufferViews'][a['bufferView']].get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(raw,dtype='<f4',count=a['count']*dim,offset=start).reshape((-1,21,dim))
    group=read('POSITION',3)
    rng=np.random.default_rng(778)
    # Sample each part of the crown, retain the spine and contour, vary scale with area.
    take=np.sort(rng.choice(len(group),target,replace=False))
    ids=[16,0,1,8,9,20]
    p=group[take][:,ids]
    normal=read('NORMAL',3)[take][:,ids]
    uv=read('TEXCOORD_0',2)[take][:,ids]
    scale=np.sqrt(len(group)/target)
    basepos=p[:,0:1]
    p=basepos+(p-basepos)*(scale*1.18)
    tri=(np.array([[1,2,0],[1,3,2],[2,3,4],[3,5,4]])[None]+np.arange(len(take))[:,None,None]*6).reshape((-1,3))
    p=p.reshape((-1,3))
    normal=normal.reshape((-1,3))
    # Mirror the original normal winding after simplification when needed.
    a,b,c=p[tri[:,0]],p[tri[:,1]],p[tri[:,2]]
    flip=(np.cross(b-a,c-a)*normal[tri[:,0]]).sum(1)<0.
    tri[flip]=tri[flip,::-1]
    p=p[:,[0,2,1]]*np.array([1,-1,1])
    normal=normal[:,[0,2,1]]*np.array([1,-1,1])
    section(key,p,normal,uv.reshape((-1,2)),tri)
def bake(k,primitive,key,limit,selection='',origin=False):
    gl=json.loads((path/k/(k+'.gltf')).read_text())
    if primitive is not None:
        pr=gl['meshes'][0]['primitives'][primitive]
        if primitive==1 and 'island_tree' in k:
            leaves(gl,k,pr,key,limit)
            return
        gl['meshes'][0]['primitives']=[pr]
    for mat in gl['materials']:
        mat.pop('normalTexture',None);mat.pop('occlusionTexture',None);mat.get('pbrMetallicRoughness',{}).pop('metallicRoughnessTexture',None)
    f=path/k/'Riviera_lod.gltf';f.write_text(json.dumps(gl))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll=bpy.data.collections.new('Riviera '+key)
    bpy.context.scene.collection.children.link(coll)
    bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection.children[coll.name]
    bpy.ops.import_scene.gltf(filepath=str(f),merge_vertices=True)
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and selection in o.name]
    obj=max(objects,key=lambda o:len(o.data.polygons))
    log('input',obj.name,len(obj.data.polygons))
    if key=='Ochre':
        import bmesh
        bm=bmesh.new();bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00036)
        bm.to_mesh(obj.data);bm.free()
    if limit<len(obj.data.polygons):
        mod=obj.modifiers.new('Road LOD','DECIMATE')
        mod.ratio=limit/len(obj.data.polygons)
        mod.use_collapse_triangulate=True
    dep=bpy.context.evaluated_depsgraph_get()
    resolved=obj.evaluated_get(dep)
    mesh=resolved.to_mesh()
    M=obj.matrix_world.copy()
    if not origin:M.translation=(0,0,0)
    mesh.transform(M)
    mesh.calc_loop_triangles()
    vertices=np.empty(len(mesh.vertices)*3,np.float32);mesh.vertices.foreach_get('co',vertices)
    indices=np.empty(len(mesh.loops),np.int32);mesh.loops.foreach_get('vertex_index',indices)
    verts=vertices.reshape((-1,3))[indices]
    normals=np.empty(len(mesh.loops)*3,np.float32);mesh.corner_normals.foreach_get('vector',normals)
    uv=np.empty(len(mesh.loops)*2,np.float32);mesh.uv_layers.active.data.foreach_get('uv',uv)
    uv=uv.reshape((-1,2));uv[:,1]=1.-uv[:,1]
    tri=np.empty(len(mesh.loop_triangles)*3,np.int32);mesh.loop_triangles.foreach_get('loops',tri)
    values=np.column_stack([verts,normals.reshape((-1,3)),uv])
    u,idx,remap=np.unique(values.round(5),axis=0,return_index=True,return_inverse=True)
    section(key,values[idx,:3],values[idx,3:6],values[idx,6:8],remap.ravel()[tri].reshape((-1,3)))
    resolved.to_mesh_clear()
for k in sys.argv[sys.argv.index('--')+1:]:
    if k=='namaqualand_cliff_02':bake(k,None,'Slabs',17200)
    if k=='rock_face_01':bake(k,None,'Shale',7100)
    if k=='rock_face_02':bake(k,None,'Lime',7800)
    if k=='marble_cliff_02':bake(k,None,'Marble',16200)
    if k=='sand_rocks_small_01':bake(k,None,'Shingle',6220)
    if k=='boulder_01':bake(k,None,'Ochre',2602,origin=True)
    if k=='coastal_cliff_02':bake(k,None,'Scarp',32768,origin=True)
    if k=='flower_gazania':bake(k,None,'Gazania',486,'_g_LOD')
    if k=='grass_medium_01':bake(k,None,'Fescue',188,'_tall_a_LOD')
    if k=='shrub_04':bake(k,None,'Shrub',1120)
    if k.startswith('island_tree_'):
        number=k[-1]
        bake(k,0,'Carob'+number,3650)
        bake(k,1,'Canopy'+number,5300 if number=='1' else 4080)
        bake(k,2,'Boughs'+number,6300)
log('DONE')
