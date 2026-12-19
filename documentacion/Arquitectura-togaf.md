# Arquitectura empresarial de Estratega Empresarial (marco TOGAF)

## 1. Introducción

### 1.1. Propósito y alcance

Este documento presenta, con un enfoque de negocio y tomando como referencia el estándar TOGAF, la arquitectura implementada de la solución Estratega Empresarial. La solución analiza empresas de cualquier sector; la identificación por RUC admite RUC peruanos que empiezan con 20.

### 1.2. Correspondencia con las fases del ADM

| Fase del método ADM de TOGAF | Sección del documento |
|---|---|
| Preliminar | Principios de arquitectura |
| A. Visión de la arquitectura | Visión |
| B. Arquitectura de negocio | Arquitectura de procesos empresarial |
| C. Arquitectura de sistemas de información | Arquitectura de software y arquitectura de datos |
| D. Arquitectura tecnológica | Arquitectura de infraestructura tecnológica y de redes y comunicaciones |

El documento describe lo construido, por lo que no desarrolla las fases de planificación de la migración ni de gestión de cambios (E a H).

## 2. Principios de arquitectura

| Principio | Cómo se refleja en el proyecto |
|---|---|
| Confirmación humana | El usuario confirma la empresa antes de recopilar su información. |
| Información trazable | Los agentes citan en formato APA 7 y señalan lo no respaldado. |
| Contenido como datos | Varios agentes reciben la instrucción de tratar el contenido como datos y no como órdenes. |
| Servicios en la nube | La ejecución se apoya en n8n Cloud y en proveedores externos. |
| Modularidad | El flujo se divide en módulos y agentes especializados. |
| Costo controlado | La investigación en internet tiene topes de búsquedas y lecturas. |

## 3. Visión de la arquitectura

### 3.1. Visión

Apoyar a la alta dirección con un diagnóstico y un plan estratégico estructurado, elaborado por agentes de inteligencia artificial a partir de información de la empresa.

### 3.2. Capacidades de negocio

1. Identificar y confirmar la empresa.
2. Reunir su información en un dossier.
3. Aplicar las herramientas de análisis estratégico.
4. Priorizar estrategias y definir sus indicadores.
5. Analizar la tecnología digital y las brechas frente a la PNTD 2030.
6. Entregar los documentos en pantalla y exportarlos a PDF.

### 3.3. Interesados

| Interesado | Relación con la solución |
|---|---|
| Usuario | Ingresa la empresa, la confirma y consulta los resultados |
| Alta dirección | Destinataria de los documentos |
| Proveedores externos | Prestan la plataforma, los modelos de IA y la búsqueda web |

## 4. Arquitectura de procesos empresarial

![[Arquitectura Empresarial en Flujo BPMN.png]]

| Proceso | Responsable | Entrada | Resultado |
|---|---|---|---|
| Identificar la empresa | Usuario y sistema | RUC, nombre, sitio, documentos o URL | Empresa candidata |
| Confirmar la empresa | Usuario | Candidatas o datos detectados | Empresa confirmada |
| Recopilar información | Sistema | Empresa confirmada o fuentes aportadas | Dossier |
| Analizar | Agentes de IA | Dossier | Análisis estratégicos |
| Generar el informe | Sistema | Análisis | Plan estratégico, Informe de gestión, interpretación y anexos |
| Gestionar estado y errores | Sistema | Identificador del trabajo | Avance o motivo del error |

Cuando el usuario aporta documentos o URL, el dossier se elabora durante la identificación, a partir de esas fuentes.

## 5. Arquitectura de software

![[Arquitectura de Software Empresarial.png]]

| Capa | Componente | Función de negocio |
|---|---|---|
| Presentación | Aplicación web | Conversar, revisar los análisis y exportar a PDF |
| Integración | Webhook de n8n | Recibir las solicitudes por un único punto |
| Lógica de negocio | Workflow y agentes | Identificar, recopilar, analizar y redactar |
| Servicios externos | Anthropic, OpenAI y Firecrawl | Proveer modelos de IA y acceso a la web |

## 6. Arquitectura de datos

![[Arquitectura de datos empresarial.png]]

| Entidad de datos | Descripción | Ubicación | Carácter |
|---|---|---|---|
| Solicitud | Datos y archivos que ingresa el usuario | Se envía a la plataforma | Información de la empresa |
| Dossier | Hechos y fuentes de la empresa | Navegador y plataforma | Información de la empresa |
| Trabajo | Estado y resultado de cada proceso | Tabla `estratega_jobs` | Información de la empresa |
| Informe | Documentos y anexos | Navegador y tabla de trabajos | Información de la empresa |
| Conversación | Historial del usuario | Navegador del usuario | Información de la empresa |
| Fuentes públicas | Páginas consultadas | Sitios de terceros | Información pública |

El contenido enviado para el análisis es procesado por proveedores externos de inteligencia artificial. La plataforma de ejecución puede conservar además registros de cada ejecución, según su configuración.

## 7. Arquitectura de infraestructura tecnológica

![[Arquitectura tecnológica de Estratega Empresarial.png]]

| Elemento | Tipo | Responsabilidad |
|---|---|---|
| Computadora o móvil con navegador | Equipo del usuario | Usuario |
| Hosting de archivos estáticos | Servicio que publica la aplicación compilada | Responsable de la solución |
| n8n Cloud | Plataforma gestionada | Proveedor y responsable de la solución |
| Modelos de IA y búsqueda web | Servicios de terceros | Proveedores |

La solución no requiere servidores propios.

## 8. Arquitectura de redes y comunicaciones

![[Arquitectura de redes y comunicaciones.png]]

| Comunicación | Medio | Contenido |
|---|---|---|
| Navegador y hosting | HTTPS | Descarga de la aplicación |
| Navegador y webhook | HTTPS con JSON | Solicitudes, consultas de estado y resultados |
| Plataforma y proveedores | HTTPS mediante API | Instrucciones, datos de la empresa y respuestas |

Los procesos largos responden de inmediato con un identificador, y la aplicación consulta el avance periódicamente. En el flujo analizado, el webhook no exige autenticación y admite solicitudes desde cualquier origen.
