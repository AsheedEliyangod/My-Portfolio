import { useState } from "react";
import { filterJournal, journalGroups } from "./journal.js";

// Small inline icons stay sharp at every display density; text names remain visible.
const paths = {
  book: <><path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4z"/><path d="M13 7a3 3 0 0 1 3-3h5v14h-5a4 4 0 0 0-3 3"/></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></>,
  menu: <><path d="M8 5v14M16 5v14" strokeWidth="3"/></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
  back: <><path d="M19 12H5m6-6-6 6 6 6"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
  crystal: <><path d="m12 2 7 10-7 10-7-10z"/><path d="m5 12 7 3 7-3M12 2v13"/></>,
  compass: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/></>,
  play: <path d="m8 5 12 7-12 7z"/>,
};
export function Glyph({ name }) {
  return <svg className="fox-glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function CrystalStatus({ count, total }) {
  return <aside className="fox-status" aria-label={`Crystals collected: ${count} of ${total}`}>
    <span className="fox-status-top"><Glyph name="crystal"/><span>Crystals</span><b>{count}<span className="fox-status-total"> / {total}</span></b></span>
    <span className="fox-crystal-track" aria-hidden="true">{Array.from({length:total},(_,i)=><span key={i} className={i<count?"collected":""}/>)}</span>
    {count === total && <strong>All crystals discovered</strong>}
  </aside>;
}

export function Journal({ onOpen, visited, filters, setFilters }) {
  const {query,group} = filters;
  const setQuery = value=>setFilters(previous=>({...previous,query:value}));
  const setGroup = value=>setFilters(previous=>({...previous,group:value}));
  const entries = filterJournal(query, group);
  return <div className="fox-journal">
    <p className="fox-intro-copy">Explore the portfolio by project, skill or destination. Featured work appears first; all case studies are accessible without walking to a landmark.</p>
    <label className="fox-search"><Glyph name="search"/><input type="search" aria-label="Search portfolio" placeholder="Search projects, skills, tools…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <div className="fox-filter-row" role="group" aria-label="Filter portfolio">{["All",...journalGroups].map(name=><button type="button" key={name} aria-pressed={name===group} onClick={()=>setGroup(name)}>{name}</button>)}</div>
    <p className="fox-result-count" role="status">{entries.length} {entries.length===1?"entry":"entries"}</p>
    <div className="fox-journal-grid">
      {entries.map(entry=><button type="button" className="fox-journal-card" data-theme={entry.theme} key={entry.id} onClick={()=>onOpen(entry.id)}>
        <span className="fox-journal-art">{entry.image?<img src={entry.image.file} alt="" loading="lazy"/>:<span className="fox-journal-symbol"><Glyph name={entry.group==="Explore"?"compass":"book"}/></span>}</span>
        <span className="fox-journal-copy"><small>{entry.featured?"Featured":entry.group} · {entry.landmark?(visited.has(entry.id)?"Visited":"Trail location"):"Journal"}</small><strong>{entry.name}</strong><span>{entry.type}</span>{entry.status&&<span className="fox-journal-status">{entry.status}</span>}</span>
        <Glyph name="arrow"/>
      </button>)}
    </div>
    {!entries.length && <div className="fox-empty"><strong>No matching entries</strong><p>Try a different search or category.</p><button onClick={()=>{setFilters({query:"",group:"All"});}}>Clear filters</button></div>}
  </div>;
}

export function SettingsSections({ display, sound, controls }) {
  const [section,setSection] = useState("Display");
  return <div className="fox-settings">
    <div className="fox-filter-row" role="group" aria-label="Settings category">{["Display","Sound","Controls"].map(name=><button type="button" key={name} aria-pressed={name===section} onClick={()=>setSection(name)}>{name}</button>)}</div>
    <section aria-label={`${section} settings`}>{section==="Display"?display:section==="Sound"?sound:controls}</section>
  </div>;
}
