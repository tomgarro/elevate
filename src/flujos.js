/* Elevate · rama n8n (Automatización con IA) · motor de flujos simulado + misiones. Lógica pura (se prueba en Node).
   n8n no corre dentro de la PWA: acá se simula lo justo (items, expresiones {{ $json.campo }}, Filter, Edit Fields, Claude…)
   para practicar sin internet ni instalar nada. Tipos de misión: elegir · ordenar (armar el flujo) · completar (huecos ___ en la configuración). */
var FL = (function () {
  var FORM = [
    { nombre: 'Lucía', email: 'lucia.paz@gmail.com', mensaje: 'Hola, ¿hacen envíos a Córdoba?' },
    { nombre: 'Martín', email: 'martin.r@hotmail.com', mensaje: 'Pedí hace 10 días y todavía no llegó nada. Estoy bastante enojado.' },
    { nombre: 'Sofía', email: 'compras@estudiosur.com.ar', mensaje: 'Quiero 20 unidades para la oficina. ¿Tienen precio por mayor?' }
  ];
  var CLIMA = { ciudad: 'Buenos Aires', maxima: 31, minima: 22, estado: 'soleado' };
  var LUNES = { fecha: '2026-12-14', hora: '09:00', dia: 'lunes' };
  /* Respuestas de ejemplo de Claude (sin internet): dependen de qué dato le llega en el prompt y de qué le pedís. */
  var CL = {
    clasificar: ['CONSULTA', 'QUEJA', 'VENTA'],
    resumir: ['Pregunta si hacen envíos a Córdoba.', 'Su pedido lleva 10 días sin llegar y está enojado.', 'Quiere comprar 20 unidades al por mayor.'],
    saludar: ['¡Hola, Lucía! Gracias por escribirnos.', '¡Hola, Martín! Gracias por escribirnos.', '¡Hola, Sofía! Gracias por escribirnos.']
  };
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function claude(prompt) {
    var p = prompt.toLowerCase(), iM = -1, iN = -1;
    FORM.forEach(function (f, i) { if (prompt.indexOf(f.mensaje) >= 0) iM = i; if (new RegExp('\\b' + f.nombre + '\\b').test(prompt)) iN = i; });
    var tarea = /clasific|categor/.test(p) ? 'clasificar' : /resum/.test(p) ? 'resumir' : /salud/.test(p) ? 'saludar' : '';
    if (tarea === 'saludar') return iN >= 0 ? CL.saludar[iN] : '¡Hola! Gracias por escribirnos. (No sé tu nombre: nadie me lo pasó.)';
    if (tarea) return iM >= 0 ? CL[tarea][iM] : 'No veo ningún mensaje para ' + (tarea === 'clasificar' ? 'clasificar' : 'resumir') + '. Solo me llegó la instrucción' + (iN >= 0 ? ' y un nombre' : '') + '.';
    return 'Semana nueva: un paso chico por día alcanza.';
  }

  /* ── Expresiones: {{ $json.campo }} y {{ $json.a.b }}. Otra cosa = error amable. ── */
  function valor(expr, item) {
    var m = expr.trim().match(/^\$json((?:\.[A-Za-z_À-ſ][\wÀ-ſ]*)+)$/);
    if (!m) { var e = new Error('expr'); e.expr = expr.trim(); throw e; }
    var v = item; m[1].split('.').slice(1).forEach(function (k) { v = v == null ? undefined : v[k]; });
    return v;
  }
  function evaluar(txt, item, nodo, avisos) {
    function uno(e) { var v = valor(e, item); if (v === undefined) avisos.push({ nodo: nodo.nombre, expr: e.trim(), campos: Object.keys(item || {}) }); return v; }
    var solo = String(txt).match(/^\s*\{\{([^}]*)\}\}\s*$/);
    if (solo) { var v = uno(solo[1]); return v === undefined ? '' : v; }
    return String(txt).replace(/\{\{([^}]*)\}\}/g, function (t, e) { var v = uno(e); return v == null ? '' : String(v); });
  }
  function cfg(n, k) { for (var i = 0; i < n.cfg.length; i++) if (n.cfg[i][0] === k) return n.cfg[i][1]; return ''; }
  function cumple(a, op, b) {
    if (op === 'contiene') return String(a).indexOf(b) >= 0;
    if (op === 'es mayor que') return Number(a) > Number(b);
    return String(a) === String(b);
  }
  function plural(n, s, p) { return n + ' ' + (n === 1 ? s : p); }

  /* ── Tipos de nodo ── */
  var TIPOS = {
    form: { tipo: 'On form submission', ico: 'form', disparador: true, run: function () { var it = copia(FORM); return { items: it, nota: 'Llegaron ' + plural(it.length, 'respuesta', 'respuestas') + ' del formulario: ' + plural(it.length, 'item', 'items') + ', uno por persona.' }; } },
    schedule: { tipo: 'Schedule Trigger', ico: 'reloj', disparador: true, run: function (x, n) { return { items: [copia(LUNES)], nota: 'Se despertó solo (' + cfg(n, 'Cuándo') + ') con 1 item: la fecha y la hora.' }; } },
    http: { tipo: 'HTTP Request', ico: 'web', run: function (items) { return { items: items.map(function () { return copia(CLIMA); }), nota: 'Le pidió el clima a una API y volvió la respuesta: ciudad, maxima, minima y estado.' }; } },
    set: { tipo: 'Edit Fields (Set)', ico: 'lapiz', run: function (items, n, av) {
      var out = items.map(function (it) { var o = {}; n.cfg.forEach(function (c) { o[c[0]] = evaluar(c[1], it, n, av); }); return o; });
      return { items: out, nota: 'Armó cada item de nuevo, solo con ' + n.cfg.map(function (c) { return c[0]; }).join(' y ') + '.' }; } },
    filter: { tipo: 'Filter', ico: 'embudo', run: function (items, n, av) {
      var out = items.filter(function (it) { return cumple(evaluar(cfg(n, 'Valor'), it, n, av), cfg(n, 'Condición'), cfg(n, 'Comparar con')); });
      return { items: out, nota: 'Dejó pasar ' + out.length + ' de ' + plural(items.length, 'item', 'items') + '; el resto quedó afuera.' }; } },
    claude: { tipo: 'Anthropic · Message a model', ico: 'ia', run: function (items, n, av) {
      var out = items.map(function (it) { return { respuesta: claude(String(evaluar(cfg(n, 'Prompt'), it, n, av))) }; });
      return { items: out, nota: 'Le mandó ' + plural(out.length, 'prompt', 'prompts') + ' a Claude (uno por item) y guardó cada contestación en «respuesta».' }; } },
    gmail: { tipo: 'Gmail · Send a message', ico: 'mail', run: function (items, n, av) {
      var out = items.map(function (it) { return { para: evaluar(cfg(n, 'Para'), it, n, av), asunto: evaluar(cfg(n, 'Asunto'), it, n, av), mensaje: evaluar(cfg(n, 'Mensaje'), it, n, av) }; });
      return { items: out, nota: 'Mandó ' + plural(out.length, 'mail', 'mails') + (out.length ? ': a ' + out.map(function (o) { return o.para || '(nadie)'; }).join(', ') : '') + '.' }; } },
    slack: { tipo: 'Slack · Send a message', ico: 'chat', run: function (items, n, av) {
      var out = items.map(function (it) { return { canal: cfg(n, 'Canal'), texto: evaluar(cfg(n, 'Texto'), it, n, av) }; });
      return { items: out, nota: 'Publicó ' + plural(out.length, 'mensaje', 'mensajes') + ' en ' + cfg(n, 'Canal') + '.' }; } },
    telegram: { tipo: 'Telegram · Send a message', ico: 'chat', run: function (items, n, av) {
      var out = items.map(function (it) { return { texto: evaluar(cfg(n, 'Texto'), it, n, av) }; });
      return { items: out, nota: 'Te mandó ' + plural(out.length, 'mensaje', 'mensajes') + ' a Telegram.' }; } },
    sheets: { tipo: 'Google Sheets · Append row', ico: 'planilla', run: function (items, n, av) {
      var out = items.map(function (it) { var o = {}; n.cfg.forEach(function (c) { if (/^Columna /.test(c[0])) o[c[0].slice(8)] = evaluar(c[1], it, n, av); }); return o; });
      return { items: out, nota: 'Agregó ' + plural(out.length, 'fila', 'filas') + ' a la planilla.' }; } },
    sheetsDel: { tipo: 'Google Sheets · Delete rows', ico: 'tacho', run: function () { return { items: [], nota: 'Borró filas de una planilla.' }; } }
  };
  function N(k, t, nombre, conf) { return { k: k, t: t, nombre: nombre, cfg: conf || [] }; }

  /** Corre un flujo (lista de nodos) y devuelve la traza nodo por nodo. Tira error con .expr si una expresión no se entiende. */
  function correr(flujo) {
    var items = [], traza = [], avisos = [];
    flujo.forEach(function (n) {
      var T = TIPOS[n.t], entra = items, r = T.run(items, n, avisos);
      items = r.items; traza.push({ nodo: n, entra: entra, sale: items, nota: r.nota });
    });
    return { items: items, traza: traza, avisos: avisos };
  }
  /** Rellena los ___ de la configuración (en orden) con lo que escribiste. Si escribiste «$json.email» entero, se acepta igual. */
  function rellenar(flujo, valores) {
    var i = 0, f = copia(flujo);
    f.forEach(function (n) { n.cfg.forEach(function (c) {
      c[1] = c[1].replace(/(\$json\.)?___/g, function (t, pre) { var v = String((valores || [])[i++] || '').trim(); if (pre) v = v.replace(/^\{\{\s*|\s*\}\}$/g, '').replace(/^\$json\./, ''); return (pre || '') + v; });
    }); });
    return f;
  }
  function huecos(flujo) { var n = 0; flujo.forEach(function (x) { x.cfg.forEach(function (c) { n += (c[1].match(/___/g) || []).length; }); }); return n; }
  function igual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /** Corrige una misión «completar»: corre tu flujo y el de la solución y compara nodo por nodo. */
  function corregir(m, valores) {
    var r, e = correr(rellenar(m.flujo, m.sol));
    try { r = correr(rellenar(m.flujo, valores)); }
    catch (x) { return { ok: false, error: true, msg: 'No entiendo la expresión {{ ' + (x.expr || '') + ' }}. Adentro de las llaves va $json, un punto y el nombre de un campo, sin espacios.' }; }
    for (var i = 0; i < e.traza.length; i++) {
      var tu = r.traza[i], ok = e.traza[i], n = tu.nodo;
      if (igual(tu.sale, ok.sale)) continue;
      var av = r.avisos.filter(function (a) { return a.nodo === n.nombre; })[0];
      if (av) {
        var cerca = av.campos.filter(function (c) { return ('$json.' + c).toLowerCase() === av.expr.toLowerCase(); })[0];
        return { ok: false, r: r, i: i, msg: 'En «' + n.nombre + '», {{ ' + av.expr + ' }} quedó vacío: a ese nodo le llegan ' + av.campos.join(', ') + '.' + (cerca ? ' Ojo con las mayúsculas: n8n las distingue (el campo es «' + cerca + '»).' : '') };
      }
      if (n.t === 'claude' && /^No veo/.test((tu.sale[0] || {}).respuesta || '')) return { ok: false, r: r, i: i, msg: 'Claude no recibió nada para leer: mirá qué dato le estás pasando en el prompt.' };
      if (tu.sale.length !== ok.sale.length) return { ok: false, r: r, i: i, msg: 'Del nodo «' + n.nombre + '» salen ' + plural(tu.sale.length, 'item', 'items') + ' y la misión espera ' + ok.sale.length + '.' + (n.t === 'filter' ? ' Mirá qué valores le llegan y compará letra por letra (mayúsculas incluidas).' : '') };
      return { ok: false, r: r, i: i, msg: 'El nodo «' + n.nombre + '» corre, pero no da lo que pide la misión. Tocalo abajo y mirá qué sale.' };
    }
    return { ok: true, r: r };
  }
  /** Corrige una misión «ordenar». Devuelve {ok, msg, bucle}. */
  function corregirOrden(m, orden) {
    var pz = {}; m.piezas.forEach(function (p) { pz[p.k] = p; });
    if (orden.length < m.sol.length) return { ok: false, msg: 'Al flujo le ' + (m.sol.length - orden.length === 1 ? 'falta 1 nodo' : 'faltan ' + (m.sol.length - orden.length) + ' nodos') + '.' };
    var sobra = orden.filter(function (k) { return m.sol.indexOf(k) < 0; })[0];
    var bucle = orden.length > 1 && TIPOS[pz[orden[orden.length - 1]].t].disparador;
    if (sobra) return { ok: false, bucle: bucle, msg: (m.porque && m.porque[sobra]) || 'Hay una pieza que sobra.' };
    if (!TIPOS[pz[orden[0]].t].disparador) return { ok: false, bucle: bucle, msg: 'Un flujo siempre arranca con un disparador: el nodo que dice «cuándo». ¿Cuál de las piezas es el «cuándo»?' };
    if (!igual(orden, m.sol)) return { ok: false, bucle: bucle, msg: 'Están las piezas correctas, pero en otro orden. Pensalo de atrás para adelante: ¿qué dato necesita el último nodo y quién se lo da?' };
    return { ok: true, r: correr(m.sol.map(function (k) { return pz[k]; })) };
  }
  return { TIPOS: TIPOS, N: N, correr: correr, rellenar: rellenar, huecos: huecos, corregir: corregir, corregirOrden: corregirOrden, claude: claude, FORM: FORM };
})();

