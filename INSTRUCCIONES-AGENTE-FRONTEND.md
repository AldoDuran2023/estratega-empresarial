# Instrucciones para el agente de frontend

Contexto: el backend (workflow n8n «Estratega - Router v2») cambió bastante. Corrige el frontend para que lo respete **sin introducir colores nuevos**. No toques `n8n/`, `agentes-json/` ni `.mcp.json`. Verifica con `npm run build` y revisando la app con `VITE_WEBHOOK_URL` vacía (modo demo) y con un informe armado a mano que respete la estructura de la sección 3 (el ejemplo anterior quedó obsoleto y se eliminó).

## 1. Regla de colores (obligatoria)

- Los únicos colores permitidos son los **tokens de `:root` y `:root[data-theme="light"]`** de `src/styles.css`: `--bg --panel --panel-2 --panel-3 --hover --hover-2 --stripe --line --line-strong --text --muted --faint --accent --accent-ink --ok --ok-ink --warn --danger --user --err-* --solid-* --head-* --switch-off --scrim`. Desde el rediseño «Mesa de mando» la paleta es **azul noche + cobalto** con tonos de valor `--c-green/blue/amber/red/violet/teal`; mandan los tokens de `styles.css` (incluidos `--rail-*` para el riel lateral).
- `--ok`, `--warn` y `--danger` son **solo para estados** (correcto, advertencia, error). No los uses para decorar secciones.
- Prohibido escribir `#hex`, `rgb()` o `hsl()` fuera de los dos bloques de tokens. Se permite `color-mix(in srgb, var(--token) N%, var(--otro))` mezclando únicamente tokens existentes, y `rgba(0,0,0,.x)` solo para velos/sombras (como `--scrim`).
- Prohibidos los emoji (🐄 🐕…): traen colores propios. Usa texto, los glifos monocromos (★ ?) o `Icon`.
- Tema claro y oscuro deben verse bien con los mismos tokens; no definas variables de color nuevas por componente.

### Infracciones actuales que hay que corregir
| Dónde | Problema | Corrección |
|---|---|---|
| `styles.css` ~795-796 `.quad-cross` | define `--qlink #3f4fd6`, `--qgreen #1d8a3c`, `--qred #e0261b` (y variantes oscuras) | eliminar las tres variables; título `.qc-name` con `var(--text)` subrayado; `.qc-desc` con `var(--muted)`; `.neg` (MINI / D / A) con `var(--text)` en negrita + subrayado o `var(--faint)`, nunca rojo |
| `styles.css` ~821 `.bq-E .bq-icon` | `#2f6fe0` (azul) | `var(--accent)` |
| `styles.css` `.q-F/.q-D/.q-O/.q-A` | bordes con `--ok`, `--danger`, `--accent`, `--warn` como decoración | usar `var(--line-strong)` en los cuatro y diferenciarlos por título/orden, no por color |
| `styles.css` `.bq-I/.bq-V/.bq-P` | fondos teñidos con `--warn`, `--ok`, `--danger` | tintes neutros: `color-mix(in srgb, var(--accent) 6%/10%/14%, var(--panel))` |
| `Bcg` en `ReportBody.tsx` | emoji 🐄 🐕 | texto o glifos monocromos |
| `.btn.danger { color:#fff }` (anterior) | literal | `var(--accent-ink)` o el token que corresponda |

## 2. Contrato con el backend (ya aplicado en n8n; no lo cambies)

Una sola URL `POST {fase, sessionId, ...}`:
- `identificar`: `{entrada: nombre (o RUC), sitio: URL, excluir: [RUC o razón social ya descartados], urls?, files?}`. `nombre` y `sitio` son obligatorios en la UI; si faltan se muestra una tarjeta que los pide o permite «No lo tengo, busca por mí». «No es, seguir buscando» reenvía `excluir`. Con archivos adjuntos se omite todo eso (ruta privada).
- `confirmar`: `{ruc, alias}` → `status:'confirmada'`.
- `recopilar`: `{ruc, razon_social, sitio, forzar:true}` → (sondeo `estado`) `status:'dossier_listo'` con **`dossier_texto`**.
- `analizar`: `{entrada:"RAZÓN (RUC n)", dossier_usuario: <dossier_texto>, herramientas:['completo']}` → `status:'ok', informe`. **El backend ya no guarda nada en base de datos**: el dossier vive solo en `chat.flow.dossierUsuario` y se reenvía en cada análisis y regeneración.
- El análisis es **siempre completo**; no hay selector de herramientas.

