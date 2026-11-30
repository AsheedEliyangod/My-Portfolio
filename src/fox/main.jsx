import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { archive, email, featured, profiles, skills } from "../data/showcase.js";
import { clearInput, createGame, keymap, nearestLandmark, orbit, pounce, resetPlayer, startRound } from "./game.js";
import { crystals, landmarks } from "./world.js";
import { audioPreferences, saveAudio, woodlandAudio } from "./audio.js";
import "./fox.css";

const Scene = lazy(() => import("./Scene.jsx"));

class SceneBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="fox-dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <header><h2 id="dialog-title">{title}</h2><button autoFocus onClick={close} aria-label="Close panel">×</button></header>
    {children}
  </dialog>;
}

const archiveMap = { glitch: "GLITCH", jam: "Global Game Jam · Kochi", slot: "Unity Slot Game Assignment" };

function ProjectContent({ project }) {
  return <>
    <p className="fox-kicker">{project.type}</p>
    {project.status && <p>{project.status}</p>}
    <p>{project.summary}</p>
    {project.image && <img className="fox-project-photo" src={project.image.file} width={project.image.width} height={project.image.height} alt={project.image.alt} loading="lazy" />}
    {project.role && <p>{project.role}</p>}
    {project.stack && <ul className="fox-tools" aria-label="Project tools">{project.stack.map(tool=><li key={tool}>{tool}</li>)}</ul>}
    <div className="fox-links">
      {project.slug && <a className="fox-primary" href={"/projects/" + project.slug + "/"}>Read case study</a>}
      {project.links?.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
      <a href="/#portfolio">Quick Portfolio</a>
    </div>
  </>;
}

function LandmarkContent({ id, onStart, best, collected }) {
  if (id === "camp") return <>
    <p>I’m Asheed Eliyangod, an independent Unity game developer and the founder of AE Studio.</p>
    <p>Follow the paths to Project Village northwest, Skills Forest west, the AI Laboratory north, or Rabbit Meadow east. Approach a sign and interact to open its panel.</p>
    <div className="fox-links"><a href="/#portfolio">Open Quick Portfolio</a></div>
  </>;
  if (id === "skills") return <dl>{skills.map(([name, description]) => <div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>;
  if (id === "cabin") return <>
    <p>Founder &amp; Independent Game Developer at AE Studio since July 2026. I began independent game development in 2025 and participated in Global Game Jam in Kochi.</p>
    <p><a href={"mailto:" + email}>{email}</a></p>
    <div className="fox-links"><a className="fox-primary" href="/resume.pdf" download>Download Resume</a>{profiles.map(([name, href]) => <a key={href} href={href}>{name}</a>)}</div>
  </>;
  if (id === "meadow") return <>
    <p>Catch as many rabbits as you can in 60 seconds. Move within pounce range and press E or tap Pounce. Rabbits return to the meadow after each catch.</p>
    <p>Personal best <strong>{best}</strong></p>
    <button className="fox-primary" onClick={onStart}>Start 60-second challenge</button>
  </>;
  if (id === "ruins") return <>
    <p>Look for green crystals along the trails and around the old stone ruins. Walk over a crystal to collect it.</p>
    <p><strong>{collected.size} / {crystals.length}</strong> discovered</p>
  </>;
  const project = featured.find(({ slug }) => slug === (id === "lab" ? "ae-studio-dev-ai" : id)) ||
    archive.find(({ name }) => name === archiveMap[id]);
  return project && <ProjectContent project={project} />;
}

function TouchControls({ game, onInteract, canInteract, round }) {
  const pointer = useRef(null);
  const stick = useRef(null);
  function move(event) {
    if (pointer.current !== event.pointerId) return;
    const area = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - area.left - area.width / 2;
    const y = event.clientY - area.top - area.height / 2;
    const scale = Math.max(area.width * .36, Math.hypot(x, y));
    game.input.x = x / scale;
    game.input.y = y / scale;
    stick.current.style.transform = "translate(" + game.input.x * 31 + "px," + game.input.y * 31 + "px)";
  }
  function release(event) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    game.input.x = game.input.y = 0;
    game.input.gesture++;
    stick.current.style.transform = "";
  }
  return <div className="fox-touch">
    <div className="fox-stick" aria-hidden="true"
      onPointerDown={(event) => { if (pointer.current !== null) return; pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); move(event); }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span ref={stick} />
    </div>
    <div className="fox-touch-actions">
      {canInteract && <button onClick={onInteract}>{round ? "Pounce" : "Interact"}</button>}
      <button onClick={() => { game.input.jump = true; }}>Jump</button>
      <button onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); game.input.sprint = true; }}
        onPointerUp={() => { game.input.sprint = false; }} onLostPointerCapture={() => { game.input.sprint = false; }}
        onPointerCancel={() => { game.input.sprint = false; }}>Sprint</button>
    </div>
  </div>;
}

