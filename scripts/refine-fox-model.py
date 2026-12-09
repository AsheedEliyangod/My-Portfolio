"""Deterministic offline derivative of the licensed Khronos Fox GLB.
Optional authoring dependencies: numpy, scipy, Pillow. Runtime needs none.
Retain skeleton, animation buffers and bind transforms; refine only the skin mesh
and the coat textures. Do not overwrite the original.
"""
import argparse, copy, io, json, struct
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt


def read_glb(path):
    data = Path(path).read_bytes()
    assert data[:4] == b'glTF' and struct.unpack_from('<I', data, 4)[0] == 2
    n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20+n]), data[28+n:]


def accessor(doc, raw, i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
    typ = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    dt = np.dtype({5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']])
    start = v.get('byteOffset',0)+a.get('byteOffset',0)
    return np.ndarray((a['count'],typ), dtype=dt, buffer=raw, offset=start,
                      strides=(v.get('byteStride',typ*dt.itemsize),dt.itemsize)).copy()


def smoothstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)


def freedom(p):
    # Keep paws on their authored floor and the face aligned to existing eye/nose
    # attachments. Retain the ear silhouette. Round the chest, haunches and tail.
    feet=smoothstep(5,23,p[...,1]); face=1-smoothstep(30,48,p[...,2]);
    return .78*feet*face


def refine(p,w,f,uv):
    edge_faces=defaultdict(list); neighbors=[set() for _ in p]
    for a,b,c in f:
        for i,j,k in ((a,b,c),(b,c,a),(c,a,b)):
            edge_faces[tuple(sorted((i,j)))].append(k)
            neighbors[i].add(j);neighbors[j].add(i)
    assert all(len(n)==2 for n in edge_faces.values()),'Source must be closed manifold'
    outp=[];outw=[]
    for i,n in enumerate(neighbors):
        n=sorted(n); k=len(n); beta=(.625-(.375+.25*np.cos(2*np.pi/k))**2)/k
        fac=freedom(p[i]);outp.append(p[i]+fac*beta*(p[n].sum(0)-k*p[i]))
        # Leave old vertex weights unchanged: original rig controls old vertices.
        outw.append(w[i])
    edge_index={}
    for (i,j),(a,b) in edge_faces.items():
        m=(p[i]+p[j])*.5;fac=freedom(m)
        edge_index[(i,j)]=len(outp)
        outp.append(m+fac*.125*(p[a]+p[b]-p[i]-p[j]))
        # Interpolate weights from the edge endpoints, independent of UV seams.
        outw.append((w[i]+w[j])*.5)
    faces=[];tex=[]
    for (a,b,c),(ta,tb,tc) in zip(f,uv):
        ab,bc,ca=(edge_index[tuple(sorted(e))] for e in ((a,b),(b,c),(c,a)))
        tab,tbc,tca=(ta+tb)*.5,(tb+tc)*.5,(tc+ta)*.5
        faces.extend([(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)])
        tex.extend([(ta,tab,tca),(tab,tb,tbc),(tca,tbc,tc),(tab,tbc,tca)])
    return np.asarray(outp),np.asarray(outw),np.asarray(faces),np.asarray(tex)


def coat(doc,raw,positions,uv):
    v=doc['bufferViews'][doc['images'][0]['bufferView']]; offset=v.get('byteOffset',0)
    original=np.asarray(Image.open(io.BytesIO(raw[offset:offset+v['byteLength']])).convert('RGB'),dtype=np.float32)
    h,w=original.shape[:2]; coordinates=np.zeros((h,w,3),np.float32); mask=np.zeros((h,w),bool)
    # Rasterize original UV triangles to get bind-space coordinates for seamless
    # broad colour variation across texture islands.
    for pp,tt in zip(positions.reshape(-1,3,3),uv):
        t=tt*np.array([w,h])-.5; lo=np.maximum(0,np.floor(t.min(0)).astype(int));hi=np.minimum([w-1,h-1],np.ceil(t.max(0)).astype(int))
        if np.any(hi<lo): continue
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1))
        a,b,c=t; den=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(den)<1e-10: continue
        u=((xx-a[0])*(c[1]-a[1])-(yy-a[1])*(c[0]-a[0]))/den
        v=((b[0]-a[0])*(yy-a[1])-(b[1]-a[1])*(xx-a[0]))/den
        inside=(u>=-1e-5)&(v>=-1e-5)&(u+v<=1+1e-5)
        coordinates[yy[inside],xx[inside]]=pp[0]+u[inside,None]*(pp[1]-pp[0])+v[inside,None]*(pp[2]-pp[0]);mask[yy[inside],xx[inside]]=True
    _,near=distance_transform_edt(~mask,return_indices=True)
    coordinates=coordinates[near[0],near[1]]
    base=original[near[0],near[1]]
    x,y,z=coordinates.transpose(2,0,1)
    rng=np.random.default_rng(71493)
    def noise(sigma):
        a=gaussian_filter(rng.standard_normal((h,w)).astype(np.float32),sigma,mode='reflect');return a/(a.std()+1e-7)
    # Varied warm guard hairs, muted darker dorsal fur and light cream markings.
    broad=.48*np.sin(x*.20+z*.071)+.34*np.sin(y*.19-z*.12)+.18*np.sin(x*.43+y*.36+z*.27)
    streak=noise((.8,4.7)); fine=noise((.45,1.4)); micro=noise(.45)
    hair=.60*streak+.27*fine+.13*micro
    orange=np.clip((base[...,0]-base[...,2]-35)/95,0,1)*smoothstep(115,185,base[...,0])
    cream=smoothstep(195,245,base[...,1]); dark=(1-orange)*(1-cream)
    dorsal=smoothstep(32,63,y)*(1-smoothstep(36,58,z))
    # Warm, not oversaturated; black/brown socks and cream tail tip preserved.
    rgb=orange[...,None]*np.array([190,102,44])+cream[...,None]*np.array([230,219,197])+dark[...,None]*np.array([67,49,39])
    variation=(.13*broad-.13*dorsal*orange+.075*hair+.023*micro)
    rgb*=1+variation[...,None]
    # A few lighter guard hairs; no baked direct lighting.
    rgb+=np.maximum(0,hair-1.2)[...,None]*np.array([14,13,10])
    rgb=np.clip(rgb,0,255).astype('uint8')
    # Generate a tangent-space micro-relief map from fine fur grain, not colour markings.
    height=.56*streak+.30*fine+.14*micro
    dy,dx=np.gradient(height); norm=np.stack([-dx*.22,-dy*.22,np.ones_like(dx)],axis=-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True)
    normal=np.clip((norm*.5+.5)*255,0,255).astype('uint8')
    # Edge padding for mip filtering; copy valid islands for both colour and relief.
    rgb=rgb[near[0],near[1]];normal=normal[near[0],near[1]]
    def encode(arr):
        out=io.BytesIO();Image.fromarray(arr).save(out,format='JPEG',quality=90,subsampling=0);return out.getvalue()
    return encode(rgb),encode(normal)


