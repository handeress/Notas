'use strict';
/* Notas v1: editor local-first, importar ENEX/texto/HTML y sincronización opcional. */
const $ = id => document.getElementById(id);
const STORE_NAME = 'notes';
const CLOUD_STORAGE = 'notas_cloud_v1';
// Clave PUBLICABLE, con RLS por usuario; nunca incluir una service_role aquí.
const CLOUD_DEFAULT = {url:'https://ixdjasjtpxxzqdprjzbs.supabase.co', key:'sb_publishable_N31kMvSobC7fvhJgpGSi1g_i-UtYbwV'};
const state = {notes: [], active: null, folder: 'all', query: '', saving: null, syncTimer: null, syncing: false, renderedId: null, db: null, cfg: {}, isNative: !!window.NotasAndroid};
const now = () => new Date().toISOString();
const makeId = () => (globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)}));
const cleanName = value => String(value || '').trim().slice(0, 220);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const preview = value => (value || '').replace(/\s+/g,' ').trim().slice(0, 210);
const toast = msg => { const e=$('toast'); e.textContent=msg; e.classList.add('visible'); clearTimeout(toast.t); toast.t=setTimeout(()=>e.classList.remove('visible'),3200); };
const shortDate = date => { const d=new Date(date); return Number.isNaN(+d)?'':new Intl.DateTimeFormat('es-CO',{day:'numeric',month:'short'}).format(d); };

const mediaDark=typeof window.matchMedia==='function'?window.matchMedia('(prefers-color-scheme: dark)'):null;
function effectiveTheme(){const pref=state.cfg.theme||'system';return pref==='system'?(mediaDark?.matches?'dark':'light'):pref;}
function applyTheme(){const theme=effectiveTheme();document.documentElement.dataset.theme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#0b1220':'#ffffff');if(state.isNative&&window.NotasAndroid?.setSystemTheme)window.NotasAndroid.setSystemTheme(theme);}

async function openDb(){
 return new Promise((resolve,reject)=>{const r=indexedDB.open('notas_local_v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE_NAME))r.result.createObjectStore(STORE_NAME,{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
function tx(action, mode='readonly'){
 return new Promise((resolve,reject)=>{let t=state.db.transaction(STORE_NAME,mode);let req=action(t.objectStore(STORE_NAME));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);t.onabort=()=>reject(t.error);});
}
const dbAll = () => tx(s=>s.getAll());
const dbPut = n => tx(s=>s.put(n),'readwrite');
async function refresh(){state.notes=await dbAll();state.notes.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));render();widgetUpdate();}
function widgetUpdate(){if(!state.isNative)return;try{const latest=state.notes.filter(n=>!n.deleted).slice(0,60).map(n=>({id:n.id,title:n.title||'Sin título',body:preview(n.body)}));window.NotasAndroid.updateWidgetNotes(JSON.stringify(latest));}catch(e){console.warn('widget',e)}}
function activeNote(){return state.notes.find(n=>n.id===state.active&&!n.deleted)}
function visibleNotes(){let a=state.notes.filter(n=>!n.deleted);const f=state.folder;if(f==='favorites')a=a.filter(n=>n.pinned);else if(f==='uncategorized')a=a.filter(n=>!n.folder);else if(f!=='all')a=a.filter(n=>n.folder===f);
 const q=state.query.trim().toLocaleLowerCase('es');if(q)a=a.filter(n=>[n.title,n.body,n.folder,...(n.tags||[])].join(' ').toLocaleLowerCase('es').includes(q));return a.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.updatedAt).localeCompare(String(a.updatedAt)))}
