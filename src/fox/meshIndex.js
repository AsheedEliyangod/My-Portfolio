// Renderer-independent, lossless indexing of procedural triangle soups.
// Compare the exact Float32 bit patterns of every attribute, not just position:
// UV seams, hard edges, vertex paint and signed zeros remain distinct.
export function indexStaticMesh(data) {
  const fields = Object.entries(data).map(([name, values]) => {
    const size = name === 'uv' ? 2 : 3;
    const array = Float32Array.from(values);
    return {name, size, array, bits: new Uint32Array(array.buffer), out: []};
  });
  const count = (data.position?.length ?? 0) / 3;
  if (!Number.isInteger(count) || count % 3 || fields.some(f => f.array.length !== count*f.size)) {
    throw new RangeError('Expected aligned triangle attributes');
  }
  const table = new Map(), indices = new Uint32Array(count);
  for (let i=0; i<count; i++) {
    let key='';
    for (const f of fields) for (let k=0;k<f.size;k++) key+=f.bits[i*f.size+k]+',';
    let index=table.get(key);
    if (index===undefined) {
      index=table.size; table.set(key,index);
      for (const f of fields) for (let k=0;k<f.size;k++) f.out.push(f.array[i*f.size+k]);
    }
    indices[i]=index;
  }
  return {attributes:Object.fromEntries(fields.map(f=>[f.name,Float32Array.from(f.out)])),
    indices:table.size<=65535?Uint16Array.from(indices):indices};
}

// Spatial batches remain static: Three can cull each batch independently for
// both the main camera and the shadow camera. No per-frame instance upload.
// Low uses a single batch to avoid extra draw submissions on small devices.
export function forestSectors(entries, count=1) {
  if (!entries.length) return [];
  if (count===1) return [entries];
  if (!Number.isInteger(count)||count<1||count>8) throw new RangeError('Forest sector budget');
  const tau=2*Math.PI, step=tau/count;
  const bins=Array.from({length:count},()=>[]);
  for(const entry of entries){
    const angle=(Math.atan2(entry[2],entry[0])+tau+step/2)%tau;
    bins[Math.floor(angle/step)].push(entry);
  }
  return bins.filter(bin=>bin.length);
}
