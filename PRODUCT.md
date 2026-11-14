# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Dos audiencias que importan por igual: analistas/consultores que generan el análisis de una empresa peruana (lo revisan, regeneran y exportan) y la alta dirección que lee el resultado para decidir. Trabajan en escritorio y también desde el teléfono, con informes largos que necesitan recorrer sección por sección.

## Product Purpose
Estratega Empresarial es un agente de IA en español que, dado el nombre y el sitio web de una empresa (o sus documentos), investiga fuentes públicas y entrega un análisis estratégico estructurado: FODA con estrategias cruzadas y Pareto, cuadrante estratégico, misión/visión/valores, tablero de KPI, tecnología digital, brechas frente a la Política Nacional de Transformación Digital al 2030 e interpretación estratégica, más dos documentos de síntesis (Plan estratégico e Informe de gestión). Éxito: el usuario obtiene un informe confiable, entendible y exportable sin tener que reescribirlo.

## Positioning
Método fijo y fuentes citadas, no una respuesta de chat genérica: metodología repetible (FODA, Pareto 4 vitales de 16 estrategias, KPI ligados a las vitales, brechas PNTD), citas APA 7 y datos no verificables marcados explícitamente («Dato no disponible», «[Supuesto: verificar]»).

## Operating Context
Frontend React/TypeScript (Vite) contra un webhook de n8n que corre el análisis en fases (identificar, confirmar, recopilar, analizar) con sondeo; los análisis tardan minutos. El informe se organiza en pestañas por sección; los chats se guardan en el navegador (IndexedDB) y se pueden importar/exportar como JSON; el informe se exporta a PDF/Markdown. Con la URL del webhook vacía funciona en modo demo.

## Capabilities and Constraints
- Español (Perú); terminología: estrategias vitales, brechas PNTD, cuadrante Maxi-Maxi/Maxi-Mini/Mini-Maxi/Mini-Mini, Pareto 80/20.
- El contenido lo genera un modelo y puede venir incompleto o cortado: las vistas deben avisar de secciones vacías o cortadas en vez de romperse.
- Hay 16 estrategias FODA y 4 vitales; los KPI son solo de las vitales.
- Sin tests ni linter; `npm run build` (tsc + vite) es la verificación.

## Brand Commitments
Regla de colores vigente del proyecto: paleta monocromática; usar solo tokens existentes en `frontend-produccion/src/styles.css` (tema oscuro en `:root`, claro en `[data-theme="light"]`); `--ok/--warn/--danger` únicamente para estados, salvo los tonos categóricos `--c-*` que los anexos de análisis usan para distinguir cuadrantes y categorías (decisión del usuario); sin `#hex`/`rgb()`/emoji fuera de los bloques de tokens. Sin acentos de color en bordes de cards (decisión reciente del usuario).

## Evidence on Hand
Chats de ejemplo exportados (BCP, ALLINBUS, AJEPER) en `~/Descargas/*.json`; flujo n8n vigente en `n8n/estratega version final.json`. No hay testimonios, métricas de uso ni casos de cliente que citar.

## Product Principles
1. La confianza antes que la apariencia: cada cifra muestra su fuente o su estado de verificación.
2. Información progresiva: resumen primero, detalle a demanda; los textos largos se pliegan en lugar de saturar la pantalla.
3. Navegación coherente: lo que el índice o las pestañas prometen existe y funciona.
4. Una sola lectura para dos audiencias: el analista puede auditar el detalle y la dirección entiende el mensaje en segundos.
5. Resistente a datos imperfectos: nunca pintar una vista rota cuando falta información.

## Accessibility & Inclusion
Contraste WCAG AA como mínimo; temas claro y oscuro siempre funcionales; plenamente usable en móvil; navegación por teclado en pestañas y controles.
