/* 종교별 동기부여 문구 생성기 — 화면 동작.
 * 저장소: 공유 저장소(db)가 있으면 그곳에, 없으면 이 브라우저(localStorage)에 둔다.
 * 기본 문구는 quotes.js에 있고, 운영자가 바꾼 내용은 같은 id의 문서로 덮어쓴다.
 */
(function () {
  'use strict';

  var SEED = window.SEED_QUOTES || [];
  var REL = { ch: '기독교', bu: '불교', ca: '천주교', no: '종교 없음' };
  var TYPE = { scr: '경전·말씀', per: '인물의 말', book: '책·시 구절', film: '영화·드라마 대사' };
  var SIT = { hard: '위로가 필요할 때', goal: '목표를 향해 갈 때', gift: '누군가에게 건넬 때', new: '새해를 시작하며' };
  var RIGHTS = { pd: '보호기간 만료', quote: '짧은 인용', perm: '권리자 허락 필요' };
  var STATUS = { pub: '게시', pend: '검토 대기', hold: '보류' };
  var REASON = { source: '출처가 확인되지 않아요', text: '문구가 원문과 달라요', fit: '종교나 분류가 맞지 않아요', improper: '부적절한 내용이에요' };
  var SAVE_LIMIT = 3;   // 하루 이미지 저장 횟수
  var SLIPS = 5;
  var GAMES = window.NEW_YEAR_GAMES || [];
  var YEAR = 2027;
  var IN_HOST = !!(window.claude && window.claude.use);

  /* ── 작은 도구 ───────────────────────────────────────── */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function reduced() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function timeout(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2800);
  }

  /* ── 화면 상태 (새 버전이 올라와도 이어지도록 평범한 JSON으로 둔다) ── */
  var pref = LS.get('mg.pref', {});
  var S = {
    step: 'pick',            // pick → box → slips → result
    taps: 0, game: '', marks: [], optOpen: false,
    sit: pref.sit || 'new',
    rels: pref.rels || [],
    types: pref.types || [],
    slips: [], picked: -1, cur: null, from: 'draw',
    q: '', bRel: '', bType: '',
    opTab: 'queue', editId: null, armDel: null, form: blankForm(), formErr: '',
    theme: pref.theme || 'hanji'
  };
  function blankForm() {
    return { text: '', src: '', detail: '', rel: 'ch', type: 'scr', sit: [], rights: 'pd', checked: false, note: '' };
  }
  function savePref() { LS.set('mg.pref', { sit: S.sit, rels: S.rels, types: S.types, theme: S.theme }); }

  /* ── 저장소 ──────────────────────────────────────────── */
  var store = {
    shared: false,                       // 공유 저장소에 연결됐는지
    over: LS.get('mg.quotes', {}),       // id → 덮어쓴 내용 또는 새 문구
    reports: LS.get('mg.reports', {})    // 신고자 → { items: { id: 신고 } }
  };
  var dbP = IN_HOST ? window.claude.use('db').catch(function () { return null; }) : Promise.resolve(null);
  var userP = IN_HOST ? window.claude.use('user').catch(function () { return null; }) : Promise.resolve(null);
  var DL = null;
  if (IN_HOST) window.claude.use('downloads').then(function (d) { DL = d; }, function () {});

  dbP.then(function (db) {
    if (!db) return;
    db.collection('quotes').onSnapshot(function (snap) {
      var o = {}; snap.docs.forEach(function (d) { o[d.id] = d.data() || {}; });
      store.shared = true; store.over = o; dataChanged();
    }, function () {});
    db.collection('reports').onSnapshot(function (snap) {
      var o = {}; snap.docs.forEach(function (d) { o[d.id] = d.data() || {}; });
      store.reports = o; dataChanged();
    }, function () {});
  });

  function allQuotes() {
    var seen = {};
    var list = SEED.map(function (s) {
      seen[s.id] = 1;
      return Object.assign({ checked: false, seed: true }, s, store.over[s.id] || {}, { id: s.id });
    });
    Object.keys(store.over).forEach(function (id) {
      var d = store.over[id];
      if (!seen[id] && d && typeof d.text === 'string' && d.text) list.push(Object.assign({ sit: [], status: 'pend' }, d, { id: id }));
    });
    return list;
  }
  function getQuote(id) { return allQuotes().filter(function (q) { return q.id === id; })[0] || null; }
  function published() { return allQuotes().filter(function (q) { return q.status === 'pub'; }); }

  function writeQuote(id, patch) {
    return dbP.then(function (db) {
      var doc = Object.assign({}, store.over[id] || {}, patch, { at: Date.now() });
      if (db) return db.doc('quotes/' + id).set(doc);
      store.over[id] = doc; LS.set('mg.quotes', store.over); dataChanged();
    });
  }
  function removeQuote(id) {
    return dbP.then(function (db) {
      if (db) return db.doc('quotes/' + id).delete();
      delete store.over[id]; LS.set('mg.quotes', store.over); dataChanged();
    });
  }
  function allReports() {
    var out = [];
    Object.keys(store.reports).forEach(function (owner) {
      var items = (store.reports[owner] || {}).items || {};
      Object.keys(items).forEach(function (rid) { out.push(Object.assign({}, items[rid], { id: rid, owner: owner })); });
    });
    return out.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }
  function writeReports(owner, items) {
    return dbP.then(function (db) {
      if (db) return db.doc('reports/' + owner).set({ items: items });
      store.reports[owner] = { items: items }; LS.set('mg.reports', store.reports); dataChanged();
    });
  }
  function addReport(r) {
    return Promise.all([dbP, userP]).then(function (res) {
      var db = res[0], user = res[1];
      if (!db) {
        var mine = Object.assign({}, (store.reports.local || {}).items || {});
        mine[r.id] = r; return writeReports('local', mine);
      }
      return Promise.resolve(user && user.id ? user.id() : null).then(function (uid) {
        if (!uid) throw new Error('no-id');
        return db.doc('reports/' + uid).get().then(function (snap) {
          var items = Object.assign({}, snap.exists ? (snap.data().items || {}) : {});
          var keys = Object.keys(items);
          if (keys.length >= 40) delete items[keys.sort()[0]];   // 문서 하나가 끝없이 자라지 않게
          items[r.id] = r;
          return db.doc('reports/' + uid).set({ items: items });
        });
      });
    });
  }
  function closeReport(rep) {
    var items = Object.assign({}, (store.reports[rep.owner] || {}).items || {});
    if (!items[rep.id]) return Promise.resolve();
    items[rep.id] = Object.assign({}, items[rep.id], { state: 'done' });
    return writeReports(rep.owner, items);
  }

  /* ── 뽑기 ────────────────────────────────────────────── */
  function pool(opts) {
    var o = opts || {};
    var rels = o.rels || S.rels, types = o.types || S.types;
    return published().filter(function (q) {
      return rels.indexOf(q.rel) >= 0 && (!types.length || types.indexOf(q.type) >= 0);
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function dealSlips() {
    var hist = LS.get('mg.hist', []);
    var p = shuffle(pool().slice());
    var fresh = p.filter(function (q) { return hist.indexOf(q.id) < 0; });
    var seenBefore = p.filter(function (q) { return hist.indexOf(q.id) >= 0; });
    S.slips = fresh.concat(seenBefore).slice(0, SLIPS).map(function (q) { return q.id; });
    shuffle(S.slips);
    S.picked = -1; S.step = 'slips'; S.from = 'draw';
  }
  function remember(id) {
    var hist = LS.get('mg.hist', []).filter(function (x) { return x !== id; });
    hist.unshift(id); LS.set('mg.hist', hist.slice(0, 12));
    var got = LS.get('mg.got', []);
    if (got.indexOf(id) < 0) { got.push(id); LS.set('mg.got', got); }
  }
  // 사용자에게 보이는 출처 보충 설명: 번역본·연도는 남기고 권리 관계 문구는 뺀다 (그건 운영자 화면에서만 본다)
  function pubDetail(q) {
    return String(q.detail || '').split(' · ').filter(function (part) { return !/보호기간|공유 저작물|이용 근거|이용 허락|허락 필요/.test(part); }).join(' · ');
  }
  // 기독교 말씀은 운세가 아니라 한 해 동안 묵상할 말씀으로 건넨다
  function faithOnly() { return S.rels.length === 1 && S.rels[0] === 'ch'; }
  function headOf(q) { return q.rel === 'ch' && q.type === 'scr' ? YEAR + '년 · 올 한 해 묵상의 말씀' : REL[q.rel] + ' · ' + TYPE[q.type]; }
  function collected() {
    var got = LS.get('mg.got', []);
    return published().filter(function (q) { return got.indexOf(q.id) >= 0; });
  }
  /* ── 이미지 ──────────────────────────────────────────── */
  var THEMES = {
    hanji: { name: '한지', bg: ['#F3F1EA', '#EFEDE5'], ink: '#1A2130', sub: '#5B6472', line: '#CBC8BD', seal: '#C23A2B', sealInk: '#FFF8F0' },
    muk:   { name: '먹',   bg: ['#171C25', '#0F1319'], ink: '#ECE8DF', sub: '#9AA2AE', line: '#353D49', seal: '#D9503F', sealInk: '#FFF8F0' },
    jjok:  { name: '쪽빛', bg: ['#2A4572', '#1C3055'], ink: '#F2EEE5', sub: '#B7C3D8', line: '#4D648D', seal: '#E36A56', sealInk: '#FFF8F0' },
    dawn:  { name: '새벽', bg: ['#1C2848', '#4A4270', '#8F5468'], ink: '#F7F1E8', sub: '#DDD3DA', line: '#8E7C98', seal: '#F0D2A8', sealInk: '#3A2A3A' }
  };
  var curBlob = null, curUrl = null, renderSeq = 0;

  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      if (!para.trim()) { out.push(''); return; }
      var line = '';
      para.trim().split(/\s+/).forEach(function (word) {
        var t = line ? line + ' ' + word : word;
        if (ctx.measureText(t).width <= maxW) { line = t; return; }
        if (line) out.push(line);
        if (ctx.measureText(word).width > maxW) {
          var w = '';
          Array.from(word).forEach(function (chr) {
            if (ctx.measureText(w + chr).width > maxW) { out.push(w); w = chr; } else w += chr;
          });
          line = w;
        } else line = word;
      });
      if (line) out.push(line);
    });
    return out;
  }
  function fitOne(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var a = Array.from(text);
    while (a.length > 1 && ctx.measureText(a.join('') + '…').width > maxW) a.pop();
    return a.join('') + '…';
  }
  function renderCard(q, themeKey) {
    var T = THEMES[themeKey] || THEMES.hanji;
    var W = 1080, H = 1350, M = 112;
    var DISPLAY = 'Hahmlet, "Nanum Myeongjo", serif', BODY = '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif';
    var fontsReady = document.fonts && document.fonts.load ? timeout(Promise.all([
      document.fonts.load('500 56px Hahmlet', q.text),
      document.fonts.load('400 40px Jua', q.src + headOf(q)),
      document.fonts.load('600 34px "IBM Plex Sans KR"', q.src + pubDetail(q) + '출처' + headOf(q))
    ]).catch(function () {}), 2500) : Promise.resolve();

    return fontsReady.then(function () {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var ctx = c.getContext('2d');
      var g = ctx.createLinearGradient(0, 0, 0, H);
      T.bg.forEach(function (col, i) { g.addColorStop(T.bg.length === 1 ? 0 : i / (T.bg.length - 1), col); });
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // 종이 결: 같은 문구는 늘 같은 무늬가 나오게 고정된 난수를 쓴다
      var seed = 7; Array.from(q.id).forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; });
      function rnd() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
      ctx.fillStyle = T.ink; ctx.globalAlpha = 0.035;
      for (var i = 0; i < 2600; i++) ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 20, 1);
      ctx.globalAlpha = 1;

      // 안쪽 테두리
      ctx.strokeStyle = T.line; ctx.lineWidth = 2; ctx.strokeRect(48, 48, W - 96, H - 96); ctx.strokeRect(62, 62, W - 124, H - 124);

      // 화면의 펼친 쪽지와 같은 짜임: 인주 표시, 머리말, 가운데 본문, 마름모 장식, 출처
      var CX = W / 2, GAME = 'Jua, ' + BODY;
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
      ctx.fillStyle = T.seal; ctx.fillRect(CX - 15, 118, 30, 30);
      ctx.font = '400 36px ' + GAME;
      ctx.fillText(headOf(q), CX, 216);

      // 본문: 자리에 맞는 가장 큰 글자 크기를 고른다
      var top = 280, bottom = 1030, maxW = W - M * 2, sizes = [72, 64, 56, 50, 44, 40, 36, 32, 28], fs, lines, lh, total;
      for (var s = 0; s < sizes.length; s++) {
        fs = sizes[s]; lh = fs * 1.7; ctx.font = '500 ' + fs + 'px ' + DISPLAY;
        lines = wrapLines(ctx, q.text, maxW);
        total = lines.reduce(function (h, l) { return h + (l ? lh : lh * 0.5); }, 0);
        if (total <= bottom - top) break;
      }
      ctx.fillStyle = T.ink;
      var y = top + Math.max(0, (bottom - top - total) / 2) + fs;
      lines.forEach(function (l) { if (l) { ctx.fillText(l, CX, y); y += lh; } else y += lh * 0.5; });

      // 장식 줄과 출처
      var ry = 1092;
      ctx.strokeStyle = T.line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX - 150, ry); ctx.lineTo(CX - 30, ry); ctx.moveTo(CX + 30, ry); ctx.lineTo(CX + 150, ry); ctx.stroke();
      ctx.save(); ctx.translate(CX, ry); ctx.rotate(Math.PI / 4); ctx.fillStyle = T.gold || '#C9A24B'; ctx.fillRect(-9, -9, 18, 18); ctx.restore();
      ctx.fillStyle = T.ink; ctx.font = '400 46px ' + GAME;
      ctx.fillText(fitOne(ctx, q.src || '', maxW), CX, ry + 84);
      ctx.fillStyle = T.sub; ctx.font = '400 26px ' + BODY;
      ctx.fillText(fitOne(ctx, pubDetail(q), maxW), CX, ry + 130);

      return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/png'); });
    });
  }

  function savesLeft() {
    var s = LS.get('mg.saves', {});
    return Math.max(0, SAVE_LIMIT - (s.day === today() ? s.n || 0 : 0));
  }
  function countSave() {
    var s = LS.get('mg.saves', {});
    LS.set('mg.saves', { day: today(), n: (s.day === today() ? s.n || 0 : 0) + 1 });
  }

  /* ── 시트 ────────────────────────────────────────────── */
  var sheet = $('#sheet');
  function openSheet(html) { sheet.innerHTML = '<div class="sheet-in">' + html + '</div>'; if (!sheet.open) sheet.showModal(); }
  function closeSheet() { if (sheet.open) sheet.close(); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });

  function sheetHead(title) {
    return '<div class="sheet-head"><h2 id="sheet-title">' + esc(title) + '</h2>' +
      '<button class="btn small" type="button" data-act="close-sheet">닫기</button></div>';
  }
  function saveSheetHtml() {
    var left = savesLeft();
    return sheetHead('이미지로 간직하기') +
      '<div class="preview" id="pv"><p class="hint">이미지를 만드는 중입니다…</p></div>' +
      '<div class="field"><span class="lab">배경</span><div class="swatches">' +
      Object.keys(THEMES).map(function (k) {
        var bg = THEMES[k].bg;
        return '<button type="button" class="swatch" style="--sw:linear-gradient(' + bg.join(',') + ')" data-act="theme" data-v="' + k +
          '" aria-pressed="' + (S.theme === k) + '" aria-label="' + THEMES[k].name + ' 배경"></button>';
      }).join('') + '</div></div>' +
      '<div class="row"><button class="btn primary" type="button" data-act="save-image"' + (left ? '' : ' disabled') + '>이미지 저장</button>' +
      '<button class="btn" type="button" data-act="share-image">공유</button></div>' +
      '<p class="hint" id="save-note">' + (left
        ? '오늘 ' + SAVE_LIMIT + '회 가운데 ' + left + '회 더 저장할 수 있습니다. 공유는 횟수에 넣지 않습니다.'
        : '오늘 저장할 수 있는 ' + SAVE_LIMIT + '회를 모두 썼습니다. 내일 다시 저장할 수 있습니다.') + '</p>';
  }
  function refreshPreview() {
    var q = getQuote(S.cur); if (!q) return;
    var seq = ++renderSeq; curBlob = null;
    renderCard(q, S.theme).then(function (blob) {
      if (seq !== renderSeq || !blob) return;
      curBlob = blob; if (curUrl) URL.revokeObjectURL(curUrl);
      curUrl = URL.createObjectURL(blob);
      var pv = $('#pv'); if (!pv) return;
      pv.innerHTML = ''; var img = new Image(); img.alt = q.text + ' — ' + q.src; img.src = curUrl; pv.appendChild(img);
    });
  }
  function saveImage() {
    var q = getQuote(S.cur), note = $('#save-note');
    if (!q || !curBlob) { toast('이미지를 만드는 중입니다. 잠시 뒤 다시 눌러 주세요.'); return; }
    if (!savesLeft()) return;
    var name = 'quote-' + q.id + '-' + S.theme + '.png';
    function done() { countSave(); toast('이미지를 저장했습니다.'); openSheet(saveSheetHtml()); showCurrent(); }
    function showCurrent() { var pv = $('#pv'); if (pv && curUrl) { pv.innerHTML = ''; var img = new Image(); img.alt = q.text; img.src = curUrl; pv.appendChild(img); } }
    if (IN_HOST) {
      if (!DL) { if (note) note.textContent = '이 화면에서는 저장 버튼을 쓸 수 없습니다. 위 이미지를 길게 눌러 저장해 주세요.'; return; }
      DL.save({ filename: name, data: curBlob }).then(done, function (e) {
        if (e && e.code === 'declined') toast('저장을 취소했습니다.');
        else if (note) note.textContent = '저장하지 못했습니다. 위 이미지를 길게 눌러 저장해 주세요.';
      });
      return;
    }
    var a = document.createElement('a'); a.href = curUrl; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); done();
  }
  function quoteText(q) { return q.text + '\n— ' + q.src; }
  function copyText(text, okMsg) {
    var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject();
    p.then(function () { toast(okMsg); }, function () { toast('복사하지 못했습니다. 문구를 길게 눌러 복사해 주세요.'); });
  }
  function shareImage() {
    var q = getQuote(S.cur); if (!q) return;
    var data = { text: quoteText(q) };
    try {
      if (curBlob && window.File) {
        var f = new File([curBlob], 'quote-' + q.id + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
      }
    } catch (e) {}
    if (!navigator.share) { copyText(data.text, '이 브라우저는 공유 창이 없어 문구를 복사했습니다.'); return; }
    navigator.share(data).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      copyText(data.text, '공유 창을 열 수 없어 문구를 복사했습니다.');
    });
  }
  function reportSheetHtml() {
    return sheetHead('출처·내용 신고') +
      '<form class="stack" id="report-form">' +
      '<div class="field" role="radiogroup" aria-label="신고 이유">' + Object.keys(REASON).map(function (k, i) {
        return '<label class="radio"><input type="radio" name="reason" id="rp-' + k + '" value="' + k + '"' + (i ? '' : ' checked') + '>' + REASON[k] + '</label>';
      }).join('') + '</div>' +
      '<div class="field"><label for="rp-memo">자세한 내용 (선택)</label>' +
      '<textarea class="textarea" id="rp-memo" maxlength="300" placeholder="예: 원문은 다른 장에 있습니다"></textarea></div>' +
      '<button class="btn primary" type="submit">신고 보내기</button>' +
      '<p class="hint">' + (store.shared ? '신고는 운영자에게 전달됩니다. 운영자는 누가 보냈는지 알 수 있습니다.' : '프로토타입에서는 신고가 이 브라우저에만 저장됩니다.') + '</p>' +
      '</form>';
  }

  /* ── 화면: 뽑기 ──────────────────────────────────────── */
  function chip(act, v, label, on, extra) {
    return '<button type="button" class="chip" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + !!on + '"' + (extra || '') + '>' + label + '</button>';
  }
  var LANTERN = { ch: '#F2C14E', bu: '#F28C6A', ca: '#C9A2EA', no: '#7FD1C7' };
  var LANTERN_SVG = '<svg viewBox="0 0 58 84" aria-hidden="true"><path class="str" d="M29 0v12"/><rect class="cap" x="20" y="11" width="18" height="6" rx="2"/>' +
    '<ellipse class="body" cx="29" cy="42" rx="22" ry="26"/><ellipse class="rib" cx="29" cy="42" rx="11" ry="26"/><path class="rib" d="M29 16v52"/>' +
    '<ellipse class="shine" cx="20" cy="32" rx="4" ry="8"/><rect class="cap" x="20" y="67" width="18" height="6" rx="2"/><path class="tas" d="M29 73v10"/></svg>';
  function pickNote() {
    var n = S.rels.length ? pool().length : 0;
    return !S.rels.length ? '등을 하나 켜 주세요' : !n ? '이 조건에 맞는 쪽지가 없어요. 글 종류를 전체로 바꿔 보세요'
      : faithOnly() ? '말씀 ' + n + '장이 준비되어 있어요' : '쪽지 ' + n + '장이 기다려요';
  }
  function logoHtml() {
    return faithOnly() ? '<span class="yr">' + YEAR + ' 올 한 해</span><h1 class="sm">묵상의 말씀<span>뽑기</span></h1>'
      : '<span class="yr">' + YEAR + ' 새해</span><h1>한 문장<span>뽑기</span></h1>';
  }
  function typeChips() {
    var typeCount = {};
    Object.keys(TYPE).forEach(function (t) { typeCount[t] = S.rels.length ? pool({ types: [t] }).length : 0; });
    return chip('type', '', '전체', !S.types.length) + Object.keys(TYPE).map(function (k) {
      var dis = S.rels.length && !typeCount[k] && S.types.indexOf(k) < 0;
      return chip('type', k, TYPE[k] + (S.rels.length ? '<span class="ct">' + typeCount[k] + '</span>' : ''), S.types.indexOf(k) >= 0, dis ? ' disabled' : '');
    }).join('');
  }
  function typeLabel() { return S.types.length ? S.types.map(function (t) { return TYPE[t]; }).join(', ') : '전체'; }
  // 시작 화면: 게임 타이틀처럼. 등을 켜서 범위를 고르고, 큰 버튼 하나로 시작한다
  function viewPick() {
    var ok = S.rels.length && pool().length;
    return '<div class="night title">' +
      '<div class="title-top"><a class="hudpill" href="#collection">쪽지함 <b>' + collected().length + '/' + published().length + '</b></a>' +
      '<a class="hudpill" href="#browse">찾기</a></div>' +
      '<div class="logo" id="logo">' + logoHtml() + '</div>' +
      '<svg class="title-art stage done" viewBox="0 0 300 120" aria-hidden="true">' + (window.NEW_YEAR_TITLE || '') + '</svg>' +
      '<p class="ask">어느 등을 켤까요?</p>' +
      '<div class="lanterns" role="group" aria-label="뽑을 범위, 하나 선택">' + Object.keys(REL).map(function (k) {
        return '<button type="button" class="lantern" style="--c:' + LANTERN[k] + '" data-act="rel" data-v="' + k + '" aria-pressed="' + (S.rels.indexOf(k) >= 0) + '">' + LANTERN_SVG + '<span>' + REL[k] + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="go" id="go" data-act="to-box"' + (ok ? '' : ' disabled') + '>시작</button>' +
      '<p class="go-note" id="go-note">' + pickNote() + '</p>' +
      '<button type="button" class="optbtn" id="optbtn" data-act="opt" aria-expanded="' + !!S.optOpen + '">글 종류 · ' + esc(typeLabel()) + '</button>' +
      (S.optOpen ? '<div class="chips opt">' + typeChips() + '</div>' : '') +
      '<a class="op" href="#operator">운영자 화면</a></div>';
  }
  // 등을 켜고 끌 때는 화면을 다시 그리지 않고 바뀐 곳만 고친다 (로고와 등이 움찔하지 않게)
  function syncTitle() {
    var go = $('#go'); if (!go || S.optOpen) return false;
    document.querySelectorAll('.lantern').forEach(function (b) { b.setAttribute('aria-pressed', S.rels.indexOf(b.dataset.v) >= 0); });
    go.disabled = !(S.rels.length && pool().length);
    $('#go-note').textContent = pickNote(); $('#optbtn').textContent = '글 종류 · ' + typeLabel(); $('#logo').innerHTML = logoHtml();
    return true;
  }
  function gameById(id) { return GAMES.filter(function (g) { return g.id === id; })[0] || GAMES[0]; }
  function allowedGames() {
    var faith = S.rels.indexOf('ch') >= 0 || S.rels.indexOf('ca') >= 0;
    return GAMES.filter(function (g) { return !(faith && g.fortune); });
  }
  function nextGame() {
    // 주머니에서 하나씩 꺼낸다: 모든 놀이가 한 번씩 나온 뒤에야 같은 놀이가 다시 나온다
    var ok = allowedGames().map(function (g) { return g.id; });
    var bag = LS.get('mg.bag', []).filter(function (id) { return GAMES.some(function (g) { return g.id === id; }); });
    if (!bag.some(function (id) { return ok.indexOf(id) >= 0 && id !== S.game; })) bag = shuffle(GAMES.map(function (g) { return g.id; }));
    var at = -1;
    for (var i = bag.length - 1; i >= 0; i--) if (ok.indexOf(bag[i]) >= 0 && (bag[i] !== S.game || ok.length === 1)) { at = i; break; }
    if (at < 0) return ok[0];
    var id = bag.splice(at, 1)[0]; LS.set('mg.bag', bag); return id;
  }
  function howText(g) { return Array.isArray(g.how) ? g.how[Math.min(S.taps, g.how.length - 1)] : g.how; }
  function sceneHtml(g) { return g.draw(S.taps, g.items && S.marks.length === S.taps ? S.marks : null); }
  function slipsHtml() {
    var tilt = [-4, 2, -1, 3, -3], drop = [6, -4, 2, -6, 4], ord = ['첫', '두', '세', '네', '다섯'];
    return '<div class="slips' + (S.picked >= 0 ? ' picked' : '') + '">' + S.slips.map(function (id, i) {
      return '<button type="button" class="slip' + (S.picked === i ? ' on' : '') + '" style="--tilt:' + tilt[i % 5] + 'deg;--drop:' + drop[i % 5] + 'px;--i:' + i + '" data-act="pick" data-v="' + i + '" aria-label="' + ord[i % 5] + ' 번째 쪽지"></button>';
    }).join('') + '</div>';
  }
  // 무대 아래: 놀이 중에는 안내 한 줄, 끝나면 그 자리에 쪽지 다섯 장
  function belowHtml(g) {
    if (S.step === 'slips') {
      return (S.taps >= g.n ? '<p class="about">' + esc(g.about) + '</p>' : '') + slipsHtml() + '<p class="pickline">' + (faithOnly() ? '올 한 해 묵상할 말씀을 한 장 뽑으세요' : '한 장만 펼칠 수 있습니다') + '</p>';
    }
    return '<p class="how" id="how">' + esc(howText(g)) + '</p>' +
      (LS.get('mg.hist', []).length ? '<button type="button" class="skip" data-act="skip-game">건너뛰기</button>' : '');
  }
  function viewNight() {
    var g = gameById(S.game), play = S.step === 'box';
    return '<div class="night"><div class="night-top"><p class="where"><b>' + esc(g.place) + '</b>' + esc(g.name) + '</p>' +
      '<button type="button" class="x" data-act="back-pick" aria-label="처음 화면으로 돌아가기">✕</button></div>' +
      '<div class="stage' + (play ? '' : ' done') + '" id="stage"' + (play ? ' role="button" tabindex="0" aria-label="' + esc(g.name) + '. ' + esc(howText(g)) + '"' : '') + '>' +
      '<svg viewBox="0 0 300 200" id="scene" aria-hidden="true">' + sceneHtml(g) + '</svg></div>' +
      '<div class="below" id="below" tabindex="-1">' + belowHtml(g) + '</div></div>';
  }
  function itemRow(q) {
    return '<li><button type="button" class="item" data-act="open" data-v="' + esc(q.id) + '">' +
      '<p class="t">' + esc(q.text) + '</p><p class="s">' + esc(q.src) + ' · ' + REL[q.rel] + '</p></button></li>';
  }
  // 결과: 고른 쪽지가 밤하늘 아래에서 펼쳐진다
  var SPARK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0q1.5 8.5 10 10q-8.5 1.5-10 10q-1.5-8.5-10-10q8.5-1.5 10-10z"/></svg>';
  function viewResult() {
    var q = getQuote(S.cur);
    if (!q || q.status !== 'pub') {
      return '<div class="night reveal"><div class="night-top"><span></span><button type="button" class="x" data-act="back-pick" aria-label="처음 화면으로 돌아가기">✕</button></div>' +
        '<p class="how" style="margin:auto 24px">이 쪽지는 지금 볼 수 없어요</p><button type="button" class="gbtn" style="margin:16px auto auto" data-act="back-pick">처음으로</button></div>';
    }
    var len = Array.from(q.text).length, size = len <= 40 ? 'xl' : len <= 90 ? 'lg' : len <= 150 ? 'md' : 'sm';
    var drawn = S.from === 'draw';
    return '<div class="night reveal">' +
      '<div class="night-top"><a class="hudpill" href="#collection">쪽지함 <b>' + collected().length + '/' + published().length + '</b></a>' +
      '<button type="button" class="x" data-act="back-pick" aria-label="처음 화면으로 돌아가기">✕</button></div>' +
      '<div class="paperwrap"><i class="spark s1">' + SPARK + '</i><i class="spark s2">' + SPARK + '</i><i class="spark s3">' + SPARK + '</i>' +
      '<article class="paper' + (drawn ? ' unfold' : '') + '">' +
      '<p class="head">' + headOf(q) + '</p>' +
      '<p class="quote ' + size + '">' + esc(q.text) + '</p>' +
      '<p class="orn" aria-hidden="true"><i></i></p>' +
      '<p class="src"><strong>' + esc(q.src) + '</strong>' + (pubDetail(q) ? '<span>' + esc(pubDetail(q)) + '</span>' : '') + '</p>' +
      '</article></div>' +
      '<div class="acts"><button type="button" class="go wide" data-act="open-save">이미지로 간직하기</button>' +
      '<div class="pair"><button type="button" class="gbtn" data-act="copy">문구 복사</button>' +
      (S.from === 'browse' ? '<a class="gbtn" href="#browse">목록으로</a>'
        : '<button type="button" class="gbtn" data-act="redeal"' + (S.rels.length && pool().length ? '' : ' disabled') + '>한 번 더 뽑기</button>') + '</div>' +
      '<button type="button" class="skip" data-act="open-report">출처·내용 신고</button></div></div>';
  }

  /* ── 화면: 쪽지함 ────────────────────────────────────── */
  function viewCollection() {
    var pubs = published(), got = LS.get('mg.got', []);
    var mine = pubs.filter(function (q) { return got.indexOf(q.id) >= 0; });
    return '<section><h1>내 쪽지함</h1><p class="lede">뽑은 쪽지 ' + mine.length + '장 · 아직 상자에 있는 쪽지 ' + (pubs.length - mine.length) + '장</p></section>' +
      Object.keys(REL).map(function (r) {
        var all = pubs.filter(function (q) { return q.rel === r; });
        var have = all.filter(function (q) { return got.indexOf(q.id) >= 0; });
        return '<section class="stack"><h2>' + REL[r] + ' <span class="count">' + have.length + ' / ' + all.length + '</span></h2>' +
          '<div class="tiles" role="img" aria-label="' + all.length + '장 가운데 ' + have.length + '장 모음">' +
          all.map(function (q) { return '<i' + (got.indexOf(q.id) >= 0 ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
          (have.length ? '<ul class="list">' + have.map(itemRow).join('') + '</ul>' : '') + '</section>';
      }).join('') +
      (mine.length ? '' : '<p class="empty">아직 뽑은 쪽지가 없습니다. 새해 놀이를 하나 마치고 첫 장을 뽑아 보세요.</p>') +
      (function () {
        var met = LS.get('mg.games', []);
        var n = GAMES.filter(function (g) { return met.indexOf(g.id) >= 0; }).length;
        return '<section class="stack"><h2>만난 새해 풍습 <span class="count">' + n + ' / ' + GAMES.length + '</span></h2><ul class="customs">' +
          GAMES.map(function (g) {
            return met.indexOf(g.id) >= 0 ? '<li class="on">' + esc(g.place) + ' · ' + esc(g.name) + '</li>' : '<li aria-label="아직 만나지 못한 풍습">?</li>';
          }).join('') + '</ul></section>';
      })() +
      '<a class="btn primary block" href="#draw" data-act="back-pick">뽑으러 가기</a>' +
      '<p class="hint">쪽지함은 이 브라우저에만 저장됩니다. 쪽지에는 등급이 없고, 어느 놀이를 하든 같은 확률로 나옵니다.</p>';
  }

  /* ── 화면: 찾아보기 ──────────────────────────────────── */
  function browseHits() {
    var words = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return published().filter(function (q) {
      if (S.bRel && q.rel !== S.bRel) return false;
      if (S.bType && q.type !== S.bType) return false;
      var hay = (q.text + ' ' + q.src + ' ' + (q.detail || '')).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  function browseListHtml() {
    var hits = browseHits();
    return '<p class="hint" aria-live="polite">' + hits.length + '개</p>' +
      (hits.length ? '<ul class="list">' + hits.map(itemRow).join('') + '</ul>'
        : '<p class="empty">찾는 문구가 없습니다. 낱말을 줄이거나 범위를 전체로 바꿔 보세요.</p>');
  }
  function viewBrowse() {
    return '<section><h1>문구 찾아보기</h1><p class="lede">낱말, 책 이름, 사람 이름으로 찾을 수 있습니다.</p></section>' +
      '<div class="stack"><div class="field"><label for="q">검색</label>' +
      '<input class="input" id="q" type="search" data-in="q" value="' + esc(S.q) + '" placeholder="예: 희망, 시편, 어린 왕자" autocomplete="off"></div>' +
      '<div class="chips" role="group" aria-label="종교 범위">' + chip('b-rel', '', '전체', !S.bRel) +
      Object.keys(REL).map(function (k) { return chip('b-rel', k, REL[k], S.bRel === k); }).join('') + '</div>' +
      '<div class="chips" role="group" aria-label="문구 종류">' + chip('b-type', '', '모든 종류', !S.bType) +
      Object.keys(TYPE).map(function (k) { return chip('b-type', k, TYPE[k], S.bType === k); }).join('') + '</div></div>' +
      '<div class="stack" id="hits">' + browseListHtml() + '</div>';
  }

  /* ── 화면: 운영자 ────────────────────────────────────── */
  function canPublish(q) { return q.checked && q.rights !== 'perm'; }
  function opItem(q) {
    var acts = '';
    if (q.status !== 'pub') acts += '<button type="button" class="btn small primary" data-act="op-status" data-v="pub" data-id="' + esc(q.id) + '"' + (canPublish(q) ? '' : ' disabled') + '>게시</button>';
    if (q.status !== 'hold') acts += '<button type="button" class="btn small" data-act="op-status" data-v="hold" data-id="' + esc(q.id) + '">보류</button>';
    if (q.status === 'hold') acts += '<button type="button" class="btn small" data-act="op-status" data-v="pend" data-id="' + esc(q.id) + '">검토 대기로</button>';
    acts += '<button type="button" class="btn small" data-act="op-check" data-id="' + esc(q.id) + '">' + (q.checked ? '대조 취소' : '원문 대조 완료') + '</button>';
    acts += '<button type="button" class="btn small" data-act="op-edit" data-id="' + esc(q.id) + '">수정</button>';
    if (!q.seed) acts += '<button type="button" class="btn small danger" data-act="op-del" data-id="' + esc(q.id) + '">' + (S.armDel === q.id ? '삭제 확인' : '삭제') + '</button>';
    var block = q.status !== 'pub' && !canPublish(q)
      ? '<p class="hint">' + (q.rights === 'perm' ? '권리자 허락을 받고 이용 근거를 바꿔야 게시할 수 있습니다.' : '원문 대조를 마쳐야 게시할 수 있습니다.') + '</p>' : '';
    return '<li class="item"><div class="pills">' +
      '<span class="pill ' + q.status + '">' + STATUS[q.status] + '</span>' +
      '<span class="pill">' + REL[q.rel] + '</span><span class="pill">' + TYPE[q.type] + '</span>' +
      '<span class="pill' + (q.rights === 'perm' ? ' perm' : '') + '">' + RIGHTS[q.rights] + '</span>' +
      '<span class="pill' + (q.checked ? ' done' : '') + '">' + (q.checked ? '원문 대조 완료' : '원문 대조 전') + '</span></div>' +
      '<p class="t">' + esc(q.text) + '</p>' +
      '<p class="s">' + esc(q.src) + (q.detail ? ' · ' + esc(q.detail) : '') + '</p>' +
      (q.note ? '<p class="note">' + esc(q.note) + '</p>' : '') +
      '<div class="row">' + acts + '</div>' + block + '</li>';
  }
  function balanceHtml(all) {
    var rows = Object.keys(REL).map(function (r) {
      var mine = all.filter(function (q) { return q.rel === r; });
      function c(s) { return mine.filter(function (q) { return q.status === s; }).length; }
      return { r: r, pub: c('pub'), pend: c('pend'), hold: c('hold'), scr: mine.filter(function (q) { return q.status === 'pub' && q.type === 'scr'; }).length };
    });
    var max = Math.max.apply(null, rows.map(function (x) { return x.pub; }).concat([1]));
    var low = rows.slice().sort(function (a, b) { return a.pub - b.pub; })[0];
    var gaps = [];
    if (low.pub < max * 0.6) gaps.push(REL[low.r] + ' 게시 문구는 ' + low.pub + '개로, 가장 많은 범위(' + max + '개)의 ' + Math.round(low.pub / max * 100) + '%입니다.');
    rows.forEach(function (x) { if (x.r !== 'no' && !x.scr) gaps.push(REL[x.r] + ' 범위에 게시된 경전·말씀이 없습니다.'); });
    return '<div class="tablewrap"><table class="balance"><thead><tr><th scope="col">범위</th><th scope="col">게시</th><th scope="col" class="bar"><span hidden>비율</span></th><th scope="col">검토 대기</th><th scope="col">보류</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr><th scope="row">' + REL[x.r] + '</th><td>' + x.pub + '</td><td class="bar"><i style="width:' + Math.round(x.pub / max * 100) + '%"></i></td><td>' + x.pend + '</td><td>' + x.hold + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (gaps.length ? '<p class="note item" style="border-left:3px solid var(--warn)">' + gaps.map(esc).join(' ') + '</p>' : '');
  }
  function formHtml() {
    var f = S.form;
    function opt(map, cur) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + map[k] + '</option>'; }).join(''); }
    return '<form class="stack" id="quote-form" novalidate>' +
      '<div class="field"><label for="f-text">문구</label><textarea class="textarea" id="f-text" data-form="text" maxlength="400" required>' + esc(f.text) + '</textarea></div>' +
      '<div class="field"><label for="f-src">출처 표기</label><input class="input" id="f-src" data-form="src" value="' + esc(f.src) + '" maxlength="80" placeholder="예: 시편 23:1 / 영화 「쇼생크 탈출」" required></div>' +
      '<div class="field"><label for="f-detail">출처 상세</label><input class="input" id="f-detail" data-form="detail" value="' + esc(f.detail) + '" maxlength="160" placeholder="판본, 옮긴이, 연도, 장과 절"></div>' +
      '<div class="row"><div class="field" style="flex:1 1 140px"><label for="f-rel">종교 범위</label><select class="select" id="f-rel" data-form="rel">' + opt(REL, f.rel) + '</select></div>' +
      '<div class="field" style="flex:1 1 140px"><label for="f-type">문구 종류</label><select class="select" id="f-type" data-form="type">' + opt(TYPE, f.type) + '</select></div></div>' +
      '<div class="field"><span class="lab">어울리는 순간 (선택)</span><div class="checks">' + Object.keys(SIT).map(function (k) {
        return '<label class="check"><input type="checkbox" id="f-sit-' + k + '" data-form-sit="' + k + '"' + (f.sit.indexOf(k) >= 0 ? ' checked' : '') + '>' + SIT[k] + '</label>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="f-rights">이용 근거</label><select class="select" id="f-rights" data-form="rights">' + opt(RIGHTS, f.rights) + '</select></div>' +
      '<label class="check"><input type="checkbox" id="f-checked" data-form="checked"' + (f.checked ? ' checked' : '') + '>원문과 직접 대조했습니다</label>' +
      '<div class="field"><label for="f-note">검토 메모</label><textarea class="textarea" id="f-note" data-form="note" maxlength="300" placeholder="확인한 판본이나 남은 확인 사항">' + esc(f.note) + '</textarea></div>' +
      (S.formErr ? '<p class="err" role="alert">' + esc(S.formErr) + '</p>' : '') +
      '<div class="row"><button class="btn primary" type="submit">' + (S.editId ? '수정 내용 저장' : '검토 대기로 등록') + '</button>' +
      (S.editId ? '<button class="btn" type="button" data-act="op-cancel-edit">수정 취소</button>' : '') + '</div>' +
      '<p class="hint">새 문구는 검토 대기로 들어갑니다. 원문 대조를 마치고 이용 근거가 확인된 문구만 게시할 수 있습니다.</p></form>';
  }
  function viewOperator() {
    var all = allQuotes();
    var queue = all.filter(function (q) { return q.status !== 'pub'; });
    var reports = allReports(), open = reports.filter(function (r) { return r.state !== 'done'; });
    var unchecked = all.filter(function (q) { return q.status === 'pub' && !q.checked; }).length;
    var body;
    if (S.opTab === 'queue') {
      body = queue.length ? '<ul class="list">' + queue.map(opItem).join('') + '</ul>' : '<p class="empty">검토할 문구가 없습니다.</p>';
    } else if (S.opTab === 'all') {
      body = (unchecked ? '<p class="notice">게시 중인 문구 가운데 ' + unchecked + '개가 원문 대조 전입니다. 기본 문구는 모두 대조 전 상태로 들어 있습니다.</p>' : '') +
        '<ul class="list">' + all.filter(function (q) { return q.status === 'pub'; }).map(opItem).join('') + '</ul>';
    } else if (S.opTab === 'reports') {
      body = reports.length ? '<ul class="list">' + reports.map(function (r) {
        var q = getQuote(r.quote);
        return '<li class="item"><div class="pills"><span class="pill ' + (r.state === 'done' ? 'pub' : 'pend') + '">' + (r.state === 'done' ? '처리 완료' : '확인 필요') + '</span>' +
          '<span class="pill">' + esc(REASON[r.reason] || '기타') + '</span></div>' +
          '<p class="t">' + esc(q ? q.text : '삭제된 문구') + '</p>' +
          '<p class="s">' + esc(q ? q.src : '') + ' · ' + esc(new Date(r.at || 0).toLocaleDateString('ko-KR')) + '</p>' +
          (r.memo ? '<p class="note">' + esc(r.memo) + '</p>' : '') +
          (r.state === 'done' ? '' : '<div class="row">' +
            (q && q.status === 'pub' ? '<button type="button" class="btn small" data-act="op-status" data-v="hold" data-id="' + esc(q.id) + '">문구 보류</button>' : '') +
            '<button type="button" class="btn small" data-act="rep-done" data-id="' + esc(r.id) + '" data-owner="' + esc(r.owner) + '">처리 완료</button></div>') + '</li>';
      }).join('') + '</ul>' : '<p class="empty">들어온 신고가 없습니다.</p>';
    } else {
      body = formHtml();
    }
    function tab(k, label, n) {
      return '<button type="button" class="tab" role="tab" data-act="op-tab" data-v="' + k + '" aria-selected="' + (S.opTab === k) + '">' + label +
        (n == null ? '' : '<span class="ct">' + n + '</span>') + '</button>';
    }
    return '<section><h1>문구와 출처 관리</h1><p class="lede">문구를 등록하고, 출처와 이용 근거를 확인한 뒤 게시합니다.</p></section>' +
      '<p class="notice">프로토타입이라 로그인 없이 열립니다. 실제 서비스에서는 운영자 인증 뒤에 두어야 합니다. 바꾼 내용은 ' +
      (store.shared ? '이 페이지를 보는 모든 사람에게 반영됩니다.' : '이 브라우저에만 저장됩니다.') + '</p>' +
      '<section class="stack"><h2>범위별 콘텐츠 균형</h2>' + balanceHtml(all) + '</section>' +
      '<div class="stack"><div class="tabs" role="tablist">' + tab('queue', '검토 대기·보류', queue.length) + tab('all', '게시 중', all.length - queue.length) +
      tab('reports', '신고', open.length) + tab('new', S.editId ? '수정' : '등록') + '</div>' + body + '</div>';
  }

  /* ── 그리기 ──────────────────────────────────────────── */
  var view = $('#view');
  function route() {
    var h = (location.hash || '').replace('#', '');
    return h === 'browse' || h === 'operator' || h === 'collection' ? h : 'draw';
  }
  function render() {
    var r = route();
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var night = r === 'draw' && ((S.step === 'box' && S.rels.length) || (S.step === 'slips' && S.slips.length));
    var result = r === 'draw' && !night && S.step === 'result' && S.cur;
    document.body.classList.toggle('playing', r === 'draw');   // 뽑기 흐름은 처음부터 끝까지 머리말 없이 화면 전체를 쓴다
    view.innerHTML = r === 'browse' ? viewBrowse() : r === 'operator' ? viewOperator() : r === 'collection' ? viewCollection()
      : night ? viewNight() : result ? viewResult() : viewPick();
  }
  function dataChanged() {
    var r = route(), a = document.activeElement;
    if (a && view.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) {
      if (r === 'browse') { var h = $('#hits'); if (h) h.innerHTML = browseListHtml(); }
      return;   // 입력 중인 칸은 건드리지 않는다
    }
    render();
  }
  function fail() { toast('저장하지 못했습니다. 편집 권한이 있는지 확인해 주세요.'); }

  /* ── 동작 ────────────────────────────────────────────── */
  var holdTimer = null;
  function stopHold() { clearInterval(holdTimer); holdTimer = null; }
  function startGame() { stopHold(); S.game = nextGame(); S.taps = 0; S.marks = []; S.step = 'box'; render(); view.focus(); window.scrollTo(0, 0); }
  // 놀이가 끝나면 화면을 바꾸지 않고 무대 아래만 쪽지로 바꾼다
  function showSlips() {
    var below = $('#below'), stage = $('#stage');
    if (!below || !stage) { render(); view.focus(); return; }
    stage.classList.add('done'); stage.removeAttribute('role'); stage.removeAttribute('tabindex'); stage.removeAttribute('aria-label');
    below.innerHTML = belowHtml(gameById(S.game)); below.focus({ preventScroll: true });
  }
  function stepGame(i) {
    var g = gameById(S.game), stage = $('#stage');
    if (S.step !== 'box' || route() !== 'draw' || !stage || S.taps >= g.n) return;
    if (g.items) {
      if (i == null || S.marks.indexOf(i) >= 0) for (i = 0; S.marks.indexOf(i) >= 0; i++);
      S.marks.push(i);
    }
    S.taps++;
    $('#scene').innerHTML = sceneHtml(g);
    var how = $('#how'); if (how && S.taps < g.n) how.textContent = howText(g);
    stage.classList.remove('miss');
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
    if (S.taps < g.n) return;
    stopHold();
    if (how) how.classList.add('out');
    var met = LS.get('mg.games', []); if (met.indexOf(g.id) < 0) { met.push(g.id); LS.set('mg.games', met); }
    setTimeout(function () { if (S.step === 'box') { dealSlips(); showSlips(); } }, reduced() ? 300 : 1100);
  }
  // 그림 속 사물을 직접 눌러야 한 번으로 친다. 다른 곳을 누르면 사물이 살짝 흔들려 자리를 알려 준다
  document.addEventListener('click', function (e) {
    var stage = e.target.closest && e.target.closest('#stage'), g = gameById(S.game);
    if (!stage || S.step !== 'box' || g.hold) return;
    if (g.any) { stepGame(); return; }
    var hot = e.target.closest('.hot');
    if (!hot) { stage.classList.remove('miss'); void stage.offsetWidth; stage.classList.add('miss'); return; }
    var i = hot.getAttribute('data-i');
    stepGame(i == null ? null : +i);
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id !== 'stage' || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); stepGame();
  });
  // 길게 누르는 놀이: 누르는 순간 시작하고, 누르고 있는 동안 저절로 이어진다
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('#stage') || S.step !== 'box' || !gameById(S.game).hold) return;
    stopHold(); stepGame(); holdTimer = setInterval(stepGame, 380);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { document.addEventListener(ev, stopHold, true); });
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('#stage')) e.preventDefault(); });

  var ACT = {
    rel: function (v) {
      S.rels = [v];   // 등은 한 번에 하나만 켠다
      S.types = S.types.filter(function (t) { return pool({ types: [t] }).length; });
      savePref(); if (!syncTitle()) render();
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
    },
    opt: function () { S.optOpen = !S.optOpen; render(); var b = $('#optbtn'); if (b) b.focus(); },
    type: function (v) {
      if (!v) S.types = []; else { var i = S.types.indexOf(v); if (i >= 0) S.types.splice(i, 1); else S.types.push(v); }
      savePref(); render();
    },
    'to-box': function () { if (!pool().length || !GAMES.length) return; startGame(); },
    redeal: function () { if (!pool().length || !GAMES.length) return; S.from = 'draw'; startGame(); },
    'skip-game': function () { stopHold(); dealSlips(); showSlips(); },
    pick: function (v) {
      if (S.picked >= 0) return;
      S.picked = +v; S.cur = S.slips[S.picked]; remember(S.cur);
      var box = $('.slips'), btn = box && box.children[S.picked];
      if (box && btn) { box.classList.add('picked'); btn.classList.add('on'); }
      var line = $('.pickline'); if (line) line.classList.add('out');
      setTimeout(function () { S.step = 'result'; render(); view.focus(); }, reduced() ? 0 : 650);
    },
    'back-pick': function () { S.step = 'pick'; S.picked = -1; S.taps = 0; S.marks = []; stopHold(); if (route() !== 'draw') location.hash = 'draw'; else render(); },
    open: function (v) {
      S.cur = v; S.step = 'result'; S.from = route() === 'browse' ? 'browse' : 'list';
      if (route() !== 'draw') location.hash = 'draw'; else render();
      window.scrollTo(0, 0);
    },
    copy: function () { var q = getQuote(S.cur); if (q) copyText(quoteText(q), '문구와 출처를 복사했습니다.'); },
    'open-save': function () { openSheet(saveSheetHtml()); refreshPreview(); },
    theme: function (v) {
      S.theme = v; savePref();
      sheet.querySelectorAll('.swatch').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); });
      refreshPreview();
    },
    'save-image': saveImage,
    'share-image': shareImage,
    'open-report': function () { openSheet(reportSheetHtml()); },
    'close-sheet': closeSheet,
    'b-rel': function (v) { S.bRel = v; render(); },
    'b-type': function (v) { S.bType = v; render(); },
    'op-tab': function (v) { S.opTab = v; S.armDel = null; render(); },
    'op-status': function (v, el) {
      var q = getQuote(el.dataset.id); if (!q) return;
      if (v === 'pub' && !canPublish(q)) return;
      writeQuote(q.id, { status: v }).then(function () { toast('「' + STATUS[v] + '」 상태로 바꿨습니다.'); }, fail);
    },
    'op-check': function (v, el) {
      var q = getQuote(el.dataset.id); if (!q) return;
      writeQuote(q.id, { checked: !q.checked }).then(null, fail);
    },
    'op-edit': function (v, el) {
      var q = getQuote(el.dataset.id); if (!q) return;
      S.editId = q.id; S.formErr = '';
      S.form = { text: q.text, src: q.src || '', detail: q.detail || '', rel: q.rel, type: q.type, sit: (q.sit || []).slice(), rights: q.rights, checked: !!q.checked, note: q.note || '' };
      S.opTab = 'new'; render(); view.focus();
    },
    'op-cancel-edit': function () { S.editId = null; S.form = blankForm(); S.formErr = ''; S.opTab = 'queue'; render(); },
    'op-del': function (v, el) {
      var id = el.dataset.id;
      if (S.armDel !== id) { S.armDel = id; render(); return; }
      S.armDel = null; removeQuote(id).then(function () { toast('문구를 삭제했습니다.'); }, fail);
    },
    'rep-done': function (v, el) { closeReport({ id: el.dataset.id, owner: el.dataset.owner }).then(null, fail); }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    var fn = ACT[el.dataset.act]; if (fn) fn(el.dataset.v, el);
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.in === 'q') { S.q = t.value; var h = $('#hits'); if (h) h.innerHTML = browseListHtml(); }
    else if (t.dataset.form) S.form[t.dataset.form] = t.type === 'checkbox' ? t.checked : t.value;
    else if (t.dataset.formSit) {
      var k = t.dataset.formSit, i = S.form.sit.indexOf(k);
      if (t.checked && i < 0) S.form.sit.push(k); else if (!t.checked && i >= 0) S.form.sit.splice(i, 1);
    }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'report-form') {
      var reason = (e.target.querySelector('input[name="reason"]:checked') || {}).value || 'source';
      var r = { quote: S.cur, reason: reason, memo: ($('#rp-memo').value || '').trim().slice(0, 300), at: Date.now(), state: 'open', id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36) };
      addReport(r).then(function () { closeSheet(); toast('신고를 보냈습니다. 확인하겠습니다.'); },
        function () { toast('신고를 보내지 못했습니다. 이 페이지에 쓸 수 있는 권한이 필요합니다.'); });
    } else if (e.target.id === 'quote-form') {
      var f = S.form;
      S.formErr = !f.text.trim() ? '문구를 적어 주세요.' : !f.src.trim() ? '출처 표기를 적어 주세요. 출처가 없는 문구는 등록할 수 없습니다.'
        : '';
      if (S.formErr) { render(); return; }
      var id = S.editId || 'op' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
      var doc = { text: f.text.trim(), src: f.src.trim(), detail: f.detail.trim(), rel: f.rel, type: f.type, sit: f.sit.slice(), rights: f.rights, checked: !!f.checked, note: f.note.trim() };
      var was = S.editId ? getQuote(S.editId) : null;
      if (!was) doc.status = 'pend';
      else if (was.status === 'pub' && !canPublish(doc)) doc.status = 'pend';   // 게시 조건을 잃으면 다시 검토로
      writeQuote(id, doc).then(function () {
        toast(was ? '수정 내용을 저장했습니다.' : '검토 대기로 등록했습니다.');
        S.editId = null; S.form = blankForm(); S.opTab = 'queue'; render();
      }, fail);
    }
  });
  window.addEventListener('hashchange', function () { S.armDel = null; render(); window.scrollTo(0, 0); });

  /* ── 시작 ────────────────────────────────────────────── */
  function start(saved) {
    if (saved && typeof saved === 'object') {
      Object.keys(S).forEach(function (k) {
        if (!(k in saved)) return;
        var nullable = k === 'cur' || k === 'editId' || k === 'armDel';
        if (nullable ? (saved[k] === null || typeof saved[k] === 'string') : (saved[k] !== null && typeof saved[k] === typeof S[k])) S[k] = saved[k];
      });
      if (S.picked >= 0 && S.step === 'slips') S.picked = -1;
    }
    S.rels = S.rels.slice(0, 1);   // 예전에 여러 개를 켜 둔 기록이 있어도 하나만 남긴다
    if (saved && typeof saved === 'object') {
      if (S.step === 'box' && (!S.game || S.taps >= gameById(S.game).n)) { S.taps = 0; if (!S.game) S.step = 'pick'; }
    }
    render();
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return S; });
  if (hot && hot.ready) hot.ready(function (d) { start(d || {}); }); else start((hot && hot.data) || {});
})();
