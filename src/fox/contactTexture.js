import { CanvasTexture } from "three";

// Small procedural ambient-contact decal. No extra light or shadow-map pass.
export function contactTexture() {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext("2d");
  const ink=ctx.createRadialGradient(32,32,1,32,32,31);
  ink.addColorStop(0,"rgba(25,29,22,.78)");
  ink.addColorStop(.36,"rgba(25,29,22,.48)");
  ink.addColorStop(.73,"rgba(25,29,22,.13)");
  ink.addColorStop(1,"rgba(25,29,22,0)");
  ctx.fillStyle=ink;ctx.fillRect(0,0,64,64);
  return new CanvasTexture(canvas);
}
