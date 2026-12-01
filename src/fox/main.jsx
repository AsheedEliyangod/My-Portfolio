import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { archive, email, featured, profiles, skills } from "../data/showcase.js";
import { clearInput, createGame, keymap, nearestLandmark, orbit, pounce, resetPlayer, startRound } from "./game.js";
import { crystals, landmarks } from "./world.js";
import { audioPreferences, saveAudio, woodlandAudio } from "./audio.js";
import TrailMap, {readVisits, saveVisits} from "./TrailMap.jsx";
import { registerPwa } from "./pwa.js";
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
    {project.video && <figure className="fox-footage"><video controls playsInline preload="none" poster={project.image.file} src={project.video.file} aria-label={project.video.label}/><figcaption>{project.video.label}</figcaption></figure>}
    <dl className="fox-study">{[["My contribution",project.role],["Systems",project.systems],["Technical challenge",project.challenge],["Implementation",project.solution],["Testing",project.validation],["Development status",project.outcome]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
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
    <p className="fox-kicker">About Asheed Eliyangod</p><p>I’m a Unity developer and gameplay programmer. At AE Studio I build C# systems for combat, NPC interactions and progression, then test them in playable Android and WebGL builds.</p>
    <p>Follow the paths to Project Village northwest, Skills Forest west, the AI Laboratory north, or Rabbit Meadow east. Approach a sign and interact to open its panel.</p>
    <div className="fox-links"><a href="/#portfolio">Open Quick Portfolio</a></div>
  </>;
  if (id === "skills") return <dl>{skills.map(([name, description]) => <div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>;
  if (id === "cabin") return <>
    <p className="fox-kicker">Experience</p><dl className="fox-study"><div><dt>AE Studio · July 2026 to present</dt><dd>I develop Unity games from prototype through debugging, playtesting and Android build preparation. I also build local workflows for scene inspection and code review.</dd></div><div><dt>Global Game Jam · Kochi, 2025</dt><dd>I contributed gameplay, level design, debugging and playtesting to a 48-hour team prototype.</dd></div></dl><h3>Contact</h3>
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
    archive.find(({ name, slug }) => name === archiveMap[id] || slug === id);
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
  return <div className="fox-touch" aria-label="Adventure controls">
    <div className="fox-stick" aria-label="Movement joystick"
      onPointerDown={(event) => { if (pointer.current !== null) return; pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); move(event); }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span ref={stick} />
    </div>
    <div className="fox-touch-actions">
      {canInteract && <button className="fox-action-context" onPointerDown={onInteract} onClick={e=>{if(e.detail===0)onInteract();}}>{round ? "Pounce" : "Interact"}</button>}
      <button className="fox-action-jump" onPointerDown={()=>{game.input.jump=true;}} onClick={e=>{if(e.detail===0)game.input.jump=true;}}>Jump</button>
      <button onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); game.input.sprint = true; }}
        className="fox-action-sprint" onPointerUp={() => { game.input.sprint = false; }} onLostPointerCapture={() => { game.input.sprint = false; }}
        onPointerCancel={() => { game.input.sprint = false; }}>Sprint</button>
    </div>
  </div>;
}

