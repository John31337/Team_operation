const seed={people:[
 {id:'p1',employeeId:'EMP-1001',name:'EMP-1001',email:'',role:'Senior Project Manager',department:'Delivery',capacity:80,avatarKey:''},
 {id:'p2',employeeId:'EMP-1002',name:'EMP-1002',email:'',role:'Software Engineer',department:'Engineering',capacity:90,avatarKey:''},
 {id:'p3',employeeId:'EMP-1003',name:'EMP-1003',email:'',role:'Product Designer',department:'Design',capacity:65,avatarKey:''},
 {id:'p4',employeeId:'EMP-1004',name:'EMP-1004',email:'',role:'Engineering Lead',department:'Engineering',capacity:75,avatarKey:''},
 {id:'p5',employeeId:'EMP-1005',name:'EMP-1005',email:'',role:'Operations Analyst',department:'Operations',capacity:45,avatarKey:''}
],projects:[
 {id:'pr1',name:'PRJ-024 Customer Portal Refresh',code:'PRJ-024',lead:'p1',status:'On track',due:'Dec 18, 2026',team:['p1','p2','p3']},
 {id:'pr2',name:'PRJ-021 Data Platform Migration',code:'PRJ-021',lead:'p4',status:'At risk',due:'Dec 04, 2026',team:['p2','p4','p5']},
 {id:'pr3',name:'PRJ-019 Inventory Workflow',code:'PRJ-019',lead:'p1',status:'On track',due:'Nov 30, 2026',team:['p1','p3']},
 {id:'pr4',name:'PRJ-027 Internal Tools Upgrade',code:'PRJ-027',lead:'p5',status:'Delayed',due:'Jan 15, 2027',team:['p2','p5']}
],assignments:[
 {id:'a1',person:'p1',project:'pr1',responsibility:'Project lead',allocation:35,start:'Oct 01, 2026',end:'Dec 18, 2026'},
 {id:'a2',person:'p2',project:'pr1',responsibility:'Frontend development',allocation:50,start:'Oct 15, 2026',end:'Dec 12, 2026'},
 {id:'a3',person:'p3',project:'pr1',responsibility:'UX and research',allocation:30,start:'Sep 21, 2026',end:'Dec 10, 2026'},
 {id:'a4',person:'p4',project:'pr2',responsibility:'Technical lead',allocation:40,start:'Aug 17, 2026',end:'Dec 04, 2026'},
 {id:'a5',person:'p2',project:'pr2',responsibility:'Data services',allocation:25,start:'Sep 01, 2026',end:'Nov 30, 2026'},
 {id:'a6',person:'p5',project:'pr2',responsibility:'Migration planning',allocation:20,start:'Oct 05, 2026',end:'Dec 04, 2026'},
 {id:'a7',person:'p1',project:'pr3',responsibility:'Delivery owner',allocation:25,start:'Aug 10, 2026',end:'Nov 30, 2026'},
 {id:'a8',person:'p3',project:'pr3',responsibility:'Workflow design',allocation:20,start:'Sep 07, 2026',end:'Nov 27, 2026'},
 {id:'a9',person:'p2',project:'pr4',responsibility:'Technical contributor',allocation:15,start:'Nov 02, 2026',end:'Jan 15, 2027'},
 {id:'a10',person:'p5',project:'pr4',responsibility:'Business analysis',allocation:30,start:'Oct 19, 2026',end:'Jan 08, 2027'}
],devices:[
 {id:'d1',project:'pr1',deviceNumber:'DEV-001',deviceName:'Control Cabinet',quantity:'2',sheets:24,receivedAt:'2026-11-01T17:00:00.000Z',returnedAt:'2026-11-05T18:30:00.000Z',updates:[{id:'u1',receivedAt:'2026-11-01T17:00:00.000Z',returnedAt:'2026-11-05T18:30:00.000Z',sheets:21},{id:'u2',receivedAt:'2026-11-08T16:15:00.000Z',returnedAt:'2026-11-12T19:00:00.000Z',sheets:24}]},
 {id:'d2',project:'pr1',deviceNumber:'DEV-002',deviceName:'Operator Panel',quantity:'4',sheets:12,receivedAt:'2026-11-10T17:00:00.000Z',returnedAt:'',updates:[]},
 {id:'d3',project:'pr3',deviceNumber:'DEV-014',deviceName:'Pump Skid',quantity:'1',sheets:38,receivedAt:'2026-11-12T18:00:00.000Z',returnedAt:'2026-11-17T20:00:00.000Z',updates:[{id:'u3',receivedAt:'2026-11-12T18:00:00.000Z',returnedAt:'2026-11-17T20:00:00.000Z',sheets:38}]}
]};
let db=seed,view='overview',sharedMode=false,localMode=false,revision=0,storageUnavailable=false,statisticsMode='date',userRole='user',currentUserId='',workspaceSettings={departments:['Engineering','Design','Delivery','Operations'],projectNoteFields:[]};
const appFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{
  let token;
  try { token=localStorage.getItem('team-ops-session'); } catch {}
  if(!token)return appFetch(input,init);
  const headers=new Headers(init?.headers||(input instanceof Request?input.headers:undefined));
  headers.set('authorization',`Bearer ${token}`);
  return appFetch(input,{...init,headers});
};
const byPerson=id=>db.people.find(p=>p.id===id),byProject=id=>db.projects.find(p=>p.id===id),allocation=id=>db.assignments.filter(a=>a.person===id).reduce((n,a)=>n+Number(a.allocation||0),0),initials=name=>String(name||'?').split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase(),safe=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function avatarMarkup(person,cls='mini-avatar'){if(!person)return `<span class="${cls}">—</span>`;const key=person.avatarKey||'';const src=key?(key.startsWith('data:')?key:`/api/avatar?key=${encodeURIComponent(key)}`):'';return `<span class="${cls}">${src?`<img src="${safe(src)}" alt="" />`:initials(person.employeeId||person.name)}</span>`}
const emptyState={people:[],projects:[],assignments:[],devices:[]};
function normalizeRecords(){db.people=(db.people||[]).map(p=>{const {status:_status,...person}=p,employeeId=String(person.employeeId||person.name||'').trim();return {...person,employeeId,name:String(person.name||employeeId).trim(),email:String(person.email||'')}});db.devices=(db.devices||[]).map(d=>({...d,quantity:String(d.quantity??''),returnedAt:d.returnedAt||null}));db.projects=(db.projects||[]).map(p=>{const code=String(p.code||'').trim(),name=String(p.name||'').trim();return code&&!name.toLowerCase().startsWith((code+' ').toLowerCase())?{...p,name:`${code} ${name}`} :p})}
let savedSnapshot=null;
const cloneWorkspaceState=value=>JSON.parse(JSON.stringify(value));
function workspaceDelta(current,previous){
  const changes={},deletions={},orders={};
  for(const collection of ['people','projects','assignments','devices']){
    const before=Array.isArray(previous?.[collection])?previous[collection]:[];
    const after=Array.isArray(current?.[collection])?current[collection]:[];
    const beforeById=new Map(before.map(item=>[String(item.id),item]));
    const afterIds=new Set(after.map(item=>String(item.id)));
    changes[collection]=after.filter(item=>!beforeById.has(String(item.id))||JSON.stringify(item)!==JSON.stringify(beforeById.get(String(item.id))));
    deletions[collection]=before.filter(item=>!afterIds.has(String(item.id))).map(item=>String(item.id));
    orders[collection]=after.map(item=>String(item.id));
  }
  return {changes,deletions,orders};
}
async function persist(){
  if(storageUnavailable){toast('Shared storage is unavailable. Changes were not saved.');return false}
  if(!sharedMode){localStorage.setItem('team-ops-data',JSON.stringify(db));savedSnapshot=cloneWorkspaceState(db);render();toast('Changes saved in this browser');return true}
  try{
    const delta=workspaceDelta(db,savedSnapshot||emptyState);
    const hasChanges=Object.values(delta.changes).some(items=>items.length)||Object.values(delta.deletions).some(items=>items.length)||Object.keys(delta.orders).some(key=>JSON.stringify(delta.orders[key])!==JSON.stringify((savedSnapshot?.[key]||[]).map(item=>String(item.id))));
    if(!hasChanges){render();return true}
    const update=userRole==='head'
      ? {changes:{projects:delta.changes.projects,devices:delta.changes.devices},deletions:{projects:delta.deletions.projects,devices:delta.deletions.devices},revision}
      : {state:db,revision};
    const response=await fetch('/api/workspace',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(update)});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Could not save');
    if(userRole==='head' && ['projects','devices'].some(collection=>delta.changes[collection].some(item=>!(savedSnapshot?.[collection]||[]).some(saved=>saved.id===item.id)))){
      await loadWorkspace();
    }else{
      revision=result.revision;savedSnapshot=cloneWorkspaceState(db);
    }
  }catch(error){await loadWorkspace();toast(error.message||'Save failed. Check your connection and try again.');return false}
  try { render(); } catch (error) {
    console.error(error);
    toast('修改已保存，请刷新页面查看。');
    return true;
  }
  toast(localMode?'Changes saved on this computer':'Changes saved for your team');
  return true;
}
function workspaceLoginUrl() {
  const params = new URLSearchParams({ session: 'expired' });
  const page = new URLSearchParams(location.search);
  if (page.get('view') === 'chat') {
    params.set('chat', '1');
    for (const key of ['contact', 'group']) {
      if (page.has(key)) params.set(key, page.get(key));
    }
  } else if (page.get('view') === 'meeting') {
    params.set('meeting', page.get('room') || '1');
  }
  return '/login.html?' + params;
}
async function loadWorkspace(){
  try{
    const sessionResponse=await fetch('/api/session',{cache:'no-store'}),session=await sessionResponse.json();if(!session.authenticated){location.replace(workspaceLoginUrl());return}userRole=session.role||'user';currentUserId=session.id||'';if(session.authenticated){document.querySelector('.profile strong').textContent=session.id;document.querySelector('.profile .avatar').textContent=initials(session.id);document.getElementById('profileRole').textContent=userRole==='admin'?'管理员':userRole==='head'?'队长':'设计师'}document.getElementById('adminNav').classList.toggle('hidden',userRole!=='admin');
    const response=await fetch('/api/workspace',{cache:'no-store'});
    if(!response.ok)throw new Error('Workspace unavailable');
    const result=await response.json();
    sharedMode=true;localMode=result.localOnly===true;storageUnavailable=false;revision=result.revision;workspaceSettings=result.settings||workspaceSettings;
    const hasRecords=result.state.people.length||result.state.projects.length||result.state.assignments.length||result.state.devices.length;
    if(localMode&&!hasRecords){db=emptyState;document.getElementById('sampleLabel').textContent='Local workspace'}
    else if(!hasRecords&&['localhost','127.0.0.1'].includes(location.hostname)){db=seed;document.getElementById('sampleLabel').textContent='Sample data · local preview'}
    else{db=result.state;document.getElementById('sampleLabel').textContent=localMode?'Local workspace':'Shared team workspace'}
  }catch{
    sharedMode=false;localMode=false;
    if(userRole!=='head'&&['localhost','127.0.0.1'].includes(location.hostname)){
      storageUnavailable=false;
      try{db=JSON.parse(localStorage.getItem('team-ops-data'))||seed}catch{db=seed}
      document.getElementById('sampleLabel').textContent='Sample data · local preview';
    }else{storageUnavailable=true;db=emptyState;document.getElementById('sampleLabel').textContent='Shared storage unavailable'}
  }
  normalizeRecords();savedSnapshot=cloneWorkspaceState(db);render();
  if(storageUnavailable)toast('Could not connect to shared storage. Editing is disabled.');
}
async function refreshWorkspace(button){
 const buttons=[...document.querySelectorAll('[data-refresh-workspace]')];
 buttons.forEach(item=>item.disabled=true);button?.classList.add('is-refreshing');
 try{
  const response=await fetch('/api/workspace',{cache:'no-store'});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'Could not refresh workspace data.');
  if(!result.state||!['people','projects','assignments','devices'].every(key=>Array.isArray(result.state[key])))throw new Error('The server returned invalid workspace data.');
  sharedMode=true;localMode=result.localOnly===true;storageUnavailable=false;revision=result.revision;workspaceSettings=result.settings||workspaceSettings;
  const hasRecords=result.state.people.length||result.state.projects.length||result.state.assignments.length||result.state.devices.length;
  if(localMode&&!hasRecords){db=emptyState;document.getElementById('sampleLabel').textContent='Local workspace'}
  else if(!hasRecords&&['localhost','127.0.0.1'].includes(location.hostname)){db=seed;document.getElementById('sampleLabel').textContent='Sample data · local preview'}
  else{db=result.state;document.getElementById('sampleLabel').textContent=localMode?'Local workspace':'Shared team workspace'}
  normalizeRecords();savedSnapshot=cloneWorkspaceState(db);window.resetListPage('projects');window.resetListPage('devices');render();toast('已刷新，显示最新工作区信息。');
 }catch(error){toast(error?.message||'刷新失败，请检查连接后重试。')}
 finally{button?.classList.remove('is-refreshing');buttons.forEach(item=>item.disabled=false)}
}
function statusClass(s){return s.toLowerCase().replace(/\s+/g,'-')}
function isActiveProject(project){return !['completed','complete','closed','archived'].includes(String(project?.status||'').trim().toLowerCase())}
function projectDisplayName(p){const name=String(p?.name||'');const code=String(p?.code||'');return code&&name.toLowerCase().startsWith((code+' ').toLowerCase())?name.slice(code.length).trim():name}
function displayDate(value){if(!value||value==='—')return '—';const date=new Date(value);if(Number.isNaN(date.getTime()))return value;return date.toLocaleDateString('zh-CN',{year:'numeric',month:'short',day:'2-digit'})}
function displayDateTime(value){if(!value||value==='—')return '—';const date=new Date(value);if(Number.isNaN(date.getTime()))return value;return date.toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})}
function projectDeadline(projectId){const values=db.devices.filter(device=>device.project===projectId&&device.returnedAt).map(device=>device.returnedAt).filter(value=>!Number.isNaN(new Date(value).getTime()));return values.length?values.reduce((latest,value)=>new Date(value)>new Date(latest)?value:latest):''}
function isAdminAccountPerson(personId){return db.people.some(person=>person.id===personId&&String(person.accountRole||'').toLowerCase()==='admin')}
const administrativeDepartment='管理部';
function isAdministrativeDepartment(department){return String(department||'').trim()===administrativeDepartment}
window.isAdministrativeDepartment=isAdministrativeDepartment;
function workforcePeople(){return db.people.filter(person=>String(person.accountRole||'').toLowerCase()!=='admin'&&!isAdministrativeDepartment(person.department))}
function syncProfileAvatar(){
  const avatar=document.querySelector('.profile .avatar');
  const heroAvatar=document.getElementById('overviewHeroAvatar');
  const account=String(currentUserId||document.querySelector('.profile strong')?.textContent||'').trim().toLowerCase();
  const person=db.people.find(item=>String(item.accountId||'').trim().toLowerCase()===account)
    ||db.people.find(item=>[item.employeeId,item.name,item.id].some(value=>String(value||'').trim().toLowerCase()===account));
  const key=person?.avatarKey||'';
  const src=key?(key.startsWith('data:')?key:`/api/avatar?key=${encodeURIComponent(key)}`):'';
  if(avatar)avatar.innerHTML=src?`<img src="${safe(src)}" alt="" />`:safe(initials(account||'A'));
  if(heroAvatar)heroAvatar.innerHTML=src?`<img src="${safe(src)}" alt="${safe(person?.name||account||'User')}" />`:`<span>${safe(initials(account||'A'))}</span>`;

  const favicon=document.querySelector('link[rel="icon"]');
  const iconUrl=(currentUserId&&src)||'/favicon.svg?v=paws';
  if(favicon&&favicon.getAttribute('href')!==iconUrl)favicon.setAttribute('href',iconUrl);
}
function render(){document.body.classList.toggle('team-read-only',userRole==='head');document.querySelectorAll('[data-action="new-project"]').forEach(button=>button.classList.toggle('hidden',!canCreateWorkspaceProject()));syncProfileAvatar();renderOverview();renderProjects();renderDevices();renderStatistics();document.querySelectorAll('button[data-action],button[data-edit-project],button[data-delete-project],button[data-edit-person],button[data-delete-person],button[data-edit-device],button[data-record-unit-update],button[data-delete-device],button[data-project-requirements-edit],button[data-project-info-view]').forEach(button=>button.disabled=storageUnavailable||(button.hasAttribute('data-edit-device')&&button.dataset.editLocked==='true'))}
function unitDesignerIds(device,unit){const ids=Array.isArray(unit.designers)?unit.designers:(Array.isArray(unit.designerIds)?unit.designerIds:(unit.designer?[unit.designer]:[]));if(ids.length)return [...new Set(ids.filter(Boolean))];if(device.assignmentMode==='device')return [...new Set((device.designers||[]).filter(Boolean))];return []}
window.unitDesignerIds=unitDesignerIds;
function canCreateWorkspaceProject(){return userRole==='head'||userRole==='admin'}
function canDeleteWorkspaceRecords(){return userRole==='head'||userRole==='admin'}
window.getWorkspaceAccess=()=>({role:userRole,accountId:currentUserId,canDeleteRecords:canDeleteWorkspaceRecords()});
function deviceOwningDepartment(device){
  const explicit=String(device?.createdByDepartment||device?.ownerDepartment||'').trim();
  if(explicit)return explicit;
  const ids=[...(Array.isArray(device?.units)?device.units:[]).flatMap(unit=>unitDesignerIds(device,unit)),...(Array.isArray(device?.designers)?device.designers:[])];
  const departments=ids.map(id=>String(db.people.find(person=>person.id===id)?.department||'').trim()).filter(Boolean);
  return departments.find(department=>!isAdministrativeDepartment(department))||departments[0]||'';
}
window.deviceOwningDepartment=deviceOwningDepartment;
window.getWorkspaceDepartments=()=>workspaceSettings.departments||[];
window.getAssignableDepartments=()=>window.getWorkspaceDepartments().filter(department=>!isAdministrativeDepartment(department));
window.getDeviceDepartments=()=>[...new Set([
 ...window.getAssignableDepartments(),
 ...workforcePeople().map(person=>String(person.department||'').trim()),
 ...db.devices.map(deviceOwningDepartment)
].filter(department=>department&&!isAdministrativeDepartment(department)))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
function unitWorkload(personId){const allEntries=db.devices.flatMap(device=>(device.units||[]).filter(unit=>unitDesignerIds(device,unit).includes(personId)).map(unit=>({unit,device}))),entries=allEntries.filter(entry=>!entry.device.returnedAt&&entry.unit.submitted!==true);const sheets=entries.reduce((sum,entry)=>sum+Number(entry.unit.sheets||0)/Math.max(1,unitDesignerIds(entry.device,entry.unit).length),0);return {units:entries.length,sheets:Number(sheets.toFixed(2)),devices:new Set(entries.map(entry=>entry.device.id)).size,projects:new Set(entries.map(entry=>entry.device.project)).size}}
function projectDesignerCount(projectId){return new Set(db.devices.filter(device=>device.project===projectId).flatMap(device=>(device.units||[]).flatMap(unit=>unitDesignerIds(device,unit)))).size}
function deviceSheetTotal(device){const units=Array.isArray(device.units)?device.units:[];return units.length?units.reduce((sum,unit)=>sum+Number(unit.sheets||0),0):Number(device.sheets)||0}
window.deviceSheetTotal=deviceSheetTotal;
function batchUpdateSheetIncrease(batch){const units=Array.isArray(batch?.units)?batch.units:[];return units.reduce((sum,unit)=>{const sheets=Number(unit.sheets)||0;if(Number.isInteger(unit.sheetIncrease)&&unit.sheetIncrease>=0)return sum+unit.sheetIncrease;if(unit.changeType==='added')return sum+sheets;if(unit.changeType==='updated'&&Number.isInteger(unit.previousSheets))return sum+Math.max(0,sheets-Number(unit.previousSheets));return sum},0)}
const listPaginationState=window.listPaginationState||(window.listPaginationState={});
window.paginateList=(key,rows,renderRow,emptyMarkup)=>{const state=listPaginationState[key]||(listPaginationState[key]={page:1,pageSize:10});const pages=Math.max(1,Math.ceil(rows.length/state.pageSize));state.page=Math.min(state.page,pages);const start=(state.page-1)*state.pageSize;const pageRows=rows.slice(start,start+state.pageSize);const root=document.getElementById(`${key}Pagination`);if(root){root.innerHTML=rows.length?`<div class="list-pagination"><span>共 ${rows.length} 条</span><label>每页<select data-list-page-size="${key}"><option value="10" ${state.pageSize===10?'selected':''}>10</option><option value="25" ${state.pageSize===25?'selected':''}>25</option><option value="50" ${state.pageSize===50?'selected':''}>50</option><option value="100" ${state.pageSize===100?'selected':''}>100</option></select> 条</label><button type="button" data-list-page="${key}" data-page-target="${Math.max(1,state.page-1)}" ${state.page<=1?'disabled':''}>上一页</button><span>第 ${state.page} / ${pages} 页</span><button type="button" data-list-page="${key}" data-page-target="${Math.min(pages,state.page+1)}" ${state.page>=pages?'disabled':''}>下一页</button></div>`:''}return pageRows.length?pageRows.map(renderRow).join(''):emptyMarkup};
window.resetListPage=key=>{if(listPaginationState[key])listPaginationState[key].page=1};
document.addEventListener('click',event=>{const button=event.target.closest('[data-list-page]');if(!button)return;const state=listPaginationState[button.dataset.listPage];if(!state)return;state.page=Number(button.dataset.pageTarget)||1;({projects:renderProjects,devices:renderDevices,stats:renderStatistics,adminUsers:window.renderAdminUsers,overviewProjects:renderOverview,capacity:renderOverview})[button.dataset.listPage]?.()});
document.addEventListener('change',event=>{const select=event.target.closest('[data-list-page-size]');if(!select)return;const key=select.dataset.listPageSize,state=listPaginationState[key];if(!state)return;state.pageSize=Number(select.value)||10;state.page=1;({projects:renderProjects,devices:renderDevices,stats:renderStatistics,adminUsers:window.renderAdminUsers,overviewProjects:renderOverview,capacity:renderOverview})[key]?.()});
function projectSheets(projectId){return db.devices.filter(device=>device.project===projectId).reduce((totals,device)=>{const units=device.units||[],sheets=deviceSheetTotal(device);totals.total+=sheets;if(!device.returnedAt)totals.unfinished+=units.length?units.filter(unit=>unit.submitted!==true).reduce((sum,unit)=>sum+Number(unit.sheets||0),0):sheets;return totals},{total:0,unfinished:0})}
function projectNotesCount(p){const notes=p.projectNotes||{};return (workspaceSettings.projectNoteFields||[]).filter(field=>String(notes[field.key]||'').trim()).length}
function projectOpeningTimestamp(projectId){return db.devices.filter(device=>device.project===projectId).map(device=>device.receivedAt).filter(value=>value&&!Number.isNaN(new Date(value).getTime())).sort((a,b)=>new Date(a)-new Date(b))[0]||''}
function projectRow(p,expanded=false,sheetOverride=null){
 const projectDevices=db.devices.filter(d=>d.project===p.id),deviceCount=projectDevices.length,sheets=sheetOverride||projectSheets(p.id),formatSheets=value=>Number(value||0).toLocaleString('zh-CN',{maximumFractionDigits:2});
 const firstReceived=projectOpeningTimestamp(p.id);
 const openingDate=safe(firstReceived?displayDate(firstReceived):'—');
 if(expanded)return `<tr><td class="project-priority-col project-code-cell"><strong>${safe(p.code||'—')}</strong><span class="project-code-meta">${p.software?`<span>${safe(p.software)}</span>`:''}${p.catiaVersion?`<span>CATIA ${safe(p.catiaVersion)}</span>`:''}</span></td><td><button class="text-button" data-project-info-view="${safe(p.id)}">${window.t('View')}</button></td><td class="project-priority-col">${deviceCount}</td><td class="project-priority-col">${formatSheets(sheets.total)}</td><td class="project-priority-col">${formatSheets(sheets.unfinished)}</td><td class="project-priority-col">${openingDate}</td><td><div class="row-actions"><button type="button" class="icon-only" data-edit-project="${safe(p.id)}" aria-label="编辑项目" title="编辑项目"></button>${canDeleteWorkspaceRecords()? `<button type="button" class="icon-only" data-delete-project="${safe(p.id)}" aria-label="删除项目" title="删除项目"></button>`: ''}</div></td></tr>`;
 return `<tr><td class="project-priority-col">${safe(p.code||'—')}</td><td class="project-priority-col">${Number(sheets.unfinishedDevices?.size||0).toLocaleString('zh-CN')}</td><td class="project-priority-col">${Number(sheets.unfinishedUnits||0).toLocaleString('zh-CN')}</td><td class="project-priority-col">${formatSheets(sheets.unfinished)}</td><td class="project-priority-col">${openingDate}</td></tr>`
}
function renderDailyWorkloadChart(month, series){
 const root=document.getElementById('overviewDailyWorkload');
 if(!root)return;
 if(!series.length){
  root.innerHTML='<p class="empty daily-workload-empty">暂无部门人员。</p>';
  return;
 }
 const year=month.getFullYear(),monthIndex=month.getMonth();
 const dayCount=new Date(year,monthIndex+1,0).getDate();
 const days=Array.from({length:dayCount},(_,index)=>index+1);
 const colors=['#4886ee','#21a88a','#a27bf1','#ea8756','#e2b449','#4baec8','#e17fae','#829855'];
 const format=value=>value.toLocaleString('zh-CN',{maximumFractionDigits:2});
 const maxSheets=Math.max(0,...series.flatMap(item=>[...(item.dailySheets?.values()||[])]));
 const tick=Math.max(1,Math.ceil(maxSheets/4));
 const chartMax=tick*4;
 const dateLabel=day=>`${year}-${String(monthIndex+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
 const legend=series.map(({label,preserve},index)=>`<span class="daily-workload-key" style="--series-color:${colors[index%colors.length]}"><span${preserve?' data-i18n-preserve':''}>${safe(label)}</span></span>`).join('');
 const columns=days.map(day=>{
  const values=series.map(item=>item.dailySheets?.get(day)||0);
  const description=`${dateLabel(day)} · ${series.map(({label},index)=>`${label} ${format(values[index])}`).join(' · ')}`;
  const bars=values.map((value,index)=>`<span class="daily-workload-bar" style="--series-color:${colors[index%colors.length]};--bar-height:${Math.max(0,value/chartMax*100)}%"></span>`).join('');
  return `<button type="button" class="daily-workload-day" data-workload-day="${day}" aria-label="${safe(description)}" title="${safe(description)}"><span class="daily-workload-bars" aria-hidden="true">${bars}</span><span aria-hidden="true">${day}</span></button>`;
 }).join('');
 const ticks=[4,3,2,1,0].map(multiplier=>`<span>${format(tick*multiplier)}</span>`).join('');
 root.innerHTML=`<div class="daily-workload-legend">${legend}</div><div class="daily-workload-scroll"><div class="daily-workload-plot"><div class="daily-workload-axis" aria-hidden="true">${ticks}</div><div class="daily-workload-days" style="--day-count:${dayCount};--day-width:${Math.max(24,series.length*6+8)}px">${columns}</div></div></div><output class="daily-workload-details" aria-live="polite"></output>`;
 const output=root.querySelector('output');
 const buttons=root.querySelectorAll('[data-workload-day]');
 const selectDay=day=>{
  const selected=buttons[day-1];
  const previous=root.querySelector('[aria-pressed="true"]');
  if(previous)previous.removeAttribute('aria-pressed');
  selected.setAttribute('aria-pressed','true');
  output.innerHTML=`<strong>${dateLabel(day)}</strong>${series.map(({label,preserve,dailySheets})=>`<span><span${preserve?' data-i18n-preserve':''}>${safe(label)}</span> <strong>${format(dailySheets?.get(day)||0)}</strong></span>`).join('')}`;
 };
 buttons.forEach(button=>button.addEventListener('click',()=>selectDay(Number(button.dataset.workloadDay))));
 const today=new Date();
 const lastActiveDay=days.slice().reverse().find(day=>series.some(item=>item.dailySheets?.get(day)>0));
 selectDay(lastActiveDay||(today.getFullYear()===year&&today.getMonth()===monthIndex?today.getDate():1));
}

let overviewSelectedMonth=null;
function renderOverview(){
 const selfAccount=String(currentUserId||'').trim().toLowerCase();
 const selfPerson=db.people.find(person=>String(person.accountId||'').trim().toLowerCase()===selfAccount)||db.people.find(person=>[person.employeeId,person.name,person.id].some(value=>String(value||'').trim().toLowerCase()===selfAccount));
 const selfPersonId=selfPerson?.id||'';
 const teamDepartment=String(selfPerson?.department||'').trim();
 const isManager=userRole==='admin';
 const hideWorkload=!isManager&&teamDepartment===administrativeDepartment;
 document.querySelectorAll('[data-overview-workload]').forEach(panel=>panel.classList.toggle('hidden',hideWorkload));
 const greetingName=document.getElementById('overviewGreetingName'),profileName=document.querySelector('.profile strong');
 if(greetingName&&profileName)greetingName.textContent=profileName.textContent.trim()||'管理员';
 if(hideWorkload)return;
 const overviewColumns=document.getElementById('overviewTeamDeviceColumns');
 if(overviewColumns)overviewColumns.innerHTML=(isManager?[18,22,14,14,32]:[15,18,12,12,20,23]).map(width=>`<col style="width:${width}%" />`).join('');
 const personalSheetsHeader=document.getElementById('overviewPersonalSheetsHeader');
 if(personalSheetsHeader)personalSheetsHeader.classList.toggle('hidden',isManager);
 const overviewPeople=workforcePeople();
 const departmentPeople=overviewPeople.filter(person=>String(person.department||'').trim());
 const peopleById=new Map(departmentPeople.map(person=>[person.id,person]));
 const departmentNames=window.getDeviceDepartments();
 const unfinishedDeviceMetrics=device=>{
  const metrics=new Map(departmentNames.map(department=>[department,{units:0,sheets:0,personalSheets:0}]));
  const department=deviceOwningDepartment(device),totals=metrics.get(department);if(device.returnedAt||!totals)return metrics;
  for(const unit of Array.isArray(device.units)?device.units:[]){if(unit.submitted===true)continue;const sheets=Number(unit.sheets||0),designers=unitDesignerIds(device,unit).filter(id=>!isAdminAccountPerson(id));totals.units++;totals.sheets+=sheets;if(selfPersonId&&designers.includes(selfPersonId))totals.personalSheets+=sheets/Math.max(1,designers.length)}
  return metrics;
 };
 const activeDevices=db.devices.map(device=>({device,departmentMetrics:unfinishedDeviceMetrics(device)}));
 const renderDeviceRows=items=>items.map(({device,metrics})=>{
  const project=db.projects.find(item=>item.id===device.project);
  return `<tr><td class="project-priority-col">${safe(project?.code||project?.name||'—')}</td><td class="project-priority-col">${safe(device.deviceNumber||'—')}</td><td class="project-priority-col">${metrics.units.toLocaleString('zh-CN')}</td><td class="project-priority-col">${Number(metrics.sheets.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}</td><td class="project-priority-col">${safe(displayDateTime(device.receivedAt))}</td>${isManager?'':`<td class="project-priority-col">${Number(metrics.personalSheets.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}张</td>`}</tr>`;
 }).join('');
 const deviceSubtotalRow=items=>{
  const units=items.reduce((sum,item)=>sum+item.metrics.units,0);
  const sheets=items.reduce((sum,item)=>sum+item.metrics.sheets,0);
  const personalSheets=items.reduce((sum,item)=>sum+item.metrics.personalSheets,0);
  return `<tr class="overview-device-subtotal"><td>小计</td><td>${items.length.toLocaleString('zh-CN')}台设备</td><td>${units.toLocaleString('zh-CN')}</td><td>${Number(sheets.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}</td><td>—</td>${isManager?'':`<td>${Number(personalSheets.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}张</td>`}</tr>`;
 };
 const departmentLabel=document.getElementById('overviewTeamDepartmentLabel');
 if(departmentLabel)departmentLabel.innerHTML=isManager?`（全部部门）`:teamDepartment?`<span data-i18n-preserve>${window.currentLanguage?.()==='en'?'(':'（'}${safe(teamDepartment)}${window.currentLanguage?.()==='en'?')':'）'}</span>`:'';
 let deviceRows='';
 if(isManager){
  for(const department of departmentNames){
   const devices=activeDevices.map(item=>({device:item.device,metrics:item.departmentMetrics.get(department)})).filter(item=>item.metrics?.units>0).sort((a,b)=>new Date(b.device.receivedAt||0)-new Date(a.device.receivedAt||0));
   const departmentRows=devices.length?renderDeviceRows(devices):'<tr><td colspan="5" class="empty">当前没有正在拆分的设备。</td></tr>';
   deviceRows+=`<tr class="overview-device-team"><td colspan="5" data-i18n-preserve>${safe(department)}</td></tr>${departmentRows}${deviceSubtotalRow(devices)}`;
  }
  if(!departmentNames.length)deviceRows='<tr><td colspan="5" class="empty">暂无部门信息。</td></tr>';
 }else{
  const devices=activeDevices.map(item=>({device:item.device,metrics:item.departmentMetrics.get(teamDepartment)})).filter(item=>item.metrics?.units>0).sort((a,b)=>new Date(b.device.receivedAt||0)-new Date(a.device.receivedAt||0));
  deviceRows=renderDeviceRows(devices);
  if(devices.length)deviceRows+=deviceSubtotalRow(devices);
 }
 document.getElementById('overviewTeamDevices').innerHTML=deviceRows||`<tr><td colspan="${isManager?5:6}" class="empty">暂无正在拆分的设备。</td></tr>`;
 const now=new Date(),currentMonth=now.getFullYear()*12+now.getMonth();
 const makeWorkload=()=>({devices:new Set(),units:0,sheets:0,dailySheets:new Map()});
 const addWorkload=(totals,deviceId,day,sheets)=>{
  totals.devices.add(deviceId);
  totals.units++;
  totals.sheets+=sheets;
  totals.dailySheets.set(day,(totals.dailySheets.get(day)||0)+sheets);
 };
 const departmentWorkloads=new Map(),personalWorkloads=new Map();
 const knownPersonIds=new Set(db.people.map(person=>person.id));
 let earliestMonth=currentMonth;
 for(const device of db.devices){
  const receivedAt=new Date(device.receivedAt||'');
  const month=receivedAt.getFullYear()*12+receivedAt.getMonth();
  if(!Number.isFinite(month)||month>currentMonth)continue;
  const units=Array.isArray(device.units)?device.units:[];
  const completedUnits=device.returnedAt?units:units.filter(unit=>unit.submitted===true);
  const owningDepartment=deviceOwningDepartment(device);
  for(const unit of completedUnits){
   const assignedIds=unitDesignerIds(device,unit);
   const designers=assignedIds.filter(id=>!isAdminAccountPerson(id));
   const sheetsPerDesigner=Number(unit.sheets||0)/Math.max(1,designers.length);
   const departmentShares=new Map();
   for(const id of designers){
    const department=String(peopleById.get(id)?.department||'').trim();
    if(department)departmentShares.set(department,(departmentShares.get(department)||0)+1);
   }
   // Keep completed work in the team total when its assignees are missing.
   if(!departmentShares.size&&departmentNames.includes(owningDepartment)&&assignedIds.every(id=>!knownPersonIds.has(id))){
    departmentShares.set(owningDepartment,Math.max(1,designers.length));
   }
   for(const [department,memberCount] of departmentShares){
    if(!isManager&&department!==teamDepartment)continue;
    earliestMonth=Math.min(earliestMonth,month);
    if(!departmentWorkloads.has(month))departmentWorkloads.set(month,new Map());
    const totalsByDepartment=departmentWorkloads.get(month);
    if(!totalsByDepartment.has(department))totalsByDepartment.set(department,{department,...makeWorkload()});
    const totals=totalsByDepartment.get(department);
    addWorkload(totals,device.id,receivedAt.getDate(),sheetsPerDesigner*memberCount);
   }
   if(!isManager&&designers.includes(selfPersonId)){
    earliestMonth=Math.min(earliestMonth,month);
    if(!personalWorkloads.has(month))personalWorkloads.set(month,makeWorkload());
    const totals=personalWorkloads.get(month);
    addWorkload(totals,device.id,receivedAt.getDate(),sheetsPerDesigner);
   }
  }
 }
 const selectedMonth=Math.min(currentMonth,Math.max(earliestMonth,overviewSelectedMonth??currentMonth));
 overviewSelectedMonth=selectedMonth===currentMonth?null:selectedMonth;
 const selectedDate=new Date(Math.floor(selectedMonth/12),selectedMonth%12,1);
 const departmentMonthlyWork=new Map([...new Set(departmentPeople.map(person=>String(person.department).trim()))].map(department=>[department,{department,...makeWorkload()}]));
 for(const [department,totals] of departmentWorkloads.get(selectedMonth)||[])departmentMonthlyWork.set(department,totals);
 const teamMonthlyWork=departmentMonthlyWork.get(teamDepartment)||makeWorkload();
 const monthlySheets=Number(teamMonthlyWork.sheets.toFixed(2));
 const monthlyUnits=teamMonthlyWork.units;
 const selfMonthlyWork=personalWorkloads.get(selectedMonth);
 const monthLabel=document.getElementById('overviewMonthLabel');
 if(monthLabel)monthLabel.textContent=`${new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long'}).format(selectedDate)} · 按设备接收日期`;
 for(const [id,step,limit] of [['overviewPreviousMonth',-1,earliestMonth],['overviewNextMonth',1,currentMonth]]){
  const button=document.getElementById(id);
  if(!button)continue;
  button.disabled=selectedMonth===limit;
  button.onclick=()=>{
   if(button.disabled)return;
   overviewSelectedMonth=selectedMonth+step;
   renderOverview();
  };
 }
 const dailySeries=isManager
  ? [...new Set([...departmentNames,...departmentMonthlyWork.keys()])].map(department=>({label:department,preserve:true,dailySheets:departmentMonthlyWork.get(department)?.dailySheets}))
  : [{label:teamDepartment||'团队',preserve:Boolean(teamDepartment),dailySheets:teamMonthlyWork.dailySheets},{label:'本人',dailySheets:selfMonthlyWork?.dailySheets}];
 renderDailyWorkloadChart(selectedDate,dailySeries);
 const monthStats=document.getElementById('overviewMonthlyStats');if(monthStats){
  if(isManager){
   const departments=[...departmentMonthlyWork.values()];
   monthStats.innerHTML=departments.length?`<div class="monthly-work-department-cards" role="list">${departments.map(work=>`<section class="monthly-work-column monthly-work-team monthly-work-department-card" role="listitem"><div class="monthly-work-audience"><span>团队</span> · <span data-i18n-preserve>${safe(work.department)}</span></div><div class="monthly-work-total"><strong>${Number(work.sheets.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}</strong><span>拆图张数</span></div><div class="monthly-work-meta"><span><strong>${work.devices.size.toLocaleString('zh-CN')}</strong>台设备</span><span><strong>${work.units.toLocaleString('zh-CN')}</strong>个已完成单元</span></div></section>`).join('')}</div>`:`<div class="monthly-work-no-departments">暂无部门人员。</div>`;
  }else{
   monthStats.innerHTML=`<div class="monthly-work-split"><section class="monthly-work-column monthly-work-team"><div class="monthly-work-audience"><span>团队</span>${teamDepartment?` · <span data-i18n-preserve>${safe(teamDepartment)}</span>`:''}</div><div class="monthly-work-total"><strong>${monthlySheets.toLocaleString('zh-CN',{maximumFractionDigits:2})}</strong><span>拆图张数</span></div><div class="monthly-work-meta"><span><strong>${teamMonthlyWork.devices.size.toLocaleString('zh-CN')}</strong>台设备</span><span><strong>${monthlyUnits.toLocaleString('zh-CN')}</strong>个已完成单元</span></div></section><section class="monthly-work-column monthly-work-personal"><div class="monthly-work-audience">${safe(window.t?window.t('本人'):'本人')}</div><div class="monthly-work-total"><strong>${Number((selfMonthlyWork?.sheets||0).toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}</strong><span>拆图张数</span></div><div class="monthly-work-meta"><span><strong>${selfMonthlyWork?.devices.size||0}</strong>台设计设备</span><span><strong>${selfMonthlyWork?.units||0}</strong>个设计单元</span></div></section></div>`;
  }
 }
 const capacityPeople=overviewPeople.filter(person=>isManager||Boolean(teamDepartment&&String(person.department||'').trim()===teamDepartment));
 const capacityGroups=new Map();
 capacityPeople.forEach(person=>{const department=String(person.department||'').trim();if(!capacityGroups.has(department))capacityGroups.set(department,[]);capacityGroups.get(department).push(person)});
 const capacityMarkup=[...capacityGroups].sort(([a],[b])=>a.localeCompare(b,'zh-CN')).map(([department,people])=>{
  const cards=people.map(person=>{
   const workload=unitWorkload(person.id);
   const sheets=workload.sheets.toLocaleString('zh-CN',{maximumFractionDigits:2});
   const label=`${workload.units} 个单元 · ${sheets} 张`;
   return `<div class="capacity-row">${avatarMarkup(person)}<div class="capacity-person"><div class="person-title">${safe(person.name||person.employeeId)}</div><strong class="capacity-workload">${safe(label)}</strong></div></div>`;
  }).join('');
  return `<section class="capacity-department-group"><h3 class="capacity-department-heading"${department?' data-i18n-preserve':''}>${safe(department||'未分配部门')}</h3><div class="capacity-people-grid">${cards}</div></section>`;
 }).join('');
 document.getElementById('capacity').innerHTML=capacityMarkup||'<div class="empty">暂无人员。</div>';
}
function statisticsDate(value){const date=new Date(value||'');return Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
function statisticsDepartmentSelection(){
 const manager=userRole==='admin',select=document.getElementById('statsDepartment'),label=document.getElementById('statsDepartmentFilter');
 if(label)label.classList.toggle('hidden',!manager);
 const departments=window.getDeviceDepartments();
 if(manager&&select){const previous=select.value||'all';select.innerHTML=`<option value="all">全部团队</option>${departments.map(department=>`<option value="${safe(department)}" data-i18n-preserve>${safe(department)}</option>`).join('')}`;select.value=previous==='all'||departments.includes(previous)?previous:'all'}
 if(manager)return select?.value||'all';
 const account=String(currentUserId||'').trim().toLowerCase(),person=db.people.find(item=>String(item.accountId||'').trim().toLowerCase()===account)||db.people.find(item=>[item.employeeId,item.name,item.id].some(value=>String(value||'').trim().toLowerCase()===account));
 return String(person?.department||'').trim();
}
function statisticsDeviceRecords(){
 const department=statisticsDepartmentSelection();
 if((department!=='all'&&!department)||isAdministrativeDepartment(department))return [];
 const workforceIds=new Set(workforcePeople().map(person=>person.id));
 return db.devices.map(device=>{
  const owner=deviceOwningDepartment(device);
  if(isAdministrativeDepartment(owner)||(department!=='all'&&owner!==department))return null;
  const submittedUnits=(Array.isArray(device.units)?device.units:[]).filter(unit=>device.returnedAt||unit.submitted===true);
  const units=submittedUnits.map(unit=>{const designers=unitDesignerIds(device,unit).filter(id=>workforceIds.has(id));return {unit,designers,sheets:Number(unit.sheets||0),sheetPerDesigner:Number(unit.sheets||0)/Math.max(1,designers.length)}});
  return submittedUnits.length?{device,units,unitCount:submittedUnits.length,sheets:units.reduce((sum,item)=>sum+item.sheets,0)}:null;
 }).filter(Boolean);
}
function refreshStatisticsDeviceOptions(reset=false){
  const projectSelect=document.getElementById('statsProject'),deviceSelect=document.getElementById('statsDevice');if(!projectSelect||!deviceSelect)return;
  const projectId=projectSelect.value||'all',previous=reset?'all':deviceSelect.value||'all';
  const devices=statisticsDeviceRecords().map(item=>item.device).filter(device=>projectId==='all'||device.project===projectId).sort((a,b)=>String(a.deviceNumber||'').localeCompare(String(b.deviceNumber||'')));
  deviceSelect.innerHTML='<option value="all">全部设备</option>'+devices.map(device=>`<option value="${safe(device.id)}">${safe(device.deviceNumber||'未编号')}</option>`).join('');
  deviceSelect.value=previous==='all'||devices.some(device=>device.id===previous)?previous:'all';
}
function renderStatistics(){
  document.getElementById('importDeviceExcelButton')?.classList.toggle('hidden',userRole!=='admin');
  const start=document.getElementById('statsStart')?.value||'',end=document.getElementById('statsEnd')?.value||'';
  const projectSelect=document.getElementById('statsProject'),deviceSelect=document.getElementById('statsDevice');
  if(projectSelect){const previous=projectSelect.value||'all';projectSelect.innerHTML='<option value="all">全部项目</option>'+db.projects.slice().sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''))).map(project=>`<option value="${safe(project.id)}">${safe(project.code||project.name||'未编号项目')}</option>`).join('');projectSelect.value=previous==='all'||db.projects.some(project=>project.id===previous)?previous:'all'}
  refreshStatisticsDeviceOptions();
  const selectedProject=projectSelect?.value||'all',selectedDevice=deviceSelect?.value||'all';
  const records=statisticsDeviceRecords().filter(record=>(selectedProject==='all'||record.device.project===selectedProject)&&(selectedDevice==='all'||record.device.id===selectedDevice));
  const devices=records.map(record=>record.device),recordByDevice=new Map(records.map(record=>[record.device.id,record])),department=statisticsDepartmentSelection(),teamScoped=department!=='all';
  const updateRows=devices.flatMap(device=>{
   const submittedUnits=recordByDevice.get(device.id)?.units||[],submittedIds=new Set(submittedUnits.map(item=>String(item.unit.id||''))),submittedNumbers=new Set(submittedUnits.map(item=>String(item.unit.unitNumber||'')));
   return (Array.isArray(device.updates)?device.updates:[]).map((batch,index)=>{
    const historyUnits=Array.isArray(batch.units)?batch.units:[],completedHistoryUnits=historyUnits.filter(unit=>(unit.id&&submittedIds.has(String(unit.id)))||(unit.unitNumber&&submittedNumbers.has(String(unit.unitNumber))));
    if(!completedHistoryUnits.length)return null;
    return {device,batch:{...batch,units:completedHistoryUnits},index,date:statisticsDate(batch.receivedAt)};
   }).filter(item=>item&&(!start||item.date>=start)&&(!end||item.date<=end));
  });
  const updateTotals={count:updateRows.length,units:updateRows.reduce((sum,item)=>sum+(Array.isArray(item.batch.units)?item.batch.units.length:0),0),sheets:updateRows.reduce((sum,item)=>sum+batchUpdateSheetIncrease(item.batch),0)};
  const currentTotals=records.reduce((sum,record)=>({units:sum.units+record.unitCount,sheets:sum.sheets+record.sheets}),{units:0,sheets:0});
  document.querySelectorAll('[data-stat-mode]').forEach(button=>{button.classList.toggle('active',button.dataset.statMode===statisticsMode);button.setAttribute('aria-selected',String(button.dataset.statMode===statisticsMode))});
  let columns=[],rows=[];
  const summarizeDevice=(device,updates)=>({device,project:byProject(device.project),units:recordByDevice.get(device.id)?.unitCount||0,sheets:recordByDevice.get(device.id)?.sheets||0,updateCount:updates.length,updateUnits:updates.reduce((sum,item)=>sum+(Array.isArray(item.batch.units)?item.batch.units.length:0),0),updateSheets:updates.reduce((sum,item)=>sum+batchUpdateSheetIncrease(item.batch),0)});
  if(statisticsMode==='date'){
    columns=['项目编号','设备编号','已提交单元数','已提交张数','更新单元数','更新张数'];
    rows=devices.map(device=>{const updates=updateRows.filter(item=>item.device.id===device.id&&item.date);return summarizeDevice(device,updates)}).sort((a,b)=>String(a.project?.code||'').localeCompare(String(b.project?.code||''))||String(a.device.deviceNumber||'').localeCompare(String(b.device.deviceNumber||'')));
  }else if(statisticsMode==='project'){
    columns=['项目编号','设备数量','已提交单元数','已提交张数','更新次数','更新单元数','更新张数'];
    const groups=new Map();
    devices.forEach(device=>{const key=device.project||'unknown';if(!groups.has(key))groups.set(key,{project:byProject(device.project),devices:[]});groups.get(key).devices.push(device)});
    rows=[...groups.values()].map(group=>{const summaries=group.devices.map(device=>summarizeDevice(device,updateRows.filter(item=>item.device.id===device.id)));return {label:group.project?.code||'—',deviceCount:group.devices.length,units:summaries.reduce((sum,row)=>sum+row.units,0),sheets:summaries.reduce((sum,row)=>sum+row.sheets,0),updateCount:summaries.reduce((sum,row)=>sum+row.updateCount,0),updateUnits:summaries.reduce((sum,row)=>sum+row.updateUnits,0),updateSheets:summaries.reduce((sum,row)=>sum+row.updateSheets,0)}}).sort((a,b)=>a.label.localeCompare(b.label));
  }else if(statisticsMode==='device'){
    columns=['项目编号','设备编号','已提交单元数','已提交张数','更新次数','更新单元数','更新张数'];
    rows=devices.map(device=>summarizeDevice(device,updateRows.filter(item=>item.device.id===device.id))).sort((a,b)=>(a.project?.code||'').localeCompare(b.project?.code||'')||String(a.device.deviceNumber||'').localeCompare(String(b.device.deviceNumber||'')));
  }else{
    columns=['人员ID','已提交单元数','已提交张数','涉及设备数','涉及项目数'];
    const scopedPeople=teamScoped?workforcePeople().filter(person=>String(person.department||'').trim()===department):workforcePeople();
    const people=new Map(scopedPeople.map(person=>[person.id,{id:person.id,label:person.employeeId||person.name,units:0,sheets:0,devices:new Set(),projects:new Set()}]));
    let unassigned={id:'__unassigned__',label:'未分配',units:0,sheets:0,devices:new Set(),projects:new Set()};
    records.forEach(({device,units})=>units.forEach(({unit,designers,sheets,sheetPerDesigner})=>{const targets=designers.length?designers:['__unassigned__'];targets.forEach(id=>{const person=id==='__unassigned__'?unassigned:people.get(id);if(!person)return;person.units+=1;person.sheets+=teamScoped?sheetPerDesigner:Number(unit.sheets||0)/targets.length;person.devices.add(device.id);if(device.project)person.projects.add(device.project)})}));
    rows=[...people.values(),...(unassigned.units?[unassigned]:[])].map(person=>({...person,unitCount:person.units,deviceCount:person.devices.size,projectCount:person.projects.size})).sort((a,b)=>b.sheets-a.sheets||a.label.localeCompare(b.label));
  }
  const metricDeviceCount=devices.length,metricUnitCount=currentTotals.units,metricSheetCount=currentTotals.sheets;
  if(statisticsMode==='date'){
    const datedUpdates=updateRows.filter(item=>item.date);
    updateTotals.count=datedUpdates.length;
    updateTotals.units=datedUpdates.reduce((sum,item)=>sum+(Array.isArray(item.batch.units)?item.batch.units.length:0),0);
    updateTotals.sheets=datedUpdates.reduce((sum,item)=>sum+batchUpdateSheetIncrease(item.batch),0);
  }
  document.getElementById('statsMetrics').innerHTML=[['设备数量',metricDeviceCount],['已提交单元数',metricUnitCount],['已提交张数',metricSheetCount],['更新次数',updateTotals.count],['更新单元数',updateTotals.units],['更新张数',updateTotals.sheets]].map(([label,value])=>`<div class="metric"><div class="metric-top">${label}</div><div class="metric-value">${Number(value).toLocaleString('zh-CN')}</div></div>`).join('');
  document.getElementById('statsHead').innerHTML=`<tr>${columns.map(column=>`<th>${column}</th>`).join('')}</tr>`;
  const number=value=>Number(value||0).toLocaleString('zh-CN',{maximumFractionDigits:2});
  document.getElementById('statsRows').innerHTML=window.paginateList('stats',rows,row=>{
    if(statisticsMode==='date')return `<tr><td>${safe(row.project?.code||'—')}</td><td>${safe(row.device.deviceNumber||'—')}</td><td>${number(row.units)}</td><td>${number(row.sheets)}</td><td>${number(row.updateUnits)}</td><td>${number(row.updateSheets)}</td></tr>`;
    if(statisticsMode==='project')return `<tr><td>${safe(row.label)}</td><td>${number(row.deviceCount)}</td><td>${number(row.units)}</td><td>${number(row.sheets)}</td><td>${number(row.updateCount)}</td><td>${number(row.updateUnits)}</td><td>${number(row.updateSheets)}</td></tr>`;
    if(statisticsMode==='device')return `<tr><td>${safe(row.project?.code||'—')}</td><td>${safe(row.device.deviceNumber||'—')}</td><td>${number(row.units)}</td><td>${number(row.sheets)}</td><td>${number(row.updateCount)}</td><td>${number(row.updateUnits)}</td><td>${number(row.updateSheets)}</td></tr>`;
    const person=row.id==='__unassigned__'?null:byPerson(row.id);return `<tr><td><div class="stats-person-cell">${person?avatarMarkup(person,'mini-avatar stats-person-avatar'):''}<span>${safe(row.label)}</span></div></td><td>${number(row.unitCount)}</td><td>${number(row.sheets)}</td><td>${number(row.deviceCount)}</td><td>${number(row.projectCount)}</td></tr>`;
  },`<tr><td colspan="${columns.length}" class="empty">${statisticsMode==='date'?'所选日期范围内没有更新记录。':'没有符合筛选条件的数据。'}</td></tr>`);
}
function renderProjects(){
 const monthSelect=document.getElementById('projectOpenedMonth'),progressSelect=document.getElementById('projectProgressFilter');
 const selectedMonth=monthSelect?.value||'all',months=[...new Set(db.projects.map(project=>projectOpeningTimestamp(project.id)).filter(Boolean).map(value=>statisticsDate(value).slice(0,7)))].sort((a,b)=>b.localeCompare(a));
 if(monthSelect){monthSelect.innerHTML=`<option value="all">全部月份</option>${months.map(month=>`<option value="${month}">${month.slice(0,4)}年${month.slice(5)}月</option>`).join('')}`;monthSelect.value=months.includes(selectedMonth)?selectedMonth:'all'}
 let rows=[...db.projects],q=(document.getElementById('search').value||'').toLowerCase();
 if(q)rows=rows.filter(p=>`${p.name} ${p.code} ${p.software||''}`.toLowerCase().includes(q));
 if(monthSelect?.value&&monthSelect.value!=='all')rows=rows.filter(p=>statisticsDate(projectOpeningTimestamp(p.id)).slice(0,7)===monthSelect.value);
 if(progressSelect?.value==='ongoing')rows=rows.filter(p=>projectSheets(p.id).unfinished>0);
 document.getElementById('projectRows').innerHTML=window.paginateList('projects',rows,p=>projectRow(p,true),`<tr><td colspan="7" class="empty">No matching projects.</td></tr>`)
}
function go(v){view=v;document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));document.querySelectorAll('[id^="view-"]').forEach(s=>s.classList.toggle('hidden',s.id!==`view-${v}`));document.getElementById('crumb').textContent=({overview:'概览',projects:'项目',devices:'设备',admin:'管理',statistics:'统计',chat:'聊天',meeting:'视频会议'})[v]||'工作区';document.getElementById('sidebar').classList.remove('open');if(v!=='chat'&&v!=='meeting')render()}
function toast(msg){const root=document.getElementById('toastRoot');root.innerHTML=`<div class="toast">${safe(window.t?window.t(msg):msg)}</div>`;setTimeout(()=>root.innerHTML='',2600)}
function openModal(title,body,submitText,submit,options={}){const root=document.getElementById('modalRoot'),fullscreenToggle=options.fullscreenToggle===true;root.innerHTML=`<div class="modal-backdrop" id="backdrop"><div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>${title}</h2><div class="modal-head-actions">${fullscreenToggle?`<button type="button" class="btn btn-secondary btn-small" id="toggleModalFullscreen">${window.t('Full screen')}</button>`:''}<button class="modal-close" id="closeModal" aria-label="Close"></button></div></div><form id="modalForm"><div class="modal-body">${body}</div><div class="modal-actions"><button type="button" class="btn btn-secondary" id="cancelModal">Cancel</button><button class="btn btn-primary">${submitText}</button></div></form></div></div>`;const modal=root.querySelector('.modal'),backdrop=root.querySelector('.modal-backdrop'),fullscreenButton=document.getElementById('toggleModalFullscreen'),setFullscreen=full=>{modal.classList.toggle('is-fullscreen',full);backdrop.classList.toggle('is-fullscreen',full);if(fullscreenButton)fullscreenButton.textContent=window.t(full?'Exit full screen':'Full screen')};const close=()=>{if(backdrop.parentElement!==root)return;options.onClose?.();root.innerHTML=''};if(options.startFullscreen===true)setFullscreen(true);document.getElementById('closeModal').onclick=close;document.getElementById('cancelModal').onclick=close;if(fullscreenToggle)fullscreenButton.addEventListener('click',()=>setFullscreen(!modal.classList.contains('is-fullscreen')));document.getElementById('backdrop').addEventListener('click',e=>{if(e.target.id==='backdrop')close()});document.getElementById('modalForm').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('.btn-primary');button.disabled=true;try{const result=await submit(new FormData(e.currentTarget));if(result===false){button.disabled=button.inert;return}close()}catch(error){button.disabled=button.inert;if(backdrop.parentElement===root)toast(error?.message||'Could not save changes')}}}
function selectPeople(selected=''){return workforcePeople().map(p=>`<option data-i18n-preserve value="${p.id}" ${p.id===selected?'selected':''}>${safe(p.employeeId||p.name)}</option>`).join('')}
function selectProjects(selected=''){return db.projects.map(p=>`<option data-i18n-preserve value="${p.id}" ${p.id===selected?'selected':''}>${safe(p.name)}</option>`).join('')}
