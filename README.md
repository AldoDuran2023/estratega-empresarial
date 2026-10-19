# Estratega Empresarial — frontend de producción

React 19 + TypeScript + Vite. SPA estática: se despliega en cualquier hosting de archivos (Vercel, Netlify, Cloudflare Pages, Nginx…). El backend sigue siendo el webhook de n8n.

## Comandos

```bash
npm install
npm run dev        # desarrollo en http://localhost:5173
npm run build      # genera dist/ (incluye comprobación de tipos)
npm run preview    # sirve dist/ localmente
```

## Configuración (`.env`, ver `.env.example`)

| Variable | Descripción |
|---|---|
| `VITE_WEBHOOK_URL` | URL del webhook publicado de n8n. Vacía = modo demo (respuestas simuladas). |
| `VITE_HIDE_SETTINGS` | `true` oculta "Conexión y ajustes" a los usuarios finales. |

Las variables `VITE_*` se incorporan al compilar: tras cambiarlas hay que volver a ejecutar `npm run build`. Cualquier valor que pongas ahí es visible en el navegador, así que no guardes claves secretas.

## Despliegue

Sube la carpeta `dist/` (o conecta el repo con *build command* `npm run build` y *output* `dist`). Al ser una SPA sin rutas, no necesita reglas de reescritura. El dominio donde la publiques debe estar permitido por CORS en el webhook de n8n.

## Estructura

- `src/lib/api.ts` — webhook, sondeo de `job_id` (fase `estado`) y modo demo.
- `src/lib/flow.ts` — flujo por fases: identificar → confirmar → recopilar → analizar.
- `src/lib/store.ts` — estado global y persistencia en `localStorage`.
- `src/components/` — interfaz. `ScrollTable.tsx` envuelve las tablas con scroll + deslizador horizontal; `ThemeToggle.tsx` el tema claro/oscuro/auto.
- `src/styles.css` — tokens de color (`:root` oscuro, `[data-theme="light"]` claro) y breakpoints.
