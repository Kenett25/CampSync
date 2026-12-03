import { randomUUID, randomBytes, scryptSync } from 'node:crypto';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { openDatabase } from './db.mjs';

const file=resolve(process.env.DATABASE_PATH||'./data/campsync.sqlite');const db=await openDatabase(file);
const io=createInterface({input:stdin,output:stdout});
try{
  const assoc=String(await io.question('Nombre de la asociación: ')).trim(),site=String(await io.question('Sede (opcional): ')).trim(),name=String(await io.question('Nombre visible del usuario: ')).trim(),email=String(await io.question('Correo: ')).trim().toLowerCase(),password=String(await io.question('Contraseña (mínimo 12 caracteres): '));
  if(!assoc||!name||!email.includes('@')||password.length<12)throw new Error('Completa los campos y usa una contraseña de 12 caracteres o más.');
  const id=randomUUID(),assocId=randomUUID(),siteId=site?randomUUID():null,salt=randomBytes(16).toString('hex'),hash=`scrypt:${salt}:${scryptSync(password,salt,64).toString('hex')}`;
  const tx=db.transaction(()=>{db.prepare('INSERT INTO associations(id,name) VALUES(?,?)').run(assocId,assoc);if(siteId)db.prepare('INSERT INTO sites(id,association_id,name) VALUES(?,?,?)').run(siteId,assocId,site);db.prepare("INSERT INTO users(id,association_id,site_id,email,display_name,password_hash,role) VALUES(?,?,?,?,?,?,'admin')").run(id,assocId,siteId,email,name,hash);});tx();console.log('Usuario administrador creado. Las credenciales no se han guardado en el código.');
}finally{io.close();db.close();}
