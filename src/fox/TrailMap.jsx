import { useEffect, useRef } from "react";
import { landmarks, trails, bounds } from "./world.js";

const width=240, height=206;
const px=x=>(x+bounds.x)*width/(bounds.x*2);
const py=z=>(z+bounds.z)*height/(bounds.z*2);
const storeKey="ae-fox-trail-visits-v1";

export function readVisits() {
  try {
    const ids=JSON.parse(localStorage.getItem(storeKey));
    return new Set(landmarks.filter(s=>Array.isArray(ids)&&ids.includes(s.id)).map(s=>s.id));
  } catch { return new Set(); }
}
export function saveVisits(ids) {
  try { localStorage.setItem(storeKey,JSON.stringify([...ids])); } catch { /* Memory-only session. */ }
}

export default function TrailMap({game,visible,waypoint,setWaypoint,visited}) {
  const canvas=useRef(),guide=useRef(),arrow=useRef();
  const destination=landmarks.find(s=>s.id===waypoint);
  useEffect(()=>{
    if (!visible && !destination) return;
    function paint() {
      const {player:p,view}=game;
      if(destination && guide.current) {
        const dx=destination.x-p.x,dz=destination.z+(destination.kind==="sign"?0:1.48)-p.z;
        const d=Math.hypot(dx,dz);
        guide.current.textContent=d<2.9 ? "Arrived" : Math.round(d)+" m";
        arrow.current.style.transform="rotate("+(-Math.atan2(dx,dz)+view.yaw+Math.PI)+"rad)";
      }
      if(!canvas.current)return;
      const ctx=canvas.current.getContext("2d");
      ctx.setTransform(2,0,0,2,0,0);
      ctx.fillStyle="#253e34";ctx.fillRect(0,0,width,height);
      ctx.strokeStyle="#9f9570";ctx.lineWidth=2.5;ctx.lineJoin="round";
      for (const path of trails) {
        ctx.beginPath();path.forEach(([x,z],i)=>i?ctx.lineTo(px(x),py(z)):ctx.moveTo(px(x),py(z)));ctx.stroke();
      }
      for(const s of landmarks) {
        ctx.beginPath();ctx.arc(px(s.x),py(s.z),s===destination?5:3.6,0,Math.PI*2);
        ctx.fillStyle=visited.has(s.id)?"#ebc481":"#253e34";ctx.fill();ctx.strokeStyle=s===destination?"#9ce5dd":"#e2cfa0";ctx.lineWidth=s===destination?2.4:1.2;ctx.stroke();
      }
      ctx.fillStyle="#e6ebd9";ctx.font="10px sans-serif";
      ctx.fillText("Village",9,49);ctx.fillText("Laboratory",px(5)-9,py(-17)-8);ctx.fillText("Meadow",px(14)+6,py(7)+9);ctx.fillText("N ↑",width-27,14);
      ctx.save();ctx.translate(px(p.x),py(p.z));ctx.rotate(Math.PI-p.angle);
      ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,4);ctx.lineTo(0,2);ctx.lineTo(-4,4);ctx.closePath();ctx.fillStyle="#ff985e";ctx.fill();ctx.restore();
    }
    paint();const timer=setInterval(paint,170);return ()=>clearInterval(timer);
  },[game,visible,destination,visited]);
  return <aside className="trail-nav" aria-label="Woodland navigation">
    {visible && <section className="trail-map"><canvas ref={canvas} width={width*2} height={height*2} aria-label="North-up woodland map with the fox and location markers" onClick={e=>{
      const b=e.currentTarget.getBoundingClientRect(),x=(e.clientX-b.left)*width/b.width,y=(e.clientY-b.top)*height/b.height;
      let nearest=null,d=10;
      for(const s of landmarks){const n=Math.hypot(px(s.x)-x,py(s.z)-y);if(n<d){nearest=s;d=n;}}
      if(nearest)setWaypoint(nearest.id);
    }} /><small>● Visited &nbsp; ○ Unexplored</small>
    <label>Waypoint<select aria-label="Waypoint" value={waypoint} onChange={e=>{setWaypoint(e.target.value);e.currentTarget.blur();}}>
      <option value="">Choose a location</option>{landmarks.map(s=><option key={s.id} value={s.id}>{s.name} · {visited.has(s.id)?"Visited":"Unexplored"}</option>)}
    </select></label></section>}
    {destination && <div className="trail-guide"><b ref={arrow} aria-hidden="true">↑</b><span>{destination.name}<small ref={guide}/></span><button aria-label="Clear waypoint" onClick={()=>setWaypoint("")}>×</button></div>}
  </aside>;
}
