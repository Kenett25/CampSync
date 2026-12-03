# CampSync — código fuente

Código fuente del prototipo, reunido en un único documento Markdown. Cada sección corresponde al archivo indicado.

## `package.json`

```json
{
  "name": "campsync",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=22.13" },
  "scripts": {
    "dev": "concurrently -k \"npm:dev:server\" \"npm:dev:web\"",
    "dev:server": "node --env-file-if-exists=.env --watch server/index.mjs",
    "dev:web": "vite --host 0.0.0.0",
    "build": "vite build",
    "build:netlify": "pnpm run build && node scripts/write-netlify-redirects.mjs",
    "cf:dev": "wrangler dev",
    "cf:d1:create": "wrangler d1 create campsync",
    "cf:d1:migrate:local": "wrangler d1 migrations apply campsync --local",
    "cf:d1:migrate:remote": "wrangler d1 migrations apply campsync --remote",
    "cf:deploy": "wrangler deploy",
    "start": "node --env-file-if-exists=.env server/index.mjs",
    "user:create": "node --env-file-if-exists=.env server/create-user.mjs",
    "demo:create": "node --env-file-if-exists=.env server/create-demo.mjs"
  },
  "dependencies": {
    "motion": "^12.23.24",
    "react": "^19.2.0",
    "react-dom": "^19.2.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^5.0.0",
    "concurrently": "^9.2.1",
    "vite": "^7.1.0",
    "wrangler": "^4.51.0"
  }
}
```

## `pnpm-workspace.yaml`

```yaml
allowBuilds:
  esbuild: true
  workerd: true
verifyDepsBeforeRun: warn
```

## `wrangler.jsonc`

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "campsync-api",
  "main": "worker/index.js",
  "compatibility_date": "2026-12-02",
  "workers_dev": true,
  "vars": { "APP_ORIGIN": "https://campsync.netlify.app" },
  "observability": { "enabled": true },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "campsync",
      "database_id": "4a18a0e7-e899-41f5-9a62-513ae7247b70",
      "migrations_dir": "cloudflare/migrations"
    }
  ]
}
```

## `vite.config.js`

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
```

## `netlify.toml`

```toml
[build]
  command = "pnpm run build:netlify"
  publish = "dist"
```

## `index.html`

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f7f7f1" />
    <meta name="description" content="CampSync ayuda a organizar acuerdos familiares con cuidado y consentimiento." />
    <title>CampSync · Tiempo compartido</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

## `src/main.jsx`

```jsx
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import './styles.css';

const API='/api';
async function request(path, options={}) {
  const response=await fetch(API+path,{...options,credentials:'same-origin',headers:{'content-type':'application/json',...(options.headers||{})}});
  const contentType=response.headers.get('content-type')||'';
  if(!contentType.toLowerCase().includes('application/json'))throw new Error('La API de CampSync no está conectada. Configura el servidor de datos y vuelve a intentarlo.');
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||'No se pudo completar la solicitud');
  return data;
}
const formatNumber=(n)=>new Intl.NumberFormat('es-EC',{maximumFractionDigits:1}).format(n??0);
const periodName={day:'Día',week:'Semana',month:'Mes'};
const stateName={proposed:'Por revisar',confirmed:'Confirmado',rejected:'No aceptado',paused:'En pausa'};
const categoryName={home:'Hogar',care:'Cuidado',field:'Campo',other:'Otro'};

function Icon({name}){
  const icons={leaf:'✳',grid:'▦',users:'♧',calendar:'▣',clock:'◷',book:'▤',settings:'⚙',plus:'＋',chevron:'⌄',more:'···',check:'✓',close:'×',print:'▧',sun:'☼',search:'⌕',spark:'✦',arrow:'↗',lock:'◈'};
  return <span className="icon" aria-hidden="true">{icons[name]||'·'}</span>;
}

function Login({onLogin}){
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{await request('/auth/login',{method:'POST',body:JSON.stringify({email,password})});await onLogin();}catch(err){setError(err.message);}finally{setBusy(false);}}
  return <main className="login-shell">
    <div className="login-brand"><span className="brand-mark"><Icon name="leaf"/></span><span>CampSync</span></div>
    <div className="login-grid">
      <section className="login-copy"><span className="eyebrow">TIEMPO COMPARTIDO · ASOCIACIONES</span><h1>Organizarse<br/><em>en familia.</em></h1><p>Una propuesta se vuelve acuerdo cuando cada persona la revisa y la confirma.</p><div className="login-art"><div className="sun-disc"/><div className="field-lines"><i/><i/><i/><i/></div><span className="art-stamp">CUIDADO<br/>COMPARTIDO</span><div className="art-person person-a"/><div className="art-person person-b"/><div className="art-plant">✳</div></div></section>
      <section className="login-card"><div className="mini-mark"><Icon name="lock"/></div><span className="eyebrow">ACCESO PRIVADO</span><h2>Hola de nuevo</h2><p>Entra al espacio seguro de tu asociación.</p>
        <form onSubmit={submit} className="form-stack"><label>Correo de la asociación<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nombre@asociacion.org" required/></label><label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tu contraseña" required/></label>{error&&<p className="error-text" role="alert">{error}</p>}<button className="button primary wide" disabled={busy}>{busy?'Ingresando…':'Ingresar'}<Icon name="arrow"/></button></form>
        <div className="demo-credentials"><div><b>Prueba el modo demo</b><small>Cuenta compartida con datos totalmente ficticios. No ingreses información real.</small></div><button type="button" onClick={()=>{setEmail('demo@campsync.test');setPassword('CampSyncDemo2026!');setError('');}}>Rellenar acceso de prueba</button><small>demo@campsync.test · CampSyncDemo2026!</small></div>
        <div className="login-foot"><span className="status-dot"/>Datos de tu asociación, en privado</div>
      </section>
    </div>
    <footer className="login-footer"><span>CampSync</span><span>La decisión siempre es de la familia.</span><span>Prototipo · datos reales solo con consentimiento</span></footer>
  </main>
}

function Modal({title,subtitle,onClose,children,wide=false}){
  useEffect(()=>{const fn=e=>e.key==='Escape'&&onClose();window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[onClose]);
  return <AnimatePresence><motion.div className="modal-scrim" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={e=>e.target===e.currentTarget&&onClose()}><motion.section className={`modal ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-label={title} initial={{opacity:0,y:14,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10,scale:.98}} transition={{duration:.2,ease:'easeOut'}}><header className="modal-head"><div><span className="eyebrow">CAMPSYNC · REGISTRO SEGURO</span><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><Icon name="close"/></button></header>{children}</motion.section></motion.div></AnimatePresence>
}

function App(){
  const [user,setUser]=useState(null),[tab,setTab]=useState('overview'),[families,setFamilies]=useState([]),[plans,setPlans]=useState([]),[dash,setDash]=useState(null),[metricPeriod,setMetricPeriod]=useState('30'),[busy,setBusy]=useState(true),[error,setError]=useState(''),[modal,setModal]=useState(null),[selectedFamily,setSelectedFamily]=useState(''),[members,setMembers]=useState([]),[toast,setToast]=useState('');
  const refresh=async()=>{setBusy(true);try{const [me,f,p,d]=await Promise.all([request('/me'),request('/families'),request('/plans'),request(`/dashboard?period=${metricPeriod}`)]);setUser(me.user);setFamilies(f.families);setPlans(p.plans);setDash(d);setError('');}catch(e){setUser(null);if(!/Inicia sesión/.test(e.message))setError(e.message);}finally{setBusy(false);}};
  useEffect(()=>{refresh();},[]);
  useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),3200);return()=>clearTimeout(id);},[toast]);
  async function showMembers(familyId){setSelectedFamily(familyId);const {members}=await request(`/families/${familyId}/members`);setMembers(members);setModal({type:'members'});}
  async function doLogout(){try{await request('/auth/logout',{method:'POST'});}finally{setUser(null);setFamilies([]);setPlans([]);setDash(null);}}
  if(busy&&!user)return <div className="loading-screen"><span className="brand-mark"><Icon name="leaf"/></span><span>Preparando CampSync…</span></div>;
  if(!user)return <Login onLogin={refresh}/>;
  const proposed=plans.filter(p=>p.status==='proposed'),recent=plans.slice(0,5);
  return <MotionConfig reducedMotion="user"><div className="app-shell">
    <aside className="sidebar"><div className="sidebar-brand"><span className="brand-mark"><Icon name="leaf"/></span><div><b>CampSync</b><small>tiempo compartido</small></div></div>
      <div className="workspace-label">ASOCIACIÓN <Icon name="chevron"/></div><div className="workspace"><span className="workspace-avatar">{(user.name||'A').slice(0,1).toUpperCase()}</span><div><b>{user.name}</b><small>{user.role==='admin'?'Administración':user.role==='facilitator'?'Facilitación':'Consulta'}</small></div><Icon name="more"/></div>
      <div className="nav-label">ESPACIO DE TRABAJO</div><nav className="side-nav" aria-label="Navegación principal">
        <NavItem icon="grid" label="Resumen" active={tab==='overview'} onClick={()=>setTab('overview')}/><NavItem icon="users" label="Familias" count={families.length} active={tab==='families'} onClick={()=>setTab('families')}/><NavItem icon="calendar" label="Calendarios" count={proposed.length||null} active={tab==='plans'} onClick={()=>setTab('plans')}/><NavItem icon="clock" label="Mediciones" active={tab==='measurements'} onClick={()=>setTab('measurements')}/>
      </nav>
      <div className="sidebar-bottom"><div className="offline-card"><span className="offline-icon">▤</span><div><b>¿Sin internet?</b><p>La guía impresa sigue contigo.</p><a href="/guia-sin-conexion.html" target="_blank" rel="noreferrer">Ver guía <Icon name="arrow"/></a></div></div><button className="side-link" onClick={()=>setTab('settings')}><Icon name="settings"/> Configuración</button><div className="sidebar-version">CAMP SYNC · PREVIEW 0.1</div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>Espacio de trabajo</span><i>/</i><b>{tab==='overview'?'Resumen':tab==='families'?'Familias':tab==='plans'?'Calendarios':tab==='measurements'?'Mediciones':'Configuración'}</b></div><div className="top-actions"><span className="privacy-chip"><span className="status-dot"/> Privado</span><button className="avatar-button" title="Cerrar sesión" onClick={doLogout}>{(user.name||'A').slice(0,1).toUpperCase()}</button></div></header>
      <AnimatePresence mode="wait"><motion.div key={tab} className="page-content" initial={{opacity:0,y:7}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.18}}>
        {dash?.isDemo&&<div className="demo-banner"><span>✳</span><div><b>Modo demostración · datos completamente ficticios</b><small>Esta asociación de ejemplo está separada de los registros reales.</small></div></div>}
        {tab==='overview'&&<Overview dash={dash} plans={recent} families={families} onNew={()=>setModal({type:'new-plan'})} onFamily={()=>setModal({type:'new-family'})} onOpenPlans={()=>setTab('plans')} onOpenFamilies={()=>setTab('families')} onOpenFamily={showMembers} onOpenMeasurements={()=>setTab('measurements')}/>}
        {tab==='families'&&<Families families={families} onNew={()=>setModal({type:'new-family'})} onMembers={showMembers}/>}
        {tab==='plans'&&<Plans plans={plans} families={families} onNew={()=>setModal({type:'new-plan'})} onReview={async id=>{const result=await request(`/plans/${id}`);setModal({type:'review',plan:result.plan,tasks:result.tasks});const m=await request(`/families/${result.plan.family_id}/members`);setMembers(m.members);}} onPrint={async id=>{const result=await request(`/plans/${id}/print`);printGuide(result);}}/>}
        {tab==='measurements'&&<Measurements dash={dash} onRange={async range=>{setMetricPeriod(range);const d=await request(`/dashboard?period=${range}`);setDash(d);}} onNew={()=>setModal({type:'measurement'})} canWrite={user.role!=='viewer'}/>}
        {tab==='settings'&&<Settings user={user} onLogout={doLogout}/>}
      </motion.div></AnimatePresence>
      {error&&<div className="toast toast-error" role="alert">{error}<button onClick={()=>setError('')}>Cerrar</button></div>}
      <div className="page-bottom">CampSync · La planificación es una propuesta hasta que la familia la confirme.<span>Ayuda y privacidad</span></div>
    </main>
    <AnimatePresence>{modal?.type==='new-family'&&<NewFamilyModal onClose={()=>setModal(null)} onSave={async payload=>{await request('/families',{method:'POST',body:JSON.stringify(payload)});setModal(null);setToast('Familia registrada con código interno.');await refresh();}}/>}</AnimatePresence>
    <AnimatePresence>{modal?.type==='members'&&<MembersModal family={families.find(f=>f.id===selectedFamily)} members={members} onClose={()=>setModal(null)} onSave={async payload=>{await request(`/families/${selectedFamily}/members`,{method:'POST',body:JSON.stringify(payload)});const data=await request(`/families/${selectedFamily}/members`);setMembers(data.members);await refresh();setToast('Perfil confirmado y guardado.');}}/>}</AnimatePresence>
    <AnimatePresence>{modal?.type==='new-plan'&&<NewPlanModal families={families} onClose={()=>setModal(null)} onSave={async payload=>{await request('/plans',{method:'POST',body:JSON.stringify(payload)});setModal(null);setToast('Propuesta creada. Falta la revisión de la familia.');await refresh();setTab('plans');}}/>}</AnimatePresence>
    <AnimatePresence>{modal?.type==='review'&&<ReviewModal plan={modal.plan} tasks={modal.tasks} members={members} onClose={()=>setModal(null)} onDecide={async (decision,payload)=>{await request(`/plans/${modal.plan.id}/${decision}`,{method:'POST',body:JSON.stringify(payload)});setModal(null);setToast(decision==='confirm'?'Confirmación registrada. Ya puedes imprimir la guía aprobada.':'Propuesta marcada como no aceptada.');await refresh();}}/>}</AnimatePresence>
    <AnimatePresence>{modal?.type==='measurement'&&<NewMeasurementModal families={families} onClose={()=>setModal(null)} onSave={async payload=>{const result=await request('/measurements',{method:'POST',body:JSON.stringify(payload)});setModal(null);setToast(result.qualifiable?'Medición calificable registrada.':'Registro guardado como no calificable con los datos actuales.');await refresh();setTab('measurements');}}/>}</AnimatePresence>
    <AnimatePresence>{toast&&<motion.div className="toast" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}} role="status"><span className="toast-check">✓</span>{toast}</motion.div>}</AnimatePresence>
  </div></MotionConfig>;
}

function NavItem({icon,label,count,active,onClick}){return <button className={`nav-item ${active?'active':''}`} onClick={onClick}><Icon name={icon}/><span>{label}</span>{count>0&&<small>{count}</small>}</button>}

