import { randomUUID, randomBytes, scryptSync } from 'node:crypto';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { openDatabase } from './db.mjs';

const file=resolve(process.env.DATABASE_PATH||'./data/campsync-demo.sqlite');
const db=await openDatabase(file);
const io=createInterface({input:stdin,output:stdout});
try{
  const displayName=String(await io.question('Nombre visible del administrador: ')).trim();
  const email=String(await io.question('Correo administrador: ')).trim().toLowerCase();
  const password=String(await io.question('Contraseña local (mínimo 12 caracteres): '));
  if(!displayName||!email.includes('@')||password.length<12)throw new Error('Completa nombre/correo y usa una contraseña de 12 caracteres o más.');
  if(db.prepare('SELECT COUNT(*) count FROM associations').get().count>0)throw new Error('La base seleccionada ya contiene asociaciones. Usa una ruta vacía y separada para la demostración.');
  const associationId=randomUUID(),userId=randomUUID(),familyId=randomUUID(),memberId=randomUUID(),planId=randomUUID(),taskId=randomUUID(),salt=randomBytes(16).toString('hex');
  const hash=`scrypt:${salt}:${scryptSync(password,salt,64).toString('hex')}`;
  const tx=db.transaction(()=>{
    db.prepare('INSERT INTO associations(id,name,is_demo) VALUES(?,?,1)').run(associationId,'DEMO FICTICIO — Asociación de ejemplo');
    db.prepare("INSERT INTO users(id,association_id,email,display_name,password_hash,role) VALUES(?,?,?,?,?,'admin')").run(userId,associationId,email,displayName,hash);
    db.prepare('INSERT INTO families(id,association_id,family_code,territory) VALUES(?,?,?,?)').run(familyId,associationId,'DEMO-FAM-01','Comunidad ficticia');
    db.prepare("INSERT INTO family_members(id,family_id,display_code,adult_confirmed,consent_status) VALUES(?,?,?,1,'granted')").run(memberId,familyId,'DEMO-ADULTO-01');
    db.prepare('INSERT INTO member_preferences(id,member_id,kind,value,confirmed_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)').run(randomUUID(),memberId,'availability','Ejemplo ficticio: martes por la mañana');
    db.prepare("INSERT INTO plans(id,association_id,family_id,period,status,proposed_by) VALUES(?,?,?,'week','proposed',?)").run(planId,associationId,familyId,userId);
    db.prepare(`INSERT INTO tasks(id,plan_id,title,category,duration_minutes,owner_member_id,organizer_member_id,reminder_member_id,supervisor_member_id,care_needed,care_status,contingency)
      VALUES(?,?,?,?,?,?,?,?,?,0,'not_applicable',?)`).run(taskId,planId,'EJEMPLO FICTICIO · Revisar herramientas antes de la jornada','field',30,memberId,memberId,memberId,memberId,'Si cambia la jornada, revisar el horario con la familia.');
    const phase=db.prepare('INSERT INTO task_phases(id,task_id,sequence,label,owner_member_id) VALUES(?,?,?,?,?)');
    ['Preparar una lista','Confirmar herramientas','Revisar disponibilidad','Cerrar la lista'].forEach((label,i)=>phase.run(randomUUID(),taskId,i+1,label,memberId));
  });tx();
  console.log(`Base ficticia creada en ${file}. Etiqueta visible: DEMO FICTICIO. No usar para registrar una familia real.`);
}finally{io.close();db.close();}
