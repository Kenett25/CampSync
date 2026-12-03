import { createServer } from 'node:http';
import { randomUUID, randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { webhookChallenge, validWebhookSignature, messageEventIds, recordWebhookEvents } from './integrations/whatsapp.mjs';
import { createGoogleCalendarAdapter } from './integrations/google-calendar.mjs';
import { createWebSearchProvider } from './integrations/web-search.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(process.env.DATABASE_PATH || join(root, '../data/campsync.sqlite'));
const db = await openDatabase(dataPath);
const googleCalendar=createGoogleCalendarAdapter({clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET});
const webSearch=createWebSearchProvider({provider:process.env.WEB_SEARCH_PROVIDER,apiKey:process.env.WEB_SEARCH_API_KEY});

const PORT = Number(process.env.PORT || 8787);
const rate = new Map();
const sendJson = (res, status, value) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
};
const getBody = async (req, limit = 64_000) => {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > limit) throw Object.assign(new Error('Solicitud demasiado grande'), { status: 413 });
  }
  try { return data ? JSON.parse(data) : {}; }
  catch { throw Object.assign(new Error('El cuerpo debe ser JSON válido'), { status: 400 }); }
};
const tokenDigest = (v) => createHash('sha256').update(v).digest('hex');
const audit = (user, action, type, id, detail = {}) => db.prepare(
  'INSERT INTO audit_log(id,association_id,user_id,action,entity_type,entity_id,detail_json) VALUES(?,?,?,?,?,?,?)',
).run(randomUUID(), user.association_id, user.id, action, type, id, JSON.stringify(detail));
const verifyPassword = (password, stored) => {
  const [kind, salt, hash] = String(stored).split(':');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};
const getSession = (req) => {
  const raw = req.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('campsync_session='))?.slice('campsync_session='.length);
  if (!raw) return null;
  const key = tokenDigest(raw);
  const value = db.prepare(`SELECT u.id,u.association_id,u.site_id,u.email,u.display_name,u.role,s.expires_at
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?`).get(key);
  if (!value || Date.parse(`${value.expires_at}Z`) < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash=?').run(key);
    return null;
  }
  return value;
};
const requireUser = (req) => {
  const user = getSession(req);
  if (!user) throw Object.assign(new Error('Inicia sesión para continuar'), { status: 401 });
  return user;
};
const requireWrite = (user) => {
  if (!['admin','facilitator'].includes(user.role)) throw Object.assign(new Error('Tu rol permite solo lectura'), { status: 403 });
};
const famInScope = (user, familyId) => db.prepare('SELECT * FROM families WHERE id=? AND association_id=? AND status="active"').get(familyId,user.association_id);
const taskMember = (familyId, memberId) => memberId && db.prepare('SELECT * FROM family_members WHERE id=? AND family_id=? AND consent_status="granted"').get(memberId,familyId);
const adult = (familyId, memberId) => { const m=taskMember(familyId,memberId); return !!m && m.adult_confirmed===1; };
const getTasks = (planId) => db.prepare(`SELECT t.*, fm.display_code owner_code, care.display_code care_code,
  relief.display_code relief_code FROM tasks t
  LEFT JOIN family_members fm ON fm.id=t.owner_member_id
  LEFT JOIN family_members care ON care.id=t.adult_care_member_id
  LEFT JOIN family_members relief ON relief.id=t.relief_member_id WHERE t.plan_id=? ORDER BY t.starts_at,t.title`).all(planId)
  .map(t => ({...t, phases: db.prepare('SELECT sequence,label FROM task_phases WHERE task_id=? ORDER BY sequence').all(t.id)}));

