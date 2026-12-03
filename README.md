# CampSync · Tiempo Compartido

Prototipo privado para asociaciones que facilitan la planificación familiar de tareas domésticas, cuidado y trabajo agrícola. Incluye datos demo ficticios, integración opcional de Gemini y agente de WhatsApp conectado mediante Wati. Google Calendar aún no está conectado.

## Lo que encontré antes de construir

La raíz no contenía una aplicación ni instrucciones `AGENTS.md`; sí había documentos del reto, notas de investigación y una ruta CampSync en HTML/PDF. Se creó esta aplicación en una carpeta nueva para dejar intactos esos materiales. La paleta recoge los colores ya usados en el prototipo anterior.

## Arquitectura

- **Web:** React 19 + Vite; Motion para transiciones y reducción de movimiento; CSS local adaptable a móvil.
- **API:** Cloudflare Worker para el sitio público y servidor HTTP nativo de Node.js para desarrollo local; validación explícita, sesión aleatoria en cookie HttpOnly, límites básicos de inicio de sesión y autorización por rol.
- **Datos:** PostgreSQL de Supabase desde Cloudflare Workers mediante Hyperdrive y Postgres.js. D1 queda disponible como fallback. Toda consulta de organización pasa por `association_id`; los usuarios asignados a sede se limitan a esa sede.
- **Integraciones:** chat opcional con Gemini por API y agente de WhatsApp con consentimiento explícito, conectado mediante Wati. El bot solo reenvía el mensaje a Gemini después de recibir `ACEPTAR`. No recibe datos familiares ni guarda el texto del chat. Google Calendar y búsqueda web siguen pendientes.
- **Impresión:** guía vacía offline y guía de calendario confirmado generada desde la misma respuesta que revisó la familia.
- **Diseño de interfaz:** Motion anima entradas breves con reducción de movimiento; los componentes visuales se construyeron con patrones adaptados del catálogo 21st.dev; las decisiones de diseño y accesibilidad se documentan en [design-system/campsync/MASTER.md](design-system/campsync/MASTER.md) siguiendo el enfoque de UI UX Pro Max. No se necesita llamar esos sitios al abrir la aplicación.

SQLite simplifica la operación local. El despliegue de demostración usa PostgreSQL administrado en Supabase mediante Hyperdrive.

## Flujo mínimo implementado

1. Crear una asociación/administrador desde la terminal.
2. Iniciar sesión y registrar un código de familia.
3. Añadir perfiles con códigos, consentimiento y preferencias opcionales confirmadas (habilidades, disponibilidad, preferencias y límites), con vigencia inicial de 90 días.
4. Crear una propuesta de día, semana o mes con tareas, fases, horarios y personas adultas para responsabilidad, organización, recordatorios y supervisión.
5. Si una tarea necesita cuidado, registrar responsable adulto, relevo adulto y contingencia. Un cuidado descubierto detiene la propuesta.
6. Revisar la propuesta con una persona adulta de la familia. La interfaz pide la frase **CONFIRMO ESTE CALENDARIO**; aceptar o rechazar queda auditado.
7. Solo confirmado habilita la guía imprimible. Google Calendar aún no está conectado.

El registro es estructurado, no un chat de IA. El facilitador debe preguntar y transcribir solo respuestas autorizadas. No se almacena conversación completa.

## Requisitos y ejecución

Se requiere Node.js 22.13 o posterior y npm o pnpm. La compilación de producción y la conexión pública con Supabase se verificaron; el acceso demo respondió correctamente.

```powershell
cd campsync-app
Copy-Item .env.example .env
pnpm install
pnpm run user:create
pnpm dev
```

### Supabase, Cloudflare Workers y Netlify

Netlify sirve la interfaz y Cloudflare Workers ejecuta la API. El proyecto Supabase `CampSync Demo` tiene aplicada la migración, Hyperdrive está enlazado y el Worker ya responde con la base de datos conectada. Para reproducir la configuración en otro entorno:

1. Crea un proyecto en Supabase y abre su **SQL Editor**. Ejecuta el contenido de `supabase/migrations/202612020001_campsync.sql` una sola vez. Incluye el esquema y datos de prueba totalmente ficticios.
2. En Supabase, abre **Connect** y copia la cadena del **Shared Pooler** en modo **Transaction** (puerto 6543). En Cloudflare, crea una conexión Hyperdrive con esa cadena. Conserva el usuario y contraseña solo en los paneles oficiales; no los pegues en chat ni los guardes en Git.
3. Agrega el binding que Cloudflare genere a `wrangler.jsonc`:

   ```jsonc
   "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "ID_GENERADO_POR_CLOUDFLARE" }]
   ```

   El Worker usa consultas preparadas con Postgres.js a través de Hyperdrive. Al detectar `HYPERDRIVE`, usa Supabase; de lo contrario, mantiene D1 como fallback.
4. Configura los secretos del Worker en Cloudflare Dashboard → Workers → `campsync-api` → Settings → Variables and Secrets. Para Gemini usa `GEMINI_API_KEY`. Para Wati usa `WATI_API_TOKEN`; el Worker también acepta el nombre existente `WHATSAPP_ACCESS_TOKEN`. Para la alternativa Meta usa `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`. El modelo Gemini opcional es `GEMINI_MODEL` (por defecto `gemini-3.8-flash`).
5. Configura `CAMPSYNC_API_ORIGIN=https://campsync-api.campsync.workers.dev` en Netlify para enrutar `/api/*` y `/webhooks/*` al Worker, y vuelve a publicar el sitio.

