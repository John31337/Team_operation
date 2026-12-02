let adminSettings={departments:['Engineering','Design','Delivery','Operations'],projectNoteFields:[]};
let adminUsers=[];

const adminRequest=async(url,options={})=>{
  const response=await fetch(url,{...options,headers:{...(options.body?{'content-type':'application/json'}:{}),...(options.headers||{})}});
  const body=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(body?.error||`请求失败（HTTP ${response.status}）。`);
  if(!body)throw new Error('服务返回了无法识别的数据。');
  return body;
};

async function loadAdmin(){
  if(userRole!=='admin')return;
  try{
    const subtitle=document.querySelector('#view-admin .page-head .subtitle');
    if(subtitle)subtitle.textContent='管理账户、人员、部门、项目日志输入项和专用软件下载。';
    const settings=await adminRequest('/api/admin/settings');
    const loadedSettings=settings.settings||{};
    adminSettings={...loadedSettings,projectNoteFields:(loadedSettings.projectNoteFields||[]).map(field=>{const legacyDropdown=field.type==='select',type=legacyDropdown?'image':['number','date'].includes(field.type)?'text':field.type,options=legacyDropdown?(field.options||[]).map(option=>String(option).includes('|')?String(option):`${option}|`):(field.options||[]);return {...field,type,options}})};
    const peopleSection=document.getElementById('adminPeopleSection');
    const users=await adminRequest('/api/admin/users');adminUsers=users.users;peopleSection?.classList.remove('hidden');
    await loadWorkspace();renderAdminUsers();
    workspaceSettings={...workspaceSettings,projectNoteFields:adminSettings.projectNoteFields};
    renderAdminSettings();
  }catch(error){toast(error.message)}
}

function linkedPersonForAccount(accountId){return db.people.find(person=>person.accountId===accountId)||db.people.find(person=>String(person.employeeId||'').trim().toLowerCase()===String(accountId||'').trim().toLowerCase())}
function accountCreatedAtLabel(value){if(!value)return '—';const date=new Date(value);if(Number.isNaN(date.getTime()))return String(value);return date.toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).replaceAll('/','-')}

function imageOptionParts(value=''){
  const entry=String(value),separator=entry.indexOf('|');
  return separator<0?{label:entry.trim(),url:''}:{label:entry.slice(0,separator).trim(),url:entry.slice(separator+1).trim()};
}
function imageOptionMarkup(value=''){
  const {label,url}=imageOptionParts(value),preview=url?(window.projectNoteImageUrl?window.projectNoteImageUrl(url):url):'';
  return `<div class="note-image-item" data-image-option-row><label>选项名称<input data-image-option-name maxlength="80" value="${safe(label)}" placeholder="例如：仅三视图" /></label><input type="hidden" data-image-option-url value="${safe(url)}" /><div class="note-image-paste-zone" contenteditable="true" data-image-option-paste data-placeholder="可选：粘贴图片（Ctrl+V）" aria-label="可选粘贴选项图片"></div><div class="note-image-preview ${preview?'':'hidden'}" data-image-option-preview>${preview?`<img src="${safe(preview)}" alt="${safe(label)}" />`:''}</div><button type="button" class="btn btn-secondary btn-small" data-remove-image-option>删除此项</button></div>`;
}
function imageOptionsEditorMarkup(field){
  const values=field.options||[],items=values.map(imageOptionMarkup).join('');
  return `<div class="note-image-config"><div class="note-image-config-head"><div><strong>下拉框选项</strong><span>填写选项名称；图片可选。没有图片时该选项按文字显示。</span></div><button type="button" class="btn btn-secondary btn-small" data-add-image-option>＋ 添加选项</button></div><div class="note-image-items" data-image-options>${items}</div></div>`;
}
function refreshImageOptionRow(row){
  const url=row.querySelector('[data-image-option-url]').value.trim(),label=row.querySelector('[data-image-option-name]').value.trim(),preview=row.querySelector('[data-image-option-preview]'),src=url?(window.projectNoteImageUrl?window.projectNoteImageUrl(url):url):'';
  preview.innerHTML=src?`<img src="${safe(src)}" alt="${safe(label)}" />`:'';preview.classList.toggle('hidden',!src);
}
function refreshImageDefaultChoices(fieldRow){
  const select=fieldRow.querySelector('[data-note-default]');if(!select)return;
  const current=select.value,labels=[...fieldRow.querySelectorAll('[data-image-option-name]')].map(input=>input.value.trim()).filter(Boolean);
  select.innerHTML=`<option value="">不设置默认值</option>${labels.map(label=>`<option value="${safe(label)}">${safe(label)}</option>`).join('')}`;
  select.value=labels.includes(current)?current:'';
}
async function uploadImageDropdownOption(file){
  if(file.size>2*1024*1024)throw new Error('图片不能超过 2 MB。');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('请选择 JPG、PNG 或 WebP 图片。');
  if(!sharedMode)return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
  const form=new FormData();form.append('file',file);const response=await fetch('/api/project-note-images',{method:'POST',body:form}),result=await response.json();
  if(!response.ok)throw new Error(result.error||'图片上传失败。');return result.key;
}
function imageDefaultMarkup(field){
  const labels=(field.options||[]).map(imageOptionParts).map(item=>item.label).filter(Boolean),value=String(field.defaultValue||'');
  return `<label class="note-default">默认值<select data-note-default><option value="">不设置默认值</option>${labels.map(label=>`<option value="${safe(label)}" ${label===value?'selected':''}>${safe(label)}</option>`).join('')}</select></label>`;
}

