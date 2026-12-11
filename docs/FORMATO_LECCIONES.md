# El formato de aprendizaje de Elevate

Pensado para una pausa de 5 minutos (la de pucho, en vez de scrollear). Sirve igual para SQL, Python, APIs, BigQuery o lo que venga: cada rama nueva reutiliza este molde.

## La pieza: una misión de 5 minutos
1. **Historia** (1–2 líneas, con un problema que se siente real).
2. **Lección plegada de 1 minuto**: una *idea* con metáfora (pilas, colador, BUSCARV…), un *ejemplo que se ejecuta con datos reales* (antes → después) y una *receta* corta.
3. **Ejercicio con andamio decreciente**: huecos `___` → consulta a medias → hoja en blanco.
4. **Corrección con explicación**: dice qué falta (filas, columnas, orden), traduce los errores a lenguaje humano, y no regala la respuesta (un test lo vigila).
5. **«Cómo la resolvió el motor, paso a paso»** al ganar: enseña el orden real de ejecución.
6. **Pistas** que cuestan la mitad del XP si se usa la solución, sin culpa.

## El ritmo de una rama
- **Nivel** = 1 concepto nuevo, 3–7 misiones, un **jefe** que mezcla todo (XP doble).
- **Repaso del día** (spaced repetition): una misión ya hecha, desde cero, +5 XP por día.
- **Misión libre** al final de cada bloque: «armá lo que vos usarías de verdad».
- XP, niveles, racha **semanal** (sin culpa), logros, sábado con XP doble y aviso a las 10:00.

## Cómo se agrega contenido
Una misión es un objeto en `src/misiones.js`:
`id, nivel, titulo, historia, idea, ejemplo{antes,tAntes,sql,tDespues}, aprende (receta), base (con ___), sol, pistas[], orden/clave/jefe/libre`.
`tests/misiones.test.js` corre cada una contra la base real: la solución pasa, una versión «de alumno» pasa, un error típico no pasa, el ejemplo de la lección corre y el enunciado no regala la respuesta.

## Para una rama nueva (Python, APIs, IA, BigQuery…)
- Mismo molde: historia → lección → ejercicio con andamio → corrección → explicación.
- Lo que cambia es el **motor de práctica**: SQL corre en el navegador con SQLite; Python puede correr con Pyodide (también sin internet); APIs/IA/BigQuery necesitan sandboxes simulados o ejercicios de «leé y completá» con respuestas verificables.
- Cada nodo del árbol de habilidades, al completarse, habilita **cursos gratuitos recomendados** para seguir (ver propuesta en el hilo).

## Árbol de habilidades (src/arbol.js)
- `RAMAS` → nodos con `req` (requisitos, pueden cruzar ramas). Rama `jugable`: nodo = niveles de misiones (`niveles`), cursos gratis como premio al completarlo. Rama `guia`: sin práctica propia; el nodo muestra el curso y se marca a mano (`xp`), se guarda como `st.hechas['n:<id>']` (así sincroniza sin tocar el Worker).
- Para una rama jugable nueva: crear su motor/misiones, y pasar su rama a `modo: 'jugable'`.
- Los links son páginas raíz de cada curso; revisarlos de vez en cuando.

## Temas de datos nuevos (v2.2.0)
- Todas las tablas viven en la misma `data/botin.db` (Steam: juegos/generos/etiquetas; Cine: peliculas; Mundo: paises/historia). `tools/make_db_extra.py` agrega Cine y Mundo desde `data/fuentes/` (vega-datasets, BSD-3 / Gapminder).
- Un tema nuevo = tabla nueva + niveles nuevos en `NIVELES` con `serie`, `dif` (escala de XP) y `tras` (niveles que tienen que tener al menos una misión hecha). Cada misión declara `tablas` para el panel lateral.
- Los avisos de entre semana salen del Worker (`mensajeSemana`, banco `PREGUNTAS`): sumar preguntas nuevas cuando se suma un tema.

## Olvidar y restaurar (v2.4.0)
- `src/sync.js` (app) y `unir` en el Worker comparten la regla: lo olvidado deja una marca con hora (`borrados[clave]`) que mata lo hecho antes; lo hecho/restaurado después gana. XP = suma de lo hecho + 50 secreto + 5 por repaso + `xpBase`.
- Antes de cada olvido se guarda un punto de restauración (últimos 8, viajan con la sincronización). Restaurar recupera lo que falta, sin tocar lo nuevo.
- `tests/sync.test.js` compara app y Worker.

## Rama n8n (v2.7.0, `src/flujos.js`)
- n8n no corre en la PWA: `FL` simula lo justo (items, expresiones `{{ $json.campo }}`, Filter, Edit Fields, HTTP, Claude con respuestas de ejemplo, Gmail/Slack/Telegram/Sheets). Niveles 101–103 en `NIVELES_F`, misiones `f01…` en `FLUJOS` (se guardan en `st.hechas` como cualquier misión: sincronizan sin tocar el Worker).
- Tipos: `elegir` (opciones + `porque` de cada error), `ordenar` (`piezas` + `sol` con las claves; las que sobran explican en `porque`), `completar` (`flujo` con `___` en la configuración + `sol` en orden). La corrección corre tu flujo y el de la solución y compara nodo por nodo.
- Cada misión: `historia, idea, ejemplo{flujo,t}, aprende, explica, pistas`. `tests/flujos.test.js` vigila que la solución pase, los errores típicos no y que el enunciado no regale la expresión. `tests/e2e_n8n.js` la juega en Chromium (PC, tablet 1280×800, celu, iPhone).
