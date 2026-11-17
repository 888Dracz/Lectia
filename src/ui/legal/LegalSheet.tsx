import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { legalBodyHtml, legalDocs, type LegalDocId } from "../../legal/content";
import { Sheet } from "../components/Sheet";

const useLegal = create<{ doc: LegalDocId | null }>(() => ({ doc: null }));

/** Muestra un texto legal encima de lo que haya (sin salir del formulario abierto). */
export function openLegalSheet(doc: LegalDocId) {
  useLegal.setState({ doc });
}

export function LegalHost() {
  const doc = useLegal((s) => s.doc);
  const [shown, setShown] = useState<LegalDocId | null>(doc);
  useEffect(() => {
    if (doc) setShown(doc);
  }, [doc]);
  const d = useMemo(() => (shown ? legalDocs(__LEGAL__)[shown] : null), [shown]);
  return (
    <Sheet open={!!doc} onClose={() => useLegal.setState({ doc: null })} title={d?.title} height="92dvh">
      {d && (
        <article className="legal-doc">
          <p className="faint" style={{ marginTop: 0 }}>
            Última actualización: {d.updated}
          </p>
          {/* Contenido propio y fijo (src/legal/content.ts), ya escapado. */}
          <div className="legal-body" dangerouslySetInnerHTML={{ __html: legalBodyHtml(d) }} />
        </article>
      )}
    </Sheet>
  );
}
