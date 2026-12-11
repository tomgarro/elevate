"""Genera index.html (un solo archivo, anda sin internet) desde src/.  Uso:  python3 build.py
Mete adentro: el motor SQLite (vendor/sql-wasm.*), la base data/botin.db comprimida, las misiones (SQL y n8n) y el motor de juego."""
import base64, gzip, os, re

AQUI = os.path.dirname(os.path.abspath(__file__))
VERSION = '2.7.0'
PUSH_URL = 'https://elevate-push.tomas-garro-95.workers.dev'   # https://elevate-push.TU-USUARIO.workers.dev  (vacío = avisos sin conectar)

def leer(*p, modo='r'):
    with open(os.path.join(AQUI, *p), modo) as f:
        return f.read()

def main():
    db = os.path.join(AQUI, 'data', 'botin.db')
    if not os.path.exists(db):
        import runpy; runpy.run_path(os.path.join(AQUI, 'tools', 'make_db.py'), run_name='__main__')
    html = leer('src', 'app.html')
    # Marca y tipografía: se leen de brand/ y fonts/ (cambiar el logo = reemplazar los SVG, ver docs/MARCA.md)
    logo = leer('brand', 'logo.svg').strip().replace('\n', '')
    logo_ch = leer('brand', 'logo-small.svg').strip().replace('\n', '')
    faces = ''
    for fam, arch, peso in [('Google Sans', 'google-sans-400', 400), ('Google Sans', 'google-sans-500', 500), ('Google Sans', 'google-sans-700', 700), ('Google Sans Code', 'google-sans-code-400', 400), ('Google Sans Code', 'google-sans-code-500', 500)]:
        faces += '@font-face{font-family:"%s";font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}\n' % (fam, peso, base64.b64encode(leer('fonts', arch + '.woff2', modo='rb')).decode())
    iconos = {'ajustes': '<path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/><circle cx="12" cy="12" r="3"/>', 'atras': '<path d="M19 12H5M11 6l-6 6 6 6"/>'}
    for n, d in iconos.items():
        html = html.replace('__I_' + n + '__', '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>')
    partes = {
        '__WASM_B64__': base64.b64encode(leer('vendor', 'sql-wasm.wasm', modo='rb')).decode(),
        '__DB_B64__': base64.b64encode(gzip.compress(leer('data', 'botin.db', modo='rb'), 9, mtime=0)).decode(),
        '/*__SQLJS__*/': leer('vendor', 'sql-wasm.js'),
        '/*__MISIONES__*/': leer('src', 'misiones.js'),
        '/*__MOTOR__*/': leer('src', 'motor.js'),
        '/*__FLUJOS__*/': leer('src', 'flujos.js'),
        '/*__ARBOL__*/': leer('src', 'arbol.js'),
        '/*__SYNC__*/': leer('src', 'sync.js'),
        '/*__FUENTES__*/': faces,
        '__LOGO_SMALL_JS__': logo_ch,
        '__LOGO_JS__': logo,
        '__LOGO_SMALL__': logo_ch,
        '__LOGO__': logo,
        '__VERSION__': VERSION,
        '__PUSH_URL__': PUSH_URL,
        # Kit de Tom (mothership/kit): actualización silenciosa y aviso de errores, iguales en todas las apps
        '/*__TOMUPDATE__*/': leer('src', 'tom-update.js'),
        '/*__TOMPUSH__*/': leer('src', 'tom-push-client.js'),
        '/*__QRCODE__*/': leer('vendor', 'qrcode.min.js'),
        '/*__TOMPAIR__*/': leer('src', 'tom-pair.js'),
    }
    for k, v in partes.items():
        assert k in html, k
        html = html.replace(k, v)
    assert '</script' not in partes['/*__SQLJS__*/']
    with open(os.path.join(AQUI, 'index.html'), 'w') as f:
        f.write(html)
    sw = re.sub(r"const CACHE = 'elevate-[^']*'", "const CACHE = 'elevate-" + VERSION + "'", leer('sw.js'))
    with open(os.path.join(AQUI, 'sw.js'), 'w') as f:
        f.write(sw)
    # app.json: la versión que miran los equipos para actualizarse solos, y la ficha para la suite
    import json
    app = {'id': 'elevate', 'name': 'Elevate', 'version': VERSION, 'url': 'https://tomgarro.github.io/elevate/', 'icon': 'icons/icon-512.png',
           'accent': '#08090a', 'language': 'es-AR', 'push': {'topics': ['all']}, 'devices': ['phone', 'iphone', 'pc', 'tablet'], 'repo': 'tomgarro/elevate'}
    with open(os.path.join(AQUI, 'app.json'), 'w') as f:
        f.write(json.dumps(app, ensure_ascii=False, indent=2) + '\n')
    print('index.html', len(html) // 1024, 'KB · v' + VERSION)

if __name__ == '__main__':
    main()
