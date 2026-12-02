const REQUIRED_REQUIREMENT_SLOTS=[
  {id:'namingCATIA',fileName:'namingCATIA.json',description:'CATIA naming configuration'},
  {id:'settingCATIA',fileName:'settingCATIA.dat',description:'CATIA settings file'},
  {id:'settingCAD',fileName:'settingCAD.json',description:'CAD settings file'},
  {id:'namingCAD',fileName:'namingCAD.json',description:'CAD naming configuration'},
  {id:'template',fileName:'模板',description:'Project template'},
];
const REQUIREMENT_PREVIEW_IMAGE_TYPES=['image/jpeg','image/png','image/webp','image/gif','image/bmp'];
function requirementLinkMarkup(item={}) {
  const key=item.fileKey||'';
  const fileName=item.fileName||'';
  if(!key)return '';
  const href=key.startsWith('data:')?key:`/api/project-requirements?key=${encodeURIComponent(key)}`;
  return `<a class="requirement-file-link" data-i18n-preserve href="${safe(href)}" target="_blank" rel="noreferrer" download="${safe(fileName)}">${safe(fileName)}</a>`;
}
function requirementItemIsImage(item={}) {
  return REQUIREMENT_PREVIEW_IMAGE_TYPES.includes(String(item.contentType||'').toLowerCase());
}
function requirementGroupFileMarkup(item={}) {
  const image=requirementItemIsImage(item);
  const link=requirementLinkMarkup(item);
  const preview=image&&item.fileKey?`<img class="image-preview-thumb" src="${safe(item.fileKey.startsWith('data:')?item.fileKey:`/api/project-requirements?key=${encodeURIComponent(item.fileKey)}`)}" alt="${safe(item.fileName||'Requirement image')}" />`:'';
  return `<div class="requirement-group-file ${image?'is-image':''}" data-existing-requirement><div>${preview}${image?'':link}<input type="hidden" name="requirementKey" value="${safe(item.fileKey||'')}" /><input type="hidden" name="requirementName" value="${safe(item.fileName||'')}" /><input type="hidden" name="requirementType" value="${safe(item.contentType||'')}" /></div><button class="btn btn-secondary btn-small remove-requirement" type="button" data-remove-requirement-file>${window.t('Remove')}</button></div>`;
}
function requiredRequirementMarkup(slot,requirement={}) {
  const pasteKey=`fixed-${slot.id}`;
  return `<div class="requirement-row required-requirement" data-required-slot="${slot.id}"><div class="requirement-slot-title"><strong>${window.t(slot.fileName)}</strong><span class="status ${requirement.fileKey?'on-track':'at-risk'}" data-requirement-status>${window.t(requirement.fileKey?'Uploaded':'Required')}</span><p>${window.t(slot.description)}</p></div><div class="field"><label>${window.t('File name / path')}</label>${requirementLinkMarkup(requirement)}<div class="requirement-path-control"><input class="requirement-path-display" type="text" readonly data-requirement-path data-paste-key="${pasteKey}" data-existing-path="${safe(requirement.fileName||'')}" value="${safe(requirement.fileName||'')}" placeholder="${window.t('File name appears here after paste')}" aria-label="${window.t('File name / path')}" /><button class="requirement-remove-pasted" type="button" data-remove-pasted-fixed="${pasteKey}" hidden aria-label="${window.t('Remove')}"></button><button class="requirement-remove-pasted" type="button" data-remove-existing-required hidden aria-label="${window.t('Remove')}"></button></div><div class="image-paste-zone" contenteditable="true" data-requirement-paste="${pasteKey}" data-requirement-preview-mode="path" data-placeholder="${window.t('Click here, then paste a file (Ctrl+V)')}" aria-label="${window.t('Paste a requirement file')}"></div><div class="image-preview-strip" data-requirement-preview="${pasteKey}" data-requirement-preview-mode="path"></div><input type="hidden" name="requirementKey" value="${safe(requirement.fileKey||'')}" /><input type="hidden" name="requirementName" value="${safe(requirement.fileName||'')}" /><input type="hidden" name="requirementType" value="${safe(requirement.contentType||'')}" /></div></div>`;
}
function requirementGroupMarkup(group={},index=0) {
  const files=(group.items||[]).map(requirementGroupFileMarkup).join('');
  const id=group.id||Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
  const pasteKey=`group-${id}`;
  const existingPath=(group.items||[]).map(item=>item.fileName).filter(Boolean).join(' · ');
  return `<section class="requirement-group" data-requirement-group data-group-id="${safe(id)}"><div class="requirement-group-head"><strong data-prompt-label>${window.t('Prompt')} ${index+1}</strong><button class="btn btn-secondary btn-small" type="button" data-remove-requirement-group>${window.t('Remove prompt')}</button></div><div class="field"><label>${window.t('Explanation')}</label><textarea name="requirementGroupExplanation" maxlength="1000" placeholder="${window.t('Describe what the documents in this prompt are for')}">${safe(group.explanation||'')}</textarea></div><div class="requirement-group-files">${files}</div><div class="field"><label>${window.t('File name / path')}</label><input class="requirement-path-display" type="text" readonly data-requirement-path data-paste-key="${pasteKey}" data-existing-path="${safe(existingPath)}" value="${safe(existingPath)}" placeholder="${window.t('File name appears here after paste')}" aria-label="${window.t('File name / path')}" /><div class="image-paste-zone" contenteditable="true" data-requirement-paste="${pasteKey}" data-requirement-preview-mode="images" data-placeholder="${window.t('Click here, then paste a file (Ctrl+V)')}" aria-label="${window.t('Paste a requirement file')}"></div><div class="image-preview-strip" data-requirement-preview="${pasteKey}" data-requirement-preview-mode="images"></div></div></section>`;
}
function readRequirementFile(file) {
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
}
function clipboardRequirementFiles(event) {
  const data=event.clipboardData;
  const sources=[...(data?.items||[])].filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean);
  const files=sources.length?sources:[...(data?.files||[])];
  return files.map((source,index)=>{
    const suffix=source.type==='image/jpeg'?'jpg':source.type==='image/png'?'png':source.type==='image/webp'?'webp':'file';
    const name=source.name||`pasted-requirement-${Date.now()}-${index+1}.${suffix}`;
    return new File([source],name,{type:source.type||'application/octet-stream',lastModified:Date.now()});
  });
}
function requirementFileError(file) {
  if(file.size>10*1024*1024)return 'The document must be 10 MB or smaller.';
  return '';
}
async function uploadRequirementFile(file,slot) {
  const error=requirementFileError(file);
  if(error)throw new Error(error);
  if(!sharedMode)return {fileKey:await readRequirementFile(file),fileName:file.name,contentType:file.type||'application/octet-stream'};
  const upload=new FormData();upload.append('file',file);upload.append('slot',slot||'other');
  const response=await fetch('/api/project-requirements',{method:'POST',body:upload});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Could not upload the requirements document.');
  return {fileKey:result.key,fileName:result.fileName,contentType:result.contentType};
}
async function deleteRequirementFile(key) {
  if(key&&!key.startsWith('data:'))await fetch(`/api/project-requirements?key=${encodeURIComponent(key)}`,{method:'DELETE'});
}
function projectForm(p={}) {
  if (!p.id && !canCreateWorkspaceProject()) return;
  const displayName=p.name&&p.code&&!String(p.name).toLowerCase().startsWith((p.code+' ').toLowerCase())?`${p.code} ${p.name}`:(p.name||'');
  const projectName=p.id?projectDisplayName({...p,name:displayName}):'';
  const body=`<div class="form-grid">
    <div class="field"><label>Project number</label><input name="code" required maxlength="64" value="${safe(p.code||'')}" placeholder="EXXX" /></div>
    <div class="field"><label>Project name</label><input name="name" required maxlength="180" value="${safe(projectName)}" placeholder="EXXX-X-XXX 出图二组" /></div>
    <div class="field"><label>Customer lead name</label><input name="customerLeadName" ${p.id?'':'required'} maxlength="120" value="${safe(p.customerLeadName||'')}" placeholder="Customer lead name" /></div>
    <div class="field"><label>出图软件</label><input name="software" maxlength="100" value="${safe(p.software||'')}" placeholder="例如 CAD" /></div>
    <div class="field"><label>CATIA版本</label><input name="catiaVersion" maxlength="80" value="${safe(p.catiaVersion||'')}" placeholder="例如 V5-6R2024" /></div>
    <div class="field"><label>Status</label><select name="status">${['On track','At risk','Delayed'].map(s=>`<option value="${s}" ${p.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
    ${p.id?`<div class="field project-deadline-field"><label>Deadline</label><div class="derived-value">${safe(displayDateTime(projectDeadline(p.id)||'—'))}</div><span class="person-email">Calculated automatically from the latest device return time.</span></div>`:''}
  </div>`;
  openModal(p.id?'Edit project':'Create project',body,p.id?'Save changes':'Create project',async f=>{
    const code=f.get('code').trim(),title=f.get('name').trim(),name=`${code} ${title}`.trim();
    const customerLeadName=String(f.get('customerLeadName')||'').trim();
    if(!code||!title){toast('Enter both a project number and a project name.');return false}
    if(!p.id&&!customerLeadName){toast('Enter the customer lead name.');return false}
    if(db.projects.some(x=>x.id!==p.id&&String(x.code||'').trim().toLowerCase()===code.toLowerCase())){toast('That project number is already in use.');return false}
    const data={...p,id:p.id||`pr${Date.now()}`,name,code,customerLeadName:customerLeadName||p.customerLeadName||'',software:String(f.get('software')||'').trim(),catiaVersion:String(f.get('catiaVersion')||'').trim(),status:f.get('status'),team:p.team||[]};delete data.due;
    if(p.id)db.projects[db.projects.findIndex(x=>x.id===p.id)]=data;else db.projects.unshift(data);
    return await persist();
  });
}
function projectRequirementsForm(p, options={}) {
  if(!p)return;
  const requirements=Array.isArray(p.technicalRequirements)?p.technicalRequirements:[];
  const additional=requirements.filter(item=>!REQUIRED_REQUIREMENT_SLOTS.some(slot=>slot.id===item.slot));
  const additionalGroups=new Map();
  for(const item of additional){
    const id=item.groupId||(item.slot&&item.slot.startsWith('additional')?'legacy-additional':'legacy-'+item.fileKey);
    if(!additionalGroups.has(id))additionalGroups.set(id,{id,explanation:item.explanation||'',items:[]});
    additionalGroups.get(id).items.push(item);
  }
  const fixedRows=REQUIRED_REQUIREMENT_SLOTS.map(slot=>requiredRequirementMarkup(slot,requirements.find(item=>item.slot===slot.id)||{})).join('');
  const additionalRows=[...additionalGroups.values()].map((group,index)=>requirementGroupMarkup(group,index)).join('');
  const pastedRequirementFiles=new Map(),previewUrls=new Map();
  const pastedFilesFor=key=>pastedRequirementFiles.get(key)||[];
  const body=`<div class="requirements-manager"><p class="requirement-note">${window.t('The five required-document slots can be left empty and filled later. Their descriptions are fixed.')}</p><p class="requirement-note">${window.t('Uploaded filenames do not need to match the names shown for each required slot.')}</p><p class="requirement-note">${window.t('Copy any local file, click its paste area, and press Ctrl+V. Images in optional prompts preview before saving.')}</p><div class="requirement-list required-requirement-list">${fixedRows}</div><section class="additional-requirements"><div class="panel-head"><div><h3>${window.t('Additional documents')}</h3><p>${window.t('Optional · add prompts with explanations and several documents each.')}</p></div></div><div class="requirement-list" id="additionalRequirementRows">${additionalRows}</div><div class="requirement-actions"><button type="button" class="btn btn-secondary btn-small" id="addProjectRequirement">＋ ${window.t('Add prompt')}</button></div></section></div>`;
  openModal(`${window.t('Technical requirements')} · ${safe(projectDisplayName(p))}`,body,'Save changes',async form=>{
    const fixedValues=[];
    for(const slot of REQUIRED_REQUIREMENT_SLOTS){
      const row=document.querySelector(`[data-required-slot="${slot.id}"]`);
      const file=pastedFilesFor(`fixed-${slot.id}`)[0]||null;
      const oldKey=row.querySelector('[name="requirementKey"]').value;
      if(file){const error=requirementFileError(file);if(error){toast(error);return false}}
      if(file||oldKey)fixedValues.push({slot,row,file,oldKey});
    }
    const nextRequirements=[],uploadedKeys=[];
    try {
      for(const {slot,row,file,oldKey} of fixedValues){
        let item;
        if(file){item=await uploadRequirementFile(file,slot.id);if(!item.fileKey.startsWith('data:'))uploadedKeys.push(item.fileKey)}
        else item={fileKey:oldKey,fileName:row.querySelector('[name="requirementName"]').value,contentType:row.querySelector('[name="requirementType"]').value};
        nextRequirements.push({...item,slot:slot.id,explanation:slot.fileName});
      }
      const additionalGroups=[...document.querySelectorAll('#additionalRequirementRows [data-requirement-group]')];
      for(const group of additionalGroups){
        const groupId=group.dataset.groupId;
        const explanation=group.querySelector('[name="requirementGroupExplanation"]').value.trim();
        const existing=[...group.querySelectorAll('[data-existing-requirement]')].map(row=>({fileKey:row.querySelector('[name="requirementKey"]').value,fileName:row.querySelector('[name="requirementName"]').value,contentType:row.querySelector('[name="requirementType"]').value}));
        const files=pastedFilesFor(`group-${groupId}`);
        if(!existing.length&&!files.length&&!explanation)continue;
        if(!explanation||(!existing.length&&!files.length)){toast('Give every prompt an explanation and at least one document.');return false}
        for(const item of existing)nextRequirements.push({...item,groupId,explanation});
        for(const file of files){
          const item=await uploadRequirementFile(file,'other');
          if(!item.fileKey.startsWith('data:'))uploadedKeys.push(item.fileKey);
          nextRequirements.push({...item,groupId,explanation});
        }
      }
      const current=byProject(p.id);
      if(!current){toast('Project not found.');return false}
      const previous=current.technicalRequirements||[];
      current.technicalRequirements=nextRequirements;
      const saved=await persist();
      if(!saved){for(const key of uploadedKeys)await deleteRequirementFile(key);return false}
      const retained=new Set(nextRequirements.map(item=>item.fileKey));
      for(const item of previous)if(item.fileKey&&!retained.has(item.fileKey))await deleteRequirementFile(item.fileKey);
      return true;
    } catch(error) {
      for(const key of uploadedKeys)await deleteRequirementFile(key);
      toast(error?.message||'Could not save project requirements.');
      return false;
    }
  },{fullscreenToggle:true,startFullscreen:options.startFullscreen===true});
  const form=document.getElementById('modalForm');
  const refreshPreview=key=>{
    const path=[...form.querySelectorAll('[data-requirement-path]')].find(item=>item.dataset.pasteKey===key);
    const preview=[...form.querySelectorAll('[data-requirement-preview]')].find(item=>item.dataset.requirementPreview===key);
    if(!preview)return;
    for(const url of previewUrls.get(key)||[])URL.revokeObjectURL(url);
    const urls=[];
    const pasted=pastedFilesFor(key);
    const isFixed=key.startsWith('fixed-');
    const existingPath=path?.dataset.existingPath||'';
    if(path)path.value=isFixed?(pasted[0]?.name||existingPath):[existingPath,...pasted.map(file=>file.name)].filter(Boolean).join(' · ');
    const fixedRemove=form.querySelector(`[data-remove-pasted-fixed="${key}"]`);
    if(fixedRemove)fixedRemove.hidden=!pasted.length;
    const existingRemove=isFixed?path?.closest('[data-required-slot]')?.querySelector('[data-remove-existing-required]'):null;
    if(existingRemove)existingRemove.hidden=!existingPath||pasted.length>0;
    preview.innerHTML=preview.dataset.requirementPreviewMode==='path'?'':pasted.map((file,index)=>{
      const remove=`<button type="button" data-remove-pasted-requirement data-paste-key="${safe(key)}" data-file-index="${index}" title="${window.t('Remove')} ${safe(file.name)}" aria-label="${window.t('Remove')} ${safe(file.name)}"></button>`;
      const image=REQUIREMENT_PREVIEW_IMAGE_TYPES.includes(file.type.toLowerCase());
      if(!image)return `<div class="requirement-pasted-file" title="${safe(file.name)}">${remove}</div>`;
      const url=URL.createObjectURL(file);urls.push(url);
      return `<div class="image-preview-item"><img src="${safe(url)}" alt="Preview of ${safe(file.name)}" />${remove}</div>`;
    }).join('');
    previewUrls.set(key,urls);
  };
  form.addEventListener('click',event=>{
    const removePasted=event.target.closest('[data-remove-pasted-requirement]');
    if(removePasted){
      const key=removePasted.dataset.pasteKey,index=Number(removePasted.dataset.fileIndex),files=[...pastedFilesFor(key)];
      files.splice(index,1);
      if(files.length)pastedRequirementFiles.set(key,files);else pastedRequirementFiles.delete(key);
      refreshPreview(key);
      return;
    }
    const removeFixed=event.target.closest('[data-remove-pasted-fixed]');
    if(removeFixed){pastedRequirementFiles.delete(removeFixed.dataset.removePastedFixed);refreshPreview(removeFixed.dataset.removePastedFixed);return}
    const removeExisting=event.target.closest('[data-remove-existing-required]');
    if(removeExisting){
      const row=removeExisting.closest('[data-required-slot]');
      row.querySelector('[name="requirementKey"]').value='';row.querySelector('[name="requirementName"]').value='';row.querySelector('[name="requirementType"]').value='';
      row.querySelector('.requirement-file-link')?.remove();
      const path=row.querySelector('[data-requirement-path]');path.dataset.existingPath='';
      const status=row.querySelector('[data-requirement-status]');status.textContent=window.t('Required');status.classList.remove('on-track');status.classList.add('at-risk');
      refreshPreview(path.dataset.pasteKey);
    }
  });
  form.addEventListener('paste',event=>{
    const zone=event.target.closest('[data-requirement-paste]');
    if(!zone)return;
    event.preventDefault();
    const files=clipboardRequirementFiles(event);
    if(!files.length){toast(window.t('Copy any file, then paste it here.'));return}
    const key=zone.dataset.requirementPaste;
    const isFixed=key.startsWith('fixed-');
    if(isFixed&&files.length!==1){toast(window.t('Paste one file into each required document slot.'));return}
    const slot=isFixed?key.slice('fixed-'.length):'other';
    for(const file of files){const error=requirementFileError(file,slot);if(error){toast(window.t(error));return}}
    zone.textContent='';
    const current=pastedFilesFor(key);
    pastedRequirementFiles.set(key,isFixed?files:[...current,...files]);
    refreshPreview(key);
  });
  form.querySelectorAll('[data-requirement-paste]').forEach(zone=>refreshPreview(zone.dataset.requirementPaste));
}
function requirementAssetUrl(item){const key=String(item.fileKey||'');return key.startsWith('data:')?key:`/api/project-requirements?key=${encodeURIComponent(key)}`}
function projectInfoViewer(p){
  if(!p)return;
  const requirements=Array.isArray(p.technicalRequirements)?p.technicalRequirements:[];
  const uploaded=requirements.filter(item=>item.fileKey);
  const missing=REQUIRED_REQUIREMENT_SLOTS.filter(slot=>!uploaded.some(item=>item.slot===slot.id));
  const fileType=item=>String(item.fileName||'').split('.').pop()?.toLowerCase()||'file';
  const isImage=item=>String(item.contentType||'').startsWith('image/')||['jpg','jpeg','png','webp'].includes(fileType(item));
  const requiredItems=REQUIRED_REQUIREMENT_SLOTS.map(slot=>uploaded.find(item=>item.slot===slot.id)).filter(Boolean);
  const promptGroups=new Map();
  for(const item of uploaded){
    if(REQUIRED_REQUIREMENT_SLOTS.some(slot=>slot.id===item.slot))continue;
    const id=item.groupId||(item.slot&&item.slot.startsWith('additional')?'legacy-additional':'legacy-'+item.fileKey);
    if(!promptGroups.has(id))promptGroups.set(id,{explanation:item.explanation||'',items:[]});
    promptGroups.get(id).items.push(item);
  }
  const renderRequirementCard=item=>{
    const name=item.fileName||window.t('Requirement document'),url=requirementAssetUrl(item);
    if(isImage(item))return `<article class="requirement-view-card"><a href="${safe(url)}" target="_blank" rel="noreferrer"><img class="requirement-image" src="${safe(url)}" alt="${safe(name)}" /></a></article>`;
    const type=fileType(item).toUpperCase();
    return `<article class="requirement-view-card"><div class="requirement-document"><span class="requirement-file-icon" data-kind="${safe(fileType(item))}" aria-hidden="true">${safe(type)}</span><div class="requirement-document-name"><strong>${safe(name)}</strong><a class="btn btn-secondary btn-small requirement-download-button" href="${safe(url)}" download="${safe(name)}">${window.t('Download')}</a></div></div></article>`;
  };
  const configurationMarkup=requiredItems.length?`<section class="requirements-viewer-section"><h3>${window.t('Required configuration documents')}</h3><div class="requirements-viewer-grid">${requiredItems.map(renderRequirementCard).join('')}</div></section>`:'';
  const promptMarkup=[...promptGroups.values()].map((prompt,index)=>`<section class="requirements-viewer-section"><div class="requirement-viewer-group"><h4>${window.t('Prompt')} ${index+1}</h4>${prompt.explanation?`<p>${safe(window.t(prompt.explanation))}</p>`:''}<div class="requirements-viewer-grid">${prompt.items.map(renderRequirementCard).join('')}</div></div></section>`).join('');
  const missingMarkup=missing.length?`<section class="requirements-viewer-section"><h3>${window.t('Required documents still needed')}</h3><div class="requirements-viewer-grid">${missing.map(slot=>`<div class="requirement-view-missing"><strong>${safe(slot.fileName)}</strong><span>${safe(window.t(slot.description))} · ${window.t('Not uploaded')}</span></div>`).join('')}</div></section>`:'';
  const requirementsBody=`${configurationMarkup}${missingMarkup}${promptMarkup}${!uploaded.length?`<div class="requirements-viewer-empty">${window.t('No requirements documents have been uploaded yet.')}</div>`:''}`;
  const notesBody=window.projectNotesViewerMarkup?window.projectNotesViewerMarkup(p):'';
  const root=document.getElementById('modalRoot');
  root.innerHTML=`<div class="requirements-viewer-backdrop is-fullscreen" id="projectInfoBackdrop"><section class="requirements-viewer is-fullscreen" id="projectInfoViewer" role="dialog" aria-modal="true" aria-label="${window.t('Project information')}"><header class="requirements-viewer-head"><div><h2>${safe(projectDisplayName(p))}</h2></div><div class="requirements-viewer-actions"><button type="button" class="btn btn-secondary" id="editProjectInfo" ${storageUnavailable?'disabled':''}>${window.t('Edit')}</button><button type="button" class="btn btn-secondary" id="toggleProjectInfoFullscreen">${window.t('Exit full screen')}</button><button type="button" class="btn btn-secondary" id="closeProjectInfo">${window.t('Close')}</button></div></header><nav class="project-info-tabs" role="tablist"><button type="button" class="project-info-tab is-active" id="projectInfoTabRequirements" role="tab" aria-selected="true" aria-controls="projectInfoPanelRequirements">${window.t('Technical requirements')}</button><button type="button" class="project-info-tab" id="projectInfoTabNotes" role="tab" aria-selected="false" aria-controls="projectInfoPanelNotes">${window.t('Project diary')}</button></nav><main class="requirements-viewer-body"><section id="projectInfoPanelRequirements" role="tabpanel" aria-labelledby="projectInfoTabRequirements">${requirementsBody}</section><section id="projectInfoPanelNotes" role="tabpanel" aria-labelledby="projectInfoTabNotes" hidden>${notesBody}</section></main></section></div>`;
  const viewer=document.getElementById('projectInfoViewer'),backdrop=document.getElementById('projectInfoBackdrop'),fullscreenButton=document.getElementById('toggleProjectInfoFullscreen');
  let activeTab='requirements';
  const setViewerFullscreen=full=>{viewer.classList.toggle('is-fullscreen',full);viewer.classList.toggle('is-windowed',!full);backdrop.classList.toggle('is-fullscreen',full);backdrop.classList.toggle('is-windowed',!full);fullscreenButton.textContent=window.t(full?'Exit full screen':'Full screen')};
  const close=()=>{root.innerHTML='';document.removeEventListener('keydown',onViewerKey)};
  const onViewerKey=event=>{if(event.key==='Escape'){if(viewer.classList.contains('is-fullscreen'))setViewerFullscreen(false);else close()}};
  const switchTab=tab=>{activeTab=tab;const requirementsActive=tab==='requirements';document.getElementById('projectInfoTabRequirements').classList.toggle('is-active',requirementsActive);document.getElementById('projectInfoTabRequirements').setAttribute('aria-selected',String(requirementsActive));document.getElementById('projectInfoPanelRequirements').hidden=!requirementsActive;document.getElementById('projectInfoTabNotes').classList.toggle('is-active',!requirementsActive);document.getElementById('projectInfoTabNotes').setAttribute('aria-selected',String(!requirementsActive));document.getElementById('projectInfoPanelNotes').hidden=requirementsActive};
  document.getElementById('projectInfoTabRequirements').addEventListener('click',()=>switchTab('requirements'));
  document.getElementById('projectInfoTabNotes').addEventListener('click',()=>switchTab('notes'));
  document.getElementById('closeProjectInfo').addEventListener('click',close);
  document.getElementById('editProjectInfo').addEventListener('click',()=>{const startFullscreen=viewer.classList.contains('is-fullscreen');close();if(activeTab==='requirements')projectRequirementsForm(p,{startFullscreen});else projectNotesForm(p,{startFullscreen})});
  backdrop.addEventListener('click',event=>{if(event.target===backdrop)close()});
  fullscreenButton.addEventListener('click',()=>setViewerFullscreen(!viewer.classList.contains('is-fullscreen')));
  document.addEventListener('keydown',onViewerKey);
}
