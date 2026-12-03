# CampSync · Tiempo Compartido

Prototipo privado para asociaciones que facilitan la planificación familiar de tareas domésticas, cuidado y trabajo agrícola. No incluye datos de prueba precargados, proveedor de IA, acceso a WhatsApp Cloud API ni escritura a Google Calendar.

## Lo que encontré antes de construir

La raíz no contenía una aplicación ni instrucciones `AGENTS.md`; sí había documentos del reto, notas de investigación y una ruta CampSync en HTML/PDF. Se creó esta aplicación en una carpeta nueva para dejar intactos esos materiales. La paleta recoge los colores ya usados en el prototipo anterior.

## Arquitectura

- **Web:** React 19 + Vite; Motion para transiciones y reducción de movimiento; CSS local adaptable a móvil.
- **API:** servidor HTTP nativo de Node.js; validación explícita, sesión aleatoria en cookie HttpOnly, límites básicos de inicio de sesión y autorización por rol.
- **Datos:** SQLite integrado en Node 22.13+ con migración SQL versionada. Toda consulta de organización pasa por `association_id`; los usuarios asignados a sede se limitan a esa sede.
- **Integraciones desacopladas:** webhook de WhatsApp valida firma y deduplica IDs, pero aún no procesa conversación ni envía mensajes. Google Calendar y búsqueda web responden como no configurados; no hay llamadas externas ni escrituras.
- **Impresión:** guía vacía offline y guía de calendario confirmado generada desde la misma respuesta que revisó la familia.
- **Diseño de interfaz:** Motion anima entradas breves con reducción de movimiento; los componentes visuales se construyeron con patrones adaptados del catálogo 21st.dev; las decisiones de diseño y accesibilidad se documentan en [design-system/campsync/MASTER.md](design-system/campsync/MASTER.md) siguiendo el enfoque de UI UX Pro Max. No se necesita llamar esos sitios al abrir la aplicación.

SQLite simplifica la primera instalación y la operación local. Para despliegue multiinstancia se recomienda migrar a PostgreSQL con Row Level Security, almacenamiento de secretos gestionado y cola durable para webhooks/sincronización.

## Flujo mínimo implementado

1. Crear una asociación/administrador desde la terminal.
2. Iniciar sesión y registrar un código de familia.
3. Añadir perfiles con códigos, consentimiento y preferencias opcionales confirmadas (habilidades, disponibilidad, preferencias y límites), con vigencia inicial de 90 días.
4. Crear una propuesta de día, semana o mes con tareas, fases, horarios y personas adultas para responsabilidad, organización, recordatorios y supervisión.
5. Si una tarea necesita cuidado, registrar responsable adulto, relevo adulto y contingencia. Un cuidado descubierto detiene la propuesta.
6. Revisar la propuesta con una persona adulta de la familia. La interfaz pide la frase **CONFIRMO ESTE CALENDARIO**; aceptar o rechazar queda auditado.
7. Solo confirmado habilita la guía imprimible. Aún no se comparte por WhatsApp ni se sincroniza con Google.

El registro es estructurado, no un chat de IA. El facilitador debe preguntar y transcribir solo respuestas autorizadas. No se almacena conversación completa.

## Requisitos y ejecución

Se requiere Node.js 22.13 o posterior y npm o pnpm. En este entorno `node` v24.22.3 y pnpm 11.25.0 estaban disponibles, pero no `npm`; las dependencias se instalaron con pnpm y la compilación de producción terminó correctamente. No se hizo una prueba funcional de API ni se conectó la web a un backend.

```powershell
cd campsync-app
Copy-Item .env.example .env
pnpm install
pnpm run user:create
pnpm dev
```

### Publicación en Netlify con API persistente

Netlify publica la interfaz estática; la API Node y SQLite se alojan por separado. El archivo `render.yaml` configura un servicio Node con disco persistente. El plan gratuito de Render no admite discos persistentes, por lo que el servicio definido usa un plan de pago. Revisa el importe que muestra Render antes de crearlo.