var NIVELES_F = [
  { n: 101, nombre: 'Cuando pasa algo, hacé algo', tema: 'disparador → acción · expresiones {{ $json }}', dif: 2 },
  { n: 102, nombre: 'Sumale Claude', tema: 'disparador → IA → acción · prompts con datos', dif: 4 },
  { n: 103, nombre: 'Decidir y mapear', tema: 'Filter, If, pasar datos a una planilla', dif: 6 }
];
var FLUJOS = (function () {
  var N = FL.N;
  var form = function () { return N('form', 'form', 'Formulario de contacto'); };
  var PROMPT_CLASIF = 'Clasificá este mensaje de un cliente como CONSULTA, QUEJA o VENTA. Respondé solo la palabra.\n\nMensaje: ';
  return [
    /* ── 101 · Cuando pasa algo, hacé algo ── */
    { id: 'f01', nivel: 101, tipo: 'elegir', titulo: 'La primera ficha del dominó',
      historia: 'Tenés un formulario de contacto en una web. Cada vez que alguien lo llena, querés que le llegue un mail de respuesta. En n8n eso se arma uniendo nodos. <b>¿Con qué nodo arranca el flujo?</b>',
      idea: 'n8n es una herramienta para <b>automatizar</b> uniendo cajitas, casi sin programar. Cada cajita es un <b>nodo</b> y la cadena entera es un <b>flujo</b> (workflow). Es una fila de dominó: el primero es el <b>disparador</b> («cuando pasa algo…») y los que siguen son <b>acciones</b> («…hacé esto»). Cada nodo recibe datos del anterior, hace su parte y los pasa.',
      ejemplo: { flujo: [form(), N('m', 'gmail', 'Responder', [['Para', '{{ $json.email }}'], ['Asunto', 'Recibimos tu mensaje'], ['Mensaje', 'Hola {{ $json.nombre }}, te contestamos en el día.']])], t: 'Tocá cada nodo para ver qué datos salen de él' },
      aprende: 'Todo flujo empieza con <b>un disparador</b>: un formulario que se envía, un horario (todos los lunes a las 9), un mail que llega, un webhook. Sin disparador nadie le avisa al flujo que tiene que correr.',
      opciones: ['Gmail · Send a message', 'On form submission', 'Edit Fields (Set)'], ok: 1,
      porque: ['Ese nodo manda el mail, pero ¿a quién y cuándo? Todavía no pasó nada que lo dispare.', '', 'Edit Fields acomoda datos que ya existen. Al principio del flujo todavía no hay ningún dato.'],
      explica: 'El disparador es la puerta de entrada: cada vez que alguien manda el formulario, n8n arranca el flujo con esas respuestas como datos.',
      pistas: ['Pensá en la frase «cuando pasa algo, hacé algo». ¿Cuál de las tres es el «cuando pasa algo»?'] },
    { id: 'f02', nivel: 101, tipo: 'ordenar', titulo: 'El parte del lunes',
      historia: 'Querés que todos los lunes a las 9 te llegue a Telegram el clima de Buenos Aires, para decidir si vas a la oficina en bici. <b>Armá el flujo</b> con estas piezas.',
      idea: 'Cada nodo necesita algo que le da el anterior. Para ordenar un flujo preguntate de atrás para adelante: ¿qué necesita el último? ¿quién se lo da?',
      ejemplo: { flujo: [N('s', 'schedule', 'Viernes 18:00', [['Cuándo', 'viernes 18:00']]), N('t', 'telegram', 'Avisarme', [['Texto', 'Fin de semana. Cerrá la compu.']])], t: 'Un horario dispara y Telegram avisa' },
      aprende: 'Un <b>Schedule Trigger</b> dispara por horario. Un <b>HTTP Request</b> le pide datos a una <b>API</b> (una web hecha para programas, no para personas) y trae la respuesta para los nodos que siguen.',
      piezas: [N('t', 'telegram', 'Mandarme el clima', [['Texto', 'Hoy: {{ $json.estado }}, máxima de {{ $json.maxima }}°']]), N('h', 'http', 'Pedir el clima', [['URL', 'https://api.clima.ejemplo/buenos-aires']]), N('s', 'schedule', 'Lunes 9:00', [['Cuándo', 'lunes 9:00']])],
      sol: ['s', 'h', 't'],
      explica: 'El horario despierta al flujo, el HTTP Request trae el clima y Telegram usa esos datos. Mirá el texto de Telegram: {{ $json.maxima }} es la máxima que trajo el nodo anterior.',
      pistas: ['El mensaje de Telegram usa la máxima y el estado del cielo. ¿Qué nodo trae esos datos?', 'Primero el horario, después lo que trae datos, al final lo que avisa.'] },
    { id: 'f03', nivel: 101, tipo: 'completar', titulo: 'Que le llegue a quien escribió',
      historia: 'Tu flujo de contacto ya manda el mail de respuesta, pero el campo «Para» quedó a medias. Completalo para que cada mail le llegue <b>a la persona que llenó el formulario</b>.',
      idea: 'Los datos viajan en <b>items</b>: uno por cada respuesta del formulario. Para usar un dato dentro de un nodo se escribe una <b>expresión</b> entre llaves dobles: <code>{{ $json.campo }}</code>. <code>$json</code> es «el item que me llegó» y lo que va después del punto es el nombre del campo.',
      ejemplo: { flujo: [form(), N('e', 'set', 'Armar saludo', [['saludo', 'Hola, {{ $json.nombre }}']])], t: 'Edit Fields arma un saludo con el nombre de cada item' },
      aprende: 'Arriba de cada nodo ves qué campos le llegan (en n8n es el panel <b>Input</b>, y hasta los podés arrastrar). Tocá un campo para usarlo. Ojo: n8n distingue mayúsculas de minúsculas.',
      flujo: [form(), N('m', 'gmail', 'Responder', [['Para', '{{ $json.___ }}'], ['Asunto', 'Recibimos tu mensaje'], ['Mensaje', 'Hola {{ $json.nombre }}, te contestamos en el día.']])],
      sol: ['email'],
      explica: 'n8n corrió el nodo Gmail tres veces, una por item. En cada vuelta la expresión valía el mail de esa persona: por eso tres mails distintos con una sola configuración.',
      pistas: ['Mirá qué campos le llegan al nodo Gmail. ¿Cuál tiene la dirección?', 'Es el campo que tiene una @ adentro.'] },
    { id: 'f04', nivel: 101, tipo: 'completar', jefe: true, titulo: 'Respuesta automática de verdad',
      historia: 'Un mail genérico queda frío. Configurá el nodo para que a cada persona le llegue un mail <b>a su dirección</b>, con <b>su nombre</b> en el asunto y <b>lo que escribió</b> citado en el cuerpo.',
      idea: 'Un mismo campo puede mezclar texto fijo y expresiones: <code>Hola, {{ $json.nombre }}</code>. El texto fijo es igual para todos; la expresión cambia en cada item.',
      ejemplo: { flujo: [form(), N('e', 'set', 'Ficha', [['ficha', 'Contacto: {{ $json.nombre }}']])], t: 'Texto fijo + expresión, item por item' },
      aprende: 'Es lo mismo que «combinar correspondencia» en Word, pero corre solo, cada vez que alguien escribe.',
      flujo: [form(), N('m', 'gmail', 'Responder', [['Para', '{{ $json.___ }}'], ['Asunto', 'Gracias por escribir, {{ $json.___ }}'], ['Mensaje', 'Recibimos esto: «{{ $json.___ }}». Te contestamos en el día.']])],
      sol: ['email', 'nombre', 'mensaje'],
      explica: 'Tres huecos, tres campos, tres mails personalizados. Esto ya es una automatización que una pyme usaría mañana.',
      pistas: ['Cada hueco usa un campo distinto de los que le llegan al nodo.', 'Dirección, nombre y lo que escribió: en ese orden.'] },

    /* ── 102 · Sumale Claude ── */
    { id: 'f05', nivel: 102, tipo: 'elegir', titulo: 'Qué hace Claude en un flujo',
      historia: 'Te llegan decenas de mensajes por día y leerlos te come la mañana. Querés que una IA los lea por vos. En un flujo de n8n, <b>¿qué hace el nodo de Claude?</b>',
      idea: 'El nodo de <b>Anthropic</b> (Claude) es uno más de la cadena: recibe un texto armado con expresiones (el <b>prompt</b>), se lo manda al modelo y devuelve su contestación como un campo nuevo. Así una IA puede clasificar, resumir o redactar en medio de cualquier automatización.',
      ejemplo: { flujo: [form(), N('c', 'claude', 'Resumir', [['Prompt', 'Resumí en una línea este mensaje: {{ $json.mensaje }}']])], t: 'Claude resumió cada mensaje' },
      aprende: 'En n8n real cargás una vez tu clave de API de Anthropic como <b>credencial</b>. Acá las respuestas de Claude son de ejemplo, para practicar sin internet ni costo. En n8n real el campo de salida tiene otro nombre, pero la idea es la misma.',
      opciones: ['Lee todos los mails de tu casilla por su cuenta', 'Recibe el texto que le pasás en el prompt y devuelve una respuesta', 'Decide solo qué nodos van después'], ok: 1,
      porque: ['Claude no ve nada que no le pases: solo lee lo que pongas en el prompt.', '', 'El orden de los nodos lo decidís vos al armar el flujo. Que una IA elija sus propias herramientas es un agente, y eso viene más adelante.'],
      explica: 'Claude es un nodo como cualquier otro: entra texto, sale texto. La gracia está en qué le pasás en el prompt.',
      pistas: ['Pensá en Claude como alguien muy capaz al que solo le llega lo que vos le mandás.'] },
    { id: 'f06', nivel: 102, tipo: 'completar', titulo: 'Que lea lo que importa',
      historia: 'Querés que Claude clasifique cada mensaje del formulario como CONSULTA, QUEJA o VENTA. La instrucción ya está escrita, pero falta decirle <b>qué tiene que leer</b>.',
      idea: 'Un prompt en n8n es <b>texto fijo + expresiones</b>. El texto fijo es la instrucción (igual para todos); la expresión mete el dato de cada item. Sin el dato, Claude recibe la instrucción sola y no tiene nada que hacer.',
      ejemplo: { flujo: [form(), N('c', 'claude', 'Saludar', [['Prompt', 'Saludá a esta persona por su nombre: {{ $json.nombre }}']])], t: 'Instrucción fija + el nombre de cada item' },
      aprende: 'Una buena costumbre: separá la instrucción del dato con un salto de línea y una etiqueta («Mensaje:»). A Claude le queda claro qué es orden y qué es material.',
      flujo: [form(), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.___ }}']])],
      sol: ['mensaje'],
      explica: 'Claude recibió tres prompts distintos: la misma instrucción con el mensaje de cada persona. Por eso volvieron tres clasificaciones distintas.',
      pistas: ['¿Qué campo tiene el texto que escribió la persona?', 'No es el nombre ni el mail.'] },
    { id: 'f07', nivel: 102, tipo: 'ordenar', titulo: 'Avisar al equipo',
      historia: 'Claude ya clasifica. Ahora querés que cada mensaje clasificado aparezca en el canal de Slack del equipo apenas alguien escribe. <b>Armá el flujo.</b>',
      idea: 'Casi todos los flujos con IA siguen el mismo patrón: <b>disparador → IA → acción</b>. Algo pasa, la IA lo entiende y otro nodo hace algo con eso.',
      ejemplo: { flujo: [N('s', 'schedule', 'Lunes 9:00', [['Cuándo', 'lunes 9:00']]), N('c', 'claude', 'Frase', [['Prompt', 'Escribí una frase corta para arrancar la semana.']]), N('t', 'telegram', 'Mandármela', [['Texto', '{{ $json.respuesta }}']])], t: 'Horario → Claude → Telegram' },
      aprende: 'Fijate el último nodo del ejemplo: usa <code>{{ $json.respuesta }}</code>, lo que devolvió Claude. Cada nodo trabaja con lo que le dio el anterior.',
      piezas: [N('k', 'slack', 'Avisar en #clientes', [['Canal', '#clientes'], ['Texto', 'Nuevo mensaje: {{ $json.respuesta }}']]), form(), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.mensaje }}']])],
      sol: ['form', 'c', 'k'],
      explica: 'Disparador → IA → acción. Con este molde ya podés pensar decenas de automatizaciones: mails que se responden solos, tickets que se ordenan, reseñas que se resumen.',
      pistas: ['El patrón es disparador → IA → acción.'] },
    { id: 'f08', nivel: 102, tipo: 'completar', jefe: true, titulo: 'Cada nodo ve otra cosa',
      historia: 'Flujo completo: formulario → Claude → Slack. Faltan dos datos: qué lee Claude y qué publica Slack. Ojo: <b>a cada nodo le llegan datos distintos</b>.',
      idea: '<code>$json</code> no es «todos los datos del flujo»: es <b>lo que me dio el nodo anterior</b>. A Claude le llega el formulario; a Slack le llega lo que devolvió Claude.',
      ejemplo: { flujo: [form(), N('c', 'claude', 'Resumir', [['Prompt', 'Resumí en una línea: {{ $json.mensaje }}']]), N('e', 'set', 'Ver qué llega', [['llega', 'Después de Claude hay: {{ $json.respuesta }}']])], t: 'Después de Claude, el item cambió por completo' },
      aprende: 'Tocá cada nodo del ejemplo y mirá cómo cambia lo que sale. Para traer un dato de más atrás n8n tiene <code>$(\'Nombre del nodo\')</code>; eso viene más adelante.',
      flujo: [form(), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.___ }}']]), N('k', 'slack', 'Avisar en #clientes', [['Canal', '#clientes'], ['Texto', 'Nuevo mensaje: {{ $json.___ }}']])],
      sol: ['mensaje', 'respuesta'],
      explica: 'Esto es lo que más confunde al empezar con n8n y ya lo tenés: cada nodo ve solo lo que le pasó el anterior.',
      pistas: ['Mirá arriba de cada nodo qué campos le llegan: no son los mismos.', 'A Slack solo le llega un campo.'] },

    /* ── 103 · Decidir y mapear ── */
    { id: 'f09', nivel: 103, tipo: 'elegir', titulo: 'Colador o desvío',
      historia: 'Las quejas tienen que llegarle al gerente por mail, y <b>todo lo demás</b> se guarda en una planilla. El flujo tiene que abrirse en dos caminos. <b>¿Qué nodo usás?</b>',
      idea: '<b>Filter</b> es un colador: lo que cumple la condición sigue y lo demás se descarta. <b>If</b> es un desvío: lo que cumple sale por <b>true</b>, lo demás por <b>false</b>, y cada salida sigue su propio camino.',
      ejemplo: { flujo: [form(), N('f', 'filter', 'Solo Gmail', [['Valor', '{{ $json.email }}'], ['Condición', 'contiene'], ['Comparar con', 'gmail']])], t: 'Filter: pasa solo quien usa Gmail' },
      aprende: 'Las dos se configuran igual: un valor, una condición (es igual a, contiene, es mayor que…) y con qué comparar. Cambia qué pasa con lo que no cumple.',
      opciones: ['Filter', 'If', 'Edit Fields (Set)'], ok: 1,
      porque: ['Filter deja pasar lo que cumple y tira el resto. Acá el resto no se tira: va a la planilla.', '', 'Edit Fields cambia los datos de cada item, no decide caminos.'],
      explica: 'Dos caminos = If. Un solo camino y descartar el resto = Filter.',
      pistas: ['¿Qué pasa con los mensajes que no son quejas? ¿Se tiran o van a otro lado?'] },
    { id: 'f10', nivel: 103, tipo: 'completar', titulo: 'Solo las quejas',
      historia: 'Al gerente le tienen que llegar <b>solo las quejas</b>. Claude ya clasifica; configurá el Filter para que pasen nada más esas.',
      idea: 'Un filtro compara un <b>valor</b> (casi siempre una expresión) con algo <b>fijo</b>. n8n compara letra por letra: «hola» y «Hola» son distintos.',
      ejemplo: { flujo: [form(), N('f', 'filter', 'Solo Gmail', [['Valor', '{{ $json.email }}'], ['Condición', 'contiene'], ['Comparar con', 'gmail']])], t: 'Valor: una expresión. Comparar con: texto fijo' },
      aprende: 'En «Comparar con» va el texto tal cual, sin llaves ni comillas.',
      flujo: [form(), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.mensaje }}']]), N('f', 'filter', 'Solo quejas', [['Valor', '{{ $json.___ }}'], ['Condición', 'es igual a'], ['Comparar con', '___']]), N('m', 'gmail', 'Avisar al gerente', [['Para', 'gerencia@tutienda.com'], ['Asunto', 'Queja nueva'], ['Mensaje', 'Llegó una {{ $json.respuesta }}. Revisá el formulario.']])],
      sol: ['respuesta', 'QUEJA'],
      explica: 'De tres mensajes, uno solo llegó al gerente. Filtrar antes de avisar es lo que hace que una automatización ayude en vez de llenar la casilla de ruido.',
      pistas: ['El valor a revisar es lo que contestó Claude.', 'Claude contesta con una sola palabra, en mayúsculas.'] },
    { id: 'f11', nivel: 103, tipo: 'completar', titulo: 'A la planilla',
      historia: 'Querés guardar cada contacto en una planilla de Google Sheets que tiene las columnas <b>cliente</b> y <b>correo</b>. Decile al nodo qué dato va en cada columna.',
      idea: 'Gran parte del trabajo de integración es <b>mapear</b>: decir qué dato de un sistema va en qué columna del otro. Los nombres casi nunca coinciden (acá «cliente» no se llama igual en el formulario).',
      ejemplo: { flujo: [N('s', 'schedule', 'Lunes 9:00', [['Cuándo', 'lunes 9:00']]), N('h', 'http', 'Pedir el clima', [['URL', 'https://api.clima.ejemplo/buenos-aires']]), N('e', 'set', 'Mapear', [['temp', '{{ $json.maxima }}'], ['cielo', '{{ $json.estado }}']])], t: 'Mapear: cada dato a su lugar, con el nombre que quieras' },
      aprende: 'Es lo que hacés con un BUSCARV o al copiar columnas entre planillas, pero automático y cada vez que llega algo.',
      flujo: [form(), N('g', 'sheets', 'Guardar contacto', [['Columna cliente', '{{ $json.___ }}'], ['Columna correo', '{{ $json.___ }}']])],
      sol: ['nombre', 'email'],
      explica: 'Tres filas nuevas en la planilla, con cada dato en su columna, sin copiar y pegar nada.',
      pistas: ['«cliente» es quién escribió; «correo», adónde contestarle.'] },
    { id: 'f12', nivel: 103, tipo: 'ordenar', jefe: true, titulo: 'Central de quejas',
      historia: 'El flujo final: cuando alguien escribe, Claude clasifica, pasan solo las quejas y al gerente le llega un mail. Hay <b>piezas que sobran</b>.',
      idea: 'Disparador → IA → decisión → acción. Esta columna vertebral aparece en muchísimas automatizaciones con IA de empresas reales.',
      ejemplo: { flujo: [form(), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.mensaje }}']]), N('f', 'filter', 'Solo ventas', [['Valor', '{{ $json.respuesta }}'], ['Condición', 'es igual a'], ['Comparar con', 'VENTA']])], t: 'El mismo molde, filtrando ventas' },
      aprende: 'Antes de armar un flujo, decilo en voz alta en una frase: «cuando X, que la IA haga Y, y si pasa Z, avisá a W». Cada parte es un nodo.',
      piezas: [N('m', 'gmail', 'Avisar al gerente', [['Para', 'gerencia@tutienda.com'], ['Asunto', 'Queja nueva'], ['Mensaje', 'Llegó una {{ $json.respuesta }}.']]), N('d', 'sheetsDel', 'Borrar filas', [['Planilla', 'Contactos']]), N('c', 'claude', 'Clasificar', [['Prompt', PROMPT_CLASIF + '{{ $json.mensaje }}']]), N('f', 'filter', 'Solo quejas', [['Valor', '{{ $json.respuesta }}'], ['Condición', 'es igual a'], ['Comparar con', 'QUEJA']]), form(), N('s', 'schedule', 'Todos los días 8:00', [['Cuándo', 'todos los días 8:00']])],
      sol: ['form', 'c', 'f', 'm'],
      porque: { d: 'Borrar filas de una planilla no tiene nada que ver con avisar quejas: esa pieza sobra.', s: 'Este flujo arranca cuando alguien escribe, no a una hora fija: el reloj sobra.' },
      explica: 'Armaste un flujo con IA de punta a punta. Así se ve el trabajo de un AI Automation junior: entender el proceso y traducirlo a nodos.',
      pistas: ['Dos piezas sobran: una no arranca cuando alguien escribe y la otra no avisa a nadie.', 'Disparador → IA → decisión → acción.'] }
  ];
})();
FLUJOS.forEach(function (m) { m.dif = NIVELES_F.filter(function (n) { return n.n === m.nivel; })[0].dif; if (m.piezas) m.piezas.forEach(function (p) { if (p.k === undefined) p.k = p.t; }); });
if (typeof module !== 'undefined') module.exports = { FL: FL, FLUJOS: FLUJOS, NIVELES_F: NIVELES_F };
