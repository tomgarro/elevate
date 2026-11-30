# Worker de avisos (Cloudflare)

Manda el aviso de los sábados a las 10:00 (Buenos Aires). Mismo patrón que Cuba: firma VAPID + cifrado RFC 8291, un solo archivo, sin dependencias. Diferencia: acá no hay Apps Script, así que las suscripciones se guardan en un KV y el envío lo dispara un Cron del propio Worker.

## Instalarlo (una vez)
1. Cloudflare → **Workers & Pages → Create → Create Worker**. Nombre: `elevate-push`. **Deploy**.
2. **Edit code**: pegá `elevate-push.mjs` → **Deploy**.
3. **Storage & Databases → KV → Create**: nombre `elevate-subs`.
4. En el Worker: **Settings → Bindings → Add → KV namespace**. Variable: `SUBS`, espacio: `elevate-subs`.
5. Abrí `https://elevate-push.TU-USUARIO.workers.dev/claves`, copiá el valor y cargalo en **Settings → Variables and Secrets → Add**, tipo **Secret**, nombre `VAPID_JWK`.
6. **Settings → Triggers → Cron Triggers → Add**: `0 13 * * SAT` (sábados 13:00 UTC = 10:00 en Argentina; en Cloudflare el número 6 es viernes, por eso se usa SAT).
   Para los avisos de entre semana, agregá un segundo cron: `0 18 * * MON-FRI` (15:00 en Argentina). Solo les llega a quienes lo activaron en Ajustes.
7. Pegá la dirección del Worker en `PUSH_URL` de `build.py`, `python3 build.py` y push.

## Rutas
`GET /` estado · `GET /claves` · `GET /publica` · `POST /sub` · `POST /baja` · `POST /prueba` (1 por minuto). Solo acepta pedidos desde tomgarro.github.io/elevate (y localhost para pruebas). Tope: 20 dispositivos.

## Pruebas
`node tests/push.test.mjs`: KV en memoria y un «celular» falso que descifra el aviso y verifica la firma.
