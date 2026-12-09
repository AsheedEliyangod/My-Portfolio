// Build the six lossless sky panoramas without image packages. Run from any directory.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { buildSkyPixels, atmosphereBudget } from '../../src/fox/atmosphere.js';

const out = new URL('../../public/woodland/atmosphere/',import.meta.url);
mkdirSync(out,{recursive:true});
function crc32(bytes){
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type,'ascii'),data]);
  const result=Buffer.alloc(body.length+8);
  result.writeUInt32BE(data.length,0);body.copy(result,4);result.writeUInt32BE(crc32(body),body.length+4);return result;
}
function png(width,height,rgba){
  // RGB, non-interlaced, Sub filter; PNG rows are north to south.
  const stride=width*3+1, rows=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++){
    rows[y*stride]=1;
    const src=(height-1-y)*width*4;
    for(let x=0;x<width;x++)for(let c=0;c<3;c++){
      rows[y*stride+1+x*3+c]=(rgba[src+x*4+c]-(x?rgba[src+(x-1)*4+c]:0)+256)&255;
    }
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
for(const mood of ['golden','clear','mist'])for(const quality of ['low','balanced']){
  const {width,height}=atmosphereBudget(quality,mood);
  const file=`${mood}-${width}.png`,data=png(width,height,buildSkyPixels(mood,width,height));
  writeFileSync(new URL(file,out),data);console.log(file,width,height,data.length);
}