1. En Render, crea un Blueprint desde este repositorio y revisa el servicio `campsync-api` antes de confirmar. El disco se monta en `/var/data` y la API escucha en el puerto 10000.
2. En la Shell del servicio, ejecuta `pnpm run user:create` una sola vez para crear el primer administrador. Usa una contraseña nueva; no reutilices credenciales locales.
3. En la configuración de entorno del sitio Netlify, define `CAMPSYNC_API_ORIGIN` como el origen HTTPS de la API Render, por ejemplo `https://campsync-api.onrender.com` (sin ruta final).
4. Configura el deploy de Netlify con el comando `pnpm run build:netlify` y directorio de publicación `dist`. El `netlify.toml` incluido ya declara esos valores. Al reconstruir, el script genera proxy de `/api/*` y `/webhooks/*` hacia la API.

La API Render debe conservar `APP_ORIGIN=https://campsync.netlify.app`, `DATABASE_PATH=/var/data/campsync.sqlite` y `NODE_ENV=production`, como define el Blueprint. No apuntes una base con datos reales a un servicio sin disco persistente.

Para una demostración separada con perfiles y tareas **completamente ficticios**, usa otra base de datos:

```powershell
$env:DATABASE_PATH = "./data/campsync-demo.sqlite"
pnpm run demo:create
pnpm dev
```

El panel muestra un banner `Modo demostración` por la marca `is_demo=1`. No ejecutes `demo:create` sobre una base que contenga datos reales.

`user:create` crea una asociación, sede opcional y primer administrador. Para producción, servir `pnpm build` detrás de HTTPS y ejecutar `pnpm start` con `NODE_ENV=production`; configura `APP_ORIGIN` con el origen público exacto, por ejemplo `https://servicio.asociacion.org`. En desarrollo se aceptan orígenes HTTP locales para `localhost`, `127.0.0.1` y `[::1]` en cualquier puerto, para permitir el proxy de Vite. Configurar `DATABASE_PATH` en un volumen persistente protegido y respaldarlo cifrado; probar restauración antes de un piloto. No usar `data/` en una carpeta pública.

No se incluyeron contraseñas ni tokens reales. Las sesiones usan tokens aleatorios almacenados como hash y cookie HttpOnly/SameSite. Antes del despliegue formal se debe añadir rotación de sesiones, MFA y gestión de secretos administrada.

## Variables y servicios faltantes

El panel opera sin servicios externos. Para integraciones reales el operador debe registrar/configurar:

- Meta WhatsApp Cloud API: aplicación, número, `WHATSAPP_APP_SECRET`, token de verificación, token de acceso y Phone Number ID. El webhook actual solo verifica `GET`, firma `POST` y deduplica IDs; no mantiene conversación ni responde.
- Google Cloud: OAuth consent screen, credenciales OAuth de asociación y URI de retorno HTTPS. La sincronización oficial aún no está implementada. Debe cifrar refresh tokens, escribir solo planes confirmados, guardar resultado/error e idempotencia por evento y manejar desconexión sin borrar planes locales.
- Proveedor de búsqueda elegido por la asociación: clave en entorno secreto. El adaptador aún no consulta web ni guarda fuentes. No mandar teléfonos, códigos familiares u otro dato personal a una búsqueda.
- Proveedor de IA (decisión humana pendiente): no conectado. Cualquier proveedor deberá recibir solo datos mínimos autorizados y producir propuestas que la familia pueda editar, rechazar o pausar.

## Datos y privacidad

La migración `server/migrations/001_initial.sql` cubre asociaciones, sedes, roles, familias codificadas, integrantes/perfiles confirmados, tareas y fases, cobertura y relevos, versiones y aprobaciones, incidencias, catálogo local y verificación, consentimientos, mediciones, conexiones/calendario, webhooks y auditoría.

No se guarda por defecto conversación, nombres reales, teléfono ni datos sensibles. La app no tiene todavía ciclo automatizado de eliminación/corrección, ni caducidad de consentimientos, ni backup/restore automatizado. Hasta acordar retención con la asociación, no usar datos sensibles ni cargar un piloto real. Para una baja, se deberá exportar lo autorizado, cerrar sesión, detener integraciones y ejecutar una eliminación revisada y auditada.

