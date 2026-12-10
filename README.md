# Elevate

Mi árbol de habilidades gamificado: cada rama es una habilidad profesional que se aprende jugando. App web instalable (PWA), un solo archivo, anda sin internet.

## Rama 1 · SQL · Botín de Steam
Aprender SQL jugando: 26 misiones sobre 11.353 juegos reales de Steam, con XP, niveles, racha semanal, logros y un aviso los sábados. El motor SQLite y la base viajan dentro de `index.html`.

- **Usarla:** abrí la página y tocá «Empezar». En la compu (Chrome/Edge) o el celu: Ajustes → Instalar.
- **Mismo progreso en todos lados**: Ajustes → Activar sincronización; para sumar otro dispositivo, escaneá el QR (una compu sin cámara muestra el suyo y lo escaneás desde el celu).

## Cómo crece
Cada rama nueva suma sus misiones y su base (o su motor) en `src/`, y guarda su propio progreso (`elevate.<rama>.v1`). XP, racha y avisos son de toda la plataforma.

## Para desarrollar
```
python3 tools/make_db.py      # data/steam.csv → data/botin.db (solo si cambia la muestra)
python3 build.py              # src/ + vendor/ + data/ → index.html y app.json (nunca editar index.html a mano)
node tests/misiones.test.js   # cada misión contra la base real
node tests/push.test.mjs      # Worker de avisos
node tests/e2e.js             # Chromium: misiones, offline, celu
```

## Datos
«Steam Store Games (Clean dataset)», Nik Davis, Kaggle, CC BY 4.0. Muestra: juegos con 50+ reseñas, sin contenido sexual. Tienda del Reino Unido, mayo 2019: precios en libras (£). Motor: [sql.js](https://github.com/sql-js/sql.js) (MIT).

## Publicar una versión
Subir `VERSION` en `build.py`, `python3 build.py`, una línea en `CHANGELOG.md` y un commit `vX.Y.Z · …`. Los equipos se actualizan solos.
Sigue los estándares de `tomgarro/mothership` → `kit/STANDARDS.md` (`src/tom-update.js` y `src/tom-push-client.js` son copias del kit).
