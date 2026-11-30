"""Arma data/botin.db (SQLite) a partir de data/steam.csv.

Fuente: «Steam Store Games (Clean dataset)» de Nik Davis en Kaggle (CC BY 4.0), datos de la tienda de
Steam del Reino Unido a mayo de 2019. Precios en libras esterlinas (£).

Muestra: juegos con al menos 50 reseñas, sin contenido sexual. Correr con:  python3 tools/make_db.py
"""
import csv, os, sqlite3

AQUI = os.path.dirname(os.path.abspath(__file__))
CSV = os.path.join(AQUI, '..', 'data', 'steam.csv')
DB = os.path.join(AQUI, '..', 'data', 'botin.db')
FUERA = {'Sexual Content', 'Nudity'}

def main():
    filas = list(csv.DictReader(open(CSV, encoding='utf-8')))
    if os.path.exists(DB):
        os.remove(DB)
    db = sqlite3.connect(DB)
    db.executescript('''
    CREATE TABLE juegos (
      appid INTEGER PRIMARY KEY, nombre TEXT, lanzamiento TEXT, anio INTEGER,
      desarrollador TEXT, editor TEXT, edad_minima INTEGER, precio REAL,
      positivas INTEGER, negativas INTEGER, horas_promedio REAL,
      duenos_min INTEGER, duenos_max INTEGER, logros INTEGER,
      windows INTEGER, mac INTEGER, linux INTEGER);
    CREATE TABLE generos (appid INTEGER, genero TEXT);
    CREATE TABLE etiquetas (appid INTEGER, etiqueta TEXT);
    ''')
    n = 0
    for f in filas:
        gen = [g for g in f['genres'].split(';') if g]
        pos, neg = int(f['positive_ratings']), int(f['negative_ratings'])
        if pos + neg < 50 or FUERA & set(gen) or FUERA & set(f['steamspy_tags'].split(';')):
            continue
        mn, mx = f['owners'].split('-')
        plat = f['platforms'].split(';')
        db.execute('INSERT INTO juegos VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
            int(f['appid']), f['name'], f['release_date'], int(f['release_date'][:4]),
            f['developer'].split(';')[0], f['publisher'].split(';')[0], int(f['required_age']), float(f['price']),
            pos, neg, (round(int(f['average_playtime']) / 60, 1) or None), int(mn), int(mx), int(f['achievements']),
            int('windows' in plat), int('mac' in plat), int('linux' in plat)))
        db.executemany('INSERT INTO generos VALUES (?,?)', [(int(f['appid']), g) for g in gen])
        db.executemany('INSERT INTO etiquetas VALUES (?,?)', [(int(f['appid']), t) for t in f['steamspy_tags'].split(';') if t])
        n += 1
    db.commit()
    db.execute('VACUUM')
    db.close()
    print(n, 'juegos ->', DB, os.path.getsize(DB), 'bytes')

if __name__ == '__main__':
    main()
