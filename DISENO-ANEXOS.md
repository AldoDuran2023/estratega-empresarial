# Nota de diseño — Anexos

Aplica a las pestañas **FODA** (y sus pasos: matriz, cruzada, estrategias, Pareto, posición, BCG), **Tablero KPI**, **Brechas PNTD**, **Interpretación** y **Fuentes**. Código: `src/annex.css`, `src/components/AnnexCard.tsx` y su uso en `Workspace.tsx` (`ANNEX`).

## Problema
El contenido de los anexos se veía suelto sobre el fondo de la página: bloques con bordes y sombras propias sin un contenedor que los agrupara, y todo en grises, de modo que cuadrantes, estados y categorías costaban de distinguir.

## Decisiones

**1. Una tarjeta por anexo.** Todo el contenido vive dentro de un único contenedor (`.ax`) de bordes redondeados (24 px; 18 px en móvil), borde fino y sombra suave. Dentro, los bloques pasan a ser teselas más planas: sin sombra, borde de 1 px y 18 px de radio. Cabecera (icono, tipo de anexo, título, descripción), cuerpo y pie de navegación.

**2. Paleta «Laguna» (solo anexos).** Excepción deliberada a la regla monocromática del resto de la app: aquí el color tiene función.

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `--ax-card` / `-2` / `-3` | `#151b1e` / `#1c2428` / `#263036` | `#fff` / `#f2f7f7` / `#e4eded` | tarjeta, tesela, énfasis |
| `--ax-accent` | `#5fd0c4` | `#0f766e` | acción activa, progreso, índice |
| `--ax-f` · `--ax-o` | `#6fd39a` · `#6db4f0` | `#1f7a4d` · `#1d62a8` | Fortalezas · Oportunidades |
| `--ax-d` · `--ax-a` | `#f0b75c` · `#f08a8a` | `#9a5806` · `#b53030` | Debilidades · Amenazas |

Los tokens del resto de la app (`--panel`, `--accent`, `--c-green`…) se **reasignan dentro de `.ax`**, así que las vistas existentes heredan la paleta sin cambiar su código. Los `#hex` solo existen en los bloques de tokens de `annex.css`; todo lo demás usa `var(--ax-*)`. El contraste está por medir con datos reales (objetivo ≥ 4,5:1 en ambos temas); el color nunca es el único portador de significado (cuadrantes llevan letra y título).

**3. Interactividad.**
- Barra de **progreso de lectura** pegada al borde superior de la tarjeta.
- Botón **Subir** que aparece tras desplazarse.
- **Navegación entre anexos** al pie (Anterior / Siguiente) y atajos `[` y `]`; no actúan al escribir ni con modificadores.
- Elevación suave al pasar sobre tarjetas internas y anillo de foco visible en todos los controles.
- Los pasos internos del FODA mantienen su índice lateral, ahora con la paleta del anexo.
- `prefers-reduced-motion` desactiva animaciones y elevaciones; la impresión/PDF quita progreso, pie y sombras.

## Segunda iteración: marco fijo, color con valor, formalidad solo al exportar
- **Marco estable:** en un anexo, el panel deja de desplazarse y la tarjeta ocupa siempre el alto y ancho disponibles (máx. 1400 px). Cabecera, pasos y pie son fijos; solo `.ax-body` se desplaza. Cambiar de anexo o de paso no cambia el tamaño del contenedor. El índice lateral se sustituye por pestañas de pasos dentro de la tarjeta.
- **Color que indica valor:** cada anexo tiene su acento (FODA verde, KPI azul, Brechas violeta, Interpretación ámbar, Fuentes azul). La cabecera muestra cifras clave contadas del Markdown (F/O/D/A, indicadores, enlaces) con animación de conteo. Prioridad y peso del FODA se colorean: alta/peso 4-5 verde, media/peso 3 ámbar. Dentro de la tarjeta `--ok/--warn/--danger` usan la misma paleta.
- **Formalidad solo en la exportación:** en pantalla todo usa la tipografía del sistema, teselas redondeadas y color; el aspecto de documento empresarial queda únicamente en `lib/pdf.tsx` (PDF/impresión), que no se tocó.

## Pendiente de validar
Revisión visual en navegador de cada anexo con datos reales, en tema claro y oscuro y en móvil (no se pudo hacer una captura en este entorno; solo `npm run build` y tipos).

## Rediseño global «Mesa de mando» (sustituye a la paleta «Laguna»)
- **Paleta global nueva** en `styles.css`: lienzo azul-gris frío, superficies blancas (claro) o azul noche (oscuro), acento cobalto, y `--c-*` para dar color al valor (verde = favorable, ámbar = atención, rojo = riesgo, azul/violeta = categorías). `annex.css` ahora solo alias estos tokens.
- **Riel lateral** azul noche en ambos temas (`--rail-*`); historial y acción principal «Analizar empresa nueva» con acento propio.
- **Navegador vertical del informe** (`.rep-nav`): secciones agrupadas (Empresa, Documentos, Anexos, Referencias) con icono; la sección activa despliega sus subsecciones (pasos del FODA, índice de Plan/Gestión). Reemplaza las pestañas horizontales y los índices laterales. En ≤960 px pasa a selector.
- **Tipografía:** Inter (interfaz) y Sora (títulos); sustituyen a Plus Jakarta Sans y Space Grotesk.
- Se conservan: mascota Dot, todas las secciones y subsecciones, y el radar de Brechas PNTD. El formato formal queda solo en la exportación (`lib/pdf.tsx`).
- Código nuevo: `src/redesign.css` (último en cargar), `Workspace.tsx` (navegador).
