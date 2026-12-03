import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot=dirname(fileURLToPath(import.meta.url));
export async function openDatabase(configuredPath){
  const file=resolve(configuredPath||join(serverRoot,'../data/campsync.sqlite'));
  await mkdir(dirname(file),{recursive:true});
  const db=new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  const applied=db.prepare('SELECT 1 FROM schema_migrations WHERE version=1').get();
  if(!applied){
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(await readFile(join(serverRoot,'migrations/001_initial.sql'),'utf8'));
      db.prepare('INSERT INTO schema_migrations(version,name) VALUES(1,?)').run('001_initial.sql');
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');db.close();throw error;}
  }
  return db;
}