function Overview({dash,plans,families,onNew,onFamily,onOpenPlans,onOpenFamilies,onOpenFamily,onOpenMeasurements}){
  return <><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> TU ASOCIACIÓN · HOY</div><h1>Resumen <span className="heading-sun">✳</span></h1><p>El tiempo se comparte cuando los acuerdos también.</p></div><button className="button primary" onClick={onNew}><Icon name="plus"/> Crear propuesta</button></div>
    <div className="stats-grid"><StatCard label="Familias activas" value={dash?.families||0} suffix="registradas" icon="users" tone="green"/><StatCard label="Por revisar" value={dash?.proposed||0} suffix="propuestas abiertas" icon="calendar" tone="blue"/><StatCard label="Calendarios confirmados" value={dash?.confirmed||0} suffix="por la familia" icon="check" tone="yellow"/><StatCard label="Incidencias" value={dash?.incidents||0} suffix="últimos 30 días" icon="sun" tone="rose"/></div>
    <div className="overview-grid"><section className="surface activity-surface"><header className="surface-header"><div><span className="eyebrow">MOVIMIENTO RECIENTE</span><h2>Calendarios</h2></div><button className="text-button" onClick={onOpenPlans}>Ver todos <Icon name="arrow"/></button></header>
      {plans.length?<div className="plan-list">{plans.map(p=><div className="plan-row" key={p.id}><span className="plan-icon"><Icon name="calendar"/></span><div className="plan-row-main"><b>Familia {p.family_code}</b><small>Plan de {periodName[p.period]?.toLowerCase()} · {new Date(p.created_at+'Z').toLocaleDateString('es-EC',{day:'numeric',month:'short'})}</small></div><StatusPill state={p.status}/></div>)}</div>:<EmptyPanel icon="calendar" title="Aún no hay calendarios" text="Cuando una propuesta esté lista para revisar, aparecerá aquí." action="Crear primera propuesta" onClick={onNew}/>}
      </section><section className="surface families-surface"><header className="surface-header"><div><span className="eyebrow">COMUNIDAD</span><h2>Familias</h2></div><button className="text-button" onClick={()=>onOpenPlans()}>Ver actividad <Icon name="arrow"/></button></header>
      {families.length?<div className="family-list">{families.slice(0,4).map(f=><button className="family-row" key={f.id} onClick={()=>onOpenFamily(f.id)}><span className="family-monogram">{f.family_code.slice(0,1)}</span><span><b>Familia {f.family_code}</b><small>{f.member_count} integrantes · {f.territory||'territorio pendiente'}</small></span><Icon name="chevron"/></button>)}<button className="add-family-row" onClick={onFamily}><span>＋</span> Registrar otra familia</button></div>:<EmptyPanel icon="users" title="Tu lista está vacía" text="Registra una familia con su código interno. Los nombres reales son opcionales." action="Registrar familia" onClick={onFamily}/>}
      </section></div>
    <section className="insight-strip"><div className="insight-icon"><Icon name="spark"/></div><div><b>Una propuesta no es un acuerdo</b><p>El calendario se comparte y se imprime después de la confirmación explícita de una persona adulta de la familia.</p></div><span className="insight-tag">REGLA DE SERVICIO</span></section>
    <section className="measure-preview"><div className="measure-copy"><span className="eyebrow">MEDICIÓN RESPONSABLE</span><h2>Tiempo recuperado, <em>solo si se mide.</em></h2><p>Los datos aparecerán cuando haya línea base comparable, consentimiento y cuidado cubierto.</p><button className="text-button" onClick={onOpenMeasurements}>Ver metodología <Icon name="arrow"/></button></div><div className="metric-empty"><div className="metric-value">—<small>h / mujer-semana</small></div><span className="pending-tag"><i/> Sin mediciones verificadas</span><div className="metric-line"><i/><i/><i/><i/><i/><i/><i/></div></div></section>
  </>;
}

function StatCard({label,value,suffix,icon,tone}){return <motion.div className={`stat-card tone-${tone}`} whileHover={{y:-2}} transition={{duration:.16}}><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon name={icon}/></span></div><div className="stat-bottom"><b>{value}</b><small>{suffix}</small></div><div className="stat-spark" aria-hidden="true"><i/><i/><i/><i/><i/></div></motion.div>}
function StatusPill({state}){return <span className={`status-pill status-${state}`}><i/>{stateName[state]||state}</span>}
function EmptyPanel({icon,title,text,action,onClick}){return <div className="empty-panel"><span className="empty-illustration"><Icon name={icon}/></span><b>{title}</b><p>{text}</p>{action&&<button className="button secondary small-button" onClick={onClick}>{action}<Icon name="arrow"/></button>}</div>}

function Families({families,onNew,onMembers}){return <><div className="page-heading"><div><div className="eyebrow">REGISTRO ASOCIATIVO</div><h1>Familias <span className="heading-sun">✳</span></h1><p>Usa códigos internos y registra solo lo que autoricen.</p></div><button className="button primary" onClick={onNew}><Icon name="plus"/> Registrar familia</button></div>{families.length?<div className="family-cards">{families.map((f,i)=><motion.article className="family-card" key={f.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*.04}}><div className="family-card-top"><span className="family-monogram">{f.family_code.slice(0,1)}</span><StatusPill state={f.status==='active'?'confirmed':'paused'}/></div><h3>Familia {f.family_code}</h3><p>{f.territory||'Territorio pendiente de registrar'}</p><div className="family-meta"><span><Icon name="users"/>{f.member_count} perfiles</span><span>Código interno</span></div><button className="button secondary wide" onClick={()=>onMembers(f.id)}>Ver perfiles <Icon name="arrow"/></button></motion.article>)}</div>:<EmptyPanel icon="users" title="Empieza con un código interno" text="No necesitas guardar nombres reales para comenzar. Confirma consentimiento antes de registrar perfiles o preferencias." action="Registrar primera familia" onClick={onNew}/>}</>}

function Plans({plans,families,onNew,onReview,onPrint}){const [filter,setFilter]=useState('all');const filtered=plans.filter(p=>filter==='all'||p.status===filter);return <><div className="page-heading"><div><div className="eyebrow">ACUERDOS FAMILIARES</div><h1>Calendarios <span className="heading-sun">✳</span></h1><p>Revisa cada propuesta con la familia antes de compartirla.</p></div><button className="button primary" onClick={onNew}><Icon name="plus"/> Nueva propuesta</button></div><div className="filter-tabs"><button className={filter==='all'?'selected':''} onClick={()=>setFilter('all')}>Todos <small>{plans.length}</small></button><button className={filter==='proposed'?'selected':''} onClick={()=>setFilter('proposed')}>Por revisar <small>{plans.filter(p=>p.status==='proposed').length}</small></button><button className={filter==='confirmed'?'selected':''} onClick={()=>setFilter('confirmed')}>Confirmados</button></div>{filtered.length?<div className="table-card"><div className="table-head"><span>FAMILIA / PERÍODO</span><span>ESTADO</span><span>CREADO</span><span>ACCIÓN</span></div>{filtered.map(p=><div className="table-row" key={p.id}><div className="table-family"><span className="family-monogram">{p.family_code.slice(0,1)}</span><div><b>Familia {p.family_code}</b><small>Plan de {periodName[p.period]?.toLowerCase()}</small></div></div><StatusPill state={p.status}/><span className="date-cell">{new Date(p.created_at+'Z').toLocaleDateString('es-EC',{day:'numeric',month:'short',year:'numeric'})}</span><div className="row-actions">{p.status==='proposed'?<button className="button secondary small-button" onClick={()=>onReview(p.id)}>Revisar</button>:p.status==='confirmed'?<button className="text-button" onClick={()=>onPrint(p.id)}><Icon name="print"/> Imprimir</button>:<span className="muted">—</span>}</div></div>)}</div>:<EmptyPanel icon="calendar" title="No hay propuestas todavía" text="Crea un borrador con la familia, integrantes que hayan consentido y tareas confirmadas." action="Crear propuesta" onClick={onNew}/>}</>}

function Measurements({dash,onRange,onNew,canWrite}){return <><div className="page-heading"><div><div className="eyebrow">RESULTADOS OBSERVADOS · {dash?.period==='all'?'TODO EL PERÍODO':`ÚLTIMOS ${dash?.period||30} DÍAS`}</div><h1>Mediciones <span className="heading-sun">✳</span></h1><p>Sin estimaciones presentadas como resultados.</p></div><div className="measurement-actions"><select aria-label="Período del dashboard" value={dash?.period||'30'} onChange={e=>onRange(e.target.value)}><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="all">Todo el período</option></select>{canWrite&&<button className="button primary" onClick={onNew}><Icon name="plus"/> Registrar medición</button>}</div></div><div className="method-card"><div className="method-main"><span className="eyebrow">PROMEDIO DE HORAS NETAS POR MUJER-SEMANA</span><div className="formula">(minutos antes − minutos después − nuevos minutos de coordinación) <i>/ 60</i></div><p>Se suman tareas comparables de cada integrante en su semana y ciclo; luego se promedia cada mujer-semana. Los valores negativos se conservan. No se mezclan ciclos diferentes.</p></div><div className="method-stats"><div><b>{dash?.measurements?formatNumber(dash.metrics.hoursNet):'—'}</b><span>horas netas observadas por mujer-semana</span></div><div><b>{dash?.measurementTotal?dash.metrics.negative:'—'}</b><span>mujer-semanas con resultado negativo</span></div><div><b>{dash?.measurementTotal?dash.measurements:'—'}</b><span>mediciones calificables</span></div><div><b>{dash?.measurementTotal?dash.metrics.notQualifiable:'—'}</b><span>mediciones no calificables</span></div></div></div><div className="empty-data-note"><div className="empty-illustration"><Icon name="clock"/></div><div><b>{dash?.measurementTotal?`${dash.measurementTotal} registros recibidos`: 'Todavía no hay mediciones'}</b><p>Una medición solo califica con consentimiento de registro e indicador, línea base comparable, titular adulto acordado, cuidado cubierto, recurso verificado (o ninguno usado), aceptación y datos de antes/después.</p><p>La semana se identifica como AAAA-W##. Las cifras son registros observados y no prueban causalidad ni se generalizan a otras familias.</p></div><span className="pending-tag"><i/> {dash?.measurementTotal?'Revisar criterios':'Sin datos'}</span></div></>}

function currentIsoWeek(){const date=new Date(),day=(date.getUTCDay()+6)%7;date.setUTCDate(date.getUTCDate()-day+3);const first=new Date(Date.UTC(date.getUTCFullYear(),0,4));const week=1+Math.round(((date-first)/86400000-3+((first.getUTCDay()+6)%7))/7);return `${date.getUTCFullYear()}-W${String(week).padStart(2,'0')}`;}
function NewMeasurementModal({families,onClose,onSave}){
  const [familyId,setFamilyId]=useState(families[0]?.id||''),[members,setMembers]=useState([]),[memberId,setMemberId]=useState(''),[taskKey,setTaskKey]=useState(''),[unit,setUnit]=useState(''),[period,setPeriod]=useState(currentIsoWeek()),[season,setSeason]=useState(''),[minutesBefore,setMinutesBefore]=useState(''),[minutesAfter,setMinutesAfter]=useState(''),[newServiceMinutes,setNewServiceMinutes]=useState(''),[facilitationMinutes,setFacilitationMinutes]=useState('0'),[effort,setEffort]=useState(''),[load,setLoad]=useState(''),[reminders,setReminders]=useState('0'),[supervision,setSupervision]=useState('0'),[checks,setChecks]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{if(!familyId){setMembers([]);return;}request(`/families/${familyId}/members`).then(d=>{const list=d.members.filter(m=>m.consent_status==='granted');setMembers(list);setMemberId(list[0]?.id||'');}).catch(e=>setError(e.message));},[familyId]);
  const checkbox=(key,label)=><label className="check-row"><input type="checkbox" checked={checks[key]||false} onChange={e=>setChecks({...checks,[key]:e.target.checked})}/><span>{label}</span></label>;
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onSave({familyId,memberId,taskKey,unit,period,season,minutesBefore:minutesBefore===''?null:Number(minutesBefore),minutesAfter:minutesAfter===''?null:Number(minutesAfter),newServiceMinutes:Number(newServiceMinutes),facilitationMinutes:Number(facilitationMinutes||0),physicalEffort:effort===''?null:Number(effort),mentalLoad:load===''?null:Number(load),remindersCount:Number(reminders||0),supervisionCount:Number(supervision||0),...checks});}catch(e){setError(e.message);}finally{setBusy(false);}}
  if(!families.length)return <Modal title="Sin familias registradas" subtitle="Las mediciones se vinculan a códigos existentes." onClose={onClose}><div className="empty-panel modal-empty"><span className="empty-illustration"><Icon name="users"/></span><b>Primero registra una familia</b><p>No se crearán registros de ejemplo.</p></div></Modal>;
  return <Modal title="Registrar una medición" subtitle="Pregunta cada dato a la persona participante. No completes casillas por suposición." onClose={onClose} wide><form className="form-stack measurement-form" onSubmit={submit}><div className="field-pair"><label>Familia<select value={familyId} onChange={e=>setFamilyId(e.target.value)} required>{families.map(f=><option value={f.id} key={f.id}>Familia {f.family_code}</option>)}</select></label><label>Integrante<select value={memberId} onChange={e=>setMemberId(e.target.value)} required><option value="">Elige código</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_code}</option>)}</select></label></div><div className="field-pair"><label>Tarea comparable<input value={taskKey} onChange={e=>setTaskKey(e.target.value)} placeholder="Ej. preparar semillero" required maxLength="120"/></label><label>Unidad de comparación<input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="Ej. una jornada / un lote" required maxLength="60"/></label></div><div className="field-pair"><label>Semana ISO<input value={period} onChange={e=>setPeriod(e.target.value.toUpperCase())} placeholder="2026-W49" pattern="\d{4}-W(0[1-9]|[1-4]\d|5[0-3])" required/><small>Usa AAAA-W## para identificar una semana.</small></label><label>Ciclo agrícola <span className="optional">o “no aplica”</span><input value={season} onChange={e=>setSeason(e.target.value)} placeholder="Ej. cosecha de maíz 2026" required maxLength="80"/></label></div><div className="field-pair metric-numbers"><label>Minutos antes<input type="number" min="0" step="any" value={minutesBefore} onChange={e=>setMinutesBefore(e.target.value)} placeholder="Pendiente si no se conoce"/></label><label>Minutos después<input type="number" min="0" step="any" value={minutesAfter} onChange={e=>setMinutesAfter(e.target.value)} placeholder="Pendiente si no se conoce"/></label><label>Nuevos minutos de coordinación<input type="number" min="0" step="any" value={newServiceMinutes} onChange={e=>setNewServiceMinutes(e.target.value)} required placeholder="Incluso si es 0"/></label><label>Facilitación (minutos)<input type="number" min="0" step="any" value={facilitationMinutes} onChange={e=>setFacilitationMinutes(e.target.value)}/></label></div><div className="field-pair metric-numbers"><label>Esfuerzo físico (0–10)<input type="number" min="0" max="10" value={effort} onChange={e=>setEffort(e.target.value)} placeholder="Opcional"/></label><label>Carga mental (0–10)<input type="number" min="0" max="10" value={load} onChange={e=>setLoad(e.target.value)} placeholder="Opcional"/></label><label>Recordatorios recibidos<input type="number" min="0" step="1" value={reminders} onChange={e=>setReminders(e.target.value)}/></label><label>Supervisiones recibidas<input type="number" min="0" step="1" value={supervision} onChange={e=>setSupervision(e.target.value)}/></label></div><div className="measurement-checks"><span className="eyebrow">CONSENTIMIENTO Y CALIFICACIÓN</span>{checkbox('consented','La persona autoriza guardar esta medición.')}{checkbox('womanMetricOptIn','La participante autoriza incluirla en el indicador de mujer-semana.')}{checkbox('accepted','La participante acepta este registro y su revisión.')}{checkbox('baselineComparable','La persona y quien verifica confirman una línea base comparable.')}{checkbox('adultOwnerAgreed','El titular adulto de la responsabilidad está acordado.')}{checkbox('careCovered','El cuidado quedó cubierto con relevo acordado, o no aplica.')}{checkbox('resourcesVerified','Los recursos usados están verificados, o no se usaron recursos locales.')}</div><div className="consent-note"><span>i</span><p>Responsable de verificar: {document.querySelector('.workspace b')?.textContent||'usuario de la sesión'}. Sin consentimiento o línea base comparable, el registro se conserva como no calificable y no entra al promedio.</p></div>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={busy||!memberId}>{busy?'Guardando…':'Guardar medición'}<Icon name="arrow"/></button></div></form></Modal>
}

