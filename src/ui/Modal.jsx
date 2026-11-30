import { useEffect, useRef } from "react";
import { portfolio } from "../data/portfolio.js";
import { featured, skills } from "../data/showcase.js";

const panels = {
  about: ["About Me", "Independent game developer and founder of AE Studio, working in Unity and C#.", "Read about my experience", "/#experience"],
  skills: ["Skills", "", "View technical skills", "/#skills"],
  projects: ["Projects", "", "Browse all projects", "/#projects"],
  resume: ["Resume", "Download my résumé for an overview of my work and background.", "Download Resume", "/resume.pdf"],
  contact: ["Contact", "", "View contact details", "/#contact"],
};

export function Modal({ panel, onClose }) {
  const dialog = useRef(null);
  const [title, description, label, url] = panels[panel] ?? panels.about;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal-panel portfolio-dialog"
      aria-labelledby="portfolio-panel-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-header">
        <div>
          <div className="modal-eyebrow">{portfolio.name}</div>
          <h2 className="modal-title" id="portfolio-panel-title">{title}</h2>
        </div>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <div className="modal-sep" />
      <div className="modal-body portfolio-dialog-body">
        {description && <p className="panel-body">{description}</p>}
        {panel === "skills" && <ul>{skills.map(([name]) => <li key={name}>{name}</li>)}</ul>}
        {panel === "projects" && (
          <ul>{featured.map(({ slug, name }) => <li key={slug}><a href={"/projects/" + slug + "/"}>{name}</a></li>)}</ul>
        )}
        {panel === "contact" && (
          <ul>{portfolio.contact.map(({ label, href }) => <li key={label}><a href={href}>{label}</a></li>)}</ul>
        )}
        <a className="btn-neon" href={url} download={panel === "resume" || undefined}>{label}</a>
      </div>
    </dialog>
  );
}
