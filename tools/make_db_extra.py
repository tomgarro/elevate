"""Agrega a data/botin.db las tablas de los otros temas: peliculas (Cine) y paises + historia (Mundo).
Fuentes: vega-datasets (BSD-3), Gapminder.org y The Numbers/IMDB/Rotten Tomatoes vía vega-datasets. Copias en data/fuentes/."""
import csv, json, os, sqlite3, datetime
R = os.path.join(os.path.dirname(__file__), '..'); F = os.path.join(R, 'data', 'fuentes'); DB = os.path.join(R, 'data', 'botin.db')
db = sqlite3.connect(DB)
db.executescript('''DROP TABLE IF EXISTS peliculas; DROP TABLE IF EXISTS paises; DROP TABLE IF EXISTS historia;
CREATE TABLE peliculas (id INTEGER PRIMARY KEY, titulo TEXT, estreno TEXT, anio INTEGER, genero TEXT, origen TEXT, tipo TEXT, clasificacion TEXT,
  duracion_min INTEGER, distribuidora TEXT, director TEXT, presupuesto INTEGER, recaudacion_eeuu INTEGER, recaudacion_mundial INTEGER,
  tomatometro INTEGER, imdb REAL, votos_imdb INTEGER);
CREATE TABLE paises (pais TEXT PRIMARY KEY, region TEXT, ingreso INTEGER, esperanza_vida REAL, poblacion INTEGER);
CREATE TABLE historia (pais TEXT, anio INTEGER, poblacion INTEGER, esperanza_vida REAL, fertilidad REAL);''')
for i, m in enumerate(json.load(open(os.path.join(F, 'movies.json'), encoding='utf-8')), 1):
    d = datetime.datetime.strptime(m['Release Date'], '%b %d %Y').date()
    db.execute('INSERT INTO peliculas VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
        i, m['Title'], d.isoformat(), d.year, m['Major Genre'], m['Source'], m['Creative Type'], m['MPAA Rating'], m['Running Time min'],
        m['Distributor'], m['Director'], m['Production Budget'], m['US Gross'], m['Worldwide Gross'], m['Rotten Tomatoes Rating'], m['IMDB Rating'], m['IMDB Votes']))
for p in csv.DictReader(open(os.path.join(F, 'gapminder-health-income.csv'), encoding='utf-8')):
    db.execute('INSERT INTO paises VALUES (?,?,?,?,?)', (p['country'], p['region'], int(p['income']), float(p['health']), int(p['population'])))
for h in json.load(open(os.path.join(F, 'gapminder.json'), encoding='utf-8')):
    db.execute('INSERT INTO historia VALUES (?,?,?,?,?)', (h['country'], h['year'], h['pop'], h['life_expect'], h['fertility']))
db.commit(); db.execute('VACUUM')
for t in ('peliculas', 'paises', 'historia'): print(t, db.execute('SELECT COUNT(*) FROM ' + t).fetchone()[0])
db.close(); print(os.path.getsize(DB), 'bytes')
