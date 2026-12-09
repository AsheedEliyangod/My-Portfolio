// Use presentation-frame intervals, not GPU timings. Browser VSync still applies.
export const resolutionCaps = Object.freeze({low:.8,balanced:1.1,high:1.55});
export function qualityDpr(quality, nativeDpr=1) {
  const native=Number.isFinite(nativeDpr)&&nativeDpr>0?nativeDpr:1;
  return Math.min(native,resolutionCaps[quality]??resolutionCaps.balanced);
}
export function frameLoopMode({hidden,paused,ready}) {
  return hidden?'never':paused&&ready?'demand':'always';
}
export function createFrameWindow() { return {elapsed:0, samples:[]}; }
export function clearFrameWindow(window) {window.elapsed=0;window.samples.length=0;}
export function recordFrame(window, delta) {
  if(!Number.isFinite(delta)||delta<=0)return null;
  window.elapsed+=delta;window.samples.push(delta*1000);
  if(window.elapsed<2.5)return null;
  const {samples,elapsed}=window,count=samples.length;
  samples.sort((a,b)=>a-b);
  const percentile=p=>samples[Math.max(0,Math.ceil(count*p)-1)];
  const result={fps:count/elapsed,mean:elapsed*1000/count,p95:percentile(.95),p99:percentile(.99),
    max:samples[count-1],count,seconds:elapsed};
  clearFrameWindow(window);return result;
}
export function createAdaptiveBudget(mobile,nativeDpr=1) {
  const tier=mobile?'low':'balanced';
  return {tier,dpr:qualityDpr(tier,nativeDpr),slow:0,fast:0,cooldown:0};
}
// Slow twice before reducing load; recover resolution only after sustained good
// windows. Do not automatically rebuild the forest at a higher geometry tier.
export function adaptBudget(state, sample, mobile, nativeDpr=1) {
  if(!Number.isFinite(sample?.fps)||!Number.isFinite(sample?.p95)||sample.fps<=0||sample.p95<=0)return state;
  const cap=qualityDpr(state.tier,nativeDpr);
  const floor=Math.min(cap,Math.max(.5,cap*.64));
  const dpr=Math.max(floor,Math.min(cap,state.dpr));
  if(state.cooldown>0)return {...state,dpr,slow:0,fast:0,cooldown:state.cooldown-1};
  const slow=sample.fps<(mobile?26:43)||sample.p95>(mobile?48:33);
  const fast=!slow&&sample.fps>=(mobile?29:55)&&sample.p95<=(mobile?38:22);
  const next={...state,dpr,slow:slow?state.slow+1:0,fast:fast?state.fast+1:0};
  if(next.slow>=2){
    if(dpr>floor+.005)return {...next,dpr:Math.max(floor,+(dpr-.1).toFixed(3)),slow:0,fast:0,cooldown:2};
    if(state.tier!=='low'){
      // Preserve the smaller of the current render resolution and Low's cap.
      const lowCap=qualityDpr('low',nativeDpr),lowFloor=Math.min(lowCap,Math.max(.5,lowCap*.64));
      return {tier:'low',dpr:Math.max(lowFloor,Math.min(dpr,lowCap)),slow:0,fast:0,cooldown:2};
    }
    next.slow=0;
  }
  if(next.fast>=5){
    if(dpr<cap-.005)return {...next,dpr:Math.min(cap,+(dpr+.1).toFixed(3)),slow:0,fast:0,cooldown:2};
    next.fast=0;
  }
  return next;
}
