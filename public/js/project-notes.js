function projectNoteImageUrl(value){
  const key=String(value||'');
  if(key.startsWith('data:image/'))return key;
  if(/^https?:\/\//i.test(key)||key.startsWith('/'))return key;
  if(key.startsWith('project-note-images/'))return `/api/project-note-images?key=${encodeURIComponent(key)}`;
  return key?`/api/project-note-images?key=${encodeURIComponent(key)}`:'';
}
function projectNoteImageChoices(field){
  return (field.options||[]).map(option=>{const [rawLabel,...urlParts]=String(option).split('|'),label=rawLabel.trim(),rawUrl=urlParts.join('|').trim();return label?{label,url:rawUrl?projectNoteImageUrl(rawUrl):''}:null}).filter(Boolean);
}
function projectNotesForm(p,options={}){
  if(!p)return;
  const notes=p.projectNotes||{},fields=workspaceSettings.projectNoteFields||[];
  const controls=fields.map(field=>{
    const value=notes[field.key]??field.defaultValue??'';let input='';
    if(field.type==='textarea')input=`<textarea name="${safe(field.key)}" maxlength="4000">${safe(value)}</textarea>`;
    else if(field.type==='select')input=`<select name="${safe(field.key)}" data-i18n-preserve><option value="">未设置</option>${(field.options||[]).map(option=>`<option value="${safe(option)}" ${value===option?'selected':''}>${safe(option)}</option>`).join('')}</select>`;
    else if(field.type==='image'){
      const choices=projectNoteImageChoices(field),selected=choices.find(choice=>choice.label===String(value)),src=selected?.url||'';
      input=`<div class="project-note-image-picker"><input type="hidden" name="${safe(field.key)}" data-project-note-image-select value="${safe(selected?.label||'')}" /><button type="button" class="project-note-image-trigger" data-image-picker-toggle aria-expanded="false"><span class="project-note-image-current">${src?`<img src="${safe(src)}" alt="" />`:''}${selected?`<span data-i18n-preserve>${safe(selected.label)}</span>`:`<span>${safe(window.t('请选择'))}</span>`}</span><span class="project-note-image-chevron" aria-hidden="true">⌄</span></button><div class="project-note-image-menu hidden" data-image-picker-menu>${choices.map(choice=>`<button type="button" class="project-note-image-option" data-image-choice="${safe(choice.label)}">${choice.url?`<img src="${safe(choice.url)}" alt="" />`:''}<span data-i18n-preserve>${safe(choice.label)}</span></button>`).join('')||'<span class="project-note-image-empty">尚未配置下拉选项</span>'}</div></div>`;
    }else input=`<input name="${safe(field.key)}" type="${['number','date'].includes(field.type)?field.type:'text'}" value="${safe(value)}" />`;
    return `<div class="field ${['textarea','image'].includes(field.type)?'full':''}"><label><span data-i18n-preserve>${safe(field.label)}</span></label>${input}</div>`;
  }).join('');
  const body=`<div class="form-grid project-notes-form"><p class="requirement-note field full">${window.t('Project diary fields are optional. Leave blank when not applicable.')}</p>${controls||`<p class="empty field full">${window.t('No project diary fields are configured.')}</p>`}</div>`;
  openModal(`${window.t('Project diary')} · ${safe(projectDisplayName(p))}`,body,window.t('Save changes'),async form=>{
    const project=byProject(p.id);if(!project)return false;
    const values={};
    try{
      for(const field of fields)values[field.key]=String(form.get(field.key)??'').trim();
      project.projectNotes=values;
      const saved=await persist();
      if(!saved)return false;
      return true;
    }catch(error){toast(error?.message||'项目日志保存失败。');return false}
  },{fullscreenToggle:true,startFullscreen:options.startFullscreen===true});
  const form=document.getElementById('modalForm');
  form.addEventListener('click',event=>{
    const toggle=event.target.closest('[data-image-picker-toggle]');
    if(toggle){const menu=toggle.parentElement.querySelector('[data-image-picker-menu]'),show=menu.classList.contains('hidden');form.querySelectorAll('[data-image-picker-menu]').forEach(item=>item.classList.add('hidden'));form.querySelectorAll('[data-image-picker-toggle]').forEach(item=>item.setAttribute('aria-expanded','false'));menu.classList.toggle('hidden',!show);toggle.setAttribute('aria-expanded',String(show));return}
    const option=event.target.closest('[data-image-choice]');if(!option)return;
    const picker=option.closest('.project-note-image-picker'),field=fields.find(item=>item.key===picker?.querySelector('[data-project-note-image-select]')?.name),choice=projectNoteImageChoices(field||{}).find(item=>item.label===option.dataset.imageChoice),input=picker?.querySelector('[data-project-note-image-select]'),trigger=picker?.querySelector('[data-image-picker-toggle]');
    if(!choice||!input||!trigger)return;input.value=choice.label;trigger.querySelector('.project-note-image-current').innerHTML=`<img src="${safe(choice.url)}" alt="" /><span data-i18n-preserve>${safe(choice.label)}</span>`;picker.querySelector('[data-image-picker-menu]').classList.add('hidden');trigger.setAttribute('aria-expanded','false');
  });
}
function projectNotesViewerMarkup(p){
  const notes=p.projectNotes||{},fields=workspaceSettings.projectNoteFields||[];
  const entries=fields.map(field=>{
    const value=String(notes[field.key]??field.defaultValue??'').trim(),label=safe(field.label);
    if(field.type==='image'){
      const choice=projectNoteImageChoices(field).find(item=>item.label===value);
      return `<article class="requirement-view-card project-note-entry"><div class="requirement-view-caption"><strong data-i18n-preserve>${label}</strong><p>${choice?`<span data-i18n-preserve>${safe(choice.label)}</span>`:'未设置'}</p></div>${choice?.url?`<a href="${safe(choice.url)}" target="_blank" rel="noreferrer"><img class="project-note-image-view" src="${safe(choice.url)}" alt="${safe(choice.label)}" /></a>`:''}</article>`;
    }
    return `<article class="requirement-view-card project-note-entry"><div class="requirement-view-caption"><strong data-i18n-preserve>${label}</strong><p>${value?`<span data-i18n-preserve>${safe(value)}</span>`:'未设置'}</p></div></article>`;
  }).join('');
  return `<section class="requirements-viewer-section"><div class="requirements-viewer-grid project-notes-grid">${entries||`<p class="empty">${window.t('No project diary fields are configured.')}</p>`}</div></section>`;
}
window.projectNotesViewerMarkup=projectNotesViewerMarkup;
function projectNotesViewer(p){
  if(!p)return;
  const root=document.getElementById('modalRoot');
  root.innerHTML=`<div class="requirements-viewer-backdrop is-fullscreen" id="projectNotesViewerBackdrop"><section class="requirements-viewer is-fullscreen" id="projectNotesViewer" role="dialog" aria-modal="true" aria-label="${window.t('Project diary')}"><header class="requirements-viewer-head"><div><h2>${window.t('Project diary')}</h2><p>${safe(projectDisplayName(p))}</p></div><div class="requirements-viewer-actions"><button type="button" class="btn btn-secondary" id="editProjectNotes" ${storageUnavailable?'disabled':''}>${window.t('Edit')}</button><button type="button" class="btn btn-secondary" id="toggleProjectNotesFullscreen">${window.t('Exit full screen')}</button><button type="button" class="btn btn-secondary" id="closeProjectNotes">${window.t('Close')}</button></div></header><main class="requirements-viewer-body">${projectNotesViewerMarkup(p)}</main></section></div>`;
  const viewer=document.getElementById('projectNotesViewer'),backdrop=document.getElementById('projectNotesViewerBackdrop'),fullscreenButton=document.getElementById('toggleProjectNotesFullscreen'),setFullscreen=full=>{viewer.classList.toggle('is-fullscreen',full);viewer.classList.toggle('is-windowed',!full);backdrop.classList.toggle('is-fullscreen',full);backdrop.classList.toggle('is-windowed',!full);fullscreenButton.textContent=window.t(full?'Exit full screen':'Full screen')},close=()=>{root.innerHTML='';document.removeEventListener('keydown',onKey)};
  const onKey=event=>{if(event.key==='Escape'){if(viewer.classList.contains('is-fullscreen'))setFullscreen(false);else close()}};
  document.getElementById('editProjectNotes').addEventListener('click',()=>{const startFullscreen=viewer.classList.contains('is-fullscreen');close();projectNotesForm(p,{startFullscreen})});
  document.getElementById('closeProjectNotes').addEventListener('click',close);backdrop.addEventListener('click',event=>{if(event.target===backdrop)close()});fullscreenButton.addEventListener('click',()=>setFullscreen(!viewer.classList.contains('is-fullscreen')));document.addEventListener('keydown',onKey);
}
