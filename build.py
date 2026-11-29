"""Genera index.html (un solo archivo, anda sin internet) desde src/.  Uso:  python3 build.py
Mete adentro: el motor SQLite (vendor/sql-wasm.*), la base data/botin.db comprimida, las misiones y el motor de juego."""
import base64, gzip, os, re

AQUI = os.path.dirname(os.path.abspath(__file__))
VERSION = '1.0.0'
PUSH_URL = ''   # https://elevate-push.TU-USUARIO.workers.dev  (vacío = avisos sin conectar)

def leer(*p, modo='r'):
    with open(os.path.join(AQUI, *p), modo) as f:
        return f.read()

def main():
    db = os.path.join(AQUI, 'data', 'botin.db')
    if not os.path.exists(db):
        import runpy; runpy.run_path(os.path.join(AQUI, 'tools', 'make_db.py'), run_name='__main__')
    html = leer('src', 'app.html')
    partes = {
        '__WASM_B64__': base64.b64encode(leer('vendor', 'sql-wasm.wasm', modo='rb')).decode(),
        '__DB_B64__': base64.b64encode(gzip.compress(leer('data', 'botin.db', modo='rb'), 9, mtime=0)).decode(),
        '/*__SQLJS__*/': leer('vendor', 'sql-wasm.js'),
        '/*__MISIONES__*/': leer('src', 'misiones.js'),
        '/*__MOTOR__*/': leer('src', 'motor.js'),
        '__VERSION__': VERSION,
        '__PUSH_URL__': PUSH_URL,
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
    print('index.html', len(html) // 1024, 'KB · v' + VERSION)

if __name__ == '__main__':
    main()
