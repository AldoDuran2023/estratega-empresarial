---
name: Estratega Empresarial
description: Cuaderno de análisis estratégico en español, sobrio y metódico, con tema claro y oscuro.
colors:
  accent-light: "#0096c7"
  accent-dark: "#38bdf8"
  ink-light: "#0f172a"
  ink-dark: "#f1f5f9"
  muted-light: "#475569"
  muted-dark: "#94a3b8"
  canvas-light: "#f8fafc"
  panel-light: "#ffffff"
  panel-2-light: "#f1f5f9"
  panel-3-light: "#e2e8f0"
  line-light: "#e2e8f0"
  line-strong-light: "#cbd5e1"
  canvas-dark: "#0b1120"
  panel-dark: "#111a2e"
  panel-2-dark: "#162036"
  panel-3-dark: "#1c2842"
  line-dark: "#1f2b45"
  line-strong-dark: "#33466b"
  ok-light: "#059669"
  ok-dark: "#34d399"
  warn-light: "#d97706"
  warn-dark: "#fbbf24"
  danger-light: "#dc2626"
  danger-dark: "#f87171"
typography:
  display:
    fontFamily: "Space Grotesk, Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Space Grotesk, Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Space Grotesk, Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.1em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "8px"
  md: "8px"
  lg: "16px"
  xl: "24px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-solid:
    backgroundColor: "{colors.ink-light}"
    textColor: "{colors.panel-light}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
  button-ghost:
    backgroundColor: "{colors.panel-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
  tab-pill:
    backgroundColor: "{colors.panel-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
  tab-pill-active:
    backgroundColor: "{colors.ink-light}"
    textColor: "{colors.panel-light}"
  card:
    backgroundColor: "{colors.panel-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.lg}"
    padding: "14px"
  chip-status:
    backgroundColor: "{colors.panel-3-light}"
    textColor: "{colors.muted-light}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: Estratega Empresarial

## Overview

**Creative North Star: "El cuaderno del analista"**

Una herramienta de trabajo para leer, auditar y entregar análisis estratégicos largos. Las superficies son planas y tonales, los bordes finos, y el contenido (cifras, citas, estrategias) va al frente. Nada decora: cada elemento ayuda a ubicarse, comparar o decidir. Sirve a dos lectores a la vez: el analista que revisa el detalle y la dirección que necesita el mensaje en segundos, por eso el resumen va primero y el detalle se pliega.

El sistema es monocromático (grises azulados) con un único acento celeste. El color aparece solo como estado (ok, advertencia, peligro) o como el acento de la acción activa. Funciona en tema claro y oscuro con la misma jerarquía, y es plenamente usable en móvil.

**Key Characteristics:**
- Superficies planas por capas tonales; borde de 1px en lugar de sombra.
- Un acento celeste; el color semántico solo para estados.
- Titulares con Space Grotesk, texto de lectura con Plus Jakarta Sans.
- Navegación por pestañas en píldora; la activa va en tinta sólida.
- Información progresiva: resumen, luego detalle plegable.
- Contraste AA, foco visible y teclado completo en pestañas y controles.

## Colors

Paleta monocromática de grises azulados con un acento celeste; el tema oscuro vive en `:root` y el claro en `[data-theme="light"]`.

