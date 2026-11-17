#!/usr/bin/env node
// Genera las capturas de la app para el manifiesto y la ficha de Google Play:
//   public/screenshots/telefono-N.png   (1080×2340, también en el manifiesto)
//   store/tableta-N.png                 (1600×2560, tabletas de 10")
//   store/grafico-destacado.png         (1024×500, "feature graphic")
//   store/icono-512.png                 (ícono de la ficha)
//
// Uso (requiere Playwright con Chromium y la app compilada):
//   npm run build && npm run preview &      # sirve dist/ en el puerto 4173
//   node scripts/store-assets.mjs [http://localhost:4173/lectia/]
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = process.argv[2] ?? "http://localhost:4173/lectia/";
mkdirSync("public/screenshots", { recursive: true });
mkdirSync("store", { recursive: true });

// Libros de muestra: obras de dominio público, con un fragmento de su inicio.
const QUIJOTE = `En un lugar de la Mancha, de cuyo nombre no quiero acordarme, no ha mucho tiempo que vivía un hidalgo de los de lanza en astillero, adarga antigua, rocín flaco y galgo corredor. Una olla de algo más vaca que carnero, salpicón las más noches, duelos y quebrantos los sábados, lantejas los viernes, algún palomino de añadidura los domingos, consumían las tres partes de su hacienda.

El resto della concluían sayo de velarte, calzas de velludo para las fiestas, con sus pantuflos de lo mesmo, y los días de entresemana se honraba con su vellorí de lo más fino. Tenía en su casa una ama que pasaba de los cuarenta, y una sobrina que no llegaba a los veinte, y un mozo de campo y plaza, que así ensillaba el rocín como tomaba la podadera.

Frisaba la edad de nuestro hidalgo con los cincuenta años; era de complexión recia, seco de carnes, enjuto de rostro, gran madrugador y amigo de la caza. Quieren decir que tenía el sobrenombre de Quijada, o Quesada, que en esto hay alguna diferencia en los autores que deste caso escriben; aunque, por conjeturas verosímiles, se deja entender que se llamaba Quejana.

Es, pues, de saber que este sobredicho hidalgo, los ratos que estaba ocioso, que eran los más del año, se daba a leer libros de caballerías, con tanta afición y gusto, que olvidó casi de todo punto el ejercicio de la caza, y aun la administración de su hacienda. Y llegó a tanto su curiosidad y desatino en esto, que vendió muchas hanegas de tierra de sembradura para comprar libros de caballerías en que leer.`;

const BOOKS = [
  ["Don Quijote de la Mancha", "Miguel de Cervantes", QUIJOTE],
  ["La Regenta", "Leopoldo Alas «Clarín»", "La heroica ciudad dormía la siesta. El viento Sur, caliente y perezoso, empujaba las nubes blanquecinas que se rasgaban al correr hacia el Norte."],
  ["Rimas y leyendas", "Gustavo Adolfo Bécquer", "Volverán las oscuras golondrinas en tu balcón sus nidos a colgar, y otra vez con el ala a sus cristales jugando llamarán."],
  ["Azul…", "Rubén Darío", "Había en una ciudad inmensa y brillante un rey muy poderoso, que tenía trajes caprichosos y ricos, esclavas desnudas, blancas y negras, caballos de largas crines."],
  ["María", "Jorge Isaacs", "Era yo niño aún cuando me alejaron de la casa paterna para que diera principio a mis estudios en el colegio del doctor Lorenzo María Lleras."],
  ["Fortunata y Jacinta", "Benito Pérez Galdós", "Las noticias más remotas que tengo de la persona que lleva este nombre me las ha dado Jacinto María Villalonga."],
  ["Martín Fierro", "José Hernández", "Aquí me pongo a cantar al compás de la vigüela, que el hombre que lo desvela una pena extraordinaria, como la ave solitaria con el cantar se consuela."],
  ["La vida es sueño", "Pedro Calderón de la Barca", "Hipogrifo violento, que corriste parejas con el viento, ¿dónde, rayo sin llama, pájaro sin matiz, pez sin escama?"],
];