def generate(source,output):
    d,raw=read_glb(source); original=copy.deepcopy(d);primitive=d['meshes'][0]['primitives'][0];attrs=primitive['attributes']
    p=accessor(d,raw,attrs['POSITION']).astype(float);uv=accessor(d,raw,attrs['TEXCOORD_0']).reshape(-1,3,2).astype(float)
    joints=accessor(d,raw,attrs['JOINTS_0']);weights=accessor(d,raw,attrs['WEIGHTS_0']).astype(float)
    vertices,inv=np.unique(np.round(p,5),axis=0,return_inverse=True)
    # Weld coincident geometry, averaging identical/near-identical seam weights.
    n=len(d['skins'][0]['joints']); dense=np.zeros((len(vertices),n));count=np.bincount(inv)
    for k in range(4):np.add.at(dense,(inv,joints[:,k]),weights[:,k])
    dense/=count[:,None];dense/=dense.sum(1,keepdims=True)
    original_p=p.copy();original_uv=uv.copy();faces=inv.reshape(-1,3)
    for _ in range(2): vertices,dense,faces,uv=refine(vertices,dense,faces,uv)
    normal=np.zeros_like(vertices)
    face_normal=np.cross(vertices[faces[:,1]]-vertices[faces[:,0]],vertices[faces[:,2]]-vertices[faces[:,0]])
    assert np.all(np.linalg.norm(face_normal,axis=1)>1e-9)
    for k in range(3): np.add.at(normal,faces[:,k],face_normal)
    normal/=np.maximum(1e-12,np.linalg.norm(normal,axis=1,keepdims=True))
    # Index by welded vertex and UV corner. Keep normal and skin attributes consistent
    # across UV splits and retain the same skeleton and bind-space coordinates.
    packed=np.column_stack((faces.ravel(),np.round(uv.reshape(-1,2),7)))
    unique,indices=np.unique(packed,axis=0,return_inverse=True); i=unique[:,0].astype(int)
    pv=vertices[i];nv=normal[i];tv=unique[:,1:];dw=dense[i]
    ji=np.argsort(-dw,axis=1)[:,:4];we=np.take_along_axis(dw,ji,axis=1);we/=we.sum(1,keepdims=True)
    albedo,bump=coat(original,raw,original_p,original_uv)
    blob=bytearray(raw)
    def view(payload,target=None):
        blob.extend(b'\0'*(-len(blob)%4)); start=len(blob);blob.extend(payload)
        item={'buffer':0,'byteOffset':start,'byteLength':len(payload)}
        if target:item['target']=target
        d['bufferViews'].append(item);return len(d['bufferViews'])-1
    def add(a,component,typ,target=34962,bounds=False):
        dt={5126:'<f4',5123:'<u2'}[component];a=np.asarray(a,dtype=dt);v=view(a.tobytes(),target)
        ac={'bufferView':v,'componentType':component,'count':len(a),'type':typ}
        if bounds:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        d['accessors'].append(ac);return len(d['accessors'])-1
    primitive['attributes']={'POSITION':add(pv,5126,'VEC3',bounds=True),'NORMAL':add(nv,5126,'VEC3'),'TEXCOORD_0':add(tv,5126,'VEC2'),'JOINTS_0':add(ji,5123,'VEC4'),'WEIGHTS_0':add(we,5126,'VEC4')}
    assert len(unique)<65536
    primitive['indices']=add(indices,5123,'SCALAR',34963)
    for name,payload in [('Fox coat albedo',albedo),('Fox micro-fur normal',bump)]:
        d['images'].append({'name':name,'mimeType':'image/jpeg','bufferView':view(payload)})
        d['textures'].append({'source':len(d['images'])-1,'sampler':d['textures'][0].get('sampler',0)})
    m=d['materials'][0];m['pbrMetallicRoughness'].update(baseColorTexture={'index':len(d['textures'])-2},roughnessFactor=.86,metallicFactor=0);m['normalTexture']={'index':len(d['textures'])-1,'scale':.52}
    d['asset']['generator']='AE Studio Fox refinement 03B (derived mesh and textures)'
    blob.extend(b'\0'*(-len(blob)%4));d['buffers'][0]['byteLength']=len(blob)
    js=json.dumps(d,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    path=Path(output);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(js)+len(blob))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    print(json.dumps({'triangles':len(faces),'vertices':len(pv),'joints':n,'clips':[a['name'] for a in d['animations']],'bytes':path.stat().st_size,'bounds':[pv.min(0).tolist(),pv.max(0).tolist()]}))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('source');parser.add_argument('output');a=parser.parse_args();generate(a.source,a.output)
