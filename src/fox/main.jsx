import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { email, profiles, skills } from "../data/showcase.js";
import { clearInput, createGame, keymap, nearestLandmark, orbit, recenterCamera, resetPlayer, startRound } from "./game.js";
import { defaultControls, loadControls, saveControls, pressKey, releaseKey, stickTravel, lookDelta, zoomDistance } from "./input.js";
import { crystals, landmarks } from "./world.js";
import { audioPreferences, saveAudio, woodlandAudio } from "./audio.js";
import { atmosphereMoods, loadAtmosphere, saveAtmosphere } from "./atmosphere.js";
import TrailMap, {readVisits, saveVisits} from "./TrailMap.jsx";
import { registerPwa } from "./pwa.js";
import { CrystalStatus, Glyph, Journal, SettingsSections } from "./AdventureUI.jsx";
import { journalTitle, projectForPanel, pushPanel } from "./journal.js";
import "./fox.css";
import "./premium.css";

const Scene = lazy(() => import("./Scene.jsx"));

class SceneBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Dialog({ title, close, back, children, wide = false, label = "Field journal" }) {
  const ref = useRef(null), heading = useRef(null), body = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
    };
  }, []);
  useEffect(() => {
    body.current.scrollTop = 0;
    heading.current.focus({preventScroll:true});
  }, [title]);
  return <dialog ref={ref} className={"fox-dialog fox-premium-dialog"+(wide?" fox-dialog-wide":"")} aria-labelledby="dialog-title" onCancel={event=>{event.preventDefault();(back ?? close)();}}>
    <header className="fox-dialog-head"><div className="fox-dialog-title"><p className="fox-kicker">{label}</p><h2 id="dialog-title" ref={heading} tabIndex={-1}>{title}</h2></div><div className="fox-dialog-actions">{back&&<button onClick={back} aria-label="Back to previous panel"><Glyph name="back"/></button>}<button onClick={close} aria-label="Close panel"><Glyph name="close"/></button></div></header>
    <div ref={body} className="fox-dialog-body">{children}</div>
  </dialog>;
}

