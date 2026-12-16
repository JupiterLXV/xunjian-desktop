(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  function openSettingsTo(sectionId) {
    const panel = $('settingsPanel');
    const btn = $('btnSettings');
    if (!panel || !btn) return;
    if (!panel.classList.contains('show')) btn.click();
    requestAnimationFrame(() => {
      const target = sectionId ? $(sectionId) : null;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.classList.add('settings-flash-highlight');
        setTimeout(() => target.classList.remove('settings-flash-highlight'), 900);
      }
    });
  }

  /* 1. Upgrade Settings Panel with sticky Left Navigation Rail + Visual Theme Swatches + Clean Shortcut Grid */
  function initSettingsEnhancements() {
    const panel = $('settingsPanel');
    if (!panel) return;
    const grid = panel.querySelector('.settings-grid');
    if (!grid) return;

    const sections = Array.from(grid.querySelectorAll(':scope > .settings-section'));
    const navMeta = [
      { match: s => s.id === 'namingSettings', id: 'namingSettings', icon: '📁', label: '目录与成果命名', badge: true },
      { match: s => /外观与布局/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecAppearance', icon: '🎨', label: '外观与主题' },
      { match: s => /规则与模板/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecTemplates', icon: '🏷', label: '规则与模板' },
      { match: s => /键盘快捷键/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecKeyboard', icon: '⌨', label: '键盘快捷键' },
      { match: s => /鼠标操作/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecMouse', icon: '🖱', label: '鼠标操作' },
      { match: s => /输出与进度/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecData', icon: '📦', label: '输出与数据' },
      { match: s => /使用与保存/.test(s.querySelector('h3')?.textContent || ''), id: 'settingsSecAbout', icon: '💡', label: '使用与快捷键' }
    ];

    const layout = document.createElement('div');
    layout.className = 'settings-body-layout';
    const nav = document.createElement('nav');
    nav.className = 'settings-nav';
    nav.setAttribute('aria-label', '设置分组导航');
    const scrollArea = document.createElement('div');
    scrollArea.className = 'settings-scroll-area';

    grid.before(layout);
    scrollArea.append(grid);
    layout.append(nav, scrollArea);

    const navItems = [];
    let lockNavUntil = 0;
    for (const sec of sections) {
      const info = navMeta.find(m => m.match(sec));
      if (!info) continue;
      if (!sec.id) sec.id = info.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-nav-item';
      btn.dataset.targetId = sec.id;
      btn.innerHTML = `<span class="settings-nav-ico" aria-hidden="true">${info.icon}</span><span class="settings-nav-txt">${info.label}</span>${info.badge ? '<span id="settingsNavDirtyDot" class="settings-nav-dot" hidden title="命名方案有未保存修改"></span>' : ''}`;
      btn.addEventListener('click', () => {
        lockNavUntil = Date.now() + 650;
        setActiveNav(sec.id);
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        sec.classList.add('settings-flash-highlight');
        setTimeout(() => sec.classList.remove('settings-flash-highlight'), 900);
      });
      nav.append(btn);
      navItems.push({ id: sec.id, sec, btn });
    }

    function setActiveNav(activeId) {
      for (const item of navItems) {
        const on = item.id === activeId;
        item.btn.classList.toggle('active', on);
        item.btn.setAttribute('aria-current', on ? 'true' : 'false');
      }
    }
    if (navItems.length) setActiveNav(navItems[0].id);

    let scrollRaf = 0;
    scrollArea.addEventListener('scroll', () => {
      if (scrollRaf || Date.now() < lockNavUntil) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const top = scrollArea.getBoundingClientRect().top + 56;
        let active = navItems[0]?.id;
        let bestTop = -Infinity;
        for (const item of navItems) {
          const secTop = item.sec.getBoundingClientRect().top;
          if (secTop <= top && secTop > bestTop + 4) {
            bestTop = secTop;
            active = item.id;
          }
        }
        if (active) setActiveNav(active);
      });
    }, { passive: true });

    // Add ESC shortcut hint to header close button area
    const head = panel.querySelector('.settings-heading p');
    if (head) head.textContent = '目录与命名方案、外观主题、快捷键与分类模板';

    // Sync dirty indicator on left nav
    window.addEventListener('xunjian-naming-dirty', e => {
      const dot = $('settingsNavDirtyDot');
      if (dot) dot.hidden = !e.detail?.dirty;
    });

    // Visual Theme Swatches synced with #themeSelect
    const themeSelect = $('themeSelect');
    const appearanceSec = $('settingsSecAppearance');
    if (themeSelect && appearanceSec) {
      const swatches = [
        { value: 'light', label: '经典红', bg: 'linear-gradient(135deg,#f8f8f7 52%,#c62828 52%)' },
        { value: 'ocean', label: '海洋蓝', bg: 'linear-gradient(135deg,#eaf3fb 52%,#1976d2 52%)' },
        { value: 'forest', label: '森林绿', bg: 'linear-gradient(135deg,#edf6ee 52%,#2e7d32 52%)' },
        { value: 'purple', label: '优雅紫', bg: 'linear-gradient(135deg,#f7effa 52%,#7b1fa2 52%)' },
        { value: 'sunset', label: '暖橙', bg: 'linear-gradient(135deg,#fff3e8 52%,#e65100 52%)' },
        { value: 'slate', label: '石板灰', bg: 'linear-gradient(135deg,#eef2f4 52%,#455a64 52%)' },
        { value: 'rose', label: '玫瑰粉', bg: 'linear-gradient(135deg,#fff0f5 52%,#c2185b 52%)' },
        { value: 'sakura', label: '樱·富士', bg: 'linear-gradient(135deg,#fce4ec,#f06292 60%,#90caf9)' },
        { value: 'void', label: '黑洞·深空', bg: 'linear-gradient(135deg,#0f172a,#312e81 60%,#6366f1)' },
        { value: 'moonpalm', label: '月夜·椰影', bg: 'linear-gradient(135deg,#0c192c,#1e3a5f 60%,#fbbf24)' },
        { value: 'spectrum', label: '光谱·彩虹', bg: 'linear-gradient(135deg,#ff5d73,#ffd23f,#4fcf70,#4a7dff,#8b5cf6)' }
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
        b.title = sw.label;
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

    // Enrich 规则与模板 card with clear action hints
    const tplSec = $('settingsSecTemplates');
    if (tplSec && !tplSec.dataset.enhanced) {
      tplSec.dataset.enhanced = '1';
      const hints = {
        btnOpenRecSettings: '管理目标部件的关联推荐与全部缺陷分类、标签等级。',
        btnExportTemplateSettings: '将当前所有缺陷分类与关联推荐导出为 JSON 模板备份。',
        btnImportTemplateSettings: '从外部 JSON 导入模板，支持“完全覆盖”或“智能合并”。'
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

    // Upgrade outdated text & shortcut grid inside 使用与保存
    const aboutSec = $('settingsSecAbout');
    if (aboutSec) {
      for (const p of aboutSec.querySelectorAll('p.settings-help')) {
        if (p.textContent.includes('本机授权')) {
          p.textContent = '桌面版完全本地离线运行，所有图片处理与成果保存均在本机完成。';
        }
      }
      const note = aboutSec.querySelector('.note');
      if (note) {
        const pairs = [
          ['保存缺陷图片', '自定义键 / Alt+S'],
          ['切换上/下一张', '← / → 或自定义键'],
          ['删除选中红框', 'Delete / Backspace'],
          ['撤回圈框与命名', 'Ctrl + Z'],
          ['打开图片目录', 'Ctrl + O'],
          ['搜索左侧目录', 'Ctrl + F'],
          ['刷新目录同步', 'F5'],
          ['切换全屏视图', 'F11']
        ];
        note.classList.add('shortcut-grid');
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
      chip.addEventListener('click', () => openSettingsTo('namingSettings'));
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

    // Add live progress summary into collapsed toolbar (#toolbarCompact46)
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

  /* 3. Right Panel Ergonomics (#smallPanel & #locationEditor) */
  function initSidePanelEnhancements() {
    // Wrap #smallPreview with subtle empty overlay
    const preview = $('smallPreview');
    if (preview && !preview.parentElement.classList.contains('small-preview-wrap')) {
      const wrap = document.createElement('div');
      wrap.className = 'small-preview-wrap';
      preview.before(wrap);
      wrap.append(preview);

      const ph = document.createElement('div');
      ph.className = 'small-preview-placeholder';
      ph.id = 'smallPreviewEmpty';
      ph.innerHTML = '<span>在画面上拖动画红框<br>即可实时预览局部小图</span>';
      wrap.append(ph);

      const cropStatus = $('cropStatus');
      function syncEmpty() {
        const hasCrop = !!(cropStatus && cropStatus.textContent.includes('×'));
        ph.hidden = hasCrop;
      }
      if (cropStatus && window.MutationObserver) {
        new MutationObserver(syncEmpty).observe(cropStatus, { childList: true, characterData: true, subtree: true });
      }
      syncEmpty();
    }

    // Add live margin percentage badge next to #cropMargin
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
        jump.textContent = '调整命名方案 →';
        jump.title = '打开“设置 → 目录与成果命名”，一键适配当前文件夹结构';
        jump.addEventListener('click', () => openSettingsTo('namingSettings'));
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
    btn.addEventListener('click', () => openSettingsTo('namingSettings'));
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
      title.textContent = hiddenCount > 0 ? `子目录筛选 · 已隐藏 ${hiddenCount} 张` : '子目录筛选（点击隐藏 / 双击只看）';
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
        btn.innerHTML = `<span class="subdir-chip-mark">${active ? '✓' : '✕'}</span><span class="subdir-chip-name"></span><span class="subdir-chip-num">${b.count}</span>`;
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
