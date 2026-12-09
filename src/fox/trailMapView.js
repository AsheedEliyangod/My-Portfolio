import { landmarks, trails, bounds, grove } from "./world.js";
export const mapWidth=240, mapHeight=206;
export function mapPoint(x,z) {
  return [(x+bounds.x)*mapWidth/(bounds.x*2),(z+bounds.z)*mapHeight/(bounds.z*2)];
}
export function nearestMapLandmark(x,y,radius=10) {
  let nearest=null,d=radius;
  for(const spot of landmarks) {
    const [sx,sy]=mapPoint(spot.x,spot.z), distance=Math.hypot(sx-x,sy-y);
    if(distance<d) { nearest=spot; d=distance; }
  }
  return nearest;
}
export function waypointStatus(destination,player,view) {
  const dx=destination.x-player.x,dz=destination.z+(destination.kind==="sign"?0:1.48)-player.z;
  const d=Math.hypot(dx,dz);
  return {distance:d, label:d<2.9?"Arrived":Math.round(d)+" m", angle:-Math.atan2(dx,dz)+view.yaw+Math.PI};
}
export function paintTrailMap(canvas,player,visited,destination) {
  const ctx=canvas.getContext("2d"); if(!ctx)return;
  ctx.setTransform(canvas.width/mapWidth,0,0,canvas.height/mapHeight,0,0);
  ctx.fillStyle="#1b332a";ctx.fillRect(0,0,mapWidth,mapHeight);
  ctx.fillStyle="#2c4939";
  for(const [x,z] of grove){ctx.beginPath();ctx.arc(...mapPoint(x,z),7,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle="#405b45";ctx.lineWidth=.6;
  for(let x=24;x<mapWidth;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,mapHeight);ctx.stroke();}
  for(let y=23;y<mapHeight;y+=23){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(mapWidth,y);ctx.stroke();}
  ctx.strokeStyle="#a99c74";ctx.lineWidth=3;ctx.lineJoin="round";ctx.lineCap="round";
  for(const path of trails){ctx.beginPath();path.forEach(([x,z],i)=>i?ctx.lineTo(...mapPoint(x,z)):ctx.moveTo(...mapPoint(x,z)));ctx.stroke();}
  for(const spot of landmarks){
    ctx.beginPath();ctx.arc(...mapPoint(spot.x,spot.z),spot===destination?5:3.6,0,Math.PI*2);
    ctx.fillStyle=visited.has(spot.id)?"#ebc481":"#1b332a";ctx.fill();ctx.strokeStyle=spot===destination?"#9ce5dd":"#e2cfa0";ctx.lineWidth=spot===destination?2.4:1.2;ctx.stroke();
  }
  const [labX,labY]=mapPoint(5,-17),[meadowX,meadowY]=mapPoint(14,7);
  ctx.fillStyle="#f3e9ce";ctx.font="10px system-ui";
  ctx.fillText("Village",9,49);ctx.fillText("Laboratory",labX-9,labY-8);ctx.fillText("Meadow",meadowX+6,meadowY+9);ctx.fillText("N ↑",mapWidth-27,14);
  ctx.save();ctx.translate(...mapPoint(player.x,player.z));ctx.rotate(Math.PI-player.angle);
  ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,4);ctx.lineTo(0,2);ctx.lineTo(-4,4);ctx.closePath();ctx.fillStyle="#ffb37e";ctx.fill();ctx.strokeStyle="#172a23";ctx.lineWidth=1;ctx.stroke();ctx.restore();
}
