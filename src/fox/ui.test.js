import test from "node:test";
import assert from "node:assert/strict";
import { journalEntries, journalGroups, filterJournal, projectForPanel, journalTitle, pushPanel } from "./journal.js";
import { landmarks } from "./world.js";
import { archive, featured } from "../data/showcase.js";

test("journal covers all 12 world landmarks and expanded standalone project panels", () => {
  assert.equal(journalEntries.length, landmarks.length + 5);
  assert.equal(new Set(journalEntries.map(entry=>entry.id)).size, journalEntries.length);
  for (const spot of landmarks) {
    const entry = journalEntries.find(entry=>entry.id===spot.id);
    assert.ok(entry?.landmark); assert.ok(entry.name); assert.ok(entry.summary);
    assert.equal(journalTitle(spot.id), entry.name);
  }
  for (const id of ["shadow","gravity-garden","soccer-fc","ae-studio-3d-forge-ai","fox-adventure"]) assert.equal(journalEntries.find(entry=>entry.id===id).landmark,false);
});

test("project aliases resolve the exact original portfolio content",()=>{
  for (const entry of journalEntries.filter(entry=>entry.group==="Projects")) {
    const project=projectForPanel(entry.id);assert.ok(project,entry.id);
    assert.ok([...archive,...featured].includes(project));
    assert.equal(entry.summary,project.summary);assert.equal(entry.name,project.name);
  }
  assert.equal(projectForPanel("lab").slug,"ae-studio-dev-ai");
  assert.equal(projectForPanel("jam").slug,"global-game-jam");
  assert.equal(projectForPanel("slot").name,"Unity Slot Game Assignment");
  assert.equal(projectForPanel("camp"),undefined);
});

test("search accepts multiple case-insensitive words and actual project tools",()=>{
  assert.deepEqual(filterJournal("  LOST   Light ").map(entry=>entry.id),["lost-light-1"]);
  assert.ok(filterJournal("  ollama unity ").some(entry=>entry.id==="lab"));
  assert.equal(filterJournal("unknown-search-123").length,0);
  assert.equal(filterJournal("").length,journalEntries.length);
});

test("category filtering does not leak unrelated results",()=>{
  const grouped=journalGroups.flatMap(group=>filterJournal("",group));
  assert.equal(grouped.length,journalEntries.length);
  assert.equal(new Set(grouped.map(entry=>entry.id)).size,journalEntries.length);
  for (const group of journalGroups) assert.ok(filterJournal("",group).every(entry=>entry.group===group));
  assert.deepEqual(filterJournal("Rabbit","Projects").map(entry=>entry.id),["fox-adventure"]);
  assert.deepEqual(filterJournal("Rabbit","Explore").map(entry=>entry.id),["meadow"]);
});

test("navigation stack is immutable and handles menu to journal to case study",()=>{
  const menu=["menu"];const index=pushPanel(menu,"index");const project=pushPanel(index,"lab");
  assert.deepEqual(menu,["menu"]);assert.deepEqual(index,["menu","index"]);
  assert.deepEqual(project,["menu","index","lab"]);
  assert.deepEqual(project.slice(0,-1),index);assert.deepEqual(index.slice(0,-1),menu);
  assert.equal(pushPanel(project,"lab"),project);
});

test("returning to an ancestor does not grow modal history or duplicate entries",()=>{
  const trail=["menu","index","lab"];
  assert.deepEqual(pushPanel(trail,"index"),["menu","index"]);
  assert.deepEqual(pushPanel(trail,"menu"),["menu"]);
  assert.deepEqual(pushPanel([],"index"),["index"]);
  assert.deepEqual(pushPanel(["lab"],"index"),["lab","index"]);
});

import { mapPoint, mapWidth, mapHeight, nearestMapLandmark, waypointStatus, paintTrailMap } from "./trailMapView.js";
import { bounds } from "./world.js";
test("map maps world bounds and each landmark to the original location",()=>{
  assert.deepEqual(mapPoint(-bounds.x,-bounds.z),[0,0]);
  assert.deepEqual(mapPoint(bounds.x,bounds.z),[mapWidth,mapHeight]);
  for(const spot of landmarks)assert.equal(nearestMapLandmark(...mapPoint(spot.x,spot.z)),spot);
  assert.equal(nearestMapLandmark(0,0),null);
});
test("waypoint direction and arrival distance match the existing camera-relative convention",()=>{
  const spot=landmarks.find(x=>x.id==="lab");
  const status=waypointStatus(spot,{x:spot.x,z:spot.z+1.48+5},{yaw:0});
  assert.ok(Math.abs(status.distance-5)<1e-8);assert.equal(status.label,"5 m");assert.ok(Math.abs(status.angle)<1e-8);
  assert.equal(waypointStatus(spot,{x:spot.x,z:spot.z+1.48},{yaw:0}).label,"Arrived");
});
test("map painter tolerates a missing canvas context and paints all landmark markers on supported canvas",()=>{
  assert.doesNotThrow(()=>paintTrailMap({getContext:()=>null},{},new Set()));
  const arcs=[];const ctx=new Proxy({}, {get:(obj,key)=>obj[key]??(key==="arc"?(...args)=>arcs.push(args):()=>{})});
  paintTrailMap({getContext:()=>ctx,width:480,height:412},{x:0,z:10,angle:Math.PI},new Set(["camp"]),landmarks[0]);
  for(const spot of landmarks)assert.ok(arcs.some(([x,y,r])=>r<=5&&x===mapPoint(spot.x,spot.z)[0]&&y===mapPoint(spot.x,spot.z)[1]));
});
