/* 收藏存档只许本层写：原逻辑内部旧数组会把新收藏覆盖掉 */
(function () {
  var origSetItem = localStorage.setItem.bind(localStorage);
  var allowFavWrite = false;
  localStorage.setItem = function (k, v) {
    if (k === 'zhscq_favorites' && !allowFavWrite) return;
    origSetItem(k, v);
  };
  window.__writeFavorites = function (favs) {
    allowFavWrite = true;
    try { localStorage.setItem('zhscq_favorites', JSON.stringify(favs)); } finally { allowFavWrite = false; }
  };
})();

/* App 专属界面逻辑：历史/收藏合并在生成页，空状态提示（仅 IPA 内生效） */
(function () {
  function refreshEmpty(listId, text) {
    var list = document.getElementById(listId);
    if (!list) return;
    var note = list.parentNode.querySelector('.empty-note[data-for="' + listId + '"]');
    if (list.children.length === 0) {
      if (!note) {
        note = document.createElement('div');
        note.className = 'empty-note';
        note.dataset.for = listId;
        note.textContent = text;
        list.parentNode.insertBefore(note, list);
      }
    } else if (note) {
      note.remove();
    }
  }
  function refreshAll() {
    refreshEmpty('history-list', '暂无历史记录');
    refreshEmpty('favorites-list', '暂无收藏');
  }
  refreshAll();
  ['history-list', 'favorites-list'].forEach(function (id) {
    var list = document.getElementById(id);
    if (list) new MutationObserver(refreshAll).observe(list, { childList: true });
  });
})();

/* 双生移入姓名选项下方：顶部只留账号/姓名/密码，姓名页内开关展开双生 */
(function () {
  var pairRadio = document.querySelector('input[name="generation-type"][value="pair"]');
  var nameRadio = document.querySelector('input[name="generation-type"][value="name"]');
  var nameOptions = document.getElementById('name-options');
  var pairOptions = document.getElementById('pair-options');
  if (!pairRadio || !nameRadio || !nameOptions || !pairOptions) return;

  var pairLabel = pairRadio.closest('label');
  if (pairLabel) pairLabel.style.display = 'none';

  var section = document.createElement('div');
  section.className = 'pair-section';
  section.innerHTML =
    '<div class="pair-row"><div><div class="pair-title">双生</div>' +
    '</div>' +
    '<label class="pair-switch"><input type="checkbox" id="pair-toggle"><i></i></label></div>';
  nameOptions.appendChild(section);
  section.appendChild(pairOptions);
  pairOptions.style.display = 'none';

  var toggle = section.querySelector('#pair-toggle');
  toggle.addEventListener('change', function () {
    if (toggle.checked) {
      pairRadio.checked = true;
      pairRadio.dispatchEvent(new Event('change', { bubbles: true }));
      /* 姓名选项保持显示，双生选项展开在其下方 */
      nameOptions.style.display = 'block';
      pairOptions.style.display = 'block';
    } else {
      nameRadio.checked = true;
      nameRadio.dispatchEvent(new Event('change', { bubbles: true }));
      pairOptions.style.display = 'none';
    }
  });

  document.querySelectorAll('input[name="generation-type"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (radio.checked && radio.value !== 'pair') toggle.checked = false;
    });
  });
})();

