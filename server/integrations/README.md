# Adaptadores externos

- **WhatsApp:** `whatsapp.mjs` contiene la verificación de `X-Hub-Signature-256`, el token de alta y la deduplicación de IDs. No responde ni envía contenido. Falta implementar WhatsApp Cloud API y configurar `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`.
- **Google Calendar:** `google-calendar.mjs` bloquea escrituras salvo estado `confirmed`, pero aún retorna `not_implemented`. La integración oficial debe usar OAuth por asociación, cifrado de tokens fuera de SQLite, idempotencia por plan/evento y registrar resultado/error en `calendar_syncs`. Desconectar no borra los planes locales.
- **Búsqueda web:** `web-search.mjs` es un adaptador configurable; hoy no consulta web. `/api/search` no inventa fuentes. El proveedor deberá guardar URL, fecha consultada, territorio y afirmación respaldada; nunca enviar identificadores familiares.
- **IA:** el primer flujo es estructurado, sin modelo conectado. Las sugerencias futuras deben quedar como propuestas editables y nunca confirmar calendarios.
