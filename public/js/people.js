async function resizeClipboardAvatar(source) {
  try {
    const bitmap=await createImageBitmap(source),scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Could not resize avatar.')),'image/jpeg',0.84));
    return new File([blob],`pasted-avatar-${Date.now()}.jpg`,{type:'image/jpeg',lastModified:Date.now()});
  } catch { return source; }
}
function clipboardAvatarSource(event) {
  const item=[...(event.clipboardData?.items||[])].find(entry=>entry.kind==='file'&&entry.type.startsWith('image/'));
  const source=item?.getAsFile();
  return source&&['image/jpeg','image/png','image/webp'].includes(source.type)?source:null;
}
function personForm(person={}) {
  if(userRole!=='admin'){toast('需要管理员权限。');return}
  if(!person.id){toast('请从管理页账号列表中选择人员。');return}
  const photo=person.avatarKey?(person.avatarKey.startsWith('data:')?person.avatarKey:`/api/avatar?key=${encodeURIComponent(person.avatarKey)}`):'';
  const body=`<div class="form-grid">
    <div class="field"><label>账号ID</label><input name="employeeId" required minlength="2" maxlength="64" value="${safe(person.employeeId||'')}" pattern="[A-Za-z0-9._-]{2,64}" /></div>
    <div class="field full"><label>头像</label><input name="avatarKey" type="hidden" value="${safe(person.avatarKey||'')}" /><div class="image-paste-zone avatar-paste-zone" contenteditable="true" data-avatar-paste data-placeholder="单击此处，然后粘贴头像（Ctrl+V）" aria-label="粘贴头像"></div><div class="avatar-paste-preview-wrap"><img id="personAvatarPreview" src="${safe(photo)}" alt="头像预览" class="${photo?'':'hidden'}" /><button type="button" id="removePersonAvatar" class="requirement-remove-pasted ${photo?'':'hidden'}" aria-label="移除头像"><svg class="action-icon" data-svg-icon="close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div><span class="person-email">支持 JPG、PNG、WebP，最大 2 MB。单击上方区域后按 Ctrl+V 粘贴。</span></div>
  </div>`;
  let pendingAvatarFile=null,avatarPreviewUrl='';
  openModal('编辑人员资料',body,'保存修改',async form=>{
    let employeeId=form.get('employeeId').trim();
    if(!/^[A-Za-z0-9._-]{2,64}$/.test(employeeId)){toast('账号ID须为2至64位字母、数字、点、下划线或连字符。');return false}
    if(db.people.some(item=>item.id!==person.id&&String(item.employeeId||'').trim().toLowerCase()===employeeId.toLowerCase())){toast('该人员ID已存在。');return false}
    const file=pendingAvatarFile;let avatarKey=form.get('avatarKey')||'';
    if(file&&file.size){
      if(file.size>2*1024*1024){toast('头像不能超过 2 MB。');return false}
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)){toast('请选择 JPG、PNG 或 WebP 图片。');return false}
      if(sharedMode){const upload=new FormData();upload.append('file',file);const response=await fetch('/api/avatar',{method:'POST',body:upload});const result=await response.json();if(!response.ok){toast(result.error||'头像上传失败。');return false}avatarKey=result.key}
      else avatarKey=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
    }
    const oldAccountId=person.accountId||person.employeeId;
    if(employeeId!==oldAccountId){
      try{
        const result=await adminRequest(`/api/admin/users/${encodeURIComponent(oldAccountId)}/id`,{method:'PUT',body:JSON.stringify({id:employeeId})});
        employeeId=result.id||employeeId;
        if(employeeId!==oldAccountId){await loadWorkspace();const users=await adminRequest('/api/admin/users');adminUsers=users.users;person=db.people.find(item=>item.id===person.id)||person}
      }catch(error){if(sharedMode&&avatarKey&&avatarKey!==person.avatarKey&&!avatarKey.startsWith('data:'))fetch(`/api/avatar?key=${encodeURIComponent(avatarKey)}`,{method:'DELETE'});toast(error.message||'账号ID更新失败。');return false}
    }
    const index=db.people.findIndex(item=>item.id===person.id);if(index<0){toast('找不到对应人员记录。');return false}
    db.people[index]={...person,accountId:employeeId,employeeId,name:person.name===String(person.employeeId||'')?employeeId:(person.name||employeeId),avatarKey};
    const saved=await persist();
    if(!saved){if(sharedMode&&avatarKey&&avatarKey!==person.avatarKey&&!avatarKey.startsWith('data:'))fetch(`/api/avatar?key=${encodeURIComponent(avatarKey)}`,{method:'DELETE'});return false}
    if(sharedMode&&person.avatarKey&&person.avatarKey!==avatarKey&&!person.avatarKey.startsWith('data:'))fetch(`/api/avatar?key=${encodeURIComponent(person.avatarKey)}`,{method:'DELETE'});
    const users=await adminRequest('/api/admin/users');adminUsers=users.users;renderAdminUsers();if(avatarPreviewUrl)URL.revokeObjectURL(avatarPreviewUrl);return true;
  });
  const pasteZone=document.querySelector('#modalForm [data-avatar-paste]'),preview=document.getElementById('personAvatarPreview'),removeButton=document.getElementById('removePersonAvatar');
  removeButton.addEventListener('click',()=>{pendingAvatarFile=null;formAvatarKey().value='';if(avatarPreviewUrl)URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl='';preview.removeAttribute('src');preview.classList.add('hidden');removeButton.classList.add('hidden');pasteZone.textContent=''});
  pasteZone.addEventListener('paste',async event=>{
    const source=clipboardAvatarSource(event);event.preventDefault();
    if(!source){toast('请先复制 JPG、PNG 或 WebP 图片，再粘贴到此处。');return}
    const file=await resizeClipboardAvatar(source);
    if(file.size>2*1024*1024){toast('头像不能超过 2 MB。');return}
    pendingAvatarFile=file;if(avatarPreviewUrl)URL.revokeObjectURL(avatarPreviewUrl);avatarPreviewUrl=URL.createObjectURL(file);
    preview.src=avatarPreviewUrl;preview.classList.remove('hidden');removeButton.classList.remove('hidden');pasteZone.textContent='';
  });
  function formAvatarKey(){return document.querySelector('#modalForm [name="avatarKey"]')}
}