function App() {
  const [game] = useState(() => ({ ...createGame(), sound: woodlandAudio() }));
  const [audio, setAudio] = useState(audioPreferences);
  useEffect(() => { game.sound.preferences(audio); saveAudio(audio); }, [game, audio]);
  useEffect(() => () => game.sound.dispose(), [game]);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);
  const [quality, setQuality] = useState("auto");
  const [panel, setPanel] = useState(null);
  const [round, setRound] = useState(false);
  const [view, setView] = useState({ spot: null, remaining: 0, score: 0, best: game.best, collected: new Set() });
  const pointer = useRef(null);
  const paused = panel !== null || (round && view.finished);
  useEffect(() => { game.sound.running(active && !hidden && !error); },[game,active,hidden,error]);
  const playable = active && ready && !paused && !error;
  const fail = useCallback(() => { setError(true); clearInput(game.input); }, [game]);
  const onReady = useCallback(() => setReady(true), []);
  const open = useCallback((id) => {
    if (!playable || round || nearestLandmark(game.player) !== id) return;
    clearInput(game.input);
    game.sound.play("ui");
    setPanel(id);
  }, [game, playable, round]);
  function close() { game.sound.play("ui"); clearInput(game.input); setPanel(null); }
  function start() {
    startRound(game);
    setView((previous) => ({ ...previous, score: 0, remaining: 60, finished: false }));
    setRound(true);
    close();
  }
  function exit() {
    game.round = null;
    game.feedback = null;
    game.player.lunge = 0;
    setRound(false);
    close();
  }
  function interact() {
    if (round) {
      if (pounce(game)) setView((previous) => ({ ...previous, score: game.round.score }));
      return;
    }
    if (view.spot) open(view.spot);
  }
  function reset() { resetPlayer(game); close(); }
  function retry() { setError(false); setReady(false); setAttempt((value) => value + 1); }
  function home() { exit(); resetPlayer(game); setActive(false); }

  useEffect(() => {
    function down(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "Escape" && active && !paused) {
        event.preventDefault();
        clearInput(game.input);
        game.sound.play("ui");
        setPanel("menu");
        return;
      }
      if (!playable || !keymap[event.code] || (event.code === "Space" && event.target instanceof HTMLElement && event.target.closest("button, a, input, select"))) return;
      event.preventDefault();
      game.input.keys.add(event.code);
      if (!event.repeat && event.code === "Space") game.input.jump = true;
      if (!event.repeat && event.code === "KeyE") game.input.interact = true;
    }
    function up(event) {
      if (!game.input.keys.delete(event.code)) return;
      const movement = ["forward", "back", "left", "right"];
      if (movement.includes(keymap[event.code]) && !Array.from(game.input.keys).some(code => movement.includes(keymap[code]))) game.input.gesture++;
    }
    function clear() { clearInput(game.input); pointer.current = null; game.view.orbiting = false; }
    function visibility() { setHidden(document.hidden); clear(); }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", visibility);
      clear();
    };
  }, [active, game, paused, playable]);

  function dragStart(event) {
    if (!playable || pointer.current || event.button !== 0) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
  function drag(event) {
    const held = pointer.current;
    if (!playable || held?.id !== event.pointerId) return;
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    if (!dx && !dy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    game.view.orbiting = true;
    orbit(game, dx, dy);
    held.x = event.clientX; held.y = event.clientY;
  }
  function dragEnd(event) { if (pointer.current?.id === event.pointerId) { pointer.current = null; game.view.orbiting = false; } }
  const ahead = landmarks.find(({id}) => id === view.ahead);
  const spot = landmarks.find(({ id }) => id === view.spot);

  return <main className="fox-app">
    <div className="fox-stage" onPointerDown={dragStart} onPointerMove={drag} onPointerUp={dragEnd} onPointerLeave={dragEnd}
      onPointerCancel={dragEnd} onLostPointerCapture={dragEnd} onWheel={(event) => {
        if (playable) game.view.distance = Math.max(3.45, Math.min(9, game.view.distance + Math.sign(event.deltaY) * .45));
      }}>
      {!error && <SceneBoundary key={attempt} onFailure={fail}><Suspense fallback={null}>
        <Scene game={game} quality={quality} active={active} hidden={hidden} paused={paused} collected={view.collected}
          onUpdate={setView} onReady={onReady} onFailure={fail} onInteract={open} />
      </Suspense></SceneBoundary>}
    </div>
    <header className="fox-top">
      <a className="fox-brand" href="/"><span>AE</span> AE Studio</a>
      <div><a href="/#portfolio">Quick Portfolio</a>{active && <button onClick={() => { game.sound.play("ui"); clearInput(game.input); setPanel("menu"); }} aria-label="Pause and settings">Menu</button>}</div>
    </header>
    {!active && !error && <section className="fox-welcome" aria-labelledby="fox-title">
      <p className="fox-kicker">Asheed Eliyangod · Playable portfolio</p>
      <h1 id="fox-title">Fox Adventure</h1>
      <p>Follow the woodland trails to Asheed Eliyangod’s games, or take a detour through Rabbit Meadow.</p>
      <div className="fox-links"><button className="fox-primary" disabled={!ready} onClick={(event) => { event.currentTarget.blur(); game.sound.start(); setActive(true); }}>Start Adventure <span aria-hidden="true">↗</span></button><a href="/#portfolio">Quick Portfolio</a></div>
      {!ready && <p className="fox-loading" role="status">Loading the woodland…</p>}
    </section>}
    {error && <section className="fox-welcome" role="alert"><h1>The woodland couldn’t load</h1><p>Open the portfolio directly or try starting the 3D scene again.</p><div className="fox-links"><button className="fox-primary" onClick={retry}>Retry loading</button><a href="/#portfolio">Open Quick Portfolio</a></div></section>}
    {active && !error && <>
      <div className="fox-status"><span><i aria-hidden="true">◇</i> Crystals <b>{view.collected.size}/{crystals.length}</b></span>{view.collected.size === crystals.length && <strong>All crystals discovered</strong>}</div>
      {round && <section className="fox-score" aria-label="Rabbit challenge scoreboard">
        <header><strong>Rabbit Meadow</strong><time dateTime={"PT" + view.remaining + "S"}>{view.remaining}s</time></header>
        <div className="fox-clock" aria-hidden="true"><span style={{ width: (view.remaining / 60 * 100) + "%" }} /></div>
        <div className="fox-score-details"><span key={view.score} className={view.score ? "fox-score-hit" : ""} role="status">{view.score} caught</span><span>Best {view.best}</span></div>
        <button onClick={exit}>Exit challenge</button>
      </section>}
      {!round && !spot && ahead && !paused && <p className="fox-ahead"><small>Ahead</small> {ahead.name}</p>}
      {!round && spot && !paused && <button className="fox-interact" onClick={interact}><kbd>E</kbd><span>{spot.name}</span></button>}
      {round && !paused && <button className="fox-interact fox-pounce" onClick={interact}><kbd>E</kbd> Pounce</button>}
      {!paused && <p className="fox-hint"><kbd>WASD</kbd> Move <kbd>Shift</kbd> Sprint <kbd>Space</kbd> Jump <span>Drag to look</span></p>}
      {!paused && <TouchControls game={game} onInteract={interact} canInteract={round || Boolean(spot)} round={round} />}
    </>}
    {panel === "menu" && <Dialog title="Adventure paused" close={close}>
      <label className="fox-quality">Graphics quality <select value={quality} onChange={(event) => setQuality(event.target.value)}>
        <option value="auto">Auto</option><option value="high">High</option><option value="balanced">Balanced</option><option value="low">Low</option>
      </select></label>
      <fieldset className="fox-audio"><legend>Sound</legend>
        <label>Master volume <input type="range" min="0" max="100" value={Math.round(audio.volume*100)} onChange={event=>setAudio({...audio,volume:Number(event.target.value)/100})} /><output>{Math.round(audio.volume*100)}%</output></label>
        <label><input type="checkbox" checked={audio.muted} onChange={event=>setAudio({...audio,muted:event.target.checked})} /> Mute sound</label>
      </fieldset>
      {view.metrics && <p className="fox-tags">{view.metrics.fps} FPS · {view.metrics.ms} ms/frame · {view.metrics.calls} draw calls · {view.metrics.triangles.toLocaleString()} triangles</p>}
      <p>Drag to orbit and scroll to zoom. While standing, use Q and R to turn the fox’s head. On touch, use the joystick while dragging the woodland with your other hand.</p>
      <p className="fox-tags">Home Camp connects the western cabins, northern laboratory and eastern meadow. Follow the trail signs.</p>
      <div className="fox-links"><button className="fox-primary" onClick={close}>Resume</button><button onClick={reset}>Reset position</button><button onClick={home}>Return to welcome</button></div>
      <div className="fox-links"><a href="/#portfolio">Quick Portfolio</a><a href="/woodland/CREDITS.txt" target="_blank" rel="noreferrer">Art credits</a></div>
    </Dialog>}
    {panel && panel !== "menu" && <Dialog title={landmarks.find(({ id }) => id === panel)?.name ?? "Woodland landmark"} close={close}>
      <LandmarkContent id={panel} onStart={start} best={view.best} collected={view.collected} />
    </Dialog>}
    {round && view.finished && !panel && <Dialog title="Challenge complete" close={exit}>
      <p>You caught {view.score} {view.score === 1 ? "rabbit" : "rabbits"}. Personal best <strong>{view.best}</strong>.</p>
      <div className="fox-links"><button className="fox-primary" onClick={start}>Play again</button><button onClick={exit}>Exit challenge</button></div>
    </Dialog>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