function render(){
 $('totalCount').textContent=state.notes.filter(n=>!n.deleted).length;
 const folders=[...new Set(state.notes.filter(n=>!n.deleted&&n.folder).map(n=>n.folder))].sort((a,b)=>a.localeCompare(b,'es'));
 $('customFolders').innerHTML=folders.map(f=>`<button class="navitem ${state.folder===f?'active':''}" data-folder="${escapeHtml(f)}"><span>▱</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(f)}</span></button>`).join('');
 $('folderOptions').innerHTML=folders.map(f=>`<option value="${escapeHtml(f)}"></option>`).join('');
 $('folders').querySelectorAll('[data-folder]').forEach(el=>el.classList.toggle('active',el.dataset.folder===state.folder));
 $('customFolders').querySelectorAll('[data-folder]').forEach(el=>el.onclick=()=>setFolder(el.dataset.folder));
 const names={all:'Todas las notas',favorites:'Destacadas',uncategorized:'Sin carpeta'};
 $('listTitle').textContent=names[state.folder]||state.folder;
 let notes=visibleNotes();$('listSubtitle').textContent=notes.length+' nota'+(notes.length===1?'':'s')+' · Guardado automático';
 $('notelist').innerHTML=notes.length?notes.map(n=>`<button class="noteitem ${state.active===n.id?'selected':''}" data-note="${escapeHtml(n.id)}"><div class="noteitem-title">${n.pinned?'★ ':''}${escapeHtml(n.title||'Sin título')}</div><div class="noteitem-preview">${escapeHtml(preview(n.body)||'Nota vacía')}</div><div class="noteitem-foot"><span>${escapeHtml(shortDate(n.updatedAt))}</span><span class="noteitem-folder">${escapeHtml(n.folder||'Sin carpeta')}</span></div></button>`).join(''):'<div class="empty-list">No hay notas en esta vista.</div>';
 $('notelist').querySelectorAll('[data-note]').forEach(el=>el.onclick=()=>selectNote(el.dataset.note));
 const n=activeNote();$('empty').classList.toggle('hidden',!!n);$('editor').classList.toggle('hidden',!n);
 if(n){const editing=['title','body','folder','tags'].includes(document.activeElement?.id);if(n.id!==state.renderedId||!editing){$('title').value=n.title||'';$('body').value=n.body||'';$('folder').value=n.folder||'';$('tags').value=(n.tags||[]).join(', ')}state.renderedId=n.id;$('pin').textContent=n.pinned?'★':'☆';$('pin').title=n.pinned?'Quitar destacado':'Destacar';updateWordCount()}else{state.renderedId=null}
}
function updateWordCount(){const m=$('body').value.trim().match(/\S+/g);$('wordCount').textContent=(m?.length||0)+' palabras'}
function setFolder(folder){saveEditorImmediate().then(()=>{state.folder=folder;state.active=null;state.query='';$('search').value='';$('side').classList.remove('open');$('workspace').classList.remove('editing');render();});}
async function newNote(){await saveEditorImmediate();let n={id:makeId(),title:'',body:'',folder:!['all','favorites','uncategorized'].includes(state.folder)?state.folder:'',tags:[],pinned:state.folder==='favorites',createdAt:now(),updatedAt:now(),deleted:false};await dbPut(n);state.active=n.id;state.query='';$('search').value='';$('workspace').classList.add('editing');await refresh();$('title').focus();queueSync();}
async function selectNote(id){await saveEditorImmediate();state.active=id;$('workspace').classList.add('editing');render();}
function markEditing(){if(!activeNote())return;$('savingStatus').textContent='Editando…';updateWordCount();clearTimeout(state.saving);state.saving=setTimeout(()=>{saveEditorImmediate().catch(e=>toast('No se pudo guardar: '+e.message))},520)}
async function saveEditorImmediate(){clearTimeout(state.saving);state.saving=null;const n=activeNote();if(!n)return;let update={...n,title:cleanName($('title').value),body:$('body').value,folder:cleanName($('folder').value).slice(0,80),tags:[...new Set($('tags').value.split(',').map(x=>x.trim()).filter(Boolean))].slice(0,30)};
 if(['title','body','folder','tags'].every(k=>JSON.stringify(n[k])===JSON.stringify(update[k])))return;
 update.updatedAt=now();await dbPut(update);$('savingStatus').textContent='Guardada en este dispositivo';await refresh();queueSync();}
