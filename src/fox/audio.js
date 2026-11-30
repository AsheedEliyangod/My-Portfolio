const preferenceKey = "ae-fox-audio-v1";

export function audioPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey));
    if (saved && Number.isFinite(saved.volume)) {
      return { volume: Math.min(1, Math.max(0, saved.volume)), muted: saved.muted === true };
    }
  } catch { /* Storage is optional in private browsing. */ }
  return { volume: .45, muted: false };
}

export function saveAudio(preferences) {
  try { localStorage.setItem(preferenceKey, JSON.stringify(preferences)); } catch { /* Session preferences still apply. */ }
}

// All sound is synthesized locally. Allocate the audio graph only on a visitor gesture.
export function woodlandAudio() {
  let ctx, master, wind, noise, stepDistance = 0, nextBird = 4;
  let prefs = audioPreferences(), active = false;
  function gain() {
    if (master) master.gain.setTargetAtTime(active && !prefs.muted ? prefs.volume : 0, ctx.currentTime, .035);
  }
  function start() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const samples = noise.getChannelData(0);
        let previous = 0;
        for (let i = 0; i < samples.length; i++) {
          previous = .82 * previous + .18 * (Math.random() * 2 - 1);
          samples[i] = previous;
        }
        wind = ctx.createBufferSource();
        wind.buffer = noise; wind.loop = true;
        const filter = ctx.createBiquadFilter(), level = ctx.createGain();
        filter.type = "lowpass"; filter.frequency.value = 620;
        level.gain.value = .14;
        const breeze = ctx.createOscillator(), depth = ctx.createGain();
        breeze.frequency.value = .13; depth.gain.value = .045;
        breeze.connect(depth).connect(level.gain);
        wind.connect(filter).connect(level).connect(master);
        breeze.start(); wind.start();
      }
      active = true; gain();
      ctx.resume().catch(() => {});
    } catch { /* Exploration remains available when audio is unavailable. */ }
  }
  function note(frequency, end, duration, volume, delay = 0, type = "sine") {
    const t = ctx.currentTime + delay, osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    env.gain.setValueAtTime(.0001,t);
    env.gain.exponentialRampToValueAtTime(volume,t+.009);
    env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(env).connect(master);
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
    osc.start(t); osc.stop(t+duration+.01);
  }
  function rustle(duration, volume, frequency) {
    const t=ctx.currentTime, source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), env=ctx.createGain();
    source.buffer=noise; filter.type="lowpass"; filter.frequency.value=frequency;
    env.gain.setValueAtTime(.001,t); env.gain.linearRampToValueAtTime(volume,t+.009);
    env.gain.exponentialRampToValueAtTime(.001,t+duration);
    source.connect(filter).connect(env).connect(master);
    source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect();};
    source.start(t,Math.random()); source.stop(t+duration);
  }
  function play(cue) {
    if (!active || prefs.muted || !prefs.volume || ctx?.state !== "running") return;
    switch(cue) {
      case "step": rustle(.075,.37,1150); break;
      case "jump": rustle(.12,.42,1750); break;
      case "land": rustle(.16,.65,650); break;
      case "pounce": rustle(.13,.52,2100); note(240,370,.09,.038); break;
      case "catch": note(620,790,.11,.13); note(940,1140,.18,.10,.07); break;
      case "crystal": note(880,890,.21,.14); note(1320,1332,.28,.08,.09); break;
      case "ui": note(430,530,.065,.07); break;
      case "finish": [523,659,784].forEach((f,i)=>note(f,f*1.01,.27,.11,i*.12)); break;
      case "bird": {
        const f=1900+Math.random()*700;
        note(f,f*1.35,.12,.034); note(f*1.24,f*.92,.16,.025,.19);
        break;
      }
    }
  }
  return {
    start, play,
    preferences(value) { prefs=value; gain(); },
    running(value) {
      active=value; gain();
      if (ctx && ctx.state !== "closed") (value ? ctx.resume() : ctx.suspend()).catch(()=>{});
    },
    tick(player,dt) {
      if (!active || prefs.muted || !prefs.volume) return;
      nextBird-=dt;
      if(nextBird<0){play("bird"); nextBird=5+Math.random()*7;}
      if(!player.onGround || player.speed<.6){stepDistance=0;return;}
      stepDistance+=player.speed*dt;
      if(stepDistance>(player.speed>5 ? 1.35 : .93)){stepDistance=0;play("step");}
    },
    dispose() { active=false; if(ctx && ctx.state!=="closed") ctx.close().catch(()=>{}); }
  };
}
