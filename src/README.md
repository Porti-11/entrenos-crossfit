# Código fuente

Un solo código para dos versiones:

- **App instalable** (esta web, GitHub Pages): `python3 build_app.py` genera `dist/` → copiar su contenido a la raíz del repositorio.
- **Página dentro de Claude** (artefacto «Entrenos CrossFit»): `python3 build.py` genera `index.html`.

Archivos:
- `engine.js` — motor de dibujo y animación de las figuras.
- `ex.js` — biblioteca de ejercicios (posturas, movimiento, nombres en inglés, alias en español, explicación).
- `app.js` — la aplicación (semanas, meses, día, editor, tipos de bloque, disciplinas, pantalla/proyectar, copia).
- `style.css` — estilos.
- `template.html` / `appsrc/app.html` — plantillas de cada versión; `appsrc/` incluye manifiesto, service worker e icono.

Los datos de entrenos nunca se guardan aquí: viven en el dispositivo (app) o en la cuenta de Claude (página).