function renderAdminUsers(){
  if(userRole!=='admin')return;
  const root=document.getElementById('adminUserRows');if(!root)return;
  root.innerHTML=window.paginateList('adminUsers',adminUsers,user=>{
    const person=linkedPersonForAccount(user.id),avatarPerson=person||{employeeId:user.id,name:user.id};
    const departments=[...adminSettings.departments];
    if(person?.department&&!departments.includes(person.department))departments.push(person.department);
    const departmentControl=person?`<select data-user-department="${safe(user.id)}" data-i18n-preserve>${departments.map(name=>`<option value="${safe(name)}" ${person.department===name?'selected':''}>${safe(name)}</option>`).join('')}</select>`:'—';
    const statusControl = user.role==='admin'
      ? (user.status==='disabled'?'禁止':'激活')
      : `<select data-user-status="${safe(user.id)}" aria-label="账户状态">${user.status?'':'<option value="" selected disabled>—</option>'}<option value="active" ${user.status==='active'?'selected':''}>激活</option><option value="disabled" ${user.status==='disabled'?'selected':''}>禁止</option></select>`;
    return `<tr><td><div class="admin-user-cell">${avatarMarkup(avatarPerson,'mini-avatar admin-user-avatar')}<span>${safe(user.id)}</span>${person?`<button type="button" class="icon-only admin-user-edit" data-edit-person="${safe(person.id)}" aria-label="编辑资料" title="编辑资料"></button>`:''}</div></td><td><select data-user-role="${safe(user.id)}"><option value="user" ${user.role==='user'?'selected':''}>设计师</option><option value="head" ${user.role==='head'?'selected':''}>队长</option><option value="admin" ${user.role==='admin'?'selected':''}>管理员</option></select></td><td>${statusControl}</td><td>${departmentControl}</td><td>${safe(accountCreatedAtLabel(user.createdAt))}</td><td><div class="row-actions"><button type="button" class="icon-only" data-reset-user="${safe(user.id)}" aria-label="重置密码" title="重置密码"></button><button type="button" class="icon-only" data-delete-user="${safe(user.id)}" aria-label="删除账号" title="删除账号"></button></div></td></tr>`
  },'<tr><td colspan="6" class="empty">暂无账号。</td></tr>');
}
window.renderAdminUsers=renderAdminUsers;

