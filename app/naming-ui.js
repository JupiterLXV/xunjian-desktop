(function () {
  'use strict';
  const N = window.NamingRules;
  const api = window.XunjianDesktop.naming;
  const $ = id => document.getElementById(id);

  let draft = api.get();
  let editing = draft.activeId;
  let customSampleTouched = false;
  let selectedPathTarget = null; // { kind: 'dir', depth, name } | { kind: 'file', name }
  let showAllAncestors = false;
  let dragTokenIdx = -1;

  const FIELD_META = {
    line: { label: '线路', short: '线路', cls: 'tok-line', placeholder: '例如：110kV多阳一线' },
    branch: { label: '主支线', short: '主支线', cls: 'tok-branch', placeholder: '例如：良久支线' },
    pole: { label: '杆号', short: '杆号', cls: 'tok-pole', placeholder: '例如：#001' },
    component: { label: '部件', short: '部件', cls: 'tok-component' },
    description: { label: '缺陷', short: '缺陷', cls: 'tok-description' },
    severity: { label: '等级', short: '等级', cls: 'tok-severity' },
    original: { label: '原文件名', short: '原文件名', cls: 'tok-original' }
  };

  const INFRARED_MODES = [
    { value: 'marker', title: '相机 _T_ 标记', desc: '识别 _T 或 _T_附加字符（推荐新机）', example: 'DJI_0001_T_abc.JPG' },
    { value: 'trailing', title: '旧版末尾 T', desc: '仅文件名末尾为 T 时判为红外', example: 'DJI_0001_T.JPG' },
    { value: 'none', title: '不按名称区分', desc: '所有照片均正常显示，不跳过红外', example: '全部照片可见' }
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
      <p class="settings-help">不同地区目录结构不同？只需点选下方路径卡片并排好文件名积木，即可实时预览三图命名。修改仅影响之后的识别与保存，不改动已有成果。</p>
    </div>

    <!-- 方案选择卡片 -->
    <div class="naming-scheme-bar">
      <div id="namingSchemeCards" class="naming-scheme-cards" role="radiogroup" aria-label="快捷切换命名方案"></div>
      <div class="naming-row naming-scheme-meta">
        <div class="naming-inline-group">
          <label for="namingProfile">方案列表</label>
          <select id="namingProfile"></select>
        </div>
        <div class="naming-inline-group naming-name-group">
          <label for="namingName">方案名称</label>
          <input id="namingName" maxlength="80" placeholder="给方案起个好记的名字">
        </div>
        <div class="naming-inline-btns">
          <button class="btn" type="button" id="namingClone" title="基于当前编辑内容复制出一个新方案，原方案保持不变">另存新方案</button>
          <button class="btn" type="button" id="namingDelete" title="删除当前编辑的方案">删除方案</button>
        </div>
      </div>
      <div class="naming-mode-strip">
        <span class="naming-mode-label">识别方式</span>
        <div class="naming-segmented" role="group" aria-label="目录识别方式">
          <button type="button" class="naming-seg-btn" data-mode="legacy">传统三级校验<small>线路 / 主支线 / #杆号</small></button>
          <button type="button" class="naming-seg-btn" data-mode="mapped">自定义映射<small>任意层级 / 文件名 / 固定值</small></button>
        </div>
        <select id="namingInputMode" class="naming-sr-select" aria-label="识别方式">
          <option value="legacy">旧版三级目录校验</option>
          <option value="mapped">按下方字段读取</option>
        </select>
      </div>
    </div>

    <!-- 第 1 步：点选示例路径映射 -->
    <div class="naming-step-card">
      <div class="naming-step-head">
        <span class="naming-step-num">1</span>
        <div class="naming-step-title">
          <strong>点选示例路径，指定每层目录代表什么</strong>
          <span>直接点击下方文件夹卡片，一键设为「线路 / 主支线 / 杆号」，不用心算第几层</span>
        </div>
        <button id="namingCurrent" type="button" class="btn naming-btn-sm">使用当前图片</button>
      </div>

      <div class="naming-sample-bar">
        <label class="naming-sample-label" for="namingSample">测试路径</label>
        <textarea id="namingSample" rows="2" spellcheck="false" placeholder="可粘贴任意 Windows 或 NAS 完整照片路径进行实时测试"></textarea>
      </div>

      <div id="namingXray" class="naming-xray" aria-label="路径层级可视化拆解"></div>
      <div id="namingAssignBar" class="naming-assign-bar" hidden></div>
      <div id="namingDiagBanner" class="naming-diag-banner" hidden></div>

      <div id="namingLegacyBanner" class="naming-legacy-banner" hidden>
        <span>当前采用 <b>传统三级固定校验</b>（固定按 <code>线路 / 主支线 / #杆号</code> 识别）。如需修改目录层级、去掉主支线或去除括号备注，直接点击上方路径卡片或修改下方任意来源，系统会自动切换为「自定义映射」。</span>
      </div>

      <div id="namingFields" class="naming-fields"></div>
    </div>

    <!-- 第 2 步：可视化积木编排成果文件名 -->
    <div class="naming-step-card">
      <div class="naming-step-head">
        <span class="naming-step-num">2</span>
        <div class="naming-step-title">
          <strong>编排成果文件名与红外识别</strong>
          <span>拖拽积木或点左右箭头即可调换字段顺序，自动补齐 .jpg 扩展名</span>
        </div>
        <div class="naming-sep-group" role="group" aria-label="一键切换连接分隔符">
          <span class="naming-sep-label">连接符</span>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep="-" title="将字段之间的分隔符统一改为短横线 -">-</button>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep="_" title="将字段之间的分隔符统一改为下划线 _">_</button>
          <button type="button" class="mini-tool-btn naming-sep-btn" data-sep=" " title="将字段之间的分隔符统一改为空格">空格</button>
        </div>
      </div>

      <div id="namingComposer" class="naming-composer" aria-label="成果文件名积木编排"></div>

      <div class="naming-token-bar">
        <span class="naming-token-hint">点击添加字段：</span>
        <div id="namingTokens" class="naming-tokens" aria-label="插入命名字段"></div>
      </div>

      <div class="naming-raw-template-row">
        <label class="naming-raw-label" for="namingTemplate">格式表达式</label>
        <input id="namingTemplate" maxlength="240" class="naming-template" spellcheck="false" placeholder="{线路}-{杆号}-{部件}-{缺陷}-{等级}">
      </div>

      <div class="naming-ir-box">
        <div class="naming-ir-head">
          <label for="namingInfrared" class="naming-ir-title">红外图识别方式</label>
          <span id="namingIrVerdict" class="naming-ir-verdict"></span>
        </div>
        <div id="namingIrCards" class="naming-ir-cards" role="radiogroup" aria-label="红外图识别方式"></div>
        <select id="namingInfrared" class="naming-sr-select" aria-label="红外图识别">
          <option value="trailing">旧版：文件名末尾 T</option>
          <option value="marker">相机标记：_T 或 _T_附加字符</option>
          <option value="none">不按名称区分</option>
        </select>
      </div>
    </div>

    <!-- 第 3 步：所见即所得成果预览与操作 -->
    <div class="naming-step-card naming-step-preview">
      <div class="naming-step-head">
        <span class="naming-step-num">3</span>
        <div class="naming-step-title">
          <strong>实时效果预览</strong>
          <span>确认下方识别字段与三份输出文件名无误后，点击保存即可生效</span>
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

  // Build 3 structured, color-coded field cards (line, branch, pole).
  // Preserve `.naming-field` class & order and `<details><summary>` structure for full compatibility.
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

  // Populate infrared cards
  const irCards = $('namingIrCards');
  for (const item of INFRARED_MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'naming-ir-card';
    btn.dataset.ir = item.value;
    btn.setAttribute('role', 'radio');
    btn.innerHTML = `<strong>${item.title}</strong><span>${item.desc}</span><code>${item.example}</code>`;
    btn.addEventListener('click', () => {
      $('namingInfrared').value = item.value;
      markDirty();
      preview();
    });
    irCards.append(btn);
  }

  // Populate add-token buttons inside #namingTokens
  for (const [key, name] of Object.entries(N.names)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn naming-token-add ' + FIELD_META[key].cls;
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

  function read() {
    const p = N.clone(profile());
    p.name = $('namingName').value;
    p.inputMode = $('namingInputMode').value;
    p.template = $('namingTemplate').value;
    p.infrared = $('namingInfrared').value;
    p.pole = { prefix: $('namingPolePrefix').value, padding: Number($('namingPolePadding').value) };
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
    status(msg || '修改尚未应用；确认下方预览无误后点击“保存并应用方案”。');
    syncDirtyUi();
  }

  function schemeSummary(p) {
    if (p.inputMode === 'legacy') return '线路 / 主支线 / #杆号';
    const pieces = [];
    for (const key of ['line', 'branch', 'pole']) {
      const f = p.fields[key];
      if (f.source === 'none') continue;
      pieces.push(FIELD_META[key].label);
    }
    return pieces.join(' / ') + (p.fields.branch.source === 'none' ? '（无主支线）' : '');
  }

  function renderSchemeCards() {
    const savedActiveId = api.get().activeId;
    const wrap = $('namingSchemeCards');
    wrap.replaceChildren();
    for (const item of draft.profiles) {
      const isEditing = item.id === editing;
      const isActive = item.id === savedActiveId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'naming-scheme-card' + (isEditing ? ' is-editing' : '') + (isActive ? ' is-active' : '');
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isEditing));
      card.dataset.profileId = item.id;

      const top = document.createElement('div');
      top.className = 'naming-scheme-card-top';
      const title = document.createElement('strong');
      title.textContent = item.name;
      top.append(title);
      if (isActive) {
        const badge = document.createElement('span');
        badge.className = 'naming-pill-active';
        badge.textContent = '使用中';
        top.append(badge);
      }

      const sub = document.createElement('div');
      sub.className = 'naming-scheme-card-sub';
      sub.textContent = schemeSummary(item);

      card.append(top, sub);
      card.addEventListener('click', () => {
        if (item.id === editing) return;
        capture();
        editing = item.id;
        selectedPathTarget = null;
        render();
        status('已切换编辑方案，点击“保存并应用方案”后生效。');
      });
      wrap.append(card);
    }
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
    $('namingDelete').disabled = draft.profiles.length === 1;
    renderSchemeCards();
    preview();
  }

  function controls(p, info) {
    const isLegacy = p.inputMode === 'legacy';
    $('namingLegacyBanner').hidden = !isLegacy;
    for (const btn of section.querySelectorAll('.naming-seg-btn')) {
      const active = btn.dataset.mode === p.inputMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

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

      // Depth live folder name hint
      const depthHint = $('naming-' + key + '-depth-hint');
      if (source === 'directory' && info) {
        const d = Number(depthEl.value);
        const match = info.dirs.find(x => x.depth === d);
        depthHint.textContent = match ? '↳ ' + match.name : '↳ 超出示例层数';
        depthHint.classList.toggle('is-warn', !match);
      } else {
        depthHint.textContent = '';
      }

      // Cleanup active badge
      const f = p.fields[key];
      const activeCleanups = [];
      if (f.stripRemark) activeCleanups.push('去括号备注');
      if (f.delimiter) activeCleanups.push(`按「${f.delimiter}」取第 ${f.segment} 段`);
      if (f.trimPrefix) activeCleanups.push(`去前缀`);
      if (f.trimSuffix) activeCleanups.push(`去后缀`);
      const badge = $('naming-' + key + '-cleanup-badge');
      badge.textContent = activeCleanups.length ? '已启用：' + activeCleanups.join(' · ') : '默认保留原文';
      badge.classList.toggle('is-active', activeCleanups.length > 0);

      // Hide cleanup details if branch is disabled
      const details = card.querySelector('.naming-cleanup-details');
      if (details) details.hidden = source === 'none';

      // Live extracted result pill in card header
      const resEl = $('naming-' + key + '-result');
      resEl.replaceChildren();
      if (!isLegacy && source === 'none') {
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

    // Pole prefix quick chips & live example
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

    // Infrared cards & verdict
    const irMode = $('namingInfrared').value;
    for (const card of $('namingIrCards').querySelectorAll('.naming-ir-card')) {
      const active = card.dataset.ir === irMode;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
    }
    const verdict = $('namingIrVerdict');
    if (info && info.fileName) {
      const isIr = N.isInfrared(p, info.fileName);
      verdict.textContent = isIr
        ? `示例文件判定：红外图（开启“跳过红外”时隐藏）`
        : `示例文件判定：可见光图 ✓`;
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
      foldBtn.title = '收起更上层的系统路径目录';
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
      if (info.dirs.length) {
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
      fileChip.title = '点击从照片原文件名读取字段';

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
            status('已切换到「线路／数字杆号（无主支线）」，确认下方预览无误后点击“保存并应用方案”。');
          }
        } else if (diag.action === 'switch-mapped') {
          $('namingInputMode').value = 'mapped';
          markDirty('已切换为自定义映射；现在可以点击上方文件夹卡片直接绑定字段。');
          preview();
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

    // Update active state on add-token buttons
    const usedKeys = new Set(parts.filter(p => p.type === 'token' && p.key).map(p => p.key));
    for (const btn of $('namingTokens').querySelectorAll('.naming-token-add')) {
      btn.classList.toggle('is-used', usedKeys.has(btn.dataset.tokenKey));
    }

    // Update quick separator buttons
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

    const rebuildFromTokens = (newParts) => {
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
      const cls = part.key ? FIELD_META[part.key].cls : 'tok-unknown';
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
        if (prevIsText && nextIsText) {
          next.splice(partIdx, 2);
        } else if (prevIsText && partIdx === next.length - 1) {
          next.splice(partIdx - 1, 2);
        } else if (partIdx === 0 && nextIsText) {
          next.splice(0, 2);
        } else {
          next.splice(partIdx, 1);
        }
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

    const target = $('namingPreview');
    target.replaceChildren();
    try {
      const p = N.validateProfile(rawProfile);
      const location = N.parseLocation(p, input, '');
      const s = api.sample();
      const rule = s.rule || { component: '绝缘子', description: '破损', severity: '一般' };
      const origFile = input.split(/[\\/]/).pop();
      const name = N.format(p, location, rule, origFile);
      const coloredParts = N.formatParts(p, location, rule, origFile);

      // 1. Extracted location summary (exact text preserved for accessibility & tests)
      const fieldsRow = document.createElement('div');
      fieldsRow.className = 'naming-pv-fields';
      const fieldSummaries = [
        { cls: 'tok-line', text: '线路：' + (location.line || '未识别'), ok: !!location.line },
        { cls: 'tok-branch', text: '主支线：' + (location.branch || '不使用／未识别'), ok: !!location.branch, muted: p.inputMode === 'mapped' && p.fields.branch.source === 'none' },
        { cls: 'tok-pole', text: '杆号：' + (location.pole || '未识别'), ok: !!location.pole }
      ];
      for (const item of fieldSummaries) {
        const pill = document.createElement('span');
        pill.className = 'naming-pv-pill ' + item.cls + (item.muted ? ' is-muted' : item.ok ? '' : ' is-miss');
        pill.textContent = item.text;
        fieldsRow.append(pill);
      }
      target.append(fieldsRow);

      // 2. Color-coded assembled filename hero preview
      const hero = document.createElement('div');
      hero.className = 'naming-pv-filename';
      for (const part of coloredParts) {
        const span = document.createElement('span');
        if (part.type === 'token') {
          span.className = 'naming-pv-seg ' + (part.key ? FIELD_META[part.key].cls : '');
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

      // 3. Rule note
      const note = document.createElement('p');
      note.className = 'naming-pv-note';
      note.textContent = s.rule
        ? '采用当前选中的缺陷规则'
        : '预览示例标签：绝缘子／破损／一般（保存时使用实际选中的标签）';
      target.append(note);

      // 4. Three output directories tree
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

  // Event bindings
  section.addEventListener('input', event => {
    const t = event.target;
    if (t.id === 'namingImportFile' || t.id === 'namingProfile') return;
    if (t.id === 'namingSample') {
      customSampleTouched = true;
      selectedPathTarget = null;
      preview();
      return;
    }
    if (t.closest('.naming-field-source-area')) {
      $('namingInputMode').value = 'mapped';
    }
    if (t.id === 'naming-branch-source') {
      if (t.value === 'none') {
        const cleaned = N.removeTokenFromTemplate($('namingTemplate').value, 'branch');
        if (cleaned !== $('namingTemplate').value) {
          $('namingTemplate').value = cleaned;
          markDirty('已关闭主支线，并自动从成果格式中移除 {主支线}；确认预览后点击“保存并应用方案”。');
          preview();
          return;
        }
      }
    }
    if (t.id === 'namingName') {
      // Keep active scheme card title in sync live
      const activeCardTitle = section.querySelector(`.naming-scheme-card[data-profile-id="${CSS.escape(editing)}"] strong`);
      if (activeCardTitle) activeCardTitle.textContent = t.value || '未命名方案';
    }
    markDirty();
    preview();
  });

  // Segmented input mode buttons
  for (const btn of section.querySelectorAll('.naming-seg-btn')) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if ($('namingInputMode').value === mode) return;
      $('namingInputMode').value = mode;
      markDirty();
      preview();
    });
  }

  // Branch quick enable/disable button
  $('namingBranchQuickToggle').addEventListener('click', () => {
    const srcEl = $('naming-branch-source');
    const isCurrentlyEnabled = $('namingInputMode').value === 'legacy' || srcEl.value !== 'none';
    $('namingInputMode').value = 'mapped';
    if (isCurrentlyEnabled) {
      srcEl.value = 'none';
      const cleaned = N.removeTokenFromTemplate($('namingTemplate').value, 'branch');
      $('namingTemplate').value = cleaned;
      markDirty('已关闭主支线，并自动从成果格式中移除 {主支线}；点击“保存并应用方案”后生效。');
    } else {
      srcEl.value = 'directory';
      markDirty('已启用主支线；可在下方选择层级，并在第 2 步添加 {主支线} 字段。');
    }
    preview();
  });

  // Depth steppers +/-
  for (const btn of section.querySelectorAll('.naming-step-dec, .naming-step-inc')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const input = $('naming-' + key + '-depth');
      const delta = btn.classList.contains('naming-step-inc') ? 1 : -1;
      const next = Math.max(1, Math.min(12, (Number(input.value) || 1) + delta));
      input.value = String(next);
      $('namingInputMode').value = 'mapped';
      markDirty();
      preview();
    });
  }

  // Quick pole prefix chips
  for (const chip of section.querySelectorAll('.naming-prefix-chip')) {
    chip.addEventListener('click', () => {
      $('namingPolePrefix').value = chip.dataset.prefix;
      markDirty();
      preview();
    });
  }

  // Quick separator switcher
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

  // Auto-refresh sample path whenever Settings opens (unless user manually typed a custom sample)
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

  render();
  sample();
})();
