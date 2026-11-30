# Marca de Elevate: cómo cambiar el logo y la tipografía

El logo actual es la «e» de Google Sans (peso 500) lisa, con la flecha arriba y el punto abajo (variante 6 sin tejido, hueco 14). La versión tejida anterior sigue guardada en /mnt/project-files/elevate-diseno/logo/ (elevate-tejidacurva-6-*.svg).

## Cambiar el logo
1. **A mano:** reemplazá `brand/logo.svg` (grande, usa `fill="currentColor"`) y `brand/logo-small.svg` (versión simplificada para 16–36 px).
2. **Con parámetros:** editá `PRINCIPAL` / `CHICO` en `tools/brand.py` (hueco, tamaño de punta, punto, cola) y corré `python3 tools/brand.py`. Requiere `pip install fonttools brotli skia-pathops`.
3. Regenerá los íconos (PWA, favicon, avisos): `NODE_PATH=$(npm root -g) node tools/make_icons.js`
4. Corré `python3 build.py`. El logo entra solo en la barra, la pantalla de carga y los premios.

## Cambiar la tipografía
Poné los `.woff2` en `fonts/` y ajustá la lista en `build.py` (`faces`) y las variables `--sans` / `--mono` en `src/app.html`.

## Colores
Variables al inicio del CSS de `src/app.html` (`--bg`, `--s1`…`--tx3`). Todo es blanco, negro y grises.