## 3. Estructura del informe (VIGENTE)

El informe tiene **dos entregables finales** y, además, **cada análisis a detalle**. Los dos documentos se generan a partir de los análisis (con sus tablas, pruebas, resúmenes y estrategias) y los análisis también se muestran completos en su propia pestaña.

Orden de pestañas: **Empresa** (ficha de SUNAT) · **Plan estratégico** · **Informe de gestión** · **PESTEL** · **Porter** · **FODA** · **Perfil competitivo** · **Matriz BCG** · **Misión, visión y valores** · **Tablero de KPI** · **Interpretación estratégica** · **Fuentes**. Separa visualmente los bloques (Empresa / documentos / análisis / fuentes) sin colores nuevos.

- `## Plan estratégico`: 12 secciones `### N. Título` (títulos exactos): 1 Resumen ejecutivo · 2 Presentación de la empresa · 3 Direccionamiento estratégico (misión, visión, valores) · 4 Análisis externo (PEST y Porter) con oportunidades y amenazas clave · 5 Análisis interno con fortalezas y debilidades clave · 6 Diagnóstico integrado (FODA, matrices EFE y EFI) · 7 Formulación de estrategias (FODA cruzado y priorización) · 8 Objetivos estratégicos medibles (Cuadro de Mando Integral) · 9 Plan de acción (actividades, responsables, cronograma, recursos) · 10 Indicadores de control (KPI, metas, frecuencia) · 11 Conclusiones y recomendaciones · 12 Referencias.
- `## Informe de gestión`: 13 secciones: 1 Datos generales y periodo evaluado · 2 Resumen ejecutivo · 3 Introducción (objetivo y alcance) · 4 Marco estratégico · 5 Resultados de gestión (meta vs. real) · 6 Indicadores (KPI) · 7 Análisis financiero y presupuestal · 8 Actividades y proyectos ejecutados · 9 Análisis de desviaciones y acciones correctivas · 10 Riesgos y dificultades · 11 Conclusiones y recomendaciones · 12 Plan de mejora · 13 Referencias.
- Análisis a detalle (`##`): `PESTEL`, `Porter`, `FODA` (con `### FASE 1…7`), `Perfil competitivo`, `Matriz BCG`, `Misión, visión y valores`, `Tablero de KPI`, `Interpretación estratégica`.
- **Fuentes**: pestaña construida en el frontend con la unión (sin repetir, alfabética) de las secciones «Referencias» de ambos documentos, que conservan su propia sección numerada. `moveReferencesToEnd` no mueve las secciones numeradas.
- Las exportaciones por documento (PDF/Markdown/copiar) están en las pestañas Plan e Informe de gestión; el PDF del informe completo incluye todo.
- La respuesta de `analizar` trae `estructura`: `{documentos:[{titulo, secciones:[{n, titulo, markdown}]}], analisis:[{titulo, markdown}]}` para el índice y el botón «Descargar JSON».
- Un aviso inicial `> Aviso: no se obtuvo resultado de: …` puede aparecer antes del Plan: muéstralo como aviso, no como parte del documento.

## 4. Qué corregir en el frontend

