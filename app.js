// Leerrondje - oefenapp groep 3. Alles draait op het apparaat zelf; er gaat niets naar buiten.
(function () {
  'use strict';

  var OPSLAG = 'leerrondje-v1';
  var INTERVAL = [0, 1, 3, 7, 14, 30];          // dagen tot de volgende herhaling per vakje
  var AANTAL = { som: 8, woord: 6, reeks: 4 };   // opbouw van een rondje, daarna memory
  var SNEL_MS = 1500;                            // sneller fout dan dit telt als mogelijk gegokt

  var app = document.getElementById('app');
  var staat = laad();
  var rondje = null;

  // ---------- opslag ----------
  function standaard() {
    var letters = {};
    ALLE_KLANKEN.forEach(function (k) { letters[k] = true; });
    return { letters: letters, rekenNiveau: 1, rekenAuto: true, items: {}, log: [], dagen: {}, stem: '', tempo: 0.7 };
  }
  function laad() {
    try {
      var s = JSON.parse(localStorage.getItem(OPSLAG));
      if (s && s.letters && s.items) {
        var d = standaard();
        Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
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
  function spreek(tekst) {
    if (!window.speechSynthesis) return;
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
  var spreekTimer = null, laatsteZin = null;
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
  function aanDeBeurt(voorvoegsel) {
    var nu = vandaag();
    return Object.keys(staat.items).filter(function (k) {
      return k.indexOf(voorvoegsel) === 0 && staat.items[k].op <= nu;
    });
  }

  // ---------- rekenen ----------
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
  function kiesSommen(aantal) {
    var gekozen = [];
    var terug = schud(aanDeBeurt('r:')).slice(0, Math.ceil(aantal / 2)).map(function (k) { return k.slice(2); });
    gekozen = gekozen.concat(terug);
    var alle = schud(sommen(staat.rekenNiveau));
    var nieuw = alle.filter(function (s) { return !staat.items['r:' + s]; });
    var rest = nieuw.concat(alle);
    for (var i = 0; i < rest.length && gekozen.length < aantal; i++) {
      if (gekozen.indexOf(rest[i]) < 0) gekozen.push(rest[i]);
    }
    return schud(gekozen).map(function (s) {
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

  function bekendeWoorden() {
    return WOORDEN.filter(function (w) {
      return WOORD_KLANKEN[w].every(function (k) { return staat.letters[k]; });
    });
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
  function kiesWoorden(aantal) {
    var bekend = bekendeWoorden();
    if (bekend.length < 4) return [];
    var doelen = schud(aanDeBeurt('w:').map(function (k) { return k.slice(2); })
      .filter(function (w) { return bekend.indexOf(w) >= 0; })).slice(0, Math.ceil(aantal / 2));
    var nieuw = schud(bekend.filter(function (w) { return !staat.items['w:' + w]; }));
    var rest = nieuw.concat(schud(bekend));
    for (var i = 0; i < rest.length && doelen.length < aantal; i++) {
      if (doelen.indexOf(rest[i]) < 0) doelen.push(rest[i]);
    }
    return schud(doelen).map(function (doel) {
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

  // ---------- reeksen ----------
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
    var grens = staat.rekenNiveau <= 1 ? 10 : 20;
    var stap = kies(grens === 10 ? [1, 1, -1, 2] : [1, -1, 2, 2, -2, 5]);
    var start, getallen = [], n;
    do {
      start = Math.floor(Math.random() * (grens + 1));
      n = start + stap * 4;
    } while (n < 0 || n > (stap === 5 ? 50 : grens) || start < 0);
    for (var g = 0; g < 4; g++) getallen.push(start + stap * g);
    var fout = [n + 1, n - 1, n + stap, n - stap].filter(function (x) { return x >= 0 && x !== n; });
    fout = schud(fout.filter(function (x, i2) { return fout.indexOf(x) === i2; })).slice(0, 2);
    return {
      soort: 'reeks',
      rij: getallen.map(function (x) { return '<span class="getal">' + x + '</span>'; }),
      opties: schud([n].concat(fout)).map(function (x) {
        return { html: '<span class="getal">' + x + '</span>', goed: x === n };
      })
    };
  }

  // ---------- rondje ----------
  function startRondje() {
    checkRekenNiveau();
    var woorden = kiesWoorden(AANTAL.woord);
    var extraSommen = woorden.length ? 0 : AANTAL.woord;   // te weinig letters aangevinkt: meer sommen
    var rij = kiesSommen(AANTAL.som + extraSommen).concat(woorden);
    for (var i = 0; i < AANTAL.reeks; i++) rij.push(maakReeks());
    rij.push({ soort: 'memory' });
    rondje = { rij: rij, nr: 0 };
    volgende();
  }
  function volgende() {
    if (!rondje) return;
    if (rondje.nr >= rondje.rij.length) return klaar();
    var stap = rondje.rij[rondje.nr];
    if (stap.soort === 'som') toonSom(stap);
    else if (stap.soort === 'woord') toonWoord(stap);
    else if (stap.soort === 'reeks') toonReeks(stap);
    else toonMemory();
  }
  function verder(ms) {
    setTimeout(function () { if (rondje) { rondje.nr++; volgende(); } }, ms || 900);
  }
  function nogEens(stap) {
    // Fout gemaakt: dezelfde opgave komt drie stappen later nog een keer, zonder opnieuw te tellen.
    var kopie = {}; Object.keys(stap).forEach(function (k) { kopie[k] = stap[k]; });
    kopie.herhaling = true;
    var plek = Math.min(rondje.nr + 3, rondje.rij.length - 1);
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
  function telhulp(stap) {
    var grootste = stap.plus ? stap.a + stap.b : stap.a;
    if (grootste <= 10) {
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
  function telUitleg(stap) {
    var dingen = (stap.plus ? stap.a + stap.b : stap.a) <= 10 ? 'vingers' : 'bolletjes';
    return stap.plus
      ? 'Kijk goed. ' + stap.a + ' plus ' + stap.b + '. Tel alle ' + dingen + '.'
      : 'Kijk goed. ' + stap.a + ' min ' + stap.b + (stap.b === 1 ? '. Er gaat er 1 weg. Tel de ' : '. Er gaan er ' + stap.b + ' weg. Tel de ') + dingen + ' die over zijn.';
  }

  function toonSom(stap) {
    var zin = stap.a + (stap.plus ? ' plus ' : ' min ') + stap.b;
    var teken = stap.plus ? '+' : '&minus;';
    var toetsen = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button class="toets" data-t="' + n + '">' + n + '</button>'; }).join('');
    toon(kop() + '<main class="opgave somscherm"><div class="somlinks">' +
      '<div class="knoppen"><button class="luister" id="luister" aria-label="Luister">&#128266;</button>' +
      '<button class="luister" id="hulp" aria-label="Hulp bij tellen">&#9995;</button></div>' +
      '<div class="som"><span>' + stap.a + '</span><span>' + teken + '</span><span>' + stap.b + '</span><span>=</span><span class="vak" id="vak"></span></div>' +
      '<div class="telhulp" id="telhulp"></div></div>' +
      '<div class="toetsen">' + toetsen +
      '<button class="toets wis" data-t="wis" aria-label="Wissen">&#9003;</button><button class="toets" data-t="0">0</button><button class="toets ok" data-t="ok" aria-label="Klaar">&#10003;</button></div>' +
      '</main>');
    koppelStop();
    var invoer = '', begin = Date.now(), pogingen = 0, klaarMet = false, hulpGebruikt = false;
    var vak = $('#vak');
    function toonHulp() { $('#telhulp').innerHTML = telhulp(stap); $('#hulp').classList.add('aan'); }
    $('#luister').onclick = function () { spreek(zin); };
    $('#hulp').onclick = function () {
      if (klaarMet) return;
      if (pogingen === 0) hulpGebruikt = true;
      toonHulp(); spreek(telUitleg(stap));
    };
    spreek(zin);
    $$('.toets').forEach(function (knop) {
      knop.onclick = function () {
        if (klaarMet) return;
        var t = knop.getAttribute('data-t');
        if (t === 'wis') invoer = invoer.slice(0, -1);
        else if (t === 'ok') { if (invoer !== '') controleer(); return; }
        else if (invoer.length < 2) invoer += t;
        vak.textContent = invoer; vak.className = 'vak';
      };
    });
    function controleer() {
      var goed = +invoer === stap.antwoord, gegeven = invoer;
      pogingen++;
      if (pogingen === 1 && !stap.herhaling) {
        boek('rekenen', stap.sleutel, goed, Date.now() - begin, stap.niveau, hulpGebruikt);
        if (!goed) nogEens(stap);
      }
      piep(goed);
      if (goed) { klaarMet = true; vak.className = 'vak goed'; verder(); }
      else if (pogingen < 2) {
        // Eerste fout: uitleg met vingers of bolletjes, daarna mag ze het nog een keer proberen.
        vak.className = 'vak fout'; invoer = '';
        toonHulp();
        spreek(gegeven + ' is niet goed. ' + telUitleg(stap));
        setTimeout(function () { if (!klaarMet && invoer === '') { vak.textContent = ''; vak.className = 'vak'; } }, 900);
      } else {
        klaarMet = true; vak.textContent = stap.antwoord; vak.className = 'vak toon';
        toonHulp();
        spreek(zin + ' is ' + stap.antwoord + '.');
        verder(4000);
      }
    }
  }

  function toonWoord(stap) {
    toon(kop() + '<main class="opgave">' +
      '<button class="luister groot" id="luister" aria-label="Luister">&#128266;</button>' +
      '<div class="woorden">' + stap.opties.map(function (w) { return '<button class="woord" data-w="' + w + '">' + w + '</button>'; }).join('') + '</div>' +
      '</main>');
    koppelStop();
    var begin = Date.now(), pogingen = 0, klaarMet = false;
    $('#luister').onclick = function () { spreek(stap.doel); };
    spreek('Tik op: ' + stap.doel);
    $$('.woord').forEach(function (knop) {
      knop.onclick = function () {
        if (klaarMet || knop.disabled) return;
        var goed = knop.getAttribute('data-w') === stap.doel;
        pogingen++;
        if (pogingen === 1 && !stap.herhaling) {
          boek('woorden', stap.sleutel, goed, Date.now() - begin);
          if (!goed) nogEens(stap);
        }
        piep(goed);
        if (goed) { klaarMet = true; knop.classList.add('goed'); verder(); }
        else {
          knop.classList.add('fout'); knop.disabled = true;
          if (pogingen >= 2) {
            klaarMet = true;
            $$('.woord').forEach(function (k) { if (k.getAttribute('data-w') === stap.doel) k.classList.add('toon'); });
            spreek(stap.doel); verder(2200);
          } else { setTimeout(function () { spreek(stap.doel); }, 400); }
        }
      };
    });
  }

  function toonReeks(stap) {
    toon(kop() + '<main class="opgave">' +
      '<button class="luister" id="luister" aria-label="Luister">&#128266;</button>' +
      '<div class="reeks">' + stap.rij.map(function (h) { return '<div class="tegel">' + h + '</div>'; }).join('') + '<div class="tegel vraag">?</div></div>' +
      '<div class="keuzes">' + stap.opties.map(function (o, i) { return '<button class="keuze" data-i="' + i + '">' + o.html + '</button>'; }).join('') + '</div>' +
      '</main>');
    koppelStop();
    var begin = Date.now(), pogingen = 0, klaarMet = false;
    $('#luister').onclick = function () { spreek('Wat komt hierna?'); };
    spreek('Wat komt hierna?');
    $$('.keuze').forEach(function (knop) {
      knop.onclick = function () {
        if (klaarMet || knop.disabled) return;
        var optie = stap.opties[+knop.getAttribute('data-i')];
        pogingen++;
        if (pogingen === 1) boek('reeksen', null, optie.goed, Date.now() - begin);
        piep(optie.goed);
        if (optie.goed) { klaarMet = true; knop.classList.add('goed'); $('.vraag').innerHTML = optie.html; $('.vraag').classList.add('ingevuld'); verder(1100); }
        else { knop.classList.add('fout'); knop.disabled = true; }
      };
    });
  }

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
    return { totaal: r.length, goed: r.filter(function (l) { return l.g; }).length, snel: r.filter(function (l) { return l.s; }).length, hulp: r.filter(function (l) { return l.h; }).length };
  }
  function ouderScherm() {
    var bekend = bekendeWoorden().length;
    var lijst = stemmen();
    var dagen7 = 0;
    for (var i = 0; i < 7; i++) if (staat.dagen[plusDagen(-i)]) dagen7++;
    var regels = [['rekenen', 'Rekenen'], ['woorden', 'Woorden'], ['reeksen', 'Reeksen']].map(function (s) {
      var t = telling(s[0], 7);
      return '<tr><td>' + s[1] + '</td><td>' + (t.totaal ? t.goed + ' van ' + t.totaal + ' goed' : 'nog niet geoefend') + '</td><td>' +
        [t.snel ? t.snel + ' keer snel en fout (mogelijk gegokt)' : '', t.hulp ? t.hulp + ' keer met de telhulp' : ''].filter(Boolean).join(', ') + '</td></tr>';
    }).join('');
    var lastig = Object.keys(staat.items).filter(function (k) { return staat.items[k].fout >= 2 && staat.items[k].vak <= 2; })
      .sort(function (x, y) { return staat.items[y].fout - staat.items[x].fout; }).slice(0, 12)
      .map(function (k) { return '<span class="lastig">' + k.slice(2).replace('-', ' \u2212 ').replace('+', ' + ') + '</span>'; }).join('');
    toon('<main class="ouder">' +
      '<div class="rij"><h2>Voor ouders</h2><button id="terug" class="hoofd">Klaar</button></div>' +

      '<section><h3>Letters die ze kent</h3><p>Vink aan wat op school behandeld is. De app gebruikt alleen woorden met deze letters. Nu ' +
      '<b id="aantal">' + bekend + '</b> van de ' + WOORDEN.length + ' woorden beschikbaar.</p>' +
      '<div class="letters">' + ALLE_KLANKEN.map(function (k) {
        return '<button class="letter' + (staat.letters[k] ? ' aan' : '') + '" data-k="' + k + '">' + k + '</button>';
      }).join('') + '</div>' +
      '<div class="rij links"><button id="allesaan">Alles aan</button><button id="allesuit">Alles uit</button></div>' +
      (bekend < 4 ? '<p class="let">Minder dan 4 woorden beschikbaar. Het rondje bevat dan alleen sommen en puzzels.</p>' : '') + '</section>' +

      '<section><h3>Rekenen</h3><label>Niveau <select id="niveau">' +
      ['Tot 5', 'Tot 10', 'Tot 20, niet over het tiental', 'Tot 20, over het tiental'].map(function (n, i2) {
        return '<option value="' + (i2 + 1) + '"' + (staat.rekenNiveau === i2 + 1 ? ' selected' : '') + '>' + n + '</option>';
      }).join('') + '</select></label>' +
      '<label class="vink"><input type="checkbox" id="auto"' + (staat.rekenAuto ? ' checked' : '') + '> Vanzelf een niveau omhoog bij 17 van de laatste 20 goed</label></section>' +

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
    $('#niveau').onchange = function () { staat.rekenNiveau = +this.value; bewaar(); };
    $('#auto').onchange = function () { staat.rekenAuto = this.checked; bewaar(); };
    if ($('#stem')) {
      $('#stem').onchange = function () { staat.stem = this.value; bewaar(); };
      $('#tempo').onchange = function () { staat.tempo = +this.value; bewaar(); };
      $('#test').onclick = function () { staat.stem = $('#stem').value; bewaar(); spreek('Tik op: maan. 3 plus 4. 5 min 2.'); };
    }
    var zeker = false;
    $('#wis').onclick = function () {
      if (!zeker) { zeker = true; this.textContent = 'Zeker weten? Tik nog een keer'; return; }
      var letters = staat.letters, stem = staat.stem;
      staat = standaard(); staat.letters = letters; staat.stem = stem; bewaar(); ouderScherm();
    };
  }

  // ---------- start ----------
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  window.LEERRONDJE = { telhulp: telhulp, sommen: sommen, klanken: klanken, bekendeWoorden: bekendeWoorden, buren: buren, maakReeks: maakReeks };
  thuis();
})();
