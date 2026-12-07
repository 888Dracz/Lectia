// Venta del libro: primero se pide la aprobación (por libro); solo los libros
// aprobados pueden ponerle precio a sus capítulos y al libro completo.
import { BadgeCheck, Clock, Coins, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { canSetPrices, decideMonetization, isReviewer, monetizationGaps, requestMonetization, resetMonetization, reviewIsDemo, setFullPrice, usePlatform } from "../../../platform/store";
import { DracmaAmount } from "../parts";

export function MonetizationPanel({ storyId: id }: { storyId: string }) {
  const story = usePlatform((s) => s.myStories.find((x) => x.id === id));
  const [pitch, setPitch] = useState("");
  const [note, setNote] = useState("");
  if (!story) return null;
  const m = story.monetization;
  const gaps = monetizationGaps(story);

  return (
    <section className="section">
      <div className="section-title">Venta de capítulos</div>
      <div className="card-flat mz">
        {!m && (
          <>
            <div className="mz-head">
              <Coins size={20} />
              <div className="grow">
                <b>Monetiza este libro</b>
                <div className="faint small">Los capítulos son gratis por defecto. Para cobrar por ellos, el equipo de Lectia revisa tu libro (una solicitud por libro).</div>
              </div>
            </div>
            {gaps.length > 0 ? (
              <ul className="mz-gaps">
                {gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            ) : (
              <>
                <textarea className="input" rows={3} value={pitch} onChange={(e) => setPitch(e.target.value)} maxLength={600} placeholder="Cuéntanos de tu libro: ritmo de publicación, qué lo hace especial… (opcional)" />
                <button className="btn btn-primary btn-block" onClick={() => requestMonetization(id, pitch)}>
                  Solicitar monetización
                </button>
              </>
            )}
          </>
        )}
        {m?.status === "pending" && (
          <div className="mz-head">
            <Clock size={20} />
            <div className="grow">
              <b>Solicitud en revisión</b>
              <div className="faint small">Enviada el {new Date(m.requestedAt).toLocaleDateString("es", { day: "numeric", month: "long" })}. Mientras tanto, tu libro sigue gratis para los lectores.</div>
            </div>
          </div>
        )}
        {m?.status === "pending" && isReviewer() && (
          <div className="mz-review">
            <div className="faint small">
              {reviewIsDemo() ? "Modo demostración: aún no hay equipo revisor conectado, así que decides tú." : "Eres parte del equipo revisor."}
              {m.pitch ? ` Presentación: «${m.pitch}»` : ""}
            </div>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota para el autor (opcional)" maxLength={200} />
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-primary grow" onClick={() => decideMonetization(id, true, note)}>
                Aprobar
              </button>
              <button className="btn btn-outline grow" onClick={() => decideMonetization(id, false, note)}>
                Rechazar
              </button>
            </div>
          </div>
        )}
        {m?.status === "rejected" && (
          <>
            <div className="mz-head warn">
              <ShieldAlert size={20} />
              <div className="grow">
                <b>Solicitud no aprobada</b>
                <div className="faint small">{m.note || "Revisa tu libro y vuelve a intentarlo cuando quieras."}</div>
              </div>
            </div>
            <button className="btn btn-outline btn-block" onClick={() => resetMonetization(id)}>
              Preparar una nueva solicitud
            </button>
          </>
        )}
        {canSetPrices(story) && (
          <>
            <div className="mz-head ok">
              <BadgeCheck size={20} />
              <div className="grow">
                <b>Libro aprobado para monetizar</b>
                <div className="faint small">Ahora puedes poner precio a cada capítulo desde la lista de arriba (botón de monedas).</div>
              </div>
            </div>
            <div className="ws-price">
              <div className="grow">
                <b>Precio del libro completo</b>
                <div className="faint small">0 = no se vende completo (solo por capítulo)</div>
              </div>
              <input className="input num" type="number" min={0} max={5000} value={story.fullPrice} onChange={(e) => setFullPrice(id, Number(e.target.value) || 0)} />
            </div>
            <div className="faint small">
              Capítulos de pago: {story.chapters.filter((c) => c.price > 0).length} · <DracmaAmount value={story.chapters.reduce((a, c) => a + c.price, 0)} /> en total
            </div>
          </>
        )}
      </div>
    </section>
  );
}
