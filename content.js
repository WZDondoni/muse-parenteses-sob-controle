// Parênteses sob controle — Muse (v1.2)
// Painel flutuante no chat: estado dos parênteses/colchetes/chaves,
// fechamento automático (inclusive aspas ' e "), envolver seleção,
// numeração, quebra de linha e modo rainbow (pares coloridos por nível).
// Atalhos: Alt+B painel · Alt+N numerar · Alt+R rainbow · Shift+Enter quebra linha.

(function () {
  'use strict';
  if (window.__parentesesSobControle) return;
  window.__parentesesSobControle = true;

  var PAIRS = { '(': ')', '[': ']', '{': '}' };
  var CLOSERS = { ')': '(', ']': '[', '}': '{' };
  var QUOTES = { '"': true, "'": true };
  var PALETTES = [
    { name: 'VS Code padrão', colors: ['#FFD700', '#DA70D6', '#179FFF'] },
    { name: 'One Dark', colors: ['#E06C75', '#E5C07B', '#98C379', '#56B6C2', '#61AFEF', '#C678DD'] },
    { name: 'Dracula', colors: ['#FF79C6', '#BD93F9', '#8BE9FD', '#50FA7B', '#F1FA8C', '#FFB86C'] },
    { name: 'Monokai', colors: ['#F92672', '#A6E22E', '#FD971F', '#E6DB74', '#66D9EF', '#AE81FF'] }
  ];
  var paletteIdx = 0;
  var RAINBOW = PALETTES[0].colors;

  var composer = null;
  var panel, statusEl, rainbowBtn, innerBtn, boldBtn;
  var panelHiddenByUser = false;
  var rainbowOn = false;
  var innerOn = false;
  var boldOn = true;
  var overlay = null;
  try {
    rainbowOn = localStorage.getItem('psc-rainbow') === '1';
    innerOn = localStorage.getItem('psc-inner') === '1';
    boldOn = localStorage.getItem('psc-bold') !== '0';
    paletteIdx = Math.min(PALETTES.length - 1,
      Math.max(0, parseInt(localStorage.getItem('psc-palette') || '0', 10) || 0));
    RAINBOW = PALETTES[paletteIdx].colors;
  } catch (err) {}

  function isVisible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 80 && r.height > 20 && r.bottom > 0 && r.top < window.innerHeight;
  }

  function findComposer() {
    var candidates = Array.prototype.slice.call(
      document.querySelectorAll('textarea, [contenteditable="true"], [contenteditable=""]')
    ).filter(isVisible);
    if (!candidates.length) return null;
    // O compositor do chat costuma ser o campo editável mais baixo da tela.
    candidates.sort(function (a, b) {
      return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom;
    });
    return candidates[0];
  }

  function getText(el) {
    return el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? el.value : el.innerText || '';
  }

  function checkBalance(text) {
    var stack = [];
    var mismatched = 0;
    var missingOpeners = []; // aberturas que faltam (fechamentos sobrando)
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (PAIRS[ch]) stack.push(ch);
      else if (CLOSERS[ch]) {
        if (stack.length && stack[stack.length - 1] === CLOSERS[ch]) stack.pop();
        else { mismatched++; missingOpeners.push(CLOSERS[ch]); }
      }
    }
    return { open: stack, mismatched: mismatched, missingOpeners: missingOpeners };
  }

  var lastStatusText = '';
  function renderStatus() {
    if (!composer || !statusEl) return;
    var res = checkBalance(getText(composer));
    var dot = statusEl.querySelector('.psc-dot');
    var label = statusEl.querySelector('span:last-child');
    var text, color, warn;
    if (!res.open.length && !res.mismatched) {
      text = '✓ tudo fechado'; color = '#1a7f37'; warn = false;
    } else {
      var parts = [];
      if (res.open.length) {
        var closers = res.open.slice().reverse().map(function (c) { return PAIRS[c]; });
        parts.push('feche com ' + closers.join(' '));
      }
      if (res.mismatched) parts.push(res.mismatched + ' fechamento(s) sobrando');
      text = '⚠ ' + parts.join(' · '); color = '#b42318'; warn = true;
    }
    if (text !== lastStatusText) {
      lastStatusText = text;
      label.textContent = text;
      label.style.color = color;
      if (dot) dot.className = warn ? 'psc-dot warn' : 'psc-dot';
      if (panel && panel._miniBtn) {
        var md = panel._miniBtn.querySelector('.psc-dot');
        if (md) md.className = warn ? 'psc-dot warn' : 'psc-dot';
        var ml = panel._miniBtn.querySelector('.psc-mini-left');
        var mr = panel._miniBtn.querySelector('.psc-mini-right');
        if (ml) ml.textContent = res.missingOpeners.join('');
        if (mr) mr.textContent = res.open.slice().reverse()
          .map(function (c) { return PAIRS[c]; }).join('');
        panel._miniBtn.title = warn
          ? text + ' — clique para expandir (Alt+B)'
          : 'Tudo fechado — clique para expandir (Alt+B)';
      }
    }
    renderRainbow();
  }

  // --- rainbow: cada par com sua cor, desenhado sobre os caracteres reais ---
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Atribui uma cor a cada par, na ordem em que ele abre; o fechamento
  // recebe a cor da sua abertura. Aspas também entram como pares.
  // Com innerOn, o texto dentro do par ganha a cor do par mais interno.
  // Retorna array de {color, bracket} ou null por caractere.
  function pairColors(text) {
    var colors = new Array(text.length).fill(null);
    var stack = []; // {ch, color}
    var quoteStack = { '"': [], "'": [] };
    var counter = 0;
    function nextColor() { return RAINBOW[(counter++) % RAINBOW.length]; }
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (PAIRS[ch]) {
        var c = nextColor();
        colors[i] = { color: c, bracket: true };
        stack.push({ ch: ch, color: c });
      } else if (CLOSERS[ch]) {
        var found = null;
        for (var j = stack.length - 1; j >= 0; j--) {
          if (stack[j].ch === CLOSERS[ch]) { found = stack[j]; stack.splice(j, 1); break; }
        }
        colors[i] = { color: found ? found.color : '#b42318', bracket: true };
      } else if (QUOTES[ch]) {
        if (quoteStack[ch].length) colors[i] = { color: quoteStack[ch].pop(), bracket: true };
        else {
          var qc = nextColor();
          colors[i] = { color: qc, bracket: true };
          quoteStack[ch].push(qc);
        }
      } else if (innerOn) {
        var inner = null;
        if (quoteStack['"'].length) inner = quoteStack['"'][quoteStack['"'].length - 1];
        else if (quoteStack["'"].length) inner = quoteStack["'"][quoteStack["'"].length - 1];
        else if (stack.length) inner = stack[stack.length - 1].color;
        if (inner) colors[i] = { color: inner, bracket: false };
      }
    }
    return colors;
  }

  function rainbowHtml(text) {
    var colors = pairColors(text);
    var out = '';
    for (var i = 0; i < text.length; i++) {
      if (colors[i]) {
        var shadow = colors[i].bracket || boldOn
          ? ';text-shadow:0.6px 0 0 ' + colors[i].color : '';
        out += '<span style="color:' + colors[i].color + shadow + '">' +
          escapeHtml(text[i]) + '</span>';
      } else out += escapeHtml(text[i]);
    }
    return out + '\n';
  }

  var glyphLayer = null;
  var measureCtx = null;
  function ensureGlyphLayer() {
    if (glyphLayer) return glyphLayer;
    glyphLayer = document.createElement('div');
    glyphLayer.setAttribute('aria-hidden', 'true');
    glyphLayer.style.cssText = 'position:fixed;inset:0;z-index:2147483646;' +
      'pointer-events:none;overflow:hidden;';
    document.body.appendChild(glyphLayer);
    return glyphLayer;
  }

  function copyFontStyle(from, to) {
    var cs = window.getComputedStyle(from);
    to.style.fontFamily = cs.fontFamily;
    to.style.fontSize = cs.fontSize;
    to.style.fontWeight = cs.fontWeight;
    to.style.fontStyle = cs.fontStyle;
    to.style.lineHeight = cs.lineHeight;
    to.style.letterSpacing = cs.letterSpacing;
    to.style.wordSpacing = cs.wordSpacing;
    return cs;
  }

  function parseColor(str) {
    var m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  }

  // Cor de fundo real atrás do texto: compõe as camadas translúcidas
  // (a caixa costuma ser rgba branco 8% sobre o fundo escuro) até ficar opaca.
  function resolveBg(el) {
    var layers = [];
    var node = el;
    while (node && node !== document.documentElement) {
      var c = parseColor(window.getComputedStyle(node).backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 1) break;
      }
      node = node.parentElement;
    }
    if (!layers.length) return '#1a1a1a';
    var out = layers[layers.length - 1];
    for (var i = layers.length - 2; i >= 0; i--) {
      var top = layers[i];
      out = {
        r: Math.round(top.r * top.a + out.r * (1 - top.a)),
        g: Math.round(top.g * top.a + out.g * (1 - top.a)),
        b: Math.round(top.b * top.a + out.b * (1 - top.a)),
        a: 1
      };
    }
    return 'rgb(' + out.r + ',' + out.g + ',' + out.b + ')';
  }

  // contenteditable: colore o texto de verdade com a CSS Custom Highlight
  // API — sem camada por cima, sem glifo desenhado, desvio impossível.
  var highlightStyleEl = null;
  function ensureHighlightStyles() {
    if (!highlightStyleEl) {
      highlightStyleEl = document.createElement('style');
      highlightStyleEl.id = 'psc-highlight-styles';
      document.head.appendChild(highlightStyleEl);
    }
    var css = '';
    RAINBOW.forEach(function (c, i) {
      css += '::highlight(psc-c' + i + '){color:' + c +
        (boldOn ? ';text-shadow:0.6px 0 0 ' + c : '') + '}';
    });
    css += '::highlight(psc-unmatched){color:#b42318' +
      (boldOn ? ';text-shadow:0.6px 0 0 #b42318' : '') + '}';
    if (highlightStyleEl.textContent !== css) highlightStyleEl.textContent = css;
  }

  function clearHighlights() {
    if (window.CSS && CSS.highlights) {
      RAINBOW.forEach(function (_, i) { CSS.highlights.delete('psc-c' + i); });
      for (var i = 0; i < 8; i++) CSS.highlights.delete('psc-c' + i);
      CSS.highlights.delete('psc-unmatched');
    }
  }

  function renderRainbowEditable() {
    if (!(window.CSS && CSS.highlights && window.Highlight)) return;
    ensureHighlightStyles();
    var text = getText(composer);
    var colors = pairColors(text);
    var byName = {};
    var walker = document.createTreeWalker(composer, NodeFilter.SHOW_TEXT);
    var offset = 0, node;
    while ((node = walker.nextNode())) {
      var nodeText = node.textContent;
      var runStart = -1, runName = null;
      function flush(endIdx) {
        if (runStart >= 0 && endIdx > runStart) {
          var r = document.createRange();
          r.setStart(node, runStart);
          r.setEnd(node, endIdx);
          (byName[runName] = byName[runName] || []).push(r);
        }
        runStart = -1; runName = null;
      }
      for (var i = 0; i < nodeText.length; i++) {
        var entry = colors[offset + i];
        var name = null;
        if (entry && (entry.bracket || text.length <= 6000)) {
          name = entry.color === '#b42318'
            ? 'psc-unmatched'
            : 'psc-c' + RAINBOW.indexOf(entry.color);
        }
        if (name !== runName) { flush(i); if (name) { runStart = i; runName = name; } }
      }
      flush(nodeText.length);
      offset += nodeText.length;
      if (offset < text.length && text[offset] === '\n') offset++;
    }
    clearHighlights();
    Object.keys(byName).forEach(function (name) {
      var h = new Highlight();
      byName[name].forEach(function (r) { h.add(r); });
      CSS.highlights.set(name, h);
    });
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;' +
      'overflow:hidden;white-space:pre-wrap;word-break:break-word;color:transparent;';
    document.body.appendChild(overlay);
    return overlay;
  }

  var rainbowQueued = false;
  var lastRainbowKey = '';
  function renderRainbow() {
    if (rainbowQueued) return;
    rainbowQueued = true;
    requestAnimationFrame(function () {
      rainbowQueued = false;
      if (!rainbowOn || !composer) {
        lastRainbowKey = '';
        if (overlay) overlay.style.display = 'none';
        if (glyphLayer) glyphLayer.innerHTML = '';
        clearHighlights();
        if (composer && isTextarea(composer) && composer.dataset.pscColor) {
          composer.style.color = composer.dataset.pscColor;
          delete composer.dataset.pscColor;
        }
        return;
      }
      // Não reconstrói a camada se nada mudou: mexer no DOM à toa
      // enquanto ele digita pode bagunçar a seleção do editor.
      var cr = composer.getBoundingClientRect();
      var key = getText(composer) + '|' + innerOn + '|' + boldOn + '|' +
        Math.round(cr.left) + ',' + Math.round(cr.top) + ',' +
        Math.round(cr.width) + 'x' + Math.round(cr.height) + '|' +
        (composer.scrollTop || 0);
      if (key === lastRainbowKey) return;
      lastRainbowKey = key;
      if (!isTextarea(composer)) {
        if (overlay) overlay.style.display = 'none';
        renderRainbowEditable();
        return;
      }
      if (glyphLayer) glyphLayer.innerHTML = '';
      // textarea: o texto original fica transparente (só o cursor aparece)
      // e o espelho mostra o texto inteiro, com os pares coloridos.
      if (!composer.dataset.pscColor) {
        composer.dataset.pscColor = window.getComputedStyle(composer).color;
      }
      composer.style.caretColor = composer.dataset.pscColor;
      composer.style.setProperty('color', 'transparent', 'important');
      var ov = ensureOverlay();
      ov.style.color = composer.dataset.pscColor;
      var fcs = window.getComputedStyle(composer);
      ['fontVariationSettings','fontFeatureSettings','fontKerning','fontStretch',
       'textRendering','direction','textAlign','textIndent','tabSize',
       'overflowWrap','wordBreak','whiteSpace'].forEach(function (p) {
        try { ov.style[p] = fcs[p]; } catch (err) {}
      });
      var r = composer.getBoundingClientRect();
      var cs = copyFontStyle(composer, ov);
      ov.style.display = 'block';
      ov.style.left = r.left + 'px';
      ov.style.top = r.top + 'px';
      // Se a página usa zoom/escala no compositor, o espelho (fora dele)
      // nasce menor e o desvio acumula. Compensa com a mesma escala.
      var zoom = composer.offsetWidth ? r.width / composer.offsetWidth : 1;
      ov.style.width = composer.offsetWidth + 'px';
      ov.style.height = composer.offsetHeight + 'px';
      ov.style.transformOrigin = 'top left';
      ov.style.transform = zoom !== 1 ? 'scale(' + zoom + ')' : '';
      ov.style.paddingTop = cs.paddingTop;
      ov.style.paddingRight = cs.paddingRight;
      ov.style.paddingBottom = cs.paddingBottom;
      ov.style.paddingLeft = cs.paddingLeft;
      ov.style.borderTopWidth = cs.borderTopWidth;
      ov.style.borderRightWidth = cs.borderRightWidth;
      ov.style.borderBottomWidth = cs.borderBottomWidth;
      ov.style.borderLeftWidth = cs.borderLeftWidth;
      ov.style.borderStyle = 'solid';
      ov.style.borderColor = 'transparent';
      ov.style.boxSizing = 'border-box';
      ov.innerHTML = rainbowHtml(getText(composer));
      ov.scrollTop = composer.scrollTop || 0;
      ov.scrollLeft = composer.scrollLeft || 0;
    });
  }

  function setRainbow(on) {
    rainbowOn = on;
    try { localStorage.setItem('psc-rainbow', on ? '1' : '0'); } catch (err) {}
    if (rainbowBtn) rainbowBtn.style.opacity = on ? '1' : '.45';
    renderRainbow();
  }

  function setInner(on) {
    innerOn = on;
    try { localStorage.setItem('psc-inner', on ? '1' : '0'); } catch (err) {}
    if (innerBtn) innerBtn.style.opacity = on ? '1' : '.45';
    if (on && !rainbowOn) setRainbow(true);
    renderRainbow();
  }

  function setPalette(idx) {
    paletteIdx = idx;
    RAINBOW = PALETTES[idx].colors;
    try { localStorage.setItem('psc-palette', String(idx)); } catch (err) {}
    lastRainbowKey = '';
    if (!rainbowOn) setRainbow(true);
    renderRainbow();
    refreshPaletteMenu();
  }

  var paletteMenu = null;
  var paletteHideTimer = null;
  function refreshPaletteMenu() {
    if (!paletteMenu) return;
    Array.prototype.forEach.call(paletteMenu.querySelectorAll('.psc-pal-row'), function (row, i) {
      row.style.background = i === paletteIdx ? 'rgba(168,140,255,.30)' : 'transparent';
      row.querySelector('.psc-pal-check').textContent = i === paletteIdx ? '✓' : '';
    });
  }
  function showPaletteMenu() {
    clearTimeout(paletteHideTimer);
    if (!paletteMenu) {
      paletteMenu = document.createElement('div');
      paletteMenu.className = 'psc-pal-menu';
      var title = document.createElement('div');
      title.className = 'psc-pal-title';
      title.textContent = 'Paleta de cores — atalho: Alt+R';
      paletteMenu.appendChild(title);
      PALETTES.forEach(function (pal, i) {
        var row = document.createElement('div');
        row.className = 'psc-pal-row';
        var dots = pal.colors.map(function (c) {
          return '<span class="psc-pal-dot" style="background:' + c + '"></span>';
        }).join('');
        row.innerHTML = '<span class="psc-pal-check"></span>' +
          '<span class="psc-pal-name">' + pal.name + '</span>' +
          '<span class="psc-pal-dots">' + dots + '</span>';
        row.addEventListener('mousedown', function (e) {
          e.preventDefault();
          setPalette(i);
        });
        paletteMenu.appendChild(row);
      });
      paletteMenu.addEventListener('mouseenter', function () { clearTimeout(paletteHideTimer); });
      paletteMenu.addEventListener('mouseleave', hidePaletteMenuSoon);
      document.body.appendChild(paletteMenu);
    }
    refreshPaletteMenu();
    var r = rainbowBtn.getBoundingClientRect();
    paletteMenu.style.display = 'block';
    paletteMenu.style.left = Math.max(8, r.left + r.width / 2 - paletteMenu.offsetWidth / 2) + 'px';
    paletteMenu.style.top = (r.top - paletteMenu.offsetHeight - 10) + 'px';
  }
  function hidePaletteMenuSoon() {
    clearTimeout(paletteHideTimer);
    paletteHideTimer = setTimeout(function () {
      if (paletteMenu) paletteMenu.style.display = 'none';
    }, 250);
  }

  function setBold(on) {
    boldOn = on;
    try { localStorage.setItem('psc-bold', on ? '1' : '0'); } catch (err) {}
    if (boldBtn) boldBtn.style.opacity = on ? '1' : '.45';
    renderRainbow();
  }

  // --- edição em textarea ---
  function insertAtCursor(el, text, cursorOffset) {
    var start = el.selectionStart, end = el.selectionEnd;
    el.setRangeText(text, start, end, 'end');
    if (typeof cursorOffset === 'number') {
      var pos = start + cursorOffset;
      el.setSelectionRange(pos, pos);
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
    renderStatus();
  }

  function isTextarea(el) { return el && el.tagName === 'TEXTAREA'; }

  // Texto antes do cursor (contenteditable), para numeração e pares.
  function textBeforeCaret() {
    var sel = window.getSelection();
    if (!sel.rangeCount) return '';
    var range = sel.getRangeAt(0).cloneRange();
    range.selectNodeContents(composer);
    range.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset);
    return range.toString();
  }

  function wrapSelection(open) {
    if (!composer) return;
    var close = PAIRS[open];
    composer.focus();
    if (isTextarea(composer)) {
      var start = composer.selectionStart, end = composer.selectionEnd;
      var selected = composer.value.slice(start, end);
      composer.setRangeText(open + selected + close, start, end, 'end');
      composer.setSelectionRange(start + 1, end + 1);
      composer.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      var sel = window.getSelection();
      var text = sel ? sel.toString() : '';
      document.execCommand('insertText', false, open + text + close);
      // Volta o cursor para dentro do par (e reseleciona o texto, se havia).
      if (sel && sel.modify) {
        for (var i = 0; i < text.length + 1; i++) sel.modify('extend', 'backward', 'character');
        if (!text) sel.collapseToStart();
      }
    }
    renderStatus();
  }

  function numberLines(block) {
    var lines = block.split('\n');
    var allNumbered = lines.every(function (l) { return /^\s*\d+\.\s/.test(l) || l.trim() === ''; });
    var n = 0;
    return lines.map(function (l) {
      if (l.trim() === '') return l;
      if (allNumbered) return l.replace(/^\s*\d+\.\s/, '');
      n++;
      return n + '. ' + l.replace(/^\s*\d+\.\s/, '');
    }).join('\n');
  }

  function toggleNumbering() {
    if (!composer) return;
    composer.focus();
    if (isTextarea(composer)) {
      var value = composer.value;
      var start = composer.selectionStart, end = composer.selectionEnd;
      var lineStart = value.lastIndexOf('\n', start - 1) + 1;
      var lineEnd = value.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = value.length;
      composer.setRangeText(numberLines(value.slice(lineStart, lineEnd)), lineStart, lineEnd, 'end');
      composer.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      var sel = window.getSelection();
      var text = sel ? sel.toString() : '';
      document.execCommand('insertText', false, text ? numberLines(text) : '1. ');
    }
    renderStatus();
  }

  function insertLineBreak() {
    if (!composer) return;
    if (composer.tagName === 'TEXTAREA') insertAtCursor(composer, '\n');
    else document.execCommand('insertText', false, '\n');
  }

  // --- fechamento automático ---
  function onKeydown(e) {
    if (e.altKey && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      panelHiddenByUser = !panelHiddenByUser;
      applyPanelVisibility();
      return;
    }
    if (e.altKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      toggleNumbering();
      return;
    }
    if (e.altKey && (e.key === 'r' || e.key === 'R')) {
      e.preventDefault();
      setRainbow(!rainbowOn);
      return;
    }
    if (e.altKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      setInner(!innerOn);
      return;
    }
    if (e.altKey && (e.key === 'h' || e.key === 'H')) {
      e.preventDefault();
      setBold(!boldOn);
      return;
    }
    if (!composer || document.activeElement !== composer) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var ta = isTextarea(composer);
    var sel = window.getSelection();
    var hasSelection = ta
      ? composer.selectionStart !== composer.selectionEnd
      : !!(sel && !sel.isCollapsed);

    // Shift+Enter numa linha numerada continua a lista: "2. texto" -> "3. "
    if (e.key === 'Enter' && e.shiftKey && !hasSelection) {
      var before = ta
        ? composer.value.slice(0, composer.selectionStart)
        : textBeforeCaret();
      var line = before.slice(before.lastIndexOf('\n') + 1);
      var m = line.match(/^\s*(\d+)\.\s/);
      if (m) {
        e.preventDefault();
        var next = '\n' + (parseInt(m[1], 10) + 1) + '. ';
        if (ta) insertAtCursor(composer, next);
        else { document.execCommand('insertText', false, next); renderStatus(); }
      }
      return;
    }

    if (PAIRS[e.key] || QUOTES[e.key]) {
      var open = e.key;
      var close = PAIRS[open] || open;
      if (hasSelection) {
        e.preventDefault();
        if (PAIRS[open]) { wrapSelection(open); return; }
        // Aspas com seleção: envolve.
        if (ta) {
          var s0 = composer.selectionStart, e0 = composer.selectionEnd;
          var selText = composer.value.slice(s0, e0);
          composer.setRangeText(open + selText + close, s0, e0, 'end');
          composer.setSelectionRange(s0 + 1, e0 + 1);
          composer.dispatchEvent(new Event('input', { bubbles: true }));
          renderStatus();
        } else if (sel) {
          var t = sel.toString();
          document.execCommand('insertText', false, open + t + close);
          renderStatus();
        }
        return;
      }
      if (QUOTES[open]) {
        // Aspas: só pareia no começo ou depois de espaço/pontuação de abertura.
        // No meio de palavra (d'água) digita normal, sem par.
        var beforeText = ta
          ? composer.value.slice(0, composer.selectionStart)
          : textBeforeCaret();
        var prev = beforeText.slice(-1);
        var nextCh = ta ? composer.value[composer.selectionStart] : '';
        if (nextCh === open) {
          // Fechamento já existe: só avança o cursor.
          e.preventDefault();
          composer.setSelectionRange(composer.selectionStart + 1, composer.selectionStart + 1);
          renderStatus();
          return;
        }
        if (prev && !/[\s([{]/.test(prev)) return;
      }
      e.preventDefault();
      if (ta) {
        insertAtCursor(composer, open + close, 1);
      } else {
        document.execCommand('insertText', false, open + close);
        if (sel && sel.modify) sel.modify('move', 'backward', 'character');
        renderStatus();
      }
    } else if (CLOSERS[e.key] && !hasSelection) {
      // Digitar o fechamento sobre um que já existe só avança o cursor.
      if (ta) {
        var pos = composer.selectionStart;
        if (composer.value[pos] === e.key) {
          e.preventDefault();
          composer.setSelectionRange(pos + 1, pos + 1);
          renderStatus();
        }
      } else if (sel && sel.rangeCount) {
        var r = sel.getRangeAt(0);
        var node = r.startContainer;
        if (node.nodeType === 3 && node.textContent[r.startOffset] === e.key) {
          e.preventDefault();
          sel.modify('move', 'forward', 'character');
          renderStatus();
        }
      }
    } else if (e.key === 'Backspace' && !hasSelection) {
      // Apagar a abertura de um par vazio apaga o fechamento junto.
      if (ta) {
        var p = composer.selectionStart;
        var a1 = composer.value[p - 1], b1 = composer.value[p];
        if (p > 0 && (PAIRS[a1] === b1 || (QUOTES[a1] && a1 === b1))) {
          e.preventDefault();
          composer.setRangeText('', p - 1, p + 1, 'end');
          composer.dispatchEvent(new Event('input', { bubbles: true }));
          renderStatus();
        }
      } else if (sel && sel.rangeCount) {
        var r2 = sel.getRangeAt(0);
        var n2 = r2.startContainer;
        var a2 = n2.textContent[r2.startOffset - 1], b2 = n2.textContent[r2.startOffset];
        if (n2.nodeType === 3 && r2.startOffset > 0 &&
            (PAIRS[a2] === b2 || (QUOTES[a2] && a2 === b2))) {
          e.preventDefault();
          sel.modify('extend', 'backward', 'character');
          document.execCommand('delete');
          document.execCommand('forwardDelete');
          renderStatus();
        }
      }
    }
  }

  // --- painel ---
  function injectStyles() {
    if (document.getElementById('psc-styles')) return;
    var style = document.createElement('style');
    style.id = 'psc-styles';
    style.textContent =
      '.psc-panel{position:fixed;right:16px;bottom:96px;z-index:2147483647;' +
      'display:flex;flex-direction:column;align-items:stretch;gap:8px;padding:10px 12px;border-radius:22px;' +
      'font-family:-apple-system,"SF Pro Text","Segoe UI",system-ui,sans-serif;' +
      'background:rgba(255,255,255,.68);color:#1c1c1e;' +
      'backdrop-filter:blur(18px) saturate(1.7);-webkit-backdrop-filter:blur(18px) saturate(1.7);' +
      'border:1px solid rgba(255,255,255,.65);' +
      'box-shadow:0 10px 34px rgba(80,60,180,.20),0 2px 8px rgba(0,0,0,.10);' +
      'transition:opacity .25s ease,transform .25s ease;}' +
      '@media (prefers-color-scheme:dark){.psc-panel{' +
      'background:rgba(38,36,48,.62);color:#f5f3ff;' +
      'border-color:rgba(255,255,255,.16);' +
      'box-shadow:0 10px 34px rgba(0,0,0,.45),0 2px 8px rgba(0,0,0,.30);}}' +
      '.psc-btn{border:1px solid rgba(128,120,180,.30);background:rgba(255,255,255,.45);' +
      'border-radius:999px;padding:4px 11px;font-size:13px;cursor:pointer;color:inherit;' +
      'font-family:inherit;transition:transform .15s ease,background .15s ease;' +
      'box-shadow:0 1px 3px rgba(0,0,0,.08);}' +
      '@media (prefers-color-scheme:dark){.psc-btn{background:rgba(255,255,255,.10);}}' +
      '.psc-btn:hover{transform:translateY(-1px) scale(1.05);background:rgba(168,140,255,.28);}' +
      '.psc-btn:active{transform:scale(.96);}' +
      '.psc-panel.mini{padding:6px 8px;border-radius:999px;}' +
      '.psc-panel.mini .psc-grid,.psc-panel.mini .psc-status{display:none;}' +
      '.psc-mini-group{display:flex;align-items:center;gap:2px;}' +
      '.psc-mini-left,.psc-mini-right{font-weight:700;color:#ef4444;font-size:15px;}' +
      '.psc-mini{display:none;align-items:center;gap:6px;background:transparent;border:none;cursor:pointer;font-size:16px;padding:2px 4px;color:inherit;}' +
      '.psc-panel.mini .psc-mini{display:flex;}' +
      '.psc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}' +
      '.psc-status{font-size:13px;font-weight:600;white-space:nowrap;justify-content:center;' +
      'display:flex;align-items:center;gap:6px;}' +
      '.psc-dot{width:9px;height:9px;border-radius:50%;background:#22c55e;' +
      'box-shadow:0 0 0 3px rgba(34,197,94,.22);flex:none;}' +
      '.psc-dot.warn{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.22);}' +
      '.psc-pal-menu{position:fixed;z-index:2147483647;display:none;min-width:230px;' +
      'padding:8px;border-radius:18px;font-family:-apple-system,"SF Pro Text","Segoe UI",system-ui,sans-serif;' +
      'background:rgba(255,255,255,.78);color:#1c1c1e;' +
      'backdrop-filter:blur(18px) saturate(1.7);-webkit-backdrop-filter:blur(18px) saturate(1.7);' +
      'border:1px solid rgba(255,255,255,.65);' +
      'box-shadow:0 12px 36px rgba(80,60,180,.22),0 2px 8px rgba(0,0,0,.12);}' +
      '@media (prefers-color-scheme:dark){.psc-pal-menu{' +
      'background:rgba(38,36,48,.72);color:#f5f3ff;border-color:rgba(255,255,255,.16);}}' +
      '.psc-pal-title{font-size:11px;font-weight:700;letter-spacing:.04em;' +
      'text-transform:uppercase;opacity:.55;padding:2px 8px 6px;}' +
      '.psc-pal-row{display:flex;align-items:center;gap:8px;padding:7px 8px;' +
      'border-radius:12px;cursor:pointer;font-size:13px;transition:background .15s ease;}' +
      '.psc-pal-row:hover{background:rgba(168,140,255,.22);}' +
      '.psc-pal-check{width:14px;text-align:center;font-weight:700;flex:none;}' +
      '.psc-pal-name{flex:1;font-weight:600;white-space:nowrap;}' +
      '.psc-pal-dots{display:flex;gap:3px;}' +
      '.psc-pal-dot{width:12px;height:12px;border-radius:50%;flex:none;' +
      'box-shadow:inset 0 0 0 1px rgba(0,0,0,.18);}';
    document.head.appendChild(style);
  }

  var tooltip = null;
  function showTooltip(btn, text) {
    if (!text) return;
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;' +
        'background:rgba(20,20,25,.92);color:#fff;font-size:12px;line-height:1.35;' +
        'padding:5px 9px;border-radius:8px;font-family:system-ui,sans-serif;' +
        'max-width:260px;box-shadow:0 4px 14px rgba(0,0,0,.3);display:none;';
      document.body.appendChild(tooltip);
    }
    tooltip.textContent = text;
    tooltip.style.display = 'block';
    var r = btn.getBoundingClientRect();
    tooltip.style.left = Math.max(8, r.left + r.width / 2 - tooltip.offsetWidth / 2) + 'px';
    tooltip.style.top = (r.top - tooltip.offsetHeight - 8) + 'px';
  }
  function hideTooltip() { if (tooltip) tooltip.style.display = 'none'; }

  function makeButton(label, title, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'psc-btn';
    b.textContent = label;
    b.addEventListener('mousedown', function (e) { e.preventDefault(); hideTooltip(); onClick(); });
    b.addEventListener('mouseenter', function () { showTooltip(b, title); });
    b.addEventListener('mouseleave', hideTooltip);
    return b;
  }

  function buildPanel() {
    injectStyles();
    panel = document.createElement('div');
    panel.className = 'psc-panel';
    statusEl = document.createElement('span');
    statusEl.className = 'psc-status';
    statusEl.title = 'Parênteses sob controle v3.8';
    statusEl.innerHTML = '<span class="psc-dot"></span><span>✓ tudo fechado</span>';
    panel.appendChild(statusEl);
    var miniBtn = document.createElement('button');
    miniBtn.type = 'button';
    miniBtn.className = 'psc-mini';
    miniBtn.title = 'Parênteses sob controle — clique para expandir (Alt+B)';
    miniBtn.innerHTML = '<span>🌈</span><span class="psc-mini-group"><span class="psc-mini-left"></span><span class="psc-dot"></span><span class="psc-mini-right"></span></span>';
    miniBtn.addEventListener('mousedown', function (e) {
      e.preventDefault();
      panelHiddenByUser = false;
      applyPanelVisibility();
    });
    panel.appendChild(miniBtn);
    panel._miniBtn = miniBtn;
    var grid = document.createElement('div');
    grid.className = 'psc-grid';
    panel.appendChild(grid);
    grid.appendChild(makeButton('( )', 'Envolver seleção em parênteses', function () { wrapSelection('('); }));
    grid.appendChild(makeButton('[ ]', 'Envolver seleção em colchetes', function () { wrapSelection('['); }));
    grid.appendChild(makeButton('{ }', 'Envolver seleção em chaves', function () { wrapSelection('{'); }));
    grid.appendChild(makeButton('1.', 'Numerar as linhas selecionadas — atalho: Alt+N · Shift+Enter continua a lista', toggleNumbering));
    grid.appendChild(makeButton('↵', 'Quebra de linha — atalho: Shift+Enter (Enter sozinho envia a mensagem)', insertLineBreak));
    rainbowBtn = makeButton('🌈', '', function () {
      setRainbow(!rainbowOn);
    });
    rainbowBtn.addEventListener('mouseenter', showPaletteMenu);
    rainbowBtn.addEventListener('mouseleave', hidePaletteMenuSoon);
    rainbowBtn.style.opacity = rainbowOn ? '1' : '.45';
    grid.appendChild(rainbowBtn);
    innerBtn = makeButton('abc', 'Colorir também o texto dentro dos parênteses — atalho: Alt+T', function () {
      setInner(!innerOn);
    });
    innerBtn.style.opacity = innerOn ? '1' : '.45';
    grid.appendChild(innerBtn);
    boldBtn = makeButton('B', 'Texto colorido em negrito — atalho: Alt+H', function () {
      setBold(!boldOn);
    });
    boldBtn.style.fontWeight = '700';
    boldBtn.style.opacity = boldOn ? '1' : '.45';
    grid.appendChild(boldBtn);
    document.body.appendChild(panel);
  }

  function attach() {
    var found = findComposer();
    if (found && found !== composer) {
      composer = found;
      composer.addEventListener('input', renderStatus);
      composer.addEventListener('keyup', renderStatus);
      composer.addEventListener('scroll', renderRainbow);
      renderStatus();
    }
  }

  // Esconde o painel quando algo cobre a caixa de mensagem
  // (visualizador de imagem, modal etc.) e mostra de volta ao fechar.
  function composerCovered() {
    if (!composer) return true;
    var r = composer.getBoundingClientRect();
    if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return true;
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var top = document.elementFromPoint(x, y);
    if (!top) return true;
    return !(top === composer || composer.contains(top) ||
      (panel && panel.contains(top)) || top === overlay || top === glyphLayer);
  }

  var panelWasHidden = false;
  function applyPanelVisibility() {
    if (!panel) return;
    panel.classList.toggle('mini', panelHiddenByUser);
    var hide = composerCovered();
    if (hide === panelWasHidden && panel.style.opacity !== '') {
      if (!hide) return;
      return;
    }
    panelWasHidden = hide;
    panel.style.opacity = hide ? '0' : '1';
    panel.style.transform = hide ? 'translateY(8px)' : 'translateY(0)';
    panel.style.pointerEvents = hide ? 'none' : 'auto';
    if (hide) {
      lastRainbowKey = '';
      if (glyphLayer) glyphLayer.style.display = 'none';
      clearHighlights();
      if (overlay) overlay.style.display = 'none';
      hideTooltip();
    } else {
      if (glyphLayer) glyphLayer.style.display = 'block';
      renderRainbow();
    }
  }

  buildPanel();
  attach();
  document.addEventListener('keydown', onKeydown, true);
  var attachQueued = false;
  new MutationObserver(function (mutations) {
    // Ignora as mutações da própria extensão (painel, glifos, espelho).
    var relevant = mutations.some(function (m) {
      var t = m.target;
      return !(panel && panel.contains(t)) &&
        !(glyphLayer && glyphLayer.contains(t)) &&
        t !== overlay && t !== tooltip && t !== glyphLayer;
    });
    if (!relevant || attachQueued) return;
    attachQueued = true;
    requestAnimationFrame(function () { attachQueued = false; attach(); });
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', renderRainbow, true);
  window.addEventListener('resize', renderRainbow);
  setInterval(renderStatus, 1500);
  setInterval(applyPanelVisibility, 400);
})();