### Primary
- **Celeste de acción** (#0096c7 claro / #38bdf8 oscuro): selección activa, anillos de foco, datos graficados (radar, barras), íconos de tarjeta.

### Neutral
- **Tinta pizarra** (#0f172a claro / #f1f5f9 oscuro): texto principal y fondo del botón sólido y de la pestaña activa.
- **Gris acero** (#475569 / #94a3b8): texto secundario y etiquetas.
- **Lienzo** (#f8fafc / #0b1120): fondo de la app.
- **Panel** (#ffffff / #111a2e), **Panel 2** (#f1f5f9 / #162036), **Panel 3** (#e2e8f0 / #1c2842): tres capas tonales para tarjeta, bloque interno y chip.
- **Línea** (#e2e8f0 / #1f2b45) y **Línea fuerte** (#cbd5e1 / #33466b): bordes de tarjeta y de control.

### Estados
- **Ok** (#059669 / #34d399), **Advertencia** (#d97706 / #fbbf24), **Peligro** (#dc2626 / #f87171): solo para niveles y estados (Alto/Medio/Bajo, magnitud de brecha, errores).

### Named Rules
**The Status-Only Color Rule.** Verde, ámbar y rojo existen para decir un estado. Nunca decoran un borde, una franja ni un fondo de tarjeta.
**The No-Accent-Stripe Rule.** Las tarjetas no llevan franja de color en un lado ni arriba. La identidad de un tipo se dice con una ficha pequeña, no con el borde.
**The Tokens-Only Rule.** No se escriben `#hex`/`rgb()` fuera de los bloques de tokens de `styles.css`.

## Typography

**Display Font:** Space Grotesk (con Plus Jakarta Sans y sans del sistema como respaldo)
**Body Font:** Plus Jakarta Sans (con sans del sistema)
**Label/Mono Font:** Space Grotesk en mayúsculas para etiquetas; monoespaciada del sistema para códigos y fórmulas.

**Character:** Titulares geométricos y firmes sobre un cuerpo humanista y legible; las etiquetas en versalitas espaciadas organizan sin gritar.

### Hierarchy
- **Display** (700, 1.5rem / 24px, 1.2): título de cada sección (`h2`), con interletraje −0.01em.
- **Title** (700, 0.9375rem / 15px, 1.3): título de tarjeta o bloque.
- **Body** (400, 0.9375rem / 15px, 1.55): texto de lectura; limitar a unos 75ch en párrafos largos.
- **Label** (700, 0.6875rem / 11px, 0.1em, mayúsculas): sobretítulos y encabezados de columna.
- **Mono** (400, ~0.8125rem): códigos de estrategia (FO1), fórmulas y cálculos.

### Named Rules
**The Long-Text Rule.** Un párrafo de más de unas 4 líneas se recorta con «Leer más»; nunca se deja un muro de texto abierto por defecto.

## Layout

App de dos zonas: barra lateral de historial de 280px y panel de análisis. Dentro del panel, una sola fila de navegación (pestañas de sección a la izquierda; Exportar y flechas a la derecha), luego el contenido con un ancho máximo cómodo de lectura. Las vistas largas se dividen en pestañas internas (Resumen, Detalle…) en lugar de una página única; solo las secciones de documento (Plan, Informe de gestión) usan índice lateral. Espaciado en pasos de 4/8/12/16/24px. En móvil la barra lateral pasa a menú, las tablas anchas pasan a tarjetas y las pestañas se desplazan horizontalmente.

## Elevation & Depth

Plano por defecto: la profundidad la dan las capas tonales (panel, panel-2, panel-3) y el borde de 1px, no la sombra. Las sombras son suaves y aparecen solo como respuesta a estado o sobre capas flotantes.

### Shadow Vocabulary
- **Sutil** (`0 1px 3px rgba(15,23,42,.06)` claro / `0 1px 2px rgba(0,0,0,.5)` oscuro): tarjetas elevadas y pestaña seleccionada en un grupo segmentado.
- **Flotante** (`0 10px 25px -5px rgba(15,23,42,.1), 0 8px 10px -6px rgba(15,23,42,.05)` claro / `0 14px 36px rgba(0,0,0,.7)` oscuro): diálogos, menús y exportación.

### Named Rules
**The Flat-By-Default Rule.** Una superficie en reposo es plana con borde. La sombra la merece solo lo que flota o responde al cursor.

## Shapes

Esquinas de 8px en controles pequeños, 16px en tarjetas y bloques, 24px en el campo de entrada y diálogos; píldora completa para pestañas, chips y botones. Bordes de 1px en `--line`; `--line-strong` para controles interactivos. Sin franjas de color en los lados.

## Components

### Buttons
- **Shape:** píldora (9999px) en barras y acciones; 8–12px en botones de ícono.
- **Sólido:** tinta pizarra sobre claro (celeste en tema oscuro), texto invertido; relleno ~6px 14px.
- **Ghost:** panel con borde `--line-strong`; hover con `--hover`.
- **Foco:** anillo de 2px en acento con separación de 2px, siempre visible.

### Tabs (navegación de secciones)
- **Estilo:** píldora con borde fino y fondo panel; ícono neutro al 70 %.
- **Activa:** fondo tinta sólida y texto invertido, sin color propio por sección.
- **Pendiente:** borde punteado y texto atenuado mientras la sección se prepara.
- **Teclado:** flechas, Inicio y Fin recorren las pestañas.

### Segmented tabs (vistas internas)
Grupo de fondo `--panel-3` con la opción activa en `--panel` y sombra sutil; sirve para Resumen/Objetivos/Brechas, Estrategia/Recomendaciones/TOWS.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** `--panel`; bloques internos en `--panel-2`.
- **Border:** 1px `--line`; sin franja de color.
- **Internal Padding:** 12–16px.

### Chips y fichas de estado
Píldora en `--panel-3`, texto 11px en negrita; un punto de color semántico antecede al texto cuando comunica un nivel.

### Inputs / Fields
Campo del compositor con radio 24px, borde `--line` que pasa a `--line-strong` al enfocar; textarea sin borde propio.

### Signature: Radar y barras de cumplimiento
Radar de seis ejes en acento con relleno al 22 %; cada eje es clicable y lleva al detalle. Se acompaña de barras horizontales finas para leer los mismos valores con precisión.

## Do's and Don'ts

### Do:
- **Do** usar solo tokens de `styles.css`; color únicamente para acento y estados.
- **Do** mostrar el resumen primero y plegar el detalle («Leer más», pestañas internas, filtros).
- **Do** mantener el foco visible (anillo de 2px en acento) y contraste AA en ambos temas.
- **Do** dar a cada vista un estado para datos vacíos o cortados en vez de pintar una vista rota.
- **Do** decir el tipo de un elemento con una ficha o etiqueta de texto, no con un borde de color.

### Don't:
- **Don't** poner franjas de color en el borde superior o lateral de una tarjeta.
- **Don't** usar colores por sección en las pestañas; la activa se distingue por la tinta sólida.
- **Don't** dejar un párrafo largo abierto por defecto ni una tabla densa en móvil: pasa a tarjetas.
- **Don't** añadir un índice lateral que no enlace a contenido real.
- **Don't** introducir `#hex`, `rgb()` ni emoji fuera de los bloques de tokens.
