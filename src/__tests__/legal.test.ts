import { inlineHtml, legalBodyHtml, legalDocs, legalPageHtml, type LegalConfig } from "../legal/content";
import { parseHash, routeToHash } from "../lib/router";

const cfg: LegalConfig = { developer: "Ana <Pérez>", email: "hola@ejemplo.com", contactUrl: "https://ejemplo.com/contacto", siteUrl: "https://ejemplo.com/app/" };

describe("textos legales", () => {
  it("convierte el formato y escapa el resto", () => {
    expect(inlineHtml("**hola** <b> & [sitio](https://a.com/x)")).toBe('<strong>hola</strong> &lt;b&gt; &amp; <a href="https://a.com/x" rel="noopener">sitio</a>');
    // Solo enlaces http(s) y mailto.
    expect(inlineHtml("[x](javascript:alert(1))")).not.toContain("<a");
  });

  it("incluye el responsable y el contacto en los tres documentos", () => {
    const docs = legalDocs(cfg);
    expect(Object.keys(docs)).toEqual(["privacidad", "terminos", "eliminar-cuenta"]);
    for (const doc of Object.values(docs)) {
      const html = legalBodyHtml(doc);
      expect(html).toContain("Ana &lt;Pérez&gt;");
      expect(html).toContain("mailto:hola@ejemplo.com");
      expect(html).not.toMatch(/undefined|\*\*/);
    }
  });

  it("sin correo ofrece la página de contacto", () => {
    const html = legalBodyHtml(legalDocs({ ...cfg, email: "" }).privacidad);
    expect(html).toContain("https://ejemplo.com/contacto");
    expect(html).not.toContain("mailto:");
  });

  it("cubre lo que exige Google Play", () => {
    const docs = legalDocs(cfg);
    const privacy = legalBodyHtml(docs.privacidad);
    for (const word of ["Supabase", "13 años", "publicidad", "Eliminar mi cuenta", "correo"]) expect(privacy).toContain(word);
    const terms = legalBodyHtml(docs.terminos);
    for (const word of ["Reportar", "Bloquear", "odio", "48 horas"]) expect(terms).toContain(word);
    const deletion = legalBodyHtml(docs["eliminar-cuenta"]);
    for (const word of ["Qué se elimina", "Qué se conserva", "30 días"]) expect(deletion).toContain(word);
  });

  it("genera páginas web completas que se enlazan entre sí", () => {
    const page = legalPageHtml(legalDocs(cfg).privacidad, cfg);
    expect(page.startsWith("<!doctype html>")).toBe(true);
    expect(page).toContain("<title>Política de privacidad · Lectia</title>");
    expect(page).toContain('href="terminos.html"');
    expect(page).toContain('href="eliminar-cuenta.html"');
  });

  it("tiene ruta propia en la app", () => {
    expect(parseHash("#/legal/terminos")).toEqual({ name: "legal", doc: "terminos" });
    expect(parseHash("#/legal/otra")).toEqual({ name: "legal", doc: "privacidad" });
    expect(routeToHash({ name: "legal", doc: "eliminar-cuenta" })).toBe("#/legal/eliminar-cuenta");
  });
});