function Settings({user,onLogout}){return <><div className="page-heading"><div><div className="eyebrow">CUENTA Y PRIVACIDAD</div><h1>Configuración</h1><p>Acceso de asociación y límites del prototipo.</p></div></div><div className="settings-grid"><section className="surface settings-card"><span className="eyebrow">SESIÓN ACTUAL</span><h3>{user.name}</h3><p>{user.email} · {user.role}</p><button className="button secondary" onClick={onLogout}>Cerrar sesión</button></section><section className="surface settings-card"><span className="eyebrow">INTEGRACIONES</span><h3>Conexiones externas</h3><p>WhatsApp, Google Calendar y búsqueda web requieren credenciales reales. No se ha conectado ninguna cuenta ni se escriben calendarios.</p><span className="status-pill status-proposed"><i/> No configuradas</span></section><section className="surface settings-card"><span className="eyebrow">DATOS Y BAJA</span><h3>Corrección y eliminación</h3><p>Solicitudes registradas se atienden mediante la asociación y su política acordada. La interfaz aún no automatiza la eliminación de perfiles.</p></section></div></>}

function NewFamilyModal({onClose,onSave}){const [code,setCode]=useState(''),[territory,setTerritory]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');async function submit(e){e.preventDefault();setBusy(true);try{await onSave({code,territory});}catch(err){setError(err.message);}finally{setBusy(false);}}return <Modal title="Registrar una familia" subtitle="Usa un código interno. No guardes nombres reales si no hacen falta." onClose={onClose}><form className="form-stack" onSubmit={submit}><label>Código de familia<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="Ej. FAM-023" maxLength="24" required/><small>Este código identifica el hogar en el servicio.</small></label><label>Territorio o comunidad <span className="optional">opcional</span><input value={territory} onChange={e=>setTerritory(e.target.value)} placeholder="Nombre confirmado por la asociación" maxLength="100"/></label><div className="consent-note"><span>i</span><p>Antes de registrar personas, confirma que la familia entiende el servicio y autoriza guardar los datos mínimos.</p></div>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={busy}>{busy?'Guardando…':'Guardar código'}<Icon name="arrow"/></button></div></form></Modal>}

function MembersModal({family,members,onClose,onSave}){const [code,setCode]=useState(''),[adult,setAdult]=useState(false),[consent,setConsent]=useState(false),[skill,setSkill]=useState(''),[availability,setAvailability]=useState(''),[preference,setPreference]=useState(''),[limit,setLimit]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');async function submit(e){e.preventDefault();if(!consent){setError('Confirma el consentimiento antes de guardar.');return;}setBusy(true);setError('');try{await onSave({code,adultConfirmed:adult,consent:'CONSENTIMIENTO EXPLÍCITO',preferences:{skill,availability,preference,limit}});setCode('');setAdult(false);setSkill('');setAvailability('');setPreference('');setLimit('');}catch(err){setError(err.message);}finally{setBusy(false);}}return <Modal title={`Familia ${family?.family_code||''}`} subtitle="Perfiles con códigos. Registra solo habilidades y límites que la persona confirme." onClose={onClose}><div className="member-list">{members.length?members.map(m=><div className="member-chip" key={m.id}><span className="member-avatar">{m.display_code.slice(0,1)}</span><span><b>{m.display_code}</b><small>{m.adult_confirmed?'Persona adulta confirmada':'Edad adulta no confirmada'} · {m.preferences.length} preferencias vigentes (revalidar en 90 días)</small></span></div>):<div className="members-empty">Aún no hay perfiles autorizados.</div>}</div><form className="form-stack member-form" onSubmit={submit}><span className="eyebrow">NUEVO PERFIL</span><label>Código interno de la persona<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="Ej. P-01" maxLength="20" required/></label><label className="check-row"><input type="checkbox" checked={adult} onChange={e=>setAdult(e.target.checked)}/><span>La familia confirmó que esta persona es adulta</span></label><div className="field-pair"><label>Habilidades confirmadas <span className="optional">opcional</span><input value={skill} onChange={e=>setSkill(e.target.value)} placeholder="Ej. prepara semillero"/></label><label>Disponibilidad confirmada <span className="optional">opcional</span><input value={availability} onChange={e=>setAvailability(e.target.value)} placeholder="Ej. martes en la mañana"/></label><label>Preferencias <span className="optional">opcional</span><input value={preference} onChange={e=>setPreference(e.target.value)} placeholder="Ej. prefiere avisos orales"/></label><label>Límites que autoriza registrar <span className="optional">opcional</span><input value={limit} onChange={e=>setLimit(e.target.value)} placeholder="Sin detalle sensible"/></label></div><label className="check-row consent-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>La persona autorizó este perfil y estas preferencias. Puede pedir corrección o que no se registre.</span></label>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Cerrar</button><button className="button primary" disabled={busy}>{busy?'Guardando…':'Registrar perfil'}</button></div></form></Modal>}

function NewPlanModal({families,onClose,onSave}){
  const [familyId,setFamilyId]=useState(families[0]?.id||''),[period,setPeriod]=useState('week'),[members,setMembers]=useState([]),[tasks,setTasks]=useState([emptyTask()]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{if(!familyId){setMembers([]);return;}request(`/families/${familyId}/members`).then(d=>setMembers(d.members.filter(m=>m.consent_status==='granted'))).catch(e=>setError(e.message));},[familyId]);
  function update(i,key,value){setTasks(prev=>prev.map((t,n)=>n===i?{...t,[key]:value}:t));}
  function memberSelect(field,label,value,onChange){return <label>{label}<select value={value} onChange={onChange} required><option value="">Elige una persona</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_code}{m.adult_confirmed?' · adulta/o':''}</option>)}</select></label>}
  async function submit(e){e.preventDefault();if(!members.some(m=>m.adult_confirmed)){setError('Registra al menos una persona adulta con consentimiento confirmado antes de proponer tareas.');return;}if(tasks.some(t=>!!(t.date||t.start||t.end)&&!(t.date&&t.start&&t.end))){setError('Para registrar un horario, completa fecha, inicio y cierre.');return;}setBusy(true);setError('');try{const normalized=tasks.map(t=>({...t,phases:t.phases.split('\n').map(x=>x.trim()).filter(Boolean),careNeeded:t.careNeeded,careStatus:t.careNeeded?'covered':'not_applicable',durationMinutes:t.durationMinutes||null,startsAt:t.date&&t.start?new Date(`${t.date}T${t.start}`).toISOString():null,endsAt:t.date&&t.end?new Date(`${t.date}T${t.end}`).toISOString():null}));await onSave({familyId,period,tasks:normalized});}catch(err){setError(err.message);}finally{setBusy(false);}}
  if(!families.length)return <Modal title="Necesitamos una familia" subtitle="Registra primero un código interno para crear su propuesta." onClose={onClose}><div className="empty-panel modal-empty"><span className="empty-illustration"><Icon name="users"/></span><b>Sin familias registradas</b><p>No vamos a crear datos de demostración.</p><button className="button secondary" onClick={onClose}>Volver</button></div></Modal>;
  return <Modal title="Nueva propuesta" subtitle="Completa lo confirmado con la familia. Este calendario aún no es un acuerdo." onClose={onClose} wide><form className="form-stack plan-form" onSubmit={submit}><div className="field-pair plan-top-fields"><label>Familia<select value={familyId} onChange={e=>setFamilyId(e.target.value)} required>{families.map(f=><option value={f.id} key={f.id}>Familia {f.family_code}</option>)}</select></label><label>Período<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="day">Día</option><option value="week">Semana</option><option value="month">Mes</option></select></label></div>{!members.some(m=>m.adult_confirmed)&&<div className="callout-warning">Registra personas adultas y su disponibilidad confirmada antes de preparar el plan.</div>}
    <div className="confirmed-context"><span className="eyebrow">DATOS CONFIRMADOS DISPONIBLES</span>{members.filter(m=>m.preferences.length).length?members.filter(m=>m.preferences.length).map(m=><div key={m.id}><b>{m.display_code}</b><p>{m.preferences.map(p=>`${{skill:'Habilidad',availability:'Disponibilidad',preference:'Preferencia',limit:'Límite'}[p.kind]}: ${p.value}`).join(' · ')}</p></div>):<p>No hay habilidades, disponibilidad o límites confirmados registrados. Pregunta antes de asignar; no los supongas.</p>}</div>
    {tasks.map((t,i)=><section className="task-editor" key={i}><header><span className="task-number">{String(i+1).padStart(2,'0')}</span><b>Tarea propuesta</b>{tasks.length>1&&<button type="button" className="text-button remove-task" onClick={()=>setTasks(tasks.filter((_,n)=>n!==i))}>Quitar</button>}</header><div className="field-pair"><label>Actividad<input value={t.title} onChange={e=>update(i,'title',e.target.value)} placeholder="Escribe la tarea confirmada" required maxLength="160"/></label><label>Tipo<select value={t.category} onChange={e=>update(i,'category',e.target.value)}><option value="home">Hogar</option><option value="care">Cuidado</option><option value="field">Campo</option><option value="other">Otra</option></select></label></div><div className="field-pair time-fields"><label>Fecha <span className="optional">opcional</span><input type="date" value={t.date} onChange={e=>update(i,'date',e.target.value)}/></label><label>Desde <span className="optional">opcional</span><input type="time" value={t.start} onChange={e=>update(i,'start',e.target.value)}/></label><label>Hasta <span className="optional">opcional</span><input type="time" value={t.end} onChange={e=>update(i,'end',e.target.value)}/></label><label>Duración min. <span className="optional">opcional</span><input type="number" min="0" value={t.durationMinutes} onChange={e=>update(i,'durationMinutes',e.target.value)} placeholder="—"/></label></div><label>Fases completas <small>Preparar · conseguir materiales · ejecutar · cerrar</small><textarea rows="4" value={t.phases} onChange={e=>update(i,'phases',e.target.value)} required/></label><div className="role-grid">{memberSelect('owner','Responsable completo',t.owner,e=>update(i,'owner',e.target.value))}{memberSelect('organizer','Quien organiza',t.organizer,e=>update(i,'organizer',e.target.value))}{memberSelect('reminder','Quien recuerda',t.reminder,e=>update(i,'reminder',e.target.value))}{memberSelect('supervisor','Quien supervisa',t.supervisor,e=>update(i,'supervisor',e.target.value))}</div><label className="check-row"><input type="checkbox" checked={t.careNeeded} onChange={e=>update(i,'careNeeded',e.target.checked)}/><span>Esta tarea necesita cobertura de cuidado</span></label>{t.careNeeded&&<><div className="role-grid">{memberSelect('adultCareMemberId','Persona adulta a cargo del cuidado',t.adultCareMemberId,e=>update(i,'adultCareMemberId',e.target.value))}{memberSelect('reliefMemberId','Persona adulta de relevo acordado',t.reliefMemberId,e=>update(i,'reliefMemberId',e.target.value))}</div><p className="help-copy">Si no hay cobertura segura o relevo confirmado, no crees esta propuesta todavía.</p></>}<label>Plan ante imprevistos <span className="optional">opcional; confirmar con la familia</span><input value={t.contingency} onChange={e=>update(i,'contingency',e.target.value)} placeholder="Qué hacer si cambia el horario" maxLength="240"/></label></section>)}
    <button type="button" className="add-task-button" onClick={()=>setTasks([...tasks,emptyTask()])}><Icon name="plus"/> Agregar otra actividad</button><div className="consent-note"><span>i</span><p>Las habilidades, horarios y límites se usan solo cuando la familia los confirmó. La asociación facilita; no impone asignaciones.</p></div>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Guardar después</button><button className="button primary" disabled={busy||!members.some(m=>m.adult_confirmed)}>{busy?'Creando…':'Presentar para revisar'}<Icon name="arrow"/></button></div></form></Modal>
}
function emptyTask(){return {title:'',category:'home',date:'',start:'',end:'',durationMinutes:'',phases:'Preparar materiales\nConseguir materiales\nEjecutar tarea\nCerrar y dejar en orden',owner:'',organizer:'',reminder:'',supervisor:'',careNeeded:false,adultCareMemberId:'',reliefMemberId:'',contingency:''}}