const api = async (req, res, url) => {
  const path = url.pathname;
  const origin=req.headers.origin;
  if(req.method!=='GET'&&origin){
    let parsedOrigin;
    try{parsedOrigin=new URL(origin);}catch{throw Object.assign(new Error('Origen de solicitud no válido'),{status:403});}
    const configuredOrigin=process.env.APP_ORIGIN;
    const allowed=configuredOrigin
      ? parsedOrigin.origin===new URL(configuredOrigin).origin
      : process.env.NODE_ENV==='production'
        ? parsedOrigin.host===req.headers.host&&parsedOrigin.protocol===(req.socket.encrypted?'https:':'http:')
        : parsedOrigin.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(parsedOrigin.hostname);
    if(!allowed)throw Object.assign(new Error('Origen de solicitud no válido'),{status:403});
  }
  if (req.method === 'GET' && path === '/api/health') return sendJson(res,200,{ok:true,service:'campsync',database:'connected'});
  if (req.method === 'POST' && path === '/api/auth/login') {
    const ip = req.socket.remoteAddress || 'unknown', now=Date.now();
    const item=rate.get(ip)||{count:0,expires:now+60_000};
    if(item.expires<now){item.count=0;item.expires=now+60_000;}
    if(++item.count>8){rate.set(ip,item);return sendJson(res,429,{error:'Demasiados intentos. Espera un minuto.'});}
    rate.set(ip,item);
    const body=await getBody(req), email=String(body.email||'').trim().toLowerCase();
    const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if(!user||!verifyPassword(String(body.password||''),user.password_hash)) return sendJson(res,401,{error:'Correo o contraseña incorrectos'});
    const token=randomBytes(32).toString('base64url'), expires=new Date(Date.now()+12*60*60*1000).toISOString();
    db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(tokenDigest(token),user.id,expires.slice(0,19).replace('T',' '));
    res.setHeader('set-cookie',`campsync_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${process.env.NODE_ENV==='production'?'; Secure':''}`);
    return sendJson(res,200,{user:{id:user.id,associationId:user.association_id,siteId:user.site_id,email:user.email,name:user.display_name,role:user.role}});
  }
  const user=requireUser(req);
  if(req.method==='POST'&&path==='/api/auth/logout'){
    const raw=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('campsync_session='))?.slice('campsync_session='.length); if(raw) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenDigest(raw));
    res.setHeader('set-cookie','campsync_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return sendJson(res,200,{ok:true});
  }
  if(req.method==='GET'&&path==='/api/me') return sendJson(res,200,{user:{id:user.id,associationId:user.association_id,siteId:user.site_id,email:user.email,name:user.display_name,role:user.role}});
  if(req.method==='GET'&&path==='/api/dashboard'){
    const association=db.prepare('SELECT is_demo FROM associations WHERE id=?').get(user.association_id);
    const period=url.searchParams.get('period')||'30';
    if(!['30','90','all'].includes(period))throw Object.assign(new Error('Período de medición no válido'),{status:400});
    const fromDate=period==='all'?null:new Date(Date.now()-Number(period)*24*60*60*1000).toISOString().slice(0,10);
    const scope=user.site_id?' AND site_id=?':'',args=user.site_id?[user.association_id,user.site_id]:[user.association_id];
    const families=db.prepare(`SELECT COUNT(*) n FROM families WHERE association_id=? AND status='active'${scope}`).get(...args).n;
    const plans=db.prepare(`SELECT p.status,COUNT(*) n FROM plans p JOIN families f ON f.id=p.family_id WHERE p.association_id=?${user.site_id?' AND f.site_id=?':''} GROUP BY p.status`).all(...(user.site_id?[user.association_id,user.site_id]:[user.association_id])), counts=Object.fromEntries(plans.map(x=>[x.status,x.n]));
    const measureArgs=[user.association_id,...(user.site_id?[user.site_id]:[]),...(fromDate?[fromDate]:[])];
    const measures=db.prepare(`WITH scoped AS (
      SELECT *,CASE WHEN consented=1 AND woman_metric_opt_in=1 AND baseline_comparable=1 AND adult_owner_agreed=1 AND care_covered=1 AND resources_verified=1 AND accepted=1 AND minutes_before IS NOT NULL AND minutes_after IS NOT NULL THEN 1 ELSE 0 END qualified,
      (minutes_before-minutes_after-new_service_minutes)/60.0 net_hours
      FROM measurements WHERE association_id=?${user.site_id?' AND family_id IN (SELECT id FROM families WHERE site_id=?)':''}${fromDate?' AND date(observed_at)>=date(?)':''} AND datetime(observed_at)<=datetime('now')
    ), weeks AS (
      SELECT member_id,period_label,season,SUM(net_hours) net_hours FROM scoped WHERE qualified=1 GROUP BY member_id,period_label,season
    )
    SELECT (SELECT COUNT(*) FROM scoped) n,(SELECT SUM(qualified) FROM scoped) qualified,
      (SELECT AVG(net_hours) FROM weeks) mean_week_hours,
      (SELECT COUNT(*) FROM weeks WHERE net_hours<0) negative_weeks FROM scoped`).get(...measureArgs);
    const incidents=db.prepare(`SELECT COUNT(*) n FROM incidents i JOIN plans p ON p.id=i.plan_id JOIN families f ON f.id=p.family_id WHERE p.association_id=? AND i.created_at>=datetime('now','-30 days')${user.site_id?' AND f.site_id=?':''}`).get(...(user.site_id?[user.association_id,user.site_id]:[user.association_id])).n;
    return sendJson(res,200,{isDemo:association?.is_demo===1,period,families,proposed:counts.proposed||0,confirmed:counts.confirmed||0,rejected:counts.rejected||0,incidents,measurements:measures.qualified||0,measurementTotal:measures.n||0,metrics:{hoursNet:measures.mean_week_hours??null,negative:measures.negative_weeks||0,notQualifiable:Math.max(0,(measures.n||0)-(measures.qualified||0))}});
  }
  if(req.method==='GET'&&path==='/api/families'){
    const rows=db.prepare(`SELECT f.id,f.family_code,f.territory,f.status,f.site_id,f.created_at,(SELECT COUNT(*) FROM family_members m WHERE m.family_id=f.id) member_count FROM families f WHERE f.association_id=?${user.site_id?' AND f.site_id=?':''} ORDER BY f.created_at DESC`).all(...(user.site_id?[user.association_id,user.site_id]:[user.association_id]));
    return sendJson(res,200,{families:rows});
  }
  if(req.method==='POST'&&path==='/api/families'){
    requireWrite(user);const b=await getBody(req),code=String(b.code||'').trim().toUpperCase();
    if(!/^[A-Z0-9-]{3,24}$/.test(code)) throw Object.assign(new Error('Usa un código interno de 3 a 24 caracteres'),{status:400});
    const id=randomUUID();db.prepare('INSERT INTO families(id,association_id,site_id,family_code,territory) VALUES(?,?,?,?,?)').run(id,user.association_id,user.site_id||null,code,String(b.territory||'').trim()||null);
    audit(user,'family.created','family',id);return sendJson(res,201,{id,code});
  }
  const memberMatch=path.match(/^\/api\/families\/([^/]+)\/members$/);
  if(memberMatch&&req.method==='GET'){
    const fam=famInScope(user,memberMatch[1]);if(!fam||(user.site_id&&fam.site_id!==user.site_id))throw Object.assign(new Error('Familia no encontrada'),{status:404});
    const members=db.prepare('SELECT id,display_code,adult_confirmed,consent_status FROM family_members WHERE family_id=? ORDER BY display_code').all(fam.id).map(m=>({...m,preferences:db.prepare('SELECT kind,value FROM member_preferences WHERE member_id=? AND (expires_at IS NULL OR datetime(expires_at)>datetime(\'now\')) ORDER BY kind,value').all(m.id)}));
    return sendJson(res,200,{members});
  }
  if(memberMatch&&req.method==='POST'){
    requireWrite(user);const fam=famInScope(user,memberMatch[1]);if(!fam||(user.site_id&&fam.site_id!==user.site_id))throw Object.assign(new Error('Familia no encontrada'),{status:404});
    const b=await getBody(req),code=String(b.code||'').trim().toUpperCase();
    if(!/^[A-Z0-9-]{1,20}$/.test(code)||b.consent!=='CONSENTIMIENTO EXPLÍCITO')throw Object.assign(new Error('Registra un código y confirma el consentimiento de registro'),{status:400});
    const id=randomUUID();db.prepare('INSERT INTO family_members(id,family_id,display_code,adult_confirmed,consent_status) VALUES(?,?,?,?,?)').run(id,fam.id,code,b.adultConfirmed===true?1:0,'granted');
    db.prepare('INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),fam.id,id,'member_profile','granted',user.id,'Consentimiento verbal confirmado en facilitación; no se almacenó conversación.');
    const prefInsert=db.prepare("INSERT INTO member_preferences(id,member_id,kind,value,confirmed_at,expires_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP,datetime('now','+90 days'))");
    for(const kind of ['skill','availability','preference','limit']) for(const value of String(b.preferences?.[kind]||'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean).slice(0,20)) prefInsert.run(randomUUID(),id,kind,value.slice(0,240));
    audit(user,'member.created','member',id);return sendJson(res,201,{id,code});
  }
  const privacyMatch=path.match(/^\/api\/families\/([^/]+)\/privacy$/);
  if(privacyMatch&&req.method==='POST'){
    requireWrite(user);const fam=famInScope(user,privacyMatch[1]);if(!fam||(user.site_id&&fam.site_id!==user.site_id))throw Object.assign(new Error('Familia no encontrada'),{status:404});
    const b=await getBody(req);if(!['correction_requested','deletion_requested'].includes(b.request))throw Object.assign(new Error('Tipo de solicitud no válido'),{status:400});
    if(b.memberId&&!taskMember(fam.id,b.memberId))throw Object.assign(new Error('Integrante no encontrado'),{status:404});
    const id=randomUUID();db.prepare('INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)').run(id,fam.id,b.memberId||null,'privacy_request',b.request,user.id,String(b.category||'solicitud recibida').slice(0,80));
    audit(user,`privacy.${b.request}`,'family',fam.id,{memberId:b.memberId||null});return sendJson(res,202,{id,status:b.request,message:'Solicitud registrada para gestión por la asociación.'});
  }
  if(req.method==='GET'&&path==='/api/plans'){
    const rows=db.prepare(`SELECT p.id,p.family_id,p.period,p.version,p.status,p.created_at,f.family_code FROM plans p JOIN families f ON f.id=p.family_id WHERE p.association_id=?${user.site_id?' AND f.site_id=?':''} ORDER BY p.created_at DESC`).all(...(user.site_id?[user.association_id,user.site_id]:[user.association_id]));
    return sendJson(res,200,{plans:rows});
  }
  if(req.method==='POST'&&path==='/api/plans'){
    requireWrite(user);const b=await getBody(req),fam=famInScope(user,b.familyId);
    if(!fam||(user.site_id&&fam.site_id!==user.site_id))throw Object.assign(new Error('Familia no encontrada'),{status:404});
    if(!['day','week','month'].includes(b.period)||!Array.isArray(b.tasks)||!b.tasks.length)throw Object.assign(new Error('Elige período y agrega al menos una tarea'),{status:400});
    const planId=randomUUID(),insertPlan=db.prepare('INSERT INTO plans(id,association_id,family_id,period,status,proposed_by) VALUES(?,?,?,?,?,?)');
    const insertTask=db.prepare(`INSERT INTO tasks(id,plan_id,title,category,starts_at,ends_at,duration_minutes,owner_member_id,organizer_member_id,reminder_member_id,supervisor_member_id,care_needed,care_status,adult_care_member_id,relief_member_id,contingency) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insertPhase=db.prepare('INSERT INTO task_phases(id,task_id,sequence,label,owner_member_id) VALUES(?,?,?,?,?)');
    const tx=db.transaction(()=>{
      insertPlan.run(planId,user.association_id,fam.id,b.period,'proposed',user.id);
      for(const t of b.tasks){
        const title=String(t.title||'').trim();if(!title||!['home','care','field','other'].includes(t.category))throw Object.assign(new Error('Completa actividad y tipo'),{status:400});
        const ids=['owner','organizer','reminder','supervisor'].map(k=>t[k]||null);
        if(ids.some(id=>!id||!adult(fam.id,id)))throw Object.assign(new Error('Asigna responsable, organización, recordatorio y supervisión a personas adultas con consentimiento registrado'),{status:400});
        if(!Array.isArray(t.phases)||!t.phases.length)throw Object.assign(new Error('Incluye preparación, materiales, ejecución y cierre'),{status:400});
        const phaseText=t.phases.join(' ').toLowerCase();
        if(!phaseText.includes('prepar')||!phaseText.includes('material')||!phaseText.includes('ejecut')||!phaseText.includes('cerr'))throw Object.assign(new Error('Las fases deben incluir preparar, conseguir materiales, ejecutar y cerrar'),{status:400});
        if(t.durationMinutes!=null&&t.durationMinutes!==''&&(!Number.isFinite(Number(t.durationMinutes))||Number(t.durationMinutes)<0))throw Object.assign(new Error('La duración debe ser un número de minutos igual o mayor a 0'),{status:400});
        if(t.category==='care'&&!t.careNeeded)throw Object.assign(new Error('Una tarea de cuidado requiere cobertura y relevo acordados'),{status:409});
        if(t.careNeeded&& (t.careStatus!=='covered'||!adult(fam.id,t.adultCareMemberId)||!adult(fam.id,t.reliefMemberId)))throw Object.assign(new Error('El cuidado no tiene cobertura y relevo adulto confirmados. La propuesta se detuvo.'),{status:409});
        const id=randomUUID(),duration=t.durationMinutes!=null&&t.durationMinutes!==''&&Number.isFinite(Number(t.durationMinutes))?Number(t.durationMinutes):null;insertTask.run(id,planId,title,t.category,t.startsAt||null,t.endsAt||null,duration,...ids,t.careNeeded?1:0,t.careNeeded?'covered':'not_applicable',t.adultCareMemberId||null,t.reliefMemberId||null,String(t.contingency||'').trim()||null);
        if(t.startsAt&&t.endsAt){
          const start=Date.parse(t.startsAt),end=Date.parse(t.endsAt);
          if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Object.assign(new Error('Revisa las horas de inicio y cierre'),{status:400});
          const assigned=[...ids,...(t.careNeeded?[t.adultCareMemberId,t.reliefMemberId]:[])];
          const existing=db.prepare(`SELECT t.id,t.starts_at,t.ends_at,t.owner_member_id,t.organizer_member_id,t.reminder_member_id,t.supervisor_member_id,t.adult_care_member_id,t.relief_member_id FROM tasks t JOIN plans p ON p.id=t.plan_id WHERE p.family_id=? AND (p.status='confirmed' OR p.id=?) AND t.id<>? AND t.starts_at IS NOT NULL AND t.ends_at IS NOT NULL`).all(fam.id,planId,id);
          const collides=existing.some(other=>Date.parse(other.starts_at)<end&&Date.parse(other.ends_at)>start&&assigned.some(memberId=>memberId&&[other.owner_member_id,other.organizer_member_id,other.reminder_member_id,other.supervisor_member_id,other.adult_care_member_id,other.relief_member_id].includes(memberId)));
          if(collides)throw Object.assign(new Error('Hay un cruce con una responsabilidad ya confirmada. Ajusta la propuesta con la familia.'),{status:409});
        }
        t.phases.forEach((phase,i)=>{const label=String(phase).trim();if(!label)throw Object.assign(new Error('Las fases no pueden quedar vacías'),{status:400});insertPhase.run(randomUUID(),id,i+1,label,ids[0]);});
      }
      audit(user,'plan.proposed','plan',planId,{period:b.period});
    });tx();return sendJson(res,201,{id:planId,status:'proposed'});
  }
  const planMatch=path.match(/^\/api\/plans\/([^/]+)(?:\/(confirm|reject|print))?$/);
  if(planMatch){
    const plan=db.prepare('SELECT p.*,f.family_code,f.territory,f.site_id FROM plans p JOIN families f ON f.id=p.family_id WHERE p.id=? AND p.association_id=?').get(planMatch[1],user.association_id);
    if(!plan||(user.site_id&&plan.site_id!==user.site_id))throw Object.assign(new Error('Calendario no encontrado'),{status:404});
    if(req.method==='GET'&&!planMatch[2])return sendJson(res,200,{plan,tasks:getTasks(plan.id)});
    if(req.method==='GET'&&planMatch[2]==='print'){
      if(plan.status!=='confirmed')throw Object.assign(new Error('La guía se puede imprimir cuando la familia confirme'),{status:409});
      return sendJson(res,200,{plan,tasks:getTasks(plan.id),members:db.prepare('SELECT id,display_code FROM family_members WHERE family_id=?').all(plan.family_id)});
    }
    if(req.method==='POST'&&['confirm','reject'].includes(planMatch[2])){
      requireWrite(user);const b=await getBody(req),member=taskMember(plan.family_id,b.memberId);
      if(plan.status!=='proposed')throw Object.assign(new Error('Solo se puede decidir una propuesta vigente'),{status:409});
      if(!member||!member.adult_confirmed||(planMatch[2]==='confirm'&&String(b.confirmation||'').trim()!=='CONFIRMO ESTE CALENDARIO'))throw Object.assign(new Error('La decisión requiere una persona adulta registrada y, para aprobar, la frase exacta de confirmación familiar'),{status:400});
      if(planMatch[2]==='confirm'){
        const uncovered=db.prepare("SELECT COUNT(*) n FROM tasks WHERE plan_id=? AND care_needed=1 AND (care_status!='covered' OR adult_care_member_id IS NULL OR relief_member_id IS NULL)").get(plan.id).n;
        if(uncovered)throw Object.assign(new Error('Hay un turno de cuidado sin cobertura segura. El calendario sigue pendiente.'),{status:409});
      }
      const decision=planMatch[2]==='confirm'?'approved':'rejected',status=planMatch[2]==='confirm'?'confirmed':'rejected';
      const tx=db.transaction(()=>{db.prepare('INSERT INTO approvals(id,plan_id,member_id,decision,text) VALUES(?,?,?,?,?)').run(randomUUID(),plan.id,member.id,decision,String(b.note||'').slice(0,500));db.prepare('UPDATE plans SET status=?,confirmed_by_member_id=?,confirmation_text=?,confirmed_at=CURRENT_TIMESTAMP WHERE id=?').run(status,member.id,decision==='approved'?'CONFIRMO ESTE CALENDARIO':'NO ACEPTO ESTE CALENDARIO',plan.id);audit(user,`plan.${status}`,'plan',plan.id,{memberCode:member.display_code});});
      tx();return sendJson(res,200,{id:plan.id,status});
    }
  }
  if(req.method==='POST'&&path==='/api/measurements'){
    requireWrite(user);const b=await getBody(req),fam=famInScope(user,b.familyId);
    if(!fam||(user.site_id&&fam.site_id!==user.site_id)||!taskMember(fam.id,b.memberId))throw Object.assign(new Error('Familia o integrante no encontrados'),{status:404});
    if(b.consented!==true||b.accepted!==true)throw Object.assign(new Error('No se guarda ninguna medición sin consentimiento explícito y aceptación de la participante.'),{status:409});
    for(const key of ['physicalEffort','mentalLoad'])if(b[key]!=null&&(!Number.isInteger(b[key])||b[key]<0||b[key]>10))throw Object.assign(new Error(`${key} debe estar entre 0 y 10`),{status:400});
    for(const key of ['minutesBefore','minutesAfter','newServiceMinutes','facilitationMinutes'])if(b[key]!=null&&(!Number.isFinite(Number(b[key]))||Number(b[key])<0))throw Object.assign(new Error(`${key} debe ser un valor de minutos igual o mayor a 0`),{status:400});
    if(!String(b.taskKey||'').trim()||!String(b.unit||'').trim()||!/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(String(b.period||''))||!String(b.season||'').trim())throw Object.assign(new Error('Registra tarea, unidad, semana ISO (AAAA-W##) y ciclo agrícola o “no aplica”'),{status:400});
    if(b.newServiceMinutes==null)throw Object.assign(new Error('Confirma los nuevos minutos de coordinación, incluso si son 0'),{status:400});
    const flags=[b.consented,b.womanMetricOptIn,b.baselineComparable,b.adultOwnerAgreed,b.careCovered,b.resourcesVerified,b.accepted].map(Boolean),id=randomUUID();
    const taskKey=String(b.taskKey).trim().slice(0,120),unit=String(b.unit).trim().slice(0,60),periodLabel=String(b.period).trim(),season=String(b.season).trim().slice(0,80);
    const duplicate=db.prepare("SELECT 1 FROM measurements WHERE member_id=? AND task_key=? AND unit=? AND period_label=? AND COALESCE(season,'')=?").get(b.memberId,taskKey,unit,periodLabel,season);
    if(duplicate)throw Object.assign(new Error('Ya existe una medición para esta persona, tarea, unidad, semana y ciclo'),{status:409});
    const tx=db.transaction(()=>{
      db.prepare(`INSERT INTO measurements(id,association_id,family_id,member_id,task_key,unit,period_label,season,minutes_before,minutes_after,new_service_minutes,facilitation_minutes,physical_effort_0_10,mental_load_0_10,reminders_count,supervision_count,consented,woman_metric_opt_in,baseline_comparable,adult_owner_agreed,care_covered,resources_verified,accepted,verified_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,user.association_id,fam.id,b.memberId,taskKey,unit,periodLabel,season,b.minutesBefore??null,b.minutesAfter??null,Number(b.newServiceMinutes),Number(b.facilitationMinutes)||0,b.physicalEffort??null,b.mentalLoad??null,Number(b.remindersCount)||0,Number(b.supervisionCount)||0,...flags.map(v=>v?1:0),user.id);
      if(b.consented)db.prepare('INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),fam.id,b.memberId,'measurement_recording','granted',user.id,'Consentimiento confirmado para esta medición.');
      if(b.womanMetricOptIn)db.prepare('INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),fam.id,b.memberId,'women_week_indicator','granted',user.id,'Consentimiento específico confirmado para incluir el indicador.');
      audit(user,'measurement.recorded','measurement',id,{taskKey,periodLabel,season});
    });tx();return sendJson(res,201,{id,qualifiable:flags.every(Boolean)&&b.minutesBefore!=null&&b.minutesAfter!=null});
  }
  if(req.method==='POST'&&path==='/api/google/connect')return sendJson(res,501,await googleCalendar.connect());
  const googleSync=path.match(/^\/api\/google\/plans\/([^/]+)\/sync$/);
  if(req.method==='POST'&&googleSync){
    const plan=db.prepare('SELECT p.status,f.site_id FROM plans p JOIN families f ON f.id=p.family_id WHERE p.id=? AND p.association_id=?').get(googleSync[1],user.association_id);
    if(!plan||(user.site_id&&plan.site_id!==user.site_id))throw Object.assign(new Error('Calendario no encontrado'),{status:404});
    const result=await googleCalendar.syncConfirmedPlan({planStatus:plan.status});
    return sendJson(res,result.status==='blocked'?409:result.status==='unconfigured'?503:501,result);
  }
  if(req.method==='POST'&&path==='/api/search')return sendJson(res,503,await webSearch.search());
  return sendJson(res,404,{error:'Ruta no encontrada'});
};

const server=createServer(async(req,res)=>{
  res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy','no-referrer');res.setHeader('x-frame-options','DENY');res.setHeader('permissions-policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('content-security-policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  if(process.env.NODE_ENV==='production')res.setHeader('strict-transport-security','max-age=31536000; includeSubDomains');
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/'))return await api(req,res,url);
    if(req.method==='GET'&&url.pathname==='/webhooks/whatsapp'){
      const challenge=webhookChallenge(url,process.env.WHATSAPP_VERIFY_TOKEN),okay=challenge!==null;res.writeHead(okay?200:403,{'content-type':'text/plain'});return res.end(okay?challenge:'Forbidden');
    }
    if(req.method==='POST'&&url.pathname==='/webhooks/whatsapp'){
      if(!process.env.WHATSAPP_APP_SECRET)return sendJson(res,503,{error:'Webhook de WhatsApp sin configurar'});
      const raw=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>2_000_000)return sendJson(res,413,{error:'Webhook demasiado grande'});raw.push(c);}const data=Buffer.concat(raw),sig=req.headers['x-hub-signature-256'];
      if(!validWebhookSignature(data,sig,process.env.WHATSAPP_APP_SECRET))return sendJson(res,401,{error:'Firma inválida'});
      let body;try{body=JSON.parse(data.toString('utf8'));}catch{return sendJson(res,400,{error:'JSON inválido'});}
      const inserted=recordWebhookEvents(db,messageEventIds(body));
      return sendJson(res,200,{received:true,newEvents:inserted});
    }
    const dist=resolve(root,'../dist'),decoded=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname),target=resolve(dist,`.${decoded.replaceAll('/',sep)}`),rel=relative(dist,target);
    if(rel.startsWith('..')||isAbsolute(rel))return sendJson(res,400,{error:'Ruta inválida'});
    try{await stat(target);const content=await readFile(target);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[extname(target)]||'application/octet-stream'),'cache-control':'no-cache'});return res.end(content);}
    catch{return sendJson(res,404,{error:'Construye la aplicación web con npm run build'});}
  }catch(error){const status=error.status||500;if(status>=500)console.error('CampSync request failed:',error.message);if(!res.headersSent)sendJson(res,status,{error:status>=500?'Error interno; no se guardó el contenido de la conversación.':error.message});}
});
server.listen(PORT,()=>console.log(`CampSync API en http://localhost:${PORT}`));
