# Wodia · Box Training: instrucciones para Claude

Wodia es una app web instalable (PWA) para entrenar en box (CrossFit, Hyrox, halterofilia…), pensada para venderla a gimnasios. Tiene alumnos, coaches, gente que entrena por libre y un panel de administrador.

App publicada: https://porti-11.github.io/entrenos-crossfit/ (GitHub Pages, rama `main`).

## Con quién trabajas

- El dueño es Álvaro. **No es programador.** Háblale siempre en español, con lenguaje sencillo, sin tecnicismos y con respuestas cortas.
- **Si tienes cualquier duda, pregúntale antes de hacer nada.**
- Siempre se mejora esta misma app. No crees otra.
- Cada vez que cambies algo, mira si hay que actualizar el **tutorial** y las **preguntas frecuentes** de la app, y hazlo. Están en `src/app.js`: busca «Tutorial de bienvenida» y «Preguntas frecuentes».
- Si algo cuesta dinero (servicios o herramientas de pago), díselo antes y dile cuánto.

## Publicar

- Todo lo que llega a `main` se publica solo y lo usa gente real. **Nunca subas a `main` sin su permiso explícito.**
- Trabaja en una rama aparte, enséñale el resultado (capturas si puede ser) y une a `main` solo cuando diga que sí.
- Los mensajes de los commits van en español y cuentan el cambio como lo notaría quien usa la app, como los anteriores.

## Trabajo a la vez con el chat de Claude

Álvaro también mejora Wodia desde el chat de Claude, que ve esta misma carpeta. Para no pisaros, os dejáis notas en `Documentos Wodia/En curso.md`. Esa carpeta solo está en su ordenador y no se sube a GitHub.

- Al empezar una tarea, lee ese archivo. Si el chat tiene algo a medias en lo mismo, avisa a Álvaro antes de tocarlo.
- Apunta en tu apartado, en una línea, qué vas a hacer y en qué rama.
- Al publicarlo o dejarlo, cambia esa línea por lo que quedó publicado o lo que queda a medias.
- Solo lo que está en marcha ahora, sin historial: así el archivo sigue siendo corto.
- No pongas ahí claves ni datos de nadie.

## Este repositorio es público: nunca subas

- Datos reales de nadie: copias de seguridad de entrenos (los `.json` que descarga la app), correos o nombres reales.
- El correo de la cuenta de administrador.
- Claves o secretos: las de Brevo (SMTP y API), la clave privada VAPID, el token de los avisos (`PUSH_TOKEN`), la clave `service_role` de Supabase, contraseñas o hashes de contraseñas.
- La única clave que puede estar aquí es la **pública** de Supabase, en `src/appsrc/cloud.json`.
- Antes de cada commit, revisa lo que vas a subir (`git diff --cached`) y comprueba que no aparece nada de esta lista.

## Cómo está hecha

Lo que hay en la raíz (`index.html`, `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/`) es la app ya montada. **No se edita a mano: se genera desde `src/`.**

Código en `src/`:
- `app.js`: toda la app (pantallas, calendario, editor de entrenos, box, perfil, panel de administrador…).
- `style.css`: estilos (modo claro y oscuro).
- `engine.js`: motor de dibujos y animación de las figuras (objeto global `Fig`).
- `ex.js`, `catalogo.js`, `dib1.js` … `dib5.js`: biblioteca de unos 400 ejercicios con su dibujo (`dib5.js`: los de box de CrossFit que faltaban: Open, Games y clases).
- `azar.js`: el «WOD al azar» y el «Calentamiento recomendado» (objeto global `Azar`). Monta calentamiento, fuerza (en 45 y 60 min) y WOD con el material que elige cada uno, y `Azar.calentar` propone movilidad para las zonas que trabaja un entreno. Los nombres de los ejercicios tienen que ser los de la biblioteca.
- `entradas.js`: «Cómo se llega» de los ejercicios en los que se aguanta una postura (planchas, palancas, planche, banderas, colgados y estiramientos). Salen quietos y, al pulsar, se ve el camino hasta la postura.
- `legal.js`: textos legales. Se generan con `tools/legal_md2js.py` desde el documento en markdown.
- `appsrc/`: plantilla `app.html`, `sw.js`, manifiesto, iconos, letras (`fonts/`) y `cloud.json` (dirección y clave pública de Supabase).
- `build.py` y `template.html`: versión antigua de la app como página dentro de Claude. No hace falta tocarla.

Montar la app:

```
cd src
python3 build_app.py          # crea src/dist/
```

Después se copia el contenido de `src/dist/` a la raíz del repositorio (`index.html`, `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/`). No subas la carpeta `src/dist/`. Cada montaje cambia la versión de `sw.js`, y así los móviles se actualizan solos.

Opciones al montar:
- `LEGAL_ON=1`: enciende los textos legales. **Ahora están apagados** hasta tener los datos del titular y la revisión del abogado. No los enciendas sin permiso.
- `CLOUD_OFF=1`: app sin internet (sin la pestaña «Box»). Sirve para probar sin tocar datos reales.
- `CLOUD_URL` y `CLOUD_KEY`: apuntar a un Supabase de pruebas.
- `OUT=carpeta`: montar en otra carpeta.

## Datos y servidor (Supabase)

- Los entrenos se guardan en el dispositivo (`localStorage`, claves `cf_…`) y, si la persona entra con su correo, también en su cuenta de Supabase.
- **La gente ya tiene datos guardados.** No cambies cómo se guardan sin que lo anterior siga funcionando.
- `supabase/wodia.sql`: la instalación completa de la base de datos, al día con la real (aunque la cabecera diga «versión 31»). Los cambios nuevos se añaden ahí.
- `supabase/functions/wodia-push`: función de los avisos al móvil.
- `supabase/correos/`: plantillas de los correos de la cuenta.
- **Cualquier cambio en la base de datos real necesita un «sí» explícito de Álvaro.** Nunca pruebes creando o borrando cosas en la base de datos real.
- Wodia Plus existe pero está apagado. Se enciende desde el panel de administrador.

## Probar

- No hay pruebas automáticas. Monta la app, sírvela en local (por ejemplo `python3 -m http.server` dentro de `src/dist`) y mírala en el navegador.
- Revisa móvil en vertical y tablet en horizontal, en modo claro y oscuro.
- Para probar lo del box sin tocar datos reales, usa `CLOUD_OFF=1` o un Supabase de pruebas.

## Estilo

- Todo en español de España, con palabras sencillas.
- Letras: Barlow, Barlow Condensed y Archivo, guardadas en la app (no se piden a Google).
- Color principal: naranja `#FF6A2B`.

## Lo que no está aquí

Los vídeos, la web de presentación de Wodia, las cuentas y el marketing se hacen en el chat de Claude, no en este repositorio.
