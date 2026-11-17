import { Flag } from "lucide-react";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { blockUser, reportContent, reportError } from "../../community/store";
import type { ReportReason, ReportTarget } from "../../community/types";
import { toast } from "../../store/ui";
import { Sheet } from "../components/Sheet";
import { openLegalSheet } from "../legal/LegalSheet";

const REASONS: { id: ReportReason; label: string; hint: string }[] = [
  { id: "ofensivo", label: "Contenido ofensivo o de odio", hint: "Insultos, discriminación, violencia" },
  { id: "acoso", label: "Acoso o intimidación", hint: "Molesta o persigue a alguien" },
  { id: "sexual", label: "Contenido sexual", hint: "Desnudos o lenguaje sexual explícito" },
  { id: "spam", label: "Spam o publicidad", hint: "Enlaces, ventas, mensajes repetidos" },
  { id: "suplantacion", label: "Se hace pasar por otra persona", hint: "Perfil falso o engañoso" },
  { id: "derechos", label: "Infringe derechos de autor", hint: "Comparte algo que no le pertenece" },
  { id: "otro", label: "Otro motivo", hint: "Cuéntanos qué pasa" },
];

interface Request extends ReportTarget {
  /** Nombre de la persona reportada, para los textos. */
  name: string;
  /** Si se envía, se llama al terminar (p. ej. para quitar la novedad de la lista). */
  onDone?: () => void;
}

const useReport = create<{ request: Request | null }>(() => ({ request: null }));

/** Abre la hoja para reportar un perfil o una novedad. */
export function openReport(request: Request) {
  useReport.setState({ request });
}

export function ReportHost() {
  const request = useReport((s) => s.request);
  return <ReportSheet request={request} onClose={() => useReport.setState({ request: null })} />;
}

function ReportSheet({ request, onClose }: { request: Request | null; onClose: () => void }) {
  const [shown, setShown] = useState<Request | null>(request);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (request) {
      setShown(request);
      setReason(null);
      setDetails("");
      setAlsoBlock(false);
    }
  }, [request]);

  const send = async () => {
    if (!shown || !reason) return;
    setSending(true);
    try {
      await reportContent({ userId: shown.userId, postId: shown.postId }, reason, details);
      if (alsoBlock) await blockUser(shown.userId);
      toast(alsoBlock ? "Reporte enviado y persona bloqueada" : "Gracias. Revisaremos tu reporte", { tone: "success", icon: "🛡️" }, 4000);
      shown.onDone?.();
      onClose();
    } catch (e) {
      reportError(e);
    } finally {
      setSending(false);
    }
  };

  const first = shown?.name.split(" ")[0] ?? "";

  return (
    <Sheet open={!!request} onClose={onClose} title={shown?.postId ? "Reportar novedad" : `Reportar a ${first}`} height="88dvh">
      <p className="muted" style={{ marginTop: 0 }}>
        ¿Qué está mal? Tu reporte es anónimo: {first || "la otra persona"} no sabrá quién lo envió. Lo revisamos en un máximo de 48 horas.
      </p>
      <div className="report-reasons" role="radiogroup" aria-label="Motivo del reporte">
        {REASONS.map((r) => (
          <button key={r.id} type="button" role="radio" aria-checked={reason === r.id} className={`report-reason ${reason === r.id ? "active" : ""}`} onClick={() => setReason(r.id)}>
            <span className="report-radio" aria-hidden />
            <span>
              <b>{r.label}</b>
              <span className="faint">{r.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <label className="label" htmlFor="report-details">
        Detalles {reason === "otro" ? "" : "(opcional)"}
      </label>
      <textarea
        id="report-details"
        className="field"
        rows={3}
        maxLength={500}
        value={details}
        placeholder="Cuéntanos lo que ayude a entender el problema"
        onChange={(e) => setDetails(e.target.value)}
      />
      <label className="share-check">
        <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
        <span>Bloquear también a {first || "esta persona"}: dejarán de verse entre ustedes</span>
      </label>
      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 16 }}
        disabled={!reason || sending || (reason === "otro" && !details.trim())}
        onClick={() => void send()}
      >
        <Flag size={18} /> {sending ? "Enviando…" : "Enviar reporte"}
      </button>
      <p className="faint small-print">
        Al reportar aceptas que revisemos el contenido según las{" "}
        <button type="button" className="link-btn" onClick={() => openLegalSheet("terminos")}>
          normas de la comunidad
        </button>
        .
      </p>
    </Sheet>
  );
}