function ReviewModal({plan,tasks,members,onClose,onDecide}){const [memberId,setMemberId]=useState(''),[phrase,setPhrase]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');const adultMembers=members.filter(m=>m.adult_confirmed&&m.consent_status==='granted');async function decide(kind){setBusy(true);setError('');try{await onDecide(kind,{memberId,confirmation:phrase,note});}catch(e){setError(e.message);}finally{setBusy(false);}}return <Modal title={`Propuesta · Familia ${plan.family_code}`} subtitle="Lean el calendario con la familia. La facilitación no equivale a aprobación." onClose={onClose} wide><div className="review-summary"><span className="period-badge"><Icon name="calendar"/> Plan de {periodName[plan.period]?.toLowerCase()}</span><StatusPill state={plan.status}/></div><div className="review-tasks">{tasks.map((t,i)=><article className="review-task" key={t.id}><div className="review-task-top"><span className="task-number">{String(i+1).padStart(2,'0')}</span><div><h3>{t.title}</h3><span className="category-tag">{categoryName[t.category]}</span>{t.starts_at&&<span className="category-tag">{new Date(t.starts_at).toLocaleString('es-EC',{dateStyle:'medium',timeStyle:'short'})}</span>}</div></div><div className="phase-line"><b>Fases completas</b><p>{t.phases.map(x=>x.label).join(' → ')}</p></div><div className="review-roles"><span><b>Responsable</b>{t.owner_code}</span><span><b>Organiza</b>{members.find(m=>m.id===t.organizer_member_id)?.display_code||'—'}</span><span><b>Recuerda</b>{members.find(m=>m.id===t.reminder_member_id)?.display_code||'—'}</span><span><b>Supervisa</b>{members.find(m=>m.id===t.supervisor_member_id)?.display_code||'—'}</span></div>{t.care_needed===1&&<div className="care-safe"><span>✓ Cuidado cubierto</span><span>Responsable: {t.care_code}</span><span>Relevo: {t.relief_code}</span></div>}{t.contingency&&<p className="contingency"><b>Si surge un imprevisto:</b> {t.contingency}</p>}</article>)}</div><div className="approval-box"><span className="eyebrow">DECISIÓN DE LA FAMILIA</span><p>Registra la respuesta de una persona adulta. Comparte el calendario solo después de escuchar su confirmación explícita.</p><div className="field-pair"><label>Persona adulta que confirma<select value={memberId} onChange={e=>setMemberId(e.target.value)} required><option value="">Elige a la persona</option>{adultMembers.map(m=><option key={m.id} value={m.id}>{m.display_code}</option>)}</select></label><label>Frase de confirmación<input value={phrase} onChange={e=>setPhrase(e.target.value)} placeholder="Escribe: CONFIRMO ESTE CALENDARIO"/></label></div><label>Comentario o ajuste de la familia <span className="optional">opcional</span><textarea rows="2" value={note} onChange={e=>setNote(e.target.value)} placeholder="Anota un cambio o motivo de rechazo; no guardes conversación completa."/></label>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button className="button secondary" disabled={busy} onClick={()=>decide('reject')}>No aceptar</button><button className="button primary" disabled={busy||phrase.trim()!=='CONFIRMO ESTE CALENDARIO'||!memberId} onClick={()=>decide('confirm')}><Icon name="check"/> Confirmar propuesta</button></div><small className="approval-foot">No se crea ningún evento digital hasta una confirmación familiar y una conexión posterior de Google.</small></div></Modal>}

function printGuide(data){const {plan,tasks}=data;const win=window.open('','_blank');if(!win)return;const content=tasks.map(t=>`<article><h2>${escapeHTML(t.title)}</h2><p><b>Tipo:</b> ${escapeHTML(categoryName[t.category]||t.category)} ${t.starts_at?`· <b>Hora:</b> ${new Date(t.starts_at).toLocaleString('es-EC',{dateStyle:'medium',timeStyle:'short'})}`:''}</p><p><b>Fases:</b> ${t.phases.map(x=>escapeHTML(x.label)).join(' → ')}</p><p><b>Responsable completo:</b> ${escapeHTML(t.owner_code||'—')} · <b>Organiza:</b> ${escapeHTML(memberCode(data,t.organizer_member_id))} · <b>Recuerda:</b> ${escapeHTML(memberCode(data,t.reminder_member_id))} · <b>Supervisa:</b> ${escapeHTML(memberCode(data,t.supervisor_member_id))}</p>${t.care_needed?`<p><b>Cuidado:</b> cubierto · Persona adulta: ${escapeHTML(t.care_code||'')} · Relevo: ${escapeHTML(t.relief_code||'')}</p>`:''}${t.contingency?`<p><b>Imprevisto:</b> ${escapeHTML(t.contingency)}</p>`:''}</article>`).join('');win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Guía familiar aprobada</title><style>body{font:16px/1.5 Arial,sans-serif;color:#203833;max-width:760px;margin:36px auto;padding:0 24px}header{border-bottom:3px solid #18836c;padding-bottom:16px}h1{font-size:30px}article{border:1px solid #d9e4dc;border-radius:12px;padding:16px;margin:14px 0;break-inside:avoid}h2{font-size:20px;margin:0}footer{margin-top:26px;color:#48605b;font-size:12px}@media print{.no-print{display:none}body{margin:12mm auto}}</style></head><body><header><div>CAMPSYNC · TIEMPO COMPARTIDO</div><h1>Plan aprobado · Familia ${escapeHTML(plan.family_code)}</h1><p>Período: ${escapeHTML(periodName[plan.period]||plan.period)} · Versión ${plan.version} · Aprobado ${new Date(plan.confirmed_at+'Z').toLocaleDateString('es-EC')}</p><p>Esta guía reproduce la propuesta que confirmó la familia.</p></header>${content}<footer>Conservar solo si la familia lo desea. Para corregir datos, solicitar a la persona facilitadora de la asociación.<br>CampSync · Facilitación comunitaria</footer><button class="no-print" onclick="window.print()">Imprimir / Guardar PDF</button></body></html>`);win.document.close();}
function memberCode(data,id){return data.members.find(m=>m.id===id)?.display_code||'—'}
function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
```

## `src/styles.css`

```css
:root{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#173c39;background:#f7f8f4;font-synthesis:none;text-rendering:optimizeLegibility;--ink:#173c39;--muted:#69817b;--line:#e1e9e2;--green:#0b8067;--dark:#165f53;--blue:#3e70e8;--yellow:#efc949;--paper:#fff;--soft:#f1f5ee;--rose:#d27665;--shadow:0 18px 48px rgba(23,60,57,.08)}*{box-sizing:border-box}body{margin:0;min-width:320px}button,input,select,textarea{font:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #68a9dc;outline-offset:2px}button:disabled{opacity:.58;cursor:not-allowed}.icon{font-size:18px;line-height:1;display:inline-grid;place-items:center;font-family:Arial,sans-serif}.brand-mark{display:grid;place-items:center;width:37px;height:37px;border-radius:12px;background:#dcedd6;color:var(--green);font-size:21px}.brand-mark .icon{font-size:21px}.eyebrow{display:block;font-size:10px;letter-spacing:.14em;font-weight:800;color:#7b948b}.button{border:1px solid transparent;min-height:43px;border-radius:11px;padding:0 16px;display:inline-flex;align-items:center;justify-content:center;gap:10px;font-size:13px;font-weight:700;transition:transform .15s,background .15s,box-shadow .15s}.button:hover{transform:translateY(-1px)}.button.primary{background:var(--green);color:white;box-shadow:0 5px 12px #0b806725}.button.primary:hover{background:#086d58}.button.secondary{background:white;border-color:#dce7df;color:#36564e}.button.secondary:hover{background:#f5f9f4}.button.wide{width:100%}.button.small-button{min-height:36px;padding:0 13px;font-size:12px}.text-button{border:0;background:none;color:var(--green);font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:8px;padding:5px}.text-button .icon{font-size:15px}.icon-button{border:0;background:#f3f6f1;width:36px;height:36px;border-radius:10px;color:#567068;font-size:22px}.icon-button:hover{background:#e8f0e8}

/* Sign in */
.login-shell{min-height:100vh;background:#f6f7f1;padding:24px clamp(20px,6vw,90px) 0;display:flex;flex-direction:column}.login-brand{display:flex;align-items:center;gap:11px;font:800 18px Manrope,sans-serif;letter-spacing:-.04em;color:var(--dark)}.login-grid{width:min(1120px,100%);margin:auto;display:grid;grid-template-columns:1.1fr .72fr;gap:clamp(44px,8vw,120px);align-items:center;padding:55px 0 75px}.login-copy{max-width:550px}.login-copy h1{font:800 clamp(50px,7vw,82px)/.98 Manrope,sans-serif;letter-spacing:-.075em;margin:22px 0;color:#17463d}.login-copy h1 em{font-style:normal;color:var(--green)}.login-copy>p{color:#658078;font-size:17px;line-height:1.65;max-width:380px}.login-art{height:225px;position:relative;margin-top:35px;max-width:480px;overflow:hidden;border-radius:28px;background:#e6f0dc}.sun-disc{position:absolute;width:118px;height:118px;border-radius:50%;background:#f2ca56;top:25px;left:50%;transform:translateX(-50%)}.field-lines{position:absolute;inset:auto -25px -20px;height:125px;transform:rotate(-7deg)}.field-lines i{display:block;height:36px;margin-top:13px;border-top:2px solid #83aa78;border-radius:50%;width:120%}.art-stamp{position:absolute;z-index:2;right:25px;top:25px;border:1px solid #98b292;color:#39745d;border-radius:50%;width:80px;height:80px;display:grid;place-items:center;text-align:center;font-size:9px;letter-spacing:.13em;font-weight:800;transform:rotate(12deg)}.art-person{position:absolute;z-index:2;bottom:38px;width:47px;height:93px;border-radius:22px 22px 6px 6px;background:#bf7156}.art-person:before{content:'';position:absolute;width:36px;height:36px;border-radius:50%;background:#794c3b;top:-29px;left:5px}.person-a{left:25%;background:#edb958;transform:rotate(-8deg)}.person-b{left:43%;height:108px;background:#43806d;transform:rotate(7deg)}.art-plant{position:absolute;z-index:3;bottom:34px;right:25%;font-size:40px;color:#3f785a}.login-card{background:white;border:1px solid #e6ede6;border-radius:22px;padding:34px;box-shadow:0 22px 65px #1c50370c}.mini-mark{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:#f0f5ed;color:var(--green);margin-bottom:23px}.login-card h2{font:700 28px Manrope,sans-serif;letter-spacing:-.045em;margin:9px 0 5px}.login-card>p{color:#83958e;font-size:13px;margin:0 0 23px}.form-stack{display:grid;gap:16px}.form-stack label,.modal label{font-size:12px;font-weight:700;color:#35584f;display:grid;gap:7px}.form-stack label small,.modal label small{font-weight:500;color:#81958d;font-size:10px;line-height:1.45}.form-stack input,.form-stack select,.form-stack textarea,.modal input:not([type=checkbox]),.modal select,.modal textarea{width:100%;min-height:43px;padding:10px 12px;border-radius:9px;border:1px solid #dae5dd;background:#fff;color:#23483f;font-size:13px;font-weight:500}.form-stack input::placeholder,.modal input::placeholder,.modal textarea::placeholder{color:#a6b3ac}.form-stack input:focus,.modal input:focus,.modal select:focus,.modal textarea:focus{outline:0;border-color:#5a9e85;box-shadow:0 0 0 3px #0b806715}.login-card .button{margin-top:4px;min-height:47px}.login-foot{border-top:1px solid #eff2ed;margin-top:23px;padding-top:17px;display:flex;align-items:center;gap:8px;color:#82968d;font-size:11px}.status-dot{width:7px;height:7px;border-radius:50%;background:#45a27d;display:inline-block;box-shadow:0 0 0 3px #45a27d1a}.login-footer{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #e5ebe3;padding:17px 0;color:#82928b;font-size:10px}.login-footer span:first-child{font-weight:800;color:#497361;letter-spacing:.1em}.loading-screen{min-height:100vh;display:flex;align-items:center;justify-content:center;gap:12px;color:var(--muted);font-size:13px}

/* App shell */
.app-shell{min-height:100vh;display:flex;background:#f7f8f5}.sidebar{width:252px;background:#fff;border-right:1px solid #e6ece6;position:fixed;inset:0 auto 0 0;display:flex;flex-direction:column;padding:23px 15px 15px;z-index:4}.sidebar-brand{display:flex;align-items:center;gap:10px;padding:0 8px 26px}.sidebar-brand b{display:block;font:800 16px Manrope,sans-serif;letter-spacing:-.04em}.sidebar-brand small{display:block;color:#899b93;font-size:10px;margin-top:1px}.workspace-label,.nav-label{font-size:9px;color:#9aaba3;font-weight:800;letter-spacing:.13em;padding:0 10px 9px}.workspace-label{display:flex;align-items:center;justify-content:space-between}.workspace-label .icon{font-size:15px}.workspace{border:1px solid #e9eee8;border-radius:12px;padding:10px;display:flex;gap:9px;align-items:center;margin:0 0 27px;box-shadow:0 4px 10px #2b654608}.workspace-avatar,.avatar-button{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;background:#ddecde;color:#376d54;font-size:12px;font-weight:800}.workspace div{min-width:0;flex:1}.workspace b{display:block;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.workspace small{display:block;font-size:10px;color:#82968d;margin-top:2px}.workspace>.icon{color:#91a49b}.nav-label{padding-bottom:8px}.side-nav{display:grid;gap:4px}.nav-item{border:0;background:transparent;min-height:42px;border-radius:10px;text-align:left;display:flex;align-items:center;gap:11px;padding:0 11px;color:#72877e;font-size:12px;font-weight:600}.nav-item .icon{font-size:17px;width:18px}.nav-item>span:nth-child(2){flex:1}.nav-item small{background:#f0f4ec;border-radius:7px;padding:3px 7px;color:#557768;font-size:10px}.nav-item:hover{background:#f5f8f3;color:#335f4e}.nav-item.active{color:#176b54;background:#e9f3e7;font-weight:700}.nav-item.active .icon{color:#0c8066}.sidebar-bottom{margin-top:auto}.offline-card{display:flex;gap:10px;border-radius:13px;padding:13px 11px;background:#f4f7ec;border:1px solid #e8eddd;margin:0 0 12px}.offline-icon{width:29px;height:29px;flex:0 0 auto;border-radius:9px;display:grid;place-items:center;background:#e4edcf;color:#6f8848}.offline-card b{font-size:11px}.offline-card p{margin:4px 0 7px;color:#748477;font-size:10px;line-height:1.5}.offline-card a{font-size:10px;color:#55794b;font-weight:800;text-decoration:none;display:flex;align-items:center;gap:5px}.offline-card a .icon{font-size:13px}.side-link{width:100%;display:flex;align-items:center;gap:10px;background:none;border:0;padding:10px;color:#73877f;text-align:left;font-size:11px}.sidebar-version{padding:11px 10px 0;color:#a0afa8;font-size:8px;letter-spacing:.1em}.main-area{margin-left:252px;width:calc(100% - 252px);min-height:100vh;display:flex;flex-direction:column}.topbar{height:62px;flex:0 0 auto;background:#ffffffc9;border-bottom:1px solid #e7ece7;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(24px,4vw,52px);backdrop-filter:blur(12px)}.breadcrumb{display:flex;align-items:center;gap:10px;color:#91a199;font-size:11px}.breadcrumb i{font-style:normal;color:#c2ccc4}.breadcrumb b{color:#49685b;font-weight:700}.top-actions{display:flex;align-items:center;gap:16px}.privacy-chip{font-size:10px;color:#67847a;display:flex;align-items:center;gap:7px}.privacy-chip .status-dot{width:6px;height:6px}.avatar-button{border:0;width:30px;height:30px}.page-content{width:min(1180px,100%);margin:0 auto;padding:36px clamp(22px,4vw,52px) 42px;flex:1}.page-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:25px}.page-heading .eyebrow{color:#789487}.eyebrow-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#57a27d;margin:0 6px 1px 0}.page-heading h1{font:800 clamp(29px,3.2vw,39px)/1.14 Manrope,sans-serif;letter-spacing:-.06em;color:#173f38;margin:7px 0 5px}.page-heading p{margin:0;color:#7a8e86;font-size:12px}.heading-sun{color:#d0a928;font-size:.56em;vertical-align:top;margin-left:4px}.stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.stat-card{position:relative;overflow:hidden;background:white;border:1px solid #e7eee7;border-radius:15px;padding:15px 15px 14px;min-height:112px}.stat-top{display:flex;justify-content:space-between;align-items:center;color:#71867d;font-size:10px;font-weight:600;gap:6px}.stat-icon{width:28px;height:28px;display:grid;place-items:center;border-radius:9px;font-size:16px}.tone-green .stat-icon{background:#e6f3e8;color:#288363}.tone-blue .stat-icon{background:#edf0fd;color:#4d6ed3}.tone-yellow .stat-icon{background:#fbf5dc;color:#a68b26}.tone-rose .stat-icon{background:#f9edeb;color:#c07767}.stat-bottom{display:flex;align-items:baseline;gap:8px;margin-top:11px}.stat-bottom b{font:800 27px Manrope,sans-serif;letter-spacing:-.06em;color:#24483e}.stat-bottom small{font-size:9px;color:#9aa89f}.stat-spark{position:absolute;right:13px;bottom:12px;display:flex;align-items:end;gap:3px;opacity:.34}.stat-spark i{width:3px;border-radius:3px;background:#80b498;height:7px}.stat-spark i:nth-child(2){height:11px}.stat-spark i:nth-child(3){height:5px}.stat-spark i:nth-child(4){height:14px}.stat-spark i:nth-child(5){height:9px}.overview-grid{display:grid;grid-template-columns:1.12fr .88fr;gap:14px;margin-top:15px}.surface{background:white;border:1px solid #e6ede6;border-radius:15px}.activity-surface,.families-surface{min-height:275px;padding:19px}.surface-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:15px}.surface-header h2{font:700 18px Manrope,sans-serif;letter-spacing:-.04em;margin:5px 0 0;color:#21473e}.surface-header .eyebrow{font-size:9px}.empty-panel{min-height:185px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px}.empty-illustration{width:42px;height:42px;display:grid;place-items:center;border-radius:14px;background:#f0f5ed;color:#82a081;font-size:20px;margin-bottom:9px}.empty-panel>b{font-size:12px;color:#456458}.empty-panel>p{font-size:10px;line-height:1.55;color:#8b9b92;max-width:255px;margin:5px auto 11px}.plan-list{display:grid}.plan-row{display:flex;align-items:center;gap:11px;padding:12px 2px;border-top:1px solid #f0f3ef}.plan-icon{width:33px;height:33px;border-radius:10px;display:grid;place-items:center;background:#edf4e9;color:#59876a}.plan-row-main{flex:1}.plan-row-main b{display:block;color:#36594c;font-size:11px}.plan-row-main small{display:block;color:#96a49c;font-size:9px;margin-top:3px}.status-pill{display:inline-flex;align-items:center;gap:6px;border-radius:20px;background:#f1f4ef;padding:5px 9px;color:#72867d;font-size:9px;font-weight:700;white-space:nowrap}.status-pill i{display:block;width:5px;height:5px;border-radius:50%;background:currentColor}.status-proposed{background:#edf1fd;color:#5971c1}.status-confirmed{background:#e8f5ea;color:#478766}.status-rejected{background:#f9eeeb;color:#b96f61}.status-paused{background:#f2f1ec;color:#8c8976}.family-list{display:grid}.family-row{width:100%;display:flex;align-items:center;text-align:left;gap:10px;border:0;background:transparent;border-top:1px solid #f0f3ef;padding:10px 1px;color:#789187}.family-row:hover{background:#fbfcfa}.family-monogram{width:34px;height:34px;flex:0 0 auto;border-radius:11px;display:grid;place-items:center;background:#eff2df;color:#78834a;font-size:12px;font-weight:800}.family-row>span:nth-child(2){flex:1}.family-row b{display:block;color:#436356;font-size:10px}.family-row small{display:block;color:#9aa89f;font-size:9px;margin-top:3px}.family-row>.icon{font-size:15px}.add-family-row{border:1px dashed #dce6d9;border-radius:9px;background:transparent;margin-top:8px;padding:9px;color:#6f8d6c;font-size:10px;font-weight:700;text-align:left}.add-family-row span{font-size:15px;margin-right:6px}.insight-strip{margin-top:14px;background:#edf5e8;border:1px solid #e0ebdc;border-radius:13px;padding:13px 16px;display:flex;align-items:center;gap:12px}.insight-icon{width:31px;height:31px;display:grid;place-items:center;border-radius:10px;background:#deebd7;color:#6c8f55}.insight-strip>div:nth-child(2){flex:1}.insight-strip b{font-size:11px;color:#3e664d}.insight-strip p{margin:3px 0 0;color:#718778;font-size:10px;line-height:1.45}.insight-tag{font-size:8px;letter-spacing:.1em;font-weight:800;color:#82966c}.measure-preview{margin-top:14px;background:#fff;border:1px solid #e7eee7;border-radius:15px;padding:17px 20px;display:flex;align-items:center;justify-content:space-between;gap:20px}.measure-copy{max-width:490px}.measure-copy h2{font:700 19px Manrope,sans-serif;letter-spacing:-.04em;margin:6px 0;color:#274d41}.measure-copy h2 em{font-style:normal;color:#84985e}.measure-copy>p{font-size:10px;line-height:1.5;color:#82948b;margin:0 0 6px}.metric-empty{min-width:235px;border-left:1px solid #ebf0ea;padding-left:28px}.metric-value{font:800 29px Manrope,sans-serif;color:#b7c4b7;letter-spacing:-.07em}.metric-value small{font:500 9px 'DM Sans',sans-serif;letter-spacing:0;color:#95a69a;margin-left:7px}.pending-tag{display:inline-flex;gap:6px;align-items:center;color:#86988f;background:#f4f6f1;border-radius:20px;padding:5px 8px;font-size:8px}.pending-tag i{width:5px;height:5px;border-radius:50%;background:#c5a64f}.metric-line{height:22px;display:flex;align-items:end;gap:6px;margin-top:7px}.metric-line i{width:10px;height:4px;border-radius:5px;background:#e7ede5}.metric-line i:nth-child(2),.metric-line i:nth-child(5){height:7px}.page-bottom{padding:12px clamp(22px,4vw,52px);border-top:1px solid #e7ece7;color:#96a39c;font-size:9px;display:flex;justify-content:space-between;gap:15px}.page-bottom span{color:#7f938a}

/* Other dashboard views */
.family-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.family-card{background:white;border:1px solid #e4ece4;border-radius:15px;padding:17px}.family-card-top{display:flex;align-items:center;justify-content:space-between}.family-card .family-monogram{width:40px;height:40px;border-radius:13px;font-size:14px}.family-card h3{font:700 15px Manrope,sans-serif;margin:14px 0 4px;color:#315549}.family-card>p{font-size:10px;color:#8b9c93;margin:0 0 16px}.family-meta{display:flex;justify-content:space-between;border-top:1px solid #eef2ed;border-bottom:1px solid #eef2ed;padding:10px 0;margin-bottom:12px;color:#82958b;font-size:9px}.family-meta span:first-child{display:flex;align-items:center;gap:5px}.family-meta .icon{font-size:13px}.family-card>.button{min-height:36px}.filter-tabs{display:flex;gap:5px;padding:4px;background:#edf2eb;border-radius:10px;width:max-content;margin-bottom:14px}.filter-tabs button{border:0;background:transparent;color:#7a8d82;border-radius:7px;padding:8px 12px;font-size:10px;font-weight:700}.filter-tabs button.selected{background:white;color:#33634d;box-shadow:0 2px 5px #274c310d}.filter-tabs small{margin-left:4px;color:#9aa99e}.table-card{overflow:hidden;background:white;border:1px solid #e5ece5;border-radius:14px}.table-head,.table-row{display:grid;grid-template-columns:1.4fr .8fr .8fr .6fr;gap:12px;align-items:center;padding:12px 16px}.table-head{background:#f8faf7;color:#97a59d;font-size:8px;font-weight:800;letter-spacing:.1em}.table-row{min-height:66px;border-top:1px solid #f0f3ef}.table-family{display:flex;align-items:center;gap:10px}.table-family b{display:block;color:#3a5d50;font-size:10px}.table-family small{display:block;color:#99a89e;font-size:9px;margin-top:3px}.date-cell{color:#83958c;font-size:10px}.row-actions{display:flex;justify-content:flex-end}.row-actions .text-button{font-size:10px}.muted{color:#b4bdb6;font-size:12px}.method-card{display:grid;grid-template-columns:1.1fr .9fr;gap:20px;padding:22px;background:white;border:1px solid #e4ece4;border-radius:15px}.method-main h2{font:700 19px Manrope,sans-serif;margin:8px 0}.formula{font:600 clamp(13px,1.8vw,20px) Manrope,sans-serif;color:#3c7056;letter-spacing:-.03em;margin:14px 0 8px}.formula i{color:#9a9f7c;font-style:normal}.method-main>p{color:#81938a;font-size:10px;line-height:1.6;max-width:570px}.method-stats{display:grid;grid-template-columns:repeat(3,1fr);align-content:center;border-left:1px solid #e9eee8;padding-left:20px;gap:10px}.method-stats>div{display:flex;flex-direction:column;gap:5px}.method-stats b{font:800 24px Manrope,sans-serif;letter-spacing:-.05em;color:#315c4b}.method-stats span{font-size:9px;color:#899a90;line-height:1.4}.empty-data-note{margin-top:13px;padding:18px;background:#f9faf7;border:1px dashed #dbe5d9;border-radius:14px;display:flex;align-items:center;gap:14px}.empty-data-note .empty-illustration{margin:0;flex:0 0 auto}.empty-data-note>div:nth-child(2){flex:1}.empty-data-note b{color:#48685a;font-size:11px}.empty-data-note p{font-size:10px;line-height:1.6;color:#85968c;margin:5px 0 0}.settings-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.settings-card{padding:19px}.settings-card h3{font:700 15px Manrope,sans-serif;color:#33594c;margin:10px 0 5px}.settings-card p{font-size:10px;line-height:1.6;color:#82948a;margin:0 0 14px}

/* Modals and forms */
.modal-scrim{position:fixed;inset:0;z-index:20;background:#17382f73;backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:18px}.modal{background:#fff;width:min(490px,100%);max-height:min(90vh,820px);overflow:auto;border-radius:18px;padding:23px;box-shadow:0 30px 90px #122e2770}.modal-wide{width:min(820px,100%)}.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:19px}.modal-head h2{font:700 21px Manrope,sans-serif;color:#21483d;letter-spacing:-.045em;margin:5px 0}.modal-head p{font-size:10px;color:#87978e;line-height:1.5;margin:0;max-width:640px}.modal .eyebrow{font-size:9px}.optional{font-size:9px;font-weight:500;color:#94a39a}.form-actions{display:flex;justify-content:flex-end;gap:8px;padding-top:6px}.consent-note{display:flex;align-items:flex-start;gap:9px;border-radius:10px;background:#f2f6eb;padding:11px}.consent-note>span{width:17px;height:17px;flex:0 0 auto;display:grid;place-items:center;border-radius:50%;background:#e0e9d3;color:#728b56;font-size:10px;font-weight:800}.consent-note p{margin:0;font-size:10px;line-height:1.55;color:#71836e}.error-text{margin:0;color:#a8433c;background:#fff0ee;border-radius:8px;padding:8px 10px;font-size:11px;line-height:1.45}.member-list{display:grid;gap:7px;margin:0 0 16px;max-height:145px;overflow:auto}.member-chip{display:flex;align-items:center;gap:9px;padding:8px 10px;background:#f8faf7;border:1px solid #edf1ec;border-radius:10px}.member-avatar{width:27px;height:27px;display:grid;place-items:center;border-radius:9px;background:#e5efdf;color:#52784c;font-size:10px;font-weight:800}.member-chip b{display:block;color:#456458;font-size:10px}.member-chip small{display:block;color:#91a097;font-size:9px;margin-top:3px}.members-empty{color:#98a69e;text-align:center;padding:10px;font-size:10px}.member-form{border-top:1px solid #edf1ec;padding-top:15px}.check-row{display:flex!important;align-items:flex-start;gap:9px!important;font-size:10px!important;line-height:1.5;color:#547266!important}.check-row input[type=checkbox]{width:15px;height:15px;min-height:auto;accent-color:#16816a;margin:0;flex:0 0 auto}.field-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.field-pair>label{min-width:0}.member-form .field-pair{gap:10px}.modal-empty{min-height:230px}.plan-form{gap:13px}.plan-top-fields{grid-template-columns:1fr .55fr}.task-editor{border:1px solid #e4ece4;border-radius:13px;padding:15px;display:grid;gap:13px;background:#fcfdfa}.task-editor>header{display:flex;align-items:center;gap:8px;color:#416557;font-size:11px}.task-number{display:grid;place-items:center;width:27px;height:27px;border-radius:9px;background:#eaf1e2;color:#628047;font-size:9px;font-weight:800}.remove-task{margin-left:auto;color:#ad7062}.task-editor label>small{display:block;color:#91a198;font-weight:500;font-size:9px;margin:0 0 1px}.time-fields{grid-template-columns:repeat(4,minmax(0,1fr))}.role-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.role-grid label{min-width:0}.callout-warning{background:#fff7e5;border:1px solid #f0dfaa;border-radius:9px;padding:10px;color:#8d7131;font-size:10px}.help-copy{margin:-7px 0 0;color:#8e9d92;font-size:9px;line-height:1.5}.add-task-button{border:1px dashed #cdddcf;background:#f8fbf6;border-radius:10px;min-height:41px;color:#598065;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:7px}.confirmed-context{background:#f6f9f3;border:1px solid #e7eee1;border-radius:10px;padding:11px 12px}.confirmed-context>p{font-size:10px;color:#87968b;margin:7px 0 0;line-height:1.5}.confirmed-context>div{display:flex;gap:9px;align-items:flex-start;border-top:1px solid #e8eee3;padding-top:7px;margin-top:7px}.confirmed-context>div b{min-width:38px;color:#577556;font-size:9px}.confirmed-context>div p{font-size:9px;line-height:1.5;color:#829186;margin:0}.review-summary{display:flex;align-items:center;justify-content:space-between;margin-bottom:11px}.period-badge{display:flex;align-items:center;gap:6px;color:#668274;font-size:10px}.period-badge .icon{font-size:14px}.review-tasks{display:grid;gap:9px;max-height:320px;overflow:auto}.review-task{padding:13px;border:1px solid #e7eee7;border-radius:12px;background:#fcfdfa}.review-task-top{display:flex;align-items:flex-start;gap:9px}.review-task h3{font:700 13px Manrope,sans-serif;margin:3px 0 6px;color:#355b4e}.category-tag{display:inline-block;border-radius:5px;background:#eef3e8;color:#758850;padding:3px 6px;font-size:8px;margin:0 5px 3px 0}.phase-line{border-top:1px solid #eef2ed;margin-top:10px;padding-top:8px}.phase-line b{font-size:9px;color:#72877b}.phase-line p{font-size:9px;color:#82928a;line-height:1.6;margin:4px 0}.review-roles{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:8px}.review-roles span{padding:7px;background:#f7f9f5;border-radius:7px;color:#496c5a;font-size:9px}.review-roles b{display:block;font-size:8px;color:#91a196;font-weight:600;margin-bottom:3px}.care-safe{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;background:#eef7ec;color:#478058;border-radius:7px;padding:8px;font-size:9px}.contingency{border-left:2px solid #e2c45a;padding-left:8px;color:#7b7552;font-size:9px;line-height:1.5;margin:9px 0 0}.approval-box{border:1px solid #dfeade;border-radius:12px;background:#f8faf6;padding:14px;margin-top:12px;display:grid;gap:10px}.approval-box>p{font-size:10px;line-height:1.5;color:#7c8e83;margin:0}.approval-box .form-actions{padding-top:1px}.approval-box .button{min-height:38px;font-size:10px}.approval-foot{color:#97a59b;font-size:8px;line-height:1.5}.toast{position:fixed;z-index:25;right:24px;bottom:20px;border:1px solid #dce8db;background:#fff;border-radius:12px;box-shadow:var(--shadow);padding:12px 15px;display:flex;align-items:center;gap:9px;color:#456a55;font-size:11px;max-width:min(420px,calc(100vw - 32px))}.toast-check{display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:#e6f4e7;color:#388057}.toast-error{color:#9a4840}.toast-error button{border:0;background:transparent;color:#9a4840;font-size:10px;text-decoration:underline;margin-left:8px}

@media(max-width:1080px){.sidebar{width:218px}.main-area{margin-left:218px;width:calc(100% - 218px)}.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.family-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.overview-grid{grid-template-columns:1fr 1fr}.table-head,.table-row{grid-template-columns:1.3fr .8fr .7fr .6fr;padding-left:12px;padding-right:12px}}
@media(max-width:760px){.login-shell{padding:18px 18px 0}.login-grid{grid-template-columns:1fr;gap:24px;padding:38px 0}.login-copy h1{font-size:55px}.login-copy>p{font-size:14px}.login-art{height:150px;margin-top:20px}.person-a,.person-b{transform:scale(.72);transform-origin:bottom}.art-stamp{width:61px;height:61px;font-size:7px}.sun-disc{width:80px;height:80px}.login-card{padding:24px}.login-footer{flex-wrap:wrap}.login-footer span:last-child{display:none}.sidebar{width:auto;height:62px;inset:auto 0 0 0;border-right:0;border-top:1px solid #e3ebe3;padding:5px 9px;background:#fffffff2;backdrop-filter:blur(14px);flex-direction:row;justify-content:space-around}.sidebar-brand,.workspace-label,.workspace,.nav-label,.sidebar-bottom{display:none}.side-nav{width:100%;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.nav-item{min-height:48px;flex-direction:column;justify-content:center;gap:3px;padding:3px;font-size:8px;border-radius:10px}.nav-item .icon{font-size:16px}.nav-item small{position:absolute;transform:translate(14px,-13px);padding:1px 4px}.main-area{width:100%;margin:0;min-height:calc(100vh - 62px);padding-bottom:62px}.topbar{height:52px;padding:0 16px}.breadcrumb{font-size:10px}.privacy-chip{font-size:0}.privacy-chip .status-dot{width:8px;height:8px}.page-content{padding:25px 16px 30px}.page-heading{align-items:flex-start;flex-direction:column;margin-bottom:18px;gap:13px}.page-heading h1{font-size:31px}.page-heading p{font-size:11px}.page-heading>.button{min-height:39px}.stats-grid{gap:8px}.stat-card{padding:12px;min-height:101px}.stat-top{font-size:9px}.stat-bottom{margin-top:12px;display:block}.stat-bottom b{font-size:24px}.stat-bottom small{display:block;margin-top:1px}.stat-spark{right:10px;bottom:9px}.overview-grid{grid-template-columns:1fr;gap:10px;margin-top:10px}.activity-surface,.families-surface{min-height:230px;padding:15px}.surface-header h2{font-size:16px}.insight-strip{align-items:flex-start;padding:12px;gap:9px}.insight-tag{display:none}.insight-strip p{font-size:9px}.measure-preview{align-items:flex-start;flex-direction:column;padding:15px}.metric-empty{width:100%;border-left:0;border-top:1px solid #ebf0ea;padding:11px 0 0}.measure-copy h2{font-size:17px}.page-bottom{font-size:8px;padding:10px 16px 72px}.page-bottom span{display:none}.family-cards{grid-template-columns:1fr}.table-head{display:none}.table-row{grid-template-columns:1fr auto;gap:7px;padding:12px}.table-row>.status-pill{grid-column:2;grid-row:1}.table-row>.date-cell{grid-column:1;grid-row:2;padding-left:44px}.table-row>.row-actions{grid-column:2;grid-row:2}.filter-tabs{width:100%;justify-content:space-between}.filter-tabs button{padding:8px 9px;font-size:9px}.method-card{grid-template-columns:1fr;padding:17px;gap:10px}.method-stats{border-left:0;border-top:1px solid #e9eee8;padding:12px 0 0}.method-stats b{font-size:19px}.method-stats span{font-size:8px}.formula{font-size:14px;line-height:1.5}.empty-data-note{align-items:flex-start;flex-wrap:wrap}.empty-data-note>.pending-tag{margin-left:54px}.settings-grid{grid-template-columns:1fr}.modal-scrim{align-items:flex-end;padding:0}.modal{max-height:92vh;border-radius:18px 18px 0 0;padding:19px 17px 22px}.modal-wide{width:100%}.modal-head h2{font-size:19px}.field-pair{grid-template-columns:1fr 1fr;gap:9px}.field-pair.plan-top-fields{grid-template-columns:1fr .6fr}.time-fields{grid-template-columns:1fr 1fr}.role-grid{grid-template-columns:1fr 1fr;gap:8px}.task-editor{padding:12px}.review-roles{grid-template-columns:repeat(2,1fr)}.review-tasks{max-height:260px}.approval-box{padding:11px}.form-actions .button{flex:1;padding:0 9px;font-size:10px}.review-summary{gap:6px}}
@media(max-width:400px){.stats-grid{grid-template-columns:1fr 1fr}.stat-top{font-size:8px}.stat-icon{width:23px;height:23px}.stat-bottom b{font-size:21px}.modal label{font-size:11px}.modal input:not([type=checkbox]),.modal select,.modal textarea{font-size:12px;padding:9px}.field-pair{grid-template-columns:1fr}.role-grid{grid-template-columns:1fr}.page-heading>.button{width:100%}.privacy-chip{display:none}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
.demo-banner{margin:0 0 19px;background:#fff7dd;border:1px solid #f0dfaa;color:#806c2c;border-radius:10px;padding:9px 12px;display:flex;align-items:center;gap:9px}.demo-banner>span{font-size:18px}.demo-banner b{display:block;font-size:10px}.demo-banner small{display:block;font-size:9px;margin-top:3px;color:#94834e}
.measurement-actions{display:flex;align-items:center;gap:8px}.measurement-actions select{min-height:41px;border:1px solid #dfe8df;background:white;border-radius:10px;color:#5c796b;padding:0 11px;font-size:10px}.measurement-checks{display:grid;gap:9px;padding:13px;border:1px solid #e7eee7;border-radius:10px;background:#fafcf9}.measurement-checks>.eyebrow{margin-bottom:2px}.method-stats{grid-template-columns:repeat(4,minmax(0,1fr))}.metric-numbers input{font-variant-numeric:tabular-nums}
@media(max-width:760px){.measurement-actions{width:100%;display:grid;grid-template-columns:.9fr 1.1fr}.measurement-actions .button{white-space:nowrap;font-size:9px;padding:0 9px}.method-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:400px){.measurement-actions{grid-template-columns:1fr}.measurement-actions select{height:40px}.measurement-actions .button{width:100%}}

.demo-credentials{display:grid;gap:7px;margin-top:15px;padding:12px;border:1px solid #e3ecdf;border-radius:11px;background:#f7faf4;color:#43675b;font-size:11px}.demo-credentials>div{display:grid;gap:3px}.demo-credentials small{color:#82958c;font-size:10px}.demo-credentials button{justify-self:start;padding:0;border:0;background:transparent;color:#087e6a;font-size:11px;font-weight:800;text-decoration:underline;cursor:pointer}
```

## `scripts/write-netlify-redirects.mjs`

```javascript
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const dist = resolve('dist');
await mkdir(dist, { recursive: true });

const configuredOrigin = process.env.CAMPSYNC_API_ORIGIN?.trim();
const redirects = [];

if (configuredOrigin) {
  const api = new URL(configuredOrigin);
  if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash) {
    throw new Error('CAMPSYNC_API_ORIGIN debe ser un origen HTTPS sin credenciales, ruta ni parámetros.');
  }
  const origin = api.origin.replace(/\/$/, '');
  redirects.push(
    `/api/* ${origin}/api/:splat 200!`,
    `/webhooks/* ${origin}/webhooks/:splat 200!`,
  );
} else {
  console.warn('CAMPSYNC_API_ORIGIN no está configurado; el sitio se publicará sin conexión a la API.');
}

redirects.push('/* /index.html 200');
await writeFile(resolve(dist, '_redirects'), `${redirects.join('\n')}\n`, 'utf8');
```

## `worker/index.js`

```javascript
const CONFIRMATION = 'CONFIRMO ESTE CALENDARIO';
const encoder = new TextEncoder();

const statement = (db, sql, args = []) => db.prepare(sql).bind(...args);
const first = (db, sql, ...args) => statement(db, sql, args).first();
const all = async (db, sql, ...args) => (await statement(db, sql, args).all()).results ?? [];
const run = (db, sql, ...args) => statement(db, sql, args).run();
const batch = (db, entries) => db.batch(entries.map(([sql, args = []]) => statement(db, sql, args)));

function json(value, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'x-frame-options': 'DENY',
      ...extraHeaders,
    },
  });
}

function fail(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function bodyJson(request, limit = 64_000) {
  const text = await request.text();
  if (text.length > limit) throw fail('Solicitud demasiado grande', 413);
  try { return text ? JSON.parse(text) : {}; }
  catch { throw fail('El cuerpo debe ser JSON válido', 400); }
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  if (typeof value !== 'string' || value.length % 2 || !/^[0-9a-f]+$/i.test(value)) return new Uint8Array();
  return new Uint8Array(value.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function digest(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function verifyPassword(password, stored) {
  const [kind, iterationsText, saltText, hashText] = String(stored).split(':');
  const iterations = Number(iterationsText);
  const expected = fromHex(hashText);
  if (kind !== 'pbkdf2' || !Number.isInteger(iterations) || iterations !== 100_000 || !saltText || expected.length !== 32) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(saltText), iterations }, key, 256));
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

function cookieValue(request, name) {
  const prefix = `${name}=`;
  return request.headers.get('cookie')?.split(';').map((value) => value.trim()).find((value) => value.startsWith(prefix))?.slice(prefix.length) ?? '';
}

function auditEntry(user, action, type, id, detail = {}) {
  return [
    'INSERT INTO audit_log(id,association_id,user_id,action,entity_type,entity_id,detail_json) VALUES(?,?,?,?,?,?,?)',
    [crypto.randomUUID(), user.association_id, user.id, action, type, id, JSON.stringify(detail)],
  ];
}

async function sessionUser(db, request) {
  const raw = cookieValue(request, 'campsync_session');
  if (!raw) return null;
  const tokenHash = await digest(raw);
  const user = await first(db, `SELECT u.id,u.association_id,u.site_id,u.email,u.display_name,u.role,s.expires_at
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?`, tokenHash);
  if (!user || Date.parse(`${String(user.expires_at).replace(' ', 'T')}Z`) < Date.now()) {
    await run(db, 'DELETE FROM sessions WHERE token_hash=?', tokenHash);
    return null;
  }
  return user;
}

async function familyInScope(db, user, familyId) {
  return first(db, 'SELECT * FROM families WHERE id=? AND association_id=? AND status="active"', familyId, user.association_id);
}

async function memberInFamily(db, familyId, memberId) {
  if (!memberId) return null;
  return first(db, "SELECT * FROM family_members WHERE id=? AND family_id=? AND consent_status='granted'", memberId, familyId);
}

async function isAdult(db, familyId, memberId) {
  const member = await memberInFamily(db, familyId, memberId);
  return Boolean(member && member.adult_confirmed === 1);
}

async function getTasks(db, planId) {
  const tasks = await all(db, `SELECT t.*, fm.display_code owner_code, care.display_code care_code,
    relief.display_code relief_code FROM tasks t
    LEFT JOIN family_members fm ON fm.id=t.owner_member_id
    LEFT JOIN family_members care ON care.id=t.adult_care_member_id
    LEFT JOIN family_members relief ON relief.id=t.relief_member_id
    WHERE t.plan_id=? ORDER BY t.starts_at,t.title`, planId);
  for (const task of tasks) {
    task.phases = await all(db, 'SELECT sequence,label FROM task_phases WHERE task_id=? ORDER BY sequence', task.id);
  }
  return tasks;
}

async function rateLimit(db, request) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipHash = await digest(ip);
  const result = await first(db, `INSERT INTO login_attempts(ip_hash,attempts,window_started_at)
    VALUES(?,1,CURRENT_TIMESTAMP)
    ON CONFLICT(ip_hash) DO UPDATE SET
      attempts=CASE WHEN datetime(login_attempts.window_started_at,'+1 minute')<=datetime('now') THEN 1 ELSE login_attempts.attempts+1 END,
      window_started_at=CASE WHEN datetime(login_attempts.window_started_at,'+1 minute')<=datetime('now') THEN CURRENT_TIMESTAMP ELSE login_attempts.window_started_at END
    RETURNING attempts`, ipHash);
  return Number(result?.attempts ?? 1) <= 8;
}

function checkOrigin(request, env) {
  const origin = request.headers.get('origin');
  if (!origin) return;
  if (!env.APP_ORIGIN) throw fail('API_ORIGIN no está configurado', 503);
  let received;
  try { received = new URL(origin).origin; }
  catch { throw fail('Origen de solicitud no válido', 403); }
  if (received !== new URL(env.APP_ORIGIN).origin) throw fail('Origen de solicitud no válido', 403);
}

async function api(request, env, url) {
  const db = env.DB;
  const { pathname: path } = url;
  const method = request.method;
  if (method !== 'GET') checkOrigin(request, env);

  if (method === 'GET' && path === '/api/health') {
    const check = await first(db, 'SELECT 1 AS ok');
    return json({ ok: check?.ok === 1, service: 'campsync', database: 'connected' });
  }

  if (method === 'POST' && path === '/api/auth/login') {
    if (!(await rateLimit(db, request))) return json({ error: 'Demasiados intentos. Espera un minuto.' }, 429);
    const body = await bodyJson(request);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (password.length > 200) return json({ error: 'Correo o contraseña incorrectos' }, 401);
    const user = await first(db, 'SELECT * FROM users WHERE email=?', email);
    if (!user || !(await verifyPassword(password, user.password_hash))) return json({ error: 'Correo o contraseña incorrectos' }, 401);
    const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const expires = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    await run(db, 'INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', await digest(token), user.id, expires);
    const response = json({ user: { id: user.id, associationId: user.association_id, siteId: user.site_id, email: user.email, name: user.display_name, role: user.role } });
    response.headers.append('set-cookie', `campsync_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200; Secure`);
    return response;
  }

  const user = await sessionUser(db, request);
  if (!user) throw fail('Inicia sesión para continuar', 401);
  const requireWrite = () => {
    if (!['admin', 'facilitator'].includes(user.role)) throw fail('Tu rol permite solo lectura', 403);
  };

  if (method === 'POST' && path === '/api/auth/logout') {
    const raw = cookieValue(request, 'campsync_session');
    if (raw) await run(db, 'DELETE FROM sessions WHERE token_hash=?', await digest(raw));
    const response = json({ ok: true });
    response.headers.append('set-cookie', 'campsync_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure');
    return response;
  }
  if (method === 'GET' && path === '/api/me') {
    return json({ user: { id: user.id, associationId: user.association_id, siteId: user.site_id, email: user.email, name: user.display_name, role: user.role } });
  }

  if (method === 'GET' && path === '/api/dashboard') {
    const association = await first(db, 'SELECT is_demo FROM associations WHERE id=?', user.association_id);
    const period = url.searchParams.get('period') || '30';
    if (!['30', '90', 'all'].includes(period)) throw fail('Período de medición no válido');
    const fromDate = period === 'all' ? null : new Date(Date.now() - Number(period) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const siteArgs = user.site_id ? [user.site_id] : [];
    const families = (await first(db, `SELECT COUNT(*) n FROM families WHERE association_id=? AND status='active'${user.site_id ? ' AND site_id=?' : ''}`, user.association_id, ...siteArgs)).n;
    const plans = await all(db, `SELECT p.status,COUNT(*) n FROM plans p JOIN families f ON f.id=p.family_id WHERE p.association_id=?${user.site_id ? ' AND f.site_id=?' : ''} GROUP BY p.status`, user.association_id, ...siteArgs);
    const counts = Object.fromEntries(plans.map((row) => [row.status, row.n]));
    const measureArgs = [user.association_id, ...siteArgs, ...(fromDate ? [fromDate] : [])];
    const measures = await first(db, `WITH scoped AS (
      SELECT *,CASE WHEN consented=1 AND woman_metric_opt_in=1 AND baseline_comparable=1 AND adult_owner_agreed=1 AND care_covered=1 AND resources_verified=1 AND accepted=1 AND minutes_before IS NOT NULL AND minutes_after IS NOT NULL THEN 1 ELSE 0 END qualified,
      (minutes_before-minutes_after-new_service_minutes)/60.0 net_hours
      FROM measurements WHERE association_id=?${user.site_id ? ' AND family_id IN (SELECT id FROM families WHERE site_id=?)' : ''}${fromDate ? ' AND date(observed_at)>=date(?)' : ''} AND datetime(observed_at)<=datetime('now')
    ), weeks AS (
      SELECT member_id,period_label,season,SUM(net_hours) net_hours FROM scoped WHERE qualified=1 GROUP BY member_id,period_label,season
    )
    SELECT (SELECT COUNT(*) FROM scoped) n,(SELECT SUM(qualified) FROM scoped) qualified,
      (SELECT AVG(net_hours) FROM weeks) mean_week_hours,
      (SELECT COUNT(*) FROM weeks WHERE net_hours<0) negative_weeks FROM scoped`, ...measureArgs);
    const incidents = (await first(db, `SELECT COUNT(*) n FROM incidents i JOIN plans p ON p.id=i.plan_id JOIN families f ON f.id=p.family_id WHERE p.association_id=? AND i.created_at>=datetime('now','-30 days')${user.site_id ? ' AND f.site_id=?' : ''}`, user.association_id, ...siteArgs)).n;
    return json({ isDemo: association?.is_demo === 1, period, families, proposed: counts.proposed || 0, confirmed: counts.confirmed || 0, rejected: counts.rejected || 0, incidents, measurements: measures?.qualified || 0, measurementTotal: measures?.n || 0, metrics: { hoursNet: measures?.mean_week_hours ?? null, negative: measures?.negative_weeks || 0, notQualifiable: Math.max(0, (measures?.n || 0) - (measures?.qualified || 0)) } });
  }

  if (method === 'GET' && path === '/api/families') {
    const families = await all(db, `SELECT f.id,f.family_code,f.territory,f.status,f.site_id,f.created_at,
      (SELECT COUNT(*) FROM family_members m WHERE m.family_id=f.id) member_count
      FROM families f WHERE f.association_id=?${user.site_id ? ' AND f.site_id=?' : ''} ORDER BY f.created_at DESC`, user.association_id, ...(user.site_id ? [user.site_id] : []));
    return json({ families });
  }
  if (method === 'POST' && path === '/api/families') {
    requireWrite();
    const body = await bodyJson(request);
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,24}$/.test(code)) throw fail('Usa un código interno de 3 a 24 caracteres');
    const id = crypto.randomUUID();
    await batch(db, [
      ['INSERT INTO families(id,association_id,site_id,family_code,territory) VALUES(?,?,?,?,?)', [id, user.association_id, user.site_id || null, code, String(body.territory || '').trim() || null]],
      auditEntry(user, 'family.created', 'family', id),
    ]);
    return json({ id, code }, 201);
  }

  const memberMatch = path.match(/^\/api\/families\/([^/]+)\/members$/);
  if (memberMatch && method === 'GET') {
    const family = await familyInScope(db, user, memberMatch[1]);
    if (!family || (user.site_id && family.site_id !== user.site_id)) throw fail('Familia no encontrada', 404);
    const members = await all(db, 'SELECT id,display_code,adult_confirmed,consent_status FROM family_members WHERE family_id=? ORDER BY display_code', family.id);
    for (const member of members) {
      member.preferences = await all(db, "SELECT kind,value FROM member_preferences WHERE member_id=? AND (expires_at IS NULL OR datetime(expires_at)>datetime('now')) ORDER BY kind,value", member.id);
    }
    return json({ members });
  }
  if (memberMatch && method === 'POST') {
    requireWrite();
    const family = await familyInScope(db, user, memberMatch[1]);
    if (!family || (user.site_id && family.site_id !== user.site_id)) throw fail('Familia no encontrada', 404);
    const body = await bodyJson(request);
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{1,20}$/.test(code) || body.consent !== 'CONSENTIMIENTO EXPLÍCITO') throw fail('Registra un código y confirma el consentimiento de registro');
    const id = crypto.randomUUID();
    const entries = [
      ['INSERT INTO family_members(id,family_id,display_code,adult_confirmed,consent_status) VALUES(?,?,?,?,?)', [id, family.id, code, body.adultConfirmed === true ? 1 : 0, 'granted']],
      ['INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)', [crypto.randomUUID(), family.id, id, 'member_profile', 'granted', user.id, 'Consentimiento verbal confirmado en facilitación; no se almacenó conversación.']],
    ];
    for (const kind of ['skill', 'availability', 'preference', 'limit']) {
      const values = String(body.preferences?.[kind] || '').split(/[\n,]/).map((value) => value.trim()).filter(Boolean).slice(0, 20);
      for (const value of values) entries.push(['INSERT INTO member_preferences(id,member_id,kind,value,confirmed_at,expires_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP,datetime(\'now\',\'+90 days\'))', [crypto.randomUUID(), id, kind, value.slice(0, 240)]]);
    }
    entries.push(auditEntry(user, 'member.created', 'member', id));
    await batch(db, entries);
    return json({ id, code }, 201);
  }

  const privacyMatch = path.match(/^\/api\/families\/([^/]+)\/privacy$/);
  if (privacyMatch && method === 'POST') {
    requireWrite();
    const family = await familyInScope(db, user, privacyMatch[1]);
    if (!family || (user.site_id && family.site_id !== user.site_id)) throw fail('Familia no encontrada', 404);
    const body = await bodyJson(request);
    if (!['correction_requested', 'deletion_requested'].includes(body.request)) throw fail('Tipo de solicitud no válido');
    if (body.memberId && !(await memberInFamily(db, family.id, body.memberId))) throw fail('Integrante no encontrado', 404);
    const id = crypto.randomUUID();
    await batch(db, [
      ['INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)', [id, family.id, body.memberId || null, 'privacy_request', body.request, user.id, String(body.category || 'solicitud recibida').slice(0, 80)]],
      auditEntry(user, `privacy.${body.request}`, 'family', family.id, { memberId: body.memberId || null }),
    ]);
    return json({ id, status: body.request, message: 'Solicitud registrada para gestión por la asociación.' }, 202);
  }

  if (method === 'GET' && path === '/api/plans') {
    const plans = await all(db, `SELECT p.id,p.family_id,p.period,p.version,p.status,p.created_at,f.family_code
      FROM plans p JOIN families f ON f.id=p.family_id WHERE p.association_id=?${user.site_id ? ' AND f.site_id=?' : ''} ORDER BY p.created_at DESC`, user.association_id, ...(user.site_id ? [user.site_id] : []));
    return json({ plans });
  }
  if (method === 'POST' && path === '/api/plans') {
    requireWrite();
    const body = await bodyJson(request);
    const family = await familyInScope(db, user, body.familyId);
    if (!family || (user.site_id && family.site_id !== user.site_id)) throw fail('Familia no encontrada', 404);
    if (!['day', 'week', 'month'].includes(body.period) || !Array.isArray(body.tasks) || !body.tasks.length || body.tasks.length > 20) throw fail('Elige período y agrega entre 1 y 20 tareas');
    const planId = crypto.randomUUID();
    const entries = [['INSERT INTO plans(id,association_id,family_id,period,status,proposed_by) VALUES(?,?,?,?,?,?)', [planId, user.association_id, family.id, body.period, 'proposed', user.id]]];
    const scheduled = [];
    for (const task of body.tasks) {
      const title = String(task.title || '').trim();
      if (!title || !['home', 'care', 'field', 'other'].includes(task.category)) throw fail('Completa actividad y tipo');
      const ids = ['owner', 'organizer', 'reminder', 'supervisor'].map((key) => task[key] || null);
      for (const id of ids) if (!id || !(await isAdult(db, family.id, id))) throw fail('Asigna responsable, organización, recordatorio y supervisión a personas adultas con consentimiento registrado');
      if (!Array.isArray(task.phases) || !task.phases.length || task.phases.length > 20) throw fail('Incluye preparación, materiales, ejecución y cierre');
      const phaseText = task.phases.join(' ').toLowerCase();
      if (!phaseText.includes('prepar') || !phaseText.includes('material') || !phaseText.includes('ejecut') || !phaseText.includes('cerr')) throw fail('Las fases deben incluir preparar, conseguir materiales, ejecutar y cerrar');
      if (task.durationMinutes != null && task.durationMinutes !== '' && (!Number.isFinite(Number(task.durationMinutes)) || Number(task.durationMinutes) < 0)) throw fail('La duración debe ser un número de minutos igual o mayor a 0');
      if (task.category === 'care' && !task.careNeeded) throw fail('Una tarea de cuidado requiere cobertura y relevo acordados', 409);
      if (task.careNeeded && (task.careStatus !== 'covered' || !(await isAdult(db, family.id, task.adultCareMemberId)) || !(await isAdult(db, family.id, task.reliefMemberId)))) throw fail('El cuidado no tiene cobertura y relevo adulto confirmados. La propuesta se detuvo.', 409);
      const taskId = crypto.randomUUID();
      const duration = task.durationMinutes != null && task.durationMinutes !== '' && Number.isFinite(Number(task.durationMinutes)) ? Number(task.durationMinutes) : null;
      entries.push(['INSERT INTO tasks(id,plan_id,title,category,starts_at,ends_at,duration_minutes,owner_member_id,organizer_member_id,reminder_member_id,supervisor_member_id,care_needed,care_status,adult_care_member_id,relief_member_id,contingency) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [taskId, planId, title, task.category, task.startsAt || null, task.endsAt || null, duration, ...ids, task.careNeeded ? 1 : 0, task.careNeeded ? 'covered' : 'not_applicable', task.adultCareMemberId || null, task.reliefMemberId || null, String(task.contingency || '').trim() || null]]);
      if (task.startsAt && task.endsAt) {
        const start = Date.parse(task.startsAt);
        const end = Date.parse(task.endsAt);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw fail('Revisa las horas de inicio y cierre');
        const assigned = [...ids, ...(task.careNeeded ? [task.adultCareMemberId, task.reliefMemberId] : [])].filter(Boolean);
        const existing = await all(db, `SELECT t.starts_at,t.ends_at,t.owner_member_id,t.organizer_member_id,t.reminder_member_id,t.supervisor_member_id,t.adult_care_member_id,t.relief_member_id
          FROM tasks t JOIN plans p ON p.id=t.plan_id WHERE p.family_id=? AND p.status='confirmed' AND t.starts_at IS NOT NULL AND t.ends_at IS NOT NULL`, family.id);
        const collidesWithExisting = existing.some((other) => Date.parse(other.starts_at) < end && Date.parse(other.ends_at) > start && assigned.some((memberId) => [other.owner_member_id, other.organizer_member_id, other.reminder_member_id, other.supervisor_member_id, other.adult_care_member_id, other.relief_member_id].includes(memberId)));
        const collidesWithDraft = scheduled.some((other) => other.start < end && other.end > start && assigned.some((memberId) => other.assigned.includes(memberId)));
        if (collidesWithExisting || collidesWithDraft) throw fail('Hay un cruce con una responsabilidad ya confirmada. Ajusta la propuesta con la familia.', 409);
        scheduled.push({ start, end, assigned });
      }
      for (let index = 0; index < task.phases.length; index += 1) {
        const label = String(task.phases[index]).trim();
        if (!label) throw fail('Las fases no pueden quedar vacías');
        entries.push(['INSERT INTO task_phases(id,task_id,sequence,label,owner_member_id) VALUES(?,?,?,?,?)', [crypto.randomUUID(), taskId, index + 1, label, ids[0]]]);
      }
    }
    entries.push(auditEntry(user, 'plan.proposed', 'plan', planId, { period: body.period }));
    await batch(db, entries);
    return json({ id: planId, status: 'proposed' }, 201);
  }

  const planMatch = path.match(/^\/api\/plans\/([^/]+)(?:\/(confirm|reject|print))?$/);
  if (planMatch) {
    const plan = await first(db, `SELECT p.*,f.family_code,f.territory,f.site_id FROM plans p
      JOIN families f ON f.id=p.family_id WHERE p.id=? AND p.association_id=?`, planMatch[1], user.association_id);
    if (!plan || (user.site_id && plan.site_id !== user.site_id)) throw fail('Calendario no encontrado', 404);
    if (method === 'GET' && !planMatch[2]) return json({ plan, tasks: await getTasks(db, plan.id) });
    if (method === 'GET' && planMatch[2] === 'print') {
      if (plan.status !== 'confirmed') throw fail('La guía se puede imprimir cuando la familia confirme', 409);
      return json({ plan, tasks: await getTasks(db, plan.id), members: await all(db, 'SELECT id,display_code FROM family_members WHERE family_id=?', plan.family_id) });
    }
    if (method === 'POST' && ['confirm', 'reject'].includes(planMatch[2])) {
      requireWrite();
      const body = await bodyJson(request);
      const member = await memberInFamily(db, plan.family_id, body.memberId);
      if (plan.status !== 'proposed') throw fail('Solo se puede decidir una propuesta vigente', 409);
      if (!member || !member.adult_confirmed || (planMatch[2] === 'confirm' && String(body.confirmation || '').trim() !== CONFIRMATION)) throw fail('La decisión requiere una persona adulta registrada y, para aprobar, la frase exacta de confirmación familiar');
      if (planMatch[2] === 'confirm') {
        const uncovered = await first(db, "SELECT COUNT(*) n FROM tasks WHERE plan_id=? AND care_needed=1 AND (care_status!='covered' OR adult_care_member_id IS NULL OR relief_member_id IS NULL)", plan.id);
        if (uncovered.n) throw fail('Hay un turno de cuidado sin cobertura segura. El calendario sigue pendiente.', 409);
      }
      const decision = planMatch[2] === 'confirm' ? 'approved' : 'rejected';
      const status = planMatch[2] === 'confirm' ? 'confirmed' : 'rejected';
      await batch(db, [
        ['INSERT INTO approvals(id,plan_id,member_id,decision,text) VALUES(?,?,?,?,?)', [crypto.randomUUID(), plan.id, member.id, decision, String(body.note || '').slice(0, 500)]],
        ['UPDATE plans SET status=?,confirmed_by_member_id=?,confirmation_text=?,confirmed_at=CURRENT_TIMESTAMP WHERE id=?', [status, member.id, decision === 'approved' ? CONFIRMATION : 'NO ACEPTO ESTE CALENDARIO', plan.id]],
        auditEntry(user, `plan.${status}`, 'plan', plan.id, { memberCode: member.display_code }),
      ]);
      return json({ id: plan.id, status });
    }
  }

  if (method === 'POST' && path === '/api/measurements') {
    requireWrite();
    const body = await bodyJson(request);
    const family = await familyInScope(db, user, body.familyId);
    if (!family || (user.site_id && family.site_id !== user.site_id) || !(await memberInFamily(db, family.id, body.memberId))) throw fail('Familia o integrante no encontrados', 404);
    if (body.consented !== true || body.accepted !== true) throw fail('No se guarda ninguna medición sin consentimiento explícito y aceptación de la participante.', 409);
    for (const key of ['physicalEffort', 'mentalLoad']) if (body[key] != null && (!Number.isInteger(body[key]) || body[key] < 0 || body[key] > 10)) throw fail(`${key} debe estar entre 0 y 10`);
    for (const key of ['minutesBefore', 'minutesAfter', 'newServiceMinutes', 'facilitationMinutes']) if (body[key] != null && (!Number.isFinite(Number(body[key])) || Number(body[key]) < 0)) throw fail(`${key} debe ser un valor de minutos igual o mayor a 0`);
    if (!String(body.taskKey || '').trim() || !String(body.unit || '').trim() || !/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(String(body.period || '')) || !String(body.season || '').trim()) throw fail('Registra tarea, unidad, semana ISO (AAAA-W##) y ciclo agrícola o “no aplica”');
    if (body.newServiceMinutes == null) throw fail('Confirma los nuevos minutos de coordinación, incluso si son 0');
    const flags = [body.consented, body.womanMetricOptIn, body.baselineComparable, body.adultOwnerAgreed, body.careCovered, body.resourcesVerified, body.accepted].map(Boolean);
    const id = crypto.randomUUID();
    const taskKey = String(body.taskKey).trim().slice(0, 120);
    const unit = String(body.unit).trim().slice(0, 60);
    const periodLabel = String(body.period).trim();
    const season = String(body.season).trim().slice(0, 80);
    const duplicate = await first(db, "SELECT 1 FROM measurements WHERE member_id=? AND task_key=? AND unit=? AND period_label=? AND COALESCE(season,'')=?", body.memberId, taskKey, unit, periodLabel, season);
    if (duplicate) throw fail('Ya existe una medición para esta persona, tarea, unidad, semana y ciclo', 409);
    const entries = [[`INSERT INTO measurements(id,association_id,family_id,member_id,task_key,unit,period_label,season,minutes_before,minutes_after,new_service_minutes,facilitation_minutes,physical_effort_0_10,mental_load_0_10,reminders_count,supervision_count,consented,woman_metric_opt_in,baseline_comparable,adult_owner_agreed,care_covered,resources_verified,accepted,verified_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [id, user.association_id, family.id, body.memberId, taskKey, unit, periodLabel, season, body.minutesBefore ?? null, body.minutesAfter ?? null, Number(body.newServiceMinutes), Number(body.facilitationMinutes) || 0, body.physicalEffort ?? null, body.mentalLoad ?? null, Number(body.remindersCount) || 0, Number(body.supervisionCount) || 0, ...flags.map((value) => value ? 1 : 0), user.id]]];
    if (body.consented) entries.push(['INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)', [crypto.randomUUID(), family.id, body.memberId, 'measurement_recording', 'granted', user.id, 'Consentimiento confirmado para esta medición.']]);
    if (body.womanMetricOptIn) entries.push(['INSERT INTO consent_records(id,family_id,member_id,purpose,status,recorded_by,details) VALUES(?,?,?,?,?,?,?)', [crypto.randomUUID(), family.id, body.memberId, 'women_week_indicator', 'granted', user.id, 'Consentimiento específico confirmado para incluir el indicador.']]);
    entries.push(auditEntry(user, 'measurement.recorded', 'measurement', id, { taskKey, periodLabel, season }));
    await batch(db, entries);
    return json({ id, qualifiable: flags.every(Boolean) && body.minutesBefore != null && body.minutesAfter != null }, 201);
  }

  if (method === 'POST' && path === '/api/google/connect') return json({ status: 'not_implemented', error: 'OAuth de Google Calendar no está implementado.' }, 501);
  const googleMatch = path.match(/^\/api\/google\/plans\/([^/]+)\/sync$/);
  if (method === 'POST' && googleMatch) {
    const plan = await first(db, 'SELECT p.status,f.site_id FROM plans p JOIN families f ON f.id=p.family_id WHERE p.id=? AND p.association_id=?', googleMatch[1], user.association_id);
    if (!plan || (user.site_id && plan.site_id !== user.site_id)) throw fail('Calendario no encontrado', 404);
    if (plan.status !== 'confirmed') return json({ status: 'blocked', error: 'La familia debe confirmar el calendario primero.' }, 409);
    return json({ status: 'unconfigured', error: 'Faltan credenciales OAuth de Google.' }, 503);
  }
  if (method === 'POST' && path === '/api/search') return json({ status: 'unconfigured', sources: [], error: 'La búsqueda web no está configurada.' }, 503);
  return json({ error: 'Ruta no encontrada' }, 404);
}

function messageEventIds(payload) {
  const ids = [];
  for (const entry of payload.entry || []) for (const change of entry.changes || []) for (const message of change.value?.messages || []) if (typeof message.id === 'string') ids.push(message.id);
  return [...new Set(ids)];
}

async function validWebhookSignature(rawBody, signature, appSecret) {
  if (!appSecret || typeof signature !== 'string' || !signature.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = `sha256=${hex(await crypto.subtle.sign('HMAC', key, rawBody))}`;
  if (signature.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

async function webhook(request, env, url) {
  if (request.method === 'GET') {
    const token = env.WHATSAPP_VERIFY_TOKEN;
    const verified = token && url.searchParams.get('hub.verify_token') === token;
    return new Response(verified ? (url.searchParams.get('hub.challenge') || '') : 'Forbidden', { status: verified ? 200 : 403, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (!env.WHATSAPP_APP_SECRET) return json({ error: 'Webhook de WhatsApp sin configurar' }, 503);
  const rawBody = await request.arrayBuffer();
  if (rawBody.byteLength > 2_000_000) return json({ error: 'Webhook demasiado grande' }, 413);
  if (!(await validWebhookSignature(rawBody, request.headers.get('x-hub-signature-256'), env.WHATSAPP_APP_SECRET))) return json({ error: 'Firma inválida' }, 401);
  let body;
  try { body = JSON.parse(new TextDecoder().decode(rawBody)); }
  catch { return json({ error: 'JSON inválido' }, 400); }
  const ids = messageEventIds(body);
  const results = ids.length ? await batch(env.DB, ids.map((id) => ['INSERT OR IGNORE INTO webhook_events(provider,event_id) VALUES(?,?)', ['whatsapp', id]])) : [];
  const inserted = results.reduce((total, result) => total + Number(result.meta?.changes || 0), 0);
  return json({ received: true, newEvents: inserted });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(request, env, url);
      if (url.pathname === '/webhooks/whatsapp') return await webhook(request, env, url);
      if (url.pathname === '/') return json({ service: 'CampSync API', health: '/api/health' });
      return json({ error: 'Ruta no encontrada' }, 404);
    } catch (error) {
      const status = Number(error.status) || 500;
      if (status >= 500) console.error('CampSync request failed:', error.message);
      return json({ error: status >= 500 ? 'Error interno de CampSync.' : error.message }, status);
    }
  },
};
```

## `cloudflare/migrations/0001_initial.sql`

```sql
CREATE TABLE IF NOT EXISTS associations (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(id, association_id)
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  site_id TEXT, email TEXT NOT NULL, display_name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','facilitator','viewer')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(email),
  FOREIGN KEY(site_id, association_id) REFERENCES sites(id, association_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  site_id TEXT, family_code TEXT NOT NULL, territory TEXT, status TEXT NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','paused','closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(association_id,family_code), UNIQUE(id,association_id),
  FOREIGN KEY(site_id, association_id) REFERENCES sites(id, association_id)
);
CREATE TABLE IF NOT EXISTS family_members (
  id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  display_code TEXT NOT NULL, adult_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(adult_confirmed IN (0,1)),
  consent_status TEXT NOT NULL DEFAULT 'pending' CHECK(consent_status IN ('pending','granted','withdrawn')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(family_id,display_code), UNIQUE(id,family_id)
);
CREATE TABLE IF NOT EXISTS member_preferences (
  id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('skill','availability','preference','limit')),
  value TEXT NOT NULL, confirmed_at TEXT NOT NULL, expires_at TEXT
);
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  member_id TEXT REFERENCES family_members(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('granted','withdrawn','correction_requested','deletion_requested')),
  recorded_by TEXT NOT NULL REFERENCES users(id), recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  details TEXT
);
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL, period TEXT NOT NULL CHECK(period IN ('day','week','month')),
  version INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','proposed','confirmed','rejected','paused')),
  proposed_by TEXT NOT NULL REFERENCES users(id), confirmed_by_member_id TEXT,
  confirmation_text TEXT, confirmed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(family_id, association_id) REFERENCES families(id, association_id),
  FOREIGN KEY(confirmed_by_member_id, family_id) REFERENCES family_members(id,family_id),
  UNIQUE(id,association_id)
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('home','care','field','other')),
  starts_at TEXT, ends_at TEXT, duration_minutes INTEGER CHECK(duration_minutes IS NULL OR duration_minutes >= 0),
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
  text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL, category TEXT NOT NULL,
  response TEXT, care_safe INTEGER NOT NULL DEFAULT 0 CHECK(care_safe IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS local_resources (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, label TEXT NOT NULL, territory TEXT NOT NULL, source_url TEXT,
  source_note TEXT, valid_from TEXT, valid_until TEXT, verified_by TEXT NOT NULL REFERENCES users(id),
  verified_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('verified','pending','expired'))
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
  observed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(family_id, association_id) REFERENCES families(id, association_id)
);
CREATE TABLE IF NOT EXISTS google_connections (
  association_id TEXT PRIMARY KEY REFERENCES associations(id) ON DELETE CASCADE,
  refresh_token_ciphertext TEXT NOT NULL, connected_at TEXT NOT NULL, disconnected_at TEXT
);
CREATE TABLE IF NOT EXISTS calendar_syncs (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES plans(id), idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('pending','success','error')), result_json TEXT, error_text TEXT,
  synced_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS webhook_events (
  provider TEXT NOT NULL, event_id TEXT NOT NULL, received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(provider,event_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY, association_id TEXT NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
  user_id TEXT, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT,
  detail_json TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_families_scope ON families(association_id,site_id);
CREATE INDEX IF NOT EXISTS idx_plans_scope ON plans(association_id,family_id,status);
CREATE INDEX IF NOT EXISTS idx_measurements_scope ON measurements(association_id,observed_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_measurement_week_key ON measurements(member_id,task_key,unit,period_label,COALESCE(season,''));
```

## `cloudflare/migrations/0002_demo_data.sql`

```sql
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
```

## `cloudflare/migrations/0003_demo_password_runtime_limit.sql`

```sql
UPDATE users
SET password_hash = 'pbkdf2:100000:campsync-demo-2026:e958377c3151391d4c3c265a24a2d36edc937a4c15abf6030f692e09cf84121a'
WHERE email = 'demo@campsync.test'
  AND password_hash LIKE 'pbkdf2:120000:%';
```

## `server/index.mjs`

```javascript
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
```

## `server/db.mjs`

```javascript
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
```

## `server/create-user.mjs`

```javascript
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
```

## `server/create-demo.mjs`

```javascript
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
```

## `server/integrations/google-calendar.mjs`

```javascript
export function createGoogleCalendarAdapter({clientId,clientSecret}){
  const configured=Boolean(clientId&&clientSecret);
  return {
    status(){return {configured,provider:'google-calendar',writesEnabled:false};},
    async connect(){return {status:'not_implemented',error:'OAuth de Google Calendar no está implementado.'};},
    async syncConfirmedPlan({planStatus}){
      if(planStatus!=='confirmed')return {status:'blocked',error:'La familia debe confirmar el calendario primero.'};
      if(!configured)return {status:'unconfigured',error:'Faltan credenciales OAuth de Google.'};
      return {status:'not_implemented',error:'El adaptador OAuth y la escritura idempotente aún requieren implementación.'};
    },
    async disconnect(){return {status:'not_implemented',error:'La desconexión OAuth aún requiere implementación.'};},
  };
}
```

## `server/integrations/web-search.mjs`

```javascript
export function createWebSearchProvider({provider,apiKey}){
  const configured=Boolean(provider&&apiKey);
  return {
    status(){return {configured,provider:provider||null};},
    async search(){return {status:'unconfigured',sources:[],error:configured?'Proveedor de búsqueda pendiente de implementar.':'La búsqueda web no está configurada.'};},
  };
}
```

## `server/integrations/whatsapp.mjs`

```javascript
import { createHmac, timingSafeEqual } from 'node:crypto';

export function webhookChallenge(url, verifyToken){
  return verifyToken&&url.searchParams.get('hub.verify_token')===verifyToken?url.searchParams.get('hub.challenge')||'':null;
}
export function validWebhookSignature(rawBody, signature, appSecret){
  if(!appSecret||typeof signature!=='string')return false;
  const expected='sha256='+createHmac('sha256',appSecret).update(rawBody).digest('hex');
  return signature.length===expected.length&&timingSafeEqual(Buffer.from(signature),Buffer.from(expected));
}
export function messageEventIds(payload){
  const ids=[];
  for(const entry of payload.entry||[])for(const change of entry.changes||[])for(const message of change.value?.messages||[])if(typeof message.id==='string')ids.push(message.id);
  return [...new Set(ids)];
}
export function recordWebhookEvents(db, ids){
  const insert=db.prepare('INSERT OR IGNORE INTO webhook_events(provider,event_id) VALUES(?,?)');let count=0;
  const tx=db.transaction(()=>ids.forEach(id=>{count+=insert.run('whatsapp',id).changes;}));tx();return count;
}
```

## `public/guia-sin-conexion.html`

```html
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>CampSync · Guía de planificación sin conexión</title>
  <style>
    :root{font-family:Arial,sans-serif;color:#173c39;--green:#0b8067;--line:#dce6dc}*{box-sizing:border-box}body{margin:0;background:#f2f5ef;padding:28px}.page{max-width:850px;margin:auto;background:white;padding:38px;border-radius:14px;box-shadow:0 12px 45px #173c3910}.brand{color:var(--green);font-weight:800;letter-spacing:.1em;font-size:12px}.top{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:3px solid #dfead7;padding-bottom:18px}.top h1{font-size:30px;margin:10px 0 5px;letter-spacing:-.04em}.top p{color:#687d72;margin:0;font-size:13px}.version{color:#74876d;font-size:10px;text-align:right}.notice{border-radius:9px;background:#f3f7eb;padding:12px 14px;margin:17px 0;color:#58734f;font-size:12px;line-height:1.5}.fields{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}.field{min-height:48px;border:1px solid var(--line);border-radius:7px;padding:8px 10px;color:#647a70;font-size:10px}.field b{display:block;font-size:9px;letter-spacing:.05em;margin-bottom:10px}.section-title{font-size:13px;margin:23px 0 8px;color:#3c6653}.task{border:1px solid var(--line);border-radius:9px;padding:14px;margin:9px 0;break-inside:avoid}.task h2{font-size:15px;margin:0 0 9px}.task p{font-size:11px;color:#526d60;line-height:1.5;margin:7px 0}.blank{display:inline-block;border-bottom:1px solid #aebdb0;min-width:110px;height:15px}.checks{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}.check{border:1px solid var(--line);border-radius:6px;padding:8px;font-size:10px;color:#536e60;min-height:32px}.pending{color:#8c6f31;background:#fff9e8;border-left:3px solid #e1c261;padding:9px 11px;font-size:10px;line-height:1.5;margin-top:12px}.footer{border-top:1px solid var(--line);margin-top:22px;padding-top:12px;font-size:9px;color:#829288;line-height:1.6}.actions{text-align:right;margin-top:14px}.actions button{background:var(--green);color:white;border:0;border-radius:8px;padding:10px 15px;font-weight:bold}@media(max-width:600px){body{padding:0}.page{border-radius:0;padding:22px 15px}.top h1{font-size:24px}.fields{grid-template-columns:1fr 1fr}.fields .field:last-child{grid-column:span 2}}@media print{body{background:white;padding:0}.page{box-shadow:none;padding:0;max-width:none}.actions{display:none}.task,.field{border-color:#aab8ac}.top{border-color:#536f5b}@page{margin:14mm}}
  </style>
</head>
<body><main class="page">
  <header class="top"><div><div class="brand">CAMPSYNC · TIEMPO COMPARTIDO</div><h1>Plan familiar</h1><p>Guía para acordar tareas, cuidado y relevos.</p></div><div class="version">VERSIÓN 0.1 · 02 DIC 2026<br><br>Fecha de planificación: ____ / ____ / ______</div></header>
  <div class="notice"><b>Uso sin conexión.</b> Completar con la familia. Anotar solo códigos y datos que autorizó registrar. La guía no confirma por sí sola un acuerdo.</div>
  <div class="fields"><div class="field"><b>CÓDIGO DE FAMILIA</b></div><div class="field"><b>PERÍODO</b>☐ Día &nbsp; ☐ Semana &nbsp; ☐ Mes</div><div class="field"><b>FACILITACIÓN (CÓDIGO)</b></div></div>
  <h2 class="section-title">Propuesta de actividad</h2>
  <article class="task"><h2>Actividad / prioridad: ______________________________________________</h2><p>Fecha y horario: __________________________ &nbsp; Duración estimada: ______________</p><p>Fases completas: ☐ Preparar &nbsp; ☐ Conseguir materiales &nbsp; ☐ Ejecutar &nbsp; ☐ Cerrar y dejar en orden</p><p>Responsable adulto: __________ &nbsp; Organiza: __________ &nbsp; Recuerda: __________ &nbsp; Supervisa: __________</p><p>¿Necesita cobertura de cuidado? ☐ No &nbsp; ☐ Sí · Persona adulta: __________ · Relevo adulto acordado: __________</p><p>Estado del cuidado: ☐ Cubierto &nbsp; ☐ Pendiente — no aplicar el cambio</p><p>Plan ante lluvia, enfermedad, retraso o falta de transporte: _________________________________________________</p><p>Herramientas, servicio u horario que falta verificar: ______________________________________________________</p></article>
  <article class="task"><h2>Otra actividad / prioridad: ____________________________________________</h2><p>Fecha y horario: __________________________ &nbsp; Duración estimada: ______________</p><p>Fases completas: ☐ Preparar &nbsp; ☐ Conseguir materiales &nbsp; ☐ Ejecutar &nbsp; ☐ Cerrar y dejar en orden</p><p>Responsable adulto: __________ &nbsp; Organiza: __________ &nbsp; Recuerda: __________ &nbsp; Supervisa: __________</p><p>¿Necesita cobertura de cuidado? ☐ No &nbsp; ☐ Sí · Persona adulta: __________ · Relevo adulto acordado: __________</p><p>Estado del cuidado: ☐ Cubierto &nbsp; ☐ Pendiente — no aplicar el cambio</p><p>Contingencia acordada: ______________________________________________________________________________</p></article>
  <h2 class="section-title">Revisión familiar</h2><div class="checks"><div class="check">☐ Aceptamos la propuesta completa</div><div class="check">☐ Pedimos cambios antes de aceptarla</div><div class="check">☐ No deseamos registrar esta información</div><div class="check">☐ Queremos pausar la conversación</div></div>
  <div class="fields" style="margin-top:10px"><div class="field"><b>QUIÉN CONFIRMA (CÓDIGO)</b></div><div class="field"><b>FECHA / HORA</b></div><div class="field"><b>VERSIÓN DEL ACUERDO</b></div></div>
  <div class="pending"><b>Pendiente de verificar en internet o con la asociación:</b><br>Servicio, transporte, herramienta, disponibilidad, precio o contacto no confirmado: ______________________________<br>No anotar como disponible hasta verificar fuente, territorio y vigencia.</div>
  <footer class="footer">La familia puede corregir datos, retirar consentimiento, pedir que no se registre algo o detener la planificación. Después, la persona facilitadora puede registrar solo códigos y resultados autorizados. No se exige volver a relatar toda la conversación.<br>CampSync · Plantilla en blanco. No contiene calendario, familia ni recursos reales.</footer>
  <div class="actions"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>
</main></body></html>
```

