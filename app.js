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
    return { letters: letters, rekenNiveau: 1, rekenAuto: true, dierNiveau: 2, onderdelen: { klok: true, geld: true, getallen: true, lijn: true }, kasteel: { dingen: { kat: [50, 88] }, binnen: {}, vrij: ['kat'], kant: 'buiten', heldIn: '', draagt: [], level: 1 }, zacht: true, maatje: '', held: 'prinses', items: {}, log: [], dagen: {}, stem: '', tempo: 0.7 };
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
    vier(goed);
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
  // Een stem voor de hele app. Zonder eigen keuze van de ouder: een stem uit Nederland (dus geen Vlaamse), met
  // voorkeur voor een vrouwenstem. De keuze wordt vastgehouden, zodat er nooit twee stemmen door elkaar klinken.
  var ZACHTE_STEMMEN = ['claire', 'fenna', 'colette', 'lotte', 'hanna', 'saskia', 'flo', 'sandy', 'shelley'];
  var vasteStem = null;
  function uitNederland(v) { return /^nl[-_]NL/i.test(v.lang); }
  function kiesStem(lijst) {
    var eigen = lijst.filter(function (v) { return v.name === staat.stem; })[0];
    if (eigen) return eigen;
    var vast = lijst.filter(function (v) { return v.name === vasteStem; })[0];
    if (vast) return vast;
    var nl = lijst.filter(uitNederland);
    for (var i = 0; i < ZACHTE_STEMMEN.length; i++) {
      var gevonden = nl.filter(function (v) { return v.name.toLowerCase().indexOf(ZACHTE_STEMMEN[i]) >= 0; })[0];
      if (gevonden) return gevonden;
    }
    return nl[0] || lijst[0];
  }
  var spreekTimer = null, laatsteZin = null;
  function spreek(tekst, poging) {
    if (!window.speechSynthesis || !tekst) return;
    try {
      clearTimeout(spreekTimer);
      var lijst = stemmen();
      // De stemmen van het apparaat zijn soms nog niet geladen. Dan niet met een willekeurige stem beginnen,
      // maar even wachten: anders hoor je de ene zin een man en de volgende een vrouw.
      if (!lijst.length && (poging || 0) < 6) {
        spreekTimer = setTimeout(function () { spreek(tekst, (poging || 0) + 1); }, 250);
        return;
      }
      var u = new SpeechSynthesisUtterance(tekst);
      u.lang = 'nl-NL'; u.rate = staat.tempo || 0.7;
      if (staat.zacht) { u.pitch = 1.2; u.volume = 0.85; }   // iets hoger en minder hard klinkt vriendelijker
      var stem = kiesStem(lijst);
      if (stem) { u.voice = stem; u.lang = stem.lang; if (!staat.stem) vasteStem = stem.name; }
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
  // af en toe een vriendelijk woord bij een goed antwoord
  function prijs() { if (Math.random() < 0.45) spreek(kies(['Goed zo!', 'Knap gedaan!', 'Ja, heel goed!', 'Super!', 'Wat goed van jou!'])); }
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
  // Een rondje is 10 opgaven: kort genoeg voor een kind van 6, zodat ze het afmaakt en zin houdt in een tweede.
  function maakRondje() {
    var gebruikt = {}, o = staat.onderdelen;
    // taal: drie opgaven van steeds een andere soort
    var taal = schud([kiesWoorden(1, gebruikt), kiesDieren(1), kiesSpelling(1, gebruikt), kiesRijm(1, gebruikt)].filter(function (x) { return x.length; })).slice(0, 3)
      .map(function (x) { return x[0]; });
    var tekort = 3 - taal.length;   // te weinig letters aangevinkt: meer sommen
    // rekenen: vier opgaven. Sommen, een keer splitsen of tellen, en een van de onderdelen die aan staan.
    var soorten = [];
    if (o.klok) soorten.push(kiesKlok);
    if (o.geld) soorten.push(kiesGeld);
    if (o.getallen) soorten.push(kiesGetal);
    if (o.lijn) soorten.push(kiesLijn);
    var extra = soorten.length ? kies(soorten)(1) : [];
    var klein = Math.random() < 0.65 ? kiesSplits(1) : kiesHoeveel(1);
    var rekenen = schud([].concat(kiesSommen(3 - extra.length + tekort), klein, extra));
    var puzzels = schud([maakReeks(), maakNietBij()]);
    // afwisselen: rekenen, taal, rekenen, taal, puzzels en als afsluiter de memory
    return rekenen.slice(0, 2).concat(taal.slice(0, 2), rekenen.slice(2), taal.slice(2), puzzels, [{ soort: 'memory' }]);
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
    loopMaatje();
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
  // Boven elke opgave: de weg naar het kasteel. Het maatje staat waar het rondje is en loopt bij elke opgave een stukje.
  function baanPlek(deel) { return 'calc((100% - 3rem) * ' + deel.toFixed(3) + ' + .4rem)'; }
  function kop() {
    var nu = rondje.nr / rondje.rij.length;
    var vorig = rondje.deel === undefined ? nu : Math.min(rondje.deel, nu);   // een extra herhaling laat het maatje niet teruglopen
    rondje.deel = Math.max(nu, vorig);
    return '<header class="kop"><button class="stop" id="stop" aria-label="Stoppen">&#10005;</button>' +
      '<div class="baan"><div class="balk"><div class="vulling" style="width:' + (vorig * 100).toFixed(1) + '%"></div></div>' +
      '<span class="maatje" id="maatje" data-naar="' + rondje.deel.toFixed(3) + '" style="left:' + baanPlek(vorig) + '"><span class="maatjein' + (maatje()[0] === 'eenhoorn' ? ' recht' : '') + '">' + maatje()[1] + '</span></span>' +
      '<span class="doel">&#127984;</span></div></header>';
  }
  function loopMaatje() {
    var m = $('#maatje'), v = $('.vulling');
    if (!m || !v) return;
    var naar = +m.getAttribute('data-naar');
    // twee beeldjes wachten, anders slaat de browser de beweging over
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        m.style.left = baanPlek(naar); v.style.width = (naar * 100).toFixed(1) + '%';
        m.firstChild.classList.add('loop');
      });
    });
  }
  // Het maatje juicht bij een goed antwoord en schudt even bij een fout.
  function vier(goed) {
    var m = document.getElementById('maatje');
    if (!m) return;
    var binnen = m.firstChild;
    binnen.classList.remove('spring', 'schudt', 'loop');
    void binnen.offsetWidth;   // de beweging opnieuw laten beginnen
    binnen.classList.add(goed ? 'spring' : 'schudt');
    if (!goed) return;
    for (var i = 0; i < 4; i++) {
      var vonk = document.createElement('span');
      vonk.className = 'vonk'; vonk.innerHTML = i % 2 ? '&#10024;' : '&#11088;';
      vonk.style.left = m.style.left;
      vonk.style.setProperty('--dx', (i * 1.6 - 2.4).toFixed(1) + 'rem');
      vonk.style.animationDelay = (i * 0.06).toFixed(2) + 's';
      m.parentNode.appendChild(vonk);
      (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100); })(vonk);
    }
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
      if (goed) { klaarMet = true; vak.className = 'vak goed'; prijs(); verder(); }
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
      if (goed) { klaarMet = true; teken('goed'); prijs(); verder(1200); }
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
          if (c.goedZin) spreek(c.goedZin); else prijs();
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
      if (goed) { klaarMet = true; teken('goed'); prijs(); verder(1100); }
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

  // ---------- kasteel: de beloning om de opgaven heen ----------
  // Elk afgerond rondje telt mee. Bij een nieuw level komt er iets bij om het kasteel en de tuin mee in te richten.
  // Fouten kosten niets: alleen het afmaken van een rondje telt.
  // Eigen tekeningen, van top tot teen, met losse delen die bewegen (knipperen, zwaaien, kwispelen).
  // De prinses of de prins is het gezicht van de app: 'staat.held' bepaalt wie van de twee.
  // ---- losse dingen die de prinses of prins ook kan dragen ----
  function draagt(id) { var k = typeof staat === 'object' && staat && staat.kasteel; return !!(k && k.draagt && k.draagt.indexOf(id) >= 0); }
  var KROON = '<path d="M37 14 L38.5 0 L45 8 L50 -3 L55 8 L61.5 0 L63 14 Z" fill="#ffd166" stroke="#e0a100" stroke-width="1" stroke-linejoin="round"/>' +
    '<rect x="36.5" y="11.5" width="27" height="4" rx="1.5" fill="#ffbf3c" stroke="#e0a100" stroke-width=".7"/>' +
    '<circle cx="38.5" cy="0" r="1.7" fill="#fff" stroke="#e0a100" stroke-width=".5"/><circle cx="50" cy="-3" r="1.9" fill="#fff" stroke="#e0a100" stroke-width=".5"/><circle cx="61.5" cy="0" r="1.7" fill="#fff" stroke="#e0a100" stroke-width=".5"/>' +
    '<circle cx="50" cy="13.5" r="1.6" fill="#ff6fa8"/><circle cx="43" cy="13.5" r="1.1" fill="#8e5bd0"/><circle cx="57" cy="13.5" r="1.1" fill="#4aa3df"/>';
  // zonder de gewonnen kroon: de prinses een diadeem, de prins een smalle gouden band
  function diadeem(meisje) {
    return meisje ? '<path d="M38.5 14 Q50 8.5 61.5 14" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M50 3.5 l3.2 5.2 -3.2 2.6 -3.2 -2.6 Z" fill="#ff6fa8" stroke="#e0a100" stroke-width=".7" stroke-linejoin="round"/><circle cx="43" cy="11.3" r="1.1" fill="#fff"/><circle cx="57" cy="11.3" r="1.1" fill="#fff"/>'
      : '<path d="M38.5 14.5 Q50 10 61.5 14.5" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="50" cy="11.6" r="1.6" fill="#4aa3df"/>';
  }
  var HAARSTRIK = '<path d="M65 19 l-8.5 -5.5 1 10 Z M65 19 l8.5 -5.5 -1 10 Z" fill="#ff4f8b" stroke="#e0306f" stroke-width=".7" stroke-linejoin="round"/><circle cx="65" cy="19" r="2.6" fill="#e0306f"/>';
  var VLINDERDAS = '<path d="M50 57 l-7.5 -4.5 v9 Z M50 57 l7.5 -4.5 v9 Z" fill="#ff4f8b" stroke="#e0306f" stroke-width=".6" stroke-linejoin="round"/><circle cx="50" cy="57" r="2.1" fill="#e0306f"/>';
  var BALLON_AAN = '<path d="M82.4 41 Q86.5 28 88 12" stroke="#8a6a8a" stroke-width=".9" fill="none"/><ellipse cx="89" cy="-2" rx="10.5" ry="13" fill="#ff6fa8"/><path d="M87 11 l2 2.8 2 -2.8 Z" fill="#e0489a"/><ellipse cx="85" cy="-7" rx="2.6" ry="4.2" fill="#fff" opacity=".55" transform="rotate(20 85 -7)"/>';
  function staf() {
    return draagt('toverstaf') ? '<path d="M23.5 89 L13.5 69" stroke="#b98a5a" stroke-width="1.7" stroke-linecap="round"/><path class="twinkel" d="M12.5 59 l2 5 5.3 .6 -4 3.6 1.2 5.2 -4.5 -2.7 -4.5 2.7 1.2 -5.2 -4 -3.6 5.3 -.6 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".6"/>' : '';
  }
  function heldHoofd(wie) { var h = HAAR[wie]; return { haar: h.haar, glans: h.glans, meisje: h.meisje, kroon: draagt('kroon') ? 'groot' : 'diadeem', strik: draagt('strik') }; }
  function kroonTekening() { return '<svg class="fig2" style="width:.95em;height:.72em" viewBox="33 -7 34 26" aria-hidden="true">' + KROON + '</svg>'; }
  function toverstafTekening() {
    return '<svg class="fig2" style="width:.72em;height:1em" viewBox="0 0 58 80" aria-hidden="true"><path d="M12 74 L34 32" stroke="#b98a5a" stroke-width="4.5" stroke-linecap="round"/><path d="M15 68 l5 2.5 M20 58 l5 2.5" stroke="#ff8fc0" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path class="twinkel" d="M38 4 l5 12.5 13.5 1.5 -10 9 3 13 -11.5 -6.8 -11.5 6.8 3 -13 -10 -9 13.5 -1.5 Z" fill="#ffd166" stroke="#e0a100" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="30" r="1.8" fill="#fff"/><circle cx="52" cy="52" r="1.8" fill="#fff"/></svg>';
  }
  function strikTekening() {
    return '<svg class="fig2" style="width:.95em;height:.66em" viewBox="0 0 80 56" aria-hidden="true"><path d="M36 30 L24 54 l8 -3 4 5 8 -22 Z M44 30 L56 54 l-8 -3 -4 5 -8 -22 Z" fill="#e0306f"/>' +
      '<path d="M40 24 L10 5 Q0 24 10 43 Z M40 24 L70 5 Q80 24 70 43 Z" fill="#ff4f8b" stroke="#e0306f" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 16 Q14 24 18 32 M62 16 Q66 24 62 32" stroke="#ffb3cf" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="40" cy="24" rx="7" ry="8" fill="#e0306f"/></svg>';
  }
  function ballonTekening() {
    return '<svg class="fig2" style="width:.64em;height:1.12em" viewBox="0 0 56 98" aria-hidden="true"><path d="M28 62 Q34 74 26 84 Q22 90 28 97" stroke="#8a6a8a" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="28" cy="30" rx="24" ry="29" fill="#ff6fa8"/><path d="M24 59 l4 5.5 4 -5.5 Z" fill="#e0489a"/><ellipse cx="18" cy="19" rx="5.5" ry="9" fill="#fff" opacity=".55" transform="rotate(22 18 19)"/></svg>';
  }
  var HUID = '#ffd9c2';
  // o: haar, glans, meisje, slaap (ogen dicht, geen kroon), kroon (false = geen kroon)
  function hoofd(o) {
    var haar = o.haar, glans = o.glans, meisje = o.meisje;
    var ogen = o.slaap ? '<path d="M40 34 q3 2.6 6 0 M54 34 q3 2.6 6 0" stroke="#2b2440" stroke-width="1.2" stroke-linecap="round" fill="none"/>' : [43, 57].map(function (x) {
      return '<g class="oog" style="transform-origin:' + x + 'px 33.5px"><ellipse cx="' + x + '" cy="33.5" rx="3.1" ry="3.7" fill="#fff"/><circle cx="' + (x + 0.3) + '" cy="33.9" r="2.5" fill="' + (meisje ? '#5a3d8a' : '#3d5a8a') + '"/><circle cx="' + (x + 0.3) + '" cy="33.9" r="1.3" fill="#1d1430"/><circle cx="' + (x + 1.2) + '" cy="32.7" r=".85" fill="#fff"/></g>';
    }).join('');
    var wimpers = meisje && !o.slaap ? '<path d="M39.8 31.4 l-2 -1.3 M40.9 30.1 l-1.3 -1.8 M60.2 31.4 l2 -1.3 M59.1 30.1 l1.3 -1.8" stroke="#2b2440" stroke-width=".9" stroke-linecap="round"/>' : '';
    var pony = meisje
      ? '<path d="M31 37 Q28 9 50 9 Q72 9 69 37 Q67 25 57 20 Q47 27 34 26 Q32 31 31 37 Z" fill="' + haar + '"/><path d="M36 22 Q46 22 55 16 M60 15 Q65 19 66.5 26" stroke="' + glans + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
      : '<path d="M31 35 Q28 9 50 9 Q72 9 69 35 Q67 24 60 19 Q52 25 44 20 Q37 25 33 24 Q32 29 31 35 Z" fill="' + haar + '"/><path d="M38 17 Q44 14 50 15 M55 14 Q61 15 64 20" stroke="' + glans + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    var kroon = o.slaap || o.kroon === false ? '' : (o.kroon === 'groot' ? KROON : diadeem(meisje)) + '<path class="twinkel" d="M68 -1 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1 Z" fill="#fff"/>';
    if (o.strik && meisje && !o.slaap) kroon += HAARSTRIK;
    return '<circle cx="32.3" cy="34" r="3.2" fill="#f7c3a6"/><circle cx="67.7" cy="34" r="3.2" fill="#f7c3a6"/>' +
      '<circle cx="50" cy="31" r="18" fill="' + HUID + '"/>' + pony + ogen + wimpers +
      '<path d="M40 28 Q43 26.4 46 27.8 M54 27.8 Q57 26.4 60 28" stroke="#8a5a2b" stroke-width="1" stroke-linecap="round" fill="none" opacity=".75"/>' +
      '<path d="M49.1 38 q.9 1 1.8 0" stroke="#e39c7c" stroke-width=".9" stroke-linecap="round" fill="none"/>' +
      '<circle cx="38.6" cy="39.6" r="3.3" fill="#ff9fb8" opacity=".6"/><circle cx="61.4" cy="39.6" r="3.3" fill="#ff9fb8" opacity=".6"/>' +
      (o.slaap ? '<path d="M46.5 42 Q50 44.5 53.5 42" stroke="#c0396b" stroke-width="1.3" stroke-linecap="round" fill="none"/>' : '<path d="M44.5 41 Q50 47.5 55.5 41 Q50 43.6 44.5 41 Z" fill="#c0396b"/>') + kroon;
  }
  function wuifArm(mouw) {
    return '<g class="wuif" style="transform-origin:65px 60px"><path d="M65 60 Q77 56 82 43" stroke="' + (mouw || HUID) + '" stroke-width="' + (mouw ? 6.5 : 5.5) + '" stroke-linecap="round" fill="none"/>' + (draagt('ballon') ? BALLON_AAN : '') + '<circle cx="82.4" cy="41.6" r="4" fill="' + HUID + '"/></g>';
  }
  var HAAR = { prinses: { haar: '#f2b53a', glans: '#ffd772', meisje: true }, prins: { haar: '#7a4a26', glans: '#a8703f', meisje: false } };
  // zit: de figuur zit (op de troon): kortere benen en een rok die uitwaaiert
  function prinsesTekening(zit) {
    var zoom = '', u, x;
    for (u = 0.04; u < 1; u += 0.115) { x = 17 + 66 * u; zoom += '<circle cx="' + x.toFixed(1) + '" cy="' + (112.5 + 24 * u * (1 - u)).toFixed(1) + '" r="4.5"/>'; }
    var benen = '<rect x="42" y="106" width="6" height="17" rx="3" fill="' + HUID + '"/><rect x="52" y="106" width="6" height="17" rx="3" fill="' + HUID + '"/>' +
      '<ellipse cx="42.5" cy="125" rx="7.6" ry="4.1" fill="#e0489a"/><ellipse cx="57.5" cy="125" rx="7.6" ry="4.1" fill="#e0489a"/><circle cx="39.5" cy="123.4" r="1.5" fill="#ffd166"/><circle cx="60.5" cy="123.4" r="1.5" fill="#ffd166"/>';
    var rok = '<g fill="#ffe3f0">' + zoom + '</g>' +
      '<path d="M37 68 Q14 98 17 112 Q50 124 83 112 Q86 98 63 68 Z" fill="#ff8fc0"/>' +
      '<path d="M37 68 Q14 98 17 112 Q26 115 33 116.5 Q34 92 46 70 Z" fill="#ff6fa8"/><path d="M63 68 Q86 98 83 112 Q74 115 67 116.5 Q66 92 54 70 Z" fill="#ff6fa8"/>' +
      '<path d="M17 112 Q50 124 83 112" stroke="#fff" stroke-width="1.4" fill="none" opacity=".9"/>' +
      '<g fill="#fff"><circle cx="44" cy="92" r="1"/><circle cx="56" cy="99" r="1.1"/><circle cx="48" cy="108" r="1"/><circle cx="27" cy="103" r="1"/><circle cx="73" cy="101" r="1"/><circle cx="52" cy="84" r=".9"/></g>';
    return '<svg class="fig2" style="width:.96em;height:1.32em" viewBox="0 -7 100 138" aria-hidden="true">' +
      '<path d="M30 28 Q17 62 27 94 Q34 99 40 93 Q46 99 50 93 Q54 99 60 93 Q66 99 73 94 Q83 62 70 28 Z" fill="#f2b53a"/>' +
      '<path d="M26.5 58 Q24.5 78 29.5 91 M73.5 58 Q75.5 78 70.5 91 M31 50 Q29 70 34 90 M69 50 Q71 70 66 90" stroke="#ffd772" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
      (zit ? '<g transform="translate(0 -11)">' + benen + '</g><g transform="translate(50 68) scale(1.14 .8) translate(-50 -68)">' + rok + '</g>' : benen + rok) +
      '<path d="M35 61 Q25 72 23 86" stroke="' + HUID + '" stroke-width="5.5" stroke-linecap="round" fill="none"/>' + staf() +
      '<circle cx="23" cy="87.5" r="4" fill="' + HUID + '"/>' + wuifArm() +
      '<path d="M38 54 Q50 50 62 54 L63 70 Q50 75 37 70 Z" fill="#e0489a"/><path d="M41 54.5 Q50 61 59 54.5" stroke="#ffd6e9" stroke-width="1.6" fill="none"/>' +
      '<path d="M50 66 c-3.6 -2.4 -3.6 -5.8 -1.8 -5.8 c1 0 1.8 .8 1.8 1.7 c0 -.9 .8 -1.7 1.8 -1.7 c1.8 0 1.8 3.4 -1.8 5.8 Z" fill="#ffd166"/>' +
      '<path d="M37 67.5 Q50 72.5 63 67.5 L63.4 71.5 Q50 76.5 36.6 71.5 Z" fill="#ffd166"/><path d="M60 69 l8 -3 -1 7 Z M60 70 l7 6 -8 -1 Z" fill="#ffbf3c"/>' +
      '<circle cx="35" cy="58.5" r="7.6" fill="#ff8fc0"/><circle cx="65" cy="58.5" r="7.6" fill="#ff8fc0"/><path d="M29 61 Q35 65 41 61 M59 61 Q65 65 71 61" stroke="#ffd6e9" stroke-width="1.5" fill="none"/>' +
      '<rect x="46" y="45" width="8" height="9" fill="' + HUID + '"/><path d="M44 51.5 Q50 56 56 51.5" stroke="#fff" stroke-width="1.1" fill="none"/><circle cx="50" cy="54.6" r="1.3" fill="#7fd3f7"/>' +
      '<g class="knik" style="transform-origin:50px 48px">' + hoofd(heldHoofd('prinses')) + '</g></svg>';
  }
  function prinsTekening(zit) {
    var benen = '<rect x="40" y="88" width="9" height="24" rx="3" fill="#35458f"/><rect x="51" y="88" width="9" height="24" rx="3" fill="#35458f"/>' +
      '<rect x="39" y="107" width="11" height="15" rx="3" fill="#7a4a26"/><rect x="50" y="107" width="11" height="15" rx="3" fill="#7a4a26"/><rect x="38.5" y="106" width="12" height="3.5" rx="1.5" fill="#ffd166"/><rect x="49.5" y="106" width="12" height="3.5" rx="1.5" fill="#ffd166"/>' +
      '<ellipse cx="42" cy="124.5" rx="8" ry="4.2" fill="#5e3718"/><ellipse cx="58" cy="124.5" rx="8" ry="4.2" fill="#5e3718"/>';
    return '<svg class="fig2" style="width:.96em;height:1.32em" viewBox="0 -7 100 138" aria-hidden="true">' +
      (zit ? '<path d="M33 56 Q20 84 25 102 Q50 108 75 102 Q80 84 67 56 Z" fill="#c0396b"/><path d="M37 60 Q28 84 31 101 Q50 105 69 101 Q72 84 63 60 Z" fill="#8e2a52"/><g transform="translate(0 -11)">' + benen + '</g>'
        : '<path d="M33 56 Q20 90 25 114 Q50 120 75 114 Q80 90 67 56 Z" fill="#c0396b"/><path d="M37 60 Q28 90 31 113 Q50 117 69 113 Q72 90 63 60 Z" fill="#8e2a52"/>' + benen) +
      '<path d="M35 61 Q25 72 23 86" stroke="#4f7fe0" stroke-width="6.5" stroke-linecap="round" fill="none"/>' + staf() + '<circle cx="23" cy="88" r="4" fill="' + HUID + '"/>' + wuifArm('#4f7fe0') +
      '<path d="M36 55 Q50 51 64 55 L66.5 93 Q50 98 33.5 93 Z" fill="#4f7fe0"/><path d="M47 52.5 L46 96 M53 52.5 L54 96" stroke="#ffd166" stroke-width="1.5"/>' +
      '<circle cx="50" cy="62" r="1.5" fill="#ffd166"/><circle cx="50" cy="69" r="1.5" fill="#ffd166"/>' +
      '<path d="M34.5 76 Q50 80.5 65.5 76 L65.8 81 Q50 85.5 34.2 81 Z" fill="#7a4a26"/><rect x="46.5" y="77.5" width="7" height="6.5" rx="1.2" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<circle cx="35" cy="58.5" r="7" fill="#3f6ad0"/><circle cx="65" cy="58.5" r="7" fill="#3f6ad0"/><path d="M29.5 60.5 Q35 64 40.5 60.5 M59.5 60.5 Q65 64 70.5 60.5" stroke="#ffd166" stroke-width="1.5" fill="none"/>' +
      '<rect x="46" y="45" width="8" height="9" fill="' + HUID + '"/><path d="M42 54 L50 58.5 L58 54 L56 51 L50 54.5 L44 51 Z" fill="#fff"/>' + (draagt('strik') ? VLINDERDAS : '') +
      '<g class="knik" style="transform-origin:50px 48px">' + hoofd(heldHoofd('prins')) + '</g></svg>';
  }
  // ---- de grote prijzen, zelf getekend ----
  var BED_KOP = '<svg class="fig2" style="width:1.5em;height:1em" viewBox="0 0 150 100" aria-hidden="true">';
  function bedTekening() {
    var rand = '', x;
    for (x = 24; x < 134; x += 11) rand += '<circle cx="' + x + '" cy="83" r="6"/>';
    return BED_KOP +
      '<rect x="8" y="84" width="7" height="10" rx="2" fill="#8e5bd0"/><rect x="135" y="84" width="7" height="10" rx="2" fill="#8e5bd0"/>' +
      '<g fill="#ffd6e9">' + rand + '</g><rect x="16" y="68" width="122" height="15" rx="3" fill="#e0489a"/>' +
      '<rect x="5" y="16" width="17" height="74" rx="8" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.2"/><circle cx="13.5" cy="13" r="6" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<path d="M13.5 46 c-5 -3.4 -5 -8 -2.5 -8 c1.4 0 2.5 1.1 2.5 2.4 c0 -1.3 1.1 -2.4 2.5 -2.4 c2.5 0 2.5 4.6 -2.5 8 Z" fill="#fff" opacity=".9"/>' +
      '<rect x="131" y="44" width="14" height="46" rx="6" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.2"/><circle cx="138" cy="42" r="5" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<rect x="20" y="55" width="113" height="16" rx="5" fill="#fff" stroke="#eadcf0" stroke-width="1"/>' +
      '<rect x="22" y="40" width="36" height="19" rx="9" fill="#fff" stroke="#e3d6ee" stroke-width="1.2" transform="rotate(-7 40 50)"/>' +
      '<rect x="56" y="50" width="78" height="29" rx="6" fill="#b388ee"/><rect x="54" y="48" width="15" height="32" rx="6" fill="#e6d6fb"/>' +
      '<g fill="#fff" opacity=".9"><path d="M84 58 l1.3 3 3.2 .4 -2.4 2.2 .7 3.2 -2.8 -1.6 -2.8 1.6 .7 -3.2 -2.4 -2.2 3.2 -.4 Z"/><path d="M110 62 l1.3 3 3.2 .4 -2.4 2.2 .7 3.2 -2.8 -1.6 -2.8 1.6 .7 -3.2 -2.4 -2.2 3.2 -.4 Z"/><circle cx="97" cy="71" r="1.5"/><circle cx="123" cy="56" r="1.5"/><circle cx="74" cy="72" r="1.3"/></g></svg>';
  }
  // de prinses of de prins in bed: alleen het hoofd op het kussen en de deken met een bobbel, precies over het bed heen
  function heldInBed() {
    var prins = staat.held === 'prins', h = prins ? HAAR.prins : HAAR.prinses;
    return BED_KOP + (prins ? '' : '<ellipse cx="38" cy="45" rx="23" ry="15" fill="#f2b53a"/>') +
      '<g transform="translate(-2.5 15.5) rotate(-12 40 34) translate(-2.5 7.5) scale(.85)">' + hoofd({ haar: h.haar, glans: h.glans, meisje: h.meisje, slaap: true }) + '</g>' +
      '<path d="M52 60 Q60 43 82 47 Q112 41 134 53 V73 Q134 79 128 79 H58 Q52 79 52 73 Z" fill="#b388ee"/><path d="M52 60 Q60 43 82 47 L80 56 Q64 53 58 68 L52 70 Z" fill="#e6d6fb"/>' +
      '<g fill="#fff" opacity=".9"><path d="M96 56 l1.3 3 3.2 .4 -2.4 2.2 .7 3.2 -2.8 -1.6 -2.8 1.6 .7 -3.2 -2.4 -2.2 3.2 -.4 Z"/><path d="M118 61 l1.3 3 3.2 .4 -2.4 2.2 .7 3.2 -2.8 -1.6 -2.8 1.6 .7 -3.2 -2.4 -2.2 3.2 -.4 Z"/><circle cx="84" cy="70" r="1.5"/><circle cx="108" cy="72" r="1.4"/></g>' +
      '<g class="zz" fill="#8e5bd0" font-family="sans-serif" font-weight="700"><text x="62" y="30" font-size="11">z</text><text x="72" y="19" font-size="15">z</text><text x="86" y="7" font-size="19">z</text></g></svg>';
  }
  function regenboogTekening() {
    var kleuren = ['#ff5d6c', '#ff9f43', '#ffd93b', '#6fd08c', '#5ab0e6', '#a26be0'], bogen = '';
    kleuren.forEach(function (k, i) { var r = 50 - i * 6.5; bogen += '<path d="M' + (60 - r) + ' 62 A' + r + ' ' + r + ' 0 0 1 ' + (60 + r) + ' 62" stroke="' + k + '" stroke-width="7" fill="none"/>'; });
    function wolk(x) { return '<g fill="#fff" stroke="#e6def3" stroke-width=".8"><circle cx="' + (x - 9) + '" cy="64" r="8"/><circle cx="' + x + '" cy="58" r="10"/><circle cx="' + (x + 10) + '" cy="64" r="8"/><rect x="' + (x - 10) + '" y="62" width="21" height="10" stroke="none"/></g>'; }
    return '<svg class="fig2" style="width:1.4em;height:.9em" viewBox="0 0 120 77" aria-hidden="true">' + bogen + wolk(16) + wolk(103) +
      '<path class="twinkel" d="M60 4 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" fill="#fff"/></svg>';
  }
  function taartTekening() {
    var kaarsen = [[38, '#7fd3f7'], [50, '#ffd166'], [62, '#b388ee']].map(function (k) {
      return '<rect x="' + (k[0] - 2.2) + '" y="20" width="4.4" height="17" rx="1.5" fill="' + k[1] + '"/><path d="M' + (k[0] - 2.2) + ' 25 l4.4 -3 M' + (k[0] - 2.2) + ' 31 l4.4 -3" stroke="#fff" stroke-width="1.1"/><ellipse class="vlam" cx="' + k[0] + '" cy="14.5" rx="2.8" ry="4.8" fill="#ffb703"/><ellipse cx="' + k[0] + '" cy="15.5" rx="1.2" ry="2.3" fill="#fff3b0"/>';
    }).join('');
    return '<svg class="fig2" style="width:1em;height:1.1em" viewBox="0 0 100 110" aria-hidden="true">' +
      '<ellipse cx="50" cy="100" rx="46" ry="7.5" fill="#fff" stroke="#e3d6ee" stroke-width="1.2"/>' +
      '<rect x="13" y="64" width="74" height="35" rx="7" fill="#ffd6e9"/><path d="M13 76 Q22 82 31 76 T50 76 T69 76 T87 76" stroke="#fff" stroke-width="2.2" fill="none"/>' +
      '<path d="M13 71 Q13 62 22 62 H78 Q87 62 87 71 Q87 77 82 77 Q78 77 78 72 Q74 82 69 72 Q64 80 59 72 Q54 84 49 72 Q44 79 39 72 Q34 83 29 72 Q24 78 20 73 Q18 78 15.5 76 Q13 75 13 71 Z" fill="#ff8fc0"/>' +
      '<g fill="#e0489a"><circle cx="24" cy="90" r="2.6"/><circle cx="41" cy="91" r="2.6"/><circle cx="59" cy="91" r="2.6"/><circle cx="76" cy="90" r="2.6"/></g>' +
      '<rect x="27" y="37" width="46" height="27" rx="6" fill="#fff0f7"/><path d="M27 44 Q27 35 35 35 H65 Q73 35 73 44 Q73 49 69.5 49 Q66 49 66 45 Q62 54 58 45 Q54 52 50 45 Q46 55 42 45 Q38 52 34 45 Q32 50 29.5 49 Q27 48 27 44 Z" fill="#b388ee"/>' +
      '<g fill="#ff5d7a"><circle cx="20" cy="60" r="4.2"/><circle cx="80" cy="60" r="4.2"/></g><path d="M20 56 l1.5 -3 M80 56 l-1.5 -3" stroke="#4fa35a" stroke-width="1.3" stroke-linecap="round"/>' +
      kaarsen + '</svg>';
  }
  function feeTekening() {
    return '<svg class="fig2" style="width:1.05em;height:1.3em" viewBox="-6 -7 112 138" aria-hidden="true">' +
      '<g class="vleugel" style="transform-origin:44px 66px"><ellipse cx="22" cy="54" rx="19" ry="27" transform="rotate(-24 22 54)" fill="#cfeeff" stroke="#fff" stroke-width="1.5" opacity=".9"/><ellipse cx="26" cy="86" rx="12" ry="17" transform="rotate(24 26 86)" fill="#e6d6fb" stroke="#fff" stroke-width="1.3" opacity=".9"/></g>' +
      '<g class="vleugel" style="transform-origin:56px 66px"><ellipse cx="78" cy="54" rx="19" ry="27" transform="rotate(24 78 54)" fill="#cfeeff" stroke="#fff" stroke-width="1.5" opacity=".9"/><ellipse cx="74" cy="86" rx="12" ry="17" transform="rotate(-24 74 86)" fill="#e6d6fb" stroke="#fff" stroke-width="1.3" opacity=".9"/></g>' +
      '<circle cx="31" cy="17" r="8" fill="#ff8fc0"/><circle cx="69" cy="17" r="8" fill="#ff8fc0"/>' +
      '<rect x="42.5" y="92" width="5.5" height="26" rx="2.7" fill="' + HUID + '"/><rect x="52" y="92" width="5.5" height="26" rx="2.7" fill="' + HUID + '"/><ellipse cx="44" cy="120" rx="6.5" ry="3.6" fill="#4fbf8a"/><ellipse cx="56" cy="120" rx="6.5" ry="3.6" fill="#4fbf8a"/>' +
      '<path d="M35 61 Q26 70 24 82" stroke="' + HUID + '" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="24" cy="84" r="3.7" fill="' + HUID + '"/>' +
      '<g class="wuif" style="transform-origin:65px 60px"><path d="M65 60 Q76 56 80 45" stroke="' + HUID + '" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M80 45 L90 24" stroke="#b98a5a" stroke-width="1.6" stroke-linecap="round"/><path class="twinkel" d="M91 12 l2 5 5.3 .6 -4 3.6 1.2 5.2 -4.5 -2.7 -4.5 2.7 1.2 -5.2 -4 -3.6 5.3 -.6 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".6"/><circle cx="80.3" cy="44" r="3.7" fill="' + HUID + '"/></g>' +
      '<path d="M38 54 Q50 50 62 54 L72 94 l-7.5 -5 -7 7 -7.5 -6 -7.5 6 -7 -7 -7.5 5 Z" fill="#8fe0b8"/><path d="M38 54 Q50 50 62 54 L63.5 68 Q50 73 36.5 68 Z" fill="#4fbf8a"/>' +
      '<circle cx="50" cy="61" r="2.4" fill="#ffd166"/><circle cx="36" cy="58" r="5.5" fill="#8fe0b8"/><circle cx="64" cy="58" r="5.5" fill="#8fe0b8"/>' +
      '<rect x="46" y="45" width="8" height="9" fill="' + HUID + '"/>' +
      '<g class="knik" style="transform-origin:50px 48px">' + hoofd({ haar: '#ff8fc0', glans: '#ffc3dc', meisje: true, kroon: false }) +
      '<g transform="translate(64 14)"><circle r="2.3" cx="0" cy="-3.6" fill="#fff"/><circle r="2.3" cx="3.4" cy="-1.1" fill="#fff"/><circle r="2.3" cx="2.1" cy="2.9" fill="#fff"/><circle r="2.3" cx="-2.1" cy="2.9" fill="#fff"/><circle r="2.3" cx="-3.4" cy="-1.1" fill="#fff"/><circle r="2" fill="#ffd166"/></g></g></svg>';
  }
  function draaimolenTekening() {
    var dak = '', rand = '', i, kl = ['#ff8fc0', '#fff'];
    for (i = 0; i < 8; i++) dak += '<path d="M60 10 L' + (8 + i * 13) + ' 44 L' + (21 + i * 13) + ' 44 Z" fill="' + kl[i % 2] + '"/>';
    for (i = 0; i < 9; i++) rand += '<circle cx="' + (11 + i * 12.25) + '" cy="46" r="6.2" fill="' + (i % 2 ? '#ffd166' : '#b388ee') + '"/>';
    function paard(x, kleur, manen, klasse, spiegel) {
      return '<g class="' + klasse + '"><rect x="' + (x - 1) + '" y="46" width="2" height="68" fill="#ffd166"/><g transform="translate(' + x + ' 86)' + (spiegel ? ' scale(-1 1)' : '') + '">' +
        '<path d="M-9 4 v10 M-4 5 v10 M5 5 v10 M9 3 v10" stroke="' + kleur + '" stroke-width="3" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="12" ry="7.5" fill="' + kleur + '" stroke="#e2d3ee" stroke-width=".8"/>' +
        '<path d="M7 -3 L12 -15 L19 -10 L15 -1 Z" fill="' + kleur + '" stroke="#e2d3ee" stroke-width=".8"/><ellipse cx="16.5" cy="-11" rx="5.5" ry="4" fill="' + kleur + '" stroke="#e2d3ee" stroke-width=".8"/>' +
        '<path d="M10 -15 Q4 -12 6 -3" stroke="' + manen + '" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M-12 -1 Q-19 2 -16 10" stroke="' + manen + '" stroke-width="3" stroke-linecap="round" fill="none"/>' +
        '<circle cx="17.5" cy="-12" r="1" fill="#2b2440"/><rect x="-5" y="-7" width="9" height="6" rx="2" fill="' + manen + '"/></g></g>';
    }
    return '<svg class="fig2" style="width:1.2em;height:1.3em" viewBox="0 0 120 130" aria-hidden="true">' +
      '<rect x="55" y="44" width="10" height="72" fill="#ffbf3c"/><path d="M55 54 l10 8 M55 70 l10 8 M55 86 l10 8 M55 102 l10 8" stroke="#ff8fc0" stroke-width="2.5"/>' +
      paard(30, '#fff', '#ff6fa8', 'paard op', false) + paard(90, '#fff', '#7fb8f7', 'paard neer', true) +
      dak + '<path d="M60 10 L8 44 H112 Z" fill="none" stroke="#e0489a" stroke-width="1.2" stroke-linejoin="round"/>' + rand +
      '<path d="M60 10 V-1" stroke="#8e5bd0" stroke-width="1.6" transform="translate(0 2)"/><path d="M60 2 l11 3.5 -11 3.5 Z" fill="#ff6fa8"/><circle cx="60" cy="11" r="3.5" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<rect x="8" y="112" width="104" height="9" rx="4" fill="#b388ee"/><rect x="4" y="119" width="112" height="9" rx="4.5" fill="#8e5bd0"/>' +
      '<g fill="#ffd166"><circle class="twinkel" cx="20" cy="123.5" r="2"/><circle cx="40" cy="123.5" r="2"/><circle class="twinkel" cx="60" cy="123.5" r="2"/><circle cx="80" cy="123.5" r="2"/><circle class="twinkel" cx="100" cy="123.5" r="2"/></g></svg>';
  }
  function bankTekening() {
    return '<svg class="fig2" style="width:1.5em;height:.97em" viewBox="0 0 140 90" aria-hidden="true">' +
      '<rect x="20" y="76" width="7" height="11" rx="2" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/><rect x="113" y="76" width="7" height="11" rx="2" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<path d="M16 62 V30 Q16 10 42 12 Q56 2 70 10 Q84 2 98 12 Q124 10 124 30 V62 Z" fill="#b388ee" stroke="#8e5bd0" stroke-width="1.2"/>' +
      '<g fill="#8e5bd0"><circle cx="44" cy="30" r="2"/><circle cx="70" cy="26" r="2"/><circle cx="96" cy="30" r="2"/><circle cx="57" cy="42" r="2"/><circle cx="83" cy="42" r="2"/></g>' +
      '<rect x="24" y="48" width="45" height="22" rx="8" fill="#d9bdf8" stroke="#b592ea" stroke-width="1"/><rect x="71" y="48" width="45" height="22" rx="8" fill="#d9bdf8" stroke="#b592ea" stroke-width="1"/>' +
      '<rect x="18" y="66" width="104" height="13" rx="5" fill="#9a63dc"/>' +
      '<rect x="3" y="36" width="25" height="44" rx="12" fill="#9a63dc" stroke="#7a44c0" stroke-width="1.2"/><rect x="112" y="36" width="25" height="44" rx="12" fill="#9a63dc" stroke="#7a44c0" stroke-width="1.2"/>' +
      '<circle cx="15.5" cy="47" r="5" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/><circle cx="124.5" cy="47" r="5" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<path d="M96 60 c-11 -7.5 -11 -18 -5.5 -18 c3 0 5.5 2.4 5.5 5.2 c0 -2.8 2.5 -5.2 5.5 -5.2 c5.5 0 5.5 10.5 -5.5 18 Z" fill="#ff8fc0" stroke="#e0489a" stroke-width="1"/></svg>';
  }
  function zwaanTekening() {
    return '<svg class="fig2" style="width:1.15em;height:1.05em" viewBox="0 0 110 100" aria-hidden="true">' +
      '<ellipse cx="56" cy="86" rx="46" ry="7" fill="#9bdcf7" opacity=".75"/><path d="M18 88 q8 -3 16 0 M70 91 q8 -3 16 0" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M22 70 Q20 50 48 47 Q74 44 90 56 Q104 60 98 72 Q92 84 60 86 Q30 86 22 70 Z" fill="#fff" stroke="#d9d0ea" stroke-width="1.3"/>' +
      '<path d="M44 62 Q58 34 92 42 Q82 50 90 56 Q74 54 80 64 Q62 60 52 72 Z" fill="#f4eefb" stroke="#d9d0ea" stroke-width="1.2"/><path d="M56 58 Q66 46 80 46 M62 64 Q70 56 80 56" stroke="#d9d0ea" stroke-width="1.1" fill="none"/>' +
      '<g class="knik" style="transform-origin:30px 66px"><path d="M32 68 Q10 52 22 32 Q31 20 25 13" stroke="#d9d0ea" stroke-width="12.5" stroke-linecap="round" fill="none"/><path d="M32 68 Q10 52 22 32 Q31 20 25 13" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none"/>' +
      '<circle cx="24" cy="13" r="8" fill="#fff" stroke="#d9d0ea" stroke-width="1.2"/><path d="M17.5 11 L4 15.5 L17 18 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".7"/><path d="M17.5 11 l3 1.5 -1.5 4.5 -2 1 Z" fill="#2b2440"/>' +
      '<circle cx="23.5" cy="11" r="1.5" fill="#2b2440"/><circle cx="24" cy="10.5" r=".5" fill="#fff"/>' +
      '<path d="M19.5 6 L20 -2 L23.5 3 L26.5 -3 L28.5 3.5 L32 0 L31 8 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".7" stroke-linejoin="round"/></g></svg>';
  }
  function pianoTekening() {
    var toetsen = '', x;
    for (x = 19.5; x < 118; x += 7.5) toetsen += 'M' + x + ' 61 v11 ';
    var zwart = [17, 24.5, 39.5, 47, 54.5, 69.5, 77, 92, 99.5, 107].map(function (z) { return '<rect x="' + z + '" y="61" width="4.5" height="6.5" rx="1" fill="#2b2440"/>'; }).join('');
    function noot(x, y, kleur) { return '<g class="twinkel"><ellipse cx="' + x + '" cy="' + y + '" rx="4" ry="3" fill="' + kleur + '" transform="rotate(-20 ' + x + ' ' + y + ')"/><path d="M' + (x + 3.4) + ' ' + (y - 1) + ' v-13 q4 1 5 5" stroke="' + kleur + '" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>'; }
    return '<svg class="fig2" style="width:1.4em;height:1.24em" viewBox="0 -10 130 115" aria-hidden="true">' +
      '<rect x="14" y="80" width="11" height="22" rx="3" fill="#c0396b"/><rect x="105" y="80" width="11" height="22" rx="3" fill="#c0396b"/>' +
      '<rect x="56" y="92" width="5" height="9" rx="2" fill="#ffd166"/><rect x="69" y="92" width="5" height="9" rx="2" fill="#ffd166"/><path d="M58.5 82 v11 M71.5 82 v11" stroke="#e0a100" stroke-width="1.2"/>' +
      '<rect x="10" y="20" width="110" height="64" rx="7" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.3"/><rect x="6" y="14" width="118" height="11" rx="5" fill="#e0489a"/>' +
      '<path d="M22 34 h14 M94 34 h14" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/><path d="M29 44 c-5 -3.4 -5 -8 -2.5 -8 c1.4 0 2.5 1.1 2.5 2.4 c0 -1.3 1.1 -2.4 2.5 -2.4 c2.5 0 2.5 4.6 -2.5 8 Z M101 44 c-5 -3.4 -5 -8 -2.5 -8 c1.4 0 2.5 1.1 2.5 2.4 c0 -1.3 1.1 -2.4 2.5 -2.4 c2.5 0 2.5 4.6 -2.5 8 Z" fill="#ffd6e9"/>' +
      '<rect x="46" y="28" width="38" height="24" rx="2" fill="#fff" stroke="#e3d6ee" stroke-width="1"/><path d="M50 35 h30 M50 40 h30 M50 45 h30" stroke="#cdbfe0" stroke-width=".9"/><circle cx="56" cy="40" r="1.8" fill="#2b2440"/><circle cx="65" cy="35" r="1.8" fill="#2b2440"/><circle cx="74" cy="45" r="1.8" fill="#2b2440"/>' +
      '<rect x="5" y="56" width="120" height="20" rx="4" fill="#e0489a"/><rect x="12" y="60" width="106" height="13" rx="1.5" fill="#fff"/><path d="' + toetsen + '" stroke="#cdbfe0" stroke-width=".8"/>' + zwart +
      noot(26, 6, '#8e5bd0') + noot(62, -1, '#ff6fa8') + noot(98, 6, '#4aa3df') + '</svg>';
  }
  // een hele kat, zittend, met een staart die kwispelt; de kleuren maken er een rode kat, een grijze poes of een zwarte kat van
  function katTekening(vacht, licht, streep, oog) {
    var ogen = [39.5, 60.5].map(function (x) {
      return '<g class="oog" style="transform-origin:' + x + 'px 38px"><ellipse cx="' + x + '" cy="38" rx="5.2" ry="6" fill="' + oog + '"/><ellipse cx="' + x + '" cy="38.3" rx="2" ry="4.7" fill="#1d1430"/><circle cx="' + (x + 1.6) + '" cy="35.8" r="1.3" fill="#fff"/></g>';
    }).join('');
    return '<svg class="fig2" style="width:1.1em;height:1.19em" viewBox="0 0 102 110" aria-hidden="true">' +
      '<g class="staart" style="transform-origin:70px 94px"><path d="M68 94 Q94 96 91 70 Q89 59 95 53" stroke="' + vacht + '" stroke-width="8.5" stroke-linecap="round" fill="none"/><path d="M92.3 60 Q91.5 56.5 95 53" stroke="' + licht + '" stroke-width="8.5" stroke-linecap="round" fill="none"/></g>' +
      '<ellipse cx="33" cy="101" rx="11" ry="6" fill="' + vacht + '"/><ellipse cx="67" cy="101" rx="11" ry="6" fill="' + vacht + '"/>' +
      '<path d="M27 101 Q20 62 50 54 Q80 62 73 101 Q50 108 27 101 Z" fill="' + vacht + '"/>' +
      '<path d="M28 78 q5 1.5 8 -1 M27.5 86 q5 1.5 8 -1 M74 78 q-5 1.5 -8 -1 M74.5 86 q-5 1.5 -8 -1" stroke="' + streep + '" stroke-width="2.2" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="50" cy="84" rx="13" ry="17" fill="' + licht + '"/>' +
      '<rect x="40.5" y="76" width="9" height="26" rx="4.5" fill="' + vacht + '"/><rect x="50.5" y="76" width="9" height="26" rx="4.5" fill="' + vacht + '"/>' +
      '<ellipse cx="45" cy="102.5" rx="6.5" ry="4.3" fill="' + licht + '"/><ellipse cx="55" cy="102.5" rx="6.5" ry="4.3" fill="' + licht + '"/>' +
      '<path d="M43 101.5 v3 M47 101.5 v3 M53 101.5 v3 M57 101.5 v3" stroke="' + streep + '" stroke-width=".9" stroke-linecap="round" opacity=".7"/>' +
      '<g class="knik" style="transform-origin:50px 58px">' +
      '<path d="M26 32 L27 5 L46 21 Z" fill="' + vacht + '"/><path d="M74 32 L73 5 L54 21 Z" fill="' + vacht + '"/><path d="M30 25 L30.5 12 L40 20.5 Z" fill="#ffb3cf"/><path d="M70 25 L69.5 12 L60 20.5 Z" fill="#ffb3cf"/>' +
      '<ellipse cx="50" cy="38" rx="27" ry="22.5" fill="' + vacht + '"/>' +
      '<path d="M50 16.5 v8 M43.5 17.5 l1.5 6.5 M56.5 17.5 l-1.5 6.5 M24.5 36 l6 1 M25.5 43 l5.5 -.5 M75.5 36 l-6 1 M74.5 43 l-5.5 -.5" stroke="' + streep + '" stroke-width="2.3" stroke-linecap="round"/>' +
      ogen +
      '<ellipse cx="45" cy="48.5" rx="7" ry="5.3" fill="' + licht + '"/><ellipse cx="55" cy="48.5" rx="7" ry="5.3" fill="' + licht + '"/>' +
      '<path d="M47.3 43.8 h5.4 l-2.7 3.3 Z" fill="#ff7fa8"/><path d="M50 47 v2 M50 49 q-2.8 3 -5.5 .6 M50 49 q2.8 3 5.5 .6" stroke="#5a3d4a" stroke-width="1" stroke-linecap="round" fill="none"/>' +
      '<path d="M39 47.5 l-13 -2.5 M39 50 l-13 2 M61 47.5 l13 -2.5 M61 50 l13 2" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".95"/>' +
      '<circle cx="33" cy="46" r="3.3" fill="#ff9fb8" opacity=".5"/><circle cx="67" cy="46" r="3.3" fill="#ff9fb8" opacity=".5"/></g>' +
      '<path d="M34.5 59.5 Q50 68 65.5 59.5" stroke="#ff6fa8" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="50" cy="66.5" r="3.4" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/><circle cx="50" cy="67.5" r=".9" fill="#a8744f"/></svg>';
  }
  function eenhoornTekening() {
    function been(x, voor, ab) {
      return '<g class="been ' + ab + (voor ? ' voor' : '') + '" style="transform-origin:' + (x + 4.5) + 'px 82px"><rect x="' + x + '" y="78" width="9" height="32" rx="4" fill="' + (voor ? '#fff' : '#efe6f7') + '" stroke="#e2d3ee" stroke-width="1"/>' +
        '<rect x="' + (x - 0.6) + '" y="106.5" width="10.2" height="7.5" rx="2.6" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/></g>';
    }
    return '<svg class="fig2" style="width:1.38em;height:1.3em" viewBox="0 -12 140 132" aria-hidden="true">' +
      '<g class="staart" style="transform-origin:31px 60px"><path d="M30 56 Q4 58 8 94 Q18 80 32 76 Z" fill="#ff8fc0"/><path d="M30 60 Q14 70 18 100 Q26 86 34 78 Z" fill="#b388ee"/><path d="M30 64 Q22 76 27 96 Q31 86 36 80 Z" fill="#7fd3f7"/></g>' +
      been(40, false, 'a') + been(84, false, 'b') +
      '<ellipse cx="66" cy="68" rx="38" ry="22" fill="#fff" stroke="#e2d3ee" stroke-width="1.2"/><path d="M31 75 Q66 97 101 75 Q93 91 66 90 Q39 91 31 75 Z" fill="#f1e8f9"/>' +
      '<path d="M56 58 l1.8 4 4.2 .5 -3.2 2.9 .9 4.2 -3.7 -2.2 -3.7 2.2 .9 -4.2 -3.2 -2.9 4.2 -.5 Z" fill="#ff8fc0"/><path d="M70 70 l1.1 2.5 2.7 .3 -2 1.8 .6 2.7 -2.4 -1.4 -2.4 1.4 .6 -2.7 -2 -1.8 2.7 -.3 Z" fill="#b388ee"/><circle cx="44" cy="70" r="1.6" fill="#7fd3f7"/>' +
      been(52, true, 'b') + been(95, true, 'a') +
      '<g class="knik" style="transform-origin:94px 70px">' +
      '<path d="M86 64 Q90 38 103 27 L121 44 Q108 56 105 78 Z" fill="#fff"/>' +
      '<path d="M102 23 L103 7 L112 19 Z" fill="#fff" stroke="#e2d3ee" stroke-width="1"/><path d="M104 20 L104.5 12 L109 19 Z" fill="#ffc3dc"/>' +
      '<ellipse cx="112" cy="34" rx="17" ry="13" transform="rotate(22 112 34)" fill="#fff"/><ellipse cx="124" cy="42" rx="9" ry="7.2" fill="#ffe3ef"/>' +
      '<path d="M110 21 L121 -10 L117.5 22 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/><path d="M113 13 l4.5 1.5 M114.5 6 l3.8 1.2 M116.5 -1 l2.6 .9" stroke="#e0a100" stroke-width=".9"/>' +
      '<path class="twinkel" d="M127 -9 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1 Z" fill="#fff"/>' +
      '<path d="M101 22 Q82 24 85 44 Q78 54 87 66 Q97 54 96 40 Q105 33 101 22 Z" fill="#ff8fc0"/><path d="M97 26 Q88 32 90 46 Q86 54 90 60 Q94 50 94 40 Q99 34 97 26 Z" fill="#b388ee"/><path d="M95 32 Q91 40 92.5 50" stroke="#7fd3f7" stroke-width="1.6" stroke-linecap="round" fill="none"/>' +
      '<path d="M106 19 Q96 14 93 27 Q101 29 106 19 Z" fill="#7fd3f7"/><path d="M108 21 Q114 25 112 31 Q106 28 104 22 Z" fill="#ff8fc0"/>' +
      '<g class="oog" style="transform-origin:116px 33px"><ellipse cx="116" cy="33" rx="3" ry="3.6" fill="#2b2440"/><circle cx="117" cy="31.7" r="1.1" fill="#fff"/><circle cx="115.2" cy="34.6" r=".5" fill="#fff"/></g>' +
      '<path d="M112.7 30 l-2.2 -1.3 M113.8 28.6 l-1.3 -2 M115.5 28 l-.4 -2.2" stroke="#2b2440" stroke-width=".9" stroke-linecap="round"/>' +
      '<circle cx="119.5" cy="41" r="3.2" fill="#ff9fb8" opacity=".55"/><circle cx="128.5" cy="41.5" r="1" fill="#c79bb3"/><path d="M122 46 Q126 48.5 130 46" stroke="#c0396b" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
      '<circle cx="90" cy="60" r="2.8" fill="#ff6fa8"/><circle cx="95.5" cy="64.5" r="2.8" fill="#ffd166"/><circle cx="101" cy="68.5" r="2.8" fill="#ff6fa8"/><circle cx="105" cy="73.5" r="2.5" fill="#b388ee"/></g></svg>';
  }
  function heldTekening(zit) { return staat.held === 'prins' ? prinsTekening(zit) : prinsesTekening(zit); }
  // Wat de prinses of prins kan dragen: sleep het op de figuur en het gaat aan; een tik op de figuur legt het weer neer.
  var DRAAGBAAR = { kroon: 'draagt de kroon', strik: 'heeft de strik om', toverstaf: 'heeft de toverstaf', ballon: 'houdt de ballon vast' };
  // Waar de prinses of prins is: 'bed' (ligt erin), 'bank' of 'troon' (zit erop), of gewoon staand.
  function heldPose(d) {
    var k = staat.kasteel;
    if (!d.prinses) return '';
    if ((k.heldIn === 'bed' || k.heldIn === 'bank') && d[k.heldIn]) return k.heldIn;
    if (k.heldIn === 'troon' && d === k.binnen) return 'troon';
    return '';
  }
  function opBank(d) { return [d.bank[0], Math.round((d.bank[1] - 6) * 10) / 10]; }
  // Na het neerzetten: iets draagbaars op de figuur gaat aan; de figuur bij het bed gaat liggen, bij de bank of de troon zitten.
  function zetNeer(id, d) {
    var k = staat.kasteel, wie = staat.held === 'prins' ? 'De prins' : 'De prinses', p = d[id], h = d.prinses;
    if ((id === 'bed' || id === 'bank') && k.heldIn === id && h) { d.prinses = id === 'bed' ? d.bed.slice() : opBank(d); return; }   // het meubel verhuist met de figuur erop
    if (DRAAGBAAR[id] && h && heldPose(d) !== 'bed' && Math.abs(p[0] - h[0]) < 7 && Math.abs(p[1] - h[1]) < 14) {
      delete d[id]; k.draagt.push(id); zetHeld(); spreek(wie + ' ' + DRAAGBAAR[id] + '.'); return;
    }
    if (id !== 'prinses') return;
    k.heldIn = '';
    if (d.bed && Math.abs(p[0] - d.bed[0]) < 11 && Math.abs(p[1] - d.bed[1]) < 14) { k.heldIn = 'bed'; d.prinses = d.bed.slice(); spreek(wie + ' gaat slapen. Welterusten!'); }
    else if (d.bank && Math.abs(p[0] - d.bank[0]) < 10 && Math.abs(p[1] - d.bank[1]) < 13) { k.heldIn = 'bank'; d.prinses = opBank(d); spreek(wie + ' zit op de bank.'); }
    else if (d === k.binnen && Math.abs(p[0] - 50) < 9 && p[1] > 34 && p[1] < 68) { k.heldIn = 'troon'; d.prinses = [50, 46]; spreek(wie + ' zit op de troon.'); }
  }
  // tik op de figuur: het laatste wat hij of zij draagt gaat af en ligt ernaast
  function zetAf(d) {
    var id = staat.kasteel.draagt.pop(), h = d.prinses;
    d[id] = [Math.min(95, Math.round(h[0] + 9)), Math.min(93, Math.round(h[1] + 6))];
    zetHeld();
    return id;
  }
  // zet de prinses of de prins in de lijst, naar de keuze in het ouderdeel
  function zetHeld() { var p = spul('prinses'); p[1] = heldTekening(); p[2] = staat.held === 'prins' ? 'een prins' : 'een prinses'; }
  // Grote en kleine prijzen wisselen elkaar af: na een paar kleine dingen komt er steeds een grote prijs.
  var GROOT = ['eenhoorn', 'prinses', 'bed', 'regenboog', 'taart', 'fee', 'draaimolen', 'bank', 'zwaan', 'piano'];
  function isGroot(id) { return GROOT.indexOf(id) >= 0; }
  var SPULLEN = [   // id, plaatje, naam voor de stem. Bij elk nieuw level komt het eerstvolgende ding vrij dat ze nog niet heeft.
    ['kat', katTekening('#f6a23c', '#ffe6c2', '#d97b1c', '#6cc777'), 'een kat'], ['eenhoorn', eenhoornTekening(), 'een eenhoorn'], ['tulp', '&#127799;', 'een tulp'], ['strik', strikTekening(), 'een strik'],
    ['prinses', prinsesTekening(), 'een prinses'], ['roos', '&#127801;', 'een roos'], ['beer', '&#129528;', 'een knuffelbeer'], ['kroon', kroonTekening(), 'een kroon'],
    ['bed', bedTekening(), 'een bed'], ['poes', katTekening('#bdb8cc', '#ffffff', '#928ca8', '#5ab0e6'), 'een poes'], ['ballon', ballonTekening(), 'een ballon'], ['vlinder', '&#129419;', 'een vlinder'],
    ['regenboog', regenboogTekening(), 'een regenboog'], ['spiegel', '&#129694;', 'een spiegel'], ['zonnebloem', '&#127803;', 'een zonnebloem'], ['konijn', '&#128048;', 'een konijn'],
    ['taart', taartTekening(), 'een taart'], ['ster', '&#127775;', 'een ster'], ['schilderij', '&#128444;&#65039;', 'een schilderij'], ['cadeau', '&#127873;', 'een cadeau'],
    ['fee', feeTekening(), 'een fee'], ['zwartekat', katTekening('#463e5e', '#6a6288', '#2b2440', '#ffd166'), 'een zwarte kat'], ['bloesem', '&#127800;', 'een bloem'], ['kaars', '&#128367;&#65039;', 'een kaars'],
    ['draaimolen', draaimolenTekening(), 'een draaimolen'], ['diamant', '&#128142;', 'een diamant'], ['cupcake', '&#129473;', 'een cakeje'], ['maan', '&#127769;', 'een maan'],
    ['bank', bankTekening(), 'een bank'], ['paddenstoel', '&#127812;', 'een paddenstoel'], ['toverstaf', toverstafTekening(), 'een toverstaf'], ['boeket', '&#128144;', 'een bos bloemen'],
    ['zwaan', zwaanTekening(), 'een zwaan'], ['duif', '&#128330;&#65039;', 'een duif'], ['jurk', '&#128087;', 'een jurk'], ['plant', '&#129716;', 'een plant'],
    ['schoentje', '&#128096;', 'een schoentje'], ['boeken', '&#128218;', 'een stapel boeken'], ['theepot', '&#129750;', 'een theepot'], ['piano', pianoTekening(), 'een piano']
  ];
  // hoe groot een ding is ten opzichte van de rest
  var MAAT = { kat: 1.15, poes: 1.15, zwartekat: 1.15, roos: 0.68, tulp: 0.8, prinses: 1.35, eenhoorn: 1.35, bed: 1.5, bank: 1.9, piano: 1.2, draaimolen: 1.5, fee: 1.1, taart: 1.1, zwaan: 1.1, regenboog: 1.25, kroon: 0.8, kaars: 0.8, schoentje: 0.75, cupcake: 0.75, theepot: 0.8, strik: 0.8, diamant: 0.75 };
  // volgorde van voor de binnenkant er was: daarmee wordt bepaald wat iemand al had
  var OUDE_VOLGORDE = ['kat', 'eenhoorn', 'tulp', 'prinses', 'regenboog', 'roos', 'kroon', 'poes', 'vlinder', 'fee', 'zonnebloem', 'strik', 'konijn', 'ster', 'zwartekat', 'bloesem', 'zwaan', 'diamant', 'draaimolen', 'maan', 'paddenstoel', 'toverstaf', 'taart', 'duif'];
  // zoveel rondjes zijn er in totaal nodig voor level 1, 2, 3 enzovoort: eerst snel, daarna rustiger
  var LEVEL_BIJ = [0, 1, 2, 3, 5, 7, 9, 11, 13, 16, 19, 22, 25, 28, 31, 35, 39, 43, 47, 51, 56, 61, 66, 71, 76, 81, 86, 91, 96, 101, 107, 113, 119, 125, 131, 137, 144, 151, 158, 165];
  // plekken op de plaat in procenten: lucht, torens, tuin
  var PLEKKEN = [[10, 14], [30, 9], [70, 9], [90, 14], [35, 54], [50, 39], [65, 54], [9, 62], [19, 84], [35, 89], [50, 86], [65, 89], [81, 84], [91, 62]];
  // De plaat: lucht en zon, bergen, heuvels, vijver met fontein, bomen en het kasteel. Alles is getekend, zodat het
  // op elk scherm scherp blijft. Wat beweegt (vlaggen, wolken, vlinders, vogels, hartjes) krijgt een klasse; de
  // beweging zelf staat in style.css.
  function kasteelTekening() {
    function venster(x, y) {
      return '<path d="M' + (x - 5) + ' ' + (y + 9) + ' v-10 a5 5 0 0 1 10 0 v10 Z" fill="#7e48c4"/>' +
        '<path class="gloed" d="M' + (x - 3.4) + ' ' + (y + 7.5) + ' v-8.3 a3.4 3.4 0 0 1 6.8 0 v8.3 Z" fill="#fff1a8"/>' +
        '<path d="M' + x + ' ' + (y - 4) + ' v11.5 M' + (x - 3.4) + ' ' + (y + 2) + ' h6.8" stroke="#7e48c4" stroke-width=".9"/>';
    }
    function dak(x, y, b, h) {   // punt boven op x, y; b is de halve breedte, h de hoogte
      var pannen = [0.45, 0.72].map(function (t) {
        return '<path d="M' + (x - b * t) + ' ' + (y + h * t) + ' q' + (b * t) + ' ' + (5 * t) + ' ' + (2 * b * t) + ' 0" fill="none" stroke="#6f3fb5" stroke-width=".8" opacity=".35"/>';
      }).join('');
      return '<path d="M' + (x - b) + ' ' + (y + h) + ' L' + x + ' ' + y + ' L' + (x + b) + ' ' + (y + h) + ' Q' + x + ' ' + (y + h + 5) + ' ' + (x - b) + ' ' + (y + h) + ' Z" fill="url(#kd)"/>' + pannen +
        '<path d="M' + (x - b * 0.55) + ' ' + (y + h * 0.9) + ' L' + (x - 1) + ' ' + (y + 5) + '" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".38"/>' +
        '<path d="M' + x + ' ' + (y + 1) + ' v-13" stroke="#7e48c4" stroke-width="1.5" stroke-linecap="round"/>' +
        '<path class="vlag" d="M' + x + ' ' + (y - 12) + ' q5 -2 10 2.5 q-5 1 -10 4.5 Z" fill="#ff6fa8"/>' +
        '<circle cx="' + x + '" cy="' + (y + 1) + '" r="2" fill="#ffd166"/>';
    }
    function toren(x, y, b, onder, vul) {
      return '<rect x="' + (x - b) + '" y="' + y + '" width="' + (2 * b) + '" height="' + (onder - y) + '" fill="url(#' + vul + ')"/>' +
        '<rect x="' + (x - b - 2) + '" y="' + (y - 1) + '" width="' + (2 * b + 4) + '" height="5" rx="2" fill="#e58fbb"/>';
    }
    function boom(x, y, s) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g class="zwaai"><rect x="-3" y="-2" width="6" height="22" rx="2" fill="#a8744f"/>' +
        '<circle cx="0" cy="-14" r="16" fill="#62bd6b"/><circle cx="-12" cy="-5" r="11" fill="#6fc876"/><circle cx="12" cy="-5" r="11" fill="#58b062"/>' +
        '<g fill="#ffb3d4"><circle cx="-8" cy="-16" r="2.4"/><circle cx="6" cy="-20" r="2.4"/><circle cx="12" cy="-6" r="2.4"/><circle cx="-13" cy="-3" r="2.4"/><circle cx="1" cy="-8" r="2.4"/></g></g></g>';
    }
    function struik(x, y) {
      return '<circle cx="' + x + '" cy="' + y + '" r="7" fill="#58b062"/><circle cx="' + (x + 8) + '" cy="' + (y + 2) + '" r="6" fill="#6fc876"/>' +
        '<g fill="#ff8fbd"><circle cx="' + (x - 2) + '" cy="' + (y - 2) + '" r="1.6"/><circle cx="' + (x + 4) + '" cy="' + (y + 1) + '" r="1.6"/><circle cx="' + (x + 10) + '" cy="' + (y + 1) + '" r="1.6"/></g>';
    }
    function vlinder(klasse, links, rechts) {
      return '<g class="vlinder ' + klasse + '"><g class="vleugels"><ellipse cx="-2.6" cy="-.6" rx="2.8" ry="3.6" fill="' + links + '"/><ellipse cx="2.6" cy="-.6" rx="2.8" ry="3.6" fill="' + rechts + '"/></g>' +
        '<rect x="-.5" y="-3" width="1" height="6" rx=".5" fill="#5b3b8c"/></g>';
    }
    var stralen = '';
    for (var i = 0; i < 12; i++) {
      var h = i * Math.PI / 6;
      stralen += 'M' + (250 + 18 * Math.cos(h)).toFixed(1) + ' ' + (36 + 18 * Math.sin(h)).toFixed(1) + ' L' + (250 + 26 * Math.cos(h)).toFixed(1) + ' ' + (36 + 26 * Math.sin(h)).toFixed(1) + ' ';
    }
    var fonkels = [[22, 20], [96, 12], [142, 30], [205, 14], [284, 70], [60, 74], [232, 84], [118, 26], [182, 24], [150, 8]].map(function (p) {
      return '<path d="M' + p[0] + ' ' + (p[1] - 4) + ' l1.2 2.8 2.8 1.2 -2.8 1.2 -1.2 2.8 -1.2 -2.8 -2.8 -1.2 2.8 -1.2 Z"/>';
    }).join('');
    var bloemen = [[14, 190, '#fff'], [96, 178, '#ffd166'], [84, 192, '#ff8fbd'], [206, 176, '#fff'], [222, 190, '#ffd166'], [246, 172, '#ff8fbd'], [288, 186, '#fff'], [198, 194, '#ff8fbd'], [270, 196, '#ffd166'], [110, 196, '#fff']].map(function (b) {
      return '<g class="bloem"><path d="M' + b[0] + ' ' + (b[1] + 5) + ' V' + b[1] + '" stroke="#4fa35a" stroke-width="1"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="2.4" fill="' + b[2] + '"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r=".9" fill="#f29f05"/></g>';
    }).join('');
    var dennen = '', hek = '', perk = '', x, t, y;
    for (x = 3; x < 300; x += 8.5) { y = 119 + 5 * Math.sin(x / 46 + 1); dennen += '<path d="M' + (x - 4) + ' ' + y.toFixed(1) + ' l4 -' + (9 + (x * 7 % 5)) + ' l4 ' + (9 + (x * 7 % 5)) + ' Z" fill="' + (Math.round(x) % 2 ? '#7fcb8c' : '#6bbd80') + '"/>'; }
    for (x = 2; x < 300; x += 5.5) {
      if (x > 66 && x < 232) continue;   // voor het kasteel staat geen hek
      if (x < 170) { t = x / 170; y = 152 - 32 * t * (1 - t); } else { t = (x - 170) / 130; y = (1 - t) * (1 - t) * 152 + 2 * t * (1 - t) * 168 + t * t * 148; }
      hek += '<path d="M' + x + ' ' + (y + 3).toFixed(1) + ' v-9 l1.4 -2 l1.4 2 v9 Z"/>';
    }
    ['#ff6fa8', '#ffd166', '#fff', '#b388ee', '#ff8fc0'].forEach(function (kleur, i) {
      [108 + i * 4.6, 172 + i * 4.6].forEach(function (bx) {
        perk += '<g class="bloem"><path d="M' + bx + ' 176 v-6" stroke="#4fa35a" stroke-width="1"/><ellipse cx="' + bx + '" cy="169" rx="1.9" ry="2.5" fill="' + kleur + '"/></g>';
      });
    });
    function lantaarn(lx) {
      return '<rect x="' + (lx - 0.9) + '" y="158" width="1.8" height="14" fill="#6f3fb5"/><circle class="gloed" cx="' + lx + '" cy="156" r="6" fill="#fff1a8" opacity=".4"/><circle cx="' + lx + '" cy="156" r="3" fill="#fff1a8" stroke="#6f3fb5" stroke-width=".8"/>';
    }
    function vaandel(vx) {
      return '<path d="M' + (vx - 4) + ' 105 h8 v15 l-4 -3.5 -4 3.5 Z" fill="#ff6fa8"/><circle cx="' + vx + '" cy="110.5" r="1.7" fill="#ffd166"/>';
    }
    var balkonbloemen = '';
    for (x = 133; x <= 167; x += 5.6) balkonbloemen += '<circle cx="' + x.toFixed(1) + '" cy="96.5" r="1.8" fill="' + (Math.round(x) % 2 ? '#ff6fa8' : '#fff') + '"/>';
    var klimop = '<path d="M79 162 Q83 142 80 124 Q85 113 81 103" fill="none" stroke="#4fa35a" stroke-width="1.4"/>' +
      [[80, 154], [82, 144], [80, 134], [81, 124], [83, 115], [82, 107]].map(function (p, i) { return '<ellipse cx="' + (p[0] + (i % 2 ? 2 : -2)) + '" cy="' + p[1] + '" rx="2.2" ry="1.5" fill="#5fb96a"/>'; }).join('');
    var lelies = '<ellipse cx="34" cy="180" rx="5" ry="1.9" fill="#5fb96a"/><ellipse cx="66" cy="181" rx="4.4" ry="1.7" fill="#5fb96a"/><circle cx="34" cy="179.2" r="1.6" fill="#ff8fc0"/><circle cx="66" cy="180.2" r="1.4" fill="#fff"/>' +
      '<g stroke="#4fa35a" stroke-width="1.1" stroke-linecap="round"><path d="M17 178 v-9 M20 179 v-12 M23 178 v-8 M81 180 v-10 M84 181 v-7"/></g><g fill="#a8744f"><ellipse cx="20" cy="166" rx="1.2" ry="2.6"/><ellipse cx="81" cy="169" rx="1.2" ry="2.6"/></g>';
    var luchtballon = '<g class="luchtballon"><path d="M-5.5 7 L-2.4 14 M5.5 7 L2.4 14" stroke="#8a6a4a" stroke-width=".7"/><ellipse cx="0" cy="0" rx="8.5" ry="10" fill="#ff8fc0"/><path d="M-3 -9.4 Q-6 0 -3 9.4 M3 -9.4 Q6 0 3 9.4" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/><rect x="-2.6" y="14" width="5.2" height="4" rx="1" fill="#b98a5a"/></g>';
    var hart = 'M0 3 c-4 -2.6 -4 -6 -2 -6 c1.1 0 2 .9 2 1.8 c0 -.9 .9 -1.8 2 -1.8 c2 0 2 3.4 -2 6 Z';
    var hartjes = [[143, 'h1'], [150, 'h2'], [157, 'h3']].map(function (p) {
      return '<g transform="translate(' + p[0] + ' 76)"><path class="hartje ' + p[1] + '" d="' + hart + '" fill="#ff6fa8"/></g>';
    }).join('');
    return '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<radialGradient id="kz"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe98f"/><stop offset="1" stop-color="#ffe98f" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ea93"/><stop offset="1" stop-color="#68c26a"/></linearGradient>' +
      '<linearGradient id="km" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4a9cc"/><stop offset=".45" stop-color="#ffdcec"/><stop offset="1" stop-color="#ee9cc3"/></linearGradient>' +
      '<linearGradient id="kl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f9c3dc"/><stop offset=".45" stop-color="#fff0f7"/><stop offset="1" stop-color="#f6b5d3"/></linearGradient>' +
      '<linearGradient id="kd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a06be0"/><stop offset=".42" stop-color="#cfa6f5"/><stop offset="1" stop-color="#7a44c0"/></linearGradient>' +
      '<linearGradient id="kw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9e2fa"/><stop offset="1" stop-color="#6fc3ee"/></linearGradient></defs>' +
      '<circle class="zonnegloed" cx="250" cy="36" r="40" fill="url(#kz)"/><path class="stralen" d="' + stralen + '" stroke="#ffe98f" stroke-width="2.4" stroke-linecap="round" opacity=".85"/><circle cx="250" cy="36" r="13" fill="#fff3b0"/>' +
      '<g class="fonkel" fill="#fff">' + fonkels + '</g>' +
      '<g class="wolk" fill="#fff" opacity=".93"><ellipse cx="52" cy="46" rx="24" ry="8"/><ellipse cx="68" cy="40" rx="16" ry="8"/><ellipse cx="40" cy="41" rx="12" ry="6"/></g>' +
      '<g class="wolk traag" fill="#fff" opacity=".88"><ellipse cx="206" cy="66" rx="20" ry="6.5"/><ellipse cx="194" cy="61" rx="13" ry="6"/></g>' +
      luchtballon + '<g fill="none" stroke="#6b4f9c" stroke-width="1.2" stroke-linecap="round"><path class="vogel" d="M0 0 q3 -3.5 6 0 q3 -3.5 6 0"/><g transform="translate(0 22)"><path class="vogel laat" d="M0 0 q2.4 -3 5 0 q2.4 -3 5 0"/></g></g>' +
      '<path d="M0 120 L34 92 L58 108 L92 80 L128 110 L172 104 L214 78 L250 106 L276 94 L300 108 V200 H0 Z" fill="#c4acec" opacity=".75"/>' +
      '<path d="M84 87 L92 80 L101 88 L94 86 L90 90 Z M206 85 L214 78 L223 86 L216 84 L212 88 Z" fill="#fff" opacity=".8"/>' +
      dennen + '<path d="M0 128 Q70 106 150 122 T300 118 V200 H0 Z" fill="#a9e092"/>' +
      '<path d="M0 152 Q90 136 170 152 T300 148 V200 H0 Z" fill="url(#kg)"/><g fill="#fff" stroke="#e7dcc9" stroke-width=".4">' + hek + '</g>' +
      boom(26, 138, 1) + boom(276, 136, 1.05) + boom(246, 142, 0.7) + boom(56, 144, 0.62) +
      '<ellipse cx="50" cy="178" rx="36" ry="11" fill="#5fb0dc"/><ellipse cx="50" cy="176.5" rx="35" ry="10.5" fill="url(#kw)"/><ellipse class="glinster" cx="42" cy="173" rx="15" ry="3" fill="#fff" opacity=".55"/>' +
      '<ellipse class="rimpel" cx="50" cy="177" rx="8" ry="2.4" fill="none" stroke="#fff" stroke-width=".8"/><ellipse class="rimpel later" cx="50" cy="177" rx="8" ry="2.4" fill="none" stroke="#fff" stroke-width=".8"/>' +
      '<g class="fontein" fill="none" stroke="#e6f7ff" stroke-width="1.7" stroke-linecap="round"><path d="M50 177 q-7 -24 -13 -1"/><path d="M50 177 q7 -24 13 -1"/><path d="M50 177 v-15"/></g>' +
      lelies + '<ellipse cx="150" cy="163" rx="82" ry="6" fill="#3f8f4d" opacity=".3"/>' +
      '<path d="M137 162 Q131 182 106 200 H192 Q168 182 163 162 Z" fill="#f9e8c2"/>' +
      '<g fill="#ecd3a0"><ellipse cx="146" cy="170" rx="4" ry="1.6"/><ellipse cx="156" cy="178" rx="5" ry="1.8"/><ellipse cx="140" cy="186" rx="5.5" ry="2"/><ellipse cx="160" cy="193" rx="6" ry="2.2"/></g>' +
      toren(87, 100, 10, 162, 'km') + toren(213, 100, 10, 162, 'km') + dak(87, 70, 13, 30) + dak(213, 70, 13, 30) + venster(87, 122) + venster(213, 122) +
      '<rect x="96" y="106" width="108" height="56" fill="url(#km)"/>' +
      '<g fill="#f7bcd9"><rect x="98" y="99" width="8" height="8"/><rect x="132" y="99" width="8" height="8"/><rect x="160" y="99" width="8" height="8"/><rect x="194" y="99" width="8" height="8"/></g>' +
      toren(150, 60, 17, 108, 'kl') + dak(150, 18, 22, 42) +
      '<path class="harthuis" d="M150 90 c-11 -7 -11 -17 -5.5 -17 c3 0 5.5 2.4 5.5 5 c0 -2.6 2.5 -5 5.5 -5 c5.5 0 5.5 10 -5.5 17 Z" fill="#ff6fa8" stroke="#fff" stroke-width="1.6"/>' +
      '<rect x="129" y="104" width="42" height="5" rx="2.5" fill="#e58fbb"/><g stroke="#e58fbb" stroke-width="1.6"><path d="M133 104 v-7 M141 104 v-7 M150 104 v-7 M159 104 v-7 M167 104 v-7 M131 97 h38"/></g>' +
      toren(117, 74, 14, 162, 'km') + toren(183, 74, 14, 162, 'km') + dak(117, 38, 18, 36) + dak(183, 38, 18, 36) +
      venster(117, 92) + venster(183, 92) + venster(117, 128) + venster(183, 128) +
      '<g stroke="#e58fbb" stroke-width="1" opacity=".7"><path d="M106 112 h7 M120 116 h8 M108 148 h8 M121 152 h7 M173 112 h7 M186 116 h8 M174 148 h8 M187 152 h7 M144 68 h7 M152 96 h8"/></g>' +
      '<path d="M135 162 V139 a15 15 0 0 1 30 0 V162 Z" fill="#ffd166"/><path d="M138 162 V139.5 a12 12 0 0 1 24 0 V162 Z" fill="#8e5bd0"/>' +
      '<path d="M150 127.5 V162" stroke="#6f3fb5" stroke-width="1.2"/><circle cx="146.5" cy="148" r="1.5" fill="#ffd166"/><circle cx="153.5" cy="148" r="1.5" fill="#ffd166"/>' +
      vaandel(117) + vaandel(183) + balkonbloemen + klimop + lantaarn(127) + lantaarn(173) + perk +
      hartjes + struik(99, 163) + struik(188, 163) + struik(72, 165) + struik(218, 165) + bloemen +
      vlinder('va', '#ff9fcf', '#c79bf2') + vlinder('vb', '#ffd166', '#ff9fcf') + '</svg>';
  }
  var KASTEEL_SVG = kasteelTekening();
  // hoe een ding op de plaat beweegt: dieren hupsen, bloemen wiegen, wat in de lucht hoort zweeft, de rest glinstert
  var BEWEGING = {
    kat: 'dier', eenhoorn: 'dier', poes: 'dier', konijn: 'dier', zwartekat: 'dier', zwaan: 'dier',
    tulp: 'bloem', roos: 'bloem', zonnebloem: 'bloem', bloesem: 'bloem', paddenstoel: 'bloem',
    bed: 'rust', bank: 'rust', piano: 'rust', draaimolen: 'rust', taart: 'rust',
    regenboog: 'lucht', ballon: 'lucht', vlinder: 'lucht', fee: 'lucht', ster: 'lucht', maan: 'lucht', duif: 'lucht'
  };
  // Het maatje: een dier dat tijdens het rondje naar het kasteel loopt. Ze kiest het zelf uit de dieren die ze heeft.
  var MAATJES = ['kat', 'eenhoorn', 'poes', 'konijn', 'zwartekat', 'zwaan'];
  function vrijeMaatjes() { return SPULLEN.filter(function (x) { return heeft(x[0]) && MAATJES.indexOf(x[0]) >= 0; }); }
  function maatje() {
    var vrij = vrijeMaatjes();
    return vrij.filter(function (x) { return x[0] === staat.maatje; })[0] || vrij.filter(function (x) { return x[0] === 'eenhoorn'; })[0] || vrij[0];
  }
  function confetti() {
    var soorten = ['&#11088;', '&#128150;', '&#10024;', '&#127800;'], uit = '';
    for (var i = 0; i < 24; i++) {
      uit += '<span style="left:' + (2 + Math.random() * 94).toFixed(1) + '%;animation-delay:' + (Math.random() * 1.6).toFixed(2) + 's;font-size:' + (1.2 + Math.random() * 1.4).toFixed(1) + 'rem">' + soorten[i % 4] + '</span>';
    }
    return '<div class="confetti" aria-hidden="true">' + uit + '</div>';
  }
  // De binnenkant: de troonzaal. Ook hier kan ze dingen neerzetten.
  function binnenTekening() {
    var i, x, stippen = '', tegels = '', slinger = '', panelen = '';
    for (var rij = 0; rij < 6; rij++) for (x = 20 + (rij % 2) * 9; x < 284; x += 18) stippen += '<circle cx="' + x + '" cy="' + (16 + rij * 15) + '" r="1.1"/>';
    for (x = -150; x <= 450; x += 50) tegels += 'M' + (150 + (x - 150) * 0.5625).toFixed(1) + ' 130 L' + x + ' 200 ';
    [140, 153, 170, 190].forEach(function (y) { tegels += 'M0 ' + y + ' H300 '; });
    var kleuren = ['#ff6fa8', '#ffd166', '#8e5bd0', '#7fd3f7', '#ff8fc0'];
    for (i = 0, x = 16; x < 284; x += 13, i++) {
      var y = 5 + 5 * Math.sin((x - 16) / 268 * Math.PI * 3);
      slinger += '<path class="vlagje" d="M' + x + ' ' + y.toFixed(1) + ' l4.5 8.5 l4.5 -8.5 Z" fill="' + kleuren[i % 5] + '"/>';
    }
    for (x = 16; x < 284; x += 30) panelen += '<rect x="' + x + '" y="108" width="24" height="16" rx="2"/>';
    function raam(m) {
      return '<rect x="' + (m - 31) + '" y="26" width="62" height="3" rx="1.5" fill="#ffd166"/><circle cx="' + (m - 31) + '" cy="27.5" r="2.6" fill="#ffd166"/><circle cx="' + (m + 31) + '" cy="27.5" r="2.6" fill="#ffd166"/>' +
        '<path d="M' + (m - 20) + ' 102 V52 a20 20 0 0 1 40 0 V102 Z" fill="#fff"/>' +
        '<path d="M' + (m - 17) + ' 99 V52 a17 17 0 0 1 34 0 V99 Z" fill="url(#bs)"/>' +
        '<circle cx="' + (m + 7) + '" cy="50" r="5" fill="#fff3b0"/><path d="M' + (m - 17) + ' 99 V86 Q' + m + ' 76 ' + (m + 17) + ' 86 V99 Z" fill="#a9e092"/>' +
        '<path d="M' + m + ' 35 V99 M' + (m - 17) + ' 68 H' + (m + 17) + '" stroke="#fff" stroke-width="2"/>' +
        '<path class="gordijn" d="M' + (m - 29) + ' 28 H' + (m - 4) + ' Q' + (m - 14) + ' 62 ' + (m - 24) + ' 106 H' + (m - 31) + ' Z" fill="url(#bc)"/>' +
        '<path class="gordijn rechts" d="M' + (m + 29) + ' 28 H' + (m + 4) + ' Q' + (m + 14) + ' 62 ' + (m + 24) + ' 106 H' + (m + 31) + ' Z" fill="url(#bc)"/>';
    }
    function lamp(m) {
      var kaarsen = [-12, 0, 12].map(function (dx) {
        return '<rect x="' + (m + dx - 1.2) + '" y="' + (dx ? 14 : 17) + '" width="2.4" height="6" fill="#fff"/><ellipse class="vlam" cx="' + (m + dx) + '" cy="' + (dx ? 11.5 : 14.5) + '" rx="1.7" ry="3" fill="#ffb703"/>';
      }).join('');
      return '<g class="lamp"><path d="M' + m + ' -2 V20" stroke="#e0a100" stroke-width="1.2"/><path d="M' + (m - 14) + ' 20 Q' + m + ' 31 ' + (m + 14) + ' 20" fill="none" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="' + m + '" cy="27" r="2.2" fill="#ff6fa8"/>' + kaarsen + '</g>';
    }
    function lijst(m, vorm) {
      return '<rect x="' + (m - 11) + '" y="56" width="22" height="26" rx="2" fill="#ffd166" stroke="#e0a100" stroke-width="1"/><rect x="' + (m - 8) + '" y="59" width="16" height="20" fill="#fff0f7"/>' + vorm;
    }
    return '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<linearGradient id="bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdb6f3"/><stop offset="1" stop-color="#f4c4e2"/></linearGradient>' +
      '<linearGradient id="bf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe6f0"/><stop offset="1" stop-color="#eeb4d4"/></linearGradient>' +
      '<linearGradient id="bs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7a3f3"/><stop offset="1" stop-color="#ffe3cc"/></linearGradient>' +
      '<linearGradient id="bc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a63dc"/><stop offset=".5" stop-color="#c9a0f3"/><stop offset="1" stop-color="#7a44c0"/></linearGradient></defs>' +
      '<rect width="300" height="131" fill="url(#bw)"/><g fill="#fff" opacity=".4">' + stippen + '</g>' +
      '<rect y="104" width="300" height="27" fill="#f8d9eb"/><rect y="102" width="300" height="3" fill="#e58fbb"/><g fill="none" stroke="#eab2d2" stroke-width="1.2">' + panelen + '</g>' +
      '<rect y="130" width="300" height="70" fill="url(#bf)"/><path d="' + tegels + '" stroke="#e3a2c6" stroke-width=".8" opacity=".75" fill="none"/><rect y="128" width="300" height="3.5" fill="#d67aa9"/>' +
      raam(52) + raam(248) +
      lijst(96, '<path d="M96 75 c-6 -4 -6 -9.5 -3 -9.5 c1.6 0 3 1.3 3 2.7 c0 -1.4 1.4 -2.7 3 -2.7 c3 0 3 5.5 -3 9.5 Z" fill="#ff6fa8"/>') +
      lijst(204, '<path d="M204 62 l2.1 4.6 4.9 .6 -3.7 3.4 1 4.9 -4.3 -2.5 -4.3 2.5 1 -4.9 -3.7 -3.4 4.9 -.6 Z" fill="#8e5bd0"/>') +
      '<path d="M110 22 Q150 6 190 22 L186 37 Q150 25 114 37 Z" fill="#ff6fa8"/><path d="M114 37 Q150 25 186 37 l-6 7 -6 -6 -6 6 -6 -7 -6 6 -6 -6 -6 6 -6 -6 -6 7 -6 -6 -6 6 Z" fill="#ffd166"/>' +
      '<rect x="100" y="124" width="100" height="9" rx="2" fill="#f0a9cd"/><rect x="109" y="117" width="82" height="8" rx="2" fill="#f7c3dd"/>' +
      '<path d="M128 119 V60 Q150 40 172 60 V119 Z" fill="#8e5bd0"/><path d="M133.5 117 V64 Q150 49 166.5 64 V117 Z" fill="#ff8fc0"/>' +
      '<path d="M150 62 c-7 -4.6 -7 -11 -3.5 -11 c1.9 0 3.5 1.5 3.5 3.2 c0 -1.7 1.6 -3.2 3.5 -3.2 c3.5 0 3.5 6.4 -3.5 11 Z" fill="#ffd166"/>' +
      '<rect x="124" y="102" width="52" height="11" rx="4" fill="#ff6fa8"/><rect x="120" y="92" width="9" height="27" rx="3.5" fill="#7a44c0"/><rect x="171" y="92" width="9" height="27" rx="3.5" fill="#7a44c0"/>' +
      '<circle cx="124.5" cy="91" r="4" fill="#ffd166"/><circle cx="175.5" cy="91" r="4" fill="#ffd166"/><circle cx="128" cy="59" r="3" fill="#ffd166"/><circle cx="172" cy="59" r="3" fill="#ffd166"/>' +
      '<path d="M134 133 H166 L196 200 H104 Z" fill="#ff7fb0"/><path d="M137.5 133 L111 200 M162.5 133 L189 200" stroke="#ffd166" stroke-width="1.6" fill="none"/>' +
      '<rect width="13" height="131" fill="#fff3f9"/><rect x="287" width="13" height="131" fill="#fff3f9"/><rect y="0" width="16" height="6" fill="#ffd166"/><rect x="284" width="16" height="6" fill="#ffd166"/><rect y="124" width="17" height="8" fill="#ffd166"/><rect x="283" y="124" width="17" height="8" fill="#ffd166"/>' +
      '<path d="M3.5 8 V122 M9.5 8 V122 M290.5 8 V122 M296.5 8 V122" stroke="#f0cfe2" stroke-width="1"/>' +
      lamp(96) + lamp(204) + slinger +
      '<g class="fonkel" fill="#fff"><path d="M70 120 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M228 44 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M150 96 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M26 150 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M270 164 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/></g></svg>';
  }
  var BINNEN_SVG = binnenTekening();
  function rondjesTotaal() { return Object.keys(staat.dagen).reduce(function (som, d) { return som + staat.dagen[d]; }, 0); }
  function levelNu() { var r = rondjesTotaal(), l = 0; while (l < LEVEL_BIJ.length && LEVEL_BIJ[l] <= r) l++; return l; }
  function spul(id) { return SPULLEN.filter(function (x) { return x[0] === id; })[0]; }
  function heeft(id) { return staat.kasteel.vrij.indexOf(id) >= 0; }
  function geplaatst(id) { return !!(staat.kasteel.dingen[id] || staat.kasteel.binnen[id] || draagt(id)); }
  function losseSpullen() { return SPULLEN.filter(function (x) { return heeft(x[0]) && !geplaatst(x[0]); }); }
  function volgendeDingen(n) { return SPULLEN.filter(function (x) { return !heeft(x[0]); }).slice(0, n); }
  // Geeft voor elk gehaald level het eerstvolgende ding dat ze nog niet heeft. Wat ze heeft raakt ze nooit kwijt.
  function geefNieuw() {
    var nieuw = [];
    while (staat.kasteel.vrij.length < levelNu()) {
      var x = volgendeDingen(1)[0];
      if (!x) break;
      staat.kasteel.vrij.push(x[0]); nieuw.push(x);
    }
    return nieuw;
  }
  function isBinnen() { return staat.kasteel.kant === 'binnen'; }
  function plaatDingen() { return isBinnen() ? staat.kasteel.binnen : staat.kasteel.dingen; }
  function kasteelPlaat(bewerk, neer) {
    var d = plaatDingen(), pose = heldPose(d);
    function diepte(id) { return id === 'prinses' && (pose === 'bed' || pose === 'bank') ? d[pose][1] + 0.01 : d[id][1]; }
    // van achter naar voor: wat lager op de plaat staat is dichterbij, dus groter en voorop
    var dingen = Object.keys(d).filter(function (id) { return spul(id); }).sort(function (a, b) { return diepte(a) - diepte(b); }).map(function (id, nr) {
      var x = spul(id), p = d[id], zo = id === 'prinses' ? pose : '';
      var beeld = zo === 'bed' ? heldInBed() : zo ? heldTekening(true) : x[1];
      var klasse = 'plek b-' + (zo ? 'rust' : (BEWEGING[id] || 'ding')) + (id === neer ? ' neer' : '');
      var stijl = ' style="left:' + p[0] + '%;top:' + p[1] + '%;font-size:' + ((0.7 + 0.006 * p[1]) * (zo === 'bed' ? MAAT.bed : (MAAT[id] || 1))).toFixed(2) + 'em;animation-delay:-' + (nr * 0.7).toFixed(1) + 's"';
      return bewerk ? '<button class="' + klasse + ' sleep" data-id="' + id + '"' + stijl + ' aria-label="' + x[2] + '">' + beeld + '</button>'
        : '<span class="' + klasse + '"' + stijl + '>' + beeld + '</span>';
    }).join('');
    return '<div class="scene' + (bewerk ? ' bewerk' : '') + (isBinnen() ? ' binnen' : '') + '" id="scene">' + (isBinnen() ? BINNEN_SVG : KASTEEL_SVG) + dingen +
      (!bewerk && !isBinnen() ? '<button class="deur" id="deur" aria-label="Naar binnen"></button>' : '') + '</div>';
  }
  // Oudere opslag bijwerken: vaste plekken worden vrije plekken, en er komt een binnenkant en een lijst van wat ze heeft.
  function migreerKasteel() {
    var k = staat.kasteel;
    if (!k.dingen) {
      k.dingen = {};
      Object.keys(k.plek || {}).forEach(function (p) { if (PLEKKEN[p] && spul(k.plek[p])) k.dingen[k.plek[p]] = PLEKKEN[p].slice(); });
    }
    delete k.plek;
    if (!k.binnen) k.binnen = {};
    if (!k.kant) k.kant = 'buiten';
    if (!k.heldIn) k.heldIn = '';
    if (!k.draagt) {   // wie de kroon of de toverstaf al had en nergens had neergezet: de figuur houdt hem aan
      k.draagt = [];
      ['kroon', 'toverstaf'].forEach(function (id) { if (k.vrij.indexOf(id) >= 0 && !k.dingen[id] && !k.binnen[id]) k.draagt.push(id); });
    }
    if (!k.vrij) {
      k.vrij = OUDE_VOLGORDE.slice(0, Math.min(levelNu(), OUDE_VOLGORDE.length));
      Object.keys(k.dingen).forEach(function (id) { if (spul(id) && k.vrij.indexOf(id) < 0) k.vrij.push(id); });
    }
  }
  // level, rondjes tot het volgende level als bolletjes, en wat er dan vrijkomt als schaduw met een slotje
  function levelRij() {
    var l = levelNu(), komt = volgendeDingen(1)[0], uit = '<div class="levelrij"><div class="levelbol" aria-label="Level ' + l + '"><small>level</small>' + l + '</div>';
    if (l < LEVEL_BIJ.length && komt) {
      var nodig = LEVEL_BIJ[l] - LEVEL_BIJ[l - 1], gedaan = rondjesTotaal() - LEVEL_BIJ[l - 1], pips = '';
      for (var i = 0; i < nodig; i++) pips += '<span class="pip' + (i < gedaan ? ' vol' : '') + '"></span>';
      uit += '<div class="pips" aria-label="' + gedaan + ' van de ' + nodig + ' rondjes">' + pips + '</div>' +
        '<div class="volgend' + (isGroot(komt[0]) ? ' groot' : '') + '" aria-label="Dit krijg je bij level ' + (l + 1) + '"><span class="silhouet">' + komt[1] + '</span><span class="slot">&#128274;</span></div>';
    }
    return uit + '</div>';
  }
  function inrichtKnop() {
    var los = losseSpullen().length;
    return '<button class="inricht" id="inricht" aria-label="Kasteel inrichten">&#127912;' + (los ? '<span class="teller">' + los + '</span>' : '') + '</button>';
  }
  // de knop waarmee ze naar binnen of weer naar buiten gaat
  function wisselKnop() {
    return '<button class="inricht wissel" id="wissel" aria-label="' + (isBinnen() ? 'Naar buiten' : 'Naar binnen') + '">' + (isBinnen() ? '&#127795;' : '&#128682;') + '</button>';
  }
  function wissel() { staat.kasteel.kant = isBinnen() ? 'buiten' : 'binnen'; bewaar(); piep(true); }
  // Inrichten: een ding met de vinger uit de bak naar de plaat slepen en loslaten waar ze wil.
  // Wat op de plaat staat kan ze opnieuw oppakken; buiten de plaat loslaten legt het terug in de bak.
  function inrichtScherm() {
    var bezig = false, neer = null;
    function teken() {
      var l = levelNu(), los = losseSpullen(), dicht = volgendeDingen(3);
      toon('<main class="inrichten"><div class="inrichtplaat">' + kasteelPlaat(true, neer) + '</div>' +
        '<div class="inrichtkant"><div class="bak' + (los.length + dicht.length > 10 ? ' veel' : '') + '" id="bak">' + los.map(function (x) {
          return '<button class="ding sleep" data-id="' + x[0] + '" aria-label="' + x[2] + '">' + x[1] + '</button>';
        }).join('') + dicht.map(function (x, i) {
          return '<span class="ding dicht' + (isGroot(x[0]) ? ' groot' : '') + '" aria-label="Komt bij level ' + (l + 1 + i) + '"><span class="silhouet">' + x[1] + '</span><small>&#128274; ' + (l + 1 + i) + '</small></span>';
        }).join('') + '</div>' + wisselKnop() + '<button class="toets ok inrichtklaar" id="klaar" aria-label="Klaar">&#10003;</button></div></main>');
      $('#klaar').onclick = function () { if (!bezig) thuis(); };
      $('#wissel').onclick = function () { if (bezig) return; wissel(); neer = null; teken(); spreek(isBinnen() ? 'Dit is de binnenkant van je kasteel.' : 'Dit is de tuin van je kasteel.'); };
      $$('.sleep').forEach(sleepbaar);
    }
    function sleepbaar(el) {
      el.onpointerdown = function (ev) {
        if (bezig || (ev.button !== undefined && ev.button > 0)) return;
        ev.preventDefault();
        bezig = true;
        var id = el.getAttribute('data-id'), scene = $('#scene'), sx = ev.clientX, sy = ev.clientY, vanPlaat = el.classList.contains('plek');
        var maat = scene.getBoundingClientRect().width / 11 * (MAAT[id] || 1);
        var omhoog = ev.pointerType === 'touch' ? maat * 0.55 : 0;   // iets boven de vinger, anders ziet ze het ding niet
        var zweef = document.createElement('div');
        zweef.className = 'zweef'; zweef.innerHTML = spul(id)[1]; zweef.style.fontSize = maat + 'px';
        document.body.appendChild(zweef);
        el.classList.add('weg');
        function plek(e) {
          var r = scene.getBoundingClientRect(), x = e.clientX, y = e.clientY - omhoog;
          return { x: x, y: y, binnen: x >= r.left && x <= r.right && y >= r.top && y <= r.bottom, px: (x - r.left) / r.width * 100, py: (y - r.top) / r.height * 100 };
        }
        function volg(e) {
          var p = plek(e);
          zweef.style.left = p.x + 'px'; zweef.style.top = p.y + 'px';
          if (p.binnen) scene.classList.add('boven'); else scene.classList.remove('boven');
        }
        function los(e) {
          el.onpointermove = el.onpointerup = el.onpointercancel = null;
          if (zweef.parentNode) zweef.parentNode.removeChild(zweef);
          bezig = false; neer = null;
          if (e.type === 'pointerup' && vanPlaat && Math.abs(e.clientX - sx) < 8 && Math.abs(e.clientY - sy) < 8) {
            if (id === 'prinses' && staat.kasteel.draagt.length) { neer = zetAf(plaatDingen()); piep(true); bewaar(); }
          } else if (e.type === 'pointerup') {
            var p = plek(e), d = plaatDingen();
            if (p.binnen) {
              d[id] = [Math.round(Math.min(95, Math.max(5, p.px)) * 10) / 10, Math.round(Math.min(93, Math.max(7, p.py)) * 10) / 10];
              zetNeer(id, d);
              piep(true); neer = id;   // het ding ploft op zijn plek
            } else { delete d[id]; if (id === 'prinses' || id === 'bed') staat.kasteel.heldIn = ''; }
            bewaar();
          }
          teken();
        }
        volg(ev);
        try { el.setPointerCapture(ev.pointerId); } catch (e) { /* oudere browser: slepen werkt dan zolang de vinger op het ding blijft */ }
        el.onpointermove = volg;
        el.onpointerup = los;
        el.onpointercancel = los;
      };
    }
    teken();
    spreek('Sleep iets naar je kasteel.');
  }

  function klaar() {
    rondje = null;
    staat.dagen[vandaag()] = (staat.dagen[vandaag()] || 0) + 1;
    var nieuw = geefNieuw(), nu = levelNu();   // wat er door dit rondje is vrijgekomen
    staat.kasteel.level = nu;
    var grote = nieuw.some(function (x) { return isGroot(x[0]); });   // een grote prijs wordt groter gevierd
    bewaar();
    checkRekenNiveau();
    toon('<main class="klaar' + (nieuw.length ? ' metcadeau' : '') + '">' + confetti() + '<div class="grootster"><span class="feestheld">' + heldTekening() + '</span><span class="feestmaatje">' + maatje()[1] + '</span>' + ster(true) + '</div><h1>Klaar!</h1>' +
      (nieuw.length ? '<div class="cadeau' + (grote ? ' groot' : '') + '">' + nieuw.slice(-4).map(function (x) { return '<span>' + x[1] + '</span>'; }).join('') + '</div>' : '') +
      levelRij() + '<div class="thuisknoppen">' + (nieuw.length ? inrichtKnop() : '') +
      '<button class="start klein" id="thuis" aria-label="Verder">&#10003;</button></div></main>');
    piep(true);
    if (!nieuw.length) spreek('Goed gedaan! Je rondje is klaar.');
    else spreek((grote ? 'Wauw, een grote prijs! ' : 'Goed gedaan! ') + 'Je hebt level ' + nu + ' gehaald. Je krijgt ' +
      (nieuw.length > 3 ? 'nieuwe dingen' : nieuw.map(function (x) { return x[2]; }).join(' en ')) + ' voor je kasteel.');
    $('#thuis').onclick = thuis;
    if ($('#inricht')) $('#inricht').onclick = inrichtScherm;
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
    // wie al rondjes speelde voor het kasteel er was, krijgt wat bij dat level hoort
    if (geefNieuw().length || staat.kasteel.level !== levelNu()) { staat.kasteel.level = levelNu(); bewaar(); }
    toon('<main class="thuis metkasteel"><button class="ouders" id="ouders">Ouders</button>' +
      '<div class="thuisplaat" id="plaat">' + kasteelPlaat(false) + '</div>' +
      '<div class="thuiskant"><div class="titelrij"><button class="maatjeknop" id="maatjeknop" aria-label="Kies je maatje"><span>' + maatje()[1] + '</span></button><h1>Leerrondje</h1><span class="held">' + heldTekening() + '</span></div>' +
      levelRij() + '<div class="week">' + weekRij() + '</div>' +
      '<div class="thuisknoppen">' + wisselKnop() + inrichtKnop() + '<button class="start" id="start" aria-label="Start">&#9654;</button></div></div></main>');
    $('#start').onclick = startRondje;
    $('#ouders').onclick = poort;
    $('#inricht').onclick = inrichtScherm;
    $('#plaat').onclick = inrichtScherm;
    $('#wissel').onclick = function () { wissel(); thuis(); };
    // tikken op de poort van het kasteel: naar binnen
    if ($('#deur')) $('#deur').onclick = function (e) { e.stopPropagation(); wissel(); thuis(); };
    // tikken op het maatje wisselt naar het volgende dier dat ze heeft
    $('#maatjeknop').onclick = function () {
      var vrij = vrijeMaatjes();
      staat.maatje = vrij[(vrij.indexOf(maatje()) + 1) % vrij.length][0];
      bewaar(); piep(true); thuis();
    };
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

      '<section><h3>Hoofdfiguur</h3><label>Wie hoort bij dit kind? <select id="held"><option value="prinses"' + (staat.held === 'prins' ? '' : ' selected') + '>Prinses</option><option value="prins"' + (staat.held === 'prins' ? ' selected' : '') + '>Prins</option></select></label></section>' +

      '<section><h3>Stem</h3>' + (lijst.length ?
        '<label>Stem <select id="stem">' + lijst.map(function (v) {
          return '<option value="' + v.name.replace(/"/g, '&quot;') + '"' + (v === kiesStem(lijst) ? ' selected' : '') + '>' + v.name + (uitNederland(v) ? ' (Nederland)' : ' (Vlaams)') + '</option>';
        }).join('') + '</select></label> <label>Tempo <select id="tempo">' +
        [[0.55, 'Heel rustig'], [0.7, 'Rustig'], [0.85, 'Normaal'], [1, 'Vlot']].map(function (t) {
          return '<option value="' + t[0] + '"' + ((staat.tempo || 0.7) === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select></label> <button id="test">Test</button>' +
        '<label class="vink"><input type="checkbox" id="zacht"' + (staat.zacht ? ' checked' : '') + '> Zachte stem (iets hoger en minder hard)</label>' +
        '<p>De app gebruikt de stemmen van dit apparaat en houdt steeds dezelfde stem aan. Staat er geen vrouwenstem uit Nederland in de lijst, download er dan een in de instellingen van het apparaat.</p>' :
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
    $('#held').onchange = function () { staat.held = this.value; zetHeld(); bewaar(); };
    if ($('#stem')) {
      $('#stem').onchange = function () { staat.stem = this.value; vasteStem = null; bewaar(); };
      $('#tempo').onchange = function () { staat.tempo = +this.value; bewaar(); };
      $('#zacht').onchange = function () { staat.zacht = this.checked; bewaar(); };
      $('#test').onclick = function () { staat.stem = $('#stem').value; bewaar(); spreek('Tik op: maan. 3 plus 4. 5 min 2.'); };
    }
    var zeker = false;
    $('#wis').onclick = function () {
      if (!zeker) { zeker = true; this.textContent = 'Zeker weten? Tik nog een keer'; return; }
      var oud = staat;
      staat = standaard();
      ['letters', 'stem', 'tempo', 'zacht', 'held', 'dierNiveau', 'onderdelen'].forEach(function (k) { staat[k] = oud[k]; });
      bewaar(); ouderScherm();
    };
  }

  // ---------- start ----------
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  window.LEERRONDJE = {
    telhulp: telhulp, sommen: sommen, klanken: klanken, bekendeWoorden: bekendeWoorden, buren: buren, rijmdeel: rijmdeel,
    maakReeks: maakReeks, maakNietBij: maakNietBij, maakRondje: maakRondje, klok: klok, geldstuk: geldstuk, geldLos: geldLos, geldGretig: geldGretig, getalBuren: getalBuren, getallenlijn: getallenlijn, kiesStem: kiesStem, klaar: klaar, maatje: maatje, levelNu: levelNu, SPULLEN: SPULLEN, LEVEL_BIJ: LEVEL_BIJ, PLEKKEN: PLEKKEN,
    staat: function () { return staat; }, rondje: function () { return rondje; }
  };
  migreerKasteel();
  zetHeld();
  thuis();
})();
