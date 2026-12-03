CREATE TABLE IF NOT EXISTS login_attempts (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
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
VALUES('00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000004','availability','Ejemplo ficticio: martes por la mañana',CURRENT_TIMESTAMP,datetime('now','+90 days'));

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
