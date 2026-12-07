import { Sheet } from "../components/Sheet";

export type LegalDoc = "terms" | "privacy";

const TERMS: [string, string][] = [
  ["Quién puede usar Lectia", "Lectia es para personas de 13 años o más. Si eres menor de edad, usa la app con el permiso de tu madre, padre o tutor."],
  ["Tu cuenta", "Eres responsable de tu contraseña y de tu código de recuperación. Si los pierdes ambos, no podremos recuperar tu cuenta."],
  ["Lo que publicas", "Las historias, capítulos y comentarios son tuyos. Al publicarlos permites que otras personas los lean dentro de Lectia. No publiques contenido ilegal, que acose, discrimine, vulnere derechos de autor ni que incluya datos privados de otras personas. Podemos retirar contenido que incumpla estas reglas."],
  ["Contenido para mayores", "Marca tus historias como +16 si tratan temas fuertes. Las historias sin esa marca deben ser aptas para todo público."],
  ["Dracmas", "Los Dracmas son una moneda virtual de Lectia. Sirven para desbloquear capítulos y apoyar a escritores; no son dinero, no se pueden canjear por dinero y no se reembolsan salvo que la ley lo exija."],
  ["Tus libros", "Los archivos que agregas a «Mis archivos» se quedan en tu dispositivo. Eres responsable de tener derecho a leerlos."],
  ["Cambios", "Podemos actualizar estos términos. Te avisaremos dentro de la app cuando haya cambios importantes."],
];

const PRIVACY: [string, string][] = [
  ["Qué datos guardamos", "Tu correo, nombre, usuario, año de nacimiento, preferencias, progreso de lectura, biblioteca, comentarios, historias y movimientos de Dracmas. La contraseña y el código de recuperación se guardan cifrados (nunca en texto)."],
  ["Dónde se guardan", "En esta versión, tus datos se guardan en tu dispositivo. Tus libros propios nunca se suben ni se leen."],
  ["Para qué los usamos", "Para que tu cuenta funcione, recomendarte historias según lo que lees, calcular tus estadísticas y mostrar tu perfil público (nombre, usuario, avatar y obras)."],
  ["Año de nacimiento", "Se usa para comprobar la edad mínima y para comparar tu velocidad de lectura con la de personas de tu edad. No se muestra en tu perfil."],
  ["Lo que no hacemos", "No vendemos tus datos ni los compartimos con anunciantes."],
  ["Tus derechos", "Puedes cambiar tus datos desde Perfil, cerrar sesión y eliminar tu cuenta y todos tus datos en cualquier momento desde Perfil › Cuenta y seguridad."],
];

export function LegalSheet({ doc, onClose }: { doc: LegalDoc | null; onClose: () => void }) {
  const rows = doc === "privacy" ? PRIVACY : TERMS;
  return (
    <Sheet open={!!doc} onClose={onClose} title={doc === "privacy" ? "Política de privacidad" : "Términos de uso"} height="88dvh">
      <div className="legal">
        <p className="faint small">Última actualización: diciembre de 2026</p>
        {rows.map(([h, p]) => (
          <section key={h}>
            <h3>{h}</h3>
            <p>{p}</p>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
