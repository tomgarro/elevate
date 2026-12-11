/* Árbol de habilidades de Elevate. Datos + lógica pura (se prueba en Node).
   Rama "jugable": el nodo se completa jugando misiones y los cursos aparecen como PREMIO al terminarlo.
   Rama "guía": todavía no tiene práctica propia; el nodo muestra el curso gratis y lo marcás vos al terminarlo (+XP). */
var CURSO = function (t, por, url, nota) { return { t: t, por: por, url: url, nota: nota || '' }; };
var RAMAS = [
  { id: 'sql', nombre: 'SQL', modo: 'jugable', tema: 'Botín de Steam', nodos: [
    { id: 'sql-base', titulo: 'Leer y filtrar', desc: 'SELECT, WHERE, ORDER BY y cuentas.', niveles: [1, 2, 3, 4], req: [],
      cursos: [CURSO('Intro to SQL', 'Kaggle Learn', 'https://www.kaggle.com/learn/intro-to-sql', 'Corto, con ejercicios en el navegador'), CURSO('SQLBolt', 'SQLBolt', 'https://sqlbolt.com/', 'Lecciones interactivas de 5 minutos')] },
    { id: 'sql-resumir', titulo: 'Resumir datos', desc: 'COUNT, AVG, GROUP BY, HAVING.', niveles: [5], req: ['sql-base'],
      cursos: [CURSO('SQL Tutorial', 'Mode', 'https://mode.com/sql-tutorial', 'Pensado para analistas, con casos reales')] },
    { id: 'sql-unir', titulo: 'Unir tablas', desc: 'JOIN, LEFT JOIN y etiquetas.', niveles: [6, 10], req: ['sql-resumir'],
      cursos: [CURSO('Advanced SQL', 'Kaggle Learn', 'https://www.kaggle.com/learn/advanced-sql', 'JOIN y UNION a escala, sobre BigQuery')] },
    { id: 'sql-pro', titulo: 'Consultas de analista', desc: 'CASE, subconsultas, WITH, texto y fechas.', niveles: [7, 8, 9, 11], req: ['sql-unir'],
      cursos: [CURSO('Data Cleaning', 'Kaggle Learn', 'https://www.kaggle.com/learn/data-cleaning', 'Limpiar datos sucios, el trabajo real')] },
    { id: 'sql-ventanas', titulo: 'Funciones ventana', desc: 'OVER, ROW_NUMBER, LAG.', niveles: [12], req: ['sql-pro'],
      cursos: [CURSO('Window functions', 'Documentación de SQLite', 'https://www.sqlite.org/windowfunctions.html', 'La referencia oficial, con ejemplos')] },
    { id: 'sql-otros', titulo: 'Otros datos: Cine y Mundo', desc: 'Lo mismo, pero con datos que no conocés: lo que se te queda es el oficio, no la tabla.', niveles: [13, 14, 15, 16, 17], req: ['sql-pro'],
      cursos: [CURSO('SQL Zoo', 'SQLZoo', 'https://sqlzoo.net/', 'Muchos ejercicios sobre datos del mundo'), CURSO('Select Star SQL', 'Zi Chong Kao', 'https://selectstarsql.com/', 'Libro interactivo sobre datos reales')] }
  ] },
  { id: 'n8n', nombre: 'Automatización con n8n', modo: 'jugable', tema: 'Flujos con IA', nodos: [
    { id: 'n8n-base', titulo: 'Tu primer flujo con IA', desc: 'Qué es n8n: disparador → acción → Claude, y expresiones {{ $json }}.', niveles: [101, 102], req: [],
      cursos: [CURSO('Level one', 'n8n (curso oficial)', 'https://docs.n8n.io/courses/level-one/', 'Gratis, en texto: tu primer flujo de verdad en n8n'), CURSO('Nodo de Anthropic', 'Documentación de n8n', 'https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-langchain.anthropic', 'Cómo conectar Claude a tus flujos')] },
    { id: 'n8n-datos', titulo: 'Decidir y mapear', desc: 'Filter, If y pasar datos de un sistema a otro.', niveles: [103], req: ['n8n-base'],
      cursos: [CURSO('Level two', 'n8n (curso oficial)', 'https://docs.n8n.io/courses/level-two/', 'Datos, condiciones y errores en flujos reales'), CURSO('Expresiones', 'Documentación de n8n', 'https://docs.n8n.io/code/expressions/', 'Todo lo que se puede poner entre {{ }}')] }
  ] },
  { id: 'py', nombre: 'Python', modo: 'guia', tema: 'Automatizar y analizar', nodos: [
    { id: 'py-base', titulo: 'Python desde cero', desc: 'Variables, listas, funciones. Lo que olvidaste del curso de 2025.', req: [], xp: 60,
      cursos: [CURSO('Python', 'Kaggle Learn', 'https://www.kaggle.com/learn/python', '5 horas, ejercicios en el navegador'), CURSO('Scientific Computing with Python', 'freeCodeCamp', 'https://www.freecodecamp.org/learn/scientific-computing-with-python/')] },
    { id: 'py-datos', titulo: 'Datos con pandas', desc: 'Lo que hacés en Sheets y SQL, pero en código.', req: ['py-base'], xp: 60,
      cursos: [CURSO('Pandas', 'Kaggle Learn', 'https://www.kaggle.com/learn/pandas', 'Corto y directo')] },
    { id: 'py-auto', titulo: 'Automatizar tareas', desc: 'Archivos, planillas, mails: que lo haga el script.', req: ['py-base'], xp: 60,
      cursos: [CURSO('Automate the Boring Stuff', 'Al Sweigart (libro online gratis)', 'https://automatetheboringstuff.com/')] }
  ] },
  { id: 'api', nombre: 'APIs e integraciones', modo: 'guia', tema: 'Conectar sistemas', nodos: [
    { id: 'api-base', titulo: 'Qué es una API', desc: 'Pedidos, respuestas, JSON y códigos de estado.', req: ['py-base'], xp: 60,
      cursos: [CURSO('Back End Development and APIs', 'freeCodeCamp', 'https://www.freecodecamp.org/learn/back-end-development-and-apis/'), CURSO('Using the Fetch API', 'MDN', 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch')] },
    { id: 'api-uso', titulo: 'Consumir APIs', desc: 'Traer datos reales con Python y probar con Postman.', req: ['api-base'], xp: 60,
      cursos: [CURSO('Postman Learning Center', 'Postman', 'https://learning.postman.com/'), CURSO('Requests: HTTP para humanos', 'Documentación oficial', 'https://requests.readthedocs.io/')] },
    { id: 'api-int', titulo: 'Integrar herramientas', desc: 'Webhooks, Apps Script y flujos automáticos.', req: ['api-uso'], xp: 80,
      cursos: [CURSO('Apps Script', 'Google for Developers', 'https://developers.google.com/apps-script/overview', 'Ya lo usás: acá lo llevás a otro nivel'), CURSO('n8n Docs', 'n8n', 'https://docs.n8n.io/', 'Automatizaciones visuales, se puede autoalojar gratis')] }
  ] },
  { id: 'ia', nombre: 'Inteligencia artificial', modo: 'guia', tema: 'Construir con modelos', nodos: [
    { id: 'ia-base', titulo: 'Prompts y modelos', desc: 'Cómo pedirle bien a un modelo y qué puede fallar.', req: [], xp: 60,
      cursos: [CURSO('Prompting Guide', 'DAIR.AI', 'https://www.promptingguide.ai/'), CURSO('Short courses', 'DeepLearning.AI', 'https://www.deeplearning.ai/short-courses/', 'Cursos cortos, muchos gratis')] },
    { id: 'ia-api', titulo: 'Usar la API de un modelo', desc: 'Llamar a un modelo desde tu código.', req: ['ia-base', 'api-base'], xp: 80,
      cursos: [CURSO('Build with Claude', 'Anthropic', 'https://docs.claude.com/en/docs/build-with-claude/overview', 'Documentación oficial'), CURSO('LLM Course', 'Hugging Face', 'https://huggingface.co/learn/llm-course')] },
    { id: 'ia-agentes', titulo: 'Agentes y datos propios', desc: 'Herramientas, memoria y buscar en tus documentos.', req: ['ia-api'], xp: 100,
      cursos: [CURSO('Cursos de agentes y RAG', 'DeepLearning.AI', 'https://www.deeplearning.ai/short-courses/', 'Buscá «agents» o «RAG» en la lista')] }
  ] },
  { id: 'bq', nombre: 'BigQuery', modo: 'guia', tema: 'SQL a escala', nodos: [
    { id: 'bq-base', titulo: 'Tu primer BigQuery', desc: 'Consultar datasets públicos sin poner tarjeta.', req: ['sql-resumir'], xp: 60,
      cursos: [CURSO('BigQuery sandbox', 'Google Cloud', 'https://cloud.google.com/bigquery/docs/sandbox', 'Gratis y sin tarjeta'), CURSO('Consultar un dataset público', 'Google Cloud', 'https://cloud.google.com/bigquery/docs/quickstarts/query-public-dataset-console')] },
    { id: 'bq-pro', titulo: 'BigQuery en serio', desc: 'Particiones, costos y consultas eficientes.', req: ['bq-base', 'sql-pro'], xp: 80,
      cursos: [CURSO('Cloud Skills Boost', 'Google Cloud', 'https://www.cloudskillsboost.google/', 'Parte del catálogo es gratis')] }
  ] },
  { id: 'bd', nombre: 'Big data', modo: 'guia', tema: 'Datos que no entran en una planilla', nodos: [
    { id: 'bd-base', titulo: 'Cómo se procesa lo enorme', desc: 'Spark, procesamiento distribuido y por qué existe.', req: ['bq-base'], xp: 80,
      cursos: [CURSO('Quick Start', 'Apache Spark', 'https://spark.apache.org/docs/latest/quick-start.html')] },
    { id: 'bd-pipe', titulo: 'Pipelines de datos', desc: 'Mover y transformar datos de punta a punta.', req: ['bd-base', 'py-datos'], xp: 100,
      cursos: [CURSO('Data Engineering Zoomcamp', 'DataTalks.Club', 'https://github.com/DataTalksClub/data-engineering-zoomcamp', 'Curso completo y gratuito')] }
  ] }
];
var Arbol = (function () {
  function nodos() { var o = []; RAMAS.forEach(function (r) { r.nodos.forEach(function (n) { n.rama = r.id; n.modo = r.modo; o.push(n); }); }); return o; }
  function porId(id) { return nodos().filter(function (n) { return n.id === id; })[0]; }
  /** ¿Terminado? Jugable: todas las misiones de sus niveles. Guía: marcado a mano (clave n:<id> en hechas). */
  function hecho(n, st, misiones) {
    if (n.modo === 'jugable') return n.niveles.every(function (nv) { return misiones.filter(function (m) { return m.nivel === nv; }).every(function (m) { return st.hechas[m.id]; }); });
    return !!st.hechas['n:' + n.id];
  }
  /** 'hecho' | 'abierto' | 'bloqueado'. Abierto = todos sus requisitos están hechos. */
  function estado(n, st, misiones) {
    if (hecho(n, st, misiones)) return 'hecho';
    return n.req.every(function (r) { return hecho(porId(r), st, misiones); }) ? 'abierto' : 'bloqueado';
  }
  function faltan(n, st, misiones) { return n.req.filter(function (r) { return !hecho(porId(r), st, misiones); }).map(function (r) { return porId(r).titulo; }); }
  function totalHechos(st, misiones) { return nodos().filter(function (n) { return hecho(n, st, misiones); }).length; }
  return { nodos: nodos, porId: porId, hecho: hecho, estado: estado, faltan: faltan, totalHechos: totalHechos };
})();
if (typeof module !== 'undefined') module.exports = { RAMAS: RAMAS, Arbol: Arbol };