async function pinNote(){const n=activeNote();if(!n)return;await saveEditorImmediate();const next={...activeNote(),pinned:!activeNote().pinned,updatedAt:now()};await dbPut(next);await refresh();queueSync();}
async function deleteNote(){const n=activeNote();if(!n)return;if(!confirm('¿Eliminar esta nota? Se conservará el cambio para sincronizarlo.'))return;let x={...n,deleted:true,updatedAt:now()};await dbPut(x);state.active=null;$('workspace').classList.remove('editing');await refresh();queueSync();toast('Nota eliminada');}
async function copyActive(){await saveEditorImmediate();const n=activeNote();if(!n)return;const text=[n.title,n.body].filter(Boolean).join('\n\n');try{await navigator.clipboard.writeText(text);toast('Nota copiada');}catch(e){if(state.isNative){window.NotasAndroid.copyText(text);toast('Nota copiada')}else toast('El navegador no permitió copiar');}}
function download(file,data,type){if(state.isNative&&window.NotasAndroid?.exportText){window.NotasAndroid.exportText(file,type,String(data));return;}let a=document.createElement('a');let url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function exportBackup(){await saveEditorImmediate();let data={format:'NotasBackupV1',date:now(),notes:state.notes};download('Notas-copia-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(data,null,2),'application/json');toast('Copia de seguridad exportada')}
function xmlText(parent,tag){return parent.getElementsByTagName(tag)[0]?.textContent||''}
function stripMarkup(html){
 let d=new DOMParser().parseFromString(html,'text/html');d.querySelectorAll('script,style,iframe,object,embed').forEach(n=>n.remove());d.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));d.querySelectorAll('p,div,li,h1,h2,h3,h4,blockquote').forEach(n=>{n.append('\n')});d.querySelectorAll('en-todo').forEach(n=>n.replaceWith(n.getAttribute('checked')==='true'?'[x] ':'[ ] '));return (d.body.textContent||'').replace(/\r/g,'').replace(/\n[\t ]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();}
function enexToNotes(str,filename){
 const xml=new DOMParser().parseFromString(str,'application/xml');if(xml.querySelector('parsererror'))throw Error('Archivo ENEX no válido');const nodes=[...xml.getElementsByTagName('note')];if(!nodes.length)throw Error('No hay notas en '+filename);
 return nodes.map(n=>{let date=xmlText(n,'created').trim();let asIso=/^\d{8}T\d{6}Z$/.test(date)?`${date.slice(0,4)}-${date.slice(4,6)}-${date.slice(6,8)}T${date.slice(9,11)}:${date.slice(11,13)}:${date.slice(13,15)}Z`:now();let html=xmlText(n,'content');return{id:makeId(),title:cleanName(xmlText(n,'title'))||'Sin título',body:stripMarkup(html),folder:filename.replace(/\.enex$/i,''),tags:[...n.getElementsByTagName('tag')].map(x=>x.textContent.trim()).filter(Boolean),pinned:false,createdAt:asIso,updatedAt:now(),deleted:false}});
}
async function importFiles(files){
 let imported=[];for(let f of Array.from(files)){
 const text=await f.text();const ext=f.name.split('.').pop().toLowerCase();
 if(ext==='enex'||ext==='xml')imported.push(...enexToNotes(text,f.name));
 else if(ext==='json'){let parsed=JSON.parse(text);if(parsed.format!=='NotasBackupV1'||!Array.isArray(parsed.notes))throw Error('Formato de copia JSON no reconocido');imported.push(...parsed.notes.filter(n=>n&&typeof n.id==='string'&&typeof n.body==='string').map(n=>({...n,updatedAt:now()})));}
 else if(['txt','md','html','htm'].includes(ext)){imported.push({id:makeId(),title:f.name.replace(/\.[^.]+$/,''),body:['htm','html'].includes(ext)?stripMarkup(text):text,folder:'Importadas',tags:[],pinned:false,createdAt:now(),updatedAt:now(),deleted:false});}
 else throw Error('Formato no admitido: '+f.name);
 }
 let existing=new Set(state.notes.map(n=>n.id));for(let n of imported){if(existing.has(n.id))n.id=makeId();existing.add(n.id);await dbPut(n)}await refresh();queueSync();return imported.length;
}
function getCfg(){try{return {...CLOUD_DEFAULT,...JSON.parse(localStorage.getItem(CLOUD_STORAGE)||'{}')}}catch{return {...CLOUD_DEFAULT}}}
function storeCfg(){localStorage.setItem(CLOUD_STORAGE,JSON.stringify(state.cfg))}
function cloudSettings(){state.cfg.url=($('cloudUrl').value||'').trim().replace(/\/+$/,'');state.cfg.key=($('cloudKey').value||'').trim();storeCfg()}
function cloudHeader(auth){const headers={'apikey':state.cfg.key,'Content-Type':'application/json'};if(auth&&state.cfg.accessToken)headers.Authorization='Bearer '+state.cfg.accessToken;return headers}
function cloudReady(){if(!state.cfg.url||!state.cfg.key)throw Error('Introduce URL y clave publicable en Configuración');if(!/^https:\/\/[-a-z0-9.]+\.supabase\.co$/i.test(state.cfg.url))throw Error('La URL debe ser de un proyecto Supabase HTTPS');}
async function cloudFetch(url,options={}){const r=await fetch(state.cfg.url+url,{...options,headers:{...cloudHeader(!!options.authorized),...(options.headers||{})}});let txt=await r.text();let data;try{data=txt?JSON.parse(txt):{}}catch{data=txt}if(!r.ok)throw Error((data&&((data.msg||data.message||data.error_description||data.error)))||'HTTP '+r.status);return data}
function updateCloudStatus(){const active=!!state.cfg.accessToken&&!!state.cfg.userId;$('accountStatus').textContent=active?'Sesión iniciada · Cuenta: '+(state.cfg.email||''):'Nube no conectada · Notas locales';}
async function ensureToken(){if(!state.cfg.refreshToken)throw Error('Inicia sesión para sincronizar');if(state.cfg.expiresAt&&Date.now()<state.cfg.expiresAt-60000)return;const d=await cloudFetch('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:state.cfg.refreshToken})});setSession(d)}
function setSession(data){if(!data.access_token||!data.user?.id)throw Error('No se recibió una sesión válida');const bound=state.cfg.boundUserId||state.cfg.userId;if(bound&&bound!==data.user.id)throw Error('Estas notas locales ya están vinculadas a otra cuenta. Exporta tu copia y usa esa misma cuenta para evitar mezclar notas.');state.cfg.boundUserId=data.user.id;state.cfg.accessToken=data.access_token;state.cfg.refreshToken=data.refresh_token;state.cfg.userId=data.user.id;state.cfg.expiresAt=Date.now()+(data.expires_in||3600)*1000;storeCfg();updateCloudStatus()}
async function signIn(kind){cloudSettings();cloudReady();const email=$('email').value.trim(),password=$('password').value;if(!email||!password)throw Error('Escribe correo y contraseña');const route=kind==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password';const data=await cloudFetch(route,{method:'POST',body:JSON.stringify({email,password})});if(kind==='signup'&&!data.access_token){toast('Cuenta creada: revisa tu correo para verificarla');$('accountStatus').textContent='Revisa el correo y luego inicia sesión';return;}setSession(data);state.cfg.email=email;storeCfg();$('password').value='';toast('Sesión iniciada');await syncNotes();}
async function signOut(){if(state.cfg.accessToken){try{await cloudFetch('/auth/v1/logout',{method:'POST',authorized:true})}catch(e){console.warn(e)}}for(const key of ['accessToken','refreshToken','userId','expiresAt'])delete state.cfg[key];storeCfg();updateCloudStatus();toast('Sesión cerrada');}
async function syncNotes(){if(state.syncing)return;await saveEditorImmediate();cloudReady();if(!state.cfg.userId)throw Error('Primero inicia sesión en Configuración');state.syncing=true;$('syncTop').disabled=true;$('savingStatus').textContent='Sincronizando…';try{
 await ensureToken();let remote=[];let offset=0;for(;;){const page=await cloudFetch('/rest/v1/notes?select=id,title,body,folder,tags,pinned,deleted,created_at,updated_at&order=updated_at.desc&limit=500&offset='+offset,{authorized:true});remote.push(...page);if(page.length<500)break;offset+=500;if(offset>=20000)throw Error('Demasiadas notas para sincronizar de una vez')}
 const byId=new Map(state.notes.map(n=>[n.id,n]));const toPush=[];
 for(let r of remote){const local=byId.get(r.id);const n={id:r.id,title:r.title||'',body:r.body||'',folder:r.folder||'',tags:r.tags||[],pinned:!!r.pinned,deleted:!!r.deleted,createdAt:r.created_at,updatedAt:r.updated_at};if(!local||Date.parse(n.updatedAt)>Date.parse(local.updatedAt)){byId.set(n.id,n);await dbPut(n)}else if(Date.parse(local.updatedAt)>Date.parse(n.updatedAt)){toPush.push(local)}}
 const remIds=new Set(remote.map(r=>r.id));for(let n of state.notes)if(!remIds.has(n.id))toPush.push(n);
 for(let i=0;i<toPush.length;i+=100){const payload=toPush.slice(i,i+100).map(n=>({id:n.id,owner_id:state.cfg.userId,title:n.title||'',body:n.body||'',folder:n.folder||'',tags:n.tags||[],pinned:!!n.pinned,deleted:!!n.deleted,created_at:n.createdAt||now(),updated_at:n.updatedAt||now()}));await cloudFetch('/rest/v1/notes?on_conflict=id',{method:'POST',authorized:true,headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(payload)})}
 await refresh();toast('Sincronizadas '+state.notes.filter(n=>!n.deleted).length+' notas');return true;
 }finally{state.syncing=false;$('syncTop').disabled=false;$('savingStatus').textContent='Guardada en este dispositivo';}}
function queueSync(){clearTimeout(state.syncTimer);if(state.cfg.userId)state.syncTimer=setTimeout(()=>syncNotes().catch(e=>{console.error('autosync',e);toast('Sin conexión: notas guardadas localmente')}),7000)}
function action(fn){return()=>Promise.resolve().then(fn).catch(e=>{console.error(e);toast(e.message||'Ocurrió un error')})}
function attach(){
 ['newTop','newSide','listNew','emptyNew'].forEach(x=>$(x).onclick=action(newNote));
 ['title','body','folder','tags'].forEach(x=>$(x).addEventListener('input',markEditing));
 $('saveNow').onclick=action(async()=>{await saveEditorImmediate();toast('Nota guardada')});
 $('pin').onclick=action(pinNote);$('delete').onclick=action(deleteNote);$('share').onclick=action(copyActive);
 $('search').oninput=()=>{state.query=$('search').value;render()};
 $('backToList').onclick=action(async()=>{await saveEditorImmediate();$('workspace').classList.remove('editing')});
 $('openSide').onclick=()=>$('side').classList.add('open');$('closeSide').onclick=()=>$('side').classList.remove('open');
 $('folders').querySelectorAll('[data-folder]').forEach(x=>x.onclick=()=>setFolder(x.dataset.folder));
 $('addFolder').onclick=action(async()=>{let x=prompt('Nombre de la carpeta:');if(!x)return;x=cleanName(x).slice(0,80);await newNote();$('folder').value=x;await saveEditorImmediate();state.folder=x;render()});
 $('settingsOpen').onclick=()=>{updateCloudStatus();$('cloudUrl').value=state.cfg.url||'';$('cloudKey').value=state.cfg.key||'';$('email').value=state.cfg.email||'';$('themeSelect').value=state.cfg.theme||'system';$('side').classList.remove('open');$('settingsDialog').showModal()};
 $('importOpen').onclick=()=>{$('side').classList.remove('open');$('importDialog').showModal()};
 $('signIn').onclick=action(()=>signIn('signin'));$('signUp').onclick=action(()=>signIn('signup'));
 $('themeSelect').onchange=()=>{state.cfg.theme=$('themeSelect').value;storeCfg();applyTheme();};
 if(mediaDark?.addEventListener)mediaDark.addEventListener('change',()=>{if((state.cfg.theme||'system')==='system')applyTheme();});
 $('signOut').onclick=action(signOut);$('syncTop').onclick=action(syncNotes);$('cloudSync').onclick=action(syncNotes);
 $('exportBackup').onclick=action(exportBackup);$('importBackup').onclick=()=>{$('settingsDialog').close();$('importDialog').showModal();};
 $('importRun').onclick=action(async()=>{let files=$('fileImport').files;if(!files?.length)throw Error('Selecciona un archivo');$('importStatus').textContent='Importando…';try{let count=await importFiles(files);$('importStatus').textContent=count+' notas importadas';$('fileImport').value='';toast(count+' notas importadas')}catch(e){$('importStatus').textContent='Error: '+e.message;throw e}});
 document.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();$('search').focus();$('search').select()}if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='s'){ev.preventDefault();action(saveEditorImmediate)()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)saveEditorImmediate().catch(console.error)});
}
async function main(){try{state.db=await openDb();state.cfg=getCfg();applyTheme();attach();await refresh();const qs=new URLSearchParams(location.search);const mode=qs.get('mode'),id=qs.get('id');if(mode==='new')await newNote();else if(id&&state.notes.some(n=>n.id===id&&!n.deleted))await selectNote(id);else if(mode==='search'){$('search').focus();if(state.isNative)setTimeout(()=>window.NotasAndroid.showKeyboard(),250)}if(state.cfg.userId)syncNotes().catch(e=>console.warn('nube sin conexión',e));if('serviceWorker'in navigator&&!state.isNative&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(console.warn);
 }catch(e){console.error('Error iniciando Notas',e);$('notelist').innerHTML='<div class="empty-list">No fue posible abrir el almacenamiento local. '+escapeHtml(e.message)+'</div>'}}
main();
