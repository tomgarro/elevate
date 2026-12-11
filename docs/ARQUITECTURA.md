# Arquitectura de Elevate

Elevate es una PWA de un solo archivo en GitHub Pages. Usa dos Workers de Cloudflare, cada uno con su tarea.
Decisión del 2026-12-10: **elevate-push sigue siendo el servidor propio de Elevate** y tom-push (el compartido
de todas las apps) se ocupa de lo común. El mapa de todas las apps está en `mothership/kit/ARCHITECTURE.md`.

```mermaid
flowchart LR
  app["Elevate<br/>(celu, tablet, PC)"]
  subgraph cf["Cloudflare"]
    ep["elevate-push<br/>sincroniza el progreso · avisos de los sábados"]
    tp["tom-push<br/>vincular con QR · aviso de errores"]
  end
  push["Servidor de push de Google / Apple"]
  tom["Celu de Tom"]

  app -- "/progreso: clave personal + progreso" --> ep
  app -- "/sub: suscripción + próxima misión" --> ep
  ep -- "cron sábados 10:00 y, si se eligió, lunes a viernes 15:00" --> push
  push --> app
  app -- "/pair: la clave viaja cifrada, se borra al leerla" --> tp
  app -- "/error: errores sin atrapar" --> tp
  tp --> push
  push --> tom
```

## Sumar un dispositivo

```mermaid
sequenceDiagram
  participant N as Dispositivo nuevo
  participant T as tom-push /pair
  participant V as Dispositivo que ya sincroniza
  participant E as elevate-push /progreso
  alt el nuevo tiene cámara
    V->>N: QR con #unir=CLAVE
  else el nuevo es una PC sin cámara
    N->>N: muestra QR con #aprobar=id.secreto
    V->>N: escanea el QR
    V->>T: POST clave cifrada (AES-GCM)
    N->>T: GET cada 2 s, hasta 5 min
    T-->>N: clave cifrada (y la borra)
  end
  N->>E: progreso local + clave
  E-->>N: progreso unido (no se pierde nada de ninguno)
```

## Por qué elevate-push no se pasó a tom-push

- **Guarda datos de Elevate:** el progreso de cada persona (clave `prog:`) y la unión sin preguntar (`unir`,
  la misma función que `src/sync.js`; un test compara las dos).
- **Arma cada aviso con el estado de ese dispositivo:** próxima misión, misiones hechas, «también entre semana».
- Pasarlo a tom-push obligaba a reactivar los avisos en todos los dispositivos y a meter lógica de Elevate en el
  Worker que usan todas las apps.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Código de elevate-push | `push-worker/elevate-push.mjs` (guía en `push-worker/README.md`) |
| Secretos | `VAPID_JWK` como secreto del Worker; KV `elevate-subs` (suscripciones y progreso). Nada en el repo. |
| Crons | `0 13 * * SAT` y `0 18 * * MON-FRI` (UTC) |
| Dirección que usa la app | `PUSH_URL` en `build.py` |
| tom-push | `mothership/kit/push/`; la app lo configura con `TOM_PAIR` y `TOM_PUSH` en `src/app.html` |
