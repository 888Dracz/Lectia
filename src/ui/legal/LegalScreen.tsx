import { ArrowLeft, ExternalLink } from "lucide-react";
import { useMemo } from "react";
import { LEGAL_TITLES, legalBodyHtml, legalDocs, type LegalDocId } from "../../legal/content";
import { goBack, navigate } from "../../lib/router";

const DOCS = legalDocs(__LEGAL__);

/** Política de privacidad, términos y eliminación de cuenta, dentro de la app. */
export function LegalScreen({ doc }: { doc: LegalDocId }) {
  const d = DOCS[doc];
  // El contenido es propio y fijo (src/legal/content.ts), ya escapado.
  const html = useMemo(() => legalBodyHtml(d), [d]);
  const others = (Object.keys(LEGAL_TITLES) as LegalDocId[]).filter((id) => id !== doc);

  return (
    <div className="screen legal">
      <header className="profile-bar">
        <button className="icon-btn" aria-label="Volver" onClick={() => goBack({ name: "settings" })}>
          <ArrowLeft size={22} />
        </button>
        <span className="profile-bar-title ellipsis">Legal</span>
      </header>
      <article className="legal-doc">
        <h1 className="display">{d.title}</h1>
        <p className="faint">Última actualización: {d.updated}</p>
        <div className="legal-body" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
      <div className="list" style={{ marginTop: 24 }}>
        {others.map((id) => (
          <button key={id} className="list-item" onClick={() => navigate({ name: "legal", doc: id }, { replace: true })}>
            <span className="li-main li-title">{LEGAL_TITLES[id]}</span>
          </button>
        ))}
        <a className="list-item" href={`${__LEGAL__.siteUrl}${doc}.html`} target="_blank" rel="noopener noreferrer">
          <span className="li-main">
            <div className="li-title">Ver como página web</div>
            <div className="li-sub">Para compartir o guardar el enlace</div>
          </span>
          <ExternalLink size={18} />
        </a>
      </div>
    </div>
  );
}
