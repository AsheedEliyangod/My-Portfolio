import { ground, grove, randomSeed } from './world.js';
// Same original forest placement and PRNG consumption as 03B-2. Only the
// presentation groups are new. Pass the caller's random stream to retain the
// original grass, mushrooms, shrubs and rock placements as well.
export function placeForest(quality,random=randomSeed(54)) {
  const trees=[[],[],[]], foreground=[[],[],[]], background=[[],[],[]], fungi=[];
  const count=quality==='low'?96:quality==='high'?200:145;
  for(let i=0;i<count+grove.length;i++){
    const edge=i/count*Math.PI*2, rim=i<count*.77, isGrove=i>=count;
    const [x,z]=isGrove?grove[i-count]:rim?[Math.cos(edge*1.31)*(32+random()*9),Math.sin(edge*1.31)*(29+random()*8)]:[(random()-.5)*58,(random()-.5)*49];
    if(!rim&&!isGrove&&(Math.abs(x)<24&&z>-23&&z<19))continue;
    const h=3.4+random()*4.5;
    const y=ground(x,z)+Math.max(0,Math.abs(x)-29,Math.abs(z)-26)*.2;
    const type=isGrove?(i%5<2?0:i%2+1):i%5<3?0:i%2+1;
    const scale=h*(isGrove?1.15:1.25),breadth=isGrove?scale*.92:scale;
    const entry=[x,y,z,breadth,scale,breadth,random()*6.28,i%4?'#ffffff':'#ece5bc'];
    trees[type].push(entry);(isGrove?foreground:background)[type].push(entry);
    if(isGrove)fungi.push([x+.55,ground(x+.55,z+.18)+.012,z+.18,.84,.82,.84,random()*6,'#fff8ef']);
  }
  return {trees,foreground,background,fungi};
}