function renderAdminSettings(){
  const departments=document.getElementById('departmentRows'),fields=document.getElementById('projectNoteFieldRows');if(!departments||!fields)return;
  departments.innerHTML=adminSettings.departments.map((name,index)=>`<span class="admin-chip"><span data-i18n-preserve>${safe(name)}</span><button type="button" data-remove-department="${index}" aria-label="删除部门" title="删除部门"><svg class="action-icon" data-svg-icon="trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7h15M9 7V4.5h6V7M7 7l.8 13h8.4L17 7M10 10.5v6M14 10.5v6" /></svg></button></span>`).join('');
  fields.innerHTML=adminSettings.projectNoteFields.map((field,index)=>{
    const dropdown=field.type==='image';
    const options=dropdown?imageOptionsEditorMarkup(field):'';
    const defaultInput=dropdown?imageDefaultMarkup(field):field.type==='textarea'?`<label class="note-default">默认值<textarea data-note-default maxlength="4000" rows="3">${safe(field.defaultValue||'')}</textarea></label>`:`<label class="note-default">默认值<input data-note-default value="${safe(field.defaultValue||'')}" maxlength="1000" /></label>`;
    return `<div class="admin-field-row ${dropdown?'admin-image-field-row':''}" data-field-index="${index}"><label>输入项名称<input data-note-label value="${safe(field.label)}" maxlength="100" required /></label><label>输入类型<select data-note-type><option value="text" ${field.type==='text'?'selected':''}>单行文本</option><option value="textarea" ${field.type==='textarea'?'selected':''}>多行文本</option><option value="image" ${dropdown?'selected':''}>下拉框</option></select></label>${options}${defaultInput}<button type="button" class="btn btn-secondary btn-small" data-remove-note-field="${index}">删除输入项</button></div>`;
  }).join('')||'<p class="empty">尚未设置项目日志输入项。请至少添加一项。</p>';
}

function collectNoteFields(){
  return [...document.querySelectorAll('.admin-field-row')].map((row,index)=>{
    const prior=adminSettings.projectNoteFields[Number(row.dataset.fieldIndex)]||{};
    const label=row.querySelector('[data-note-label]').value.trim(),type=row.querySelector('[data-note-type]').value;
    const imageRows=[...row.querySelectorAll('[data-image-option-row]')];
    let options=[];
    if(type==='image')options=imageRows.map(item=>`${item.querySelector('[data-image-option-name]').value.trim()}|${item.querySelector('[data-image-option-url]').value.trim()}`).filter(item=>item!=='|');
    return {key:prior.key||`field_${Date.now()}_${Math.random().toString(36).slice(2,8)}_${index}`,label,type,defaultValue:row.querySelector('[data-note-default]')?.value.trim()||'',options};
  });
}

async function saveAdminConfiguration(){
  if(userRole!=='admin')return;
  const settings={departments:adminSettings.departments,projectNoteFields:collectNoteFields()};
  for(const field of settings.projectNoteFields.filter(item=>item.type==='image')){
    const items=field.options.map(imageOptionParts);
    if(!items.length||items.some(item=>!item.label)){toast(`请为下拉框“${field.label}”的每个选项填写名称。`);return}
    if(items.length>30){toast(`下拉框“${field.label}”最多添加30个选项。`);return}
    if(items.some(item=>item.url&&!(/^(project-note-images\/|data:image\/(jpeg|png|webp);base64,)/i.test(item.url)))){toast(`下拉框“${field.label}”包含无效图片，请重新粘贴。`);return}
    if(new Set(items.map(item=>item.label.toLowerCase())).size!==items.length){toast(`下拉框“${field.label}”的选项名称不能重复。`);return}
    if(field.defaultValue&&!items.some(item=>item.label===field.defaultValue)){toast(`下拉框“${field.label}”的默认值必须选择一个已有选项。`);return}
  }
  try{await adminRequest('/api/admin/settings',{method:'PUT',body:JSON.stringify(settings)});adminSettings=settings;workspaceSettings=settings;renderAdminSettings();render();toast('工作区设置已保存。')}
  catch(error){toast(error.message)}
}

