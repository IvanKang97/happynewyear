/* 새해 놀이: 여러 나라의 새해 풍습을 몇 번의 터치로 옮긴 짧은 놀이.
 *
 * 모든 놀이는 n번의 동작으로 끝나고, 실패나 점수는 없다.
 * 그림 속에서 class="hot"인 사물을 직접 눌러야 한 번으로 친다.
 *   hold: 화면을 누르고 있으면 저절로 이어진다.   any: 화면 어디를 눌러도 된다.
 *   items: 사물 하나하나를 고르는 놀이. 누른 사물의 번호(data-i)가 marks에 순서대로 쌓인다.
 *   fortune: 점을 치는 풍습. 기독교·천주교 범위에서 뽑을 때는 나오지 않는다.
 * how는 안내 한 줄, 또는 k번째 동작마다 다른 안내의 배열이다.
 * draw(k, marks)는 k번 한 뒤의 그림을 SVG(viewBox 0 0 300 200) 안쪽 내용으로 돌려준다.
 * 그림은 모두 섣달그믐 밤이라는 한 세계 안에 있어서, 화면 테마와 상관없이 같은 색을 쓴다.
 * 놀이를 빼려면 목록에서 그 항목만 지우면 된다.
 */
(function () {
  /* ── 색 ── */
  var CREAM = '#F7F0E1', RED = '#D2473A', RED2 = '#9E2F28', GOLD = '#F2C14E', WARM = '#FFD97A',
    WOOD = '#B07A52', WOOD2 = '#7A5236', DARK = '#1A2142', INK = '#2B2233', SILVER = '#D5DAE6';

  /* ── 그리기 도구 ── */
  function C(x, y, r, fill, a) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (a || '') + '/>'; }
  function E(x, y, rx, ry, fill, a) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (a || '') + '/>'; }
  function R(x, y, w, h, fill, rx, a) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + fill + '"' + (a || '') + '/>'; }
  function P(d, fill, a) { return '<path d="' + d + '" fill="' + fill + '"' + (a || '') + '/>'; }
  function L(d, stroke, w, a) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"' + (a || '') + '/>'; }
  function G(inner, a) { return '<g' + (a || '') + '>' + inner + '</g>'; }
  function T(x, y, s, cls) { return '<text x="' + x + '" y="' + y + '" class="' + cls + '">' + s + '</text>'; }
  function op(v) { return ' opacity="' + v + '"'; }

  var DEFS = '<defs>' +
    '<linearGradient id="ny-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1430"/><stop offset=".6" stop-color="#1E2A58"/><stop offset="1" stop-color="#40417E"/></linearGradient>' +
    '<linearGradient id="ny-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2146"/><stop offset="1" stop-color="#3D2C55"/></linearGradient>' +
    '<linearGradient id="ny-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C08A5C"/><stop offset="1" stop-color="#8A5A3C"/></linearGradient>' +
    '<linearGradient id="ny-bronze" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A6532"/><stop offset=".35" stop-color="#D8AE6A"/><stop offset="1" stop-color="#7A5628"/></linearGradient>' +
    '<linearGradient id="ny-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B4868"/><stop offset="1" stop-color="#0F2C44"/></linearGradient>' +
    '<radialGradient id="ny-glow"><stop offset="0" stop-color="#FFD98A" stop-opacity=".7"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ny-ball" cx=".38" cy=".34"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#FBE7A6"/><stop offset="1" stop-color="#F2B84A"/></radialGradient>' +
    '<radialGradient id="ny-pom" cx=".36" cy=".32"><stop offset="0" stop-color="#EE6A58"/><stop offset=".7" stop-color="#C9382F"/><stop offset="1" stop-color="#93231F"/></radialGradient>' +
    '<linearGradient id="ny-door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE9A8"/><stop offset="1" stop-color="#F6B76B"/></linearGradient>' +
    '</defs>';

  var STARS = [[18, 20, 1.4], [46, 48, 1], [74, 16, 1.2], [104, 38, 1], [134, 12, 1.5], [166, 30, 1], [196, 50, 1.2], [222, 14, 1], [282, 62, 1.3], [264, 86, 1], [30, 78, 1.1], [150, 60, 1], [88, 66, 1], [208, 78, 1]];
  function stars() {
    return STARS.map(function (s, i) { return C(s[0], s[1], s[2], CREAM, ' class="tw" style="animation-delay:' + (i * 0.37).toFixed(2) + 's"'); }).join('');
  }
  function moon(x, y) {
    return C(x, y, 30, 'url(#ny-glow)') + C(x, y, 13, '#FBEFC9') + C(x - 4, y - 3, 3, '#EADCA6') + C(x + 4, y + 4, 2, '#EADCA6') + C(x + 3, y - 6, 1.4, '#EADCA6');
  }
  function sky(mx, my) { return R(0, 0, 300, 200, 'url(#ny-sky)') + stars() + (mx ? moon(mx, my || 34) : ''); }
  function room(wx) {
    var w = '';
    if (wx != null) {
      w = R(wx - 4, 14, 78, 70, WOOD2, 5) + R(wx, 18, 70, 62, 'url(#ny-sky)', 3) +
        C(wx + 50, 36, 8, '#FBEFC9') + C(wx + 14, 30, 1.2, CREAM, ' class="tw"') + C(wx + 30, 52, 1, CREAM, ' class="tw" style="animation-delay:.8s"') + C(wx + 58, 62, 1.2, CREAM) +
        L('M' + (wx + 35) + ' 18 v62 M' + wx + ' 49 h70', WOOD2, 3) + R(wx - 8, 82, 86, 6, WOOD, 3);
    }
    return R(0, 0, 300, 200, 'url(#ny-wall)') + w + R(0, 150, 300, 50, 'url(#ny-wood)') + L('M0 151 h300', '#D6A679', 2) +
      L('M20 168 h70 M130 180 h90 M210 164 h60 M40 190 h50', '#7A5236', 1.5, op(.5));
  }
  function clock(x, y, k, n) {
    var out = C(x, y, 27, WOOD2) + C(x, y, 23, CREAM);
    for (var i = 0; i < 12; i++) {
      var a = (i + 1) * Math.PI / 6, on = n ? i < Math.round(k * 12 / n) : false;
      out += C((x + Math.sin(a) * 18).toFixed(1), (y - Math.cos(a) * 18).toFixed(1), on ? 2.4 : 1.6, on ? RED : '#B9B0A0');
    }
    return out + L('M' + x + ' ' + y + ' v-14', INK, 2.4) + L('M' + x + ' ' + y + ' l-2 -9', INK, 3) + C(x, y, 2.2, INK);
  }
  function flame(x, base, h, w) {
    function drop(hh, ww) {
      return 'M' + x + ' ' + (base - hh) + ' C' + (x + ww) + ' ' + (base - hh * 0.45) + ' ' + (x + ww * 0.9) + ' ' + base + ' ' + x + ' ' + base +
        ' C' + (x - ww * 0.9) + ' ' + base + ' ' + (x - ww) + ' ' + (base - hh * 0.45) + ' ' + x + ' ' + (base - hh) + 'Z';
    }
    return C(x, base - h * 0.5, Math.max(h, 12), 'url(#ny-glow)') +
      G(P(drop(h, w), '#EF6B3A') + P(drop(h * 0.62, w * 0.6), GOLD) + P(drop(h * 0.3, w * 0.3), '#FFF6D6'), ' class="fl"');
  }
  function sparkle(x, y, s, fill, delay) {
    return P('M' + x + ' ' + (y - s) + ' q' + (s * 0.15) + ' ' + (s * 0.85) + ' ' + s + ' ' + s + ' q' + (-s * 0.85) + ' ' + (s * 0.15) + ' ' + (-s) + ' ' + s +
      ' q' + (-s * 0.15) + ' ' + (-s * 0.85) + ' ' + (-s) + ' ' + (-s) + ' q' + (s * 0.85) + ' ' + (-s * 0.15) + ' ' + s + ' ' + (-s) + 'Z', fill || GOLD,
      ' class="tw" style="animation-delay:' + (delay || 0) + 's"');
  }
  function shadow(x, y, rx) { return E(x, y, rx, rx * 0.22, '#000', op(.28)); }
  /* 작은 사람: y는 발바닥 높이 */
  function person(x, y, coat, scarf) {
    return shadow(x, y + 1, 13) +
      R(x - 6, y - 16, 5, 16, '#2A2F4A', 2) + R(x + 1, y - 16, 5, 16, '#2A2F4A', 2) +
      P('M' + (x - 11) + ' ' + (y - 13) + ' q-2 -24 11 -26 q13 2 11 26 q-11 4 -22 0z', coat || CREAM) +
      R(x - 9, y - 41, 18, 6, scarf || RED, 3) + R(x + 2, y - 38, 5, 11, scarf || RED, 2) +
      C(x, y - 48, 9, '#F1CBA4') + P('M' + (x - 9) + ' ' + (y - 49) + ' a9 9 0 0 1 18 0 q-9 -6 -18 0z', INK) +
      C(x - 3, y - 47, 1, INK) + C(x + 3, y - 47, 1, INK) + C(x - 5.5, y - 44, 1.6, '#EBA08C', op(.7)) + C(x + 5.5, y - 44, 1.6, '#EBA08C', op(.7));
  }
  function candle(x, y, h) {   // y는 바닥
    return E(x, y, 13, 3.5, '#000', op(.25)) + R(x - 12, y - 5, 24, 5, '#C9A24B', 2.5) + R(x - 6, y - 5 - h, 12, h, CREAM, 2) +
      L('M' + x + ' ' + (y - 5 - h) + ' v-4', INK, 1.5) + flame(x, y - 8 - h, 17, 6);
  }
  function wrap(inner) { return DEFS + inner; }

  window.NEW_YEAR_GAMES = [
    {
      id: 'grapes', place: '스페인', name: '포도 열두 알', n: 12,
      items: true,
      how: '포도알을 하나씩 눌러 드세요',
      about: '자정 종소리 열두 번에 맞춰 포도를 한 알씩 먹으며 열두 달의 복을 빕니다.',
      draw: function (k, marks) {
        var pos = [[114, 70], [138, 68], [162, 68], [186, 70], [126, 92], [150, 92], [174, 92], [126, 116], [150, 116], [174, 116], [138, 138], [162, 138]];
        var out = room(214) + clock(56, 52, k, 12) + E(150, 160, 84, 11, '#000', op(.22)) + E(150, 156, 80, 12, '#E7E1D3') + E(150, 154, 64, 8, '#F8F4EA');
        out += L('M150 28 q-3 16 0 30', '#6B8F4E', 4) + P('M152 42 q28 -24 48 -4 q-22 20 -48 4z', '#5C9A6B') + L('M156 42 q20 -8 38 -3', '#3F7551', 1.5);
        pos.forEach(function (q, i) {
          var eaten = marks ? marks.indexOf(i) >= 0 : i >= pos.length - k;
          if (eaten) { out += C(q[0], q[1], 12, 'none', ' stroke="#fff" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="3 4"' + (marks && marks[marks.length - 1] === i ? ' class="pop"' : '')); return; }
          out += G(C(q[0], q[1], 13, i % 2 ? '#8A63C4' : '#7450B0') + P('M' + (q[0] - 11) + ' ' + (q[1] + 6) + ' a13 13 0 0 0 22 0 a16 16 0 0 1 -22 0z', '#5A3A93', op(.6)) +
            C(q[0] - 4, q[1] - 5, 3.4, '#fff', op(.5)), ' class="hot" data-i="' + i + '"');
        });
        if (k >= 12) out += sparkle(96, 104, 9, GOLD) + sparkle(210, 120, 7, GOLD, .5) + sparkle(150, 96, 11, CREAM, .2);
        return wrap(out);
      }
    },
    {
      id: 'bell', place: '한국', name: '제야의 종', n: 3,
      how: '종을 눌러 세 번 울리세요',
      about: '섣달그믐 자정, 서울 보신각에서 종을 서른세 번 쳐 새해를 엽니다. 일본의 절에서는 백여덟 번을 칩니다.',
      draw: function (k) {
        var out = sky(266, 26) + P('M0 180 q150 -12 300 0 v20 h-300z', DARK) + R(36, 172, 228, 10, '#646B88', 2) + R(26, 182, 248, 18, '#474E6B');
        out += P('M22 56 q26 -6 40 -26 h176 q14 20 40 26 q-22 2 -32 9 h-192 q-10 -7 -32 -9z', '#34495E') + P('M62 30 h176 l6 8 h-188z', '#22303F') +
          L('M70 42 h160 M58 50 h184', '#4C667C', 1.5) + R(58, 62, 184, 6, RED2) + L('M64 65 h172', '#5C9A6B', 2, ' stroke-dasharray="6 8"') +
          R(62, 68, 11, 104, RED2) + R(227, 68, 11, 104, RED2) + R(62, 68, 4, 104, RED, 0, op(.6)) + R(227, 68, 4, 104, RED, 0, op(.6)) + R(73, 70, 154, 7, WOOD2, 2);
        out += L('M150 77 v9', '#C9B48A', 3) + G(P('M119 152 C117 104 130 88 150 86 C170 88 183 104 181 152Z', 'url(#ny-bronze)') +
          L('M122 130 q28 7 56 0 M126 108 q24 5 48 0', '#6E4F25', 2) + C(150, 128, 7, '#E8C583') + C(150, 128, 3, '#8A6532') +
          L('M133 100 q-5 22 -4 42', '#F6DDA8', 2.5, op(.55)) + E(150, 152, 32, 5.5, '#6E4F25'), ' class="hot"');
        out += L('M212 70 v48 M250 70 v48', '#C9B48A', 1.5) +
          G(G(R(190, 114, 78, 14, 'url(#ny-wood)', 7) + C(193, 121, 6.5, '#D6A679') + L('M210 118 h40', '#7A5236', 1, op(.6)), k ? ' class="swing"' : ''), ' class="hot"');
        for (var i = 0; i < k; i++) out += L('M' + (108 - i * 15) + ' 96 q-13 26 0 52', GOLD, 2.6, op((0.95 - i * 0.22).toFixed(2)) + ' class="pop"');
        if (k) out += sparkle(96, 84, 6, GOLD) + sparkle(84, 150, 5, CREAM, .4);
        return wrap(out);
      }
    },
    {
      id: 'waves', place: '브라질', name: '일곱 번의 파도', n: 7,
      any: true,
      how: '화면을 눌러 파도를 뛰어넘으세요',
      about: '흰옷을 입고 바닷가에 나가 파도를 일곱 번 뛰어넘으며 소원을 빕니다. 바다에 흰 꽃을 띄우기도 합니다.',
      draw: function (k) {
        var out = sky(232, 36) + R(0, 112, 300, 88, 'url(#ny-sea)');
        for (var m = 0; m < 5; m++) out += L('M' + (222 - m * 3) + ' ' + (118 + m * 7) + ' h' + (20 + m * 6), '#FBEFC9', 2, op((0.55 - m * 0.08).toFixed(2)));
        out += P('M0 138 q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v62 h-300z', '#236583') + L('M0 138 q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0', '#BFE6EE', 1.5, op(.5));
        out += G(person(130, 172, '#FFFFFF', GOLD), k ? ' class="hop"' : '');
        out += P('M-25 160 q25 -14 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v40 h-350z', '#2F86A3') + L('M-25 160 q25 -14 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0', '#E8F7FA', 2.2, op(.8)) +
          P('M0 180 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v20 h-300z', '#4FB0C6') + L('M0 180 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0', '#FFFFFF', 2, op(.9));
        for (var i = 0; i < 7; i++) {
          var x = 60 + i * 30, y = 191 + (i % 2) * 3, on = i < k, petals = '';
          for (var a = 0; a < 5; a++) petals += C((x + Math.sin(a * 1.2566) * 3.6).toFixed(1), (y - Math.cos(a * 1.2566) * 3.6).toFixed(1), 2.6, '#fff', on ? '' : op(.22));
          out += G(petals + C(x, y, 1.8, GOLD, on ? '' : op(.3)), on && i === k - 1 ? ' class="pop"' : '');
        }
        return wrap(out);
      }
    },
    {
      id: 'suitcase', place: '콜롬비아', name: '빈 여행가방', n: 6, hold: true,
      how: '꾹 누르고 있으면 걸어갑니다',
      about: '자정에 빈 여행가방을 들고 동네를 한 바퀴 돌면 여행이 많은 한 해가 된다고 합니다.',
      draw: function (k) {
        var cols = ['#E07A5F', '#F2C14E', '#81B29A', '#6FA8DC', '#D2473A', '#B58BD6'], hs = [70, 84, 64, 80, 68, 86];
        var out = sky(40, 30) + R(0, 146, 300, 6, '#7A80A0') + R(0, 152, 300, 48, '#3A3F5C') + L('M10 168 h30 M70 176 h34 M140 166 h30 M200 178 h34 M250 168 h28 M40 190 h30 M170 190 h34', '#52587A', 2);
        for (var i = 0; i < 6; i++) {
          var x = 8 + i * 48, h = hs[i], top = 146 - h, lit = i < k, win = lit ? WARM : '#2A2F4A';
          out += R(x, top, 42, h, cols[i]) + R(x, top, 10, h, '#000', 0, op(.12)) + R(x - 2, top - 6, 46, 7, '#F7F0E1', 1.5) +
            R(x + 6, top + 12, 11, 14, win, 1.5) + R(x + 25, top + 12, 11, 14, win, 1.5) + L('M' + (x + 3) + ' ' + (top + 30) + ' h36', '#F7F0E1', 2) +
            R(x + 15, 122, 12, 24, '#4A2E2A', 2) + C(x + 24, 135, 1.2, GOLD);
          if (lit) out += C(x + 11.5, top + 19, 12, 'url(#ny-glow)') + C(x + 30.5, top + 19, 12, 'url(#ny-glow)');
        }
        var fx = Math.min(22 + k * 48, 268);
        out += G(person(fx, 188, CREAM, GOLD) + L('M' + (fx + 11) + ' 160 v8', INK, 2) + R(fx + 9, 168, 17, 14, RED, 3) + L('M' + (fx + 9) + ' 175 h17', RED2, 1.5) +
          C(fx + 13, 184, 2, INK) + C(fx + 22, 184, 2, INK), k ? ' class="hop sm"' : '');
        if (k >= 6) out += sparkle(250, 40, 8, GOLD) + sparkle(200, 26, 6, CREAM, .4);
        return wrap(out);
      }
    },
    {
      id: 'plates', place: '덴마크', name: '문 앞의 접시', n: 5,
      how: '접시를 눌러 문 앞에 던지세요',
      about: '한 해 동안 모아 둔 접시를 친구 집 문 앞에 던져 깨며 우정과 행운을 빕니다.',
      draw: function (k) {
        var out = R(0, 0, 300, 200, '#7C3A3A') + L('M0 30 h300 M0 60 h300 M0 90 h300 M0 120 h300 M0 150 h300', '#6A3030', 1.5) +
          R(22, 44, 74, 64, CREAM, 3) + R(27, 49, 64, 54, WARM, 2) + L('M59 49 v54 M27 76 h64', CREAM, 3) + C(59, 76, 46, 'url(#ny-glow)') +
          R(166, 30, 86, 142, CREAM, 4) + R(173, 37, 72, 135, '#1F5C64', 2) + R(181, 46, 56, 50, '#2A737C', 2) + R(181, 104, 56, 58, '#2A737C', 2) + C(238, 108, 3.4, GOLD) +
          C(209, 72, 13, 'none', ' stroke="#4F8A5B" stroke-width="7"') + C(209, 72, 13, 'none', ' stroke="#3F7551" stroke-width="2" stroke-dasharray="2 5"') + P('M203 84 l6 4 l6 -4 l-2 9 h-8z', RED) +
          C(146, 58, 22, 'url(#ny-glow)') + R(141, 48, 10, 16, WARM, 2) + L('M139 48 h14 M146 44 v4', INK, 2) +
          R(150, 172, 118, 9, '#A7ADC2', 2) + R(0, 181, 300, 19, '#4A4F68');
        var stack = '';
        for (var i = k; i < 5; i++) { var y = 176 - (i - k) * 8; stack += E(70, y, 32, 6.5, '#DCE2EE') + E(70, y - 1.5, 32, 6, '#FBF8F1') + E(70, y - 1.5, 24, 3.6, 'none', ' stroke="#5A86C7" stroke-width="1.4"'); }
        if (k < 5) out += shadow(70, 183, 34) + G(stack, ' class="hot"');
        for (var j = 0; j < k; j++) {
          var x = 180 + j * 14, s = j % 2 ? -1 : 1;
          out += G(P('M' + x + ' 171 l' + (7 * s) + ' -12 l' + (9 * s) + ' 9z', '#FBF8F1', ' stroke="#5A86C7" stroke-width="1.2"') + P('M' + (x + 4) + ' 180 l10 -6 l3 8z', '#EEF1F7', ' stroke="#5A86C7" stroke-width="1"'), j === k - 1 ? ' class="pop"' : '');
        }
        if (k) out += sparkle(176 + k * 13, 150, 7, GOLD);
        return wrap(out);
      }
    },
    {
      id: 'pomegranate', place: '그리스', name: '석류 깨기', n: 3,
      how: '석류를 눌러 깨뜨리세요',
      about: '새해 첫날 문 앞에서 석류를 던져 깨뜨립니다. 알이 많이 흩어질수록 좋은 해가 된다고 합니다.',
      draw: function (k) {
        var out = sky(40, 28) + R(0, 44, 300, 130, '#D5D9E6') + R(0, 44, 300, 8, '#EEF0F6') + R(214, 60, 62, 114, '#2E5FA3', 3) + R(222, 68, 46, 44, '#3F74BC', 2) + R(222, 118, 46, 48, '#3F74BC', 2) + C(226, 120, 2.6, GOLD) +
          R(0, 174, 300, 26, '#8E94AA') + L('M30 186 h40 M120 192 h50 M210 184 h40', '#7A8098', 1.5);
        function seed(x, y, r) { return C(x, y, r || 4, '#B5182F') + C(x - 1.2, y - 1.4, (r || 4) * 0.35, '#FF9AA2'); }
        if (k < 3) {
          var f = P('M110 76 l3 -16 l9 10 l9 -10 l3 16z', '#B5332C') + C(122, 122, 48, 'url(#ny-pom)') + E(104, 100, 9, 15, '#fff', op(.22) + ' transform="rotate(-28 104 100)"');
          if (k >= 1) f += L('M122 76 l-9 30 l13 22 l-10 38', '#5E1414', 3.5) + L('M121 78 l-8 28 l13 22', '#F6DFC8', 1.2) + seed(116, 118, 3.4) + seed(122, 132, 3.2);
          if (k >= 2) f += L('M80 104 l30 16 l-16 30 M164 104 l-26 20', '#5E1414', 3.5) + P('M138 124 l26 -20 q10 22 0 46z', '#F6DFC8') + seed(150, 118) + seed(158, 130) + seed(148, 132) + seed(156, 144, 3.4);
          out += shadow(122, 172, 44) + G(G(f, k ? ' class="shk"' : ''), ' class="hot"');
          if (k) out += sparkle(70, 80, 6, GOLD) + sparkle(180, 78, 5, CREAM, .3);
        } else {
          var half = P('M0 -46 A46 46 0 0 0 0 46Z', 'url(#ny-pom)') + P('M-2 -40 A40 40 0 0 0 -2 40Z', '#F6DFC8');
          [[-14, -24], [-22, -8], [-12, -6], [-26, 8], [-14, 10], [-10, 26], [-20, 24], [-30, -6]].forEach(function (q) { half += seed(q[0], q[1], 3.8); });
          out += shadow(122, 174, 62) + G(half, ' transform="translate(104 126) rotate(-26)"') + G(half, ' transform="translate(142 126) rotate(26) scale(-1 1)"');
          [[40, 150], [58, 178], [86, 186], [26, 176], [176, 182], [196, 166], [150, 190], [118, 182], [206, 188], [64, 122], [188, 126]].forEach(function (q, i) { out += G(seed(q[0], q[1], 4.6), ' class="pop" style="animation-delay:' + (i * 0.03).toFixed(2) + 's"'); });
          out += sparkle(60, 96, 9, GOLD) + sparkle(186, 92, 7, GOLD, .4) + sparkle(124, 70, 10, CREAM, .2);
        }
        return wrap(out);
      }
    },
    {
      id: 'doll', place: '에콰도르', name: '묵은 해 인형', n: 5, hold: true,
      how: '꾹 눌러 지난해를 태워 보내세요',
      about: '지난해를 상징하는 인형을 자정에 태워 묵은 것을 떠나보냅니다.',
      draw: function (k) {
        var out = sky(254, 30) + P('M0 110 h34 v-30 h30 v46 h26 v-22 h24 v70 h-114z', DARK) + P('M300 100 h-30 v-24 h-34 v40 h-28 v60 h92z', DARK) +
          R(12, 92, 6, 8, WARM) + R(44, 90, 6, 8, WARM) + R(250, 86, 6, 8, WARM) + R(278, 110, 6, 8, WARM) + R(0, 172, 300, 28, '#2A2F4A') + E(150, 176, 80, 8, '#000', op(.3));
        var doll = L('M136 132 l-16 30 M164 132 l16 30', '#4A6FA5', 13) + R(110, 158, 18, 9, '#3B2A2A', 4) + R(172, 158, 18, 9, '#3B2A2A', 4) +
          L('M132 96 l-26 20 M168 96 l26 20', '#D9A441', 11) + C(104, 118, 6, CREAM) + C(196, 118, 6, CREAM) + R(128, 84, 44, 54, '#D9A441', 12) +
          R(136, 100, 28, 17, CREAM, 2) + T(150, 113, '2026', 'lbl') + C(150, 66, 18, '#F3E6CC') + C(144, 63, 1.8, INK) + C(156, 63, 1.8, INK) +
          L('M142 72 q8 6 16 0', INK, 1.8) + L('M141 69 q9 -4 18 0', '#7A5236', 3) + P('M130 54 q20 -22 40 0 l6 2 h-52z', '#3B2A2A') + R(138, 34, 24, 16, '#3B2A2A', 4);
        out += G(doll, op((1 - k * 0.17).toFixed(2))) + R(96, 166, 108, 9, WOOD2, 4, ' transform="rotate(-6 150 170)"') + R(96, 166, 108, 9, WOOD, 4, ' transform="rotate(6 150 170)"');
        if (k > 0) {
          out += flame(150, 172, 30 + k * 26, 16 + k * 5) + flame(116, 172, 16 + k * 14, 9 + k * 2.4) + flame(184, 172, 16 + k * 14, 9 + k * 2.4);
          for (var i = 0; i < k * 2; i++) out += C(110 + (i * 37) % 84, 150 - k * 22 - (i * 13) % 40, 1.8, GOLD, ' class="tw" style="animation-delay:' + (i * 0.2).toFixed(1) + 's"');
        }
        return wrap(out);
      }
    },
    {
      id: 'wish', place: '러시아', name: '소원 쪽지', n: 3,
      how: ['쪽지를 눌러 소원을 적으세요', '쪽지를 눌러 촛불에 태우세요', '잔을 눌러 재와 함께 비우세요'],
      about: '자정 종이 울리는 동안 소원을 적은 쪽지를 태워, 그 재를 잔에 넣고 마십니다.',
      draw: function (k) {
        var out = room(18) + clock(150, 50, k ? 12 : 0, 12) + candle(52, 168, 30);
        if (k < 2) {
          out += G(G(E(124, 170, 40, 5, '#000', op(.22)) + R(88, 122, 74, 50, CREAM, 2) + L('M98 136 h52 M98 147 h52 M98 158 h32', '#B9B0A0', 2) +
            (k === 1 ? L('M100 136 q10 -6 18 0 t18 0 M100 147 q10 -6 18 0 t14 0', '#5A6FA8', 1.6, ' class="pop"') + P('M162 122 v22 q-12 -4 -18 -22z', '#3B2A2A') : ''), ' transform="rotate(-6 124 148)"') +
            (k === 1 ? flame(158, 126, 38, 13) : ''), ' class="hot"');
          if (k === 0) out += L('M92 184 l56 -6', GOLD, 4) + L('M148 178 l7 -1', INK, 4);
        } else {
          out += E(124, 172, 20, 4, '#3B2A2A') + C(116, 170, 2, '#5B4A44') + C(132, 171, 1.6, '#5B4A44');
        }
        if (k === 2) [[140, 142], [160, 116], [184, 100], [204, 98]].forEach(function (q, i) { out += C(q[0], q[1], 2.2, '#3B2A2A', ' class="tw" style="animation-delay:' + (i * 0.15).toFixed(2) + 's"'); });
        var glass = P('M198 78 h40 q2 50 -20 58 q-22 -8 -20 -58z', '#FFFFFF', op(.16)) + P('M200 100 h36 q0 30 -18 36 q-18 -6 -18 -36z', '#F2C14E', op(.85)) +
          C(210, 118, 1.6, '#FFF6D6') + C(222, 110, 1.3, '#FFF6D6') + C(218, 124, 1.2, '#FFF6D6') + C(226, 122, 1.5, '#FFF6D6') +
          (k >= 2 ? C(212, 108, 2, '#3B2A2A') + C(224, 116, 1.8, '#3B2A2A') + C(216, 128, 1.6, '#3B2A2A') : '') +
          L('M198 78 h40 q2 50 -20 58 q-22 -8 -20 -58z', '#FFFFFF', 1.6, op(.7)) + L('M218 136 v26', '#FFFFFF', 2.4, op(.75)) + E(218, 164, 15, 3.5, '#FFFFFF', op(.6)) + L('M204 84 q-2 22 4 38', '#fff', 2, op(.5));
        out += k >= 3 ? G(glass, ' transform="translate(6 -26) rotate(-12 218 120)" class="pop"') + sparkle(182, 60, 8, GOLD) + sparkle(258, 76, 6, CREAM, .3) + sparkle(244, 40, 9, GOLD, .6)
          : E(218, 168, 18, 3.5, '#000', op(.22)) + (k === 2 ? G(glass, ' class="hot"') : glass);
        return wrap(out);
      }
    },
    {
      id: 'tin', place: '독일·핀란드', name: '녹인 주석', n: 3, fortune: true,
      how: ['숟가락을 눌러 주석을 녹이세요', '숟가락을 눌러 물에 부으세요', '그릇을 눌러 굳은 모양을 건지세요'],
      about: '녹인 주석을 찬물에 부어 굳은 모양을 보며 새해 이야기를 나눕니다.',
      draw: function (k) {
        var out = room(214) + candle(72, 170, 26);
        var bowl = E(214, 172, 54, 6, '#000', op(.25)) + P('M160 116 h108 q-2 52 -54 52 q-52 0 -54 -52z', '#9AD0EA', op(.28)) + P('M166 126 h96 q-4 36 -48 36 q-44 0 -48 -36z', '#3F8FBE', op(.75)) +
          E(214, 126, 48, 6, '#7CC3E6', op(.9)) + L('M160 116 h108 q-2 52 -54 52 q-52 0 -54 -52z', '#FFFFFF', 1.6, op(.65)) + L('M168 124 q0 24 12 34', '#fff', 2, op(.45));
        function spoon(tx, ty, rot, inside) {
          return G(L('M-58 0 h44', WOOD2, 6) + L('M-16 0 h10', SILVER, 4) + E(8, 0, 17, 7, '#AEB6C6') + E(8, -1, 14, 5, SILVER) + inside, ' transform="translate(' + tx + ' ' + ty + ') rotate(' + rot + ')"');
        }
        if (k === 0) out += G(spoon(74, 104, 0, R(1, -8, 15, 8, '#8E97AB', 2) + L('M3 -6 h10', '#C9D0DE', 1.2)), ' class="hot"');
        if (k === 1) out += C(82, 102, 22, 'url(#ny-glow)') + G(spoon(74, 104, 0, E(8, -1, 11, 3.6, '#F3F6FB') + C(4, -2, 1.6, '#fff')), ' class="hot"');
        out += k === 2 ? G(bowl, ' class="hot"') : bowl;
        if (k === 2) out += spoon(168, 86, 24, E(8, -1, 8, 2.6, '#F3F6FB')) + L('M188 98 q16 6 22 26', '#F3F6FB', 5) + L('M188 98 q16 6 22 26', '#fff', 1.6) +
          E(212, 126, 12, 2.6, 'none', ' stroke="#fff" stroke-width="1.4" opacity=".8"') + L('M200 108 q-6 -10 0 -20 M222 104 q6 -10 0 -20', '#fff', 2, op(.4) + ' class="steam"');
        if (k >= 3) out += spoon(118, 176, -4, '') + G(P('M196 136 q8 -14 20 -6 q10 -12 20 0 q14 2 6 14 q8 12 -8 14 q-10 10 -20 0 q-16 4 -14 -10 q-10 -4 -4 -12z', '#DCE2EE') +
          P('M204 138 q6 -8 14 -3 q-8 2 -10 10z', '#fff', op(.8)), ' class="pop"') + E(216, 126, 30, 4, 'none', ' stroke="#fff" stroke-width="1.2" opacity=".6"') +
          L('M204 100 q-6 -10 0 -20 M226 96 q6 -10 0 -20', '#fff', 2, op(.4) + ' class="steam"') + sparkle(250, 104, 7, GOLD) + sparkle(176, 100, 5, CREAM, .4);
        return wrap(out);
      }
    },
    {
      id: 'door', place: '스코틀랜드', name: '새해 첫 손님', n: 3,
      how: '문을 똑똑 두드리세요',
      about: '자정이 지나 처음 문턱을 넘는 손님이 선물을 들고 와 한 해의 복을 전합니다.',
      draw: function (k) {
        var out = sky(268, 24) + R(28, 46, 244, 134, '#5B6178');
        [[36, 56, 40], [84, 54, 30], [200, 58, 34], [240, 54, 26], [34, 136, 30], [70, 150, 36], [204, 140, 30], [238, 152, 28], [198, 96, 26], [236, 104, 30]].forEach(function (s) { out += R(s[0], s[1], s[2], 13, '#6D7491', 5); });
        out += P('M14 52 l136 -40 l136 40 l-6 6 h-260z', '#2A2F45') + P('M14 52 l136 -40 l136 40 q-40 -18 -70 -14 q-30 -16 -66 -18 q-36 2 -66 18 q-30 -4 -70 14z', '#EEF2F8') +
          R(42, 84, 52, 46, CREAM, 3) + R(46, 88, 44, 38, WARM, 2) + L('M68 88 v38 M46 107 h44', CREAM, 3) + C(68, 107, 38, 'url(#ny-glow)') +
          P('M0 180 q150 -10 300 0 v20 h-300z', '#E6ECF5') + R(110, 62, 80, 120, '#3B4058', 4);
        if (k < 3) {
          out += G(R(116, 68, 68, 112, '#1F5C4A', 2) + R(124, 76, 52, 42, '#2A735D', 2) + R(124, 126, 52, 46, '#2A735D', 2) + C(150, 100, 7, 'none', ' stroke="#F2C14E" stroke-width="3"') + C(150, 92, 2.5, GOLD) + C(176, 128, 2.6, GOLD), ' class="hot"');
          for (var i = 0; i < k; i++) { var y = 84 + i * 24; out += G(L('M196 ' + y + ' q9 6 0 14 M204 ' + (y - 4) + ' q14 11 0 22', GOLD, 2.4), i === k - 1 ? ' class="pop"' : ''); }
        } else {
          out += R(116, 68, 68, 112, 'url(#ny-door)', 2) + C(150, 120, 60, 'url(#ny-glow)') + P('M116 180 h68 l30 20 h-128z', GOLD, op(.35)) +
            P('M116 68 l-30 12 v106 l30 -6z', '#1F5C4A') + P('M110 76 l-18 7 v40 l18 -5z', '#2A735D') + C(92, 130, 2.4, GOLD) +
            G(R(138, 152, 26, 24, RED, 3) + L('M151 152 v24 M138 164 h26', GOLD, 3) + P('M151 152 q-10 -12 -14 -2 q4 6 14 2 q10 4 14 -2 q-4 -10 -14 2z', GOLD), ' class="pop"') +
            sparkle(196, 96, 8, GOLD) + sparkle(104, 60, 6, CREAM, .3);
        }
        [[20, -10, 0], [70, -60, 1.2], [130, -30, 2.2], [190, -90, .6], [250, -50, 1.8], [280, -120, 3], [100, -140, 2.8], [220, -160, 3.6]].forEach(function (s) { out += C(s[0], s[1], 1.8, '#fff', ' class="snow" style="animation-delay:' + s[2] + 's"'); });
        return wrap(out);
      }
    },
    {
      id: 'fruits', place: '필리핀', name: '둥근 과일 열두 가지', n: 12,
      items: true,
      how: '과일을 하나씩 눌러 바구니에 담으세요',
      about: '둥근 과일 열두 가지를 식탁에 올려 열두 달의 풍요를 빕니다. 동전을 닮은 물방울무늬 옷을 입기도 합니다.',
      draw: function (k, marks) {
        var cols = ['#F2994A', '#D2473A', '#7B56B3', '#7DB55B', '#F2C14E', '#F4A6A0'], dark = ['#D97A2B', '#A9322A', '#5A3A93', '#5C9442', '#D9A52E', '#E0857E'];
        var out = R(0, 0, 300, 200, 'url(#ny-wall)') + R(0, 14, 300, 186, '#F2E8D5') + R(0, 14, 300, 5, '#E3D5BA');
        for (var d = 0; d < 28; d++) out += C(14 + (d % 7) * 46 + (Math.floor(d / 7) % 2) * 23, 34 + Math.floor(d / 7) * 44, 5, '#E7D3A8');
        function fruit(x, y, r, i, a) {
          var c = i % 6;
          return G(E(x + 2, y + r * 0.8, r * 0.9, r * 0.3, '#000', op(.15)) + C(x, y, r, cols[c]) + P('M' + (x - r) + ' ' + y + ' a' + r + ' ' + r + ' 0 0 0 ' + (2 * r) + ' 0 a' + (r * 1.3) + ' ' + (r * 1.3) + ' 0 0 1 ' + (-2 * r) + ' 0z', dark[c], op(.55)) +
            C(x - r * 0.35, y - r * 0.4, r * 0.24, '#fff', op(.55)) + L('M' + x + ' ' + (y - r) + ' q1 -4 4 -6', '#6B4A2E', 1.8) + P('M' + (x + 3) + ' ' + (y - r - 5) + ' q7 -5 10 1 q-6 4 -10 -1z', '#5C9A6B'), a || '');
        }
        for (var i = 0; i < 12; i++) if (marks ? marks.indexOf(i) < 0 : i >= k) out += fruit(40 + (i % 6) * 44, 46 + Math.floor(i / 6) * 42, 13, i, ' class="hot" data-i="' + i + '"');
        for (var j = 0; j < k; j++) out += fruit(104 + (j % 6) * 18.5, 138 - Math.floor(j / 6) * 14, 10, marks ? marks[j] : j, j === k - 1 ? ' class="pop"' : '');
        out += E(150, 194, 70, 6, '#000', op(.18)) + P('M82 148 h136 l-15 46 h-106z', WOOD) + P('M82 148 h136 l-4 12 h-128z', '#9A6A45') +
          L('M92 166 h116 M97 180 h106 M110 150 l8 44 M134 150 l4 44 M166 150 l-4 44 M190 150 l-8 44', WOOD2, 1.6, op(.7)) + R(78, 143, 144, 9, WOOD2, 4.5) + L('M84 146 h132', '#C99368', 1.5);
        if (k >= 12) out += sparkle(60, 120, 8, GOLD) + sparkle(244, 112, 9, GOLD, .4) + sparkle(150, 96, 7, RED, .2);
        return wrap(out);
      }
    },
    {
      id: 'lentils', place: '이탈리아', name: '렌틸콩 한 그릇', n: 5,
      how: '그릇을 눌러 한 숟가락씩 뜨세요',
      about: '동전을 닮은 렌틸콩을 자정에 먹으며 넉넉한 한 해를 빕니다.',
      draw: function (k) {
        var out = room(18) + E(150, 172, 76, 8, '#000', op(.25)), base = out.length;
        out += P('M82 112 h136 q-4 58 -68 58 q-64 0 -68 -58z', '#F3EDE0') + P('M82 112 h136 q-1 12 -6 22 h-124 q-5 -10 -6 -22z', '#FBF7EE') +
          L('M90 138 q60 12 120 0', '#5A86C7', 3) + L('M94 146 q56 10 112 0', '#5A86C7', 1.2) + E(150, 112, 68, 12, '#FBF7EE') + E(150, 113, 61, 9.5, '#DDD3BF');
        if (k < 5) {
          var rx = 58 - k * 9, y = 113 + k * 1.2;
          out += E(150, y, rx, 9 - k * 0.9, '#A8552E') + E(150, y - 1, rx - 4, 7 - k * 0.8, '#C06B36');
          for (var i = 0; i < 26 - k * 5; i++) {
            var a = i * 2.4, rr = (rx - 8) * Math.sqrt((i + 1) / (27 - k * 5));
            out += E((150 + Math.cos(a) * rr).toFixed(1), (y - 1 + Math.sin(a) * rr * 0.11).toFixed(1), 3.6, 2, ['#8A4A22', '#E0A24A', '#6E7F3A'][i % 3]);
          }
          out += L('M132 96 q-7 -10 0 -20 q7 -10 0 -20 M168 94 q7 -10 0 -20 q-7 -10 0 -20', '#fff', 2.4, op(.35) + ' class="steam"');
        } else {
          out += E(138, 115, 3, 1.6, '#8A4A22') + E(160, 112, 3, 1.6, '#E0A24A') + sparkle(150, 84, 10, GOLD) + sparkle(230, 100, 6, CREAM, .4);
        }
        out += G(L('M252 76 l-30 30', SILVER, 5) + E(216, 112, 11, 6.5, '#AEB6C6', ' transform="rotate(-45 216 112)"') + E(216, 111, 9, 4.6, k < 5 ? '#C06B36' : SILVER, ' transform="rotate(-45 216 111)"'), k ? ' class="pop"' : '');
        out = out.slice(0, base) + G(out.slice(base), k < 5 ? ' class="hot"' : '');
        for (var c = 0; c < k; c++) out += G(E(44, 166 - c * 5, 13, 4.5, '#C9952B') + E(44, 164.5 - c * 5, 13, 4.5, GOLD) + E(44, 164.5 - c * 5, 8, 2.4, 'none', ' stroke="#C9952B" stroke-width="1"'), c === k - 1 ? ' class="pop"' : '');
        return wrap(out);
      }
    },
    {
      id: 'ball', place: '미국', name: '타임스스퀘어의 공', n: 5,
      how: '빛나는 공을 눌러 함께 세세요',
      about: '뉴욕 타임스스퀘어에서 빛나는 공이 내려오는 동안 모두 함께 숫자를 셉니다.',
      draw: function (k) {
        var out = sky();
        [[0, 96, 34], [30, 124, 30], [176, 110, 34], [206, 80, 40], [242, 118, 30], [268, 92, 32]].forEach(function (b, i) {
          out += R(b[0], b[1], b[2], 200 - b[1], i % 2 ? '#232C55' : DARK);
          for (var w = 0; w < 12; w++) if ((w * 7 + i * 3) % 5 < 3) out += R(b[0] + 5 + (w % 3) * 9, b[1] + 8 + Math.floor(w / 3) * 14, 5, 7, WARM, 1, op(.85));
        });
        out += R(74, 148, 72, 52, '#2C3566') + R(68, 142, 84, 8, '#3A4480', 2) + L('M110 26 v118', '#C9CED8', 4) + L('M110 26 v118', '#fff', 1, op(.6)) + C(110, 24, 3.5, GOLD);
        var y = 46 + k * 19.5;
        out += G(G(C(110, y, 34, 'url(#ny-glow)') + C(110, y, 18, 'url(#ny-ball)') + L('M92 ' + y + ' h36 M110 ' + (y - 18) + ' v36 M97 ' + (y - 12) + ' l26 24 M123 ' + (y - 12) + ' l-26 24', '#fff', 1, op(.75)) +
          C(104, y - 6, 3, '#fff', op(.9)), k ? ' class="pop"' : ''), k < 5 ? ' class="hot"' : '');
        if (k < 5) out += T(214, 76, String(5 - k), 'num');
        else {
          out += R(160, 26, 118, 50, DARK, 8) + R(160, 26, 118, 50, 'none', 8, ' stroke="#F2C14E" stroke-width="2.5"') + T(219, 64, '2027', 'num sm');
          for (var b = 0; b < 9; b++) out += C(168 + b * 12.8, 26, 2.4, WARM, ' class="tw" style="animation-delay:' + (b * 0.12).toFixed(2) + 's"');
          [[40, 54, RED], [176, 96, '#7FD1C7'], [262, 100, GOLD]].forEach(function (f, i) {
            var rays = ''; for (var a = 0; a < 10; a++) rays += 'M' + (f[0] + Math.cos(a * 0.628) * 6).toFixed(1) + ' ' + (f[1] + Math.sin(a * 0.628) * 6).toFixed(1) + ' L' + (f[0] + Math.cos(a * 0.628) * 19).toFixed(1) + ' ' + (f[1] + Math.sin(a * 0.628) * 19).toFixed(1);
            out += L(rays, f[2], 2.4, ' class="pop" style="animation-delay:' + (i * 0.15).toFixed(2) + 's"');
          });
        }
        return wrap(out);
      }
    },
    {
      id: 'omikuji', place: '일본', name: '제비 통 흔들기', n: 3, fortune: true,
      how: '통을 눌러 흔드세요',
      about: '새해 첫 참배를 마치고 통을 흔들어 제비를 한 가닥 뽑습니다. 여기서는 길흉 없이 쪽지만 꺼냅니다.',
      draw: function (k) {
        var out = sky(252, 30) + R(0, 164, 300, 36, 'url(#ny-wood)') + L('M0 165 h300', '#D6A679', 2) + L('M30 180 h60 M150 188 h80', WOOD2, 1.5, op(.5));
        out += L('M52 0 v36', INK, 2) + C(52, 68, 40, 'url(#ny-glow)') + R(42, 34, 20, 6, INK, 2) + E(52, 68, 22, 28, RED) + E(52, 68, 12, 28, '#E2604F', op(.8)) + L('M52 40 v56 M38 46 q-10 22 0 44 M66 46 q10 22 0 44', RED2, 1.4) + R(42, 96, 20, 6, INK, 2) + L('M52 102 v12', GOLD, 2.4);
        var box = R(146, 150, 9, 6 + k * 17, '#EBD3A2', 2) + (k ? R(146, 150 + k * 17 - 3, 9, 9, RED, 2) : '') +
          R(116, 34, 68, 120, 'url(#ny-wood)', 7) + R(116, 34, 16, 120, '#7A5236', 7, op(.45)) + R(168, 34, 16, 120, '#fff', 7, op(.12)) +
          R(113, 46, 74, 8, '#5C3B25', 3) + R(113, 134, 74, 8, '#5C3B25', 3) + R(133, 64, 34, 60, CREAM, 2) +
          L('M143 76 q8 4 14 0 M150 74 v38 M142 92 h16 M144 106 q6 5 12 0', INK, 2.6) + C(150, 154, 4.5, '#2B1B12');
        out += E(150, 184, 40 + k * 2, 5, '#000', op(.28)) + G(G(G(box, k ? ' class="shk"' : ''), ' transform="rotate(-10 150 96)"'), k < 3 ? ' class="hot"' : '');
        if (k >= 3) out += sparkle(196, 150, 8, GOLD) + sparkle(104, 160, 6, CREAM, .4);
        return wrap(out);
      }
    }
  ];

  /* 시작 화면 그림 (viewBox 0 0 300 120): 눈 덮인 언덕 위에서 쪽지를 든 사람 */
  window.NEW_YEAR_TITLE = (function () {
    var out = C(236, 36, 46, 'url(#ny-glow)') + C(236, 36, 20, '#FBEFC9') + C(229, 31, 4.5, '#EADCA6') + C(243, 43, 3, '#EADCA6') + C(241, 27, 2, '#EADCA6');
    [[46, 30, RED], [96, 14, '#7FD1C7'], [168, 22, GOLD]].forEach(function (f, i) {
      var rays = ''; for (var a = 0; a < 10; a++) rays += 'M' + (f[0] + Math.cos(a * 0.628) * 5).toFixed(1) + ' ' + (f[1] + Math.sin(a * 0.628) * 5).toFixed(1) + ' L' + (f[0] + Math.cos(a * 0.628) * 15).toFixed(1) + ' ' + (f[1] + Math.sin(a * 0.628) * 15).toFixed(1);
      out += L(rays, f[2], 2.2, ' class="tw" style="animation-delay:' + (i * 0.7).toFixed(1) + 's"');
    });
    out += P('M0 92 q50 -30 110 -10 q60 -26 120 -6 q40 -12 70 -2 v46 h-300z', '#232C5C');
    [[22, 70, '#E07A5F'], [58, 62, '#81B29A'], [248, 66, '#6FA8DC'], [278, 72, '#B58BD6']].forEach(function (h) {
      out += R(h[0] - 11, h[1], 22, 22, h[2], 1.5) + P('M' + (h[0] - 15) + ' ' + (h[1] + 1) + ' l15 -12 l15 12z', '#EEF2F8') + R(h[0] - 4, h[1] + 6, 8, 9, WARM, 1) + C(h[0], h[1] + 10, 9, 'url(#ny-glow)');
    });
    out += P('M0 104 q70 -30 150 -10 q80 20 150 -12 v38 h-300z', '#E6ECF5') + P('M0 112 q80 -18 150 -6 q80 12 150 -8 v22 h-300z', '#F7FAFD');
    out += G(person(140, 104, CREAM, RED) + L('M150 76 l10 -14', '#F1CBA4', 4) +
      G(R(155, 34, 13, 32, CREAM, 2) + R(159, 38, 5, 5, RED, 1) + L('M158 48 h7 M158 53 h7 M158 58 h5', '#B9B0A0', 1.2), ' transform="rotate(12 161 50)"'), ' class="hop sm loop"');
    out += sparkle(178, 40, 6, GOLD) + sparkle(120, 54, 4, CREAM, .5);
    return wrap(out);
  })();
})();