El canal Wati y el webhook de entrada están habilitados. Gemini está integrado, aunque el proveedor puede devolver errores temporales de disponibilidad; la alternativa Meta requiere su propia configuración.

Acceso de prueba luego de ejecutar la migración: `demo@campsync.test` / `CampSyncDemo2026!`. Es una cuenta compartida de administración con datos inventados; no ingreses información real.

Para una demostración separada con perfiles y tareas **completamente ficticios**, usa otra base de datos:

```powershell
$env:DATABASE_PATH = "./data/campsync-demo.sqlite"
pnpm run demo:create
pnpm dev
```

El panel muestra un banner `Modo demostración` por la marca `is_demo=1`. No ejecutes `demo:create` sobre una base que contenga datos reales.

`user:create` crea una asociación, sede opcional y primer administrador. Para producción, servir `pnpm build` detrás de HTTPS y ejecutar `pnpm start` con `NODE_ENV=production`; configura `APP_ORIGIN` con el origen público exacto, por ejemplo `https://servicio.asociacion.org`. En desarrollo se aceptan orígenes HTTP locales para `localhost`, `127.0.0.1` y `[::1]` en cualquier puerto, para permitir el proxy de Vite. Configurar `DATABASE_PATH` en un volumen persistente protegido y respaldarlo cifrado; probar restauración antes de un piloto. No usar `data/` en una carpeta pública.

No se incluyeron contraseñas ni tokens reales. Las sesiones usan tokens aleatorios almacenados como hash y cookie HttpOnly/SameSite. Antes del despliegue formal se debe añadir rotación de sesiones, MFA y gestión de secretos administrada.

## Gemini y WhatsApp

El chat web requiere sesión iniciada y una casilla de consentimiento. Cada envío va a Gemini con un prompt general; el modelo no recibe contexto de familias, planes o perfiles. El historial permanece solo en el navegador mientras la pantalla está abierta. El Worker limita a 10 preguntas por minuto por usuario. Configura `GEMINI_API_KEY` como secreto de Cloudflare, nunca como variable de Vite ni valor dentro del repositorio.

- Wati: canal WhatsApp y webhook de mensajes entrantes conectados al Worker en `https://campsync-api.campsync.workers.dev/webhooks/wati`. El secreto de API se guarda en Cloudflare como `WATI_API_TOKEN` (el Worker también reconoce el secreto ya existente `WHATSAPP_ACCESS_TOKEN`). El bot pide `ACEPTAR` antes de enviar mensajes a Gemini y responde a `PARAR`/`BAJA`/`STOP`/`CANCELAR` para retirar el consentimiento. No guarda el texto del chat ni el teléfono; guarda hashes para deduplicación, consentimiento y límites de uso.
- Meta WhatsApp Cloud API sigue disponible como alternativa mediante `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`.
- La conexión con Wati está habilitada. Gemini puede rechazar temporalmente solicitudes por disponibilidad del proveedor; el webhook no permite que el modelo consulte bases de datos ni modifique CampSync.
- Google Cloud: OAuth consent screen, credenciales OAuth de asociación y URI de retorno HTTPS. La sincronización oficial aún no está implementada. Debe cifrar refresh tokens, escribir solo planes confirmados, guardar resultado/error e idempotencia por evento y manejar desconexión sin borrar planes locales.
- Proveedor de búsqueda elegido por la asociación: todavía no consulta web ni guarda fuentes. No mandar teléfonos, códigos familiares u otro dato personal a una búsqueda.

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

- `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, `POST /api/assistant/chat` (requiere consentimiento para enviar a Gemini)
- `GET /api/dashboard?period=30|90|all`, `GET/POST /api/families`, `GET/POST /api/families/:id/members`, `POST /api/families/:id/privacy`
- `GET/POST /api/plans`, `GET /api/plans/:id`, `POST /api/plans/:id/confirm`, `POST /api/plans/:id/reject`, `GET /api/plans/:id/print`
- `POST /api/measurements` (captura técnica sin formulario)
- `GET/POST /webhooks/whatsapp` y `GET/POST /webhooks/wati` (autenticación, idempotencia, consentimiento y respuesta de Gemini)
- `POST /api/google/connect`, `POST /api/google/plans/:id/sync` (integración pendiente; bloquea calendarios no confirmados), `POST /api/search` (marcan configuración pendiente)

## Estado de alcance

**Implementado en el código:** dashboard sin cifras ficticias, login y roles, aislamiento por asociación/sede, registro codificado con consentimiento, preferencias confirmadas, borrador estructurado, roles completos por tarea, barrera de seguridad para turnos de cuidado, revisión y aprobación/rechazo explícito, guía imprimible tras aprobar, plantilla offline, esquema y auditoría básica, conexión Supabase por Hyperdrive, chat de Gemini con consentimiento y agente de WhatsApp vía Wati con webhook de entrada, deduplicación, consentimiento y baja por comando.

**Pendiente:** disponibilidad estable del proveedor Gemini; configuración opcional de Meta WhatsApp; UI de medición, búsqueda web con fuentes, audios, OAuth y sincronización Google, edición/versionado de propuestas, incidencias desde UI, catálogo local administrable, ejecución de solicitudes de corrección/eliminación, exportación agregada, políticas de retención y ciclo de backup/recuperación, MFA y provisión de usuarios adicionales.

**Decisiones humanas:** territorio y lenguaje comunitario; política de consentimiento/retención/baja; quién valida recursos y con qué vigencia; proveedor de mensajería, búsqueda e IA; alcance de datos que se comparte con Google; proceso de verificación de resultados; si aceptar una confirmación capturada por facilitación o requerir un canal familiar independiente.
