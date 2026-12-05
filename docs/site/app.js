/* MenuStats — landing: barra viva, tendine, release da GitHub. */
(function () {
  'use strict';
  var REPO = 'thomas-addamo/MenuStats';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Tema ---------- */
  var root = document.documentElement;
  function isDark() {
    var t = root.dataset.theme;
    if (t) return t === 'dark';
    return !window.matchMedia('(prefers-color-scheme: light)').matches;
  }
  function onTheme() { updateImages(); drawCharts(); }
  $('#theme-toggle').addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('ms-theme', next); } catch (e) {}
    onTheme();
  });
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', onTheme);

  /* ---------- Contenuti dei moduli ---------- */
  var MODULES = {
    cpu: { label: 'CPU', title: 'Ogni core, ogni processo.',
      desc: 'Utilizzo utente e sistema, core di efficienza e prestazioni, carico e GPU. I processi sono raggruppati per app, così vedi subito chi sta lavorando.',
      points: ['Grafici Live, 1 h, 24 h e 7 giorni', 'Barre per core: efficienza e prestazioni', 'Processi per app con icona', 'GPU e Neural Engine'] },
    memory: { label: 'Memoria', title: 'Dove va la tua RAM.',
      desc: 'Anello, percentuale e pressione nella barra; nella tendina la composizione completa e le app che occupano più memoria.',
      points: ['App, wired, compressa e cache', 'Pressione della memoria e swap', 'Processi ordinati per memoria'] },
    disk: { label: 'Disco', title: 'Spazio e attività, insieme.',
      desc: 'Lettura e scrittura con grafici doppi, spazio libero e i volumi collegati divisi in usato, eliminabile e libero.',
      points: ['Grafici doppi scrittura/lettura', 'Volumi con spazio eliminabile', 'Processi che usano il disco'] },
    sensors: { label: 'Sensori', title: 'Temperature e ventole, vere.',
      desc: 'La temperatura CPU è la media dei sensori dei singoli core. Ogni core di CPU e GPU, SoC, SSD e stato termico, con il controllo delle ventole.',
      points: ['Ogni core di CPU e GPU', 'Ventole Automatico / Personalizzato', 'Consumo del sistema in watt'] },
    battery: { label: 'Batteria', title: 'Chi consuma, e quanto.',
      desc: 'Le app che consumano di più adesso e nelle ultime 5, 12 o 24 ore, la salute ufficiale Apple, i cicli, il limite di carica e tutti gli accessori collegati.',
      points: ['Consumo per app in watt e in % di batteria', 'Salute, cicli, potenza, limite di carica', 'AirPods con auricolari e custodia, tastiere e mouse'] },
    weather: { label: 'Meteo', title: 'Il tempo, accanto all\'orologio.',
      desc: 'Icona e temperatura nella barra; condizioni attuali, prossime 24 ore e 7 giorni con barre minima/massima nella tendina.',
      points: ['Dati Open-Meteo, senza account', 'Prossime ore e prossimi 7 giorni', 'Facoltativo, si attiva quando vuoi'] },
    date: { label: 'Data e ora', title: 'Il calendario in un clic.',
      desc: 'Nove disposizioni per data e ora, anche come icona calendario. Nella tendina il mese con i tuoi impegni, il prossimo appuntamento, alba e tramonto.',
      points: ['Avvisi animati prima degli impegni', 'Segue la Full immersion di macOS', 'Alba, tramonto e ore di luce'] },
    awake: { label: 'Sveglio', title: 'Il Mac acceso finché serve.',
      desc: 'Per un tempo a scelta, finché un file si scarica, finché un\'app è aperta o finché un\'IA come Claude Code sta lavorando. Anche a coperchio chiuso.',
      points: ['Riconosce da solo gli agenti IA al lavoro', 'Resta sveglio a coperchio chiuso', 'Si ferma sotto il 20% di batteria'] }
  };

  function shot(tab) { return 'site/img/panel-' + tab + '-' + (isDark() ? 'dark' : 'light') + '.png'; }

  /* ---------- Explorer ---------- */
  var current = 'cpu';
  var exImg = $('#ex-img');
  function selectTab(tab, focus) {
    current = tab;
    var m = MODULES[tab];
    $$('.tabs [role=tab]').forEach(function (b) {
      var on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    $('#ex-label').textContent = m.label;
    $('#ex-title').textContent = m.title;
    $('#ex-desc').textContent = m.desc;
    $('#ex-points').innerHTML = m.points.map(function (p) { return '<li>' + p + '</li>'; }).join('');
    exImg.classList.add('fading');
    var src = shot(tab);
    var pre = new Image();
    pre.onload = pre.onerror = function () { exImg.src = src; exImg.alt = 'La tendina ' + m.label + ' di MenuStats'; exImg.classList.remove('fading'); };
    pre.src = src;
  }
  $$('.tabs [role=tab]').forEach(function (b) {
    b.addEventListener('click', function () { selectTab(b.dataset.tab); });
    b.addEventListener('keydown', function (e) {
      var tabs = $$('.tabs [role=tab]'), i = tabs.indexOf(b);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        selectTab(n.dataset.tab, true);
      }
    });
  });

  /* ---------- Tendina sotto la barra ---------- */
  var drop = $('#drop'), dropImg = $('#drop-img'), openMod = null;
  function closeDrop() {
    drop.hidden = true;
    if (openMod) openMod.setAttribute('aria-expanded', 'false');
    openMod = null;
  }
  function openDrop(btn) {
    if (openMod === btn) { closeDrop(); return; } // secondo clic sullo stesso modulo: chiude, come nell'app
    if (openMod) openMod.setAttribute('aria-expanded', 'false');
    openMod = btn;
    var tab = btn.dataset.tab;
    btn.setAttribute('aria-expanded', 'true');
    dropImg.src = shot(tab);
    dropImg.alt = 'La tendina ' + MODULES[tab].label + ' di MenuStats';
    $('#drop-cap').textContent = MODULES[tab].title + ' Clicca di nuovo per chiudere.';
    drop.hidden = false;
    var stage = $('#stage').getBoundingClientRect(), r = btn.getBoundingClientRect();
    var w = drop.offsetWidth;
    var left = Math.min(Math.max(r.left + r.width / 2 - stage.left - w / 2, 0), stage.width - w);
    drop.style.left = left + 'px';
  }
  $$('.mod').forEach(function (b) {
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function (e) { e.stopPropagation(); openDrop(b); });
  });
  document.addEventListener('click', function (e) { if (!drop.hidden && !drop.contains(e.target)) closeDrop(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drop.hidden) { var m = openMod; closeDrop(); m && m.focus(); } });

  function updateImages() {
    if (exImg.src) selectTab(current);
    if (!drop.hidden && openMod) dropImg.src = shot(openMod.dataset.tab);
    $('#widgets-img').src = 'site/img/widgets-' + (isDark() ? 'dark' : 'light') + '.jpg';
  }

  /* ---------- Barra viva ---------- */
  var spark = $('#spark'), N = 12, hist = [];
  for (var i = 0; i < N; i++) { hist.push(8 + Math.random() * 25); spark.appendChild(document.createElement('i')); }
  var state = { cpu: 17, mem: 62, temp: 48, bat: 72, fan: 0 };
  function walk(v, min, max, step) { return Math.max(min, Math.min(max, v + (Math.random() - 0.5) * step)); }
  function level(el, v, warn, caution, hot) {
    el.className = v >= hot ? 'is-hot' : v >= caution ? 'is-caution' : v >= warn ? 'is-warn' : '';
  }
  function tick() {
    // Ogni tanto un picco di lavoro, come quando compili o esporti un video.
    var burst = Math.random() < 0.08;
    state.cpu = burst ? 55 + Math.random() * 30 : walk(state.cpu * 0.85 + 4, 4, 60, 14);
    state.mem = walk(state.mem, 55, 82, 2.4);
    state.temp = walk(state.temp + (state.cpu - 25) * 0.04, 40, 78, 2);
    state.fan = state.temp > 66 ? Math.round(1900 + (state.temp - 66) * 160) : 0;
    hist.push(state.cpu); hist.shift();
    $$('i', spark).forEach(function (bar, k) { bar.style.height = Math.max(8, hist[k]) + '%'; });
    var c = $('#v-cpu'); c.textContent = Math.round(state.cpu) + '%'; level(c, state.cpu, 70, 85, 95);
    var m = $('#v-mem'); m.textContent = Math.round(state.mem) + '%'; level(m, state.mem, 70, 76, 90);
    $('#ring').style.strokeDashoffset = (44 * (1 - state.mem / 100)).toFixed(1);
    $('#ring').style.stroke = state.mem >= 76 ? 'var(--caution)' : state.mem >= 70 ? 'var(--warn)' : '';
    var t = $('#v-temp'); if (t) { t.textContent = Math.round(state.temp) + '°'; level(t, state.temp, 65, 75, 90); }
    var f = $('#v-fan'), fan = $('#fan');
    if (f) { f.textContent = state.fan ? (state.fan / 1000).toFixed(1) + 'k' : 'OFF'; fan.classList.toggle('spinning', !!state.fan && !reduced); }
  }
  function clock() {
    var d = new Date();
    var day = d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/,/g, '').replace(/\./g, '');
    var time = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    $('#v-clock').textContent = (window.innerWidth < 640 ? '' : day + '  ') + time;
  }
  function battery() {
    var b = $('#batt');
    function paint(p, charging) {
      state.bat = Math.round(p);
      $('#v-bat').textContent = state.bat + '%';
      level($('#v-bat'), 100 - state.bat, 80, 85, 90); // 20% giallo, 15% arancione, 10% rosso
      b.setAttribute('width', (19.6 * state.bat / 100).toFixed(1));
      b.style.color = charging ? 'var(--ok)' : state.bat <= 10 ? 'var(--hot)' : state.bat <= 20 ? 'var(--caution)' : '';
    }
    // Se il browser lo permette, la batteria è quella del tuo Mac.
    if (navigator.getBattery) {
      navigator.getBattery().then(function (bm) {
        var upd = function () { paint(bm.level * 100, bm.charging); };
        upd(); bm.addEventListener('levelchange', upd); bm.addEventListener('chargingchange', upd);
      }).catch(function () { paint(72, false); });
    } else paint(72, false);
  }
  tick(); clock(); battery();
  if (!reduced) setInterval(tick, 1000);
  setInterval(clock, 15000);
  window.addEventListener('resize', clock);

  // Avviso di collegamento (dalla v1.15), una volta poco dopo l'apertura.
  var toast = $('#toast');
  setTimeout(function () { toast.classList.add('show'); setTimeout(function () { toast.classList.remove('show'); }, 5200); }, 3200);

  /* ---------- Mini grafico della card ---------- */
  function drawCharts() {
    $$('canvas[data-chart]').forEach(function (cv) {
      var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (!w) return;
      cv.width = w * dpr; cv.height = h * dpr;
      var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
      var cs = getComputedStyle(root);
      var series = [[cs.getPropertyValue('--accent'), 0.55, 7], [cs.getPropertyValue('--caution'), 0.3, 3]];
      series.forEach(function (s, si) {
        ctx.beginPath();
        for (var x = 0; x <= 60; x++) {
          var v = (Math.sin(x / s[2] + si) + 1) / 2 * s[1] + Math.sin(x * 1.7) * 0.04 + 0.08;
          var px = x / 60 * w, py = h - v * h;
          x ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.strokeStyle = s[0].trim(); ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      });
    });
  }
  drawCharts();
  window.addEventListener('resize', drawCharts);

  /* ---------- Copia ---------- */
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = document.getElementById(b.dataset.copy).textContent;
      var done = function () { b.textContent = 'Copiato'; b.classList.add('done'); setTimeout(function () { b.textContent = 'Copia'; b.classList.remove('done'); }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {}); else done();
    });
  });

  /* ---------- Release da GitHub ---------- */
  function fmtSize(b) { return (b / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MB'; }
  function fmtDate(s) { return new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  }
  function notesHtml(md) {
    var out = [], inList = false;
    md.split(/\r?\n/).forEach(function (line) {
      var l = line.trim();
      if (/^#{1,6}\s/.test(l)) {
        if (inList) { out.push('</ul>'); inList = false; }
        var h = l.replace(/^#+\s*/, '');
        if (/sha-?256|pull request/i.test(h)) { out.push('<!--stop-->'); return; }
        out.push('<h4>' + inline(h) + '</h4>');
      } else if (/^[-*]\s/.test(l)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push('<li>' + inline(l.slice(2)) + '</li>');
      } else if (l && !/^```/.test(l) && !/^[0-9a-f]{64}/i.test(l) && !/^(SHA-?256|\*\*Full Changelog)/i.test(l)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<p>' + inline(l) + '</p>');
      }
    });
    if (inList) out.push('</ul>');
    var html = out.join('');
    var stop = html.indexOf('<!--stop-->');
    return stop >= 0 ? html.slice(0, stop) : html;
  }
  function applyRelease(r) {
    var zip = (r.assets || []).filter(function (a) { return /\.zip$/i.test(a.name); })[0];
    var v = (r.tag_name || '').replace(/^v/, '');
    $$('.js-version').forEach(function (e) { e.textContent = v; });
    $$('.js-version-meta').forEach(function (e) { e.textContent = 'v' + v + (zip ? ' · ' + fmtSize(zip.size) : ''); });
    if (zip) {
      $$('.js-download').forEach(function (a) { a.href = zip.browser_download_url; });
      $$('.js-size').forEach(function (e) { e.textContent = fmtSize(zip.size); });
    }
    $$('.js-date').forEach(function (e) { e.textContent = fmtDate(r.published_at); });
    $$('.js-release-page').forEach(function (a) { a.href = r.html_url; });
    var title = (r.name || '').replace(/^MenuStats\s*/i, '');
    $('#news-text').textContent = 'Novità v' + v + (title && title !== r.tag_name && title !== v ? ' · ' + title : '');
    if (r.body) $('#notes').innerHTML = notesHtml(r.body) || '<p class="muted">Nessuna nota per questa versione.</p>';
  }
  function cached(key, url) {
    try { var c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 600000) return Promise.resolve(c.d); } catch (e) {}
    return fetch(url, { headers: { Accept: 'application/vnd.github+json' } }).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    }).then(function (d) { try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} return d; });
  }
  cached('ms-latest', 'https://api.github.com/repos/' + REPO + '/releases/latest').then(applyRelease).catch(function () {
    $('#notes').innerHTML = '<p class="muted">Non riesco a leggere le note adesso: le trovi nella <a href="https://github.com/' + REPO + '/releases/latest" rel="noopener">pagina della release</a>.</p>';
  });
  cached('ms-all', 'https://api.github.com/repos/' + REPO + '/releases?per_page=100').then(function (list) {
    var n = list.reduce(function (s, r) { return s + (r.assets || []).reduce(function (a, x) { return a + (x.download_count || 0); }, 0); }, 0);
    if (n > 0) { $('.js-downloads').textContent = n.toLocaleString('it-IT') + ' download'; $('.js-downloads-badge').hidden = false; }
  }).catch(function () {});

  // Dopo il clic su Scarica: mostra subito come aprire l'app.
  $$('.js-download').forEach(function (a) {
    a.addEventListener('click', function () {
      setTimeout(function () {
        $('#installa').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
        var s = $('#step-2'); s.classList.add('highlight'); setTimeout(function () { s.classList.remove('highlight'); }, 4000);
      }, 400);
    });
  });

  /* ---------- Header e comparse ---------- */
  var nav = $('#nav');
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else $$('.reveal').forEach(function (el) { el.classList.add('in'); });

  selectTab('cpu');
})();