const files = BOOKS.map(([title, author, text]) => ({
  name: `${title}.md`,
  mimeType: "text/markdown",
  buffer: Buffer.from(`# ${title}\n\nAutor: ${author}\n\n## Capítulo primero\n\n${text}\n\n${text}\n\n## Capítulo segundo\n\n${text}\n`),
}));

const browser = await chromium.launch();

async function session({ width, height, scale, prefix, dir }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, colorScheme: "dark", locale: "es-ES" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.warn("Error en la página:", e.message));
  let n = 0;
  const shot = async () => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${dir}/${prefix}-${++n}.png` });
  };
  const dismiss = async () => {
    for (let i = 0; i < 8; i++) {
      const c = page.locator(".celebrate-wrap .backdrop");
      if (!(await c.count())) break;
      await c.first().click({ position: { x: 5, y: 5 } });
      await page.waitForTimeout(450);
    }
  };
  const go = async (hash) => {
    await page.goto(base + hash);
    await page.waitForTimeout(1000);
    await dismiss();
  };

  await go("");
  await page.waitForTimeout(1500);
  // Importa los libros de muestra.
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Agregar libros" }).first().click();
  await (await chooser).setFiles(files);
  await page.waitForFunction((count) => document.querySelectorAll(".tile-cover, .shelf-book").length >= count, files.length, { timeout: 60000 });
  await page.waitForTimeout(1200);
  await dismiss();

  // Lee un rato el primer libro para que haya progreso y racha.
  await page.getByRole("button", { name: "Abrir Don Quijote de la Mancha" }).first().click();
  await page.waitForTimeout(2500);
  await dismiss();
  await page.touchscreen.tap(width - 30, height / 2);
  await page.waitForTimeout(700);
  await go("#/");
  await shot(); // 1 · biblioteca
  await page.getByRole("button", { name: "Abrir Don Quijote de la Mancha" }).first().click();
  await page.waitForTimeout(2500);
  await dismiss();
  await shot(); // 2 · lector
  await page.touchscreen.tap(width / 2, height / 2);
  await shot(); // 3 · lector con menús
  await go("#/entrenar");
  await shot(); // 4 · entrenar
  await go("#/progreso");
  await shot(); // 5 · progreso
  await go("#/comunidad");
  await shot(); // 6 · comunidad
  await ctx.close();
}

await session({ width: 360, height: 780, scale: 3, prefix: "telefono", dir: "public/screenshots" });
await session({ width: 800, height: 1280, scale: 2, prefix: "tableta", dir: "store" });

// Gráfico destacado de la ficha (1024×500).
const icon = readFileSync("public/icon-512-v2.png").toString("base64");
const fg = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
await fg.setContent(`<!doctype html><html><body style="margin:0">
<div style="width:1024px;height:500px;display:flex;align-items:center;gap:56px;padding:0 84px;box-sizing:border-box;
  background:radial-gradient(900px 500px at 85% 10%,#3a2f6b 0%,transparent 60%),linear-gradient(135deg,#171b2b 0%,#0d0f15 70%);
  font-family:Georgia,'Times New Roman',serif;color:#f0eef7">
  <img src="data:image/png;base64,${icon}" style="width:230px;height:230px;border-radius:54px;box-shadow:0 24px 60px rgba(0,0,0,.55)">
  <div>
    <div style="font-size:92px;font-weight:700;letter-spacing:-2px;line-height:1">Lectia</div>
    <div style="font-size:35px;margin-top:18px;color:#f2b544;font-family:system-ui,sans-serif;font-weight:600">Lee más. Lee mejor.</div>
    <div style="font-size:24px;margin-top:14px;color:#b6b3c9;font-family:system-ui,sans-serif;line-height:1.4">Tu biblioteca, tus cuadernos de notas<br>y entrenamiento de lectura, sin anuncios.</div>
  </div>
</div></body></html>`);
await fg.waitForTimeout(300);
await fg.screenshot({ path: "store/grafico-destacado.png" });
copyFileSync("public/icon-512-v2.png", "store/icono-512.png");

await browser.close();
console.log("Capturas listas en public/screenshots/ y store/");
