document.querySelectorAll('[data-refresh-workspace]').forEach(button=>button.addEventListener('click',()=>refreshWorkspace(button)));
document.addEventListener('click',e=>{const add=e.target.closest('#addProjectRequirement');if(add){const rows=document.querySelectorAll('#additionalRequirementRows [data-requirement-group]');document.getElementById('additionalRequirementRows').insertAdjacentHTML('beforeend',requirementGroupMarkup({},rows.length));return}const removeFile=e.target.closest('[data-remove-requirement-file]');if(removeFile){removeFile.closest('[data-existing-requirement]')?.remove();return}const removeGroup=e.target.closest('[data-remove-requirement-group]');if(removeGroup){removeGroup.closest('[data-requirement-group]')?.remove();document.querySelectorAll('#additionalRequirementRows [data-requirement-group]').forEach((group,index)=>{const label=group.querySelector('[data-prompt-label]');if(label)label.textContent=`${window.t('Prompt')} ${index+1}`})}});

document.getElementById('nav').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)go(b.dataset.view)});document.addEventListener('click',async e=>{const v=e.target.closest('[data-view-link]');if(v)go(v.dataset.viewLink);const action=e.target.closest('[data-action]')?.dataset.action;if(action==='new-project')projectForm();const ep=e.target.closest('[data-edit-project]');if(ep)projectForm(byProject(ep.dataset.editProject));const projectInfoButton=e.target.closest('[data-project-info-view]');if(projectInfoButton)projectInfoViewer(byProject(projectInfoButton.dataset.projectInfoView));const dp=e.target.closest('[data-delete-project]');if(dp){const project=byProject(dp.dataset.deleteProject),devices=db.devices.filter(device=>device.project===dp.dataset.deleteProject),assignments=db.assignments.filter(item=>String(item.project||item.projectId||'')===dp.dataset.deleteProject),notes=Object.values(project?.projectNotes||{}).filter(value=>String(value??'').trim()),requirements=(project?.technicalRequirements||[]).filter(item=>String(item?.fileKey||item?.fileName||item?.explanation||'').trim());const dependencies=[devices.length?`${devices.length}台设备`:'',assignments.length?`${assignments.length}条任务分配`:'',notes.length?`${notes.length}项项目日志`:'',requirements.length?`${requirements.length}份技术文件或要求`:''].filter(Boolean);if(dependencies.length){toast(`无法删除项目“${project?.code||project?.name||''}”：仍关联${dependencies.join('、')}。请先处理这些关联数据。`)}else if(confirm(`确定删除项目“${project?.code||project?.name||''}”吗？`)){db.projects=db.projects.filter(p=>p.id!==dp.dataset.deleteProject);await persist()}}const eper=e.target.closest('[data-edit-person]');if(eper)personForm(byPerson(eper.dataset.editPerson));});
document.getElementById('search').addEventListener('input',()=>{window.resetListPage('projects');window.resetListPage('devices');renderProjects();renderDevices()});document.getElementById('projectOpenedMonth').addEventListener('change',()=>{window.resetListPage('projects');renderProjects()});document.getElementById('projectProgressFilter').addEventListener('change',()=>{window.resetListPage('projects');renderProjects()});document.getElementById('helpBtn').addEventListener('click',()=>toast('内部项目与团队工作区'));document.getElementById('logoutBtn').addEventListener('click',async()=>{await fetch('/api/logout',{method:'POST'});try { localStorage.removeItem('team-ops-session'); } catch {}location.replace('/login.html')});
const resetStatsPage=()=>window.resetListPage('stats');document.getElementById('statsDepartment')?.addEventListener('change',()=>{refreshStatisticsDeviceOptions(true);resetStatsPage();renderStatistics()});document.getElementById('statsStart').addEventListener('change',()=>{resetStatsPage();renderStatistics()});document.getElementById('statsEnd').addEventListener('change',()=>{resetStatsPage();renderStatistics()});document.getElementById('statsProject').addEventListener('change',()=>{refreshStatisticsDeviceOptions(true);resetStatsPage();renderStatistics()});document.getElementById('statsDevice').addEventListener('change',()=>{resetStatsPage();renderStatistics()});document.querySelectorAll('[data-stat-mode]').forEach(button=>button.addEventListener('click',()=>{statisticsMode=button.dataset.statMode;resetStatsPage();renderStatistics()}));
window.renderDevices=()=>{};window.getWorkspaceState=()=>db;window.setWorkspaceState=value=>{db=value};window.persistWorkspace=()=>persist();window.goToView=viewName=>go(viewName);window.safeText=safe;window.projectById=byProject;window.openWorkspaceModal=openModal;window.showToast=toast;window.renderWorkspace=()=>render();window.isWorkspaceShared=()=>sharedMode;

(()=>{const toggle=document.getElementById('themeToggle');if(!toggle)return;let stored='blue';try{stored=localStorage.getItem('zoo-management-theme')||'blue'}catch{}const apply=theme=>{const value=theme==='white'?'white':'blue';document.documentElement.dataset.theme=value;const target=value==='white'?'夜间':'白天';toggle.setAttribute('aria-label',`切换到${target}模式`);toggle.title=`切换到${target}模式`};apply(stored);toggle.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='white'?'blue':'white';apply(next);try{localStorage.setItem('zoo-management-theme',next)}catch{}})})();

(()=>{
  const app=document.querySelector('.app'),sidebar=document.getElementById('sidebar'),toggle=document.getElementById('sidebarCollapseToggle');
  if(!app||!sidebar||!toggle)return;
  const mobile=()=>window.matchMedia('(max-width: 720px)').matches;
  const apply=()=>{
    if(mobile())sidebar.classList.add('open');
    toggle.setAttribute('aria-expanded',String(!app.classList.contains('sidebar-collapsed')));
  };
  try{if(localStorage.getItem('zoo-navigator-collapsed')==='true'||mobile())app.classList.add('sidebar-collapsed')}catch{if(mobile())app.classList.add('sidebar-collapsed')}
  apply();
  toggle.addEventListener('click',()=>{
    const collapsed=app.classList.toggle('sidebar-collapsed');
    if(!mobile())try{localStorage.setItem('zoo-navigator-collapsed',String(collapsed))}catch{}
    apply();
  });
  sidebar.addEventListener('click',event=>{
    if(mobile()&&event.target.closest('[data-view]')){
      app.classList.add('sidebar-collapsed');apply();
    }
  });
  window.addEventListener('resize',()=>{
    if(mobile()){
      app.classList.add('sidebar-collapsed');sidebar.classList.add('open');
    }else{
      sidebar.classList.remove('open');
      let collapsed=false;try{collapsed=localStorage.getItem('zoo-navigator-collapsed')==='true'}catch{}
      app.classList.toggle('sidebar-collapsed',collapsed);
    }
    apply();
  });
})();

document.getElementById('meetingNav')?.addEventListener('click', () => window.open('/meeting.html', '_blank', 'noopener'));
