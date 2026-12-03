BEGIN;
CREATE TABLE IF NOT EXISTS associations (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)), created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  name TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(id, association_id)
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  site_id TEXT, email TEXT NOT NULL, display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','facilitator','viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(email),
  FOREIGN KEY(site_id, association_id) REFERENCES sites(id, association_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  site_id TEXT, family_code TEXT NOT NULL, territory TEXT, status TEXT NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','paused','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(association_id,family_code), UNIQUE(id,association_id),
  FOREIGN KEY(site_id, association_id) REFERENCES sites(id, association_id)
);
CREATE TABLE IF NOT EXISTS family_members (
  id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  display_code TEXT NOT NULL, adult_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(adult_confirmed IN (0,1)),
  consent_status TEXT NOT NULL DEFAULT 'pending' CHECK(consent_status IN ('pending','granted','withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(family_id,display_code), UNIQUE(id,family_id)
);
CREATE TABLE IF NOT EXISTS member_preferences (
  id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('skill','availability','preference','limit')),
  value TEXT NOT NULL, confirmed_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  member_id TEXT REFERENCES family_members(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('granted','withdrawn','correction_requested','deletion_requested')),
  recorded_by TEXT NOT NULL REFERENCES users(id), recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  details TEXT
);
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL, period TEXT NOT NULL CHECK(period IN ('day','week','month')),
  version INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','proposed','confirmed','rejected','paused')),
  proposed_by TEXT NOT NULL REFERENCES users(id), confirmed_by_member_id TEXT,
  confirmation_text TEXT, confirmed_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(family_id, association_id) REFERENCES families(id, association_id),
  FOREIGN KEY(confirmed_by_member_id, family_id) REFERENCES family_members(id,family_id),
  UNIQUE(id,association_id)
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('home','care','field','other')),
  starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ, duration_minutes INTEGER CHECK(duration_minutes IS NULL OR duration_minutes >= 0),
  owner_member_id TEXT, organizer_member_id TEXT, reminder_member_id TEXT, supervisor_member_id TEXT,
  care_needed INTEGER NOT NULL DEFAULT 0 CHECK(care_needed IN (0,1)),
  care_status TEXT NOT NULL DEFAULT 'not_applicable' CHECK(care_status IN ('not_applicable','covered','uncovered','pending')),
  adult_care_member_id TEXT, relief_member_id TEXT, contingency TEXT,
  FOREIGN KEY(owner_member_id) REFERENCES family_members(id),
  FOREIGN KEY(organizer_member_id) REFERENCES family_members(id),
  FOREIGN KEY(reminder_member_id) REFERENCES family_members(id),
  FOREIGN KEY(supervisor_member_id) REFERENCES family_members(id),
  FOREIGN KEY(adult_care_member_id) REFERENCES family_members(id),
  FOREIGN KEY(relief_member_id) REFERENCES family_members(id)
);
CREATE TABLE IF NOT EXISTS task_phases (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL, label TEXT NOT NULL, owner_member_id TEXT,
  FOREIGN KEY(owner_member_id) REFERENCES family_members(id), UNIQUE(task_id,sequence)
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES family_members(id), decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
  text TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL, category TEXT NOT NULL,
  response TEXT, care_safe INTEGER NOT NULL DEFAULT 0 CHECK(care_safe IN (0,1)), created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS local_resources (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, label TEXT NOT NULL, territory TEXT NOT NULL, source_url TEXT,
  source_note TEXT, valid_from TEXT, valid_until TEXT, verified_by TEXT NOT NULL REFERENCES users(id),
  verified_at TIMESTAMPTZ NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('verified','pending','expired'))
);
CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL, member_id TEXT NOT NULL REFERENCES family_members(id), task_key TEXT NOT NULL,
  unit TEXT NOT NULL, period_label TEXT NOT NULL, season TEXT, minutes_before REAL, minutes_after REAL,
  new_service_minutes REAL NOT NULL DEFAULT 0, facilitation_minutes REAL NOT NULL DEFAULT 0,
  physical_effort_0_10 INTEGER, mental_load_0_10 INTEGER, reminders_count INTEGER NOT NULL DEFAULT 0,
  supervision_count INTEGER NOT NULL DEFAULT 0, consented INTEGER NOT NULL DEFAULT 0,
  woman_metric_opt_in INTEGER NOT NULL DEFAULT 0 CHECK(woman_metric_opt_in IN (0,1)),
  baseline_comparable INTEGER NOT NULL DEFAULT 0, adult_owner_agreed INTEGER NOT NULL DEFAULT 0,
  care_covered INTEGER NOT NULL DEFAULT 0, resources_verified INTEGER NOT NULL DEFAULT 0,
  accepted INTEGER NOT NULL DEFAULT 0, verified_by TEXT NOT NULL REFERENCES users(id),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(family_id, association_id) REFERENCES families(id, association_id)
);
CREATE TABLE IF NOT EXISTS google_connections (
  association_id TEXT PRIMARY KEY REFERENCES associations(id) ON DELETE CASCADE,
  refresh_token_ciphertext TEXT NOT NULL, connected_at TIMESTAMPTZ NOT NULL, disconnected_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS calendar_syncs (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES plans(id), idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('pending','success','error')), result_json TEXT, error_text TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS webhook_events (
  provider TEXT NOT NULL, event_id TEXT NOT NULL, received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(provider,event_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  user_id TEXT, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT,
  detail_json TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_families_scope ON families(association_id,site_id);
CREATE INDEX IF NOT EXISTS idx_plans_scope ON plans(association_id,family_id,status);
CREATE INDEX IF NOT EXISTS idx_measurements_scope ON measurements(association_id,observed_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_measurement_week_key ON measurements(member_id,task_key,unit,period_label,(COALESCE(season,'')));

CREATE TABLE IF NOT EXISTS login_attempts (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO associations(id,name,is_demo)
VALUES('00000000-0000-4000-8000-000000000001','DEMO FICTICIO — Asociación de ejemplo',1);

INSERT INTO users(id,association_id,email,display_name,password_hash,role)
VALUES('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','demo@campsync.test','Administración demo','pbkdf2:100000:campsync-demo-2026:e958377c3151391d4c3c265a24a2d36edc937a4c15abf6030f692e09cf84121a','admin');

INSERT INTO families(id,association_id,family_code,territory)
VALUES('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','DEMO-FAM-01','Comunidad ficticia');

INSERT INTO family_members(id,family_id,display_code,adult_confirmed,consent_status)
VALUES
  ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','DEMO-ADULTO-01',1,'granted'),
  ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000003','DEMO-ADULTO-02',1,'granted');

INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details)
VALUES
  ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004','member_profile','granted','00000000-0000-4000-8000-000000000002','Consentimiento ficticio para probar la interfaz.'),
  ('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005','member_profile','granted','00000000-0000-4000-8000-000000000002','Consentimiento ficticio para probar la interfaz.');

INSERT INTO member_preferences(id,member_id,kind,value,confirmed_at,expires_at)
VALUES('00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000004','availability','Ejemplo ficticio: martes por la mañana',CURRENT_TIMESTAMP,NOW() + INTERVAL '90 days');

INSERT INTO plans(id,association_id,family_id,period,status,proposed_by)
VALUES('00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','week','proposed','00000000-0000-4000-8000-000000000002');

INSERT INTO tasks(id,plan_id,title,category,duration_minutes,owner_member_id,organizer_member_id,reminder_member_id,supervisor_member_id,care_needed,care_status,contingency)
VALUES('00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000009','EJEMPLO FICTICIO · Revisar herramientas antes de la jornada','field',30,'00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005',0,'not_applicable','Ejemplo: cambiar el horario si llueve.');

INSERT INTO task_phases(id,task_id,sequence,label,owner_member_id)
VALUES
  ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000010',1,'Preparar una lista','00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000010',2,'Confirmar materiales','00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000010',3,'Ejecutar la revisión','00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000010',4,'Cerrar la lista','00000000-0000-4000-8000-000000000004');

INSERT INTO audit_log(id,association_id,user_id,action,entity_type,entity_id,detail_json)
VALUES('00000000-0000-4000-8000-000000000015','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','demo.seeded','association','00000000-0000-4000-8000-000000000001','{"fictional":true}');

UPDATE users
SET password_hash = 'pbkdf2:100000:campsync-demo-2026:e958377c3151391d4c3c265a24a2d36edc937a4c15abf6030f692e09cf84121a'
WHERE email = 'demo@campsync.test'
  AND password_hash LIKE 'pbkdf2:120000:%';


CREATE TABLE IF NOT EXISTS assistant_rate_limits (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS whatsapp_ai_contacts (
  contact_hash TEXT PRIMARY KEY,
  consented INTEGER NOT NULL DEFAULT 0 CHECK(consented IN (0,1)),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS whatsapp_event_claims (
  event_hash TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('processing','sent','failed')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMIT;
