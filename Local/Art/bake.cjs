const fs=require('fs'), path=require('path'), sharp=require('sharp')
process.chdir(__dirname)
const read=name=>fs.readFileSync("in/"+name,"utf-8")
const g=read('game.js').split('\n')
const get=(a,b)=>g.slice(a-1,b).join('\n')+'\n'
const pack=get(1,10)+
'const scene=new T.Scene(),camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight();'+
'const maps=Array.from({length:14},(_,i)=>{const x=new T.Texture();x.userData.no=i;return x});'+
get(39,45)+get(127,848)+get(1179,1182)+
'for(const w of wheels)w.userData.rotateShutter(0);instrumentPanel(1,3,0,0,0,0,890,0,false,0,false,0);scene.updateMatrixWorld(true);'+
'globalThis.riv={T,scene,car,wheels,pods,carParts,maps,vegetation,batches,bends,posts,route,point,angle,mats:{asphalt,rock,gravel,stripe,wall,metal,zinc,guide,signBlack,whitePost,bark,concrete,lit,ochre,lightBox,fascia,coach,paint,carbon,weave,black,chrome,glass,tail,led,lens,doorMirror,enamel,titanium,brakeRotor,license:license.material},fissures}'
const build=require('esbuild').buildSync({stdin:{contents:pack,resolveDir:path.resolve('in')},bundle:true,write:false,platform:'node'})
const can=require('@napi-rs/canvas')
globalThis.carParts=JSON.parse(read('parts.json'))
globalThis.carData=fs.readFileSync('in/model.bin').toString('base64')
globalThis.document={createElement:type=>can.createCanvas(16,16)}
new Function(build.outputFiles[0].text)()
const {T,scene,car,wheels,pods,maps,vegetation,batches,bends,posts,mats,fissures}=riv
const names=new Map(Object.entries(mats).map(([n,m])=>[m,n]))
for(let [k,v] of bends)if(names.has(k))names.set(v,names.get(k))
if(process.env.DETAIL){console.log('batches', [...batches].map(([n,b])=>[n,b.trans.length,names.get(b.m)||b.m.map?.userData.no||b.m.id].join(':')).join('; '))
console.log('world',scene.children.length,posts.slice(0,2))
const inspect=(obj,depth=0)=>{if(obj.isMesh||obj.isSprite)return;console.log(' '.repeat(depth),obj.name||obj.id,obj.position.toArray().map(n=>n.toFixed(2)).join(','),obj.children.length,obj.visible);for(const ch of obj.children)inspect(ch,depth+1)}
inspect(car)
let materials=new Map()
car.traverse(obj=>{
 if(!obj.isMesh)return
 const m=obj.material
 if(!materials.has(m))materials.set(m,[names.get(m)||m.id,m.type.slice(0,9),m.color?.getHexString(),m.map?.image?.width,m.map?.image?.height,m.vertexColors?'vc':'',m.transparent?'tr':'',0])
 materials.get(m)[7]+=obj.geometry.attributes.position.count
})
console.log([...materials.values()].map(b=>b.join(' ')).join('\n'))}

eval(fs.readFileSync('export.cjs','utf-8'))