Permisos actuales: `admin` y `facilitator` pueden facilitar y registrar; `viewer` solo consulta. La propuesta nunca se convierte en confirmada por crearla. La clave de asociación se aplica en cada consulta y las claves foráneas impiden enlazar una familia de otra asociación.

## Medición

Fórmula: `(minutos antes − minutos después − minutos nuevos usados en coordinación/servicio) / 60`. El dashboard devuelve horas agregadas solo para registros con consentimiento, línea base comparable, titular adulto, cuidado cubierto, recursos verificados y aceptación. Conserva valores negativos. La comparación debe mantener tarea, persona, unidad, período y ciclo agrícola comparables; la app no afirma causalidad.

El formulario y la API de captura (`POST /api/measurements`) piden consentimiento para guardar y aceptación explícita, además del consentimiento separado para mujer-semana. Los registros calificables se agrupan por persona, semana ISO y ciclo; el panel muestra el promedio por mujer-semana y mantiene resultados negativos. Un dato no calificable queda fuera del promedio. Si no hay consentimiento de guardar o aceptación, no se almacena la medición.

## Guías y búsqueda

- `/guia-sin-conexion.html`: ficha vacía versión 0.1, utilizable impresa; resalta verificaciones pendientes y cobertura de cuidado.
- La guía de una propuesta se habilita únicamente cuando hay aprobación registrada y usa las mismas tareas del calendario confirmado.
- `POST /api/search` indica que no hay proveedor configurado. No se generan fuentes ni recursos locales ficticios.

## Referencias de diseño solicitadas

- [Motion for React](https://motion.dev/docs/react): animaciones de componentes locales, respetando reducción de movimiento.
- [21st.dev](https://21st.dev/): catálogo para tomar y adaptar componentes; no es una dependencia de ejecución de la aplicación.
- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): referencias de sistema visual aplicadas en los tokens y reglas locales. Su CLI no se instaló en este entorno.

## Endpoints disponibles

- `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`
- `GET /api/dashboard?period=30|90|all`, `GET/POST /api/families`, `GET/POST /api/families/:id/members`, `POST /api/families/:id/privacy`
- `GET/POST /api/plans`, `GET /api/plans/:id`, `POST /api/plans/:id/confirm`, `POST /api/plans/:id/reject`, `GET /api/plans/:id/print`
- `POST /api/measurements` (captura técnica sin formulario)
- `GET/POST /webhooks/whatsapp` (verificación/firma e idempotencia; no conversa)
- `POST /api/google/connect`, `POST /api/google/plans/:id/sync` (integración pendiente; bloquea calendarios no confirmados), `POST /api/search` (marcan configuración pendiente)

## Estado de alcance

**Implementado en el código:** dashboard sin cifras ficticias, login y roles, aislamiento por asociación/sede, registro codificado con consentimiento, preferencias confirmadas, borrador estructurado, roles completos por tarea, barrera de seguridad para turnos de cuidado, revisión y aprobación/rechazo explícito, guía imprimible tras aprobar, plantilla offline, esquema y auditoría básica, webhook verificado/deduplicado.

**Pendiente:** instalación/compilación por falta de npm en el entorno, UI de medición, búsqueda web con fuentes, agente conversacional de WhatsApp, envío de mensajes y audios, OAuth y sincronización Google, edición/versionado de propuestas, incidencias desde UI, catálogo local administrable, ejecución de solicitudes de corrección/eliminación, exportación agregada, políticas de retención y ciclo de backup/recuperación, MFA y provisión de usuarios adicionales, despliegue y pruebas con una asociación que consienta.

**Decisiones humanas:** territorio y lenguaje comunitario; política de consentimiento/retención/baja; quién valida recursos y con qué vigencia; proveedor de mensajería, búsqueda e IA; alcance de datos que se comparte con Google; proceso de verificación de resultados; si aceptar una confirmación capturada por facilitación o requerir un canal familiar independiente.