/* 历史/收藏：右上角图标，点开底部弹层；设置按钮与生成并排 */
(function () {
  var sidebar = document.querySelector('.sidebar');
  var generateBtn = document.getElementById('generate-btn');
  if (!sidebar || !generateBtn) return;

  /* WKWebView 里 confirm 弹不出来，清空调成两段点击确认 */
  var autoConfirm = false;
  window.confirm = function () { return autoConfirm; };
  function armClear(btn, doClear) {
    if (!btn) return;
    var orig = btn.innerHTML;
    btn.addEventListener('click', function (e) {
      if (btn.dataset.bypass) { delete btn.dataset.bypass; return; }
      if (btn.dataset.armed) {
        delete btn.dataset.armed;
        btn.innerHTML = orig;
        btn.classList.remove('armed');
        autoConfirm = true;
        doClear();
        autoConfirm = false;
      } else {
        e.preventDefault();
        e.stopImmediatePropagation();
        btn.dataset.armed = '1';
        btn.classList.add('armed');
        btn.textContent = '确认清空？';
        setTimeout(function () {
          delete btn.dataset.armed;
          btn.innerHTML = orig;
          btn.classList.remove('armed');
        }, 3000);
      }
    }, true);
  }
  function clickClear(id) {
    var b = document.getElementById(id);
    b.dataset.bypass = '1';
    b.click();
  }
  armClear(document.getElementById('clear-history'), function () { clickClear('clear-history'); });
  armClear(document.getElementById('clear-favorites'), function () { clickClear('clear-favorites'); });

  function makeSheet(title) {
    var overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';
    overlay.innerHTML = '<div class="sheet"><div class="sheet-grabber"></div>' +
      '<div class="sheet-title">' + title + '</div><div class="sheet-body"></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.classList.remove('open');
    });
    return { overlay: overlay, body: overlay.querySelector('.sheet-body') };
  }

  /* 历史/收藏弹层：把原来的侧栏卡片搬进来 */
  var historySheet = makeSheet('历史与收藏');
  historySheet.body.appendChild(sidebar);

  var fab = document.createElement('button');
  fab.className = 'history-fab';
  fab.setAttribute('aria-label', '历史与收藏');
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3.5 2"/></svg>';
  fab.addEventListener('click', function () { historySheet.overlay.classList.add('open'); });
  document.body.appendChild(fab);

  /* 设置页 + 底部标签栏（生成 / 设置） */
  var prefs = { theme: 'auto', size: 'medium', autoCopy: false, scoreTap: true, haptic: true };
  try {
    var saved = JSON.parse(localStorage.getItem('zhscq_app_prefs') || 'null');
    if (saved) prefs = Object.assign(prefs, saved);
    else prefs.theme = localStorage.getItem('zhscq_app_theme') || 'auto';
  } catch (e) {}
  function savePrefs() {
    try { localStorage.setItem('zhscq_app_prefs', JSON.stringify(prefs)); } catch (e) {}
  }

  var settingsPage = document.createElement('div');
  settingsPage.className = 'settings-page';
  settingsPage.innerHTML =
    '<div class="settings-card">' +
    '<div class="settings-row-item"><span>外观</span><div class="theme-seg" id="pref-theme">' +
    '<button data-val="auto">跟随系统</button><button data-val="light">浅色</button><button data-val="dark">深色</button></div></div>' +
    '</div>' +
    '<div class="settings-card">' +
    '<div class="settings-row-item"><div><div>生成后自动复制</div></div>' +
    '<label class="pair-switch"><input type="checkbox" id="pref-autocopy"><i></i></label></div>' +
    '<div class="settings-row-item"><div><div>点击结果测评</div></div>' +
    '<label class="pair-switch"><input type="checkbox" id="pref-scoretap"><i></i></label></div>' +
    '<div class="settings-row-item"><div><div>震动反馈</div></div>' +
    '<label class="pair-switch"><input type="checkbox" id="pref-haptic"><i></i></label></div>' +
    '</div>' +
    '<div class="settings-card">' +
    '<div class="settings-row-item fold-header" data-fold="wallpaper-body"><div><div>壁纸</div><div class="pair-sub" id="wallpaper-state">未设置</div></div>' +
    '<span class="fold-chevron">›</span></div>' +
    '<div class="fold-body" id="wallpaper-body" style="display:none">' +
    '<div class="settings-row-item"><span>本地图片</span><button class="settings-action" id="wallpaper-local">选择</button></div>' +
    '<div class="settings-row-item wallpaper-url-row"><input id="wallpaper-url" type="url" placeholder="粘贴网络图片链接" autocomplete="off">' +
    '<button class="settings-action" id="wallpaper-apply">应用</button></div>' +
    '<div class="alpha-tabs" id="alpha-tabs">' +
    '<button data-alpha-key="all">整体</button>' +
    '<button data-alpha-key="main" class="active">主区域</button>' +
    '<button data-alpha-key="preset">平台预设</button>' +
    '<button data-alpha-key="type">账号类型</button>' +
    '<button data-alpha-key="style">中文风格</button>' +
    '<button data-alpha-key="other">其他选项</button>' +
    '<button data-alpha-key="buttons">功能按钮</button>' +
    '<button data-alpha-key="settings">设置卡片</button>' +
    '<button data-alpha-key="tabbar">底部栏</button></div>' +
    '<div class="settings-row-item"><span id="alpha-label">主区域透明度</span><span class="pair-sub" id="alpha-value">100%</span></div>' +
    '<div class="settings-row-item alpha-slider-row"><input id="card-alpha" type="range" min="0" max="100" step="1"></div>' +
    '<div class="settings-row-item"><span>壁纸模糊</span><span class="pair-sub" id="wallpaper-blur-value">0</span></div>' +
    '<div class="settings-row-item alpha-slider-row"><input id="wallpaper-blur" type="range" min="0" max="30" step="1"></div>' +
    '<div class="settings-row-item"><span>壁纸压暗</span><span class="pair-sub" id="wallpaper-dim-value">0%</span></div>' +
    '<div class="settings-row-item alpha-slider-row"><input id="wallpaper-dim" type="range" min="0" max="80" step="1"></div>' +
    '<div class="settings-row-item"><button class="settings-action" id="wallpaper-random">随机壁纸</button>' +
    '<button class="settings-danger" id="wallpaper-clear">清除壁纸</button></div>' +
    '</div></div>' +
    '<div class="settings-card">' +
    '<div class="settings-row-item fold-header" data-fold="import-body"><div><div>导入名字</div><div class="pair-sub" id="imported-names-state">未导入</div></div>' +
    '<span class="fold-chevron">›</span></div>' +
    '<div class="fold-body" id="import-body" style="display:none">' +
    '<div class="settings-row-item"><span>名字列表</span>' +
    '<span><button class="settings-action" id="view-imported-names">查看</button> ' +
    '<button class="settings-action" id="import-names">导入</button> ' +
    '<button class="settings-danger" id="clear-imported-names">清空</button></span></div>' +
    '<div class="settings-row-item"><span>混入</span>' +
    '<label class="pair-switch"><input type="checkbox" id="pref-imported-names"><i></i></label></div>' +
    '<div class="settings-row-item wallpaper-url-row"><input id="import-names-paste" type="text" placeholder="粘贴名字，空格或逗号分隔" autocomplete="off">' +
    '<button class="settings-action" id="import-names-paste-btn">添加</button></div>' +
    '<input type="file" id="import-names-file" accept=".txt,.json,text/plain,application/json" style="display:none">' +
    '</div></div>' +
    '<div class="settings-card">' +
    '<div class="settings-row-item"><span>数据备份</span>' +
    '<span><button class="settings-action" id="backup-export">导出</button> ' +
    '<button class="settings-action" id="backup-import">导入</button></span></div>' +
    '<input type="file" id="backup-file" accept=".json,application/json" style="display:none">' +
    '</div>' +
    '<div class="settings-card">' +
    '<div class="settings-row-item about-row" id="about-row"><span>关于</span>' +
    '<span class="about-right"><span class="about-version" id="about-version">v1.0</span>' +
    '<svg class="about-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></span></div>' +
    '</div>';
  var container = document.querySelector('.container');
  container.appendChild(settingsPage);
  settingsPage.querySelectorAll('.fold-header').forEach(function (header) {
    header.addEventListener('click', function () {
      var body = settingsPage.querySelector('#' + header.dataset.fold);
      var open = body.style.display === 'none';
      body.style.display = open ? '' : 'none';
      header.classList.toggle('open', open);
    });
  });

  function segBind(id, key, apply) {
    var seg = settingsPage.querySelector(id);
    function refresh() {
      seg.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b.dataset.val === prefs[key]);
      });
    }
    seg.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        prefs[key] = b.dataset.val;
        savePrefs(); refresh(); apply();
      });
    });
    refresh();
    return refresh;
  }
  function applyTheme() {
    if (prefs.theme === 'light' || prefs.theme === 'dark') document.documentElement.dataset.theme = prefs.theme;
    else delete document.documentElement.dataset.theme;
  }
  function applySize() { prefs.size = 'large'; document.documentElement.dataset.resultSize = 'large'; }
  var refreshTheme = segBind('#pref-theme', 'theme', applyTheme);
  applyTheme(); applySize();

  var autoCopyBox = settingsPage.querySelector('#pref-autocopy');
  var scoreTapBox = settingsPage.querySelector('#pref-scoretap');
  autoCopyBox.checked = !!prefs.autoCopy;
  scoreTapBox.checked = prefs.scoreTap !== false;
  autoCopyBox.addEventListener('change', function () { prefs.autoCopy = autoCopyBox.checked; savePrefs(); });
  scoreTapBox.addEventListener('change', function () { prefs.scoreTap = scoreTapBox.checked; savePrefs(); });
  var hapticBox = settingsPage.querySelector('#pref-haptic');
  hapticBox.checked = prefs.haptic !== false;
  hapticBox.addEventListener('change', function () { prefs.haptic = hapticBox.checked; savePrefs(); });
  var aboutRow = settingsPage.querySelector('#about-row');
  aboutRow.addEventListener('click', function () { aboutRow.classList.toggle('open'); });
  /* 结果框占位文字去掉；自动复制；测评开关 */
  var resultDisplay = document.getElementById('result-display');
  var lastCopied = '';
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
  }
  if (resultDisplay) {
    var autoCopyTimer = null;
    new MutationObserver(function () {
      var text = resultDisplay.textContent.trim();
      if (text.indexOf('生成结果将显示在此处') === 0) { resultDisplay.textContent = ''; return; }
      if (prefs.autoCopy && text) {
        if (autoCopyTimer) clearTimeout(autoCopyTimer);
        autoCopyTimer = setTimeout(function () {
          var finalText = resultDisplay.textContent.trim();
          if (finalText && finalText !== lastCopied) {
            lastCopied = finalText;
            copyText(finalText);
          }
        }, 150);
      }
    }).observe(resultDisplay, { childList: true, characterData: true, subtree: true });
    if (resultDisplay.textContent.trim().indexOf('生成结果将显示在此处') === 0) resultDisplay.textContent = '';
    resultDisplay.addEventListener('click', function (e) {
      if (prefs.scoreTap === false) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  /* 壁纸：本地图片 / 网络链接 / 随机，存在本机 */
  var wallpaperState = settingsPage.querySelector('#wallpaper-state');
  var wallpaperLayer = document.createElement('div');
  wallpaperLayer.className = 'wallpaper-layer';
  document.body.insertBefore(wallpaperLayer, document.body.firstChild);
  function applyWallpaper(value) {
    if (value) {
      wallpaperLayer.style.backgroundImage = 'url("' + value + '")';
      wallpaperLayer.style.display = 'block';
      document.body.classList.add('has-wallpaper');
      wallpaperState.textContent = value.indexOf('data:') === 0 ? '本地壁纸' : '网络壁纸';
    } else {
      wallpaperLayer.style.backgroundImage = '';
      wallpaperLayer.style.display = 'none';
      document.body.classList.remove('has-wallpaper');
      wallpaperState.textContent = '未设置';
    }
  }
  function saveWallpaper(value) {
    try {
      if (value) localStorage.setItem('zhscq_wallpaper', value);
      else localStorage.removeItem('zhscq_wallpaper');
    } catch (e) {
      wallpaperState.textContent = '图片太大，存不下';
      return;
    }
    applyWallpaper(value);
  }
  try { applyWallpaper(localStorage.getItem('zhscq_wallpaper')); } catch (e) {}
  var fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);
  settingsPage.querySelector('#wallpaper-local').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1290 / img.width);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        saveWallpaper(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    fileInput.value = '';
  });
  settingsPage.querySelector('#wallpaper-apply').addEventListener('click', function () {
    var url = settingsPage.querySelector('#wallpaper-url').value.trim();
    if (!/^https?:\/\//i.test(url)) { wallpaperState.textContent = '链接要以 http 开头'; return; }
    var probe = new Image();
    probe.onload = function () { saveWallpaper(url); };
    probe.onerror = function () { wallpaperState.textContent = '这张图加载不了'; };
    probe.src = url;
  });
  settingsPage.querySelector('#wallpaper-random').addEventListener('click', function () {
    saveWallpaper('https://picsum.photos/1290/2796?random=' + Date.now());
  });
  settingsPage.querySelector('#wallpaper-clear').addEventListener('click', function () { saveWallpaper(null); });

  /* 分卡片透明度：0% 全透明（无模糊），各自记住 */
  var alphas = { main: 100, preset: 100, type: 100, style: 100, other: 100, buttons: 100, settings: 100, tabbar: 82 };
  try {
    var savedAlphas = JSON.parse(localStorage.getItem('zhscq_alphas') || 'null');
    if (savedAlphas) Object.keys(alphas).forEach(function (k) {
      if (typeof savedAlphas[k] === 'number') alphas[k] = savedAlphas[k];
    });
  } catch (e) {}
  var alphaNames = { main: '主区域', preset: '平台预设', type: '账号类型', style: '中文风格', other: '其他选项', buttons: '功能按钮', all: '整体', settings: '设置卡片', tabbar: '底部栏' };
  var alphaKey = 'main';
  var alphaSlider = settingsPage.querySelector('#card-alpha');
  var alphaLabel = settingsPage.querySelector('#alpha-label');
  var alphaValue = settingsPage.querySelector('#alpha-value');
  function applyAlphas() {
    Object.keys(alphas).forEach(function (k) {
      document.documentElement.style.setProperty('--alpha-' + k, alphas[k] + '%');
      document.documentElement.style.setProperty('--blur-' + k, alphas[k] === 0 ? '0px' : '18px');
    });
  }
  function refreshAlphaUI() {
    alphaLabel.textContent = alphaNames[alphaKey] + '透明度';
    var shown = alphaKey === 'all' ? alphas.main : alphas[alphaKey];
    alphaValue.textContent = shown + '%';
    alphaSlider.value = shown;
    settingsPage.querySelectorAll('#alpha-tabs button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.alphaKey === alphaKey);
    });
  }
  applyAlphas(); refreshAlphaUI();
  settingsPage.querySelectorAll('#alpha-tabs button').forEach(function (b) {
    b.addEventListener('click', function () { alphaKey = b.dataset.alphaKey; refreshAlphaUI(); });
  });
  alphaSlider.addEventListener('input', function () {
    var v = parseInt(alphaSlider.value, 10);
    if (alphaKey === 'all') {
      Object.keys(alphas).forEach(function (k) { alphas[k] = v; });
    } else {
      alphas[alphaKey] = v;
    }
    alphaValue.textContent = alphas[alphaKey] + '%';
    applyAlphas();
    try { localStorage.setItem('zhscq_alphas', JSON.stringify(alphas)); } catch (e) {}
  });

  /* 数据备份：导出/导入历史、收藏、设置、壁纸、透明度 */
  (function () {
    var KEYS = ['zhscq_history', 'zhscq_favorites', 'zhscq_app_prefs', 'zhscq_wallpaper',
      'zhscq_alphas', 'zhscq_options_collapsed', 'zhscq_group_collapsed', 'zhscq_imported_names', 'zhscq_imported_names_on', 'zhscq_wallpaper_fx'];
    var fileInput = settingsPage.querySelector('#backup-file');
    settingsPage.querySelector('#backup-export').addEventListener('click', function () {
      var data = { app: 'Nym', version: 1, exportedAt: new Date().toISOString(), items: {} };
      KEYS.forEach(function (k) {
        try { var v = localStorage.getItem(k); if (v !== null) data.items[k] = v; } catch (e) {}
      });
      var wallpaper = data.items['zhscq_wallpaper'];
      if (wallpaper && wallpaper.indexOf('data:image') === 0 && wallpaper.length > 200000) {
        var img = new Image();
        img.onload = function () {
          try {
            var scale = Math.min(1, 800 / img.width);
            var canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            data.items['zhscq_wallpaper'] = canvas.toDataURL('image/jpeg', 0.6);
          } catch (e) {}
          finishExport(data);
        };
        img.onerror = function () { finishExport(data); };
        img.src = wallpaper;
        return;
      }
      finishExport(data);
    });
    function finishExport(data) {
      var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      var file = new File([blob], 'nym-backup.json', { type: 'application/json' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(JSON.stringify(data)).then(function () {
          showToast('备份已复制，粘贴保存即可');
        });
      }
    }
    settingsPage.querySelector('#backup-import').addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(reader.result);
          if (!data || data.app !== 'Nym' || !data.items) { showToast('不是 Nym 备份文件'); return; }
          Object.keys(data.items).forEach(function (k) {
            if (KEYS.indexOf(k) !== -1) localStorage.setItem(k, data.items[k]);
          });
          showToast('导入成功，正在重新加载');
          setTimeout(function () { location.reload(); }, 800);
        } catch (e) { showToast('导入失败，文件不对'); }
      };
      reader.readAsText(f);
      fileInput.value = '';
    });
  })();

  /* 生成页状态记忆：模式和所有选项重启后恢复；首次默认拼音账号+长度上限12 */
  (function () {
    function init() {
    var KEY = 'zhscq_gen_state';
    function fields() {
      return Array.prototype.slice.call(document.querySelectorAll(
        '#account-options input, #account-options select, #name-options input, #name-options select, ' +
        '#password-options input, #password-options select, input[name="generation-type"]'
      )).filter(function (el) { return el.id || el.name === 'generation-type'; });
    }
    function save() {
      var state = {};
      fields().forEach(function (el) {
        if (el.type === 'checkbox' || el.type === 'radio') state[el.id || el.name + ':' + el.value] = el.checked;
        else state[el.id] = el.value;
      });
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (saved) {
      fields().forEach(function (el) {
        var k = (el.type === 'checkbox' || el.type === 'radio') ? (el.id || el.name + ':' + el.value) : el.id;
        if (!(k in saved)) return;
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!saved[k];
        else el.value = saved[k];
      });
      var checked = document.querySelector('input[name="generation-type"]:checked');
      if (checked) {
        var mode = checked.value;
        var show = function (id, on) { var el = document.getElementById(id); if (el) el.style.display = on ? '' : 'none'; };
        show('account-options', mode === 'account');
        show('name-options', mode === 'name');
        show('password-options', mode === 'password');
        show('pair-options', mode === 'pair');
        checked.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else {
      var preset = document.getElementById('account-preset');
      if (preset) {
        preset.value = 'pinyin';
        preset.dispatchEvent(new Event('change', { bubbles: true }));
      }
      /* 直接套用拼音账号预设的选项（不等 app 监听器就绪） */
      var setBox = function (id, on) { var el = document.getElementById(id); if (el) el.checked = on; };
      setBox('chinese', true); setBox('english', false); setBox('numbers', true);
      setBox('account-double', false); setBox('account-pinyin', true);
      ['style-cute', 'style-cool', 'style-classic', 'style-neutral', 'style-funny'].forEach(function (id) { setBox(id, true); });
      var setVal = function (id, v) { var el = document.getElementById(id); if (el) el.value = v; };
      setVal('account-separator', ''); setVal('account-case', 'lower'); setVal('account-digits', '3');
      var maxlen = document.getElementById('account-maxlength');
      if (maxlen) maxlen.value = '12';
      var pwdLength = document.getElementById('pwd-length');
      if (pwdLength) pwdLength.value = '8';
      save();
    }
    document.addEventListener('change', function (e) {
      if (e.target.closest('#account-options, #name-options, #password-options') ||
          e.target.name === 'generation-type') save();
    });
    document.addEventListener('input', function (e) {
      if (e.target.closest('#account-options, #name-options, #password-options')) save();
    });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  })();

  /* 平台预设：下拉框改胶囊按钮 */
  (function () {
    var select = document.getElementById('account-preset');
    if (!select) return;
    var group = document.createElement('div');
    group.className = 'checkbox-group preset-chips';
    Array.prototype.forEach.call(select.options, function (opt) {
      var chip = document.createElement('label');
      chip.className = 'checkbox-item preset-chip';
      chip.dataset.value = opt.value;
      chip.textContent = opt.textContent;
      chip.addEventListener('click', function () {
        select.value = opt.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
      });
      group.appendChild(chip);
    });
    select.style.display = 'none';
    select.parentNode.appendChild(group);
    function sync() {
      group.querySelectorAll('.preset-chip').forEach(function (c) {
        c.classList.toggle('preset-active', c.dataset.value === select.value);
      });
    }
    select.addEventListener('change', sync);
    sync();
  })();

  /* 导出 TXT：走系统分享，可存到本地文件夹 */
  (function () {
    function shareTxt(lines, filename) {
      lines = (lines || []).filter(function (x) { return x && String(x).trim(); });
      if (!lines.length) { showToast('没有可导出的内容'); return; }
      var blob = new Blob([lines.join('\n')], { type: 'text/plain' });
      var file = new File([blob], filename, { type: 'text/plain' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines.join('\n')).then(function () {
        });
      }
    }
    function stored(key) {
      try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; }
    }
    var exportBtn = document.getElementById('export-btn');
    if (exportBtn) exportBtn.addEventListener('click', function (e) {
      e.stopImmediatePropagation(); e.preventDefault();
      var box = document.getElementById('result-display');
      var lines = box ? box.innerText.split('\n').map(function (x) { return x.trim(); }) : [];
      shareTxt(lines, 'nym-export.txt');
    }, true);
    [['export-history', 'zhscq_history', 'history.txt'],
     ['export-favorites', 'zhscq_favorites', 'favorites.txt']].forEach(function (cfg) {
      var btn = document.getElementById(cfg[0]);
      if (btn) btn.addEventListener('click', function (e) {
        e.stopImmediatePropagation(); e.preventDefault();
        shareTxt(stored(cfg[1]), cfg[2]);
      }, true);
    });
  })();

  /* 历史/收藏：导出与清空按钮移到顶部 */
  document.querySelectorAll('.tab-content').forEach(function (content) {
    var actions = content.querySelector('.actions');
    if (actions) content.insertBefore(actions, content.firstChild);
  });

  /* 导入名字：与本地名字打乱混排、拆字重新组合 */
  (function () {
    var stateEl = settingsPage.querySelector('#imported-names-state');
    var toggle = settingsPage.querySelector('#pref-imported-names');
    var fileInput = settingsPage.querySelector('#import-names-file');
    var localPool = [], localChars = [];
    function imported() {
      try { return JSON.parse(localStorage.getItem('zhscq_imported_names') || '[]'); } catch (e) { return []; }
    }
    function enabled() {
      try { return localStorage.getItem('zhscq_imported_names_on') !== '0'; } catch (e) { return true; }
    }
    function refresh() {
      var n = imported().length;
      stateEl.textContent = n ? '已导入 ' + n + ' 个' : '未导入';
      toggle.checked = enabled() && n > 0;
    }
    refresh();
    toggle.addEventListener('change', function () {
      try { localStorage.setItem('zhscq_imported_names_on', toggle.checked ? '1' : '0'); } catch (e) {}
    });
    settingsPage.querySelector('#import-names').addEventListener('click', function () { fileInput.click(); });
    settingsPage.querySelector('#clear-imported-names').addEventListener('click', function () {
      try { localStorage.removeItem('zhscq_imported_names'); } catch (e) {}
      refresh(); showToast('导入名字已清空');
    });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        var names = [];
        try {
          var parsed = JSON.parse(text);
          if (Array.isArray(parsed)) names = parsed.map(String);
        } catch (e) {}
        if (!names.length) names = text.split(/[\s,，、;；|]+/);
        names = names.map(function (x) { return x.trim(); })
          .filter(function (x) { return /^[\u4e00-\u9fa5]{1,4}$/.test(x); });
        names = Array.from(new Set(names));
        if (!names.length) { showToast('文件里没有可用名字'); return; }
        var merged = Array.from(new Set(imported().concat(names)));
        try {
          localStorage.setItem('zhscq_imported_names', JSON.stringify(merged));
          localStorage.setItem('zhscq_imported_names_on', '1');
        } catch (e) { showToast('导入失败，文件太大'); return; }
        refresh();
        showToast('已导入 ' + names.length + ' 个名字');
      };
      reader.readAsText(f);
      fileInput.value = '';
    });
    settingsPage.querySelector('#import-names-paste-btn').addEventListener('click', function () {
      var input = settingsPage.querySelector('#import-names-paste');
      var names = input.value.split(/[\s,，、;；|]+/)
        .map(function (x) { return x.trim(); })
        .filter(function (x) { return /^[\u4e00-\u9fa5]{1,4}$/.test(x); });
      names = Array.from(new Set(names));
      if (!names.length) { showToast('没有可用名字'); return; }
      var merged = Array.from(new Set(imported().concat(names)));
      try {
        localStorage.setItem('zhscq_imported_names', JSON.stringify(merged));
        localStorage.setItem('zhscq_imported_names_on', '1');
      } catch (e) { showToast('添加失败'); return; }
      input.value = '';
      refresh();
      showToast('已添加 ' + names.length + ' 个名字');
    });
    var namesSheet = makeSheet('导入名字');
    settingsPage.querySelector('#view-imported-names').addEventListener('click', function () {
      var list = imported();
      namesSheet.body.innerHTML = '';
      if (!list.length) {
        namesSheet.body.innerHTML = '<div class="imported-empty">还没有导入名字</div>';
      } else {
        var ul = document.createElement('ul');
        ul.className = 'history-list imported-list';
        list.forEach(function (name) {
          var li = document.createElement('li');
          var span = document.createElement('span');
          span.textContent = name;
          var del = document.createElement('button');
          del.className = 'imported-del';
          del.textContent = '删除';
          del.addEventListener('click', function () {
            var next = imported().filter(function (x) { return x !== name; });
            try { localStorage.setItem('zhscq_imported_names', JSON.stringify(next)); } catch (e) {}
            li.remove();
            refresh();
            showToast('已删除 ' + name);
          });
          li.appendChild(span);
          li.appendChild(del);
          ul.appendChild(li);
        });
        namesSheet.body.appendChild(ul);
      }
      namesSheet.overlay.classList.add('open');
    });
    /* 本地名字池 */
    ['given-names.json', 'Male-name.json', 'Female-name.json'].forEach(function (file) {
      fetch(file).then(function (r) { return r.json(); }).then(function (data) {
        var arr = Array.isArray(data) ? data : Object.values(data).flat();
        arr.forEach(function (x) {
          if (typeof x === 'string' && /^[\u4e00-\u9fa5]{1,3}$/.test(x)) {
            localPool.push(x);
            x.split('').forEach(function (c) { localChars.push(c); });
          }
        });
      }).catch(function () {});
    });
    function shuffle(a) {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function makeGiven(len, imp, impChars) {
      var r = Math.random();
      var pool = null;
      if (r < 0.4 && imp.length) pool = imp;
      else if (r < 0.7 && localPool.length) pool = localPool;
      if (pool) {
        var whole = pick(pool);
        var given = whole.length > len ? whole.slice(whole.length - len) : whole;
        if (given.length === len) return given;
      }
      var chars = shuffle(impChars.concat(localChars).slice());
      var out = '';
      for (var i = 0; i < len; i++) out += chars[i % chars.length];
      return out;
    }
    var box = document.getElementById('result-display');
    if (!box) return;
    var replacing = false;
    new MutationObserver(function () {
      if (replacing || !enabled()) return;
      var imp = imported();
      if (!imp.length) return;
      var mode = document.querySelector('input[name="generation-type"]:checked');
      if (!mode || (mode.value !== 'name' && mode.value !== 'account')) return;
      var lines = box.querySelectorAll('.result-line');
      if (!lines.length) return;
      var impGiven = imp.map(function (x) { return x.length > 2 ? x.slice(1) : x; });
      var impChars = [];
      imp.forEach(function (x) { x.split('').forEach(function (c) { impChars.push(c); }); });
      replacing = true;
      var mapping = {};
      lines.forEach(function (line) {
        var original = line.textContent.trim();
        var fresh = null;
        if (mode.value === 'name') {
          if (!/^[\u4e00-\u9fa5]{2,4}$/.test(original)) return;
          var surname = original.charAt(0);
          var len = Math.min(2, Math.max(1, original.length - 1));
          fresh = surname + makeGiven(len, impGiven, impChars);
        } else {
          /* 账号：把其中的中文段换成混入名字，其余（英文/数字/分隔符）保留 */
          if (!/[\u4e00-\u9fa5]{2,}/.test(original)) return;
          fresh = original.replace(/[\u4e00-\u9fa5]{2,}/g, function (seg) {
            return makeGiven(Math.min(3, seg.length), impGiven, impChars);
          });
        }
        if (fresh && fresh !== original) {
          mapping[original] = fresh;
          line.textContent = fresh;
        }
      });
      /* 同步历史记录里的对应条目 */
      try {
        var hist = JSON.parse(localStorage.getItem('zhscq_history') || '[]');
        var changed = false;
        hist = hist.map(function (h) {
          if (mapping[h]) { changed = true; return mapping[h]; }
          return h;
        });
        if (changed) localStorage.setItem('zhscq_history', JSON.stringify(hist));
      } catch (e) {}
      setTimeout(function () { replacing = false; }, 0);
    }).observe(box, { childList: true });
  })();

  /* 震动反馈：iOS 开关触感 + vibrate 兜底 */
  var hapticLabel = document.createElement('label');
  hapticLabel.className = 'haptic-switch';
  hapticLabel.innerHTML = '<input type="checkbox" switch>';
  document.body.appendChild(hapticLabel);
  function haptic() {
    if (prefs.haptic === false) return;
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.haptic) {
      window.webkit.messageHandlers.haptic.postMessage(1);
      return;
    }
    try { hapticLabel.click(); } catch (e) {}
    if (navigator.vibrate) navigator.vibrate(10);
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('button, .checkbox-item, .tab, .pair-switch, .group-fold-label, .options-toggle, .alpha-tabs button, .theme-seg button, select')) {
      haptic();
    }
  }, true);

  /* 复制/收藏以界面显示为准（混入后一致）+ 长按复制单条 */
  (function () {
    function resultLines() {
      var box = document.getElementById('result-display');
      if (!box) return [];
      var lines = box.querySelectorAll('.result-line');
      if (lines.length) return Array.from(lines).map(function (l) { return l.textContent.trim(); }).filter(Boolean);
      return (box.innerText || box.textContent || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    }
    function copyText(text, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      }
    }
    var copyBtn = document.getElementById('copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function (e) {
      var lines = resultLines();
      if (!lines.length) return;
      e.stopImmediatePropagation(); e.preventDefault();
      copyText(lines.join('\n'), '已复制 ' + lines.length + ' 条');
    }, true);
    var favBtn = document.getElementById('favorite-btn');
    if (favBtn) {
      favBtn.disabled = false;
      favBtn.removeAttribute('disabled');
      new MutationObserver(function () {
        if (favBtn.disabled) { favBtn.disabled = false; favBtn.removeAttribute('disabled'); }
      }).observe(favBtn, { attributes: true, attributeFilter: ['disabled'] });
      favBtn.addEventListener('click', function (e) {
        e.stopImmediatePropagation(); e.preventDefault();
        var lines = resultLines();
        if (!lines.length) return;
        var favs = [];
        try { favs = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]'); } catch (err) {}
        var allFav = lines.every(function (l) { return favs.indexOf(l) !== -1; });
        if (allFav) {
          favs = favs.filter(function (f) { return lines.indexOf(f) === -1; });
          favBtn.classList.remove('fav-done');
        } else {
          var added = 0;
          lines.forEach(function (l) { if (favs.indexOf(l) === -1) { favs.unshift(l); added++; } });
          favBtn.classList.add('fav-done');
        }
        try { window.__writeFavorites(favs); } catch (err) {}
        syncFavoriteLists(favs);
      }, true);
    }
    var box = document.getElementById('result-display');
    if (box && favBtn) {
      new MutationObserver(function () {
        var lines = resultLines();
        var favs = [];
        try { favs = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]'); } catch (err) {}
        var allFav = lines.length > 0 && lines.every(function (l) { return favs.indexOf(l) !== -1; });
        favBtn.classList.toggle('fav-done', allFav);
      }).observe(box, { childList: true, characterData: true, subtree: true });
    }
    if (box) {
      var timer = null, longPressed = false;
      box.addEventListener('pointerdown', function (e) {
        var line = e.target.closest('.result-line');
        if (!line) return;
        longPressed = false;
        timer = setTimeout(function () {
          longPressed = true;
          copyText(line.textContent.trim(), '已复制：' + line.textContent.trim());
        }, 500);
      });
      ['pointerup', 'pointercancel', 'pointermove'].forEach(function (ev) {
        box.addEventListener(ev, function () { if (timer) clearTimeout(timer); });
      });
      box.addEventListener('click', function (e) {
        if (longPressed) { e.stopImmediatePropagation(); e.preventDefault(); longPressed = false; }
      }, true);
    }
  })();

  function showToast(msg) {
    var t = document.querySelector('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t.__timer);
    t.__timer = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  /* 收藏列表与历史红心同步（原逻辑内部数组不感知外部写入） */
  function syncFavoriteLists(favs) {
    if (!favs) {
      try { favs = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]'); } catch (e) { favs = []; }
    }
    var list = document.getElementById('favorites-list');
    if (list) {
      list.innerHTML = '';
      if (!favs.length) {
        list.innerHTML = '<li class="history-empty">暂无收藏</li>';
      }
      favs.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'history-item';
        var span = document.createElement('span');
        span.textContent = item;
        li.appendChild(span);
        var actions = document.createElement('div');
        actions.className = 'history-actions';
        var favBtn = document.createElement('button');
        favBtn.className = 'icon-btn favorite';
        favBtn.setAttribute('aria-label', '取消收藏');
        favBtn.innerHTML = '<svg class="ic"><use href="#i-heart"></use></svg>';
        favBtn.addEventListener('click', function () {
          var cur = [];
          try { cur = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]'); } catch (e) {}
          cur = cur.filter(function (f) { return f !== item; });
          window.__writeFavorites(cur);
          syncFavoriteLists(cur);
          showToast('已取消收藏');
        });
        var copyBtn = document.createElement('button');
        copyBtn.className = 'icon-btn copy';
        copyBtn.setAttribute('aria-label', '复制');
        copyBtn.innerHTML = '<svg class="ic"><use href="#i-copy"></use></svg>';
        copyBtn.addEventListener('click', function () {
          if (navigator.clipboard) navigator.clipboard.writeText(item);
        });
        actions.appendChild(favBtn);
        actions.appendChild(copyBtn);
        li.appendChild(actions);
        list.appendChild(li);
      });
    }
    document.querySelectorAll('#history-list .history-item').forEach(function (li) {
      var text = li.querySelector('span') ? li.querySelector('span').textContent.trim() : '';
      var btn = li.querySelector('.icon-btn.favorite');
      if (btn) btn.setAttribute('aria-label', favs.indexOf(text) !== -1 ? '取消收藏' : '收藏');
    });
  }
  syncFavoriteLists();
  document.addEventListener('click', function (e) {
    if (e.target.closest('#history-list .icon-btn.favorite, #favorites-list .icon-btn.favorite, .tab, .history-fab')) {
      setTimeout(function () { syncFavoriteLists(); }, 80);
    }
  }, true);
  var favListEl = document.getElementById('favorites-list');
  if (favListEl) {
    var syncing = false;
    new MutationObserver(function () {
      if (syncing) return;
      var favs = [];
      try { favs = JSON.parse(localStorage.getItem('zhscq_favorites') || '[]'); } catch (e) {}
      var shown = Array.from(favListEl.querySelectorAll('.history-item span'))
        .map(function (x) { return x.textContent.trim(); });
      if (JSON.stringify(shown) !== JSON.stringify(favs)) {
        syncing = true;
        syncFavoriteLists(favs);
        setTimeout(function () { syncing = false; }, 0);
      }
    }).observe(favListEl, { childList: true });
  }

  /* 设置数字可点按输入 */
  (function () {
    function makeEditable(valueEl, slider, suffix) {
      if (!valueEl || !slider) return;
      valueEl.classList.add('editable-value');
      valueEl.addEventListener('click', function () {
        var input = document.createElement('input');
        input.type = 'number';
        input.className = 'editable-input';
        input.value = slider.value;
        input.min = slider.min;
        input.max = slider.max;
        valueEl.replaceWith(input);
        input.focus();
        input.select();
        function commit() {
          var v = parseInt(input.value, 10);
          if (!isNaN(v)) {
            v = Math.max(parseInt(slider.min, 10), Math.min(parseInt(slider.max, 10), v));
            slider.value = v;
            slider.dispatchEvent(new Event('input', { bubbles: true }));
          }
          input.replaceWith(valueEl);
        }
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
      });
    }
    makeEditable(settingsPage.querySelector('#alpha-value'), settingsPage.querySelector('#card-alpha'));
    makeEditable(settingsPage.querySelector('#wallpaper-blur-value'), settingsPage.querySelector('#wallpaper-blur'));
    makeEditable(settingsPage.querySelector('#wallpaper-dim-value'), settingsPage.querySelector('#wallpaper-dim'));
  })();

  /* 壁纸模糊/压暗 */
  (function () {
    var blurSlider = settingsPage.querySelector('#wallpaper-blur');
    var dimSlider = settingsPage.querySelector('#wallpaper-dim');
    var blurValue = settingsPage.querySelector('#wallpaper-blur-value');
    var dimValue = settingsPage.querySelector('#wallpaper-dim-value');
    var fx = { blur: 0, dim: 0 };
    try { fx = Object.assign(fx, JSON.parse(localStorage.getItem('zhscq_wallpaper_fx') || '{}')); } catch (e) {}
    function apply() {
      var layer = document.querySelector('.wallpaper-layer');
      if (layer) {
        layer.style.filter = 'blur(' + fx.blur + 'px) brightness(' + (1 - fx.dim / 100) + ')';
        layer.style.transform = fx.blur > 0 ? 'scale(1.08)' : '';
      }
      blurValue.textContent = fx.blur;
      dimValue.textContent = fx.dim + '%';
      blurSlider.value = fx.blur;
      dimSlider.value = fx.dim;
    }
    blurSlider.addEventListener('input', function () {
      fx.blur = parseInt(blurSlider.value, 10);
      try { localStorage.setItem('zhscq_wallpaper_fx', JSON.stringify(fx)); } catch (e) {}
      apply();
    });
    dimSlider.addEventListener('input', function () {
      fx.dim = parseInt(dimSlider.value, 10);
      try { localStorage.setItem('zhscq_wallpaper_fx', JSON.stringify(fx)); } catch (e) {}
      apply();
    });
    apply();
    new MutationObserver(apply).observe(document.body, { childList: true });
  })();

  /* 历史/收藏搜索框 */
  document.querySelectorAll('.tab-content').forEach(function (content) {
    var search = document.createElement('input');
    search.type = 'search';
    search.className = 'history-search';
    search.placeholder = '搜索';
    content.insertBefore(search, content.firstChild);
    search.addEventListener('input', function () {
      var q = search.value.trim();
      content.querySelectorAll('.history-list li').forEach(function (li) {
        li.style.display = !q || li.textContent.indexOf(q) !== -1 ? '' : 'none';
      });
    });
  });

  /* 批量生成数量改名批量生成 */
  document.querySelectorAll('.options-panel .form-group > label').forEach(function (label) {
    if (label.textContent.indexOf('批量生成数量') !== -1) {
      label.childNodes.forEach(function (n) {
        if (n.nodeType === 3) n.textContent = n.textContent.replace('批量生成数量', '批量生成');
      });
    }
  });

  /* 生成页选项收缩/展开 */
  var optionsPanel = document.querySelector('.options-panel');
  if (optionsPanel) {
    var toggleBar = document.createElement('button');
    toggleBar.className = 'options-toggle';
    toggleBar.innerHTML = '<span>功能选项</span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    optionsPanel.parentNode.insertBefore(toggleBar, optionsPanel);
    var collapsed = false;
    try { collapsed = localStorage.getItem('zhscq_options_collapsed') === '1'; } catch (e) {}
    function applyCollapsed() {
      optionsPanel.style.display = collapsed ? 'none' : '';
      toggleBar.classList.toggle('collapsed', collapsed);
      toggleBar.querySelector('span').textContent = '功能选项';
    }
    applyCollapsed();
    toggleBar.addEventListener('click', function () {
      collapsed = !collapsed;
      try { localStorage.setItem('zhscq_options_collapsed', collapsed ? '1' : '0'); } catch (e) {}
      applyCollapsed();
    });
  }

  /* 每个选项组可单独收缩/展开（点组标题） */
  (function () {
    var panel = document.querySelector('.options-panel');
    if (!panel) return;
    var states = {};
    try { states = JSON.parse(localStorage.getItem('zhscq_group_collapsed') || '{}'); } catch (e) {}
    panel.querySelectorAll('.form-group').forEach(function (group) {
      var label = group.querySelector(':scope > label');
      if (!label || label.dataset.foldBound) return;
      label.dataset.foldBound = '1';
      var key = label.textContent.trim();
      group.dataset.ag = key.indexOf('平台预设') === 0 ? 'preset'
        : key.indexOf('账号类型') === 0 ? 'type'
        : key.indexOf('中文风格') === 0 ? 'style' : 'other';
      label.classList.add('group-fold-label');
      if (label.firstChild && label.firstChild.nodeType === 3) {
        label.firstChild.textContent = label.firstChild.textContent.replace(/[：:]\s*$/, '');
      }
      var chev = document.createElement('span');
      chev.className = 'group-chevron';
      chev.textContent = '›';
      label.appendChild(chev);
      function apply() {
        var c = !!states[key];
        group.classList.toggle('group-collapsed', c);
        Array.prototype.forEach.call(group.children, function (child) {
          if (child !== label) child.style.display = c ? 'none' : '';
        });
      }
      apply();
      label.addEventListener('click', function () {
        states[key] = !states[key];
        try { localStorage.setItem('zhscq_group_collapsed', JSON.stringify(states)); } catch (e) {}
        apply();
      });
    });
  })();

  /* 底部标签栏 */
  var tabBar = document.createElement('nav');
  tabBar.className = 'app-tab-bar';
  tabBar.innerHTML =
    '<button data-view="generate" class="active"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.2"/></svg><span>生成</span></button>' +
    '<button data-view="settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>设置</span></button>';
  document.body.appendChild(tabBar);
  document.body.dataset.view = 'generate';
  tabBar.querySelectorAll('button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.body.dataset.view = btn.dataset.view;
      tabBar.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      window.scrollTo(0, 0);
    });
  });

  /* 滑动切页：左右侧拉都切换生成/设置页 */
  var touchX = 0, touchY = 0, touchSkip = false;
  document.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0];
    touchX = t.clientX; touchY = t.clientY;
    touchSkip = !!e.target.closest('input, select, textarea, .alpha-tabs, .sheet-overlay, .app-tab-bar');
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (touchSkip) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchX;
    var dy = t.clientY - touchY;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 60) return;
    var view = document.body.dataset.view;
    tabBar.querySelector('[data-view="' + (view === 'settings' ? 'generate' : 'settings') + '"]').click();
  }, { passive: true });
})();


/* 点击生成不弹「已生成」提示（其他提示保留） */
(function () {
  if (typeof window.showNotification !== 'function') return;
  var orig = window.showNotification;
  window.showNotification = function (msg, type) {
    if (typeof msg === 'string' && (msg.indexOf('已生成') !== -1 || msg.indexOf('已复制') !== -1)) return;
    return orig(msg, type);
  };
})();