async function persistDepartmentList(previousDepartments){
  const settings={departments:[...adminSettings.departments],projectNoteFields:collectNoteFields()};
  try{
    const result=await adminRequest('/api/admin/settings',{method:'PUT',body:JSON.stringify(settings)});
    const saved=result.settings||settings;
    adminSettings={...adminSettings,...saved};
    workspaceSettings={...workspaceSettings,...saved};
    renderAdminSettings();
    renderAdminUsers();
    render();
    toast('部门已保存。');
    return true;
  }catch(error){
    adminSettings.departments=previousDepartments;
    renderAdminSettings();
    toast(error.message);
    return false;
  }
}

document.getElementById('adminUserForm')?.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget;
  try{await adminRequest('/api/admin/users',{method:'POST',body:JSON.stringify({id:form.elements.id.value.trim(),password:form.elements.password.value,role:form.elements.role.value})});form.reset();const result=await adminRequest('/api/admin/users');adminUsers=result.users;await loadWorkspace();renderAdminUsers();toast('账号已创建，并已添加到人员资料。')}
  catch(error){toast(error.message)}
});

document.getElementById('departmentForm')?.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget,name=form.elements.department.value.trim();
  if(!name)return;
  if(adminSettings.departments.some(x=>x.toLowerCase()===name.toLowerCase())){toast('该部门已存在。');return}
  const previousDepartments=[...adminSettings.departments];
  adminSettings.departments.push(name);
  if(await persistDepartmentList(previousDepartments))form.reset();
});

