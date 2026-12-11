# Easter eggs

## v1.0.0 · La tabla que no figura en el mapa
- **Qué es:** la base tiene una tabla `cofre_secreto` que no aparece en el panel de tablas.
- **Cómo se activa:** en el Laboratorio (o en una misión), consultar `sqlite_master` (por ejemplo `SELECT name FROM sqlite_master`) y después `SELECT * FROM cofre_secreto`. Da +50 XP y el logro oculto «Arqueólogo».
- **Por qué:** `sqlite_master` (en otros motores, `information_schema`) es una habilidad real: mirar qué hay en una base que no conocés.
- **Cómo se apaga:** borrar en `src/app.html` las líneas marcadas con 🥚 (la creación de la tabla en `abrirBase` y la función `huevo`) y correr `python3 build.py`.

## v1.3.0 · La respuesta a todo
- **Qué es:** un aviso guardado para cuando una consulta devuelve una sola celda con el valor 42.
- **Cómo se activa:** en el Laboratorio, `SELECT 42` (o cualquier consulta que dé exactamente 42). Sale una sola vez.
- **Cómo se apaga:** borrar la línea marcada con 🥚 v1.3 en la función `huevo` de `src/app.html` y correr `python3 build.py`.

## v1.6.0 · Bien nombrada
- **Qué es:** un aviso guardado para quien le pone a una columna el alias «pila» (o «pilas»), como en la lección de GROUP BY.
- **Cómo se activa:** en una misión o en el Laboratorio, escribir `COUNT(*) AS pila` (o `AS pilas`) y ejecutar. Sale una sola vez.
- **Cómo se apaga:** borrar la línea marcada con 🥚 v1.6 en la función `huevo` de `src/app.html` y correr `python3 build.py`.

## v2.2.0 · Los años de Argentina
- **Qué es:** un aviso guardado para quien mira a Argentina en el tiempo con los datos del mundo.
- **Cómo se activa:** una consulta que nombre `'Argentina'` y la columna `esperanza_vida` y devuelva filas (la misión «Argentina en el tiempo» o el Laboratorio). Sale una sola vez.
- **Cómo se apaga:** borrar la línea marcada con 🥚 v2.2 en la función `huevo` de `src/app.html` y correr `python3 build.py`.

## v2.7.0 · Bucle infinito
- **Qué es:** un aviso guardado para quien arma un flujo de n8n que termina en un disparador.
- **Cómo se activa:** en una misión de «armar el flujo» de la rama n8n, poner un disparador (formulario u horario) como último nodo y tocar «Ejecutar flujo». Sale una sola vez.
- **Cómo se apaga:** borrar la línea marcada con 🥚 v2.7 en la función `comprobarF` de `src/app.html` y correr `python3 build.py`.
