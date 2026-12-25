// Leerrondje - oefenapp groep 3. Alles draait op het apparaat zelf; er gaat niets naar buiten.
(function () {
  'use strict';

  var OPSLAG = 'leerrondje-v1';
  var INTERVAL = [0, 1, 3, 7, 14, 30];   // dagen tot de volgende herhaling per vakje
  var SNEL_MS = 1500;                     // sneller fout dan dit telt als mogelijk gegokt
  var MAX_HERHAAL = 4;                    // zo vaak komt een fout gemaakte opgave hooguit terug in een rondje

  var app = document.getElementById('app');
  var staat = laad();
  var rondje = null;

  // ---------- opslag ----------
  function standaard() {
    var letters = {};
    ALLE_KLANKEN.forEach(function (k) { letters[k] = true; });
    return { letters: letters, rekenNiveau: 1, rekenAuto: true, dierNiveau: 2, onderdelen: { klok: true, geld: true, getallen: true, lijn: true }, items: {}, log: [], dagen: {}, stem: '', tempo: 0.7 };
  }
  function laad() {
    try {
      var s = JSON.parse(localStorage.getItem(OPSLAG));
      if (s && s.letters && s.items) {
        var d = standaard();
        Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
        Object.keys(d.onderdelen).forEach(function (k) { if (s.onderdelen[k] === undefined) s.onderdelen[k] = d.onderdelen[k]; });
        ALLE_KLANKEN.forEach(function (k) { if (s.letters[k] === undefined) s.letters[k] = true; });
        return s;
      }
    } catch (e) { /* beschadigde opslag: opnieuw beginnen */ }
    return standaard();
  }
  function bewaar() {
    if (staat.log.length > 3000) staat.log = staat.log.slice(-3000);
    try { localStorage.setItem(OPSLAG, JSON.stringify(staat)); } catch (e) { /* opslag vol of geblokkeerd */ }
  }

  // ---------- hulpjes ----------
  function datum(d) {
    var m = d.getMonth() + 1, dag = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dag < 10 ? '0' : '') + dag;
  }
  function vandaag() { return datum(new Date()); }
  function plusDagen(n) { var d = new Date(); d.setDate(d.getDate() + n); return datum(d); }
  function kies(lijst) { return lijst[Math.floor(Math.random() * lijst.length)]; }
  function schud(lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function toon(html) { app.innerHTML = html; }
  function $(sel) { return app.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(app.querySelectorAll(sel)); }

  // ---------- geluid en spraak ----------
  var audio = null;
  function piep(goed) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running' && audio.resume) audio.resume();   // Safari zet het geluid in de wacht
      var tonen = goed ? [660, 880] : [220];
      tonen.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = f;
        var t = audio.currentTime + i * 0.12;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (goed ? 0.18 : 0.3));
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.35);
      });
    } catch (e) { /* geen geluid beschikbaar */ }
  }
  function stemmen() {
    if (!window.speechSynthesis) return [];
    return speechSynthesis.getVoices().filter(function (v) { return /^nl/i.test(v.lang); });
  }
  var spreekTimer = null, laatsteZin = null;
  function spreek(tekst) {
    if (!window.speechSynthesis || !tekst) return;
    try {
      clearTimeout(spreekTimer);
      var u = new SpeechSynthesisUtterance(tekst);
      u.lang = 'nl-NL'; u.rate = staat.tempo || 0.7;
      var lijst = stemmen();
      var stem = lijst.filter(function (v) { return v.name === staat.stem; })[0] || lijst[0];
      if (stem) { u.voice = stem; u.lang = stem.lang; }
      laatsteZin = u;   // vasthouden, anders ruimt Safari de zin op voor hij is uitgesproken
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        // Safari slikt een zin in die direct na afbreken start: eerst afbreken, dan kort wachten.
        speechSynthesis.cancel();
        spreekTimer = setTimeout(function () { speechSynthesis.speak(u); }, 120);
      } else {
        speechSynthesis.speak(u);
      }
    } catch (e) { /* spraak niet beschikbaar */ }
  }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = function () { };

  // ---------- herhaling op het juiste moment ----------
  function boek(soort, sleutel, goed, ms, niveau, hulp) {
    var snelFout = !goed && ms < SNEL_MS;
    staat.log.push({ d: vandaag(), o: soort, g: goed ? 1 : 0, s: snelFout ? 1 : 0, n: niveau || 0, h: hulp ? 1 : 0 });
    if (sleutel) {
      var it = staat.items[sleutel] || { vak: 0, op: vandaag(), gezien: 0, fout: 0 };
      it.gezien++;
      if (goed) { it.vak = Math.min(it.vak + 1, INTERVAL.length - 1); }
      else { it.vak = 1; it.fout++; }
      it.op = plusDagen(INTERVAL[it.vak]);
      staat.items[sleutel] = it;
    }
    bewaar();
  }
  // Kiest opgaven: eerst wat vandaag terug moet komen (hooguit de helft), dan wat nog nooit geweest is,
  // dan wat het minst vaak geweest is. Zo komt niet steeds hetzelfde voorbij.
  function kiesUit(voorvoegsel, kandidaten, aantal, mag) {
    var nu = vandaag(), gekozen = [];
    function neem(lijst, max) {
      for (var i = 0; i < lijst.length && gekozen.length < max; i++) {
        if (gekozen.indexOf(lijst[i]) < 0 && (!mag || mag(lijst[i], gekozen))) gekozen.push(lijst[i]);
      }
    }
    function item(k) { return staat.items[voorvoegsel + k]; }
    neem(schud(kandidaten.filter(function (k) { return item(k) && item(k).op <= nu; })), Math.ceil(aantal / 2));
    neem(schud(kandidaten.filter(function (k) { return !item(k); })), aantal);
    neem(schud(kandidaten).sort(function (a, b) { return (item(a) ? item(a).gezien : 0) - (item(b) ? item(b).gezien : 0); }), aantal);
    return gekozen;
  }

  // ---------- rekenen: plus en min ----------
  // niveau 1: tot 5 - niveau 2: tot 10 - niveau 3: tot 20 zonder over het tiental - niveau 4: tot 20 over het tiental
  function sommen(niveau) {
    var uit = [], a, b;
    for (a = 0; a <= 20; a++) {
      for (b = 1; b <= 20; b++) {
        var plus = a + b, n = 0;
        if (a >= 1 && plus <= 20) {
          if (plus <= 5) n = 1;
          else if (plus <= 10) n = 2;
          else if (a >= 10 || b >= 10) n = 3;
          else n = 4;
          if (n === niveau) uit.push(a + '+' + b);
        }
        if (b <= a) {
          if (a <= 5) n = 1;
          else if (a <= 10) n = 2;
          else if (a - b >= 10 || b >= 10) n = 3;
          else n = 4;
          if (n === niveau) uit.push(a + '-' + b);
        }
      }
    }
    return uit;
  }
  function magSom(s, gekozen) {
    // 2 + 3 en 3 + 2 niet in hetzelfde rondje
    if (s.indexOf('+') < 0) return true;
    var d = s.split('+');
    return gekozen.indexOf(d[1] + '+' + d[0]) < 0;
  }
  function kiesSommen(aantal) {
    var nu = vandaag(), huidig = sommen(staat.rekenNiveau);
    // sommen van een lager niveau die vandaag terug moeten komen
    var lager = schud(Object.keys(staat.items).filter(function (k) {
      return k.indexOf('r:') === 0 && staat.items[k].op <= nu && huidig.indexOf(k.slice(2)) < 0;
    }).map(function (k) { return k.slice(2); })).slice(0, Math.floor(aantal / 2));
    var gekozen = lager.concat(kiesUit('r:', huidig, aantal - lager.length, magSom));
    return gekozen.map(function (s) {
      var plus = s.indexOf('+') > 0, d = s.split(plus ? '+' : '-');
      var a = +d[0], b = +d[1];
      return { soort: 'som', sleutel: 'r:' + s, a: a, b: b, plus: plus, antwoord: plus ? a + b : a - b, niveau: staat.rekenNiveau };
    });
  }
  function checkRekenNiveau() {
    if (!staat.rekenAuto || staat.rekenNiveau >= 4) return;
    var eigen = staat.log.filter(function (l) { return l.o === 'rekenen' && l.n === staat.rekenNiveau; }).slice(-20);
    if (eigen.length < 20) return;
    var goed = eigen.filter(function (l) { return l.g; }).length;
    if (goed >= 17) { staat.rekenNiveau++; bewaar(); }
  }

  // ---------- rekenen: splitsen en hoeveelheden ----------
  function splitsingen() {
    var max = staat.rekenNiveau <= 1 ? 5 : 10, uit = [];
    for (var n = 2; n <= max; n++) for (var p = 1; p < n; p++) uit.push(n + ':' + p);
    return uit;
  }
  function kiesSplits(aantal) {
    return kiesUit('s:', splitsingen(), aantal, function (k, gekozen) {
      // niet twee keer hetzelfde getal splitsen in een rondje
      return !gekozen.some(function (g) { return g.split(':')[0] === k.split(':')[0]; });
    }).map(function (k) {
      var d = k.split(':'), n = +d[0], p = +d[1];
      return { soort: 'splits', sleutel: 's:' + k, totaal: n, deel: p, antwoord: n - p, links: Math.random() < 0.5 };
    });
  }
  function kiesHoeveel(aantal) {
    var max = staat.rekenNiveau <= 2 ? 10 : 20, getallen = [];
    for (var n = (max === 10 ? 1 : 6); n <= max; n++) getallen.push(n);
    return schud(getallen).slice(0, aantal).map(function (n) { return { soort: 'hoeveel', n: n, antwoord: n }; });
  }

  // ---------- rekenen: klok met hele uren ----------
  function klok(uur) {
    var cijfers = '';
    for (var n = 1; n <= 12; n++) {
      var h = n * Math.PI / 6;
      cijfers += '<text x="' + (100 + 72 * Math.sin(h)).toFixed(1) + '" y="' + (100 - 72 * Math.cos(h) + 8).toFixed(1) + '">' + n + '</text>';
    }
    var a = uur * Math.PI / 6;
    return '<svg viewBox="0 0 200 200" class="klok" role="img" aria-label="Klok">' +
      '<circle cx="100" cy="100" r="94" fill="#fff" stroke="#2b2440" stroke-width="6"/>' +
      '<g font-size="23" font-weight="700" text-anchor="middle" fill="#2b2440">' + cijfers + '</g>' +
      '<line x1="100" y1="100" x2="100" y2="52" stroke="#1d7fd1" stroke-width="5" stroke-linecap="round"/>' +
      '<line x1="100" y1="100" x2="' + (100 + 44 * Math.sin(a)).toFixed(1) + '" y2="' + (100 - 44 * Math.cos(a)).toFixed(1) + '" stroke="#e63946" stroke-width="9" stroke-linecap="round"/>' +
      '<circle cx="100" cy="100" r="7" fill="#2b2440"/></svg>';
  }
  function kiesKlok(aantal) {
    var uren = []; for (var u = 1; u <= 12; u++) uren.push(String(u));
    return kiesUit('k:', uren, aantal).map(function (k) {
      var uur = +k;
      if (Math.random() < 0.5) return { soort: 'klok', sleutel: 'k:' + k, uur: uur, antwoord: uur };
      var anders = schud(uren.filter(function (x) { return x !== k; })).slice(0, 2).map(Number);
      // de tijd staat er als 4:00, of de stem zegt hem
      return { soort: 'klokkies', sleutel: 'k:' + k, uur: uur, digitaal: Math.random() < 0.5, opties: schud([uur].concat(anders)) };
    });
  }

  // ---------- rekenen: geld tot 20 euro ----------
  var GELD = [10, 5, 2, 1];
  function geldMax() { return staat.rekenNiveau <= 1 ? 5 : (staat.rekenNiveau === 2 ? 10 : 20); }
  function geldstuk(w) {
    if (w >= 5) {
      return '<svg viewBox="0 0 110 62" class="biljet b' + w + '"><rect x="2" y="2" width="106" height="58" rx="7" fill="' + (w === 5 ? '#b9cdb4' : '#efaaa6') + '" stroke="' + (w === 5 ? '#6f8f67' : '#b8605b') + '" stroke-width="3"/>' +
        '<text x="55" y="42" font-size="34" font-weight="700" text-anchor="middle" fill="#2b2440">' + w + '</text>' +
        '<text x="14" y="20" font-size="14" font-weight="700" fill="#2b2440">&#8364;</text></svg>';
    }
    var rand = w === 1 ? '#d9a520' : '#c9ced4', midden = w === 1 ? '#dfe3e7' : '#e2b53a';
    return '<svg viewBox="0 0 64 64" class="munt m' + w + '"><circle cx="32" cy="32" r="30" fill="' + rand + '" stroke="#8a7a4a" stroke-width="2"/>' +
      '<circle cx="32" cy="32" r="20" fill="' + midden + '"/>' +
      '<text x="32" y="43" font-size="30" font-weight="700" text-anchor="middle" fill="#2b2440">' + w + '</text></svg>';
  }
  function geldSom(stukken) { return stukken.reduce(function (s, w) { return s + w; }, 0); }
  function geldGretig(bedrag) {
    var uit = [], rest = bedrag;
    GELD.forEach(function (w) { while (rest >= w) { uit.push(w); rest -= w; } });
    return uit;
  }
  function geldLos(bedrag) {
    // een willekeurige, niet te lange manier om het bedrag neer te leggen
    for (var poging = 0; poging < 20; poging++) {
      var uit = [], rest = bedrag;
      while (rest > 0) {
        var kan = GELD.filter(function (w) { return w <= rest; });
        var w = Math.random() < 0.6 ? kan[0] : kies(kan);
        uit.push(w); rest -= w;
      }
      if (uit.length <= 7) return uit.sort(function (a, b) { return b - a; });
    }
    return geldGretig(bedrag);
  }
  function kiesGeld(aantal) {
    var bedragen = []; for (var b = 2; b <= geldMax(); b++) bedragen.push(String(b));
    return kiesUit('g:', bedragen, aantal).map(function (k) {
      var bedrag = +k;
      if (Math.random() < 0.5) return { soort: 'geldtel', sleutel: 'g:' + k, bedrag: bedrag, antwoord: bedrag, stukken: geldLos(bedrag) };
      return { soort: 'geldbetaal', sleutel: 'g:' + k, bedrag: bedrag };
    });
  }

  // ---------- rekenen: getallen tot 100 lezen ----------
  function getalMax() { return staat.rekenNiveau <= 1 ? 20 : (staat.rekenNiveau === 2 ? 50 : 100); }
  function getalBuren(n) {
    // getallen die er in het Nederlands op lijken: 47 en 74, 14 en 40, en een tiental of een meer of minder
    var t = Math.floor(n / 10), e = n % 10, lijkt = [];
    if (n >= 12 && n <= 99 && e !== 0 && e !== t) lijkt.push(e * 10 + t);
    if (n >= 13 && n <= 19) lijkt.push((n - 10) * 10);
    if (n >= 30 && n <= 90 && e === 0) lijkt.push(t + 10);
    var rest = schud([n + 10, n - 10, n + 1, n - 1]).concat([n + 2, n - 2]), uit = [];
    lijkt.concat(rest).forEach(function (x) { if (x >= 1 && x <= 100 && x !== n && uit.indexOf(x) < 0 && uit.length < 3) uit.push(x); });
    return uit;
  }
  function kiesGetal(aantal) {
    var getallen = []; for (var g = (getalMax() === 20 ? 1 : 10); g <= getalMax(); g++) getallen.push(String(g));
    return kiesUit('n:', getallen, aantal).map(function (k) {
      var n = +k;
      // de stem zegt het getal: aantikken tussen getallen die erop lijken, of zelf intikken
      if (Math.random() < 0.5) return { soort: 'getaltik', sleutel: 'n:' + k, n: n, antwoord: n };
      return { soort: 'getalkies', sleutel: 'n:' + k, n: n, opties: schud([n].concat(getalBuren(n))) };
    });
  }

  // ---------- rekenen: getallenlijn tot 20 ----------
  function lijnMax() { return staat.rekenNiveau <= 1 ? 10 : 20; }
  function getallenlijn(max, n) {
    var stap = 400 / max, uit = '';
    for (var i = 0; i <= max; i++) {
      var x = (20 + i * stap).toFixed(1), vast = i % 5 === 0;
      uit += '<line x1="' + x + '" y1="' + (vast ? 36 : 42) + '" x2="' + x + '" y2="' + (vast ? 64 : 58) + '" stroke="#2b2440" stroke-width="' + (vast ? 4 : 3) + '" stroke-linecap="round"/>';
      if (vast) uit += '<text x="' + x + '" y="88">' + i + '</text>';
    }
    var px = 20 + n * stap;
    return '<svg viewBox="0 0 440 94" class="lijnplaat" role="img" aria-label="Getallenlijn">' +
      '<line x1="14" y1="50" x2="426" y2="50" stroke="#2b2440" stroke-width="4" stroke-linecap="round"/>' +
      '<g font-size="21" font-weight="700" text-anchor="middle" fill="#2b2440">' + uit + '</g>' +
      '<path d="M' + (px - 9).toFixed(1) + ' 4 L' + (px + 9).toFixed(1) + ' 4 L' + px.toFixed(1) + ' 30 Z" fill="#e63946" stroke="#e63946" stroke-width="3" stroke-linejoin="round"/></svg>';
  }
  function kiesLijn(aantal) {
    var max = lijnMax(), getallen = [];
    for (var g = 1; g < max; g++) if (g % 5 !== 0) getallen.push(String(g));   // 0, 5, 10, 15 en 20 staan er al bij
    return kiesUit('l:', getallen, aantal).map(function (k) {
      var n = +k;
      // het getal bij de pijl intikken, of zelf de plek van een getal aantikken
      if (Math.random() < 0.5) return { soort: 'lijn', sleutel: 'l:' + k, n: n, max: max, antwoord: n };
      return { soort: 'lijnkies', sleutel: 'l:' + k, n: n, max: max };
    });
  }

  // ---------- woorden ----------
  function klanken(woord) {
    var uit = [], i = 0;
    while (i < woord.length) {
      var gevonden = null;
      for (var k = 0; k < KLANKEN_MEER.length; k++) {
        if (woord.substr(i, KLANKEN_MEER[k].length) === KLANKEN_MEER[k]) { gevonden = KLANKEN_MEER[k]; break; }
      }
      gevonden = gevonden || woord[i];
      uit.push(gevonden); i += gevonden.length;
    }
    return uit;
  }
  var WOORD_KLANKEN = {};
  WOORDEN.forEach(function (w) { WOORD_KLANKEN[w] = klanken(w); });
  function kentLetters(lijst) { return lijst.every(function (k) { return staat.letters[k]; }); }

  function bekendeWoorden() {
    return WOORDEN.filter(function (w) { return kentLetters(WOORD_KLANKEN[w]); });
  }
  function buren(woord, lijst) {
    var kw = WOORD_KLANKEN[woord];
    return lijst.filter(function (w) {
      var k = WOORD_KLANKEN[w];
      if (w === woord || k.length !== kw.length) return false;
      var verschil = 0;
      for (var i = 0; i < k.length; i++) if (k[i] !== kw[i]) verschil++;
      return verschil === 1;
    });
  }
  function nietGebruikt(gebruikt) { return function (w) { return !gebruikt[w]; }; }
  function markeer(gebruikt, woorden) { woorden.forEach(function (w) { gebruikt[w] = true; }); return woorden; }

  // luisteren: de app zegt een woord, het kind tikt het aan
  function kiesWoorden(aantal, gebruikt) {
    var bekend = bekendeWoorden();
    if (bekend.length < 4) return [];
    return markeer(gebruikt, kiesUit('w:', bekend.filter(nietGebruikt(gebruikt)), aantal)).map(function (doel) {
      var opties = [doel].concat(schud(buren(doel, bekend)).slice(0, 3));
      var vul = schud(bekend.filter(function (w) {
        return WOORD_KLANKEN[w].length === WOORD_KLANKEN[doel].length;
      }).concat(bekend));
      for (var j = 0; j < vul.length && opties.length < 4; j++) {
        if (opties.indexOf(vul[j]) < 0) opties.push(vul[j]);
      }
      return { soort: 'woord', sleutel: 'w:' + doel, doel: doel, opties: schud(opties) };
    });
  }
  // spelling: de app zegt een woord, het kind legt het met lettertegels
  function kiesSpelling(aantal, gebruikt) {
    var bekend = bekendeWoorden().filter(function (w) { return WOORD_KLANKEN[w].length <= 4; });
    var aan = ALLE_KLANKEN.filter(function (k) { return staat.letters[k]; });
    if (bekend.length < 4 || aan.length < 5) return [];
    return markeer(gebruikt, kiesUit('sp:', bekend.filter(nietGebruikt(gebruikt)), aantal)).map(function (doel) {
      var k = WOORD_KLANKEN[doel];
      var extra = schud(aan.filter(function (x) { return k.indexOf(x) < 0; })).slice(0, 2);
      return { soort: 'spelling', sleutel: 'sp:' + doel, doel: doel, klanken: k, tegels: schud(k.concat(extra)) };
    });
  }
  // rijmen: welk woord rijmt op het gegeven woord
  function rijmdeel(w) { var k = WOORD_KLANKEN[w]; return k.length >= 3 ? k.slice(-2).join('') : ''; }
  function kiesRijm(aantal, gebruikt) {
    var bekend = bekendeWoorden();
    var metMaatje = bekend.filter(function (w) {
      return rijmdeel(w) && bekend.some(function (x) { return x !== w && rijmdeel(x) === rijmdeel(w); });
    });
    if (metMaatje.length < 3) return [];
    return markeer(gebruikt, kiesUit('rj:', metMaatje.filter(nietGebruikt(gebruikt)), aantal)).map(function (doel) {
      var maatje = kies(bekend.filter(function (x) { return x !== doel && rijmdeel(x) === rijmdeel(doel); }));
      var slot = WOORD_KLANKEN[doel].slice(-1)[0];
      var anders = schud(bekend.filter(function (x) {
        return rijmdeel(x) !== rijmdeel(doel) && WOORD_KLANKEN[x].slice(-1)[0] !== slot;
      })).slice(0, 2);
      return { soort: 'rijm', sleutel: 'rj:' + doel, doel: doel, maatje: maatje, opties: schud([maatje].concat(anders)) };
    });
  }

  // ---------- dieren ----------
  function bekendeDieren() {
    return DIEREN.filter(function (d) { return d[2] <= staat.dierNiveau && kentLetters(klanken(d[0])); });
  }
  function magSamen(a, b) {
    return !DIEREN_NIET_SAMEN.some(function (p) { return p.indexOf(a) >= 0 && p.indexOf(b) >= 0 && a !== b; });
  }
  function kiesDieren(aantal) {
    var bekend = bekendeDieren();
    if (bekend.length < 4) return [];
    var plaatje = {}; bekend.forEach(function (d) { plaatje[d[0]] = d[1]; });
    return kiesUit('d:', bekend.map(function (d) { return d[0]; }), aantal).map(function (doel, nr) {
      var anderen = [];
      schud(bekend.map(function (d) { return d[0]; })).forEach(function (n) {
        // geen dieren die op het doel of op elkaar lijken
        if (anderen.length < 3 && n !== doel && [doel].concat(anderen).every(function (x) { return magSamen(n, x); })) anderen.push(n);
      });
      return {
        // om en om: plaatje zien en het woord zoeken, of het woord lezen en het plaatje zoeken
        soort: (nr + (Math.random() < 0.5 ? 0 : 1)) % 2 ? 'dierwoord' : 'dier',
        sleutel: 'd:' + doel, doel: doel, plaatje: plaatje[doel],
        opties: schud([doel].concat(anderen)).map(function (n) { return { naam: n, plaatje: plaatje[n] }; })
      };
    });
  }

  // ---------- figuren ----------
  var VORMEN = {
    cirkel: '<circle cx="50" cy="50" r="40"/>',
    vierkant: '<rect x="12" y="12" width="76" height="76" rx="10"/>',
    driehoek: '<path d="M50 10 L92 86 L8 86 Z" stroke-linejoin="round"/>',
    ster: '<path d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z"/>',
    hart: '<path d="M50 88C20 64 8 48 8 32 8 18 19 10 30 10c8 0 15 4 20 12 5-8 12-12 20-12 11 0 22 8 22 22 0 16-12 32-42 56z"/>',
    ruit: '<path d="M50 6 L90 50 L50 94 L10 50 Z"/>'
  };
  var KLEUREN = { rood: '#e63946', blauw: '#1d7fd1', groen: '#2a9d54', geel: '#ffb703', paars: '#8e5bd0', oranje: '#f77f00' };
  function figuur(f) {
    return '<svg viewBox="0 0 100 100" class="fig" fill="' + KLEUREN[f.kleur] + '">' + VORMEN[f.vorm] + '</svg>';
  }
  function losseFiguren(aantal) {
    var vormen = schud(Object.keys(VORMEN)), kleuren = schud(Object.keys(KLEUREN)), uit = [];
    for (var i = 0; i < aantal; i++) uit.push({ vorm: vormen[i % vormen.length], kleur: kleuren[i % kleuren.length] });
    return uit;
  }
  function zelfde(a, b) { return a.vorm === b.vorm && a.kleur === b.kleur; }

  // ---------- puzzels ----------
  function maakReeks() {
    if (Math.random() < 0.6) {
      var patroon = kies([[0, 1], [0, 1, 1], [0, 0, 1], [0, 1, 2], [0, 0, 1, 1]]);
      var figs = losseFiguren(3);
      var lengte = patroon.length * 2 + Math.floor(Math.random() * patroon.length);
      var rij = [];
      for (var i = 0; i < lengte; i++) rij.push(figs[patroon[i % patroon.length]]);
      var goed = figs[patroon[lengte % patroon.length]];
      return {
        soort: 'reeks', rij: rij.map(figuur), opties: schud(figs).map(function (f) {
          return { html: figuur(f), goed: zelfde(f, goed) };
        })
      };
    }
    // Getallenrij. Meestal verder tellen met stappen van 1, tot 20, 50 of 100 naar het rekenniveau.
    // Terugtellen blijft onder de 10 of 20, sprongen van 2 komen pas vanaf niveau 3 en blijven onder de 20.
    var stap = kies(staat.rekenNiveau >= 3 ? [1, 1, 1, 1, -1, 2] : [1, 1, 1, -1]);
    var grens = stap === 1 ? getalMax() : (staat.rekenNiveau <= 1 ? 10 : 20);
    var start, getallen = [], n;
    do {
      start = Math.floor(Math.random() * (grens + 1));
      n = start + stap * 4;
    } while (n < 0 || n > grens);
    for (var g = 0; g < 4; g++) getallen.push(start + stap * g);
    var fout = [n + 1, n - 1, n + stap, n - stap].filter(function (x) { return x >= 0 && x !== n; });
    // bij terugtellen naar 0 valt er een fout antwoord af: dan aanvullen, zodat er altijd drie keuzes staan
    fout = schud(fout.filter(function (x, i2) { return fout.indexOf(x) === i2; })).concat([n + 2, n + 3]);
    fout = fout.filter(function (x, i2) { return fout.indexOf(x) === i2; }).slice(0, 2);
    return {
      soort: 'reeks',
      rij: getallen.map(function (x) { return '<span class="getal">' + x + '</span>'; }),
      opties: schud([n].concat(fout)).map(function (x) {
        return { html: '<span class="getal">' + x + '</span>', goed: x === n };
      })
    };
  }
  // Wat hoort er niet bij: drie figuren hebben dezelfde vorm of dezelfde kleur, een wijkt af.
  function maakNietBij() {
    var opVorm = Math.random() < 0.5;
    var vormen = schud(Object.keys(VORMEN)), kleuren = schud(Object.keys(KLEUREN)), figs = [];
    for (var i = 0; i < 3; i++) {
      figs.push(opVorm ? { vorm: vormen[0], kleur: kleuren[i], goed: false } : { vorm: vormen[i], kleur: kleuren[0], goed: false });
    }
    figs.push(opVorm ? { vorm: vormen[1], kleur: kleuren[3], goed: true } : { vorm: vormen[3], kleur: kleuren[1], goed: true });
    return { soort: 'nietbij', opties: schud(figs).map(function (f) { return { html: figuur(f), goed: f.goed }; }) };
  }

  // ---------- rondje ----------
  function maakRondje() {
    var gebruikt = {};
    var taal = [].concat(kiesWoorden(2, gebruikt), kiesDieren(2), kiesSpelling(2, gebruikt), kiesRijm(1, gebruikt));
    var tekort = Math.max(0, 7 - taal.length);   // te weinig letters aangevinkt: meer sommen
    var o = staat.onderdelen;
    var extra = [].concat(o.klok ? kiesKlok(1) : [], o.geld ? kiesGeld(1) : [], o.getallen ? kiesGetal(1) : [], o.lijn ? kiesLijn(1) : []);
    // acht rekenopgaven: altijd minstens drie sommen, de rest verdeeld over de andere onderdelen
    var nSplits = extra.length >= 3 ? 1 : 2, nHoeveel = extra.length >= 4 ? 0 : 1;
    var rekenen = schud([].concat(kiesSommen(8 - extra.length - nSplits - nHoeveel + tekort), kiesSplits(nSplits), kiesHoeveel(nHoeveel), extra));
    taal = schud(taal);
    var puzzels = schud([maakReeks(), maakReeks(), maakNietBij(), maakNietBij()]);
    var r = Math.ceil(rekenen.length / 2), t = Math.ceil(taal.length / 2);
    // afwisselen: rekenen, taal, rekenen, taal, puzzels en als afsluiter de memory
    return rekenen.slice(0, r).concat(taal.slice(0, t), rekenen.slice(r), taal.slice(t), puzzels, [{ soort: 'memory' }]);
  }
  function startRondje() {
    checkRekenNiveau();
    rondje = { rij: maakRondje(), nr: 0 };
    volgende();
  }
  function volgende() {
    if (!rondje) return;
    if (rondje.nr >= rondje.rij.length) return klaar();
    var stap = rondje.rij[rondje.nr];
    var schermen = {
      som: toonSom, splits: toonSplits, hoeveel: toonHoeveel, klok: toonKlok, klokkies: toonKlokKies,
      geldtel: toonGeldTel, geldbetaal: toonGeldBetaal, getaltik: toonGetalTik, getalkies: toonGetalKies,
      lijn: toonLijn, lijnkies: toonLijnKies, woord: toonWoord, spelling: toonSpelling, rijm: toonRijm,
      dier: toonDier, dierwoord: toonDier, reeks: toonReeks, nietbij: toonNietBij, memory: toonMemory
    };
    schermen[stap.soort](stap);
  }
  function verder(ms) {
    setTimeout(function () { if (rondje) { rondje.nr++; volgende(); } }, ms || 900);
  }
  function nogEens(stap) {
    // Fout gemaakt: dezelfde opgave komt drie stappen later terug, net zo lang tot hij in een keer goed gaat.
    // Alleen de eerste keer telt mee voor de voortgang.
    var keer = (stap.keer || 0) + 1;
    if (keer > MAX_HERHAAL) return;
    var kopie = {}; Object.keys(stap).forEach(function (k) { kopie[k] = stap[k]; });
    kopie.herhaling = true; kopie.keer = keer;
    var plek = Math.min(rondje.nr + 3, rondje.rij.length - 1);   // altijd voor de memory
    rondje.rij.splice(plek, 0, kopie);
  }
  function kop() {
    var pct = Math.round(100 * rondje.nr / rondje.rij.length);
    return '<header class="kop"><button class="stop" id="stop" aria-label="Stoppen">&#10005;</button>' +
      '<div class="balk"><div class="vulling" style="width:' + pct + '%"></div></div></header>';
  }
  function koppelStop() {
    $('#stop').onclick = function () { rondje = null; clearTimeout(spreekTimer); if (window.speechSynthesis) speechSynthesis.cancel(); thuis(); };
  }

  // ---------- telhulp: vingers tot 10, bolletjes tot 20 ----------
  var TEL = { a: '#1d7fd1', b: '#f77f00', weg: '#c9d3df', uit: '#ead9bd' };
  function telStanden(stap, aantal) {
    var st = [];
    for (var i = 0; i < aantal; i++) {
      if (stap.plus) st.push(i < stap.a ? 'a' : (i < stap.a + stap.b ? 'b' : 'uit'));
      else st.push(i < stap.a - stap.b ? 'a' : (i < stap.a ? 'weg' : 'uit'));
    }
    return st;
  }
  function hand(st, gespiegeld) {
    // st: pink, ringvinger, middelvinger, wijsvinger, duim
    var hoogte = [40, 54, 60, 52], uit = '';
    for (var i = 0; i < 4; i++) {
      var op = st[i] !== 'uit', h = op ? hoogte[i] : 12, x = 20 + i * 21;
      uit += '<rect x="' + x + '" y="' + (84 - h) + '" width="17" height="' + (h + 12) + '" rx="8.5" fill="' + TEL[st[i]] + '"/>';
      if (st[i] === 'weg') uit += '<path d="M' + (x - 2) + ' ' + (88 - h) + ' L' + (x + 19) + ' 78" stroke="#e63946" stroke-width="5" stroke-linecap="round"/>';
    }
    var duimOp = st[4] !== 'uit';
    uit += '<g transform="rotate(40 104 116)"><rect x="96" y="' + (duimOp ? 62 : 92) + '" width="17" height="' + (duimOp ? 58 : 28) + '" rx="8.5" fill="' + TEL[st[4]] + '"/>' +
      (st[4] === 'weg' ? '<path d="M94 68 L115 104" stroke="#e63946" stroke-width="5" stroke-linecap="round"/>' : '') + '</g>';
    uit += '<rect x="16" y="80" width="90" height="62" rx="22" fill="#f6d7a8" stroke="#d9b077" stroke-width="3"/>';
    return '<g transform="' + (gespiegeld ? 'translate(300,0) scale(-1,1)' : 'translate(0,0)') + '">' + uit + '</g>';
  }
  function metVingers(stap) { return (stap.plus ? stap.a + stap.b : stap.a) <= 10; }
  function telhulp(stap) {
    if (metVingers(stap)) {
      var st = telStanden(stap, 10);
      return '<svg viewBox="0 0 300 150" class="handen" role="img" aria-label="Vingers om te tellen">' +
        hand(st.slice(0, 5), false) + hand(st.slice(5).reverse(), true) + '</svg>';
    }
    var s = telStanden(stap, 20), uit = '';
    for (var i = 0; i < 20; i++) {
      var kolom = i % 10, x = 16 + kolom * 27 + (kolom >= 5 ? 14 : 0), y = 18 + Math.floor(i / 10) * 32;
      uit += '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + (s[i] === 'uit' ? '#fff' : TEL[s[i]]) + '" stroke="' + (s[i] === 'uit' ? '#d9cdb2' : 'none') + '" stroke-width="2.5"/>';
      if (s[i] === 'weg') uit += '<path d="M' + (x - 9) + ' ' + (y + 9) + ' L' + (x + 9) + ' ' + (y - 9) + '" stroke="#e63946" stroke-width="4" stroke-linecap="round"/>';
    }
    return '<svg viewBox="0 0 290 68" class="rek" role="img" aria-label="Bolletjes om te tellen">' + uit + '</svg>';
  }
  function telDingen(stap) { return metVingers(stap) ? 'vingers' : 'bolletjes'; }

  // ---------- scherm: een getal intikken (sommen, splitsen, hoeveel zie je) ----------
  // c: opgave (html met het antwoordvak #vak), zin, hulp (html of leeg), uitleg, eind, log, niveau, hulpAltijd
  function toonGetal(stap, c) {
    var toetsen = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button class="toets" data-t="' + n + '">' + n + '</button>'; }).join('');
    toon(kop() + '<main class="opgave somscherm"><div class="somlinks">' +
      '<div class="knoppen"><button class="luister" id="luister" aria-label="Luister">&#128266;</button>' +
      (c.hulp && !c.hulpAltijd ? '<button class="luister" id="hulp" aria-label="Hulp bij tellen">&#9995;</button>' : '') + '</div>' +
      c.opgave + (c.hulp ? '<div class="telhulp" id="telhulp">' + (c.hulpAltijd ? c.hulp : '') + '</div>' : '') + '</div>' +
      '<div class="toetsen">' + toetsen +
      '<button class="toets wis" data-t="wis" aria-label="Wissen">&#9003;</button><button class="toets" data-t="0">0</button><button class="toets ok" data-t="ok" aria-label="Klaar">&#10003;</button></div>' +
      '</main>');
    koppelStop();
    var invoer = '', begin = Date.now(), pogingen = 0, klaarMet = false, hulpGebruikt = false;
    var vak = $('#vak');
    function toonHulp() { if (!c.hulp || c.hulpAltijd) return; $('#telhulp').innerHTML = c.hulp; $('#hulp').classList.add('aan'); }
    $('#luister').onclick = function () { spreek(c.zin); };
    if ($('#hulp')) $('#hulp').onclick = function () {
      if (klaarMet) return;
      if (pogingen === 0) hulpGebruikt = true;
      toonHulp(); spreek(c.uitleg);
    };
    spreek(c.zin);
    $$('.toets').forEach(function (knop) {
      knop.onclick = function () {
        if (klaarMet) return;
        var t = knop.getAttribute('data-t');
        if (t === 'wis') invoer = invoer.slice(0, -1);
        else if (t === 'ok') { if (invoer !== '') controleer(); return; }
        else if (invoer.length < (c.lengte || 2)) invoer += t;
        vak.textContent = invoer; vak.className = 'vak';
      };
    });
    function controleer() {
      var goed = +invoer === stap.antwoord, gegeven = invoer;
      pogingen++;
      if (pogingen === 1) {
        if (!stap.herhaling) boek(c.log || 'rekenen', stap.sleutel, goed, Date.now() - begin, c.niveau, hulpGebruikt);
        if (!goed) nogEens(stap);
      }
      piep(goed);
      if (goed) { klaarMet = true; vak.className = 'vak goed'; verder(); }
      else if (pogingen < 2) {
        // Eerste fout: uitleg, daarna mag ze het nog een keer proberen.
        vak.className = 'vak fout'; invoer = '';
        toonHulp();
        spreek(gegeven + ' is niet goed. ' + c.uitleg);
        setTimeout(function () { if (!klaarMet && invoer === '') { vak.textContent = ''; vak.className = 'vak'; } }, 900);
      } else {
        klaarMet = true; vak.textContent = stap.antwoord; vak.className = 'vak toon';
        toonHulp();
        spreek(c.eind);
        verder(4000);
      }
    }
  }
  function toonSom(stap) {
    var zin = stap.a + (stap.plus ? ' plus ' : ' min ') + stap.b;
    var uitleg = stap.plus
      ? 'Kijk goed. ' + zin + '. Tel alle ' + telDingen(stap) + '.'
      : 'Kijk goed. ' + zin + (stap.b === 1 ? '. Er gaat er 1 weg. Tel de ' : '. Er gaan er ' + stap.b + ' weg. Tel de ') + telDingen(stap) + ' die over zijn.';
    toonGetal(stap, {
      opgave: '<div class="som"><span>' + stap.a + '</span><span>' + (stap.plus ? '+' : '&minus;') + '</span><span>' + stap.b + '</span><span>=</span><span class="vak" id="vak"></span></div>',
      zin: zin, hulp: telhulp(stap), uitleg: uitleg, eind: zin + ' is ' + stap.antwoord + '.', niveau: stap.niveau
    });
  }
  function toonSplits(stap) {
    var bekend = '<span class="deel">' + stap.deel + '</span>', leeg = '<span class="vak" id="vak"></span>';
    var zin = stap.totaal + ' is ' + stap.deel + ' en hoeveel?';
    toonGetal(stap, {
      opgave: '<div class="splits"><span class="geheel">' + stap.totaal + '</span>' +
        '<svg viewBox="0 0 120 34" class="takken"><path d="M60 2 L22 32 M60 2 L98 32" /></svg>' +
        '<div class="delen">' + (stap.links ? leeg + bekend : bekend + leeg) + '</div></div>',
      zin: zin, hulp: telhulp({ plus: true, a: stap.deel, b: stap.antwoord }),
      uitleg: 'Kijk goed. Je ziet ' + stap.totaal + ' vingers. ' + stap.deel + ' zijn blauw. Tel de oranje vingers.',
      eind: stap.totaal + ' is ' + stap.deel + ' en ' + stap.antwoord + '.'
    });
  }
  function toonHoeveel(stap) {
    var dingen = stap.n <= 10 ? 'vingers' : 'bolletjes';
    toonGetal(stap, {
      opgave: '<div class="som klein"><span class="vak" id="vak"></span></div>',
      zin: 'Hoeveel ' + dingen + ' zie je?', hulp: telhulp({ plus: true, a: stap.n, b: 0 }), hulpAltijd: true,
      uitleg: 'Tel nog eens rustig.', eind: 'Het zijn er ' + stap.n + '.'
    });
  }

  // ---------- schermen: klok en geld ----------
  function toonKlok(stap) {
    toonGetal(stap, {
      opgave: '<div class="klokopgave">' + klok(stap.uur) + '<div class="som klein"><span class="vak" id="vak"></span><span>uur</span></div></div>',
      zin: 'Hoe laat is het?',
      uitleg: 'Kijk naar de korte rode wijzer. Die wijst het uur aan.',
      eind: 'Het is ' + stap.uur + ' uur.'
    });
  }
  function toonKlokKies(stap) {
    toonKeuze(stap, {
      boven: stap.digitaal ? '<div class="kernwoord">' + stap.uur + ':00</div>' : '',
      opties: stap.opties.map(function (u) { return { html: klok(u), goed: u === stap.uur }; }),
      rij: 'keuzes', knop: 'keuze groot', log: 'rekenen',
      zin: stap.digitaal ? 'Welke klok hoort bij deze tijd?' : 'Welke klok staat op ' + stap.uur + ' uur?',
      foutZin: 'Kijk naar de korte rode wijzer.',
      goedZin: 'Het is ' + stap.uur + ' uur.'
    });
  }
  function toonGeldTel(stap) {
    toonGetal(stap, {
      opgave: '<div class="geld">' + stap.stukken.map(geldstuk).join('') + '</div>' +
        '<div class="som klein"><span>&#8364;</span><span class="vak" id="vak"></span></div>',
      zin: 'Hoeveel euro is dit?',
      uitleg: 'Tel het geld. Begin bij het grootste getal.',
      eind: 'Het is ' + stap.bedrag + ' euro.'
    });
  }
  // Betalen: het kind legt zelf munten en biljetten neer tot het bedrag klopt.
  function toonGeldBetaal(stap) {
    var soorten = GELD.filter(function (w) { return w <= geldMax(); });
    toon(kop() + '<main class="opgave">' +
      '<button class="luister" id="luister" aria-label="Luister">&#128266;</button>' +
      '<div class="kernwoord">&#8364; ' + stap.bedrag + '</div>' +
      '<div class="bakje" id="bakje"></div>' +
      '<div class="geldrij">' + soorten.map(function (w) { return '<button class="geldknop" data-w="' + w + '" aria-label="' + w + ' euro">' + geldstuk(w) + '</button>'; }).join('') +
      '<button class="toets ok geldklaar" id="klaar" aria-label="Klaar">&#10003;</button></div>' +
      '</main>');
    koppelStop();
    var gelegd = [], begin = Date.now(), pogingen = 0, klaarMet = false;
    var zin = 'Betaal ' + stap.bedrag + ' euro.';
    function teken(klasse) {
      $('#bakje').className = 'bakje' + (klasse ? ' ' + klasse : '');
      $('#bakje').innerHTML = gelegd.map(function (w, i) { return '<button class="gelegd" data-i="' + i + '" aria-label="' + w + ' euro weghalen">' + geldstuk(w) + '</button>'; }).join('');
      $$('.gelegd').forEach(function (knop) {
        knop.onclick = function () { if (klaarMet) return; gelegd.splice(+knop.getAttribute('data-i'), 1); teken(); };
      });
    }
    teken();
    $('#luister').onclick = function () { spreek(zin); };
    spreek(zin);
    $$('.geldknop').forEach(function (knop) {
      knop.onclick = function () { if (klaarMet || gelegd.length >= 10) return; gelegd.push(+knop.getAttribute('data-w')); teken(); };
    });
    $('#klaar').onclick = function () {
      if (klaarMet || !gelegd.length) return;
      var som = geldSom(gelegd), goed = som === stap.bedrag;
      pogingen++;
      if (pogingen === 1) {
        if (!stap.herhaling) boek('rekenen', stap.sleutel, goed, Date.now() - begin);
        if (!goed) nogEens(stap);
      }
      piep(goed);
      if (goed) { klaarMet = true; teken('goed'); verder(1200); }
      else if (pogingen < 2) {
        // Eerste fout: zeggen hoeveel er ligt en hoeveel het moet zijn. Het geld blijft liggen om aan te passen.
        teken('fout');
        spreek('Je hebt ' + som + ' euro. Het moet ' + stap.bedrag + ' euro zijn. Probeer het nog eens.');
      } else {
        klaarMet = true; gelegd = geldGretig(stap.bedrag); teken('toon');
        spreek('Zo betaal je ' + stap.bedrag + ' euro.');
        verder(3500);
      }
    };
  }

  // ---------- schermen: getallen tot 100 en de getallenlijn ----------
  function toonGetalTik(stap) {
    toonGetal(stap, {
      opgave: '<div class="som klein"><span class="vak breed" id="vak"></span></div>',
      zin: 'Tik het getal: ' + stap.n, lengte: 3,
      uitleg: 'Luister goed. ' + stap.n + '.', eind: 'Dit is ' + stap.n + '.'
    });
  }
  function toonGetalKies(stap) {
    toonKeuze(stap, {
      opties: stap.opties.map(function (x) { return { html: String(x), goed: x === stap.n }; }),
      rij: 'woorden', knop: 'woord', groot: true, log: 'rekenen',
      zin: 'Tik op het getal: ' + stap.n, luister: String(stap.n), foutZin: 'Luister goed. ' + stap.n + '.', goedZin: ''
    });
  }
  function toonLijn(stap) {
    toonGetal(stap, {
      opgave: getallenlijn(stap.max, stap.n) + '<div class="som klein"><span class="vak" id="vak"></span></div>',
      zin: 'Bij welk getal staat de pijl?',
      uitleg: 'Zoek een getal dat je ziet staan. Tel dan de streepjes tot de pijl.',
      eind: 'De pijl staat bij ' + stap.n + '.'
    });
  }
  function toonLijnKies(stap) {
    var opties = [];
    for (var i = 0; i <= stap.max; i++) {
      var vast = i % 5 === 0;
      opties.push({ nr: i, html: '<span>' + (vast ? i : '') + '</span>', goed: i === stap.n, uit: vast, klasse: vast ? 'vast' : '' });
    }
    toonKeuze(stap, {
      boven: '<div class="kernwoord">' + stap.n + '</div>',
      opties: opties, rij: 'lijn' + (stap.max > 10 ? ' lang' : ''), knop: 'punt', log: 'rekenen',
      zin: 'Waar staat ' + stap.n + '? Tik op het goede bolletje.', luister: 'Waar staat ' + stap.n + '?',
      foutZin: 'Zoek een getal dat je ziet staan. Tel dan de bolletjes.',
      goedZin: 'Hier staat ' + stap.n + '.',
      bijGoed: function (o) { $('.punt[data-i="' + o.nr + '"] span').textContent = o.nr; }
    });
  }

  // ---------- scherm: een van de antwoorden aantikken ----------
  // c: boven (html), opties [{html, goed}], rij (klasse van de rij), knop (klasse van de knoppen), zin, luister,
  //    foutZin, goedZin, log, groot (grote luisterknop), bijGoed (functie met het goede antwoord)
  //    een optie met uit: true staat er wel, maar is niet aan te tikken
  function toonKeuze(stap, c) {
    toon(kop() + '<main class="opgave">' +
      '<button class="luister' + (c.groot ? ' groot' : '') + '" id="luister" aria-label="Luister">&#128266;</button>' +
      (c.boven || '') +
      '<div class="' + c.rij + '">' + c.opties.map(function (o, i) { return '<button class="' + c.knop + (o.klasse ? ' ' + o.klasse : '') + '" data-i="' + i + '"' + (o.uit ? ' disabled' : '') + '>' + o.html + '</button>'; }).join('') + '</div>' +
      '</main>');
    koppelStop();
    var begin = Date.now(), pogingen = 0, klaarMet = false;
    $('#luister').onclick = function () { spreek(c.luister || c.zin); };
    spreek(c.zin);
    var knoppen = $$('.' + c.knop.split(' ')[0]);
    knoppen.forEach(function (knop) {
      knop.onclick = function () {
        if (klaarMet || knop.disabled) return;
        var optie = c.opties[+knop.getAttribute('data-i')];
        pogingen++;
        if (pogingen === 1) {
          if (!stap.herhaling) boek(c.log, stap.sleutel, optie.goed, Date.now() - begin);
          if (!optie.goed) nogEens(stap);
        }
        piep(optie.goed);
        if (optie.goed) {
          klaarMet = true; knop.classList.add('goed');
          if (c.bijGoed) c.bijGoed(optie);
          if (c.goedZin) spreek(c.goedZin);
          verder(c.goedZin ? 1800 : 1000);
        } else {
          knop.classList.add('fout'); knop.disabled = true;
          if (pogingen >= 2) {
            // Twee keer fout: het goede antwoord laten zien en zeggen.
            klaarMet = true;
            knoppen.forEach(function (k) {
              var o = c.opties[+k.getAttribute('data-i')];
              if (o.goed) { k.classList.add('toon'); if (c.bijGoed) c.bijGoed(o); }
            });
            spreek(c.goedZin || c.luister || '');
            verder(2800);
          } else if (c.foutZin) { setTimeout(function () { spreek(c.foutZin); }, 400); }
        }
      };
    });
  }
  function woordKnoppen(woorden, doel) {
    return woorden.map(function (w) { return { html: w, goed: w === doel }; });
  }
  function toonWoord(stap) {
    toonKeuze(stap, {
      opties: woordKnoppen(stap.opties, stap.doel), rij: 'woorden', knop: 'woord', groot: true, log: 'woorden',
      zin: 'Tik op: ' + stap.doel, luister: stap.doel, foutZin: stap.doel, goedZin: ''
    });
  }
  function toonRijm(stap) {
    toonKeuze(stap, {
      boven: '<div class="kernwoord">' + stap.doel + '</div>',
      opties: woordKnoppen(stap.opties, stap.maatje), rij: 'woorden drie', knop: 'woord', log: 'woorden',
      zin: 'Wat rijmt op ' + stap.doel + '?', foutZin: 'Luister goed. ' + stap.doel + '.',
      goedZin: stap.doel + ', ' + stap.maatje + '. Dat rijmt.'
    });
  }
  function toonDier(stap) {
    var metPlaatje = stap.soort === 'dier';
    toonKeuze(stap, {
      // plaatje zien en het woord zoeken, of het woord lezen en het plaatje zoeken
      boven: metPlaatje ? '<div class="dierplaat">' + stap.plaatje + '</div>' : '<div class="kernwoord">' + stap.doel + '</div>',
      opties: stap.opties.map(function (o) {
        return { html: metPlaatje ? o.naam : '<span class="dier">' + o.plaatje + '</span>', goed: o.naam === stap.doel };
      }),
      rij: metPlaatje ? 'woorden' : 'keuzes', knop: metPlaatje ? 'woord' : 'keuze', log: 'woorden',
      zin: metPlaatje ? 'Welk dier is dit?' : 'Lees het woord. Welk dier is het?',
      goedZin: 'Dit is een ' + stap.doel + '.'
    });
  }
  function toonReeks(stap) {
    toonKeuze(stap, {
      boven: '<div class="reeks">' + stap.rij.map(function (h) { return '<div class="tegel">' + h + '</div>'; }).join('') + '<div class="tegel vraag">?</div></div>',
      opties: stap.opties, rij: 'keuzes', knop: 'keuze', log: 'reeksen', zin: 'Wat komt hierna?',
      bijGoed: function (o) { $('.vraag').innerHTML = o.html; $('.vraag').classList.add('ingevuld'); }
    });
  }
  function toonNietBij(stap) {
    toonKeuze(stap, { opties: stap.opties, rij: 'keuzes', knop: 'keuze', log: 'reeksen', zin: 'Welke hoort er niet bij?' });
  }

  // ---------- scherm: spelling met lettertegels ----------
  function toonSpelling(stap) {
    toon(kop() + '<main class="opgave">' +
      '<button class="luister groot" id="luister" aria-label="Luister">&#128266;</button>' +
      '<div class="vakjes">' + stap.klanken.map(function () { return '<span class="vakje"></span>'; }).join('') + '</div>' +
      '<div class="lettertegels">' + stap.tegels.map(function (k, i) { return '<button class="lettertegel" data-i="' + i + '">' + k + '</button>'; }).join('') +
      '<button class="lettertegel wis" id="terug" aria-label="Wissen">&#9003;</button></div>' +
      '</main>');
    koppelStop();
    var gelegd = [], begin = Date.now(), pogingen = 0, klaarMet = false, bezig = false;
    var vakjes = $$('.vakje'), tegels = $$('.lettertegel[data-i]');
    function teken(klasse) {
      vakjes.forEach(function (v, i) {
        v.textContent = gelegd[i] === undefined ? '' : stap.tegels[gelegd[i]];
        v.className = 'vakje' + (klasse ? ' ' + klasse : '');
      });
      tegels.forEach(function (t) { t.disabled = gelegd.indexOf(+t.getAttribute('data-i')) >= 0; });
    }
    $('#luister').onclick = function () { spreek(stap.doel); };
    spreek('Maak het woord: ' + stap.doel);
    $('#terug').onclick = function () { if (klaarMet || bezig) return; gelegd.pop(); teken(); };
    tegels.forEach(function (tegel) {
      tegel.onclick = function () {
        if (klaarMet || bezig || gelegd.length >= stap.klanken.length) return;
        gelegd.push(+tegel.getAttribute('data-i')); teken();
        if (gelegd.length === stap.klanken.length) controleer();
      };
    });
    function controleer() {
      var goed = gelegd.map(function (i) { return stap.tegels[i]; }).join('') === stap.doel;
      pogingen++;
      if (pogingen === 1) {
        if (!stap.herhaling) boek('spelling', stap.sleutel, goed, Date.now() - begin);
        if (!goed) nogEens(stap);
      }
      piep(goed);
      if (goed) { klaarMet = true; teken('goed'); verder(1100); }
      else if (pogingen < 2) {
        bezig = true; teken('fout');
        spreek('Dat is niet goed. Luister goed. ' + stap.doel + '.');
        setTimeout(function () { gelegd = []; bezig = false; if (!klaarMet) teken(); }, 1000);
      } else {
        // Twee keer fout: het goede woord laten zien.
        klaarMet = true;
        vakjes.forEach(function (v, i) { v.textContent = stap.klanken[i]; v.className = 'vakje toon'; });
        spreek(stap.doel);
        verder(3000);
      }
    }
  }

  // ---------- scherm: memory ----------
  function toonMemory() {
    var kaarten = [];
    losseFiguren(6).forEach(function (f, i) { kaarten.push({ id: i, f: f }); kaarten.push({ id: i, f: f }); });
    kaarten = schud(kaarten);
    toon(kop() + '<main class="opgave">' +
      '<div class="memory">' + kaarten.map(function (k, i) {
        return '<button class="kaart" data-i="' + i + '"><span class="voor">' + figuur(k.f) + '</span></button>';
      }).join('') + '</div></main>');
    koppelStop();
    spreek('Zoek er twee die hetzelfde zijn.');
    var open = [], gevonden = 0, wacht = false;
    $$('.kaart').forEach(function (knop) {
      knop.onclick = function () {
        if (wacht || knop.classList.contains('open')) return;
        knop.classList.add('open');
        open.push(knop);
        if (open.length < 2) return;
        var a = kaarten[+open[0].getAttribute('data-i')], b = kaarten[+open[1].getAttribute('data-i')];
        if (a.id === b.id) {
          piep(true);
          open.forEach(function (k) { k.classList.add('klaar'); });
          open = []; gevonden++;
          if (gevonden === 6) verder(1000);
        } else {
          wacht = true;
          setTimeout(function () {
            open.forEach(function (k) { k.classList.remove('open'); });
            open = []; wacht = false;
          }, 1000);
        }
      };
    });
  }

  function klaar() {
    rondje = null;
    staat.dagen[vandaag()] = (staat.dagen[vandaag()] || 0) + 1;
    bewaar();
    checkRekenNiveau();
    toon('<main class="klaar"><div class="grootster">' + ster(true) + '</div><h1>Klaar!</h1>' +
      '<button class="start klein" id="thuis" aria-label="Verder">&#10003;</button></main>');
    piep(true);
    spreek('Goed gedaan! Je rondje is klaar.');
    $('#thuis').onclick = thuis;
  }

  // ---------- beginscherm ----------
  function ster(vol) {
    return '<svg viewBox="0 0 100 100" class="ster' + (vol ? ' vol' : '') + '"><path d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z"/></svg>';
  }
  function weekRij() {
    var d = new Date(), dagNr = (d.getDay() + 6) % 7, namen = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'], uit = '';
    for (var i = 0; i < 7; i++) {
      var dag = new Date(d); dag.setDate(d.getDate() - dagNr + i);
      uit += '<div class="dag' + (i === dagNr ? ' nu' : '') + '">' + ster(!!staat.dagen[datum(dag)]) + '<span>' + namen[i] + '</span></div>';
    }
    return uit;
  }
  function thuis() {
    toon('<main class="thuis"><button class="ouders" id="ouders">Ouders</button>' +
      '<h1>Leerrondje</h1><div class="week">' + weekRij() + '</div>' +
      '<button class="start" id="start" aria-label="Start">&#9654;</button></main>');
    $('#start').onclick = startRondje;
    $('#ouders').onclick = poort;
  }

  // ---------- ouderdeel ----------
  function poort() {
    var a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
    toon('<main class="ouder"><h2>Voor ouders</h2><p>Hoeveel is ' + a + ' &times; ' + b + '?</p>' +
      '<input id="antw" type="number" inputmode="numeric" autocomplete="off">' +
      '<div class="rij"><button id="terug">Terug</button><button id="door" class="hoofd">Verder</button></div></main>');
    $('#terug').onclick = thuis;
    function probeer() { if (+$('#antw').value === a * b) ouderScherm(); else poort(); }
    $('#door').onclick = probeer;
    $('#antw').onkeydown = function (e) { if (e.key === 'Enter') probeer(); };
    $('#antw').focus();
  }
  function telling(soort, dagen) {
    var vanaf = plusDagen(-dagen + 1);
    var r = staat.log.filter(function (l) { return l.o === soort && l.d >= vanaf; });
    return {
      totaal: r.length, goed: r.filter(function (l) { return l.g; }).length,
      snel: r.filter(function (l) { return l.s; }).length, hulp: r.filter(function (l) { return l.h; }).length
    };
  }
  function naamVan(sleutel) {
    var d = sleutel.split(':'), rest = sleutel.slice(d[0].length + 1);
    if (d[0] === 'r') return rest.replace('-', ' \u2212 ').replace('+', ' + ');
    if (d[0] === 's') return d[1] + ' = ' + d[2] + ' + ?';
    if (d[0] === 'k') return rest + ' uur (klok)';
    if (d[0] === 'g') return rest + ' euro (geld)';
    if (d[0] === 'n') return rest + ' (getal lezen)';
    if (d[0] === 'l') return rest + ' (getallenlijn)';
    if (d[0] === 'sp') return rest + ' (spelling)';
    if (d[0] === 'd') return rest + ' (dier)';
    if (d[0] === 'rj') return rest + ' (rijmen)';
    return rest;
  }
  function ouderScherm() {
    var bekend = bekendeWoorden().length;
    var lijst = stemmen();
    var dagen7 = 0;
    for (var i = 0; i < 7; i++) if (staat.dagen[plusDagen(-i)]) dagen7++;
    var regels = [['rekenen', 'Rekenen'], ['woorden', 'Lezen en taal'], ['spelling', 'Spelling'], ['reeksen', 'Puzzels']].map(function (s) {
      var t = telling(s[0], 7);
      return '<tr><td>' + s[1] + '</td><td>' + (t.totaal ? t.goed + ' van ' + t.totaal + ' goed' : 'nog niet geoefend') + '</td><td>' +
        [t.snel ? t.snel + ' keer snel en fout (mogelijk gegokt)' : '', t.hulp ? t.hulp + ' keer met de telhulp' : ''].filter(Boolean).join(', ') + '</td></tr>';
    }).join('');
    var lastig = Object.keys(staat.items).filter(function (k) { return staat.items[k].fout >= 2 && staat.items[k].vak <= 2; })
      .sort(function (x, y) { return staat.items[y].fout - staat.items[x].fout; }).slice(0, 14)
      .map(function (k) { return '<span class="lastig">' + naamVan(k) + '</span>'; }).join('');
    function keuzes(lijstje, gekozen) {
      return lijstje.map(function (n, nr) {
        return '<option value="' + (nr + 1) + '"' + (gekozen === nr + 1 ? ' selected' : '') + '>' + n + '</option>';
      }).join('');
    }
    toon('<main class="ouder">' +
      '<div class="rij"><h2>Voor ouders</h2><button id="terug" class="hoofd">Klaar</button></div>' +

      '<section><h3>Letters die ze kent</h3><p>Vink aan wat op school behandeld is. De app gebruikt alleen woorden met deze letters. Nu ' +
      '<b id="aantal">' + bekend + '</b> van de ' + WOORDEN.length + ' woorden en ' + bekendeDieren().length + ' van de ' + DIEREN.length + ' dieren beschikbaar.</p>' +
      '<div class="letters">' + ALLE_KLANKEN.map(function (k) {
        return '<button class="letter' + (staat.letters[k] ? ' aan' : '') + '" data-k="' + k + '">' + k + '</button>';
      }).join('') + '</div>' +
      '<div class="rij links"><button id="allesaan">Alles aan</button><button id="allesuit">Alles uit</button></div>' +
      (bekend < 4 ? '<p class="let">Minder dan 4 woorden beschikbaar. Het rondje bevat dan vooral sommen en puzzels.</p>' : '') +
      '<label class="vink">Dieren <select id="dieren">' +
      keuzes(['Alleen korte woorden, zoals kat en muis', 'Ook woorden als hond en slang', 'Ook lange woorden, zoals olifant'], staat.dierNiveau) +
      '</select></label></section>' +

      '<section><h3>Rekenen</h3><label>Niveau <select id="niveau">' +
      keuzes(['Tot 5', 'Tot 10', 'Tot 20, niet over het tiental', 'Tot 20, over het tiental'], staat.rekenNiveau) + '</select></label>' +
      '<label class="vink"><input type="checkbox" id="auto"' + (staat.rekenAuto ? ' checked' : '') + '> Vanzelf een niveau omhoog bij 17 van de laatste 20 goed</label>' +
      '<label class="vink"><input type="checkbox" id="metklok"' + (staat.onderdelen.klok ? ' checked' : '') + '> Klok met hele uren</label>' +
      '<label class="vink"><input type="checkbox" id="metgeld"' + (staat.onderdelen.geld ? ' checked' : '') + '> Geld (munten van 1 en 2 euro, biljetten van 5 en 10 euro)</label>' +
      '<label class="vink"><input type="checkbox" id="metgetallen"' + (staat.onderdelen.getallen ? ' checked' : '') + '> Getallen lezen (tot 20 op het eerste niveau, tot 50 op het tweede, daarna tot 100)</label>' +
      '<label class="vink"><input type="checkbox" id="metlijn"' + (staat.onderdelen.lijn ? ' checked' : '') + '> Getallenlijn (tot 10 op het eerste niveau, daarna tot 20)</label></section>' +

      '<section><h3>Stem</h3>' + (lijst.length ?
        '<label>Stem <select id="stem">' + lijst.map(function (v) {
          return '<option' + (v.name === staat.stem ? ' selected' : '') + '>' + v.name + '</option>';
        }).join('') + '</select></label> <label>Tempo <select id="tempo">' +
        [[0.55, 'Heel rustig'], [0.7, 'Rustig'], [0.85, 'Normaal'], [1, 'Vlot']].map(function (t) {
          return '<option value="' + t[0] + '"' + ((staat.tempo || 0.7) === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select></label> <button id="test">Test</button>' :
        '<p class="let">Dit apparaat heeft geen Nederlandse stem. De woordopdrachten werken dan niet. Installeer een Nederlandse stem in de instellingen van het apparaat.</p>') +
      '</section>' +

      '<section><h3>Voortgang, laatste 7 dagen</h3><p>' + dagen7 + ' van de 7 dagen geoefend.</p>' +
      '<table>' + regels + '</table>' +
      (lastig ? '<p>Nog lastig:</p><div class="lastigen">' + lastig + '</div>' : '') + '</section>' +

      '<section><h3>Opnieuw beginnen</h3><button id="wis" class="gevaar">Alle voortgang wissen</button></section>' +
      '</main>');

    $('#terug').onclick = thuis;
    $$('.letter').forEach(function (knop) {
      knop.onclick = function () {
        var k = knop.getAttribute('data-k');
        staat.letters[k] = !staat.letters[k]; bewaar(); ouderScherm();
      };
    });
    $('#allesaan').onclick = function () { ALLE_KLANKEN.forEach(function (k) { staat.letters[k] = true; }); bewaar(); ouderScherm(); };
    $('#allesuit').onclick = function () { ALLE_KLANKEN.forEach(function (k) { staat.letters[k] = false; }); bewaar(); ouderScherm(); };
    $('#dieren').onchange = function () { staat.dierNiveau = +this.value; bewaar(); ouderScherm(); };
    $('#niveau').onchange = function () { staat.rekenNiveau = +this.value; bewaar(); };
    $('#auto').onchange = function () { staat.rekenAuto = this.checked; bewaar(); };
    $('#metklok').onchange = function () { staat.onderdelen.klok = this.checked; bewaar(); };
    $('#metgeld').onchange = function () { staat.onderdelen.geld = this.checked; bewaar(); };
    $('#metgetallen').onchange = function () { staat.onderdelen.getallen = this.checked; bewaar(); };
    $('#metlijn').onchange = function () { staat.onderdelen.lijn = this.checked; bewaar(); };
    if ($('#stem')) {
      $('#stem').onchange = function () { staat.stem = this.value; bewaar(); };
      $('#tempo').onchange = function () { staat.tempo = +this.value; bewaar(); };
      $('#test').onclick = function () { staat.stem = $('#stem').value; bewaar(); spreek('Tik op: maan. 3 plus 4. 5 min 2.'); };
    }
    var zeker = false;
    $('#wis').onclick = function () {
      if (!zeker) { zeker = true; this.textContent = 'Zeker weten? Tik nog een keer'; return; }
      var oud = staat;
      staat = standaard();
      ['letters', 'stem', 'tempo', 'dierNiveau', 'onderdelen'].forEach(function (k) { staat[k] = oud[k]; });
      bewaar(); ouderScherm();
    };
  }

  // ---------- start ----------
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  window.LEERRONDJE = {
    telhulp: telhulp, sommen: sommen, klanken: klanken, bekendeWoorden: bekendeWoorden, buren: buren, rijmdeel: rijmdeel,
    maakReeks: maakReeks, maakNietBij: maakNietBij, maakRondje: maakRondje, klok: klok, geldstuk: geldstuk, geldLos: geldLos, geldGretig: geldGretig, getalBuren: getalBuren, getallenlijn: getallenlijn,
    staat: function () { return staat; }, rondje: function () { return rondje; }
  };
  thuis();
})();
