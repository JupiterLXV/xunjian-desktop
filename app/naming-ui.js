(function () {
  'use strict';
  const N = window.NamingRules;
  const api = window.XunjianDesktop.naming;
  const $ = id => document.getElementById(id);

  let draft = api.get();
  let editing = draft.activeId;
  let customSampleTouched = false;
  let selectedPathTarget = null;
  let showAllAncestors = false;
  let dragTokenIdx = -1;

  const FIELD_META = {
    line: { label: '线路', cls: 'tok-line', placeholder: '例如：110kV多阳一线' },
    branch: { label: '主支线', cls: 'tok-branch', placeholder: '例如：良久支线' },
    pole: { label: '杆号', cls: 'tok-pole', placeholder: '例如：#001' },
    folder: { label: '所在目录', cls: 'tok-folder' },
    parent: { label: '上级目录', cls: 'tok-parent' },
    leaf: { label: '照片目录', cls: 'tok-leaf' },
    component: { label: '部件', cls: 'tok-component' },
    description: { label: '缺陷', cls: 'tok-description' },
    severity: { label: '等级', cls: 'tok-severity' },
    original: { label: '原文件名', cls: 'tok-original' }
  };

  const SVG_ICONS = {
    simple: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
    smart: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>',
    custom: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    folder: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>'
  };

  const QUICK_SUB_TEMPLATES = [
    { label: '原文件名 + 缺陷（推荐X光/已命名图）', tpl: '{原文件名}-{部件}-{缺陷}' },
    { label: '原文件名 + 缺陷 + 等级', tpl: '{原文件名}-{部件}-{缺陷}-{等级}' },
    { label: '所在目录 + 原文件名 + 缺陷', tpl: '{所在目录}-{原文件名}-{部件}-{缺陷}' },
    { label: '上级目录 + 所在目录 + 缺陷', tpl: '{上级目录}-{所在目录}-{部件}-{缺陷}' },
    { label: '智能线路 + 主支线 + 杆号 + 缺陷 + 等级', tpl: '{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}' },
    { label: '智能线路 + 杆号 + 缺陷（无主支线）', tpl: '{线路}-{杆号}-{部件}-{缺陷}-{等级}' }
  ];

  const INFRARED_MODES = [
    { value: 'marker', title: '相机 _T_ 标记', tip: '识别 _T 或 _T_附加字符（推荐新机）' },
    { value: 'trailing', title: '旧版末尾 T', tip: '仅文件名末尾为 T 时判为红外' },
    { value: 'none', title: '不区分红外', tip: '所有照片均正常显示' }
  ];

  const section = document.createElement('section');
  section.className = 'settings-section settings-wide naming-settings';
  section.id = 'namingSettings';
  section.dataset.navSection = 'naming';
  section.innerHTML = `
    <div class="naming-studio-head">
      <div class="naming-studio-title">
        <h3>目录与成果命名</h3>
        <span id="namingActiveBadge" class="naming-active-badge"></span>
        <span id="namingDirtyBadge" class="naming-dirty-badge" hidden>有未保存修改</span>
      </div>
      <p class="settings-help">直接选一种适合当前文件夹的模式即可，无需再数目录层数；同一父目录下存在多种不同子目录结构时，可自动识别或按子目录分别配置格式。</p>
    </div>

    <!-- 核心 3 模式大卡片（一眼看懂） -->
    <div class="naming-hero-modes" role="radiogroup" aria-label="核心命名模式">
      <button type="button" class="naming-hero-card" data-hero="simple">
        <div class="naming-hero-top"><span class="naming-hero-ico">${SVG_ICONS.simple}</span><strong>极简原名（万能最简）</strong></div>
        <p>直接用 <b>原文件名 + 缺陷标签</b> 保存，无视目录几层、永不报“待确认”。</p>
        <div class="naming-hero-tags"><span>X光照片</span><span>已命名文件</span><span>变电站/混排</span></div>
      </button>
      <button type="button" class="naming-hero-card" data-hero="smart">
        <div class="naming-hero-top"><span class="naming-hero-ico">${SVG_ICONS.smart}</span><strong>全能智能识别</strong><em class="naming-rec-tag">推荐</em></div>
        <p>按语义自动拆出线路、杆号与类别，跳过“处理照片”等壳目录，多结构混排一次通吃。</p>
        <div class="naming-hero-tags"><span>220kV Z线11#</span><span>接续管</span><span>二/三级混排</span></div>
      </button>
      <button type="button" class="naming-hero-card" data-hero="custom">
        <div class="naming-hero-top"><span class="naming-hero-ico">${SVG_ICONS.custom}</span><strong>高级层级 / 旧版规则</strong></div>
        <p>沿用传统三级固定校验，或手动指定目录层数、分隔符取段与前后缀修剪。</p>
        <div class="naming-hero-tags"><span>旧版兼容</span><span>逐层精配</span></div>
      </button>
    </div>

    <!-- 方案管理单行精简条 -->
    <div class="naming-scheme-bar">
      <div class="naming-row naming-scheme-meta">
        <div class="naming-inline-group">
          <label for="namingProfile">方案</label>
          <select id="namingProfile"></select>
        </div>
        <div class="naming-inline-group naming-name-group">
          <label for="namingName">名称</label>
          <input id="namingName" maxlength="80" placeholder="给方案起个好记的名字">
        </div>
        <div class="naming-inline-btns">
          <button class="btn" type="button" id="namingClone" title="基于当前编辑内容复制出一个新方案，原方案保持不变">另存新方案</button>
          <button class="btn" type="button" id="namingDelete" title="删除当前编辑的方案">删除方案</button>
        </div>
      </div>
    </div>

    <!-- 输出格式积木编排 + 模式快捷项 + 红外 -->
    <div class="naming-step-card">
      <div class="naming-step-head">
        <span class="naming-step-num">1</span>
        <div class="naming-step-title">
          <strong>成果文件名拼装</strong>
          <span>拖拽彩色积木或点击箭头即可调整顺序，未识别到的可选字段在全能模式下会自动略过</span>
        </div>
        <div class="naming-sep-group" role="group" aria-label="一键切换连接分隔符">
          <span class="naming-sep-label">连接符</span>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep="-" title="统一使用短横线 -">-</button>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep="_" title="统一使用下划线 _">_</button>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep=" " title="统一使用空格">空格</button>
        </div>
      </div>

      <!-- 模式专属一键开关（极简/智能） -->
      <div id="namingQuickModeOpts" class="naming-quick-opts" hidden></div>

      <div id="namingComposer" class="naming-composer" aria-label="成果文件名积木编排"></div>

      <div class="naming-token-bar">
        <span class="naming-token-hint">点击添加字段：</span>
        <div id="namingTokens" class="naming-tokens" aria-label="插入命名字段"></div>
      </div>

      <div class="naming-raw-template-row">
        <label class="naming-raw-label" for="namingTemplate">格式表达式</label>
        <input id="namingTemplate" maxlength="240" class="naming-template" spellcheck="false" placeholder="{线路}-{杆号}-{部件}-{缺陷}-{等级}">
      </div>

      <div class="naming-ir-strip">
        <span class="naming-ir-title">红外识别</span>
        <div id="namingIrCards" class="naming-ir-pills" role="radiogroup" aria-label="红外图识别方式"></div>
        <span id="namingIrVerdict" class="naming-ir-verdict"></span>
        <select id="namingInfrared" class="naming-sr-select" tabindex="-1" aria-label="红外图识别">
          <option value="trailing">旧版：文件名末尾 T</option>
          <option value="marker">相机标记：_T 或 _T_附加字符</option>
          <option value="none">不按名称区分</option>
        </select>
      </div>
    </div>

    <!-- 多结构目录体检表 & 分目录专属规则 -->
    <div class="naming-step-card naming-multi-card" id="namingMultiSection">
      <div class="naming-step-head">
        <span class="naming-step-num">2</span>
        <div class="naming-step-title">
          <strong>多结构自动扫描 & 分目录专属规则</strong>
          <span>同一父文件夹下若混排多种不同规则的子目录（如普通杆塔 + 接续管），可在此一眼检查或为特定子目录单独配格式</span>
        </div>
        <button id="namingAddSubRule" type="button" class="btn naming-btn-sm">+ 新增分目录规则</button>
      </div>

      <div id="namingStructureWrap" class="naming-structure-wrap" hidden>
        <div class="naming-sub-label">当前已打开目录中自动发现的目录结构（点击某行可切换下方预览）：</div>
        <div id="namingStructureTable" class="naming-structure-table"></div>
      </div>

      <div id="namingSubRulesList" class="naming-subrules-list"></div>
    </div>

    <!-- 高级设置抽屉（传统三级校验 & 按层数精细映射 —— 极简/智能模式下自动收起，旧版/自定义模式下自动展开） -->
    <details id="namingAdvancedPanel" class="naming-advanced-panel">
      <summary class="naming-advanced-summary">
        <strong>高级：按目录层数精细映射 / 旧版三级校验</strong>
        <span id="namingAdvancedHint" class="naming-cleanup-badge"></span>
      </summary>
      <div class="naming-advanced-body">
        <div class="naming-mode-strip">
          <span class="naming-mode-label">高级识别方式</span>
          <div class="naming-segmented" role="group" aria-label="高级目录识别方式">
            <button type="button" class="naming-seg-btn" data-mode="legacy">传统三级校验<small>线路 / 主支线 / #杆号</small></button>
            <button type="button" class="naming-seg-btn" data-mode="mapped">自定义层级映射<small>点选层级 / 文件名 / 固定值</small></button>
          </div>
          <select id="namingInputMode" class="naming-sr-select" tabindex="-1" aria-label="识别方式">
            <option value="legacy">旧版三级目录校验</option>
            <option value="mapped">按下方字段读取</option>
            <option value="smart">全能智能识别</option>
            <option value="simple">极简原名模式</option>
          </select>
        </div>

        <div class="naming-sample-bar">
          <label class="naming-sample-label" for="namingSample">测试路径</label>
          <textarea id="namingSample" rows="2" spellcheck="false" placeholder="可粘贴任意 Windows 或 NAS 完整照片路径进行实时测试"></textarea>
          <button id="namingCurrent" type="button" class="btn naming-btn-sm">使用当前图片</button>
        </div>

        <div id="namingXray" class="naming-xray" aria-label="路径层级可视化拆解"></div>
        <div id="namingAssignBar" class="naming-assign-bar" hidden></div>
        <div id="namingDiagBanner" class="naming-diag-banner" hidden></div>

        <div id="namingLegacyBanner" class="naming-legacy-banner" hidden>
          <span>当前采用 <b>传统三级固定校验</b>（固定按 <code>线路 / 主支线 / #杆号</code> 识别）。建议直接点顶部「全能智能识别」或「极简原名」；如需按层数精配，直接点击上方文件夹卡片即可自动切换。</span>
        </div>

        <div id="namingFields" class="naming-fields"></div>
      </div>
    </details>

    <!-- 实时效果预览与保存应用 -->
    <div class="naming-step-card naming-step-preview">
      <div class="naming-step-head">
        <span class="naming-step-num">3</span>
        <div class="naming-step-title">
          <strong>实时效果预览</strong>
          <span id="namingPreviewPathHint">确认识别结果与三份输出文件名无误后，点击保存并应用</span>
        </div>
      </div>

      <div id="namingPreview" class="naming-preview" aria-live="polite"></div>
      <p id="namingManual" class="settings-help naming-manual-note"></p>

      <div class="naming-footer">
        <div class="naming-footer-primary">
          <button id="namingApply" class="btn primary" type="button">保存并应用方案</button>
          <button id="namingRevert" class="btn" type="button" disabled>撤销未保存修改</button>
        </div>
        <div class="naming-footer-backup">
          <button id="namingExport" class="btn" type="button" title="将全部命名方案导出为 JSON 备份文件">导出命名方案</button>
          <button id="namingImport" class="btn" type="button" title="从 JSON 文件导入命名方案">导入命名方案</button>
          <input type="file" id="namingImportFile" accept=".json,application/json" hidden>
        </div>
      </div>
      <p id="namingStatus" class="settings-help naming-status-bar" role="status"></p>
    </div>
  `;

  $('settingsPanel').querySelector('.settings-grid').prepend(section);

  // Build 3 legacy/mapped field cards inside #namingFields (preserving .naming-field order & selectors)
  for (const key of ['line', 'branch', 'pole']) {
    const meta = FIELD_META[key];
    const row = document.createElement('div');
    row.className = 'naming-field naming-field-' + key;
    row.dataset.field = key;

    const branchOffBtn = key === 'branch'
      ? `<button type="button" class="mini-tool-btn naming-branch-toggle" id="namingBranchQuickToggle" title="切换是否使用主支线层级"></button>`
      : '';

    const poleFormatHtml = key === 'pole'
      ? `<div class="naming-pole-format">
          <div class="naming-pole-format-item">
            <label for="namingPolePrefix">杆号前缀</label>
            <input id="namingPolePrefix" maxlength="20" placeholder="无">
            <div class="naming-quick-chips" aria-label="快捷杆号前缀">
              <button type="button" class="mini-tool-btn naming-prefix-chip" data-prefix="">无</button>
              <button type="button" class="mini-tool-btn naming-prefix-chip" data-prefix="#">#</button>
            </div>
          </div>
          <div class="naming-pole-format-item">
            <label for="namingPolePadding">数字补零</label>
            <select id="namingPolePadding">
              <option value="0">保留原样</option>
              ${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}">补齐 ${n} 位</option>`).join('')}
            </select>
          </div>
          <span id="namingPoleExample" class="naming-pole-example"></span>
        </div>`
      : '';

    row.innerHTML = `
      <div class="naming-field-head">
        <div class="naming-field-badge">
          <span class="naming-dot ${meta.cls}"></span>
          <strong>${meta.label}</strong>
          ${branchOffBtn}
        </div>
        <div class="naming-field-result" id="naming-${key}-result"></div>
      </div>

      <div class="naming-field-source-area">
        <div class="naming-row naming-field-controls">
          <div class="naming-ctrl-group">
            <label for="naming-${key}-source">来源</label>
            <select id="naming-${key}-source">
              <option value="directory">从文件夹读取</option>
              <option value="filename">从原文件名读取</option>
              <option value="fixed">填写固定内容</option>
              ${key === 'branch' ? '<option value="none">不使用主支线</option>' : ''}
            </select>
          </div>

          <div class="naming-ctrl-group naming-depth-group" id="naming-${key}-depth-wrap">
            <label for="naming-${key}-depth">向上第几层</label>
            <div class="naming-stepper">
              <button type="button" class="mini-tool-btn naming-step-dec" data-key="${key}" aria-label="减少层级">−</button>
              <input id="naming-${key}-depth" type="number" min="1" max="12">
              <button type="button" class="mini-tool-btn naming-step-inc" data-key="${key}" aria-label="增加层级">+</button>
            </div>
            <span class="naming-depth-hint" id="naming-${key}-depth-hint"></span>
          </div>

          <div class="naming-ctrl-group naming-fixed-group" id="naming-${key}-value-wrap">
            <label for="naming-${key}-value">固定文字</label>
            <input id="naming-${key}-value" maxlength="160" placeholder="${meta.placeholder}" aria-label="${meta.label}固定内容">
          </div>

          <div class="naming-ctrl-group naming-none-note" id="naming-${key}-none-wrap" hidden>
            <span>当前方案不使用主支线层级，成果文件名中不含 {主支线}</span>
          </div>
        </div>

        <details class="naming-cleanup-details">
          <summary><span>文字清洗与分段</span><span class="naming-cleanup-badge" id="naming-${key}-cleanup-badge"></span></summary>
          <div class="naming-cleanup-body">
            <label class="naming-check naming-check-featured">
              <input id="naming-${key}-stripRemark" type="checkbox">
              <span>去除末尾括号备注 <small>如“（文杰）”→ 自动去掉</small></span>
            </label>
            <div class="naming-extraction">
              <label><span>按分隔符拆分</span><input id="naming-${key}-delimiter" maxlength="20" placeholder="留空表示不拆分"></label>
              <label><span>取第几段</span><input id="naming-${key}-segment" type="number" min="1" max="50"></label>
              <label><span>去除开头文字</span><input id="naming-${key}-trimPrefix" maxlength="80" placeholder="如：线路："></label>
              <label><span>去除结尾文字</span><input id="naming-${key}-trimSuffix" maxlength="80" placeholder="如：（外包）"></label>
            </div>
          </div>
        </details>
      </div>

      ${poleFormatHtml}
    `;
    $('namingFields').append(row);
  }

  // Populate infrared quick pills
  const irWrap = $('namingIrCards');
  for (const item of INFRARED_MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-tool-btn naming-ir-pill';
    btn.dataset.ir = item.value;
    btn.title = item.tip;
    btn.setAttribute('role', 'radio');
    btn.textContent = item.title;
    btn.addEventListener('click', () => {
      $('namingInfrared').value = item.value;
      markDirty();
      preview();
    });
    irWrap.append(btn);
  }

  // Populate add-token buttons inside #namingTokens
  for (const [key, name] of Object.entries(N.names)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn naming-token-add ' + (FIELD_META[key]?.cls || 'tok-original');
    button.dataset.tokenKey = key;
    button.textContent = '{' + name + '}';
    button.addEventListener('click', () => {
      const el = $('namingTemplate');
      const tokenText = '{' + name + '}';
      const val = el.value;
      if (document.activeElement === el) {
        el.setRangeText(tokenText, el.selectionStart, el.selectionEnd, 'end');
      } else {
        const sep = detectPreferredSep(val);
        el.value = val && !/[-_\s·.]$/.test(val) ? val + sep + tokenText : val + tokenText;
      }
      el.focus();
      markDirty();
      preview();
    });
    $('namingTokens').append(button);
  }

  function detectPreferredSep(tpl) {
    const parts = N.parseTemplateParts(tpl);
    for (const p of parts) {
      if (p.type === 'text' && /^[-_\s·.]$/.test(p.value)) return p.value;
    }
    return '-';
  }

  function status(message, error = false) {
    const el = $('namingStatus');
    el.textContent = message;
    el.classList.toggle('naming-error', error);
  }

  function profile() {
    return draft.profiles.find(p => p.id === editing) || draft.profiles[0];
  }

  function readSubRulesFromDom() {
    const list = $('namingSubRulesList');
    const rows = Array.from(list.querySelectorAll('.naming-subrule-row'));
    return rows.map((row, idx) => ({
      id: row.dataset.ruleId || ('sr-' + (idx + 1)),
      match: row.querySelector('.naming-subrule-match').value,
      template: row.querySelector('.naming-subrule-tpl').value
    }));
  }

  function read() {
    const p = N.clone(profile());
    p.name = $('namingName').value;
    p.inputMode = $('namingInputMode').value;
    p.template = $('namingTemplate').value;
    p.infrared = $('namingInfrared').value;
    p.pole = { prefix: $('namingPolePrefix').value, padding: Number($('namingPolePadding').value) };
    const smartStripEl = $('namingSmartStripRemark');
    if (smartStripEl) p.smartStripRemark = smartStripEl.checked;
    p.subRules = readSubRulesFromDom();
    for (const key of ['line', 'branch', 'pole']) {
      const f = p.fields[key];
      for (const attr of ['source', 'depth', 'value', 'delimiter', 'segment', 'trimPrefix', 'trimSuffix', 'stripRemark']) {
        const el = $('naming-' + key + '-' + attr);
        f[attr] = attr === 'stripRemark' ? el.checked : ['depth', 'segment'].includes(attr) ? Number(el.value) : el.value;
      }
    }
    return p;
  }

  function capture() {
    draft.profiles = draft.profiles.map(p => (p.id === editing ? read() : p));
  }

  function computeCandidateStore() {
    const current = read();
    return {
      version: draft.version,
      activeId: editing,
      profiles: draft.profiles.map(p => (p.id === editing ? current : p))
    };
  }

  function isDirty() {
    try {
      const saved = api.get();
      const cand = computeCandidateStore();
      return JSON.stringify(saved) !== JSON.stringify(cand);
    } catch {
      return true;
    }
  }

  function syncDirtyUi() {
    const dirty = isDirty();
    const saved = api.get();
    const activeSaved = saved.profiles.find(p => p.id === saved.activeId);
    $('namingActiveBadge').textContent = '当前生效：' + (activeSaved ? activeSaved.name : '');
    $('namingDirtyBadge').hidden = !dirty;
    $('namingRevert').disabled = !dirty;
    const applyBtn = $('namingApply');
    applyBtn.classList.toggle('solid-primary', dirty);
    applyBtn.classList.toggle('primary', !dirty);
    window.dispatchEvent(new CustomEvent('xunjian-naming-dirty', { detail: { dirty, activeName: activeSaved?.name || '' } }));
  }

  function markDirty(msg) {
    status(msg || '修改尚未应用；确认预览无误后点击“保存并应用方案”。');
    syncDirtyUi();
  }

  function schemeSummary(p) {
    if (p.inputMode === 'simple') return '原文件名 + 缺陷（万能）';
    if (p.inputMode === 'smart') return '全能智能识别' + (p.subRules?.length ? ` · ${p.subRules.length}条分目录规则` : '');
    if (p.inputMode === 'legacy') return '传统三级：线路 / 主支线 / #杆号';
    const pieces = [];
    for (const key of ['line', 'branch', 'pole']) {
      const f = p.fields[key];
      if (f.source === 'none') continue;
      pieces.push(FIELD_META[key].label);
    }
    return pieces.join(' / ') + (p.fields.branch.source === 'none' ? '（无主支线）' : '');
  }

  function renderSchemeCards() {
    // Compact single-row scheme bar replaced the redundant card grid; keep hook as no-op
  }

  function renderSubRulesEditor(rules) {
    const list = $('namingSubRulesList');
    list.replaceChildren();
    if (!rules || !rules.length) {
      const empty = document.createElement('p');
      empty.className = 'naming-subrules-empty';
      empty.textContent = '暂无专属规则（当前全部子目录共用上方默认格式；如需对某类子目录如“接续管”单独命名，点右上角「+ 新增分目录规则」或上方目录行里的「单独配格式」）。';
      list.append(empty);
      return;
    }
    rules.forEach((r, idx) => {
      const row = document.createElement('div');
      row.className = 'naming-subrule-row';
      row.dataset.ruleId = r.id || ('sr-' + Date.now().toString(36) + '-' + idx);

      const kwWrap = document.createElement('label');
      kwWrap.className = 'naming-subrule-kw';
      kwWrap.innerHTML = '<span>路径包含</span>';
      const kwInput = document.createElement('input');
      kwInput.type = 'text';
      kwInput.className = 'naming-subrule-match';
      kwInput.maxLength = 160;
      kwInput.placeholder = '如：接续管（多词逗号隔开）';
      kwInput.value = r.match || '';
      kwWrap.append(kwInput);

      const tplWrap = document.createElement('label');
      tplWrap.className = 'naming-subrule-tpl-wrap';
      tplWrap.innerHTML = '<span>使用格式</span>';
      const tplInput = document.createElement('input');
      tplInput.type = 'text';
      tplInput.className = 'naming-subrule-tpl';
      tplInput.maxLength = 240;
      tplInput.spellcheck = false;
      tplInput.placeholder = '{原文件名}-{部件}-{缺陷}';
      tplInput.value = r.template || '';
      tplWrap.append(tplInput);

      const quickSel = document.createElement('select');
      quickSel.className = 'naming-subrule-preset';
      quickSel.title = '快捷套用常用格式';
      quickSel.innerHTML = '<option value="">快捷格式 ▾</option>' +
        QUICK_SUB_TEMPLATES.map(x => `<option value="${x.tpl}">${x.label}</option>`).join('');
      quickSel.addEventListener('change', () => {
        if (!quickSel.value) return;
        tplInput.value = quickSel.value;
        quickSel.value = '';
        markDirty();
        preview();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-tool-btn naming-subrule-del';
      delBtn.textContent = '×';
      delBtn.title = '删除此条分目录规则';
      delBtn.addEventListener('click', () => {
        const nextRules = readSubRulesFromDom().filter((_, i) => i !== idx);
        renderSubRulesEditor(nextRules);
        markDirty('已移除分目录规则；点击“保存并应用方案”后生效。');
        preview();
      });

      row.append(kwWrap, tplWrap, quickSel, delBtn);
      list.append(row);
    });
  }

  function addSubRule(matchKeyword = '', tpl = '') {
    const existing = readSubRulesFromDom();
    if (existing.length >= 20) {
      status('最多配置 20 条分目录规则。', true);
      return;
    }
    const next = existing.concat([{
      id: 'sr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      match: matchKeyword,
      template: tpl || '{原文件名}-{部件}-{缺陷}'
    }]);
    renderSubRulesEditor(next);
    markDirty('已新增分目录规则；请确认下方预览后点击“保存并应用方案”。');
    preview();
    const lastRow = $('namingSubRulesList').querySelector('.naming-subrule-row:last-child');
    if (lastRow) {
      const targetInput = matchKeyword ? lastRow.querySelector('.naming-subrule-tpl') : lastRow.querySelector('.naming-subrule-match');
      targetInput?.focus();
    }
  }

  function renderQuickModeOpts(p) {
    const wrap = $('namingQuickModeOpts');
    wrap.replaceChildren();
    if (p.inputMode === 'simple') {
      wrap.hidden = false;
      const parts = N.parseTemplateParts(p.template);
      const hasFolder = parts.some(x => x.type === 'token' && x.key === 'folder');
      const hasParent = parts.some(x => x.type === 'token' && x.key === 'parent');

      const btnFolder = document.createElement('button');
      btnFolder.type = 'button';
      btnFolder.className = 'mini-tool-btn naming-opt-pill' + (hasFolder ? ' active' : '');
      btnFolder.textContent = (hasFolder ? '已带上' : '+ 带上') + '所在目录名（防重名）';
      btnFolder.addEventListener('click', () => {
        const el = $('namingTemplate');
        if (hasFolder) el.value = N.removeTokenFromTemplate(el.value, 'folder');
        else el.value = '{所在目录}' + detectPreferredSep(el.value) + el.value;
        markDirty();
        preview();
      });

      const btnParent = document.createElement('button');
      btnParent.type = 'button';
      btnParent.className = 'mini-tool-btn naming-opt-pill' + (hasParent ? ' active' : '');
      btnParent.textContent = (hasParent ? '已带上' : '+ 带上') + '上级目录名';
      btnParent.addEventListener('click', () => {
        const el = $('namingTemplate');
        if (hasParent) el.value = N.removeTokenFromTemplate(el.value, 'parent');
        else el.value = '{上级目录}' + detectPreferredSep(el.value) + el.value;
        markDirty();
        preview();
      });

      wrap.append(btnFolder, btnParent);
      return;
    }

    if (p.inputMode === 'smart') {
      wrap.hidden = false;
      const lbl = document.createElement('label');
      lbl.className = 'naming-opt-check';
      lbl.innerHTML = `<input id="namingSmartStripRemark" type="checkbox"${p.smartStripRemark ? ' checked' : ''}><span>自动去掉括号备注（如“（文杰）”）</span>`;
      wrap.append(lbl);

      const curPrefix = $('namingPolePrefix').value;
      const curPad = Number($('namingPolePadding').value);

      const prefBtn = document.createElement('button');
      prefBtn.type = 'button';
      prefBtn.className = 'mini-tool-btn naming-opt-pill' + (curPrefix === '#' ? ' active' : '');
      prefBtn.textContent = curPrefix === '#' ? '已开启：杆号加 # 前缀' : '+ 杆号加 # 前缀';
      prefBtn.addEventListener('click', () => {
        $('namingPolePrefix').value = curPrefix === '#' ? '' : '#';
        markDirty();
        preview();
      });

      const padBtn = document.createElement('button');
      padBtn.type = 'button';
      padBtn.className = 'mini-tool-btn naming-opt-pill' + (curPad === 3 ? ' active' : '');
      padBtn.textContent = curPad === 3 ? '已开启：杆号补齐 3 位' : '+ 杆号补齐 3 位';
      padBtn.addEventListener('click', () => {
        $('namingPolePadding').value = curPad === 3 ? '0' : '3';
        markDirty();
        preview();
      });

      wrap.append(prefBtn, padBtn);
      return;
    }

    wrap.hidden = true;
  }

  function renderStructureTable(p) {
    const wrap = $('namingStructureWrap');
    const table = $('namingStructureTable');
    const files = api.allFiles ? api.allFiles() : [];
    const rootPath = api.rootPath ? api.rootPath() : '';
    if (!files.length) {
      wrap.hidden = true;
      table.replaceChildren();
      return;
    }
    const rule = api.sample().rule || { component: '绝缘子', description: '破损', severity: '严重', explicitSeverity: true };
    const structures = N.scanStructures(p, files, rootPath, rule);
    if (!structures.length) {
      wrap.hidden = true;
      table.replaceChildren();
      return;
    }
    wrap.hidden = false;
    table.replaceChildren();

    for (const st of structures) {
      const row = document.createElement('div');
      row.className = 'naming-struct-row' + (st.error ? ' has-err' : '') + (st.matchedRule ? ' has-subrule' : '');

      const head = document.createElement('div');
      head.className = 'naming-struct-head';

      const pat = document.createElement('div');
      pat.className = 'naming-struct-pattern';
      pat.innerHTML = `<span class="naming-struct-ico">${SVG_ICONS.folder}</span><strong>${escapeHtml(st.pattern)}</strong><span class="naming-struct-count">${st.folderCount} 个目录 · ${st.count} 张</span>`;

      const right = document.createElement('div');
      right.className = 'naming-struct-actions';

      const badge = document.createElement('span');
      badge.className = 'naming-struct-badge' + (st.matchedRule ? ' is-custom' : '');
      badge.textContent = st.matchedRule ? `专属：含「${st.matchedRule.match}」` : '默认格式';

      const pvBtn = document.createElement('button');
      pvBtn.type = 'button';
      pvBtn.className = 'mini-tool-btn';
      pvBtn.textContent = '预览此路径';
      pvBtn.addEventListener('click', () => {
        $('namingSample').value = st.samplePath;
        customSampleTouched = true;
        preview();
      });

      const ruleBtn = document.createElement('button');
      ruleBtn.type = 'button';
      ruleBtn.className = 'mini-tool-btn naming-struct-rule-btn';
      ruleBtn.textContent = st.matchedRule ? '新增规则' : '单独配格式';
      ruleBtn.addEventListener('click', () => {
        addSubRule(st.suggestKeyword || st.pattern.split(' / ')[0]);
      });

      right.append(badge, pvBtn, ruleBtn);
      head.append(pat, right);

      const out = document.createElement('div');
      out.className = 'naming-struct-output';
      out.textContent = st.error ? '异常：' + st.error : '输出：' + st.previewName;

      row.append(head, out);
      table.append(row);
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function render() {
    const p = profile();
    const savedActiveId = api.get().activeId;
    $('namingProfile').replaceChildren();
    for (const item of draft.profiles) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.name + (item.id === savedActiveId ? '（当前使用）' : '');
      $('namingProfile').append(option);
    }
    $('namingProfile').value = editing;
    $('namingName').value = p.name;
    $('namingInputMode').value = p.inputMode;
    $('namingTemplate').value = p.template;
    $('namingInfrared').value = p.infrared;
    $('namingPolePrefix').value = p.pole.prefix;
    $('namingPolePadding').value = String(p.pole.padding);
    for (const key of ['line', 'branch', 'pole']) {
      for (const [attr, value] of Object.entries(p.fields[key])) {
        const el = $('naming-' + key + '-' + attr);
        if (attr === 'stripRemark') el.checked = value;
        else el.value = value;
      }
    }
    renderSubRulesEditor(p.subRules || []);
    $('namingDelete').disabled = draft.profiles.length === 1;
    // Open advanced drawer automatically for legacy/mapped; collapse for simple/smart to stay 1-screen clean
    $('namingAdvancedPanel').open = p.inputMode === 'legacy' || p.inputMode === 'mapped';
    renderSchemeCards();
    preview();
  }

  function controls(p, info) {
    const heroMode = p.inputMode === 'simple' ? 'simple' : p.inputMode === 'smart' ? 'smart' : 'custom';
    for (const card of section.querySelectorAll('.naming-hero-card')) {
      const active = card.dataset.hero === heroMode;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
    }

    const advHint = $('namingAdvancedHint');
    advHint.textContent = p.inputMode === 'legacy'
      ? '当前使用：传统三级校验'
      : p.inputMode === 'mapped'
        ? '当前使用：自定义层级映射'
        : '极简/智能模式下无需配置';
    advHint.classList.toggle('is-active', p.inputMode === 'legacy' || p.inputMode === 'mapped');

    const isLegacy = p.inputMode === 'legacy';
    $('namingLegacyBanner').hidden = !isLegacy;
    for (const btn of section.querySelectorAll('.naming-seg-btn')) {
      const active = btn.dataset.mode === p.inputMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    renderQuickModeOpts(p);

    for (const key of ['line', 'branch', 'pole']) {
      const source = $('naming-' + key + '-source').value;
      const depthEl = $('naming-' + key + '-depth');
      const valueEl = $('naming-' + key + '-value');
      depthEl.disabled = source !== 'directory';
      valueEl.disabled = source !== 'fixed';

      $('naming-' + key + '-depth-wrap').hidden = source !== 'directory';
      $('naming-' + key + '-value-wrap').hidden = source !== 'fixed';
      $('naming-' + key + '-none-wrap').hidden = source !== 'none';

      const card = section.querySelector('.naming-field-' + key);
      card.classList.toggle('is-disabled-field', source === 'none');
      card.classList.toggle('is-legacy-field', isLegacy);

      if (key === 'branch') {
        const toggle = $('namingBranchQuickToggle');
        const enabled = isLegacy || source !== 'none';
        toggle.textContent = enabled ? '已启用 · 点此关闭' : '已关闭 · 点此启用';
        toggle.classList.toggle('is-off', !enabled);
      }

      const depthHint = $('naming-' + key + '-depth-hint');
      if (source === 'directory' && info) {
        const d = Number(depthEl.value);
        const match = info.dirs.find(x => x.depth === d);
        depthHint.textContent = match ? '↳ ' + match.name : '↳ 超出示例层数';
        depthHint.classList.toggle('is-warn', !match);
      } else {
        depthHint.textContent = '';
      }

      const f = p.fields[key];
      const activeCleanups = [];
      if (f.stripRemark) activeCleanups.push('去括号备注');
      if (f.delimiter) activeCleanups.push(`按「${f.delimiter}」取第 ${f.segment} 段`);
      if (f.trimPrefix) activeCleanups.push('去前缀');
      if (f.trimSuffix) activeCleanups.push('去后缀');
      const badge = $('naming-' + key + '-cleanup-badge');
      badge.textContent = activeCleanups.length ? '已启用：' + activeCleanups.join(' · ') : '默认保留原文';
      badge.classList.toggle('is-active', activeCleanups.length > 0);

      const details = card.querySelector('.naming-cleanup-details');
      if (details) details.hidden = source === 'none';

      const resEl = $('naming-' + key + '-result');
      resEl.replaceChildren();
      if (!isLegacy && p.inputMode === 'mapped' && source === 'none') {
        const span = document.createElement('span');
        span.className = 'naming-res-pill is-muted';
        span.textContent = '不使用';
        resEl.append(span);
      } else if (info) {
        const fi = info.fields[key];
        if (fi.final) {
          if (fi.raw && fi.raw !== fi.final) {
            const rawSpan = document.createElement('span');
            rawSpan.className = 'naming-res-raw';
            rawSpan.textContent = fi.raw;
            const arrow = document.createElement('span');
            arrow.className = 'naming-res-arrow';
            arrow.textContent = '→';
            const finSpan = document.createElement('span');
            finSpan.className = 'naming-res-pill is-ok ' + FIELD_META[key].cls;
            finSpan.textContent = fi.final;
            resEl.append(rawSpan, arrow, finSpan);
          } else {
            const finSpan = document.createElement('span');
            finSpan.className = 'naming-res-pill is-ok ' + FIELD_META[key].cls;
            finSpan.textContent = '识别为：' + fi.final;
            resEl.append(finSpan);
          }
        } else {
          const warnSpan = document.createElement('span');
          warnSpan.className = 'naming-res-pill is-miss';
          warnSpan.textContent = '未识别';
          resEl.append(warnSpan);
        }
      }
    }

    const curPrefix = $('namingPolePrefix').value;
    for (const chip of section.querySelectorAll('.naming-prefix-chip')) {
      chip.classList.toggle('active', chip.dataset.prefix === curPrefix);
    }
    const pad = Number($('namingPolePadding').value);
    const exIn = '88+1';
    let exOut = exIn;
    if (pad) exOut = exOut.replace(/^(#?)(\d+)(.*)$/, (_m, h, num, tail) => h + num.padStart(pad, '0') + tail);
    if (curPrefix && !exOut.startsWith(curPrefix)) exOut = curPrefix + exOut;
    $('namingPoleExample').textContent = exOut === exIn ? '加号杆号原样保留（如 88+1）' : `效果示例：${exIn} → ${exOut}`;

    const irMode = $('namingInfrared').value;
    for (const pill of $('namingIrCards').querySelectorAll('.naming-ir-pill')) {
      const active = pill.dataset.ir === irMode;
      pill.classList.toggle('active', active);
      pill.setAttribute('aria-checked', String(active));
    }
    const verdict = $('namingIrVerdict');
    if (info && info.fileName) {
      const isIr = N.isInfrared(p, info.fileName);
      verdict.textContent = isIr ? '示例判定：红外图' : '示例判定：可见光图';
      verdict.classList.toggle('is-ir', isIr);
    } else {
      verdict.textContent = '';
    }
  }

  function renderXray(p, info) {
    const wrap = $('namingXray');
    wrap.replaceChildren();
    if (!info.dirs.length && !info.fileName) {
      const empty = document.createElement('div');
      empty.className = 'naming-xray-empty';
      empty.textContent = '在上方粘贴一条照片完整路径，或点击「使用当前图片」即可可视化拆解每一层目录';
      wrap.append(empty);
      $('namingAssignBar').hidden = true;
      return;
    }

    const roleByDepth = new Map();
    const fileRoles = [];
    const legacyInvalid = p.inputMode === 'legacy' && !info.location.valid;
    for (const key of ['line', 'branch', 'pole']) {
      const f = info.fields[key];
      if (f.source === 'directory' && f.depth > 0) {
        if (!roleByDepth.has(f.depth)) roleByDepth.set(f.depth, []);
        roleByDepth.get(f.depth).push(key);
      } else if (f.source === 'filename') {
        fileRoles.push(key);
      }
    }

    const row = document.createElement('div');
    row.className = 'naming-xray-track';

    const maxAssignedDepth = Math.max(3, ...Array.from(roleByDepth.keys()), selectedPathTarget?.kind === 'dir' ? selectedPathTarget.depth : 0);
    const visibleDepthLimit = Math.max(4, maxAssignedDepth + 1);
    const hiddenDirs = showAllAncestors ? [] : info.dirs.filter(d => d.depth > visibleDepthLimit);
    const visibleDirs = showAllAncestors ? info.dirs : info.dirs.filter(d => d.depth <= visibleDepthLimit);

    if (hiddenDirs.length > 0) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'naming-xray-more';
      moreBtn.title = '点击展开更上层的 ' + hiddenDirs.length + ' 级目录：' + hiddenDirs.map(d => d.name).join(' / ');
      moreBtn.innerHTML = `<strong>… 前 ${hiddenDirs.length} 层</strong><span>点击展开</span>`;
      moreBtn.addEventListener('click', () => {
        showAllAncestors = true;
        renderXray(read(), N.inspectPath(read(), $('namingSample').value.trim(), ''));
      });
      row.append(moreBtn);
      const sep = document.createElement('span');
      sep.className = 'naming-xray-sep';
      sep.textContent = '/';
      row.append(sep);
    } else if (showAllAncestors && info.dirs.length > visibleDepthLimit) {
      const foldBtn = document.createElement('button');
      foldBtn.type = 'button';
      foldBtn.className = 'naming-xray-more';
      foldBtn.innerHTML = `<strong>收起上层</strong><span>仅看近端</span>`;
      foldBtn.addEventListener('click', () => {
        showAllAncestors = false;
        renderXray(read(), N.inspectPath(read(), $('namingSample').value.trim(), ''));
      });
      row.append(foldBtn);
    }

    visibleDirs.forEach((dir, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'naming-xray-sep';
        sep.textContent = '/';
        row.append(sep);
      }
      const roles = roleByDepth.get(dir.depth) || [];
      const isSelected = selectedPathTarget && selectedPathTarget.kind === 'dir' && selectedPathTarget.depth === dir.depth;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'naming-xray-chip'
        + (roles.length ? (legacyInvalid ? ' is-unmatched' : ' has-role ' + FIELD_META[roles[0]].cls) : '')
        + (isSelected ? ' is-selected' : '');
      chip.dataset.depth = String(dir.depth);
      chip.title = `点击将「${dir.name}」（向上第 ${dir.depth} 层）指定为线路、主支线或杆号`;

      const level = document.createElement('span');
      level.className = 'naming-xray-level';
      level.textContent = dir.depth === 1 ? '照片所在层 (第1层)' : `上第 ${dir.depth} 层`;

      const name = document.createElement('strong');
      name.className = 'naming-xray-name';
      name.textContent = dir.name;

      const tags = document.createElement('span');
      tags.className = 'naming-xray-roles';
      if (roles.length) {
        for (const r of roles) {
          const t = document.createElement('em');
          t.className = 'naming-role-pill ' + (legacyInvalid ? 'is-unmatched' : FIELD_META[r].cls);
          t.textContent = legacyInvalid ? '校验未通过' : FIELD_META[r].label;
          tags.append(t);
        }
      } else {
        const hint = document.createElement('em');
        hint.className = 'naming-role-pill is-idle';
        hint.textContent = '点此指定';
        tags.append(hint);
      }

      chip.append(level, name, tags);
      chip.addEventListener('click', () => {
        if (isSelected) selectedPathTarget = null;
        else selectedPathTarget = { kind: 'dir', depth: dir.depth, name: dir.name };
        renderXray(read(), N.inspectPath(read(), $('namingSample').value.trim(), ''));
      });
      row.append(chip);
    });

    if (info.fileName) {
      if (visibleDirs.length || hiddenDirs.length) {
        const sep = document.createElement('span');
        sep.className = 'naming-xray-sep';
        sep.textContent = '/';
        row.append(sep);
      }
      const isSelected = selectedPathTarget && selectedPathTarget.kind === 'file';
      const fileChip = document.createElement('button');
      fileChip.type = 'button';
      fileChip.className = 'naming-xray-chip is-file'
        + (fileRoles.length ? ' has-role ' + FIELD_META[fileRoles[0]].cls : '')
        + (isSelected ? ' is-selected' : '');

      const level = document.createElement('span');
      level.className = 'naming-xray-level';
      level.textContent = '照片文件名';

      const name = document.createElement('strong');
      name.className = 'naming-xray-name';
      name.textContent = info.fileName;

      const tags = document.createElement('span');
      tags.className = 'naming-xray-roles';
      if (fileRoles.length) {
        for (const r of fileRoles) {
          const t = document.createElement('em');
          t.className = 'naming-role-pill ' + FIELD_META[r].cls;
          t.textContent = FIELD_META[r].label;
          tags.append(t);
        }
      } else {
        const hint = document.createElement('em');
        hint.className = 'naming-role-pill is-idle';
        hint.textContent = '原文件名';
        tags.append(hint);
      }

      fileChip.append(level, name, tags);
      fileChip.addEventListener('click', () => {
        if (isSelected) selectedPathTarget = null;
        else selectedPathTarget = { kind: 'file', name: info.fileName };
        renderXray(read(), N.inspectPath(read(), $('namingSample').value.trim(), ''));
      });
      row.append(fileChip);
    }

    wrap.append(row);
    renderAssignBar();
  }

  function renderAssignBar() {
    const bar = $('namingAssignBar');
    if (!selectedPathTarget) {
      bar.hidden = true;
      bar.replaceChildren();
      return;
    }
    bar.hidden = false;
    bar.replaceChildren();

    const prompt = document.createElement('span');
    prompt.className = 'naming-assign-prompt';
    prompt.textContent = selectedPathTarget.kind === 'dir'
      ? `将「${selectedPathTarget.name}」（向上第 ${selectedPathTarget.depth} 层）设为：`
      : `从照片文件名「${selectedPathTarget.name}」读取：`;
    bar.append(prompt);

    const actions = document.createElement('div');
    actions.className = 'naming-assign-btns';

    for (const key of ['line', 'branch', 'pole']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn naming-assign-btn ' + FIELD_META[key].cls;
      btn.textContent = '设为' + FIELD_META[key].label;
      btn.addEventListener('click', () => {
        $('namingInputMode').value = 'mapped';
        if (selectedPathTarget.kind === 'dir') {
          $('naming-' + key + '-source').value = 'directory';
          $('naming-' + key + '-depth').value = String(selectedPathTarget.depth);
        } else {
          $('naming-' + key + '-source').value = 'filename';
          const details = section.querySelector('.naming-field-' + key + ' .naming-cleanup-details');
          if (details) details.open = true;
        }
        selectedPathTarget = null;
        markDirty(`已将${FIELD_META[key].label}来源更新；确认预览后点击“保存并应用方案”。`);
        preview();
      });
      actions.append(btn);
    }

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = '取消';
    cancel.addEventListener('click', () => {
      selectedPathTarget = null;
      preview();
    });
    actions.append(cancel);
    bar.append(actions);
  }

  function renderDiagnostic(p, input) {
    const banner = $('namingDiagBanner');
    const diag = N.diagnose(p, input, '');
    if (!diag) {
      banner.hidden = true;
      banner.replaceChildren();
      return;
    }
    banner.hidden = false;
    banner.replaceChildren();

    const textWrap = document.createElement('div');
    textWrap.className = 'naming-diag-text';
    const strong = document.createElement('strong');
    strong.textContent = diag.title;
    const desc = document.createElement('span');
    desc.textContent = diag.detail;
    textWrap.append(strong, desc);
    banner.append(textWrap);

    if (diag.action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn primary naming-diag-btn';
      btn.textContent = diag.actionLabel;
      btn.addEventListener('click', () => {
        if (diag.action === 'switch-line-pole') {
          const target = draft.profiles.find(x => x.id === 'line-pole');
          if (target) {
            capture();
            editing = target.id;
            selectedPathTarget = null;
            render();
            status('已切换到「线路／数字杆号（无主支线）」，确认预览后点击“保存并应用方案”。');
          }
        } else if (diag.action === 'switch-smart') {
          const target = draft.profiles.find(x => x.id === 'smart-auto');
          if (target) {
            capture();
            editing = target.id;
            selectedPathTarget = null;
            render();
          } else {
            $('namingInputMode').value = 'smart';
            $('namingAdvancedPanel').open = false;
            markDirty();
            preview();
          }
          status('已切换到「全能智能识别」，点击“保存并应用方案”即可生效。');
        } else if (diag.action === 'remove-branch-token') {
          $('namingTemplate').value = N.removeTokenFromTemplate($('namingTemplate').value, 'branch');
          markDirty('已自动从成果格式中移除 {主支线}；确认预览后点击“保存并应用方案”。');
          preview();
        }
      });
      banner.append(btn);
    }
  }

  function renderComposer(template) {
    const wrap = $('namingComposer');
    wrap.replaceChildren();
    const parts = N.parseTemplateParts(template);
    const tokenIndices = [];
    parts.forEach((p, idx) => {
      if (p.type === 'token') tokenIndices.push(idx);
    });

    const usedKeys = new Set(parts.filter(p => p.type === 'token' && p.key).map(p => p.key));
    for (const btn of $('namingTokens').querySelectorAll('.naming-token-add')) {
      btn.classList.toggle('is-used', usedKeys.has(btn.dataset.tokenKey));
    }

    const curSep = detectPreferredSep(template);
    for (const btn of section.querySelectorAll('.naming-sep-btn')) {
      btn.classList.toggle('active', btn.dataset.sep === curSep);
    }

    if (!parts.length) {
      const hint = document.createElement('span');
      hint.className = 'naming-composer-empty';
      hint.textContent = '点击下方字段按钮添加命名积木…';
      wrap.append(hint);
      return;
    }

    const rebuildFromTokens = newParts => {
      $('namingTemplate').value = newParts.map(x => (x.type === 'token' ? x.raw : x.value)).join('');
      markDirty();
      preview();
    };

    const swapTokens = (posA, posB) => {
      if (posA < 0 || posB < 0 || posA >= tokenIndices.length || posB >= tokenIndices.length || posA === posB) return;
      const next = parts.map(x => ({ ...x }));
      const idxA = tokenIndices[posA];
      const idxB = tokenIndices[posB];
      const temp = next[idxA];
      next[idxA] = next[idxB];
      next[idxB] = temp;
      rebuildFromTokens(next);
    };

    const moveToken = (fromPos, toPos) => {
      if (fromPos === toPos || fromPos < 0 || toPos < 0 || fromPos >= tokenIndices.length || toPos >= tokenIndices.length) return;
      const orderedTokens = tokenIndices.map(i => parts[i]);
      const [moved] = orderedTokens.splice(fromPos, 1);
      orderedTokens.splice(toPos, 0, moved);
      const next = parts.map(x => ({ ...x }));
      tokenIndices.forEach((partIdx, k) => {
        next[partIdx] = orderedTokens[k];
      });
      rebuildFromTokens(next);
    };

    parts.forEach((part, partIdx) => {
      if (part.type === 'text') {
        const sep = document.createElement('span');
        sep.className = 'naming-comp-sep';
        sep.textContent = part.value === ' ' ? '␣' : part.value;
        sep.title = part.value === ' ' ? '空格分隔符' : '固定连接字符：' + part.value;
        wrap.append(sep);
        return;
      }

      const tokenPos = tokenIndices.indexOf(partIdx);
      const cls = part.key ? (FIELD_META[part.key]?.cls || 'tok-original') : 'tok-unknown';
      const chip = document.createElement('div');
      chip.className = 'naming-comp-chip ' + cls + (part.unknown ? ' is-unknown' : '');
      chip.draggable = true;
      chip.dataset.tokenPos = String(tokenPos);

      chip.addEventListener('dragstart', e => {
        dragTokenIdx = tokenPos;
        chip.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(tokenPos));
        }
      });
      chip.addEventListener('dragend', () => {
        dragTokenIdx = -1;
        chip.classList.remove('is-dragging');
        wrap.querySelectorAll('.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
      });
      chip.addEventListener('dragover', e => {
        if (dragTokenIdx < 0 || dragTokenIdx === tokenPos) return;
        e.preventDefault();
        chip.classList.add('is-drag-over');
      });
      chip.addEventListener('dragleave', () => chip.classList.remove('is-drag-over'));
      chip.addEventListener('drop', e => {
        e.preventDefault();
        chip.classList.remove('is-drag-over');
        if (dragTokenIdx >= 0 && dragTokenIdx !== tokenPos) moveToken(dragTokenIdx, tokenPos);
      });

      const leftBtn = document.createElement('button');
      leftBtn.type = 'button';
      leftBtn.className = 'naming-comp-act';
      leftBtn.textContent = '‹';
      leftBtn.title = '左移一位';
      leftBtn.disabled = tokenPos === 0;
      leftBtn.addEventListener('click', () => swapTokens(tokenPos, tokenPos - 1));

      const label = document.createElement('span');
      label.className = 'naming-comp-label';
      label.textContent = part.label;

      const rightBtn = document.createElement('button');
      rightBtn.type = 'button';
      rightBtn.className = 'naming-comp-act';
      rightBtn.textContent = '›';
      rightBtn.title = '右移一位';
      rightBtn.disabled = tokenPos === tokenIndices.length - 1;
      rightBtn.addEventListener('click', () => swapTokens(tokenPos, tokenPos + 1));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'naming-comp-act is-del';
      delBtn.textContent = '×';
      delBtn.title = '移除此字段';
      delBtn.disabled = tokenIndices.length <= 1;
      delBtn.addEventListener('click', () => {
        const next = parts.slice();
        const prevIsText = partIdx > 0 && next[partIdx - 1].type === 'text';
        const nextIsText = partIdx + 1 < next.length && next[partIdx + 1].type === 'text';
        if (prevIsText && nextIsText) next.splice(partIdx, 2);
        else if (prevIsText && partIdx === next.length - 1) next.splice(partIdx - 1, 2);
        else if (partIdx === 0 && nextIsText) next.splice(0, 2);
        else next.splice(partIdx, 1);
        rebuildFromTokens(next);
      });

      chip.append(leftBtn, label, rightBtn, delBtn);
      wrap.append(chip);
    });

    const ext = document.createElement('span');
    ext.className = 'naming-comp-ext';
    ext.textContent = '.jpg';
    wrap.append(ext);
  }

  function sample() {
    const s = api.sample();
    $('namingSample').value = N.pathParts(s.path, s.root).join('/');
    customSampleTouched = false;
    selectedPathTarget = null;
    showAllAncestors = false;
    preview();
  }

  function preview() {
    const rawProfile = read();
    const input = $('namingSample').value.trim();
    const info = N.inspectPath(rawProfile, input, '');
    controls(rawProfile, info);
    renderXray(rawProfile, info);
    renderDiagnostic(rawProfile, input);
    renderComposer(rawProfile.template);

    const pathHint = $('namingPreviewPathHint');
    if (pathHint) {
      pathHint.textContent = input
        ? '当前预览路径：' + input + (info.matchedRule ? `（命中分目录规则：含「${info.matchedRule.match}」）` : '')
        : '确认识别结果与三份输出文件名无误后，点击保存并应用';
    }

    const target = $('namingPreview');
    target.replaceChildren();
    try {
      const p = N.validateProfile(rawProfile);
      renderStructureTable(p);
      const location = N.parseLocation(p, input, '');
      const s = api.sample();
      const rule = s.rule || { component: '绝缘子', description: '破损', severity: '严重', explicitSeverity: true };
      const origFile = input.split(/[\\/]/).pop();
      const name = N.format(p, location, rule, origFile, false, input);
      const coloredParts = N.formatParts(p, location, rule, origFile, input);

      const fieldsRow = document.createElement('div');
      fieldsRow.className = 'naming-pv-fields';
      const fieldSummaries = [
        { cls: 'tok-line', text: '线路：' + (location.line || '未识别'), ok: !!location.line },
        { cls: 'tok-branch', text: '主支线：' + (location.branch || '不使用／未识别'), ok: !!location.branch, muted: (p.inputMode === 'mapped' && p.fields.branch.source === 'none') || ((p.inputMode === 'smart' || p.inputMode === 'simple') && !location.branch) },
        { cls: 'tok-pole', text: '杆号：' + (location.pole || '未识别'), ok: !!location.pole }
      ];
      for (const item of fieldSummaries) {
        const pill = document.createElement('span');
        pill.className = 'naming-pv-pill ' + item.cls + (item.muted ? ' is-muted' : item.ok ? '' : ' is-miss');
        pill.textContent = item.text;
        fieldsRow.append(pill);
      }
      if (info.matchedRule) {
        const matchPill = document.createElement('span');
        matchPill.className = 'naming-pv-pill naming-pv-subrule-hit';
        matchPill.textContent = '命中专属规则：' + info.matchedRule.match;
        fieldsRow.append(matchPill);
      }
      target.append(fieldsRow);

      const hero = document.createElement('div');
      hero.className = 'naming-pv-filename';
      for (const part of coloredParts) {
        const span = document.createElement('span');
        if (part.type === 'token') {
          span.className = 'naming-pv-seg ' + (part.key ? (FIELD_META[part.key]?.cls || 'tok-original') : '');
          span.textContent = part.value;
          span.title = part.label;
        } else if (part.type === 'ext') {
          span.className = 'naming-pv-ext';
          span.textContent = part.value;
        } else {
          span.className = 'naming-pv-sep';
          span.textContent = part.value;
        }
        hero.append(span);
      }
      target.append(hero);

      const note = document.createElement('p');
      note.className = 'naming-pv-note';
      note.textContent = s.rule
        ? '采用当前选中的缺陷规则'
        : '预览示例标签：绝缘子／破损／严重（保存时使用实际选中的标签）';
      target.append(note);

      const tree = document.createElement('div');
      tree.className = 'naming-pv-tree';
      for (const dir of ['大图', '小图', '原图']) {
        const row = document.createElement('div');
        row.className = 'naming-pv-tree-row';
        const badge = document.createElement('span');
        badge.className = 'naming-pv-dir';
        badge.textContent = dir + ' / ';
        const fname = document.createElement('span');
        fname.className = 'naming-pv-file';
        fname.textContent = name;
        row.append(badge, fname);
        if (dir === '原图') {
          const tag = document.createElement('span');
          tag.className = 'naming-pv-rawtag';
          tag.textContent = '原始字节无损复制';
          row.append(tag);
        }
        tree.append(row);
      }
      target.append(tree);
      target.classList.remove('naming-error');
    } catch (e) {
      const errWrap = document.createElement('div');
      errWrap.className = 'naming-pv-error';
      errWrap.textContent = '预览：' + e.message;
      target.append(errWrap);
      target.classList.add('naming-error');
    }

    $('namingManual').textContent = api.sample().location
      ? '提示：当前打开的图片有手动填写的位置信息，实际保存沿用手动位置；如需按新方案重新读取，点击右侧位置信息中的“重新读取目录”。'
      : '';
    syncDirtyUi();
  }

  // Hero 3-Mode Cards click handling
  const BUILTIN_IDS = new Set(['legacy', 'line-pole', 'smart-auto', 'simple-original']);
  for (const card of section.querySelectorAll('.naming-hero-card')) {
    card.addEventListener('click', () => {
      const hero = card.dataset.hero;
      const curMode = $('namingInputMode').value;
      const canSwitchBuiltin = BUILTIN_IDS.has(editing) && !isDirty();
      if (hero === 'simple') {
        const builtin = draft.profiles.find(x => x.id === 'simple-original');
        if (canSwitchBuiltin && builtin && editing !== 'simple-original') {
          editing = builtin.id;
          selectedPathTarget = null;
          render();
          status('已切换到「极简原名（原文件名 + 缺陷）」，点击“保存并应用方案”即可生效。');
          return;
        }
        $('namingInputMode').value = 'simple';
        if (!$('namingTemplate').value.includes('{原文件名}') && !$('namingTemplate').value.includes('{original}')) {
          $('namingTemplate').value = '{原文件名}-{部件}-{缺陷}';
        }
        if ($('namingInfrared').value === 'trailing') $('namingInfrared').value = 'marker';
        $('namingAdvancedPanel').open = false;
        markDirty('已切换为「极简原名」模式；确认下方预览后点击“保存并应用方案”。');
      } else if (hero === 'smart') {
        const builtin = draft.profiles.find(x => x.id === 'smart-auto');
        if (canSwitchBuiltin && builtin && editing !== 'smart-auto') {
          editing = builtin.id;
          selectedPathTarget = null;
          render();
          status('已切换到「全能智能识别（多结构自动适配）」，点击“保存并应用方案”即可生效。');
          return;
        }
        $('namingInputMode').value = 'smart';
        if ($('namingTemplate').value === '{原文件名}-{部件}-{缺陷}' || $('namingTemplate').value === '{原文件名}-{部件}-{缺陷}-{等级}') {
          $('namingTemplate').value = '{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}';
        }
        if ($('namingInfrared').value === 'trailing') $('namingInfrared').value = 'marker';
        $('namingAdvancedPanel').open = false;
        markDirty('已切换为「全能智能识别」模式；确认下方预览后点击“保存并应用方案”。');
      } else {
        if (curMode !== 'legacy' && curMode !== 'mapped') {
          $('namingInputMode').value = 'mapped';
          markDirty('已切换到高级层级映射，可在下方逐层配置。');
        }
        $('namingAdvancedPanel').open = true;
      }
      preview();
    });
  }

  $('namingAddSubRule').addEventListener('click', () => addSubRule());

  section.addEventListener('input', event => {
    const t = event.target;
    if (t.id === 'namingImportFile' || t.id === 'namingProfile' || t.classList.contains('naming-subrule-preset')) return;
    if (t.id === 'namingSample') {
      customSampleTouched = true;
      selectedPathTarget = null;
      preview();
      return;
    }
    if (t.closest('.naming-field-source-area')) {
      $('namingInputMode').value = 'mapped';
    }
    if (t.id === 'naming-branch-source' && t.value === 'none') {
      const cleaned = N.removeTokenFromTemplate($('namingTemplate').value, 'branch');
      if (cleaned !== $('namingTemplate').value) {
        $('namingTemplate').value = cleaned;
        markDirty('已关闭主支线，并自动从成果格式中移除 {主支线}；确认预览后点击“保存并应用方案”。');
        preview();
        return;
      }
    }
    if (t.id === 'namingName') {
      const activeCardTitle = section.querySelector(`.naming-scheme-card[data-profile-id="${CSS.escape(editing)}"] strong`);
      if (activeCardTitle) activeCardTitle.textContent = t.value || '未命名方案';
    }
    markDirty();
    preview();
  });

  // Segmented advanced mode buttons
  for (const btn of section.querySelectorAll('.naming-seg-btn')) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if ($('namingInputMode').value === mode) return;
      $('namingInputMode').value = mode;
      markDirty();
      preview();
    });
  }

  $('namingBranchQuickToggle').addEventListener('click', () => {
    const srcEl = $('naming-branch-source');
    const isCurrentlyEnabled = $('namingInputMode').value === 'legacy' || srcEl.value !== 'none';
    $('namingInputMode').value = 'mapped';
    if (isCurrentlyEnabled) {
      srcEl.value = 'none';
      $('namingTemplate').value = N.removeTokenFromTemplate($('namingTemplate').value, 'branch');
      markDirty('已关闭主支线，并自动从成果格式中移除 {主支线}；点击“保存并应用方案”后生效。');
    } else {
      srcEl.value = 'directory';
      markDirty('已启用主支线；可在下方选择层级，并在成果格式中添加 {主支线}。');
    }
    preview();
  });

  for (const btn of section.querySelectorAll('.naming-step-dec, .naming-step-inc')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const input = $('naming-' + key + '-depth');
      const delta = btn.classList.contains('naming-step-inc') ? 1 : -1;
      input.value = String(Math.max(1, Math.min(12, (Number(input.value) || 1) + delta)));
      $('namingInputMode').value = 'mapped';
      markDirty();
      preview();
    });
  }

  for (const chip of section.querySelectorAll('.naming-prefix-chip')) {
    chip.addEventListener('click', () => {
      $('namingPolePrefix').value = chip.dataset.prefix;
      markDirty();
      preview();
    });
  }

  for (const btn of section.querySelectorAll('.naming-sep-btn')) {
    btn.addEventListener('click', () => {
      $('namingTemplate').value = N.replaceSeparators($('namingTemplate').value, btn.dataset.sep);
      markDirty();
      preview();
    });
  }

  $('namingProfile').addEventListener('change', () => {
    capture();
    editing = $('namingProfile').value;
    selectedPathTarget = null;
    render();
    status('已切换编辑方案，点击“保存并应用方案”后生效。');
  });

  $('namingClone').addEventListener('click', () => {
    if (draft.profiles.length >= 20) {
      status('最多保存 20 个方案，请先删除不再使用的方案。', true);
      return;
    }
    const p = read();
    p.id = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    p.name = p.name.slice(0, 72) + ' 副本';
    draft.profiles.push(p);
    editing = p.id;
    selectedPathTarget = null;
    render();
    $('namingName').focus();
    $('namingName').select();
    status('新方案待保存，可先修改名称和格式；原方案保持不变。');
  });

  $('namingDelete').addEventListener('click', () => {
    if (draft.profiles.length < 2) return;
    draft.profiles = draft.profiles.filter(p => p.id !== editing);
    editing = draft.profiles[0].id;
    draft.activeId = editing;
    selectedPathTarget = null;
    render();
    status('删除待保存；点击“保存并应用方案”后生效。');
  });

  $('namingRevert').addEventListener('click', () => {
    draft = api.get();
    editing = draft.activeId;
    selectedPathTarget = null;
    render();
    status('已撤销未保存修改，恢复为当前生效方案。');
  });

  $('namingCurrent').addEventListener('click', sample);

  $('namingApply').addEventListener('click', async () => {
    const button = $('namingApply');
    button.disabled = true;
    try {
      capture();
      draft.activeId = editing;
      const next = N.validateStore(draft);
      draft = await api.apply(next);
      editing = draft.activeId;
      render();
      status('已保存并应用：' + profile().name + '。重新启动后继续使用此方案。');
    } catch (e) {
      status('未应用：' + e.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $('namingExport').addEventListener('click', () => {
    try {
      capture();
      const data = N.validateStore({ ...draft, activeId: editing });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '巡检命名方案.json';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      status('已导出全部命名方案。缺陷标签模板仍在原有“规则与模板”中单独管理。');
    } catch (e) {
      status('无法导出：' + e.message, true);
    }
  });

  $('namingImport').addEventListener('click', () => $('namingImportFile').click());

  $('namingImportFile').addEventListener('change', async event => {
    try {
      const file = event.target.files[0];
      if (!file) return;
      if (file.size > 1024 * 1024) throw Error('命名方案文件不能超过 1 MB');
      const next = N.validateStore(JSON.parse(await file.text()));
      draft = next;
      editing = draft.activeId;
      selectedPathTarget = null;
      render();
      status('已读取方案文件，检查预览后点击“保存并应用方案”。');
    } catch (e) {
      status('导入失败，当前方案保持不变：' + e.message, true);
    } finally {
      event.target.value = '';
    }
  });

  // Auto-refresh sample & multi-structure table when Settings opens or dataset changes
  const settingsPanel = $('settingsPanel');
  if (settingsPanel && window.MutationObserver) {
    let wasOpen = settingsPanel.classList.contains('show');
    new MutationObserver(() => {
      const nowOpen = settingsPanel.classList.contains('show');
      if (nowOpen && !wasOpen) {
        if (!customSampleTouched) sample();
        else preview();
      }
      wasOpen = nowOpen;
    }).observe(settingsPanel, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('xunjian-dataset-changed', () => {
    if ($('settingsPanel')?.classList.contains('show')) {
      if (!customSampleTouched) sample();
      else preview();
    }
  });

  render();
  sample();
})();