function App() {
  const [game] = useState(() => ({ ...createGame(), sound: woodlandAudio() }));
  const [audio, setAudio] = useState(audioPreferences);
  useEffect(() => { game.sound.preferences(audio); saveAudio(audio); }, [game, audio]);
  useEffect(() => () => game.sound.dispose(), [game]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [updateWorker, setUpdateWorker] = useState(null);
  useEffect(() => registerPwa(setUpdateWorker), []);
  useEffect(() => {
    function captureInstall(event) { event.preventDefault(); setInstallPrompt(event); }
    window.addEventListener("beforeinstallprompt", captureInstall);
    return () => window.removeEventListener("beforeinstallprompt", captureInstall);
  }, []);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hidden, setHidden] = useState(document.hidden);
  const [quality, setQuality] = useState("auto");
  const [diagnostics, setDiagnostics] = useState(false);
  const [touchSession, resetTouch] = useState(0);
  const [mobile, setMobile] = useState(() => window.matchMedia("(pointer: coarse), (max-width: 680px)").matches);
  const [portrait, setPortrait] = useState(() => window.matchMedia("(orientation: portrait)").matches);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [mobilePaused, setMobilePaused] = useState(false);
  const [cameraSensitivity, setCameraSensitivity] = useState(() => {
    try { return Number(localStorage.getItem("ae-fox-camera-sensitivity")) || 1; } catch { return 1; }
  });
  const [panel, setPanel] = useState(null);
  const [mapOpen,setMapOpen] = useState(false);
  const [waypoint,setWaypoint] = useState("");
  const [visited,setVisited] = useState(readVisits);
  const [round, setRound] = useState(false);
  const [view, setView] = useState({ spot: null, remaining: 0, score: 0, best: game.best, collected: new Set() });
  const pointer = useRef(null);
  const cameraSensitivityRef = useRef(cameraSensitivity);
  const intentionalExit = useRef(false);
  const needsLandscape = active && mobile && portrait;
  const paused = panel !== null || mobilePaused || needsLandscape || (round && view.finished);
  useEffect(() => { game.sound.running(active && !hidden && !error); },[game,active,hidden,error]);
  useEffect(() => {
    cameraSensitivityRef.current = cameraSensitivity;
    try { localStorage.setItem("ae-fox-camera-sensitivity", String(cameraSensitivity)); } catch { /* storage unavailable */ }
  }, [cameraSensitivity]);
  const playable = active && ready && !paused && !error && !hidden;
  useEffect(()=>{
    if(active && view.spot && !visited.has(view.spot)) {
      const next=new Set(visited).add(view.spot);setVisited(next);saveVisits(next);
    }
  },[active,view.spot,visited]);
  function browse(id) {clearInput(game.input);game.view.orbiting=false;pointer.current=null;setPanel(id);}
  const fail = useCallback(() => {
    setError(true);
    setPanel(null);
    clearInput(game.input);
    pointer.current = null;
    game.view.orbiting = false;
  }, [game]);
  const onReady = useCallback(() => setReady(true), []);
  const open = useCallback((id) => {
    if (!playable || round || nearestLandmark(game.player) !== id) return;
    clearInput(game.input);
    game.view.orbiting=false;
    game.sound.play("ui");
    setPanel(id);
  }, [game, playable, round]);
  function close() { game.sound.play("ui"); clearInput(game.input); setPanel(null); }
  function clearGameplayInput() {
    clearInput(game.input);
    pointer.current = null;
    game.view.orbiting = false;
    resetTouch(value => value + 1);
  }
  function enterFullscreen() {
    if (!mobile || document.fullscreenElement || !document.documentElement.requestFullscreen) {
      setMobilePaused(false);
      return;
    }
    document.documentElement.requestFullscreen().then(async () => {
      setFullscreen(true);
      try { await screen.orientation?.lock?.("landscape"); } catch { /* The rotation prompt covers unsupported locks. */ }
      setMobilePaused(false);
    }).catch(() => setMobilePaused(false));
  }
  function leaveFullscreen() {
    if (!document.fullscreenElement) return;
    intentionalExit.current = true;
    document.exitFullscreen?.().catch(() => { intentionalExit.current = false; });
    screen.orientation?.unlock?.();
  }
  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }
  function applyUpdate() {
    if (!updateWorker) return;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    updateWorker.postMessage({ type: "SKIP_WAITING" });
  }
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
  function home() { intentionalExit.current = true; leaveFullscreen(); exit(); resetPlayer(game); setMobilePaused(false); setActive(false); }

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
      if (event.target instanceof HTMLElement && event.target.closest("select,input,textarea,video")) return;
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
    function clear() { clearGameplayInput(); }
    function interrupt() { clear(); if (active) setMobilePaused(true); }
    function visibility() { setHidden(document.hidden); interrupt(); }
    const orientation = window.matchMedia("(orientation: portrait)");
    const coarse = window.matchMedia("(pointer: coarse), (max-width: 680px)");
    function rotate() { setPortrait(orientation.matches); interrupt(); }
    function mobileChange() { setMobile(coarse.matches); }
    function fullscreenChange() {
      const next = Boolean(document.fullscreenElement);
      setFullscreen(next);
      if (!next && active && !intentionalExit.current) interrupt();
      intentionalExit.current = false;
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide", interrupt);
    orientation.addEventListener("change", rotate);
    coarse.addEventListener("change", mobileChange);
    document.addEventListener("fullscreenchange", fullscreenChange);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("pagehide", interrupt);
      orientation.removeEventListener("change", rotate);
      coarse.removeEventListener("change", mobileChange);
      document.removeEventListener("fullscreenchange", fullscreenChange);
      document.removeEventListener("visibilitychange", visibility);
      clear();
    };
  }, [active, game, paused, playable]);

  function dragStart(event) {
    if (!playable || pointer.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function drag(event) {
    const held = pointer.current;
    if (!playable || held?.id !== event.pointerId) return;
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    if (!dx && !dy) return;
    game.view.orbiting = true;
    orbit(game, dx * cameraSensitivityRef.current, dy * cameraSensitivityRef.current);
    held.x = event.clientX; held.y = event.clientY;
  }
  function dragEnd(event) { if (pointer.current?.id === event.pointerId) { pointer.current = null; game.view.orbiting = false; } }
  const ahead = landmarks.find(({id}) => id === view.ahead);
  const spot = landmarks.find(({ id }) => id === view.spot);

  const mobileGame = active && mobile;
  return <main className={"fox-app" + (mobileGame ? " fox-mobile-game" : "")}>
    <div className="fox-stage" onPointerDown={dragStart} onPointerMove={drag} onPointerUp={dragEnd} onPointerLeave={dragEnd}
      onPointerCancel={dragEnd} onLostPointerCapture={dragEnd} onWheel={(event) => {
        if (playable) game.view.distance = Math.max(3.45, Math.min(9, game.view.distance + Math.sign(event.deltaY) * .45));
      }}>
      {!error && <SceneBoundary key={attempt} onFailure={fail}><Suspense fallback={null}>
        <Scene game={game} quality={quality} active={active} hidden={hidden} paused={paused} collected={view.collected}
          onUpdate={setView} onReady={onReady} onFailure={fail} onInteract={open} />
      </Suspense></SceneBoundary>}
    </div>
    {mobileGame && playable && <div className="fox-camera-pad" aria-label="Camera control area"
      onPointerDown={dragStart} onPointerMove={drag} onPointerUp={dragEnd} onPointerCancel={dragEnd} onLostPointerCapture={dragEnd} />}
    <header className="fox-top">
      <a className="fox-brand" href="/"><span>AE</span> AE Studio</a>
      <div>{installPrompt && <button onClick={installApp}>Install app</button>}<a href="/#portfolio">Quick Portfolio</a>{playable && !round && <button aria-pressed={mapOpen} onClick={()=>setMapOpen(!mapOpen)}>Map</button>}{active && <button onClick={() => { game.sound.play("ui"); browse("menu"); }} aria-label="Pause and settings">Menu</button>}</div>
    </header>
    {!active && !error && <section className="fox-welcome" aria-labelledby="fox-title">
      <p className="fox-kicker">Asheed Eliyangod · Playable portfolio</p>
      <h1 id="fox-title">Fox Adventure</h1>
      <p>Follow the woodland trails to Asheed Eliyangod’s games, or take a detour through Rabbit Meadow.</p>
      <div className="fox-links"><button className="fox-primary" disabled={!ready} onClick={(event) => { event.currentTarget.blur(); game.sound.start(); setActive(true); enterFullscreen(); }}>Start Adventure <span aria-hidden="true">↗</span></button><a href="/#portfolio">Quick Portfolio</a></div>
      {!ready && <p className="fox-loading" role="status">Loading the woodland…</p>}
    </section>}
    {error && <section className="fox-welcome" role="alert"><h1>The woodland couldn’t load</h1><p>Open the portfolio directly or try starting the 3D scene again.</p><div className="fox-links"><button className="fox-primary" onClick={retry}>Retry loading</button><a href="/#portfolio">Open Quick Portfolio</a></div></section>}
    {playable && diagnostics && <aside className="fox-diagnostics" aria-label="Performance diagnostics">
      {view.metrics ? <>
        <strong>{view.metrics.fps} FPS · {view.metrics.ms} ms</strong>
        <span>{quality === "auto" ? "Auto / " : ""}{view.metrics.quality} · {view.metrics.dpr} DPR</span>
        <span>{view.metrics.calls} calls · {view.metrics.triangles.toLocaleString()} triangles</span>
        <small>{view.metrics.renderer}</small>
      </> : <span>Measuring performance…</span>}
    </aside>}
    {active && !error && <>
      <div className="fox-status"><span><i aria-hidden="true">◇</i> Crystals <b>{view.collected.size}/{crystals.length}</b></span>{view.collected.size === crystals.length && <strong>All crystals discovered</strong>}</div>
      {playable && !round && <TrailMap game={game} visible={mapOpen || mobileGame} visited={visited} waypoint={waypoint} setWaypoint={setWaypoint} />}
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
      {playable && <TouchControls key={touchSession} game={game} onInteract={interact} canInteract={round || Boolean(spot)} round={round} />}
    </>}
    {active && !error && needsLandscape && <section className="fox-rotate" role="alert" aria-live="polite">
      <span className="fox-phone" aria-hidden="true" /><h1>Rotate your phone</h1><p>Turn to landscape for the adventure controls.</p>
      {!fullscreen && document.fullscreenEnabled && <button className="fox-primary" onClick={enterFullscreen}>Enter Fullscreen</button>}
    </section>}
    {active && !error && mobilePaused && !needsLandscape && <section className="fox-mobile-pause" role="alert">
      <h1>Adventure paused</h1><p>Your position and progress are ready to continue.</p>
      <div className="fox-links">{!fullscreen && document.fullscreenEnabled && <button className="fox-primary" onClick={enterFullscreen}>Enter Fullscreen</button>}<button onClick={() => setMobilePaused(false)}>Resume</button></div>
    </section>}
    {panel === "menu" && <Dialog title="Adventure paused" close={close}>
      <div className="fox-links"><button onClick={()=>browse("index")}>Portfolio index</button><button onClick={()=>browse("controls")}>Controls guide</button></div>
      <label className="fox-quality">Graphics quality <select value={quality} onChange={(event) => setQuality(event.target.value)}>
        <option value="auto">Auto</option><option value="high">High</option><option value="balanced">Balanced</option><option value="low">Low</option>
      </select></label>
      <fieldset className="fox-audio"><legend>Sound</legend>
        <label>Master volume <input type="range" min="0" max="100" value={Math.round(audio.volume*100)} onChange={event=>setAudio({...audio,volume:Number(event.target.value)/100})} /><output>{Math.round(audio.volume*100)}%</output></label>
        <label><input type="checkbox" checked={audio.muted} onChange={event=>setAudio({...audio,muted:event.target.checked})} /> Mute sound</label>
      </fieldset>
      <label className="fox-quality"><input type="checkbox" checked={diagnostics} onChange={event => setDiagnostics(event.target.checked)} /> Show performance diagnostics</label>

      {updateWorker && <div className="fox-links"><button onClick={applyUpdate}>Update app</button></div>}

      <label className="fox-quality">Camera sensitivity <input aria-label="Camera sensitivity" type="range" min="0.45" max="1.65" step="0.05" value={cameraSensitivity} onChange={event => setCameraSensitivity(Number(event.target.value))} /><output>{Math.round(cameraSensitivity * 100)}%</output></label>

      {mobile && <div className="fox-links">{!fullscreen && document.fullscreenEnabled && <button onClick={enterFullscreen}>Enter Fullscreen</button>}{fullscreen && <button onClick={leaveFullscreen}>Exit Fullscreen</button>}</div>}

      <p className="fox-tags">Home Camp connects the western cabins, northern laboratory and eastern meadow. Follow the trail signs.</p>
      <div className="fox-links"><button className="fox-primary" onClick={close}>Resume</button><button onClick={reset}>Reset position</button><button onClick={home}>Return to welcome</button></div>
      <div className="fox-links"><a href="/#portfolio">Quick Portfolio</a><a href="/woodland/CREDITS.txt" target="_blank" rel="noreferrer">Art credits</a></div>
    </Dialog>}
    {panel === "controls" && <Dialog title="Controls guide" close={close}><dl className="fox-study">
      <div><dt>Keyboard and mouse</dt><dd>WASD or arrows to move, Shift to sprint, Space to jump and E to interact or pounce. Drag to orbit, scroll to zoom, and hold Q or R to turn in place.</dd></div>
      <div><dt>Touch</dt><dd>Use the stick to set speed and direction. Drag the world with a second finger to look. Hold Sprint or tap Jump, Interact or Pounce.</dd></div>
      <div><dt>Find a project</dt><dd>Open Map and select a waypoint. Filled markers are visited locations. The portfolio index opens any project immediately.</dd></div>
      </dl><button onClick={()=>browse("menu")}>Back to menu</button></Dialog>}
    {panel === "index" && <Dialog title="Portfolio index" close={close}><div className="fox-index">
      {[["camp","About"],["skills","Technical skills"],["cabin","Experience and contact"],...landmarks.filter(s=>s.kind==="lab" || (s.kind==="cabin" && s.id!=="cabin")).map(s=>[s.id,s.name]),["shadow","SHADOW"],["gravity-garden","Gravity Garden"]].map(([id,name])=><button key={id} onClick={()=>browse(id)}>{name}</button>)}
      </div><div className="fox-links"><a href="/resume.pdf" download>Download Resume</a><a href="/#portfolio">Quick Portfolio</a></div></Dialog>}
    {panel && !["menu","controls","index"].includes(panel) && <Dialog key={panel} title={landmarks.find(({ id }) => id === panel)?.name ?? archive.find(p=>p.slug===panel)?.name ?? "Portfolio"} close={close}>
      <LandmarkContent id={panel} onStart={start} best={view.best} collected={view.collected} />
      <div className="fox-links"><button onClick={()=>browse("index")}>Portfolio index</button>{!round && panel!==view.spot && landmarks.some(s=>s.id===panel) && <button onClick={()=>{setWaypoint(panel);close();}}>Guide me here</button>}</div>
    </Dialog>}
    {round && view.finished && !panel && <Dialog title="Challenge complete" close={exit}>
      <p>You caught {view.score} {view.score === 1 ? "rabbit" : "rabbits"}. Personal best <strong>{view.best}</strong>.</p>
      <div className="fox-links"><button className="fox-primary" onClick={start}>Play again</button><button onClick={exit}>Exit challenge</button></div>
    </Dialog>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