1. **Pestaña «Empresa» vacía** (`lib/workspace.ts → workspaceTabs`): hoy se arma con la sección «Perfil»/«Presentación», que el backend ya no emite. Constrúyela con los datos de `chat.flow.empresa` (razón social, RUC, estado, condición, dirección, fecha SUNAT, sitio) y, si existe, con la sección 2 «Presentación de la empresa» del Plan. Muestra la condición de SUNAT tal cual (p. ej. «NO HABIDO») con el estilo de estado existente, sin color nuevo. Si no hay datos, no muestres la pestaña.
2. **Pestañas** (`lib/sections.ts`, `lib/workspace.ts`): el orden y los grupos de la sección 3. Quita de `CATS`/`PARTS` las categorías que ya no existen (`resumen`, `interpretacion`, `mvv`, `kpi`, `ejecutivo`) sin romper informes antiguos guardados en IndexedDB (déjalas como respaldo, pero no dependas de ellas). `missingParts` debe pedir: plan, gestión, PESTEL, Porter, perfil competitivo, FODA y BCG.
3. **Detector de cuadrantes** (`lib/quadrants.ts`, `ReportBody.tsx`): 
   - La tabla «FODA resumido» de la sección 6 del Plan (columnas Fortaleza | Debilidad | Oportunidad | Amenaza) y la matriz 2×2 de la FASE 1/2 del FODA sí deben verse como cuadro 2×2.
   - **No** conviertas en cuadrante las tablas EFE y EFI (columnas ID | Factor | Peso | Calificación | Peso ponderado), la tabla de las 16 estrategias (ID | Tipo | Estrategia | Hallazgo | Puntaje) ni la tabla explicativa de los 4 cuadrantes de la FASE 7.
   - Los IDs de estrategia son únicos en todo el informe: **FO1–FO3, FA1–FA3, DO1–DO3, DA1–DA3**.
   - La BCG puede venir con celdas `n/d` y sin cuadrante asignable: muestra la tabla original si no hay unidades clasificables; no inventes posiciones.
4. **Vista de «trabajo en curso»** (`buildItems`, `POOLS` en `lib/workspace.ts`): hoy muestra **fuentes inventadas como si se estuvieran consultando** (SUNAT, SMV, INDECOPI, BCRP…). El backend no informa las fuentes reales. Elimínalas o márcalas explícitamente como «vista estimada de las etapas» sin nombres de sitios; no presentes actividad que no ocurre. Las etapas (`RESEARCH_STAGES`, `analysisStages`) ya reflejan el flujo real: investigación en internet y luego PESTEL, Porter, perfil competitivo/BCG, FODA, KPI de las estrategias vitales, Plan (1-7 y 8-12) e Informe de gestión; la corrida completa dura ~4 min y la investigación ~1,5 min.
5. **Exportación PDF/Markdown/copiar** (`lib/pdf.tsx`, `Topbar.tsx`, `Workspace.tsx`): el informe son **dos documentos + anexos**. En el PDF: portada con empresa/RUC/fecha, salto de página antes de cada `##`, numeración de secciones respetada, tablas anchas en hoja apaisada (ya existe), referencias unidas al final. La etiqueta «Análisis» de la portada ya no debe decir «Análisis completo · PEST…»; usa «Plan estratégico e Informe de gestión». Todo debe pasar por `moveReferencesToEnd`.
6. **Aviso «Informe incompleto»**: si falta alguna de las 7 partes pedidas, ofrece «Regenerar» (reutiliza el dossier guardado; no vuelve a investigar).
7. **Estados del backend a mostrar con tarjetas**: `sin_fuentes`, `ruc_invalido`, `no_verificado`, `error`, `falta_dossier` (si llega `analizar` sin dossier, ofrecer volver a investigar), y errores de crédito de IA («Se agotaron los créditos…»).
8. **Textos**: Welcome, tarjetas y botones deben decir PESTEL (no PEST) y describir los dos documentos. Quita referencias a «datos guardados / base de datos / actualizar datos»: ya no existe ese flujo (la tarjeta antigua `selector` solo se conserva para chats viejos).
9. Mantén accesibilidad: pestañas con `role=tablist`, flechas/Inicio/Fin, foco visible, `prefers-reduced-motion`; layout sin scroll horizontal en móvil (tablas con `ScrollTable`).

## 5. Criterios de aceptación
- `npm run build` sin errores.
- `grep -nE "#[0-9a-fA-F]{3,8}|rgb\(|hsl\(" src/styles.css` solo muestra los dos bloques de tokens (y, si acaso, `rgba(0,0,0,…)` de velos).
- Con un informe nuevo del backend: exactamente 2 pestañas; el Plan muestra 12 secciones y el Informe de gestión 13 con los títulos exactos; FODA y BCG se ven como cuadros sin colores nuevos; la pestaña «Fuentes» reúne las referencias de ambos documentos; el PDF sale como dos documentos.
- Tema claro y oscuro revisados.
