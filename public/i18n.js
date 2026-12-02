(() => {
  const translations = {
    'Workspace': '工作区',
    'Sample operations team': '示例运营团队',
    'Sample operations team⌄': '示例运营团队⌄',
    'Project administrator': '项目管理员',
    'Overview': '概览',
    'Projects': '项目',
    'Devices': '设备',
    'People': '人员',
    'Statistics': '统计',
    'Reports': '统计',
    'Unit update statistics': '单元更新统计',
    'Summarize recorded unit updates by project, date, or staff member and date.': '按项目、日期或工作人员和日期汇总单元更新记录。',
    'From': '开始日期',
    'To': '结束日期',
    'By project': '按项目',
    'By date': '按日期',
    'By staff & date': '按工作人员和日期',
    'Data batches': '数据批次',
    'Received or updated data groups': '接收或更新的数据批次',
    'Units counted': '统计单元数',
    'Unit records included in the report': '纳入统计的单元记录',
    'Sheets counted': '统计张数',
    'Sheet counts in those units': '这些单元对应的图纸张数',
    'Date': '日期',
    'Staff member': '工作人员',
    'Assigned unit updates': '负责更新单元数',
    'Allocated sheets': '分配张数',
    'No statistics match these filters.': '没有符合筛选条件的统计数据。',
    'Devices with update history use each batch received date; otherwise, current units use the latest data received date. Shared sheets are split equally in the staff view.': '有更新记录的设备按每批数据接收日期统计；没有更新记录的设备按当前单元和最近数据接收日期统计。工作人员视图中的多人负责图纸按人数均分。',

    'Operations': '运营',
    'Search projects, devices, or people': '搜索项目、设备或人员',
    'Open navigation': '打开导航',
    'Help': '帮助',
    'Workspace unavailable': '工作区不可用',
    'Local workspace': '本地工作区',
    'Changes saved on this computer': '更改已保存到此电脑',
    'Team workspace': '团队工作区',
    'Sample data · local preview': '示例数据 · 本地预览',
    'Shared team workspace': '共享团队工作区',
    'Shared storage unavailable': '共享存储不可用',
    'Shared storage unavailable': '共享存储不可用',
    'Your team at a glance': '团队概览',
    'Track delivery, balance unit workloads, and keep device assignments current.': '跟踪交付进度、平衡单元工作量并及时更新设备分配。',
    '＋ New project': '＋ 新建项目',
    'Ongoing projects': '正在进行的项目',
    'No ongoing projects.': '目前没有正在进行的项目。',
    'View all projects': '查看全部项目',
    'Current team workload': '工作人员当前工作负荷',
    'Active projects': '进行中的项目',
    'On track': '按计划',
    'At risk': '有风险',
    'Delayed': '已延误',
    'Team members': '团队成员',
    'Standard user': '普通用户',
    'Across all teams': '所有团队',
    'Needs attention': '需要关注',
    'Active assignments': '进行中的分配',
    'Active projects': '进行中的项目',
    'Delivery status and deadlines': '交付状态和截止日期',
    'View all': '查看全部',
    'Project number': '项目编号',
    'Project name': '项目名称',
    'Total sheets': '总张数',
    'Select cells by dragging across the grid. Drag the handle at the selection corner to copy or extend values. Paste rows or cells from Excel; separate multiple designers with semicolons.': '像电子表格一样拖动选择单元格区域，再拖动选区角上的填充柄复制或延伸内容。也可从 Excel 粘贴多行或单元格；多位设计人员请用分号分隔。',
    'Drag to fill cells below': '拖动以向下填充',
    'Designer · employee ID; ...': '设计人员 · 工号；…',
    'Unit number': '单元编号',
    'Unit drawing sheets': '单元图纸张数',
    'Designer name is ambiguous. Include the employee ID.': '设计人员姓名不唯一，请同时输入工号。',
    'Designer not found. Choose a suggestion or use the employee ID.': '未找到该设计人员，请选择建议项或输入工号。',
    'Unfinished sheets': '未完成张数',
    'Lead': '负责人',
    'Status': '状态',
    'Due date': '截止日期',
    'Deadline': '截止日期',
    'Calculated automatically from the latest device return time.': '根据设备最后返图时间自动计算。',
    'Unit workload': '单元工作量',
    'Unfinished drawing sheets by person': '按人员统计未完成图纸张数',
    'Unsubmitted drawing sheets by designer': '按设计人员统计未提交图纸张数',
    'Unsubmitted sheets and unfinished work by person.': '按人员显示未提交图纸和未完成工作。',
    'Assigned units': '已分配单元',
    'Drawing sheets': '图纸张数',
    'Unfinished units': '未完成单元',
    'Unfinished sheets': '未完成张数',
    'Unfinished': '未完成',
    'Submission': '提交状态',
    'Submission status': '提交状态',
    'Not submitted': '未提交',
    'Submitted': '已提交',
    'Mark submitted': '标记为已提交',
    'Reopen': '重新打开',
    'Assign a designer before recording a submission.': '请先指定设计负责人，再记录提交状态。',
    'Each unit has a number, drawing sheet count, responsible designer, and submission status. Device total sheets and each person’s unfinished sheet workload are calculated from units.': '每个单元记录编号、图纸张数、设计负责人和提交状态。设备总张数及每个人未完成的图纸张数均由单元自动计算。',
    'Designers': '设计人员',
    'Responsible designers': '负责设计人员',
    'Select one or more designers per unit; their sheets are shared equally. Drag fill copies the complete designer selection.': '每个单元可选择一位或多位设计人员，图纸张数由他们平均分担。拖动填充会复制完整的设计人员选择。',
    'Select one or more designers': '选择一位或多位设计人员',
    'Choose responsible designers': '选择负责设计人员',
    'Selected designers share this unit’s sheets equally.': '所选设计人员平均分担此单元的图纸张数。',
    'Done': '完成',
    'Assignment method': '分配方式',
    'Assign by unit': '按单元分配',
    'Assign entire device to a team': '整台设备分配给团队',
    'Device collaborators': '设备协作人员',
    'Hold Ctrl to select multiple designers. Shared sheets are split equally.': '按住 Ctrl 可多选设计人员，多人均分图纸工作量。',
    'The selected team shares all unit sheets on this device equally.': '所选团队均分该设备所有单元的图纸工作量。',
    'Each unit has a number, sheet count, submission status, and designer(s) when assigning by unit. Shared sheets are split evenly.': '每个单元记录编号、张数和提交状态。按单元分配时可指定一名或多名设计人员，多人均分该单元工作量。',
    'Select at least one device collaborator.': '请至少选择一名设备协作人员。',
    'Responsible designers': '负责设计人员',
    'Assignment method': '分配方式',
    'Assign by unit': '按单元分配',
    'Assign entire device to a team': '整台设备分配给团队',
    'Device collaborators': '设备协作人员',
    'Hold Ctrl to select multiple designers. Shared sheets are split equally.': '按住 Ctrl 可多选设计人员，多人均分图纸工作量。',
    'The selected team shares all unit sheets on this device equally.': '所选团队均分该设备所有单元的图纸工作量。',
    'Each unit has a number, sheet count, submission status, and designer(s) when assigning by unit. Shared sheets are split evenly.': '每个单元记录编号、张数和提交状态。按单元分配时可指定一名或多名设计人员，多人均分该单元工作量。',
    'Select at least one device collaborator.': '请至少选择一名设备协作人员。',
    'Team': '团队',
    'Project pulse': '项目动态',
    'Current status snapshots': '当前状态摘要',
    'Delivery': '交付',
    'Track milestones, owners, and delivery health.': '跟踪里程碑、负责人和交付状态。',
    'All statuses': '所有状态',
    '＋ Assign a person': '＋ 分配人员',
    'Devices': '设备',
    'Device number': '设备编号',
    'Device name': '设备名称',
    'Device quantity': '设备数量',
    'Paste device screenshot': '粘贴设备截图',
    'Screenshot': '截图',
    'Quantity': '数量',
    'Units / total sheets': '单元 / 总张数',
    'Update units': '更新单元',
    'Unit updates': '单元更新',
    'History': '更新记录',
    'Record unit update': '录入单元更新',
    'Unit update history': '单元更新历史',
    'Save update': '保存更新',
    'Data update received time': '更新数据接收时间',
    'New units': '新增单元',
    'Add new unit': '＋ 新增单元',
    'Add units that did not exist before.': '添加此前不存在的单元。',
    'Updated existing units': '更新已有单元',
    'Enter the new sheet count and responsible person for each changed unit.': '填写每个变更单元的新张数和负责人。',
    'Update existing unit': '更新已有单元',
    'Existing unit': '已有单元',
    'Updated sheets': '更新后张数',
    'Responsible person': '负责人',
    'Select responsible person': '选择负责人',
    'Select existing unit': '选择已有单元',
    'New unit': '新增单元',
    'Existing unit updated': '已有单元更新',
    'Batch': '批次',
    'Record only the units included in this data batch. New units are added; updated units replace their current sheet count and responsible person. Saving reopens a completed device.': '只记录本批次数据中涉及的单元。新增单元会加入设备；已有单元将以新张数和负责人覆盖当前信息。保存后，已完成设备会重新打开。',
    'Add the original units before recording an update.': '请先在设备编辑中录入原有单元，再记录更新。',
    'Add a team member before assigning an update.': '请先添加团队成员，再分配更新单元。',
    'Enter when the update data arrived.': '请填写收到更新数据的时间。',
    'Add at least one new or updated unit.': '请至少添加一个新增或更新的单元。',
    'Each new unit needs a number, sheet count, and responsible person.': '每个新增单元都需要编号、张数和负责人。',
    'already exists. Use “Updated existing units” for it.': '已存在，请在“更新已有单元”中选择。',
    'Each updated unit needs a selected unit, sheet count, and responsible person.': '每个更新单元都需要选择单元并填写张数和负责人。',
    'Choose each existing unit only once in this update.': '同一批次中不能重复选择已有单元。',
    'A device can contain up to 500 units.': '每台设备最多包含 500 个单元。',
    'This device has reached the 1,000 update record limit.': '该设备已达到 1,000 条更新记录上限。',
    'This device was removed. Reload and try again.': '该设备已被移除，请刷新后重试。',
    'There are no existing units to update yet. Add them in the device editor first.': '目前没有可更新的已有单元。请先在设备编辑中添加。',
    'No unit updates have been recorded yet.': '尚未记录单元更新。',
    'No unit details in this record.': '此记录中没有单元明细。',
    'Data received': '收到数据',
    'Drawings returned': '返图时间',
    'Project equipment': '项目设备',
    'Track device screenshots, units, assigned designers, drawing sheets, data receipt, and returns.': '管理设备截图、单元、设计负责人、图纸张数、数据接收和返图。',
    '＋ Add device': '＋ 添加设备',
    'All projects': '所有项目',
    'Team directory': '团队名录',
    'Manage team members, roles, and unfinished drawing workloads.': '管理团队成员、角色和未完成图纸工作量。',
    '＋ Add person': '＋ 添加人员',
    'All departments': '所有部门',
    'Team member': '团队成员',
    'Role': '角色',
    'Department': '部门',
    'Active projects': '参与项目',
    'Capacity': '工作负荷',
    'Resource planning': '资源规划',
    'See who is working on what and balance team workloads.': '查看人员负责的工作并平衡团队工作量。',
    '＋ New assignment': '＋ 新建分配',
    'All team members': '所有团队成员',
    'Person': '人员',
    'Responsibility': '职责',
    'Allocation': '分配比例',
    'Start date': '开始日期',
    'End date': '结束日期',
    'Add a project before adding devices.': '请先添加项目，再添加设备。',
    'No devices match this project or search.': '没有符合此项目或搜索条件的设备。',
    'No projects yet. Add your first project to get started.': '还没有项目。添加第一个项目以开始使用。',
    'No team members yet.': '还没有团队成员。',
    'Project status snapshots will appear here.': '项目状态摘要将显示在这里。',
    'No matching projects.': '没有符合条件的项目。',
    'No team members match your search.': '没有符合搜索条件的团队成员。',
    'No assignments match your filters.': '没有符合筛选条件的分配。',
    'No employee ID': '没有员工编号',
    'Active': '在职',
    'Unassigned': '未分配',
    'Unassigned lead': '未分配负责人',
    'Allocated': '已分配',
    'Manage': '管理',
    'Edit': '编辑',
    'Delete': '删除',
    'Remove': '移除',
    'Close': '关闭',
    'Cancel': '取消',
    'Save changes': '保存更改',
    'Create project': '创建项目',
    'Create assignment': '创建分配',
    'Add person': '添加人员',
    'Add team member': '添加团队成员',
    'Edit project': '编辑项目',
    'Edit device': '编辑设备',
    'Add device': '添加设备',
    'Edit team member': '编辑团队成员',
    'New assignment': '新建分配',
    'Edit assignment': '编辑分配',
    'Create project': '创建项目',
    'Project': '项目',
    'Project lead': '项目负责人',
    'Unassigned': '未分配',
    'Due date': '截止日期',
    'Team members': '团队成员',
    'Start the name with the project number; the first word is used as the number.': '项目名称需以项目编号开头；第一个词将作为项目编号。',
    'Enter the project number first, followed by the project name.': '请先输入项目编号，再输入项目名称。',
    'That project number is already in use.': '该项目编号已被使用。',
    'Technical requirements': '技术要求',
    'Project notes': '项目笔记',
    'Project notes are optional and separate from technical requirements.': '项目笔记为可选内容，并与技术要求分开保存。',
    'Project note fields are optional. Leave blank when not applicable.': '项目笔记字段均为可选；不适用时可留空。',
    'Fixed requirements': '固定要求',
    'Component drawing views': '部件图视图',
    'Three views only': '只有三视图',
    'Isometric only': '只有等轴测图',
    'All views': '全部显示',
    'Part number starts at': '零件编号从几开始',
    'Standard parts number starts at': '标准件编号从几开始',
    'Purchased parts number starts at': '外购件编号从几开始',
    'Special requirements': '特殊要求',
    'Enter project-specific requirements': '请输入项目特殊要求',
    'Not specified': '未设置',
    'View': '查看',
    'Full screen': '全屏显示',
    'Exit full screen': '退出全屏',
    'Project technical requirements': '项目技术要求',
    'Images': '图片',
    'Excel documents': 'Excel 文档',
    'Word documents': 'Word 文档',
    'Configuration files': '配置文件',
    'Required configuration documents': '必需配置文档',
    'Other documents': '其他文档',
    'Required documents still needed': '尚缺少的必需文档',
    'Not uploaded': '尚未上传',
    'Download': '下载',
    'No requirements documents have been uploaded yet.': '尚未上传技术要求文档。',
    'Click to open or download': '点击打开或下载',
    'Required documents': '必需文档',
    'Upload document': '上传文档',
    'Required': '必需',
    'Uploaded': '已上传',
    'CATIA naming configuration': 'CATIA 命名配置',
    'CATIA settings file': 'CATIA 设置文件',
    'CAD settings file': 'CAD 设置文件',
    'CAD naming configuration': 'CAD 命名配置',
    'Project template': '项目模板',
    'The five required-document slots can be left empty and filled later. Their descriptions are fixed.': '五个必需文档栏位可以先留空，之后再补充；说明内容固定。',
    'Additional documents': '其他文档',
    'Optional · add prompts with explanations and several documents each.': '可选 · 可添加多个提示，每个提示填写说明并上传多份文档。',
    'Prompt': '提示',
    'Remove prompt': '移除提示',
    'Describe what the documents in this prompt are for': '请说明此提示下文档的用途或要求',
    'Upload documents': '上传文档',
    'Add prompt': '添加提示',
    'Give every prompt an explanation and at least one document.': '每个提示都需要填写说明并至少上传一份文档。',
    'Give every document group an explanation and at least one document.': '每个提示都需要填写说明并至少上传一份文档。',
    'Choose the file format required by this slot.': '请上传此位置要求的文件格式。',
    'Use a supported technical requirements file.': '请使用支持的技术要求文件格式。',
    'Choose a file type that matches its requirements slot.': '请选择与技术要求位置相匹配的文件类型。',
    'The selected file does not match its file extension.': '所选文件内容与文件扩展名不匹配。',
    'The selected file does not match its file type.': '所选文件内容与文件类型不匹配。',
    'Use an image, DOC, DOCX, XLS, XLSX, JSON, or DAT file.': '请使用图片、DOC、DOCX、XLS、XLSX、JSON 或 DAT 文件。',
    'Add requirements': '添加技术要求',
    'One or two documents · images, DOC, DOCX, XLS, or XLSX · up to 10 MB each': '一到两份文档 · 图片、DOC、DOCX、XLS 或 XLSX · 每份最大 10 MB',
    'Requirement document': '技术要求文档',
    'Explanation': '说明',
    'Explain the key technical requirements in this document': '请说明此文档中的关键技术要求',
    '＋ Add document': '＋ 添加文档',
    'document': '份文档',
    'documents': '份文档',
    'Use an image, DOC, DOCX, XLS, or XLSX file.': '请使用图片、DOC、DOCX、XLS 或 XLSX 文件。',
    'The document must be 10 MB or smaller.': '文档大小不能超过 10 MB。',
    'Choose a requirements document for this explanation.': '请为此说明选择一份技术要求文档。',
    'Add an explanation for each requirements document.': '请为每份技术要求文档填写说明。',
    'Please upload at least one technical requirements document.': '请至少上传一份技术要求文档。',
    'Each project can have up to two technical requirements documents.': '每个项目最多可添加两份技术要求文档。',
    'Keep at least one requirements document.': '请至少保留一份技术要求文档。',
    'Could not upload the requirements document.': '无法上传技术要求文档。',
    'Could not save project requirements.': '无法保存项目技术要求。',
    'Employee ID · unique': '员工编号 · 唯一',
    'ID · unique': 'ID · 唯一',
    'Log out': '退出登录',
    'Role / title': '角色 / 职务',
    'Capacity (%)': '工作负荷 (%)',
    'Profile photo': '头像',
    'JPG, PNG, or WebP · up to 2 MB': 'JPG、PNG 或 WebP · 最大 2 MB',
    'That employee ID is already in use.': '该员工编号已被使用。',
    'Photo must be 2 MB or smaller.': '头像图片不能超过 2 MB。',
    'Choose a JPG, PNG, or WebP image.': '请选择 JPG、PNG 或 WebP 图片。',
    'Photo upload failed.': '头像上传失败。',
    'Remove this person? Their device units will become unassigned.': '确定移除此人员吗？其负责的设备单元将变为未分配。',
    'Delete this project and its devices?': '确定删除此项目及其设备吗？',
    'Delete this device and its update history?': '确定删除此设备及其更新记录吗？',
    'Could not load workspace records.': '无法加载工作区记录。',
    'Workspace changed. Reload and try again.': '工作区内容已更改。请重新加载后重试。',
    'Workspace data or revision is invalid.': '工作区数据或版本无效。',
    'Workspace storage is unavailable. Changes were not saved.': '工作区存储不可用，更改未保存。',
    'Shared storage is unavailable. Changes were not saved.': '共享存储不可用，更改未保存。',
    'Changes saved in this browser': '更改已保存在此浏览器中',
    'Changes saved for your team': '更改已保存到团队工作区',
    'Workspace changed elsewhere. Reloading the latest records.': '工作区已在其他位置更改，正在重新加载最新记录。',
    'Save failed. Check your connection and try again.': '保存失败。请检查网络连接后重试。',
    'Could not connect to shared storage. Editing is disabled.': '无法连接共享存储，编辑功能已停用。',
    'Could not save changes': '无法保存更改。',
    'Could not load workspace records.': '无法加载工作区记录。',
    'Could not save workspace records.': '无法保存工作区记录。',
    'Could not load shared records.': '无法加载共享记录。',
    'Internal project and team workspace': '内部项目与团队工作区',
    'Add a person and a project first': '请先添加人员和项目。',
    'Add a person and a project first.': '请先添加人员和项目。',
    'Add a person and a project first': '请先添加人员和项目。',
    'Enter the device quantity.': '请输入设备数量。',
    'That device number is already used in this project.': '该设备编号已在此项目中使用。',
    'Device units': '设备单元',
    'Unit number': '单元编号',
    'Sheets': '张数',
    'Unit drawing sheets': '单元图纸张数',
    'Responsible designer': '设计负责人',
    '＋ Add unit': '＋ 添加单元',
    'Keep at least one unit on the device.': '设备至少需要保留一个单元。',
    'Add at least one complete unit.': '请至少添加一个完整单元。',
    'Enter a unit number for every row.': '请为每一行填写单元编号。',
    'Unit numbers must be unique within a device.': '同一设备内的单元编号不能重复。',
    'Enter a whole number of sheets for each unit.': '每个单元的图纸张数必须为整数。',
    'Each unit has its own number, drawing sheet count, and optional assigned designer. Device sheet total is calculated from these units.': '每个单元分别记录编号、图纸张数和设计负责人。设备总张数由各单元张数自动合计。',
    'Device screenshot': '设备截图',
    'Device screenshot preview': '设备截图预览',
    'Optional · JPG, PNG, or WebP · up to 5 MB. Upload a screenshot to show it in the device list.': '可选 · JPG、PNG 或 WebP · 最大 5 MB。上传截图后会显示在设备列表中。',
    'JPG, PNG, or WebP · up to 5 MB. A screenshot is required for each device.': 'JPG、PNG 或 WebP · 最大 5 MB。每台设备都需要上传截图。',
    'Upload a screenshot for this device.': '请为此设备上传截图。',
    'Screenshot must be smaller than 5 MB.': '截图不能超过 5 MB。',
    'Choose a JPG, PNG, or WebP screenshot.': '请选择 JPG、PNG 或 WebP 格式的截图。',
    'Click here, then paste a screenshot (Ctrl+V)': '单击此处，然后粘贴截图（Ctrl+V）',
    'Click here, then paste an image (Ctrl+V)': '单击此处，然后粘贴图片（Ctrl+V）',
    'Optional · paste a screenshot here. Maximum 5 MB after image resizing.': '可选 · 在此粘贴设备截图。图片缩放后最大 5 MB。',
    'Copy a JPG, PNG, or WebP image first, then paste it here.': '请先复制 JPG、PNG 或 WebP 图片，再粘贴到此处。',
    'Preview': '预览',
    'Pasted image': '已粘贴图片',
    'Paste a technical requirement image': '粘贴技术要求图片',
    'Choose documents from your computer, or click a paste area and press Ctrl+V for an image. Image previews appear before saving.': '可从本地选择文档，或单击粘贴区域后按 Ctrl+V 粘贴图片。图片会在保存前预览。',
    'File name / path': '文件名 / 路径',
    'File name appears here after paste': '粘贴后将在此显示文件名或路径',
    'Click here, then paste a file (Ctrl+V)': '单击此处，然后粘贴文件（Ctrl+V）',
    'Paste a requirement file': '粘贴技术要求文件',
    'Copy a supported local file, click its paste area, and press Ctrl+V. Images in optional prompts preview before saving.': '复制支持的本地文件，单击对应粘贴框后按 Ctrl+V。可选提示中的图片会在保存前预览。',
    'Copy a supported document or image, then paste it here.': '请复制支持的文档或图片，再粘贴到此处。',
    'Paste one file into each required document slot.': '每个必需文档位置请分别粘贴一个文件。',
    'Screenshot upload failed.': '截图上传失败。',
    'Screenshot storage is unavailable.': '截图存储不可用。',
    'Choose a screenshot file to upload.': '请选择要上传的截图文件。',
    'The selected file does not match its image type.': '所选文件与其图片格式不匹配。',
    'Could not store the device screenshot.': '无法保存设备截图。',
    'Could not load the device screenshot.': '无法加载设备截图。',
    'Could not remove the device screenshot.': '无法删除设备截图。',
    'No screenshot': '暂无截图',
    'No screenshot': '暂无截图',
    'Add screenshot': '添加截图',
    'No unit details recorded yet. Edit this device to add units.': '尚未记录单元信息。请编辑此设备并添加单元。',
    'Data received time': '数据接收时间',
    'Drawings returned time': '图纸返图时间',
    'Enter both received and returned times.': '请填写数据接收和返图时间。',
    'No devices match this project or search.': '没有符合此项目或搜索条件的设备。',
    'Unknown project': '未知项目',
    'PRJ-028 Customer portal refresh': '例如：PRJ-028 客户门户升级',
    'Dec 18, 2026': '例如：2026年12月18日',
    'e.g. Frontend development': '例如：前端开发',
    'Control cabinet': '控制柜',
    'e.g. 2 sets + 1 spare': '例如：2套 + 1个备用件',
    'Role title': '职位名称',
    'Unit': '单元',
    'Units': '单元',
    'Total sheets': '总张数',
    'Sheets': '张数',
    '＋ Add device': '＋ 添加设备',
    '＋ Add person': '＋ 添加人员',
    '＋ New assignment': '＋ 新建分配',
    '％': '%',
    'Drawing sheets': '图纸张数',
    'Track delivery, balance unit workloads, and keep device assignments current.': '跟踪交付进度、平衡单元工作量并及时更新设备分配。',
    'Unit workload': '单元工作量',
    'Unfinished drawing sheets by person': '按人员统计未完成图纸张数',
    'Manage team members, roles, and unfinished drawing workloads.': '管理团队成员、角色和未完成图纸工作量。',
  };

  const originalTitle = document.title;
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  let language = 'zh-CN';

  function readLanguage() { return 'zh-CN'; }

  function translate(source) {
    if (language !== 'zh-CN') return source;
    const exact = translations[source];
    if (exact) return exact;
    let match = source.match(/^(\s*)(\d+) team members(\s*)$/);
    if (match) return `${match[1]}${match[2]} 位团队成员${match[3]}`;
    match = source.match(/^(\s*)(\d+) active assignments(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个进行中的分配${match[3]}`;
    match = source.match(/^(\s*)(\d+) people(\s*)$/);
    if (match) return `${match[1]}${match[2]} 人${match[3]}`;
    match = source.match(/^(\s*)(\d+)% of ongoing projects(\s*)$/);
    if (match) return `${match[1]}进行中的项目中有 ${match[2]}%${match[3]}`;
    match = source.match(/^(\s*)(\d+) unfinished sheets(\s*)$/);
    if (match) return `${match[1]}${match[2]} 张未完成${match[3]}`;
    match = source.match(/^(\s*)(\d+) unsubmitted sheets(\s*)$/);
    if (match) return `${match[1]}${match[2]} 张未提交${match[3]}`;
    match = source.match(/^(\s*)(\d+) unsubmitted units · (\d+) devices(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个未提交单元 · ${match[3]} 台设备${match[4]}`;
    match = source.match(/^(\s*)(\d+) unfinished units · (\d+) devices(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个未完成单元 · ${match[3]} 台设备${match[4]}`;
    match = source.match(/^(\s*)(\d+) assigned units(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个已分配单元${match[3]}`;
    match = source.match(/^(\s*)(\d+) sheets(\s*)$/);
    if (match) return `${match[1]}${match[2]} 张${match[3]}`;
    match = source.match(/^(\s*)(\d+) units · (\d+) devices(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个单元 · ${match[3]} 台设备${match[4]}`;
    match = source.match(/^(\s*)(\d+) unit(s?)(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个单元${match[4]}`;
    match = source.match(/^(\s*)Total: (\d+) sheets(\s*)$/);
    if (match) return `${match[1]}总张数：${match[2]} 张${match[3]}`;
    match = source.match(/^(\s*)View screenshot for (.+)(\s*)$/);
    if (match) return `${match[1]}查看 ${match[2]} 的截图${match[3]}`;
    match = source.match(/^(\s*)Screenshot of (.+)(\s*)$/);
    if (match) return `${match[1]}${match[2]} 的截图${match[3]}`;
    match = source.match(/^(\s*) · On track(\s*)$/);
    if (match) return `${match[1]} · 按计划${match[2]}`;
    match = source.match(/^(\s*) · At risk(\s*)$/);
    if (match) return `${match[1]} · 有风险${match[2]}`;
    match = source.match(/^(\s*) · Delayed(\s*)$/);
    if (match) return `${match[1]} · 已延误${match[2]}`;
    return source;
  }

  function translateTextNode(node) {
    const current = node.nodeValue || '';
    const source = textSources.has(node) ? textSources.get(node) : current;
    textSources.set(node, source);
    const translated = translate(source);
    if (current !== translated) node.nodeValue = translated;
  }

  function translateAttributes(element) {
    for (const name of ['placeholder', 'aria-label', 'title', 'alt']) {
      if (!element.hasAttribute(name)) continue;
      let sources = attributeSources.get(element);
      if (!sources) {
        sources = new Map();
        attributeSources.set(element, sources);
      }
      const current = element.getAttribute(name) || '';
      const source = sources.has(name) ? sources.get(name) : current;
      sources.set(name, source);
      const translated = translate(source);
      if (current !== translated) element.setAttribute(name, translated);
    }
  }

  function applyLanguage() {
    language = readLanguage();
    document.documentElement.lang = language;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style')) continue;
      if (parent.closest('[data-i18n-preserve]') || parent.closest('.activity-text strong')) continue;
      if (parent.matches('.project-name,.project-id,.person-title,.person-sub')) continue;
      if (!(node.nodeValue || '').trim() && !textSources.has(node)) continue;
      translateTextNode(node);
    }
    document.body.querySelectorAll('*').forEach(translateAttributes);
    document.title = translate(originalTitle);
  }

  window.currentLanguage = () => language;
  window.applyLanguage = applyLanguage;
  window.t = value => translate(String(value ?? ''));

  function start() {
    applyLanguage();
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        applyLanguage();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
