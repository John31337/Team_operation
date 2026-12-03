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
    'Total device sheets': '设备图纸总张数',
    'Total sheets of devices active in the selected dates': '所选日期范围内有记录的设备图纸总张数',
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
    'Customer lead name': '客户负责人姓名',
    'Enter the customer lead name.': '请输入客户负责人姓名。',
    'Image dropdown selector': '下拉框',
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
    'Unsubmitted sheets and unfinished work grouped by department.': '按部门分组显示未提交图纸和未完成工作。',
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
    'All devices': '全部设备',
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
    'Update history': '更新记录',
    'Edit updates': '编辑更新',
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
    'All statuses': '全部状态',
    'Team sheet summary': '团队张数汇总',
    'No assigned sheets yet.': '暂无已分配张数。',
    'sheets': '张',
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
    'Uploaded filenames do not need to match the names shown for each required slot.': '上传的文件名不需要与各必需栏位显示的名称一致。',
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
    'Undo': '撤销',
    'Drag to reorder unit': '拖动以调整单元顺序',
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
    'Copy any local file, click its paste area, and press Ctrl+V. Images in optional prompts preview before saving.': '复制任意本地文件，单击对应粘贴框后按 Ctrl+V。可选提示中的图片会在保存前预览。',
    'Copy any file, then paste it here.': '请复制任意文件，然后粘贴到此处。',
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
    'Administration': '管理',
    'Admin': '管理',
    'WORKSPACE CONTROLS': '工作区管理',
    'Workspace controls': '工作区管理',
    'Manage accounts, departments, and project diary fields.': '管理账号、部门和项目日志输入项。',
    'User accounts': '用户账号',
    'New registrations are standard users. Administrators can reset passwords and change roles.': '新注册账号默认为普通用户。管理员可以重置密码和调整账号角色。',
    'Temporary password': '临时密码',
    'Access': '账户权限',
    'ACCESS': '账户权限',
    'Account permissions': '账户权限',
    'CREATED': '创建时间',
    'ID': '账号ID',
    'Add account': '添加账号',
    'Created': '创建时间',
    'Reset password': '重置密码',
    'Delete account': '删除账号',
    'No accounts found.': '暂无账号。',
    'Departments': '部门管理',
    'Department information appears in the people directory and forms.': '部门信息会显示在人员名录和人员表单中。',
    'Departments appear in the team directory and staff forms.': '部门信息会显示在人员名录和人员表单中。',
    'Add department': '添加部门',
    'Project diary': '项目日志',
    'Project diary fields are optional. Leave blank when not applicable.': '项目日志内容可选，不适用时可以留空。',
    'No project diary fields are configured.': '尚未设置项目日志输入项。',
    'Project diary fields': '项目日志输入项',
    'Configure the fields standard users see when entering project diary notes.': '设置普通用户填写项目日志时显示的输入项。',
    'Field label': '输入项名称',
    'Input type': '输入类型',
    'Text': '单行文本',
    'Long text': '多行文本',
    'Number': '数字',
    'Date': '日期',
    'Dropdown': '下拉框',
    'Dropdown options': '下拉选项内容',
    'Option 1, Option 2': '选项一、选项二',
    'Remove': '删除',
    'No project diary fields. Add at least one to collect project notes.': '尚未设置项目日志输入项。请至少添加一项。',
    'Add field': '添加输入项',
    'Save workspace settings': '保存工作区设置',
    'Workspace settings saved.': '工作区设置已保存。',
    'Keep at least one department.': '至少保留一个部门。',
    'Account created and added to People.': '账号已创建，并已添加到人员名录。',
    'Account access updated.': '账户权限已更新。',
    'Password reset.': '密码已重置。',
    'Account and linked People record deleted.': '账号及关联人员记录已删除。',
    'Administrator access required.': '需要管理员权限。',
    'Departments or project diary fields are invalid.': '部门或项目日志输入项设置无效。',
    'Account not found.': '未找到该账号。',
    'Component drawing views': '零件图视图',
    'Three views only': '仅三视图',
    'Isometric only': '仅轴测图',
    'All views': '全部视图',
    'Part number starts at': '零件编号起始值',
    'Standard parts number starts at': '标准件编号起始值',
    'Purchased parts number starts at': '外购件编号起始值',
    'Special requirements': '特殊要求',
  };

  const reverseTranslations = Object.create(null);
  for (const [english, chinese] of Object.entries(translations)) {
    if (!reverseTranslations[chinese]) reverseTranslations[chinese] = english;
  }
  const chineseToEnglish = {
    "聊天": "Chat",
    "视频会议": "Video Meeting",
    "通讯录": "Contacts",
    "＋ 建群": "+ New group",
    "搜索姓名、账号或群名": "Search names, accounts, or groups",
    "搜索联系人和群聊": "Search contacts and groups",
    "联系人和群聊": "Contacts and groups",
    "选择联系人或群聊": "Select a contact or group",
    "语音通话": "Voice call",
    "语音来电": "Incoming voice call",
    "视频通话": "Video call",
    "屏幕共享": "Screen sharing",
    "添加成员": "Add members",
    "清理记录": "Clear history",
    "解散群聊": "Disband group",
    "正在加载更早消息…": "Loading older messages…",
    "聊天记录": "Chat history",
    "消息操作": "Message actions",
    "引用": "Quote",
    "撤回": "Recall",
    "取消引用": "Remove quote",
    "消息": "Message",
    "输入消息，或 Ctrl+V 粘贴截图和文件": "Type a message, or press Ctrl+V to paste screenshots and files",
    "服务器上的完整路径（文件或文件夹）": "Full server path (file or folder)",
    "直接粘贴，例如 E:\\文档\\项目资料": "Paste a full path, for example E:\\Documents\\Projects",
    "选择附件": "Choose attachment",
    "添加附件": "Add attachment",
    "上传文件夹": "Upload folder",
    "移除": "Remove",
    "发送": "Send",
    "Enter 发送，Ctrl+Enter 或 Shift+Enter 换行": "Enter to send. Ctrl+Enter or Shift+Enter for a new line.",
    "创建群聊": "Create group",
    "群名称": "Group name",
    "选择成员": "Select members",
    "图片预览": "Image preview",
    "关闭图片预览": "Close image preview",
    "在线": "Online",
    "离线": "Offline",
    "账号已停用": "Account disabled",
    "未开通账号": "No account",
    "群聊 ·": "Group chat ·",
    "没有匹配的联系人或群聊": "No matching contacts or groups",
    "暂无联系人和群聊。": "No contacts or groups yet.",
    "添加群成员": "Add group members",
    "暂无可添加的联系人。": "No contacts available to add.",
    "请至少选择一位成员。": "Select at least one member.",
    "单次上传最多 2 GB。": "The upload limit is 2 GB.",
    "每条消息可带一个附件，已添加第一个文件。": "Only one attachment per message. The first file was added.",
    "一个文件夹最多可上传 10000 个文件和子文件夹。": "A folder can contain up to 10,000 files and subfolders.",
    "浏览器没有提供可读取的文件夹。请点「上传文件夹」选择，或把文件夹拖进聊天输入区。": "The browser could not read the folder. Choose Upload folder or drag it into the chat composer.",
    "正在读取文件夹…": "Reading folder…",
    "浏览器只收到了路径。请用「添加附件」或「上传文件夹」选择本机内容。": "The browser received only the path. Choose Add attachment or Upload folder to select local files.",
    "分享服务器原件时，请粘贴完整路径。上传本机文件夹时，请点「上传文件夹」。": "Paste the full path to share a server file. To upload a local folder, choose Upload folder.",
    "保存到": "Save to",
    "由浏览器处理下载。要选择位置，请在浏览器下载设置中开启「每次下载前询问保存位置」。": "The browser handles this download. Enable Ask where to save each file in your browser settings to choose a location.",
    "正在保存…": "Saving…",
    "正在下载…": "Downloading…",
    "已保存 · 100%": "Saved · 100%",
    "已下载 · 100%": "Downloaded · 100%",
    "请在浏览器的下载列表查看进度。": "Check your browser’s downloads list for progress.",
    "下载失败，请重试。": "Download failed. Try again.",
    "已保存": "Saved",
    "保存失败，请重试。": "Could not save. Try again.",
    "原消息已撤回": "The original message was recalled",
    "你撤回了一条消息": "You recalled a message",
    "该消息已撤回": "This message was recalled",
    "引用的原消息已撤回。": "The quoted message was recalled.",
    "视频会议邀请": "Video meeting invitation",
    "加入视频会议": "Join video meeting",
    "聊天记录已清理。": "Chat history cleared.",
    "发送中…": "Sending…",
    "已发送": "Sent",
    "聊天服务暂时不可用，请重试。": "Chat is temporarily unavailable. Try again.",
    "当前服务未加载聊天接口。请重启网站服务后刷新。": "The chat API is unavailable. Restart the web service and refresh.",
    "对方共享的屏幕": "Shared screen",
    "对方画面": "Remote video",
    "本地预览": "Local preview",
    "全屏": "Full screen",
    "退出全屏": "Exit full screen",
    "画质": "Quality",
    "流畅": "Smooth",
    "均衡": "Balanced",
    "清晰": "High detail",
    "开启麦克风": "Turn on microphone",
    "关闭麦克风": "Turn off microphone",
    "共享屏幕": "Share screen",
    "停止共享": "Stop sharing",
    "接听": "Accept",
    "拒绝": "Decline",
    "挂断": "Hang up",
    "对方当前无法接听。": "The other user is unavailable.",
    "当前正在通话。": "A call is already in progress.",
    "通话已拒绝。": "Call declined.",
    "对方未接听。": "No answer.",
    "通话连接已中断。": "The call was disconnected.",
    "通话已结束。": "Call ended.",
    "无法建立通话。": "Could not start the call.",
    "通话需要通过 HTTPS 访问工作区。": "Open the workspace over HTTPS to make calls.",
    "当前浏览器不支持通话。": "This browser does not support calls.",
    "无法读取通话配置。": "Could not load call settings.",
    "无法切换全屏显示。": "Could not switch full-screen mode.",
    "浏览器未能调整采集画质。": "The browser could not change capture quality.",
    "未授权使用麦克风。": "Microphone access was denied.",
    "无法切换麦克风。": "Could not toggle the microphone.",
    "当前浏览器不支持屏幕共享。": "This browser does not support screen sharing.",
    "屏幕共享已停止。": "Screen sharing stopped.",
    "无法停止屏幕共享。": "Could not stop screen sharing.",
    "未授权或已取消屏幕共享。": "Screen sharing was canceled or denied.",
    "无法共享屏幕。": "Could not share the screen.",
    "无法切换屏幕共享。": "Could not toggle screen sharing.",
    "未收到对方的通话连接信息，请重试。": "No connection information arrived from the other user. Try again.",
    "无法建立媒体连接。请确认双方网络可以直连，跨网络时请配置 TURN 中继。": "Could not connect media. Check whether both networks can connect directly or configure a TURN relay.",
    "无法建立媒体连接，请检查网络或 TURN 中继配置后重试。": "Could not connect media. Check the network or TURN settings and try again.",
    "连接已建立，但无法发送共享画面。": "Connected, but the shared screen could not be sent.",
    "正在切换到服务器转发…": "Switching to the server relay…",
    "正在共享屏幕（服务器转发，无音频）": "Sharing screen via the server (no audio)",
    "正在等待共享画面（服务器转发）": "Waiting for screen sharing via the server",
    "服务器未收到共享画面。": "The server did not receive the shared screen.",
    "无法通过服务器发送共享画面。": "Could not send the shared screen via the server.",
    "正在接收共享画面（服务器转发，无音频）": "Receiving the shared screen via the server (no audio)",
    "通话中": "In call",
    "正在恢复通话连接…": "Reconnecting the call…",
    "正在连接…": "Connecting…",
    "等待对方接听…": "Waiting for an answer…",
    "通话服务尚未连接，请稍后再试。": "The call service is not connected. Try again shortly.",
    "请选择要共享的屏幕或窗口…": "Choose a screen or window to share…",
    "正在准备通话设备…": "Preparing call devices…",
    "正在接听屏幕共享…": "Joining screen sharing…",
    "已拒绝通话邀请。": "Call invitation declined.",
    "选择可加入的用户": "Select who can join",
    "创建会议并邀请": "Create meeting and invite",
    "收到的会议邀请": "Meeting invitations",
    "暂无会议邀请。": "No meeting invitations yet.",
    "无法读取会议邀请，请重试。": "Could not load meeting invitations. Try again.",
    "正在创建会议…": "Creating meeting…",
    "无法创建会议，请重试。": "Could not create the meeting. Try again.",
    "只有受邀用户可以加入此会议。": "Only invited users can join this meeting.",
    "部分受邀用户已不可用，请重新选择。": "Some invitees are no longer available. Select users again.",
    "复制邀请链接": "Copy invite link",
    "会议控制": "Meeting controls",
    "创建会议": "Create meeting",
    "加入会议": "Join meeting",
    "开启摄像头": "Turn on camera",
    "关闭摄像头": "Turn off camera",
    "播放参会音视频": "Play meeting audio and video",
    "离开会议": "Leave meeting",
    "邀请对象": "Invitees",
    "请选择邀请对象": "Select invitees",
    "所有在线用户": "All online users",
    "当前没有其他在线用户。": "No other users are online right now.",
    "发送邀请": "Send invitation",
    "邀请链接": "Invite link",
    "会议共享画面": "Shared meeting screen",
    "参会成员": "Participants",
    "会议链接无效，请向发起人索取正确的链接。": "This meeting link is invalid. Ask the organizer for a new link.",
    "请通过 HTTPS 地址打开会议。仅在本机测试时，可使用 localhost。": "Open the meeting over HTTPS. For local testing, localhost also works.",
    "此浏览器不支持视频会议，请换用其他浏览器。": "This browser does not support video meetings. Try another browser.",
    "加入后可按需开启麦克风和摄像头。": "You can turn on your microphone or camera after joining.",
    "暂无可邀请的用户。": "No users are available to invite.",
    "正在发送邀请…": "Sending invitation…",
    "你正在共享屏幕": "You are sharing your screen",
    "无法发送共享画面。": "Could not send the shared screen.",
    "已有参会者正在共享屏幕。": "A participant is already sharing their screen.",
    "无法打开屏幕共享，请检查浏览器设置。": "Could not start screen sharing. Check your browser settings.",
    "无法开启会议音频转发，请重新加入会议。": "Could not start relaying meeting audio. Rejoin the meeting.",
    "没有符合条件的收件人。": "No eligible recipients.",
    "已加入会议。复制邀请链接，邀请同事加入。": "You joined the meeting. Send an invitation or copy the invite link.",
    "正在加入会议…": "Joining meeting…",
    "我": "Me",
    "部分音视频连接失败，可离开会议后重新加入。": "Some media connections failed. Leave and rejoin the meeting to try again.",
    "登录已过期。": "Your session expired.",
    "会议已满，最多 6 人。": "The meeting is full (6 participants maximum).",
    "会议连接已断开，请重新加入。": "The meeting connection closed. Rejoin to continue.",
    "无法连接会议服务，请重试。": "Could not connect to the meeting service. Try again.",
    "已离开会议。": "You left the meeting.",
    "会议已结束。": "The meeting has ended.",
    "邀请链接已复制。": "Invite link copied.",
    "发送邀请失败，请重试。": "Could not send the invitation. Try again.",
    "麦克风": "microphone",
    "摄像头": "camera",
    "桌面通知": "Desktop notifications",
    "开启桌面通知": "Turn on desktop notifications",
    "关闭桌面通知": "Turn off desktop notifications",
    "新消息 ·": "New message ·",
    "发送了附件": "Sent an attachment",
    "桌面通知已关闭。": "Desktop notifications are off.",
    "桌面通知需要 HTTPS，或使用本机 localhost 地址。": "Desktop notifications require HTTPS or localhost.",
    "桌面通知已开启。": "Desktop notifications are on.",
    "请在浏览器的网站权限中允许通知。": "Allow notifications in your browser's site settings.",
    "无法启用桌面通知，请检查浏览器设置。": "Could not enable desktop notifications. Check your browser settings.",
    "上传内容或文件数量超出限制。": "The upload size or file count exceeds the limit.",
    "只有本团队的管理员和队长可以清理群聊记录。": "Only administrators and team leads in this team can clear group history.",
    "只有队长和管理员可以解散群聊。": "Only team leads and administrators can disband groups.",
    "只能撤回自己在当前会话中发送的消息。": "You can only recall your own messages in this conversation.",
    "引用的消息在当前会话中不可用。": "The quoted message is unavailable in this conversation.",
    "找不到可共享的文件或文件夹，请检查路径和服务器读取权限。": "The file or folder could not be found. Check the path and server permissions.",
    "文件夹名称、路径或文件数量无效。": "The folder name, path, or file count is invalid.",
    "服务器上的文件或文件夹已移动或无法读取。": "The server file or folder was moved or cannot be read.",
    "消息分页参数无效。": "Invalid message pagination.",
    "该会话已不可用。": "This conversation is unavailable.",
    "该群聊不可用。": "This group is unavailable.",
    "该联系人不可用。": "This contact is unavailable.",
    "请在服务器本机以管理员账号操作。": "Use an administrator account on the server computer.",
    "请填写群名称，并至少选择一位已启用账号的成员。": "Enter a group name and select at least one member with an active account.",
    "请输入服务器上文件或文件夹的完整路径。": "Enter the full path to a file or folder on the server.",
    "请输入消息或选择附件。单条消息最多 2000 字。": "Enter a message or attach a file. Messages are limited to 2,000 characters.",
    "请选择要添加的成员。": "Select members to add.",

    '管理': 'Administration', '管理员': 'Administrator', '队长': 'Team lead', '设计师': 'Designer',
    '运营': 'Operations', '运营 ': 'Operations ', '概览': 'Overview', '欢迎回来，': 'Welcome back, ',
    '查看项目状态，安排下一步工作，让每个任务都有清晰的负责人。': 'Track project status, plan the next steps, and keep every task clearly assigned.',
    '每日工作量': 'Daily workload', '按设备接收日期统计拆图张数': 'Drawing sheets by device receipt date',
    '月份工作量统计': 'Monthly workload', '本月': 'This month',
    '团队正在拆的设备': 'Devices currently in progress for the team', '团队正在拆的设备 ': 'Devices currently in progress for the team ',
    '本人': 'Me', '拆图张数': 'Sheets drawn', '上个月': 'Previous month', '下个月': 'Next month', '小计': 'Subtotal',
    '台设备': ' devices', '个已完成单元': ' completed units', '台设计设备': ' design devices', '个设计单元': ' design units',
    '管理员尚未上传专用软件。': 'The administrator has not uploaded team software yet.',
    '出图软件': 'Drawing software', 'CATIA版本': 'CATIA version', '例如 CAD': 'e.g., CAD', '例如 V5-6R2024': 'e.g., V5-6R2024',
    '每页': 'Per page', ' 条': ' items', '上一页': 'Previous', '下一页': 'Next',
    '开始日期 ': 'Start date ', '结束日期 ': 'End date ', '项目 ': 'Project ', '设备 ': 'Device ',
    '导出项目': 'Project to export', '请选择项目': 'Select a project', '项目时间（自动计算）': 'Project dates (calculated automatically)',
    '选择项目后自动计算': 'Calculated automatically after selecting a project', '出图组别': 'Drawing group',
    '例如 CATIA 2018': 'e.g., CATIA 2018', '例如 二组': 'e.g., 二组', '导出 Excel': 'Export to Excel',
    '账户状态': 'Account status', '激活': 'Active', '禁止': 'Disabled',
    '账号注册后须经管理员激活。': 'An administrator must activate your account after registration.',
    '注册成功，请等待管理员激活后再登录。': 'Registration successful. Wait for an administrator to activate your account before signing in.',
    '账号尚未激活，请联系管理员。': 'Your account is inactive. Contact an administrator.',
    '账户状态已更新。': 'Account status updated.', '账户状态无效。': 'Invalid account status.',
    '当前服务尚未加载账户状态功能，请重启本地服务后刷新页面。': 'The running server has not loaded account status support. Restart the local server and refresh the page.',
    '服务返回了无法识别的数据。': 'The server returned an unexpected response.',
    '不能禁止当前登录的账户。': 'You cannot disable the account you are signed into.',
    '至少保留一个已激活的管理员账户。': 'Keep at least one active administrator account.',
    '在这里维护人员岗位、部门、账户权限、状态和密码。': 'Manage staff roles, departments, account access, status, and passwords here.',
    '所属团队': 'Owning team', '请选择所属团队': 'Select the owning team',
    '你的账号尚未分配部门，无法创建设备。': 'Your account needs a department before you can create a device.',
    '导出设备 Excel': 'Export device to Excel', '导出已保存的设备数据': 'Export saved device data',
    '导出设备 Excel 失败。': 'Could not export the device to Excel.',
    '请先选择项目；导出范围仅包含所选项目的设备和单元。': 'Select a project first. The export includes only that project’s devices and units.',
    '只记录本批数据中包含的单元。新增单元会加入设备；更新已有单元会替换其张数和负责设计人员。单击单元格显示蓝色填充柄，再向下拖动即可填充多行。保存后，已完成的设备会重新打开。': 'Record only the units included in this batch. New units are added to the device; updating existing units replaces their sheet counts and assigned designers. Click a cell to show the blue fill handle, then drag it down to fill multiple rows. Saving reopens a completed device.',
    '新增此前不存在的单元。': 'Add units that are not already on the device.',
    '为每个变更的单元填写更新后的张数和负责设计人员。': 'Enter the updated sheet count and responsible designer for each changed unit.',
    '＋ 添加新单元': '＋ Add new unit', '＋ 更新已有单元': '＋ Update existing units',
    '按团队显示尚未完成单元的设备及图纸数量': 'Devices with unfinished units and sheet counts by team',
    '查看全部设备': 'View all devices', '项目编号': 'Project number', '设备编号': 'Device number',
    '单元数量': 'Unit count', '图纸数量': 'Drawing sheets', '接收数据时间': 'Data received',
    '本人负责的数量': 'My assigned sheets', '专用软件': 'Team software', '正在读取软件下载信息…': 'Loading software information…',
    '下载专用软件': 'Download team software', '项目': 'Projects', '查看项目编号、技术要求和项目日志。': 'View project numbers, technical requirements, and project logs.',
    '刷新': 'Refresh', '开启月份': 'Start month', '全部月份': 'All months', '项目范围': 'Project scope',
    '全选': 'All', '正在进行中': 'In progress', '项目资料': 'Project details', '设备数量': 'Device count',
    '总张数': 'Total sheets', '尚未完成数量': 'Unfinished sheets', '开启日期': 'Start date',
    '团队': 'Team', '全部团队': 'All teams', '（全部部门）': '(All departments)', '提交状态': 'Submission status', '截图': 'Screenshot',
    '总张数 / 单元': 'Total sheets / units', '数据更新': 'Data updates', '拆图用时': 'Drawing time',
    '管理中心': 'Administration', '管理账户、部门和项目日志输入项。': 'Manage accounts, departments, and project log fields.',
    '用户账户与人员资料': 'User accounts and staff profiles', '在这里维护人员岗位、部门、账户权限和密码。': 'Manage staff roles, departments, account access, and passwords here.',
    '账号ID': 'Account ID', '临时密码': 'Temporary password', '账户权限': 'Account role',
    '＋ 添加账号': '＋ Add account', '部门': 'Department', '创建时间': 'Created', '操作': 'Actions',
    '部门管理': 'Department management', '部门信息用于人员资料和设计分配。': 'Departments are used in staff profiles and design assignments.',
    '新增部门': 'New department', '＋ 添加部门': '＋ Add department', '项目日志输入项': 'Project log fields',
    '设置普通用户填写项目日志时显示的输入项。': 'Configure the fields standard users see when filling out project logs.',
    '＋ 添加输入项': '＋ Add field', '保存工作区设置': 'Save workspace settings',
    '专用软件下载管理': 'Team software downloads', '管理员可上传或替换工作区首页提供的专用软件安装包。': 'Administrators can upload or replace the installer shown on the workspace home page.',
    '上传 / 替换软件': 'Upload / replace software', '删除当前软件': 'Remove current software',
    '尚未上传软件。支持 EXE、MSI、ZIP、7Z、RAR、DMG 或 PKG，最大 500 MB。': 'No software uploaded. EXE, MSI, ZIP, 7Z, RAR, DMG, or PKG files up to 500 MB are supported.',
    '数量统计': 'Quantity statistics', '按日期、项目、设备或人员查看已提交单元、图纸张数和更新情况。': 'View submitted units, drawing sheets, and updates by date, project, device, or person.',
    '导出项目统计表': 'Export project statistics', '开始日期': 'Start date', '结束日期': 'End date',
    '全部项目': 'All projects', '设备': 'Devices', '全部设备': 'All devices', '按日期': 'By date',
    '按项目': 'By project', '按设备': 'By device', '按人员': 'By person',
    '统计数量只包含已提交的单元和图纸；设备归属按创建时的团队计算。更新数据按日期范围汇总。按日期查看时，下表逐台列出筛选范围内有已提交单元的设备。': 'Counts include submitted units and sheets only; devices belong to the team that created them. Updates are summarized by date range. The date view lists each device with submitted units in the selected range.',
    '已提交单元数': 'Submitted units', '已提交张数': 'Submitted sheets', '未返图': 'Not returned',
    '已刷新，显示最新工作区信息。': 'Refreshed with the latest workspace data.', '刷新失败，请检查连接后重试。': 'Refresh failed. Check your connection and try again.',
    '部门已保存。': 'Department saved.', '该部门已存在。': 'That department already exists.',
    '请选择一个团队再创建设备。': 'Choose a team before creating this device.', '请求失败。': 'Request failed.',
    '目前没有可更新的已有单元。请先在设备编辑中添加单元。': 'There are no existing units to update. Add units in the device editor first.',
    '项目日志保存失败。': 'Could not save project log.', '找不到对应人员资料。': 'Could not find the matching staff profile.',
    '白天': 'Light', '夜间': 'Dark', '切换主题': 'Switch theme', '切换到白天模式': 'Switch to light mode',
    '切换到夜间模式': 'Switch to dark mode', '切换导航栏': 'Toggle navigation', '当前用户头像': 'Current user avatar',
    '更新单元数': 'Updated units', '更新张数': 'Updated sheets', '更新次数': 'Update count',
    '涉及设备数': 'Devices involved', '涉及项目数': 'Projects involved', '人员ID': 'Staff ID',
    '既有单元更新': 'Update existing units', '统计方式': 'Statistics view', '模板': 'Template',
    '选择软件安装包': 'Choose a software installer', '编辑资料': 'Edit profile', '删除设备': 'Delete device',
    '账号已创建，并已添加到人员资料。': 'Account created and added to staff profiles.',
    '人员部门已更新。': 'Staff department updated.', '保存工作区设置': 'Save workspace settings',
    '请选择': 'Select', '新输入项': 'New field', '未分配部门': 'Unassigned department',
    '动物园团队工作区': 'ZOO TEAM！ · WORKSPACE', '中文': 'Chinese', '查看项目': 'View projects',
    '登录': 'Sign in', '注册': 'Register', '登录 · ZOO TEAM！': 'Sign in · ZOO TEAM！',
    '注册账号 · ZOO TEAM！': 'Create account · ZOO TEAM！', '密码': 'Password',
    '注册普通用户账号': 'Register a standard user account', '注册账号': 'Create account',
    '确认密码': 'Confirm password', '新注册账号默认为普通用户。': 'New accounts default to standard user access.',
    '返回登录': 'Back to sign in', '登录失败。': 'Sign-in failed.', '注册失败。': 'Registration failed.',
    '无法连接到服务器。': 'Could not connect to the server.', '两次输入的密码不一致。': 'The passwords do not match.',
    '搜索': 'Search', '取消': 'Cancel', '确定': 'Confirm', '是': 'Yes', '否': 'No',
    '暂无人员。': 'No staff found.', '暂无部门人员。': 'No department members found.',
    '暂无部门信息。': 'No department information.', '暂无正在拆分的设备。': 'No devices currently in progress.',
    '当前没有正在拆分的设备。': 'No devices currently in progress.',
    '没有符合筛选条件的统计数据。': 'No statistics match these filters.'
  };

  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  const originalTitle = document.title;
  let language = 'zh-CN';

  function readLanguage() {
    try { return localStorage.getItem('zoo-team-language') === 'en' ? 'en' : 'zh-CN'; }
    catch { return 'zh-CN'; }
  }

  function englishDate(year, month, day) {
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
  }

  function englishMonth(year, month) {
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
  }

  function englishTime(hour, minute) {
    const date = new Date(Date.UTC(2000, 0, 1, Number(hour), Number(minute)));
    if (Number.isNaN(date.getTime()) || Number(hour) > 23 || Number(minute) > 59) return '';
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(date);
  }

  const communicationPatterns = [
    [/^正在下载 (\d+)%$/, (_, percent) => `Downloading ${percent}%`],
    [/^已下载 ([\d.]+) MB…$/, (_, size) => `Downloaded ${size} MB…`],
    [/^群聊 · (\d+) 人$/, (_, count) => `Group chat · ${count} members`],
    [/^（(\d+) 人）$/, (_, count) => ` (${count} ${count === '1' ? 'member' : 'members'})`],
    [/^(\d+) 条(群消息)?未读$/, (_, count, group) => `${count} unread ${group ? 'group ' : ''}${count === '1' ? 'message' : 'messages'}`],
    [/^(.+) · (在线|离线|账号已停用|未开通账号)$/, (_, id, status) => `${id} · ${chineseToEnglish[status]}`],
    [/^我 · (.+)$/, (_, time) => `Me · ${time}`],
    [/^(保存到：|预览待发送图片 |预览 )(.+)$/, (_, action, file) => `${action === '保存到：' ? 'Save to: ' : 'Preview '}${file}`],
    [/^(.+) · 附件已过期$/, (_, file) => `${file} · Attachment expired`],
    [/^清理后，(群内所有成员|你自己)将看不到当前会话的已有消息。确定清理？$/, (_, who) =>
      `Clear existing messages for ${who === '你自己' ? 'yourself' : 'all group members'}?`],
    [/^确定解散「(.+)」？群成员将无法继续查看群消息和附件。$/, (_, name) =>
      `Disband “${name}”? Members will lose access to its messages and attachments.`],
    [/^已向 (\d+) 位用户发送邀请。$/, (_, count) => `Invitation sent to ${count} ${count === '1' ? 'user' : 'users'}.`],
    [/^(\d+) 人在会议中$/, (_, count) => `${count} participants in the meeting`],
    [/^(.+)正在共享屏幕$/, (_, name) => `${name} is sharing their screen`],
    [/^(.+)的摄像头画面$/, (_, name) => `${name}’s camera`],
    [/^(.+) · (连接中|连接中断|正在切换到服务器转发|服务器转发)$/, (_, name, state) => {
      const labels = { 连接中: 'Connecting', 连接中断: 'Disconnected', 正在切换到服务器转发: 'Switching to relay', 服务器转发: 'Server relay' };
      return `${name} · ${labels[state]}`;
    }],
    [/^(.+)已断开。$/, (_, device) => `${chineseToEnglish[device] || device} disconnected.`],
    [/^请在浏览器中允许访问(.+)$/, (_, device) => `Allow access to the ${chineseToEnglish[device] || device} in your browser.`],
    [/^找不到可用的(.+)$/, (_, device) => `No ${chineseToEnglish[device] || device} is available.`],
    [/^(.+)切换失败，请重试。$/, (_, device) => `Could not toggle the ${chineseToEnglish[device] || device}. Try again.`],
    [/^请允许浏览器使用(麦克风和摄像头|麦克风)后再通话。$/, (_, device) => `Allow the browser to use your ${device === '麦克风' ? 'microphone' : 'microphone and camera'} before calling.`],
    [/^无法使用(麦克风和摄像头|麦克风)。$/, (_, device) => `Could not access the ${device === '麦克风' ? 'microphone' : 'microphone and camera'}.`],
    [/^(语音通话|视频通话)中$/, (_, mode) => `${chineseToEnglish[mode]} in progress`],
    [/^邀请你进行(语音通话|视频通话|屏幕共享)$/, (_, mode) => `Incoming ${chineseToEnglish[mode].toLowerCase()} invitation`],
    [/^未接(语音通话|视频通话|屏幕共享)邀请。$/, (_, mode) => `Missed ${chineseToEnglish[mode].toLowerCase()} invitation.`],
  ];

  function translate(source) {
    if (language === 'en') {
      const exact = chineseToEnglish[source] || reverseTranslations[source];
      if (exact) return exact;
      const trimmedSource = source.trim();
      if (trimmedSource !== source) {
        const trimmedExact = chineseToEnglish[trimmedSource] || reverseTranslations[trimmedSource];
        if (trimmedExact) return `${source.slice(0, source.indexOf(trimmedSource))}${trimmedExact}${source.slice(source.indexOf(trimmedSource) + trimmedSource.length)}`;
      }
      for (const [pattern, format] of communicationPatterns) {
        const match = source.match(pattern);
        if (match) return format(...match);
      }
      let match = source.match(/^团队( · (.+))?$/);
      if (match) return `Team${match[1] ? ` · ${match[2]}` : ''}`;
      match = source.match(/^（(.+)）$/);
      if (match) return `(${match[1]})`;
      match = source.match(/^(\s*)(\d{4})年(\d{1,2})月(\d{1,2})日(?:\s+(\d{1,2}):(\d{2}))?(\s*)$/);
      if (match) return `${match[1]}${englishDate(match[2], match[3], match[4])}${match[5] ? `, ${englishTime(match[5], match[6])}` : ''}${match[7]}`;
      match = source.match(/^(\s*)(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?(\s*)$/);
      if (match) return `${match[1]}${englishDate(match[2], match[3], match[4])}${match[5] ? `, ${englishTime(match[5], match[6])}` : ''}${match[7]}`;
      match = source.match(/^(\s*)(\d{4})年(\d{1,2})月(\s*)$/);
      if (match) return `${match[1]}${englishMonth(match[2], match[3])}${match[4]}`;
      match = source.match(/^(\s*)(\d{1,2}):(\d{2})(\s*)$/);
      if (match) return `${match[1]}${englishTime(match[2], match[3])}${match[4]}`;
      match = source.match(/^(\s*)(\d+)\s*个单元\s*[·・]\s*([\d,.]+)\s*张(\s*)$/);
      if (match) return `${match[1]}${match[2]} ${Number(match[2]) === 1 ? 'unit' : 'units'} · ${match[3]} ${Number(match[3].replaceAll(',', '')) === 1 ? 'sheet' : 'sheets'}${match[4]}`;
      match = source.match(/^(\s*)([\d,.]+)\s*个单元(\s*)$/);
      if (match) return `${match[1]}${match[2]} ${Number(match[2].replaceAll(',', '')) === 1 ? 'unit' : 'units'}${match[3]}`;
      match = source.match(/^共\s*([\d,.]+)\s*条$/);
      if (match) return `${match[1]} ${Number(match[1].replaceAll(',', '')) === 1 ? 'item' : 'items'}`;
      match = source.match(/^第\s*(\d+)\s*\/\s*(\d+)\s*页$/);
      if (match) return `Page ${match[1]} of ${match[2]}`;
      match = source.match(/^(\s*)(\d+)台设备(\s*)$/);
      if (match) return `${match[1]}${match[2]} ${Number(match[2]) === 1 ? 'device' : 'devices'}${match[3]}`;
      match = source.match(/^(\s*)([\d,.]+)\s*张(\s*)$/);
      if (match) return `${match[1]}${match[2]} ${Number(match[2].replaceAll(',', '')) === 1 ? 'sheet' : 'sheets'}${match[3]}`;
      match = source.match(/^(\s*)(\d+)个单元(\s*)$/);
      if (match) return `${match[1]}${match[2]} ${Number(match[2]) === 1 ? 'unit' : 'units'}${match[3]}`;
      match = source.match(/^(\s*)(\d+)个单元 · (\d+)台设备(\s*)$/);
      if (match) return `${match[1]}${match[2]} units · ${match[3]} devices${match[4]}`;
      match = source.match(/^(\s*)总张数：([\d,.]+) 张(\s*)$/);
      if (match) return `${match[1]}Total: ${match[2]} sheets${match[3]}`;
      match = source.match(/^(\s*)([\d,.]+)小时(\s*)$/);
      if (match) return `${match[1]}${match[2]} hours${match[3]}`;
      match = source.match(/^共 ([\d,.]+) 台设备$/);
      if (match) return `${match[1]} devices`;
      match = source.match(/^(\d{4})年(\d{1,2})月 · 按设备接收日期$/);
      if (match) return `${englishMonth(match[1], match[2])} · by device received date`;
      match = source.match(/^(\d{4})-(\d{2}) · by device received date$/);
      if (match) return `${englishMonth(match[1], match[2])} · by device received date`;
      match = source.match(/^无法删除部门“(.+)”：仍有(\d+)名人员属于该部门。请先修改这些人员的部门。$/);
      if (match) return `Cannot delete department “${match[1]}”: ${match[2]} staff members still belong to it. Reassign them first.`;
      match = source.match(/^无法删除项目“(.+)”：仍关联(.+)。请先处理这些关联数据。$/);
      if (match) return `Cannot delete project “${match[1]}”: it is still linked to ${match[2]}. Resolve these links first.`;
      match = source.match(/^无法删除输入项“(.+)”：仍有(\d+)个项目保存了该项内容。请先清除相关项目日志。$/);
      if (match) return `Cannot remove field “${match[1]}”: ${match[2]} projects still have saved values. Clear those project log entries first.`;
      match = source.match(/^确定删除账号“(.+)”吗？系统会先检查关联的任务、项目和设备；存在关联时将阻止删除。$/);
      if (match) return `Delete account “${match[1]}”? The system will check linked assignments, projects, and devices, and block deletion if any are still linked.`;
      match = source.match(/^当前项目包含\s*(\d+)\s*台设备、\s*(\d+)\s*个单元；导出将包含该项目全部设备。$/);
      if (match) return `This project has ${match[1]} devices and ${match[2]} units. The export will include all devices in the project.`;
      match = source.match(/^请选择要导出的项目。$/);
      if (match) return 'Select a project to export.';
      return source;
    }
    if (language !== 'zh-CN') return source;
    const exact = translations[source];
    if (exact) return exact;
    let match = source.match(/^Team( · (.+))?$/);
    if (match) return `团队${match[1] ? ` · ${match[2]}` : ''}`;
    match = source.match(/^\((.+)\)$/);
    if (match) return `（${match[1]}）`;
    match = source.match(/^This project has (\d+) devices and (\d+) units\. The export will include all devices in the project\.$/);
    if (match) return `当前项目包含 ${match[1]} 台设备、${match[2]} 个单元；导出将包含该项目全部设备。`;
    if (source === 'Select a project to export.') return '请选择要导出的项目。';
    match = source.match(/^(\s*)(\d+) team members(\s*)$/);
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
    match = source.match(/^(\s*)([\d,.]+) units?\s*[·・]\s*([\d,.]+) sheets?(\s*)$/);
    if (match) return `${match[1]}${match[2]} 个单元 · ${match[3]} 张${match[4]}`;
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
    if (element.closest('[data-i18n-preserve]')) return;
    const attributes = ['placeholder', 'aria-label', 'title', 'alt'];
    if (element.tagName === 'OPTGROUP') attributes.push('label');
    for (const name of attributes) {
      if (!element.hasAttribute(name)) continue;
      let sources = attributeSources.get(element);
      if (!sources) {
        sources = new Map();
        attributeSources.set(element, sources);
      }
      const current = element.getAttribute(name) || '';
      const previous = sources.get(name);
      const source = previous && previous.translated === current ? previous.source : current;
      const translated = translate(source);
      sources.set(name, { source, translated });
      if (current !== translated) element.setAttribute(name, translated);
    }
  }

  const chatTimeFormatters = {
    en: new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeStyle: 'short' }),
    'zh-CN': new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
  };

  function applyLanguage() {
    language = readLanguage();
    document.documentElement.lang = language;
    document.querySelectorAll('time[data-chat-timestamp]').forEach(time => {
      if (time.lang === language) return;
      const date = new Date(time.dateTime);
      if (!Number.isNaN(date.getTime())) time.textContent = chatTimeFormatters[language].format(date);
      time.lang = language;
    });
    const inputLocale = language === 'en' ? 'en-US' : 'zh-CN';
    document.querySelectorAll('input[type="date"],input[type="datetime-local"],input[type="time"]').forEach(input => {
      if (input.lang !== inputLocale) input.lang = inputLocale;
      const placeholder = input.closest('.localized-date-field')?.querySelector('.localized-date-placeholder');
      if (placeholder) {
        const syncPlaceholder = () => {
          const text = language === 'en' && !input.value ? 'MM/DD/YYYY' : '';
          if (placeholder.textContent !== text) placeholder.textContent = text;
        };
        syncPlaceholder();
        if (!input.dataset.localizedDateBound) {
          input.dataset.localizedDateBound = 'true';
          input.addEventListener('input', syncPlaceholder);
          input.addEventListener('change', syncPlaceholder);
        }
      }
    });
    const languageSelector = document.getElementById('languageSelector');
    if (languageSelector) {
      languageSelector.value = language;
      if (!languageSelector.dataset.languageBound) {
        languageSelector.dataset.languageBound = 'true';
        languageSelector.addEventListener('change', () => setLanguage(languageSelector.value));
      }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style')) continue;
      if (parent.closest('[data-i18n-preserve]') || parent.closest('.activity-text strong, time[data-chat-timestamp]')) continue;
      if (parent.matches('.project-name,.project-id,.person-title')) continue;
      if (!(node.nodeValue || '').trim() && !textSources.has(node)) continue;
      translateTextNode(node);
    }
    document.body.querySelectorAll('*').forEach(translateAttributes);
    document.title = translate(originalTitle);
  }

  window.currentLanguage = () => language;
  window.applyLanguage = applyLanguage;
  window.setLanguage = setLanguage;
  window.t = value => translate(String(value ?? ''));

  function setLanguage(value) {
    language = value === 'en' ? 'en' : 'zh-CN';
    try { localStorage.setItem('zoo-team-language', language); } catch {}
    applyLanguage();
  }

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
