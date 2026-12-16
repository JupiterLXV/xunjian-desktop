(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  const NAV_ICONS = {
    naming: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
    appearance: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18V3z" fill="currentColor" fill-opacity="0.16"/></svg>',
    templates: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    controls: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="6" y1="9" x2="6.01" y2="9"/><line x1="10" y1="9" x2="10.01" y2="9"/><line x1="14" y1="9" x2="14.01" y2="9"/><line x1="18" y1="9" x2="18.01" y2="9"/><line x1="7" y1="15" x2="17" y2="15"/></svg>',
    data: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
  };

  let activateSettingsTab = () => {};

  function openSettingsTo(tabKey) {
    const panel = $('settingsPanel');
    const btn = $('btnSettings');
    if (!panel || !btn) return;
    if (tabKey) activateSettingsTab(tabKey);
    if (!panel.classList.contains('show')) btn.click();
  }

  /* 1. True Single-Page Tabbed Settings Studio (ZERO stacked unrelated cards!) */
  function initSettingsEnhancements() {
    const panel = $('settingsPanel');
    if (!panel) return;
    const grid = panel.querySelector('.settings-grid');
    if (!grid) return;

    const sections = Array.from(grid.querySelectorAll(':scope > .settings-section'));
    const findSec = pred => sections.find(pred);

    const secNaming = $('namingSettings');
    const secAppearance = findSec(s => /外观与布局/.test(s.querySelector('h3')?.textContent || ''));
    const secTemplates = findSec(s => /规则与模板/.test(s.querySelector('h3')?.textContent || ''));
    const secKeyboard = findSec(s => /键盘快捷键/.test(s.querySelector('h3')?.textContent || ''));
    const secMouse = findSec(s => /鼠标操作/.test(s.querySelector('h3')?.textContent || ''));
    const secData = findSec(s => /输出与进度/.test(s.querySelector('h3')?.textContent || ''));
    const secAbout = findSec(s => /使用与保存/.test(s.querySelector('h3')?.textContent || ''));

    if (secAppearance) secAppearance.id = 'settingsSecAppearance';
    if (secTemplates) secTemplates.id = 'settingsSecTemplates';
    if (secKeyboard) secKeyboard.id = 'settingsSecKeyboard';
    if (secMouse) secMouse.id = 'settingsSecMouse';
    if (secData) secData.id = 'settingsSecData';
    if (secAbout) secAbout.id = 'settingsSecAbout';

    const tabs = [
      { key: 'naming', label: '目录与成果命名', icon: NAV_ICONS.naming, badge: true, cols: 1, items: [secNaming] },
      { key: 'appearance', label: '外观与主题', icon: NAV_ICONS.appearance, cols: 1, items: [secAppearance] },
      { key: 'templates', label: '规则与模板', icon: NAV_ICONS.templates, cols: 1, items: [secTemplates] },
      { key: 'controls', label: '快捷键与鼠标', icon: NAV_ICONS.controls, cols: 2, items: [secKeyboard, secMouse] },
      { key: 'data', label: '数据与说明', icon: NAV_ICONS.data, cols: 2, items: [secData, secAbout] }
    ];

    const layout = document.createElement('div');
    layout.className = 'settings-body-layout';
    const nav = document.createElement('nav');
    nav.className = 'settings-nav';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', '设置分类');
    const pagesWrap = document.createElement('div');
    pagesWrap.className = 'settings-scroll-area';

    const tabEntries = new Map();
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-nav-item';
      btn.setAttribute('role', 'tab');
      btn.dataset.tab = tab.key;
      btn.innerHTML = `<span class="settings-nav-ico">${tab.icon}</span><span class="settings-nav-txt">${tab.label}</span>${tab.badge ? '<span id="settingsNavDirtyDot" class="settings-nav-dot" hidden title="命名方案有未保存修改"></span>' : ''}`;

      const page = document.createElement('div');
      page.className = 'settings-tab-page settings-cols-' + tab.cols;
      page.setAttribute('role', 'tabpanel');
      page.dataset.tabPage = tab.key;
      for (const sec of tab.items) {
        if (sec) page.append(sec);
      }

      btn.addEventListener('click', () => activateSettingsTab(tab.key));
      nav.append(btn);
      pagesWrap.append(page);
      tabEntries.set(tab.key, { btn, page });
    }

    // Keep .settings-grid container mounted (now empty wrapper) inside pagesWrap or replace cleanly
    grid.before(layout);
    grid.remove();
    layout.append(nav, pagesWrap);

    activateSettingsTab = key => {
      if (!tabEntries.has(key)) key = 'naming';
      for (const [k, entry] of tabEntries.entries()) {
        const active = k === key;
        entry.btn.classList.toggle('active', active);
        entry.btn.setAttribute('aria-selected', String(active));
        entry.page.hidden = !active;
        entry.page.classList.toggle('is-active', active);
      }
      pagesWrap.scrollTop = 0;
    };
    activateSettingsTab('naming');

    const head = panel.querySelector('.settings-heading p');
    if (head) head.textContent = '目录与命名方案、外观主题、规则模板与操作偏好';

    window.addEventListener('xunjian-naming-dirty', e => {
      const dot = $('settingsNavDirtyDot');
      if (dot) dot.hidden = !e.detail?.dirty;
    });

    // Visual Theme Swatches synced with #themeSelect
    const themeSelect = $('themeSelect');
    if (themeSelect && secAppearance) {
      const swatches = [
        { value: 'light', label: '经典红', group: '经典配色', bg: 'linear-gradient(135deg,#f8f8f7 52%,#c62828 52%)' },
        { value: 'ocean', label: '海洋蓝', group: '经典配色', bg: 'linear-gradient(135deg,#eaf3fb 52%,#1976d2 52%)' },
        { value: 'forest', label: '森林绿', group: '经典配色', bg: 'linear-gradient(135deg,#edf6ee 52%,#2e7d32 52%)' },
        { value: 'purple', label: '优雅紫', group: '经典配色', bg: 'linear-gradient(135deg,#f7effa 52%,#7b1fa2 52%)' },
        { value: 'sunset', label: '暖橙', group: '经典配色', bg: 'linear-gradient(135deg,#fff3e8 52%,#e65100 52%)' },
        { value: 'slate', label: '石板灰', group: '经典配色', bg: 'linear-gradient(135deg,#eef2f4 52%,#455a64 52%)' },
        { value: 'rose', label: '玫瑰粉', group: '经典配色', bg: 'linear-gradient(135deg,#fff0f5 52%,#c2185b 52%)' },
        { value: 'sakura', label: '樱·富士', group: '场景主题', bg: 'linear-gradient(135deg,#fce4ec,#f06292 60%,#90caf9)' },
        { value: 'void', label: '黑洞·深空', group: '场景主题', bg: 'linear-gradient(135deg,#0f172a,#312e81 60%,#6366f1)' },
        { value: 'moonpalm', label: '月夜·椰影', group: '场景主题', bg: 'linear-gradient(135deg,#0c192c,#1e3a5f 60%,#fbbf24)' },
        { value: 'spectrum', label: '光谱·彩虹', group: '场景主题', bg: 'linear-gradient(135deg,#ff5d73,#ffd23f,#4fcf70,#4a7dff,#8b5cf6)' }
      ];
      const box = document.createElement('div');
      box.className = 'theme-swatch-grid';
      box.setAttribute('aria-label', '快捷主题预览');
      const btns = [];
      for (const sw of swatches) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'theme-swatch-btn';
        b.dataset.themeVal = sw.value;
        b.title = `${sw.group} · ${sw.label}`;
        b.innerHTML = `<span class="theme-swatch-dot" style="background:${sw.bg}"></span><span>${sw.label}</span>`;
        b.addEventListener('click', () => {
          themeSelect.value = sw.value;
          themeSelect.dispatchEvent(new Event('change', { bubbles: true }));
          syncSwatches();
        });
        box.append(b);
        btns.push(b);
      }
      const themeDesc = $('themeDesc49');
      if (themeDesc) themeDesc.before(box);
      else themeSelect.closest('.row')?.after(box);

      function syncSwatches() {
        const cur = themeSelect.value;
        for (const b of btns) {
          const on = b.dataset.themeVal === cur;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        }
      }
      themeSelect.addEventListener('change', syncSwatches);
      if (window.MutationObserver) {
        new MutationObserver(syncSwatches).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
      syncSwatches();
    }

    // Enrich 规则与模板 page with clean descriptions
    if (secTemplates && !secTemplates.dataset.enhanced) {
      secTemplates.dataset.enhanced = '1';
      const hints = {
        btnOpenRecSettings: '管理目标部件的关联推荐关系、全部缺陷分类与标签列表。',
        btnExportTemplateSettings: '将当前所有缺陷分类、标签与关联推荐导出为 JSON 模板备份文件。',
        btnImportTemplateSettings: '从外部 JSON 模板导入分类与标签，支持“完全覆盖”或“智能合并”。'
      };
      for (const [id, text] of Object.entries(hints)) {
        const btn = $(id);
        const row = btn?.closest('.row');
        if (row) {
          row.classList.add('settings-action-card');
          const desc = document.createElement('p');
          desc.className = 'settings-action-desc';
          desc.textContent = text;
          row.append(desc);
        }
      }
    }

    // Tactile keycap styling for keybind buttons
    for (const id of ['btnBindPrevKey', 'btnBindNextKey', 'btnBindSaveKey', 'btnBindPrevMouse', 'btnBindNextMouse']) {
      $(id)?.classList.add('keycap-btn');
    }

    // Subtle danger styling for destructive reset buttons
    for (const id of ['btnClearViewedSettings', 'btnResetDefects']) {
      $(id)?.classList.add('btn-danger-subtle');
    }

    // Upgrade outdated text & non-wrapping shortcut table inside 使用与保存
    if (secAbout) {
      for (const p of secAbout.querySelectorAll('p.settings-help')) {
        if (p.textContent.includes('本机授权')) {
          p.textContent = '桌面版完全本地离线运行，所有图片处理与成果保存均在本机完成。';
        }
      }
      const note = secAbout.querySelector('.note');
      if (note) {
        const pairs = [
          ['保存缺陷图片', '自定义键 / Alt+S'],
          ['切换上 / 下一张', '← / → 或自定义键'],
          ['删除选中红框', 'Delete / Backspace'],
          ['撤回圈框与命名', 'Ctrl + Z'],
          ['打开图片目录', 'Ctrl + O'],
          ['搜索左侧目录', 'Ctrl + F'],
          ['刷新目录同步', 'F5'],
          ['切换全屏视图', 'F11']
        ];
        note.classList.add('shortcut-list');
        note.innerHTML = pairs
          .map(([label, key]) => `<div class="shortcut-row"><span>${label}</span><kbd>${key}</kbd></div>`)
          .join('');
      }
    }
  }

  /* 2. Top Toolbar Active Naming Scheme Chip + Collapsed Compact Progress */
  function initToolbarEnhancements() {
    const topRight = document.querySelector('.toolbar-top-right');
    const btnSettings = $('btnSettings');
    if (topRight && btnSettings && !$('btnNamingQuickChip')) {
      const chip = document.createElement('button');
      chip.id = 'btnNamingQuickChip';
      chip.type = 'button';
      chip.className = 'btn naming-quick-chip';
      chip.title = '当前生效的目录与成果命名方案（点击直达命名设置）';
      chip.innerHTML = `<span class="naming-chip-dot" aria-hidden="true"></span><span class="naming-chip-text">命名方案</span>`;
      chip.addEventListener('click', () => openSettingsTo('naming'));
      btnSettings.before(chip);

      function refreshChip() {
        const store = window.XunjianDesktop?.naming?.get?.();
        const active = store?.profiles?.find(p => p.id === store.activeId);
        const txt = chip.querySelector('.naming-chip-text');
        if (txt && active) txt.textContent = '方案：' + active.name;
        const warn = ($('locationWarning')?.textContent || '').trim();
        chip.classList.toggle('is-attention', !!warn);
      }
      window.addEventListener('xunjian-naming-applied', refreshChip);
      const locWarn = $('locationWarning');
      if (locWarn && window.MutationObserver) {
        new MutationObserver(refreshChip).observe(locWarn, { childList: true, characterData: true, subtree: true });
      }
      refreshChip();
    }

    const compact = $('toolbarCompact46');
    if (compact && !$('compactProgressText')) {
      const stat = document.createElement('span');
      stat.id = 'compactProgressText';
      stat.className = 'compact-progress-pill';
      compact.append(stat);

      function syncCompact() {
        const cnt = ($('counter')?.textContent || '').trim();
        const sum = ($('dirSummaryText')?.textContent || '').trim();
        stat.textContent = sum ? `${cnt} · ${sum}` : (cnt && cnt !== '— / —' ? cnt : '');
      }
      if (window.MutationObserver) {
        for (const el of [$('counter'), $('dirSummaryText')].filter(Boolean)) {
          new MutationObserver(syncCompact).observe(el, { childList: true, characterData: true, subtree: true });
        }
      }
      syncCompact();
    }
  }

  /* 3. Right Panel: Collapsible Small Preview + Crop Margin % + Location Quick Jump */
  function initSidePanelEnhancements() {
    const smallPanel = $('smallPanel');
    const preview = $('smallPreview');
    if (smallPanel && preview && !preview.parentElement.classList.contains('small-preview-wrap')) {
      const wrap = document.createElement('div');
      wrap.className = 'small-preview-wrap';
      preview.before(wrap);
      wrap.append(preview);

      const ph = document.createElement('div');
      ph.className = 'small-preview-placeholder';
      ph.id = 'smallPreviewEmpty';
      ph.innerHTML = '<span>在画面上拖动画红框<br>即可实时预览局部小图</span>';
      wrap.append(ph);

      // Wrap preview & crop controls inside collapsible body (keeping #locationEditor outside so it stays independent)
      const heading = smallPanel.querySelector('h3');
      const body = document.createElement('div');
      body.id = 'smallPanelBody';
      body.className = 'small-panel-body';
      const cropRows = Array.from(smallPanel.querySelectorAll(':scope > .crop-row'));
      const cropStatus = $('cropStatus');
      if (heading) heading.after(body);
      body.append(wrap, ...cropRows);
      if (cropStatus) body.append(cropStatus);

      // Build clickable collapse header inside h3
      if (heading && !$('btnToggleSmallPanel')) {
        const KEY_COLLAPSED = 'xunjian_small_preview_collapsed_v1';
        let collapsed = false;
        try { collapsed = localStorage.getItem(KEY_COLLAPSED) === '1'; } catch {}

        const titleText = heading.textContent.trim();
        heading.textContent = '';
        heading.classList.add('small-panel-header');

        const toggleBtn = document.createElement('button');
        toggleBtn.id = 'btnToggleSmallPanel';
        toggleBtn.type = 'button';
        toggleBtn.className = 'small-panel-toggle';
        toggleBtn.innerHTML = `<span class="small-panel-title">${titleText}</span><span id="smallPanelCompactMeta" class="small-panel-compact-meta"></span><span class="small-panel-chevron">${NAV_ICONS.chevron}</span>`;
        heading.append(toggleBtn);

        function applyCollapsed(next) {
          collapsed = !!next;
          body.hidden = collapsed;
          smallPanel.classList.toggle('is-preview-collapsed', collapsed);
          toggleBtn.setAttribute('aria-expanded', String(!collapsed));
          toggleBtn.title = collapsed ? '展开小图实时预览' : '折叠小图实时预览以腾出更多缺陷列表空间';
          try { localStorage.setItem(KEY_COLLAPSED, collapsed ? '1' : '0'); } catch {}
        }
        toggleBtn.addEventListener('click', () => applyCollapsed(!collapsed));
        applyCollapsed(collapsed);
      }

      const syncEmpty = () => {
        const txt = (cropStatus?.textContent || '').trim();
        const hasCrop = txt.includes('×');
        ph.hidden = hasCrop;
        const compactMeta = $('smallPanelCompactMeta');
        if (compactMeta) compactMeta.textContent = hasCrop ? txt : '已折叠';
      };
      if (cropStatus && window.MutationObserver) {
        new MutationObserver(syncEmpty).observe(cropStatus, { childList: true, characterData: true, subtree: true });
      }
      syncEmpty();
    }

    // Live margin percentage badge next to #cropMargin
    const marginSlider = $('cropMargin');
    if (marginSlider && !$('cropMarginVal')) {
      const badge = document.createElement('span');
      badge.id = 'cropMarginVal';
      badge.className = 'crop-margin-val';
      const syncMargin = () => { badge.textContent = marginSlider.value + '%'; };
      marginSlider.closest('.crop-row')?.append(badge);
      marginSlider.addEventListener('input', syncMargin);
      $('cropReset')?.addEventListener('click', () => requestAnimationFrame(syncMargin));
      const cropStatusForMargin = $('cropStatus');
      if (cropStatusForMargin && window.MutationObserver) {
        new MutationObserver(syncMargin).observe(cropStatusForMargin, { childList: true, characterData: true, subtree: true });
      }
      syncMargin();
    }

    // Enhance #locationEditor labels + add 1-click "调整命名方案" button
    const locEditor = $('locationEditor');
    if (locEditor) {
      const colorMap = { locationLine: 'tok-line', locationBranch: 'tok-branch', locationPole: 'tok-pole' };
      for (const [inputId, cls] of Object.entries(colorMap)) {
        const input = $(inputId);
        const label = input?.closest('label');
        if (label && !label.querySelector('.loc-label-text')) {
          const textNode = Array.from(label.childNodes).find(n => n.nodeType === 3 && n.textContent.trim());
          const span = document.createElement('span');
          span.className = 'loc-label-text';
          span.innerHTML = `<i class="naming-dot ${cls}" aria-hidden="true"></i>${textNode ? textNode.textContent.trim() : ''}`;
          if (textNode) textNode.replaceWith(span);
          else label.prepend(span);
        }
      }

      const autoBtn = $('locationAuto');
      if (autoBtn && !$('btnLocationOpenNaming')) {
        const row = document.createElement('div');
        row.className = 'loc-action-row';
        autoBtn.before(row);
        row.append(autoBtn);

        const jump = document.createElement('button');
        jump.id = 'btnLocationOpenNaming';
        jump.type = 'button';
        jump.className = 'mini-tool-btn loc-naming-jump';
        jump.textContent = '调整命名方案';
        jump.title = '打开“设置 → 目录与成果命名”，一键适配当前文件夹结构';
        jump.addEventListener('click', () => openSettingsTo('naming'));
        row.append(jump);

        const warn = $('locationWarning');
        const syncWarn = () => {
          jump.classList.toggle('is-attention', !!(warn && warn.textContent.trim()));
        };
        if (warn && window.MutationObserver) {
          new MutationObserver(syncWarn).observe(warn, { childList: true, characterData: true, subtree: true });
        }
        syncWarn();
      }
    }
  }

  /* 4. Welcome Empty Screen Quick Naming Shortcut */
  function initEmptyEnhancements() {
    const empty = $('empty');
    const pickBtn = $('btnEmptyPick');
    if (!empty || !pickBtn || $('btnEmptyNaming')) return;
    const btn = document.createElement('button');
    btn.id = 'btnEmptyNaming';
    btn.type = 'button';
    btn.className = 'btn empty-naming-btn';
    btn.textContent = '配置目录与命名方案';
    btn.addEventListener('click', () => openSettingsTo('naming'));
    pickBtn.after(btn);
  }

  /* 5. Left Sidebar Recurring Subfolder Quick Filter (e.g. 处理照片 / 原始照片 / 现场照片) */
  function initSubdirFilterBar() {
    const treeContainer = $('pathTreeContainer');
    const subApi = window.XunjianDesktop?.subdirs;
    if (!treeContainer || !subApi || $('subdirFilterBar')) return;

    const bar = document.createElement('div');
    bar.id = 'subdirFilterBar';
    bar.className = 'subdir-filter-bar';
    bar.hidden = true;
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '高频子目录一键筛选');
    treeContainer.before(bar);

    function renderBar() {
      const buckets = subApi.list();
      if (!buckets.length) {
        bar.hidden = true;
        bar.replaceChildren();
        return;
      }
      bar.hidden = false;
      const excluded = new Set(subApi.excluded());
      const hiddenCount = buckets.reduce((n, b) => n + (excluded.has(b.name) ? b.count : 0), 0);

      bar.replaceChildren();
      const head = document.createElement('div');
      head.className = 'subdir-filter-head';
      const title = document.createElement('span');
      title.className = 'subdir-filter-title';
      title.textContent = hiddenCount > 0 ? `子目录筛选 · 已隐藏 ${hiddenCount} 张` : '子目录筛选（单击隐藏 / 双击只看）';
      head.append(title);

      const quickWrap = document.createElement('div');
      quickWrap.className = 'subdir-filter-quick';
      const processed = buckets.find(b => b.name === '处理照片');
      if (processed && excluded.size === 0) {
        const onlyBtn = document.createElement('button');
        onlyBtn.type = 'button';
        onlyBtn.className = 'mini-tool-btn subdir-quick-btn';
        onlyBtn.textContent = '仅看处理照片';
        onlyBtn.addEventListener('click', () => {
          subApi.setExcluded(buckets.filter(b => b.name !== '处理照片').map(b => b.name));
        });
        quickWrap.append(onlyBtn);
      } else if (excluded.size > 0) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'mini-tool-btn subdir-quick-btn';
        resetBtn.textContent = '显示全部';
        resetBtn.addEventListener('click', () => subApi.setExcluded([]));
        quickWrap.append(resetBtn);
      }
      head.append(quickWrap);
      bar.append(head);

      const chips = document.createElement('div');
      chips.className = 'subdir-filter-chips';
      for (const b of buckets) {
        const active = !excluded.has(b.name);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'subdir-chip' + (active ? ' is-on' : ' is-off');
        btn.dataset.subdir = b.name;
        btn.setAttribute('aria-pressed', String(active));
        btn.title = active
          ? `当前显示「${b.name}」（共 ${b.count} 张）。单击隐藏，双击仅看此目录`
          : `已隐藏「${b.name}」（共 ${b.count} 张）。单击恢复显示，双击仅看此目录`;
        btn.innerHTML = `<span class="subdir-chip-dot" aria-hidden="true"></span><span class="subdir-chip-name"></span><span class="subdir-chip-num">${b.count}</span>`;
        btn.querySelector('.subdir-chip-name').textContent = b.name;

        btn.addEventListener('click', () => {
          const next = new Set(subApi.excluded());
          if (next.has(b.name)) next.delete(b.name);
          else next.add(b.name);
          subApi.setExcluded(Array.from(next));
        });
        btn.addEventListener('dblclick', e => {
          e.preventDefault();
          subApi.setExcluded(buckets.filter(x => x.name !== b.name).map(x => x.name));
        });
        chips.append(btn);
      }
      bar.append(chips);
    }

    window.addEventListener('xunjian-dataset-changed', renderBar);
    renderBar();
  }

  initSettingsEnhancements();
  initToolbarEnhancements();
  initSidePanelEnhancements();
  initEmptyEnhancements();
  initSubdirFilterBar();
})();