document.getElementById('projectNoteFieldRows')?.addEventListener('change',event=>{
  const type=event.target.closest('[data-note-type]');if(type){adminSettings.projectNoteFields=collectNoteFields();renderAdminSettings()}
});
document.getElementById('projectNoteFieldRows')?.addEventListener('input',event=>{
  const row=event.target.closest('[data-image-option-row]');if(!row)return;
  if(event.target.matches('[data-image-option-url]'))refreshImageOptionRow(row);
  if(event.target.matches('[data-image-option-name]'))refreshImageDefaultChoices(row.closest('.admin-field-row'));
});
document.getElementById('projectNoteFieldRows')?.addEventListener('paste',async event=>{
  const zone=event.target.closest('[data-image-option-paste]');if(!zone)return;
  event.preventDefault();
  const items=[...(event.clipboardData?.items||[])],source=items.find(item=>item.kind==='file'&&item.type.startsWith('image/'))?.getAsFile()||[...(event.clipboardData?.files||[])].find(file=>file.type.startsWith('image/'));
  if(!source){toast('请先复制一张 JPG、PNG 或 WebP 图片，再粘贴到此处。');return}
  const row=zone.closest('[data-image-option-row]');if(!row)return;
  try{row.querySelector('[data-image-option-url]').value=await uploadImageDropdownOption(source);refreshImageOptionRow(row);zone.textContent='';toast('图片选项已添加。')}
  catch(error){toast(error.message||'图片上传失败。')}
});
document.getElementById('adminNav')?.addEventListener('click',loadAdmin);
document.getElementById('addNoteField')?.addEventListener('click',()=>{
  adminSettings.projectNoteFields=collectNoteFields();adminSettings.projectNoteFields.push({key:`field_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,label:'新输入项',type:'text',defaultValue:'',options:[]});renderAdminSettings();
});
document.getElementById('saveAdminSettings')?.addEventListener('click',saveAdminConfiguration);
document.getElementById('departmentRows')?.addEventListener('click',async event=>{
  const button=event.target.closest('[data-remove-department]');if(!button)return;
  if(adminSettings.departments.length<=1){toast('至少保留一个部门。');return}
  const index=Number(button.dataset.removeDepartment),department=adminSettings.departments[index],linkedPeople=db.people.filter(person=>String(person.department||'')===department);
  if(linkedPeople.length){toast(`无法删除部门“${department}”：仍有${linkedPeople.length}名人员属于该部门。请先修改这些人员的部门。`);return}
  const previousDepartments=[...adminSettings.departments];
  adminSettings.departments.splice(index,1);
  await persistDepartmentList(previousDepartments);
});
document.getElementById('projectNoteFieldRows')?.addEventListener('click',event=>{
  const addImage=event.target.closest('[data-add-image-option]');
  if(addImage){const fieldRow=addImage.closest('.admin-field-row'),items=fieldRow.querySelector('[data-image-options]');items.insertAdjacentHTML('beforeend',imageOptionMarkup(''));refreshImageDefaultChoices(fieldRow);return}
  const removeImage=event.target.closest('[data-remove-image-option]');if(removeImage){const fieldRow=removeImage.closest('.admin-field-row');removeImage.closest('[data-image-option-row]').remove();refreshImageDefaultChoices(fieldRow);return}
  const button=event.target.closest('[data-remove-note-field]');if(!button)return;
  adminSettings.projectNoteFields=collectNoteFields();const index=Number(button.dataset.removeNoteField),field=adminSettings.projectNoteFields[index];
  const linkedProjects=db.projects.filter(project=>String(project.projectNotes?.[field?.key]??'').trim()!=='');
  if(linkedProjects.length){toast(`无法删除输入项“${field.label}”：仍有${linkedProjects.length}个项目保存了该项内容。请先清除相关项目日志。`);return}
  adminSettings.projectNoteFields.splice(index,1);renderAdminSettings();
});
document.getElementById('adminUserRows')?.addEventListener('change',async event=>{
  const statusSelect=event.target.closest('[data-user-status]');
  if(statusSelect){
    const user=adminUsers.find(item=>item.id===statusSelect.dataset.userStatus);
    if(!user)return;
    if(!user.status){
      statusSelect.value='';
      toast('当前服务尚未加载账户状态功能，请重启本地服务后刷新页面。');
      return;
    }
    statusSelect.disabled=true;
    try{
      const result=await adminRequest(`/api/admin/users/${encodeURIComponent(user.id)}/status`,{method:'PUT',body:JSON.stringify({status:statusSelect.value})});
      user.status=result.status;
      toast('账户状态已更新。');
    }catch(error){
      statusSelect.value=user.status;
      toast(error.message);
    }finally{
      statusSelect.disabled=false;
    }
    return;
  }
  const roleSelect=event.target.closest('[data-user-role]'),departmentSelect=event.target.closest('[data-user-department]');
  if(roleSelect){
    try{await adminRequest(`/api/admin/users/${encodeURIComponent(roleSelect.dataset.userRole)}/role`,{method:'PUT',body:JSON.stringify({role:roleSelect.value})});const result=await adminRequest('/api/admin/users');adminUsers=result.users;await loadWorkspace();renderAdminUsers();toast('账户权限已更新。')}
    catch(error){toast(error.message);loadAdmin()}
    return;
  }
  if(departmentSelect){
    const person=linkedPersonForAccount(departmentSelect.dataset.userDepartment);
    if(!person){toast('找不到对应人员资料。');await loadAdmin();return}
    person.department=departmentSelect.value;
    const saved=await persist();
    renderAdminUsers();
    if(saved)toast('人员部门已更新。');
  }
});
document.getElementById('adminUserRows')?.addEventListener('click',async event=>{
  const reset=event.target.closest('[data-reset-user]'),remove=event.target.closest('[data-delete-user]');
  if(reset){const password=prompt(`请输入账号“${reset.dataset.resetUser}”的新密码（至少 6 位）：`);if(password===null)return;try{await adminRequest(`/api/admin/users/${encodeURIComponent(reset.dataset.resetUser)}/password`,{method:'PUT',body:JSON.stringify({password})});toast('密码已重置。')}catch(error){toast(error.message)}}
  if(remove&&confirm(`确定删除账号“${remove.dataset.deleteUser}”吗？系统会先检查关联的任务、项目和设备；存在关联时将阻止删除。`)){try{await adminRequest(`/api/admin/users/${encodeURIComponent(remove.dataset.deleteUser)}`,{method:'DELETE'});adminUsers=adminUsers.filter(user=>user.id!==remove.dataset.deleteUser);renderAdminUsers();await loadWorkspace();toast('账号及关联人员记录已删除。')}catch(error){toast(error.message)}}
});