function ProjectContent({ project }) {
  return <>
    <p className="fox-kicker">{project.type}</p>
    {project.status && <p className="fox-case-status">{project.status}</p>}
    <p>{project.summary}</p>
    {project.highlights?.length > 0 && <dl className="fox-case-highlights" aria-label="Project highlights">{project.highlights.map(([value,label])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {project.image && <img className="fox-project-photo" src={project.image.file} width={project.image.width} height={project.image.height} alt={project.image.alt} loading="lazy" />}
    {project.video && <figure className="fox-footage"><video controls playsInline preload="none" poster={project.image?.file} src={project.video.file} aria-label={project.video.label}/><figcaption>{project.video.label}</figcaption></figure>}
    {project.evidence && <p className="fox-case-evidence"><strong>Evidence &amp; scope</strong>{project.evidence}</p>}
    <dl className="fox-study">{[["My contribution",project.role],["Systems",project.systems],["Technical challenge",project.challenge],["Implementation",project.solution],["Testing",project.validation],["Development status",project.outcome]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {project.stack && <ul className="fox-tools" aria-label="Project tools">{project.stack.map(tool=><li key={tool}>{tool}</li>)}</ul>}
    <div className="fox-links">
      {project.slug && <a className="fox-primary" href={"/projects/" + project.slug + "/"}>Read case study</a>}
      {project.links?.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
      <a href="/#portfolio">Quick Portfolio</a>
    </div>
  </>;
}

function ProjectShortcuts({ids,onBrowse}) {
  return <div className="fox-project-shortcuts">{ids.map(id=>{
    const project=projectForPanel(id);
    return <button type="button" key={id} onClick={()=>onBrowse(id)}><span><strong>{project.name}</strong><small>{project.type}</small></span><Glyph name="arrow"/></button>;
  })}</div>;
}

function LandmarkContent({ id, onStart, best, collected, canStart, onBrowse }) {
  if (id === "camp") return <>
    <p className="fox-kicker">About Asheed Eliyangod</p><p>I’m an independent game developer and founder of AE Studio. I build Unity gameplay systems, a football prototype, local AI development tools and interactive browser experiences.</p>
    <p>Follow the paths to Project Village northwest, Skills Forest west, the AI Laboratory north, or Rabbit Meadow east. Approach a sign and interact to open its panel.</p>
    <h3>Featured work</h3><ProjectShortcuts ids={["soccer-fc", "lost-light-1", "fox-adventure", "lab"]} onBrowse={onBrowse}/>
    <div className="fox-links"><a href="/#portfolio">Open Quick Portfolio</a></div>
  </>;
  if (id === "skills") return <dl>{skills.map(([name, description]) => <div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>;
  if (id === "cabin") return <>
    <p className="fox-kicker">Experience</p><dl className="fox-study"><div><dt>AE Studio · July 2026 to present</dt><dd>I develop Unity games from prototype through debugging, playtesting and Android build preparation. Current work also includes Soccer FC, a local 3D asset pipeline, SHADOW and this interactive portfolio.</dd></div><div><dt>Global Game Jam · Kochi, 2025</dt><dd>I contributed gameplay, level design, debugging and playtesting to a 48-hour team prototype.</dd></div></dl><h3>Contact</h3>
    <p><a href={"mailto:" + email}>{email}</a></p>
    <div className="fox-links"><a className="fox-primary" href="/resume.pdf" download>Download Resume</a>{profiles.map(([name, href]) => <a key={href} href={href}>{name}</a>)}</div>
  </>;
  if (id === "meadow") return <>
    <p>Catch as many rabbits as you can in 60 seconds. Move within pounce range and press E or tap Pounce. Rabbits return to the meadow after each catch.</p>
    <p>Personal best <strong>{best}</strong></p>
    <button className="fox-primary" onClick={onStart} disabled={!canStart}>Start 60-second challenge</button>
  </>;
  if (id === "ruins") return <>
    <p>Look for green crystals along the trails and around the old stone ruins. Walk over a crystal to collect it.</p>
    <p><strong>{collected.size} / {crystals.length}</strong> discovered</p>
  </>;
  const project = projectForPanel(id);
  return project && <><ProjectContent project={project} />{id === "lab" && <><h3>More AE Studio AI projects</h3><ProjectShortcuts ids={["ae-studio-3d-forge-ai", "shadow", "gravity-garden"]} onBrowse={onBrowse}/></>}</>;
}

function TouchControls({ game, onInteract, canInteract, round, controls, sprintLatched, toggleSprint }) {
  const pointer = useRef(null);
  const sprintPointer = useRef(null);
  const stick = useRef(null);
  const [holdingSprint, setHoldingSprint] = useState(false);
  function move(event) {
    if (pointer.current !== event.pointerId) return;
    const area = event.currentTarget.getBoundingClientRect();
    const knob = stick.current.getBoundingClientRect();
    const {x,y,radius} = stickTravel(event.clientX-area.left-area.width/2,
      event.clientY-area.top-area.height/2, Math.min(area.width,area.height),knob.width);
    game.input.x = x; game.input.y = y;
    stick.current.style.transform = `translate(${x*radius}px,${y*radius}px)`;
  }
  function release(event) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    game.input.x = game.input.y = 0;
    game.input.gesture++;
    stick.current.style.transform = "";
  }
  function sprintStart(event) {
    if (sprintPointer.current !== null || event.button !== 0) return;
    sprintPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (controls.toggleSprint) toggleSprint();
    else { game.input.sprint = true; setHoldingSprint(true); }
  }
  function sprintEnd(event) {
    if (sprintPointer.current !== event.pointerId) return;
    sprintPointer.current = null;
    game.input.sprint = false;
    setHoldingSprint(false);
  }
  return <div className="fox-touch" aria-label="Adventure controls">
    <div className="fox-stick" aria-label="Movement joystick"
      onPointerDown={(event) => { if (pointer.current !== null || event.button !== 0) return; pointer.current = event.pointerId; game.input.gesture++; event.currentTarget.setPointerCapture(event.pointerId); move(event); }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span ref={stick} />
    </div>
    <div className="fox-touch-actions">
      {canInteract && <button className="fox-action-context" onPointerDown={e=>{if(e.button===0)onInteract();}} onClick={e=>{if(e.detail===0)onInteract();}}>{round ? "Pounce" : "Interact"}</button>}
      <button className="fox-action-jump" onPointerDown={e=>{if(e.button===0)game.input.jump=true;}} onClick={e=>{if(e.detail===0)game.input.jump=true;}}>Jump</button>
      <button onPointerDown={sprintStart} className="fox-action-sprint"
        data-active={controls.toggleSprint ? sprintLatched : holdingSprint}
        aria-pressed={controls.toggleSprint ? sprintLatched : undefined}
        onClick={e=>{if(e.detail===0 && controls.toggleSprint)toggleSprint();}}
        onPointerUp={sprintEnd} onLostPointerCapture={sprintEnd} onPointerCancel={sprintEnd}>Sprint</button>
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
  const [atmosphere,setAtmosphere]=useState(loadAtmosphere);
  useEffect(()=>{saveAtmosphere(atmosphere);},[atmosphere]);
  const [diagnostics, setDiagnostics] = useState(false);
  const [touchSession, resetTouch] = useState(0);
  const [mobile, setMobile] = useState(() => window.matchMedia("(pointer: coarse), (max-width: 680px)").matches);
  const [portrait, setPortrait] = useState(() => window.matchMedia("(orientation: portrait)").matches);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [mobilePaused, setMobilePaused] = useState(false);
  const [controls, setControls] = useState(loadControls);
  const [sprintLatched, setSprintLatched] = useState(false);
  const [panelStack, setPanelStack] = useState([]);
  const panel = panelStack.at(-1) ?? null;
  const [mapOpen,setMapOpen] = useState(false);
  const [waypoint,setWaypoint] = useState("");
  const [visited,setVisited] = useState(readVisits);
  const [round, setRound] = useState(false);
  const [view, setView] = useState({ spot: null, remaining: 0, score: 0, best: game.best, collected: new Set() });
  const [journalFilters,setJournalFilters] = useState({query:"",group:"All"});
  const pointer = useRef(null);
  const intentionalExit = useRef(false);
  const needsLandscape = active && mobile && portrait;
  const paused = panel !== null || mobilePaused || needsLandscape || (round && view.finished);
  useEffect(() => { game.sound.running(active && !hidden && !error); },[game,active,hidden,error]);
  useEffect(() => { game.controls = controls; saveControls(controls); }, [game, controls]);
  const playable = active && ready && !paused && !error && !hidden;
  useEffect(()=>{
    if(active && view.spot && !visited.has(view.spot)) {
      const next=new Set(visited).add(view.spot);setVisited(next);saveVisits(next);
    }
  },[active,view.spot,visited]);
  const clearGameplayInput = useCallback(() => {
    clearInput(game.input);
    pointer.current = null;
    game.view.orbiting = false;
    setSprintLatched(false);
    resetTouch(value => value + 1);
  }, [game]);
  useEffect(() => { if (!playable) clearGameplayInput(); }, [playable, clearGameplayInput]);
  function toggleSprint() {
    game.input.sprintLatched = !game.input.sprintLatched;
    setSprintLatched(game.input.sprintLatched);
  }
  function browse(id) {clearGameplayInput();setPanelStack(previous=>pushPanel(previous,id));}
  function backPanel() {clearGameplayInput();setPanelStack(previous=>previous.slice(0,-1));}
  const fail = useCallback(() => {
    setError(true);
    setPanelStack([]);
    clearGameplayInput();
  }, [clearGameplayInput]);
  const onReady = useCallback(() => setReady(true), []);
  const open = useCallback((id) => {
    if (!playable || round || nearestLandmark(game.player) !== id) return;
    clearGameplayInput();
    game.sound.play("ui");
    setPanelStack([id]);
  }, [game, playable, round, clearGameplayInput]);
  function close() { game.sound.play("ui"); clearGameplayInput(); setPanelStack([]); }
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
    if (!ready || error) return;
    if (!active) { game.sound.start(); setActive(true); enterFullscreen(); }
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
      if (playable) game.input.interact = true;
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
        clearGameplayInput();
        game.sound.play("ui");
        setPanelStack(["menu"]);
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest("select,input,textarea,video")) return;
      if (!playable || !keymap[event.code] || (event.code === "Space" && event.target instanceof HTMLElement && event.target.closest("button, a, input, select"))) return;
      event.preventDefault();
      if (pressKey(game.input,event.code,event.repeat,game.controls) && game.controls.toggleSprint && keymap[event.code] === "sprint") {
        setSprintLatched(game.input.sprintLatched);
      }
    }
    function up(event) { releaseKey(game.input,event.code); }
    function interrupt() {
      clearGameplayInput();
      if (!active || paused || error) return;
      if (mobile) setMobilePaused(true);
      else setPanelStack(previous => previous.length ? previous : ["menu"]);
    }
    function visibility() { setHidden(document.hidden); if (document.hidden) interrupt(); }
    const orientation = window.matchMedia("(orientation: portrait)");
    const coarse = window.matchMedia("(pointer: coarse), (max-width: 680px)");
    function rotate() { setPortrait(orientation.matches); if (mobile) interrupt(); }
    function mobileChange() { setMobile(coarse.matches); clearGameplayInput(); if (!coarse.matches) setMobilePaused(false); }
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
    };
  }, [active, game, paused, playable, mobile, error, clearGameplayInput]);

  function dragStart(event) {
    if (!playable || pointer.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged:false, height:event.currentTarget.getBoundingClientRect().height };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function drag(event) {
    const held = pointer.current;
    if (!playable || held?.id !== event.pointerId) return;
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    if (!dx && !dy) return;
    if (!held.dragged && Math.hypot(dx,dy) < 4) return;
    held.dragged = true;
    game.view.orbiting = true;
    const look = lookDelta(dx,dy,event.pointerType,held.height,game.controls);
    orbit(game,look.x,look.y);
    held.x = event.clientX; held.y = event.clientY;
  }
  function dragEnd(event) { if (pointer.current?.id === event.pointerId) { pointer.current = null; game.view.orbiting = false; } }
  const ahead = landmarks.find(({id}) => id === view.ahead);
  const spot = landmarks.find(({ id }) => id === view.spot);

  const mobileGame = active && mobile;
  const title = panel === "menu" ? "Adventure paused" : panel === "controls" ? "Controls guide" : panel === "index" ? "Portfolio journal" : journalTitle(panel);
  return <main className={"fox-app fox-premium" + (mobileGame ? " fox-mobile-game" : "") + (active ? " fox-is-active" : "") + (round ? " fox-in-round" : "")}>
    <div className="fox-stage" onPointerDown={dragStart} onPointerMove={drag} onPointerUp={dragEnd} onPointerLeave={dragEnd}
      onPointerCancel={dragEnd} onLostPointerCapture={dragEnd} onWheel={(event) => {
        if (playable) game.view.distance = zoomDistance(game.view.distance,event.deltaY,event.deltaMode,event.currentTarget.clientHeight);
      }}>
      {!error && <SceneBoundary key={attempt} onFailure={fail}><Suspense fallback={null}>
        <Scene game={game} quality={quality} atmosphere={atmosphere} active={active} ready={ready} phone={mobile} hidden={hidden} paused={paused} collected={view.collected}
          onUpdate={setView} onReady={onReady} onFailure={fail} onInteract={open} />
      </Suspense></SceneBoundary>}
    </div>
    {mobileGame && playable && <div className="fox-camera-pad" aria-label="Camera control area"
      onPointerDown={dragStart} onPointerMove={drag} onPointerUp={dragEnd} onPointerCancel={dragEnd} onLostPointerCapture={dragEnd} />}
    <header className="fox-top">
      <a className="fox-brand" href="/" aria-label="AE Studio home"><span>AE</span><div><strong>AE STUDIO</strong><small>Interactive portfolio</small></div></a>
      <div className="fox-nav-actions">{!active && installPrompt && <button onClick={installApp}>Install</button>}
        <a className="fox-quick-link" href="/#portfolio">Quick Portfolio <Glyph name="arrow"/></a>
        <button onClick={()=>browse("index")} className="fox-journal-button"><Glyph name="book"/> <span>Journal</span></button>
        {active && !round && !error && <button aria-pressed={mapOpen} onClick={()=>setMapOpen(value=>!value)}><Glyph name="map"/> <span>Map</span></button>}
        {active && <button onClick={() => { game.sound.play("ui"); browse("menu"); }} aria-label="Pause and settings"><Glyph name="menu"/> <span>Menu</span></button>}
      </div>
    </header>
    {!active && !error && <section className="fox-welcome" aria-labelledby="fox-title">
      <p className="fox-kicker fox-welcome-kicker"><span className="fox-eyebrow-line"/> AE Studio presents</p>
      <h1 id="fox-title">Fox <em>Adventure</em></h1>
      <p className="fox-welcome-byline">A playable portfolio by Asheed Eliyangod</p>
      <p>Explore a woodland world of games, AI development and creative experiments. Or take a detour through Rabbit Meadow.</p>
      <div className="fox-welcome-facts"><span><Glyph name="compass"/> {landmarks.length} trail locations</span><span><Glyph name="crystal"/> {crystals.length} hidden crystals</span></div>
      <div className="fox-links"><button className="fox-primary" disabled={!ready} onClick={(event) => { event.currentTarget.blur(); game.sound.start(); setActive(true); enterFullscreen(); }}><Glyph name="play"/> Start Adventure <Glyph name="arrow"/></button><a href="/#portfolio">View standard portfolio</a></div>
      {!ready && <p className="fox-loading" role="status"><span className="fox-loading-dot"/> Preparing the woodland…</p>}
    </section>}
    {error && <section className="fox-welcome" role="alert"><h1>The woodland couldn’t load</h1><p>Open the portfolio directly or try starting the 3D scene again.</p><div className="fox-links"><button className="fox-primary" onClick={retry}>Retry loading</button><a href="/#portfolio">Open Quick Portfolio</a></div></section>}
    {playable && diagnostics && <aside className="fox-diagnostics" aria-label="Performance diagnostics">
      {view.metrics ? <>
        <strong>{view.metrics.fps} FPS · {view.metrics.ms} ms avg</strong>
        <span>Frame time p95 {view.metrics.p95} ms · p99 {view.metrics.p99} ms</span>
        <span>{quality === "auto" ? "Auto / " : ""}{view.metrics.quality} · {view.metrics.dpr} DPR</span>
        <span>{view.metrics.calls} calls · {view.metrics.triangles.toLocaleString()} triangles</span>
        <span>{view.metrics.width} × {view.metrics.height} render px · {view.metrics.geometries} geometries / {view.metrics.textures} textures</span>
        <small>{view.metrics.renderer}</small>
      </> : <span>Measuring performance…</span>}
    </aside>}
    {active && !error && <>
      <CrystalStatus count={view.collected.size} total={crystals.length}/>
      {playable && !round && <TrailMap game={game} visible={mapOpen} visited={visited} waypoint={waypoint} setWaypoint={id=>{setWaypoint(id);if(mobileGame&&id)setMapOpen(false);}} />}
      {round && <section className="fox-score" aria-label="Rabbit challenge scoreboard">
        <header><strong>Rabbit Meadow</strong><time dateTime={"PT" + view.remaining + "S"}>{view.remaining}s</time></header>
        <div className="fox-clock" aria-hidden="true"><span style={{ width: (view.remaining / 60 * 100) + "%" }} /></div>
        <div className="fox-score-details"><span key={view.score} className={view.score ? "fox-score-hit" : ""} role="status">{view.score} caught</span><span>Best {view.best}</span></div>
        <button onClick={exit}>Exit challenge</button>
      </section>}
      {!round && !spot && ahead && !paused && <p className="fox-ahead"><Glyph name="compass"/><small>Ahead</small> {ahead.name}</p>}
      {!round && spot && !paused && <button className="fox-interact" onClick={interact}><kbd>E</kbd><span><small>Explore location</small>{spot.name}</span><Glyph name="arrow"/></button>}
      {round && !paused && <button className="fox-interact fox-pounce" onClick={interact}><kbd>E</kbd> Pounce</button>}
      {!paused && <p className="fox-hint"><span><kbd>WASD</kbd> Move</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>Space</kbd> Jump</span><span>Drag to look</span><span><kbd>C</kbd> Center</span></p>}
      {playable && <TouchControls key={touchSession} game={game} onInteract={interact} canInteract={round || Boolean(spot)} round={round} controls={controls} sprintLatched={sprintLatched} toggleSprint={toggleSprint} />}
    </>}
    {active && !error && needsLandscape && <section className="fox-rotate" role="alert" aria-live="polite">
      <span className="fox-phone" aria-hidden="true" /><h1>Rotate your phone</h1><p>Turn to landscape for the adventure controls.</p>
      {!fullscreen && document.fullscreenEnabled && <button className="fox-primary" onClick={enterFullscreen}>Enter Fullscreen</button>}
    </section>}
    {active && !error && mobilePaused && !needsLandscape && <section className="fox-mobile-pause" role="alert">
      <h1>Adventure paused</h1><p>Your position and progress are ready to continue.</p>
      <div className="fox-links">{!fullscreen && document.fullscreenEnabled && <button className="fox-primary" onClick={enterFullscreen}>Enter Fullscreen</button>}<button onClick={() => setMobilePaused(false)}>Resume</button></div>
    </section>}
    {panel && <Dialog title={title} close={close} back={panelStack.length>1?backPanel:undefined} wide={panel==="index"} label={panel==="menu"?"Adventure settings":"Field journal"}>
      {panel === "menu" && <>
        <div className="fox-pause-summary"><div><small>Exploration</small><strong>{visited.size} / {landmarks.length}</strong><span>locations visited</span></div><div><small>Collection</small><strong>{view.collected.size} / {crystals.length}</strong><span>crystals found</span></div></div>
        <div className="fox-menu-primary"><button className="fox-primary" onClick={close}><Glyph name="play"/> Resume adventure</button><button onClick={()=>browse("index")}><Glyph name="book"/> Portfolio journal</button><button onClick={()=>browse("controls")}>Controls guide</button></div>
        <SettingsSections display={<>
          <label className="fox-setting-row"><span><strong>Graphics quality</strong><small>Choose detail and rendering resolution.</small></span><select value={quality} onChange={event=>setQuality(event.target.value)}><option value="auto">Auto</option><option value="high">High</option><option value="balanced">Balanced</option><option value="low">Low</option></select></label>
          <label className="fox-setting-row"><span><strong>Atmosphere</strong><small>Change the sky, sunlight and forest haze.</small></span><select value={atmosphere.mood} onChange={event=>setAtmosphere({...atmosphere,mood:event.target.value})}>{Object.entries(atmosphereMoods).map(([id,mood])=><option key={id} value={id}>{mood.label}</option>)}</select></label>
          <label className="fox-setting-row"><span><strong>Ambient motion</strong><small>Animated water ripples and drifting pollen.</small></span><input type="checkbox" checked={atmosphere.motion} onChange={event=>setAtmosphere({...atmosphere,motion:event.target.checked})}/></label>
          <label className="fox-setting-row"><span><strong>Performance diagnostics</strong><small>Show frame-time percentiles, resolution and render statistics.</small></span><input type="checkbox" checked={diagnostics} onChange={event=>setDiagnostics(event.target.checked)}/></label>
        </>} sound={<>
          <label className="fox-setting-row fox-setting-slider"><span><strong>Master volume</strong><small>Woodland ambience and sound effects.</small></span><input type="range" min="0" max="100" value={Math.round(audio.volume*100)} onChange={event=>setAudio({...audio,volume:Number(event.target.value)/100})}/><output>{Math.round(audio.volume*100)}%</output></label>
          <label className="fox-setting-row"><span><strong>Mute sound</strong></span><input type="checkbox" checked={audio.muted} onChange={event=>setAudio({...audio,muted:event.target.checked})}/></label>
        </>} controls={<>
          <label className="fox-setting-row fox-setting-slider"><span><strong>Camera sensitivity</strong></span><input aria-label="Camera sensitivity" type="range" min="0.45" max="1.65" step="0.05" value={controls.cameraSensitivity} onChange={event=>setControls({...controls,cameraSensitivity:Number(event.target.value)})}/><output>{Math.round(controls.cameraSensitivity*100)}%</output></label>
          <label className="fox-setting-row"><span><strong>Auto-follow camera</strong></span><input type="checkbox" checked={controls.cameraFollow} onChange={event=>setControls({...controls,cameraFollow:event.target.checked})}/></label>
          <label className="fox-setting-row"><span><strong>Invert vertical look</strong></span><input type="checkbox" checked={controls.invertY} onChange={event=>setControls({...controls,invertY:event.target.checked})}/></label>
          <label className="fox-setting-row"><span><strong>Toggle sprint</strong><small>Tap instead of holding sprint.</small></span><input type="checkbox" checked={controls.toggleSprint} onChange={event=>{clearGameplayInput();setControls({...controls,toggleSprint:event.target.checked});}}/></label>
          <div className="fox-links"><button onClick={()=>{recenterCamera(game);close();}}>Center camera</button><button onClick={()=>{clearGameplayInput();setControls({...defaultControls});}}>Reset controls</button></div>
        </>}/>
        {mobile && <div className="fox-links">{!fullscreen && document.fullscreenEnabled && <button onClick={enterFullscreen}>Enter Fullscreen</button>}{fullscreen && <button onClick={leaveFullscreen}>Exit Fullscreen</button>}</div>}
        <div className="fox-menu-footer"><button onClick={reset}>Reset position</button><button onClick={home}>Return to welcome</button>{round&&<button onClick={exit}>Exit challenge</button>}{installPrompt&&<button onClick={installApp}>Install app</button>}{updateWorker&&<button onClick={applyUpdate}>Update app</button>}</div>
        <div className="fox-links fox-secondary-links"><a href="/#portfolio">Quick Portfolio</a><a href="/woodland/CREDITS.txt" target="_blank" rel="noreferrer">Art credits</a></div>
      </>}
      {panel === "controls" && <><dl className="fox-study">
        <div><dt>Keyboard and mouse</dt><dd>WASD or arrows to move, Shift to sprint, Space to jump and E to interact or pounce. Drag to orbit, scroll to zoom, press C to center the camera, and hold Q or R to turn in place. Sprint toggle and camera options are in Menu.</dd></div>
        <div><dt>Touch</dt><dd>Use the stick to set speed and direction. Drag the world with a second finger to look. Hold Sprint (or tap in toggle mode) and tap Jump, Interact or Pounce. Menu includes a Center camera button.</dd></div>
        <div><dt>Find a project</dt><dd>Open Map and select a waypoint. Filled markers are visited locations. The portfolio journal opens any listed project immediately.</dd></div>
      </dl><button onClick={backPanel}>Back to menu</button></>}
      {panel === "index" && <><Journal onOpen={browse} visited={visited} filters={journalFilters} setFilters={setJournalFilters}/><div className="fox-links fox-secondary-links"><a href="/resume.pdf" download>Download Resume</a><a href="/#portfolio">Quick Portfolio</a></div></>}
      {!['menu','controls','index'].includes(panel) && <>
        <LandmarkContent id={panel} onStart={start} best={view.best} collected={view.collected} canStart={ready&&!error} onBrowse={browse}/>
        <div className="fox-links"><button onClick={()=>browse("index")}><Glyph name="book"/> Portfolio journal</button>{active&&!round&&panel!==view.spot&&landmarks.some(s=>s.id===panel)&&<button className="fox-primary" onClick={()=>{setWaypoint(panel);close();}}><Glyph name="compass"/> Guide me here</button>}</div>
      </>}
    </Dialog>}
    {round && view.finished && !panel && <Dialog title="Challenge complete" close={exit}>
      <p>You caught {view.score} {view.score === 1 ? "rabbit" : "rabbits"}. Personal best <strong>{view.best}</strong>.</p>
      <div className="fox-links"><button className="fox-primary" onClick={start}>Play again</button><button onClick={exit}>Exit challenge</button></div>
    </Dialog>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
