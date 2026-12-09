import { useEffect, useRef } from "react";
import { landmarks } from "./world.js";
import { mapWidth, mapHeight, nearestMapLandmark, paintTrailMap, waypointStatus } from "./trailMapView.js";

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
      if(destination && guide.current && arrow.current) {
        const status=waypointStatus(destination,p,view);
        guide.current.textContent=status.label;
        arrow.current.style.transform=`rotate(${status.angle}rad)`;
      }
      if(canvas.current)paintTrailMap(canvas.current,p,visited,destination);
    }
    paint();const timer=setInterval(paint,170);return ()=>clearInterval(timer);
  },[game,visible,destination,visited]);
  if(!visible&&!destination)return null;
  return <aside className="trail-nav" aria-label="Woodland navigation">
    {visible && <section className="trail-map">
      <header className="trail-map-heading"><strong>Woodland map</strong><span>{visited.size}/{landmarks.length}</span></header>
      <canvas ref={canvas} width={mapWidth*2} height={mapHeight*2} aria-label="North-up woodland map with the fox and location markers" onClick={e=>{
        const b=e.currentTarget.getBoundingClientRect();
        const nearest=nearestMapLandmark((e.clientX-b.left)*mapWidth/b.width,(e.clientY-b.top)*mapHeight/b.height);
        if(nearest)setWaypoint(nearest.id);
      }}/><small>● Visited &nbsp; ○ Unexplored</small>
      <label>Waypoint<select aria-label="Waypoint" value={waypoint} onChange={e=>setWaypoint(e.target.value)}>
        <option value="">Choose a location</option>{landmarks.map(s=><option key={s.id} value={s.id}>{s.name} · {visited.has(s.id)?"Visited":"Unexplored"}</option>)}
      </select></label>
    </section>}
    {destination && <div className="trail-guide"><b ref={arrow} aria-hidden="true">↑</b><span>{destination.name}<small ref={guide}/></span><button aria-label="Clear waypoint" onClick={()=>setWaypoint("")}>×</button></div>}
  </aside>;
}
