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
    // Een nieuw kind begint op 'normaal'; de waarden hieronder horen daarbij (zie GRADEN).
    return { letters: letters, graad: 'normaal', rekenNiveau: 2, rekenTop: 3, rekenAuto: true, dierNiveau: 2, taalGraad: 2, puzzelGraad: 2, onderdelen: { klok: true, geld: true, getallen: true, lijn: true }, wereld: 'kasteel', kasteel: { dingen: { kat: [50, 88] }, binnen: {}, vrij: ['kat'], kant: 'buiten', op: {}, draagt: [], level: 1 },
      burcht: { dingen: { hond: [50, 88] }, binnen: {}, vrij: ['hond'], kant: 'buiten', op: {}, draagt: [], level: 1 }, zacht: true, maatje: '', held: 'prinses', items: {}, log: [], dagen: {}, stem: '', tempo: 0.7 };
  }
  function laad() {
    try {
      var s = JSON.parse(localStorage.getItem(OPSLAG));
      if (s && s.letters && s.items) {
        var d = standaard();
        // Opslag van voor de moeilijkheidsgraden: alles blijft staan zoals het stond, als 'zelf instellen'.
        if (s.graad === undefined) { s.graad = 'eigen'; s.rekenTop = 4; s.taalGraad = 2; s.puzzelGraad = 2; }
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
  // ---------- geluidjes voor het kasteel ----------
  // Elk ding heeft een eigen geluidje, gemaakt met tonen: er hoeven geen geluidsbestanden mee.
  function geluid() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running' && audio.resume) audio.resume();   // Safari zet het geluid in de wacht
      return audio;
    } catch (e) { return null; }
  }
  // een toon: f in hertz, b = begin en d = duur in seconden. o: soort golf, vol, via en naar (de toon glijdt), tril
  function klank(f, b, d, o) {
    var a = geluid();
    if (!a) return;
    o = o || {};
    try {
      var osc = a.createOscillator(), g = a.createGain(), t = a.currentTime + b;
      osc.type = o.soort || 'sine';
      osc.frequency.setValueAtTime(f, t);
      if (o.via) osc.frequency.linearRampToValueAtTime(o.via, t + d * 0.3);
      if (o.naar) osc.frequency.linearRampToValueAtTime(o.naar, t + d);
      if (o.tril) {
        var l = a.createOscillator(), lg = a.createGain();
        l.frequency.value = o.tril; lg.gain.value = f * 0.06;
        l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + d + 0.05);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.vol || 0.16, t + Math.min(0.03, d * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g); g.connect(a.destination); osc.start(t); osc.stop(t + d + 0.05);
    } catch (e) { /* geen geluid beschikbaar */ }
  }
  // geruis, voor blazen en rammelen
  function ruis(b, d, o) {
    var a = geluid();
    if (!a) return;
    o = o || {};
    try {
      var n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), data = buf.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      var bron = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + b;
      bron.buffer = buf; fl.type = o.soort || 'lowpass'; fl.frequency.value = o.f || 1200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      bron.connect(fl); fl.connect(g); g.connect(a.destination); bron.start(t);
    } catch (e) { /* geen geluid beschikbaar */ }
  }
  function wijsje(noten, stap, o) { noten.forEach(function (f, i) { if (f) klank(f, i * stap, o.duur || stap * 1.6, o); }); }
  var N = { g0: 392, c: 523.25, d: 587.33, e: 659.25, f: 698.46, g: 783.99, a: 880, b: 987.77, C: 1046.5, D: 1174.66, E: 1318.51, G: 1567.98 };
  // de piano speelt Vader Jacob: elke tik een stukje verder
  var PIANO = [[N.c, N.d, N.e, N.c], [N.e, N.f, N.g], [N.g, N.a, N.g, N.f, N.e, N.c], [N.c, N.g0, N.c]], pianoNr = 0;
  var GELUID = {
    miauw: function (h) { h = h || 1; klank(620 * h, 0, 0.42, { soort: 'triangle', via: 980 * h, naar: 640 * h, vol: 0.2 }); klank(1240 * h, 0, 0.42, { via: 1960 * h, naar: 1280 * h, vol: 0.05 }); },
    hinnik: function () { klank(1250, 0, 0.7, { soort: 'sawtooth', naar: 520, tril: 13, vol: 0.08 }); klank(900, 0.05, 0.6, { soort: 'triangle', naar: 420, tril: 13, vol: 0.1 }); },
    giechel: function () { wijsje([1050, 1320, 1180, 1480, 1320], 0.085, { duur: 0.09, soort: 'triangle', vol: 0.14 }); },
    piepje: function () { klank(1500, 0, 0.13, { naar: 1050, vol: 0.16 }); klank(1050, 0.16, 0.16, { naar: 1500, vol: 0.16 }); },
    boing: function () { klank(190, 0, 0.3, { naar: 560, soort: 'triangle', vol: 0.22 }); },
    plof: function () { klank(260, 0, 0.22, { naar: 120, soort: 'triangle', vol: 0.24 }); klank(150, 0.2, 0.2, { naar: 230, soort: 'triangle', vol: 0.14 }); },
    toet: function () { klank(392, 0, 0.16, { soort: 'triangle', vol: 0.2 }); klank(330, 0.19, 0.3, { soort: 'triangle', vol: 0.2 }); },
    roekoe: function () { klank(440, 0, 0.2, { naar: 400, vol: 0.2, tril: 22 }); klank(370, 0.24, 0.38, { naar: 330, vol: 0.2, tril: 22 }); },
    tover: function () { wijsje([N.g, N.b, N.D, N.G, 1975.5, 2349.3], 0.07, { duur: 0.35, vol: 0.1 }); },
    pling: function (h) { h = h || 1; klank(N.E * h, 0, 0.5, { vol: 0.13 }); klank(N.E * 1.5 * h, 0.05, 0.45, { vol: 0.07 }); },
    boog: function () { wijsje([N.c, N.d, N.e, N.f, N.g, N.a], 0.1, { duur: 0.3, soort: 'triangle', vol: 0.15 }); },
    piano: function () { wijsje(PIANO[Math.floor(pianoNr / 2) % 4], 0.27, { duur: 0.4, soort: 'triangle', vol: 0.2 }); pianoNr++; },
    molen: function () { wijsje([N.c, N.e, N.g, N.C, N.g, N.e, N.c], 0.15, { duur: 0.26, soort: 'triangle', vol: 0.15 }); },
    puf: function () { ruis(0, 0.28, { f: 900, vol: 0.3 }); },
    rammel: function () { [0, 0.09, 0.18, 0.3].forEach(function (b) { ruis(b, 0.06, { soort: 'highpass', f: 2500, vol: 0.14 }); }); },
    tok: function () { klank(240, 0, 0.07, { naar: 120, soort: 'triangle', vol: 0.3 }); klank(240, 0.16, 0.07, { naar: 120, soort: 'triangle', vol: 0.3 }); },
    fluit: function () { klank(1000, 0, 0.55, { naar: 1650, vol: 0.1, tril: 9 }); },
    slaap: function () { wijsje([N.e, N.g, N.e, N.c], 0.42, { duur: 0.6, vol: 0.09 }); },
    fladder: function () { wijsje([1760, 2093, 1568, 2349], 0.07, { duur: 0.16, vol: 0.08 }); }
  };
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
    staat.onthouden = null;   // er is geoefend: de instellingen van een eerder gekozen graad gelden niet meer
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
  var SOM_NIVEAU = {};
  [1, 2, 3, 4].forEach(function (n) { sommen(n).forEach(function (s) { SOM_NIVEAU[s] = n; }); });
  function kiesSommen(aantal) {
    var nu = vandaag(), huidig = sommen(staat.rekenNiveau);
    // Sommen van een lager niveau die vandaag terug moeten komen. Sommen van een hoger niveau blijven weg:
    // wie een stap terug is gezet, krijgt de moeilijke sommen niet alsnog als herhaling.
    var lager = schud(Object.keys(staat.items).filter(function (k) {
      return k.indexOf('r:') === 0 && staat.items[k].op <= nu && SOM_NIVEAU[k.slice(2)] < staat.rekenNiveau;
    }).map(function (k) { return k.slice(2); })).slice(0, Math.floor(aantal / 2));
    var gekozen = lager.concat(kiesUit('r:', huidig, aantal - lager.length, magSom));
    return gekozen.map(function (s) {
      var plus = s.indexOf('+') > 0, d = s.split(plus ? '+' : '-');
      var a = +d[0], b = +d[1];
      return { soort: 'som', sleutel: 'r:' + s, a: a, b: b, plus: plus, antwoord: plus ? a + b : a - b, niveau: staat.rekenNiveau };
    });
  }
  // De sommen groeien vanzelf mee, maar niet verder dan de top van de gekozen moeilijkheid (staat.rekenTop).
  function checkRekenNiveau() {
    if (!staat.rekenAuto || staat.rekenNiveau >= (staat.rekenTop || 4)) return;
    var eigen = staat.log.filter(function (l) { return l.o === 'rekenen' && l.n === staat.rekenNiveau; }).slice(-20);
    if (eigen.length < 20) return;
    var goed = eigen.filter(function (l) { return l.g; }).length;
    if (goed >= 17) { staat.rekenNiveau++; bewaar(); }
  }

  // ---------- moeilijkheid: makkelijk, normaal of moeilijker ----------
  // Ouders kiezen een graad; die zet alle onderdelen in een keer. Met 'eigen' stellen ze elk onderdeel zelf in.
  // reken: [begin, top]. De sommen beginnen op 'begin' en groeien vanzelf door tot 'top', verder niet.
  // taal: 1 = drie antwoorden en een extra letter bij spelling, 2 = vier antwoorden en twee extra letters,
  //       3 = drie extra letters die op de goede lijken.
  // puzzel: 1 = eenvoudige rijen en een memory met 8 kaartjes, 2 = 12 kaartjes, 3 = lastiger rijen en 16 kaartjes.
  var GRAAD_RIJ = ['makkelijk', 'normaal', 'moeilijk'];
  var GRADEN = {
    makkelijk: { naam: 'Makkelijk', reken: [1, 2], dier: 1, taal: 1, puzzel: 1, onderdelen: { klok: false, geld: false, getallen: true, lijn: true } },
    normaal: { naam: 'Normaal', reken: [2, 3], dier: 2, taal: 2, puzzel: 2, onderdelen: { klok: true, geld: true, getallen: true, lijn: true } },
    moeilijk: { naam: 'Moeilijker', reken: [3, 4], dier: 3, taal: 3, puzzel: 3, onderdelen: { klok: true, geld: true, getallen: true, lijn: true } }
  };
  function zetGraad(g) {
    var p = GRADEN[g];
    staat.graad = p ? g : 'eigen';
    if (!p) { staat.rekenTop = 4; return; }   // zelf instellen: alles blijft staan zoals het stond
    staat.rekenNiveau = p.reken[0]; staat.rekenTop = p.reken[1]; staat.rekenAuto = true;
    staat.dierNiveau = p.dier; staat.taalGraad = p.taal; staat.puzzelGraad = p.puzzel;
    Object.keys(p.onderdelen).forEach(function (k) { staat.onderdelen[k] = p.onderdelen[k]; });
  }
  // Rondkijken kost niets: wie in het ouderdeel een andere graad aantikt en terugkomt, krijgt alles terug zoals het stond
  // (ook de eigen instellingen en hoe ver de sommen al gegroeid waren). Zodra er weer geoefend is, vervalt dat (zie boek).
  var GRAAD_VELDEN = ['rekenNiveau', 'rekenTop', 'rekenAuto', 'dierNiveau', 'taalGraad', 'puzzelGraad', 'onderdelen'];
  function kiesGraad(g) {
    var bewaard = staat.onthouden || {}, nu = {};
    GRAAD_VELDEN.forEach(function (k) { nu[k] = staat[k]; });
    bewaard[staat.graad] = JSON.parse(JSON.stringify(nu));
    zetGraad(g);
    var terug = bewaard[staat.graad];
    if (terug) GRAAD_VELDEN.forEach(function (k) { staat[k] = JSON.parse(JSON.stringify(terug[k])); });
    staat.onthouden = bewaard;
  }
  function taalGraad() { return staat.taalGraad || 2; }
  function puzzelGraad() { return staat.puzzelGraad || 2; }
  // Seintje voor de ouders: gaat het op de top van de graad bijna foutloos, of lukt het begin niet, dan past een andere graad beter.
  function graadTip() {
    var nr = GRAAD_RIJ.indexOf(staat.graad);
    if (nr < 0) return '';
    var eigen = staat.log.filter(function (l) { return l.o === 'rekenen' && l.n === staat.rekenNiveau; }).slice(-20);
    if (eigen.length < 20) return '';
    var goed = eigen.filter(function (l) { return l.g; }).length;
    var begin = 'Tip: van de laatste 20 sommen waren er ' + goed + ' goed. ';
    if (goed >= 17 && nr < 2 && staat.rekenNiveau >= GRADEN[staat.graad].reken[1]) return begin + 'Tijd voor ' + GRADEN[GRAAD_RIJ[nr + 1]].naam + '?';
    if (goed <= 9 && nr > 0 && staat.rekenNiveau <= GRADEN[staat.graad].reken[0]) return begin + 'Misschien past ' + GRADEN[GRAAD_RIJ[nr - 1]].naam + ' nu beter.';
    return '';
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
    // makkelijk: drie woorden, waarvan hooguit een bijna hetzelfde klinkt; anders vier, met zo veel mogelijk woorden die erop lijken
    var keuzes = taalGraad() <= 1 ? 3 : 4;
    return markeer(gebruikt, kiesUit('w:', bekend.filter(nietGebruikt(gebruikt)), aantal)).map(function (doel) {
      var opties = [doel].concat(schud(buren(doel, bekend)).slice(0, keuzes === 3 ? 1 : 3));
      var vul = schud(bekend.filter(function (w) {
        return WOORD_KLANKEN[w].length === WOORD_KLANKEN[doel].length;
      }).concat(bekend));
      for (var j = 0; j < vul.length && opties.length < keuzes; j++) {
        if (opties.indexOf(vul[j]) < 0) opties.push(vul[j]);
      }
      return { soort: 'woord', sleutel: 'w:' + doel, doel: doel, opties: schud(opties) };
    });
  }
  // spelling: de app zegt een woord, het kind legt het met lettertegels
  // Letters die op elkaar lijken maar anders klinken. Paren die hetzelfde klinken (ei en ij, ou en au, g en ch)
  // staan er bewust niet in: die kan een kind in groep 3 niet op het gehoor uit elkaar houden.
  var LIJKT = {
    a: ['aa'], aa: ['a'], e: ['ee'], ee: ['e'], o: ['oo'], oo: ['o', 'oe'], oe: ['oo'], u: ['uu'], uu: ['u', 'eu'],
    i: ['ie'], ie: ['i'], ui: ['eu'], eu: ['ui', 'uu'], b: ['d'], d: ['b'], m: ['n'], n: ['m'], v: ['w'], w: ['v']
  };
  function kiesSpelling(aantal, gebruikt) {
    var bekend = bekendeWoorden().filter(function (w) { return WOORD_KLANKEN[w].length <= 4; });
    var aan = ALLE_KLANKEN.filter(function (k) { return staat.letters[k]; });
    if (bekend.length < 4 || aan.length < 5) return [];
    var graad = taalGraad();
    return markeer(gebruikt, kiesUit('sp:', bekend.filter(nietGebruikt(gebruikt)), aantal)).map(function (doel) {
      var k = WOORD_KLANKEN[doel];
      var over = aan.filter(function (x) { return k.indexOf(x) < 0; }), extra = [];
      if (graad >= 3) {
        // moeilijker: eerst letters die op een letter van het woord lijken
        var lijkt = [];
        k.forEach(function (kl) { (LIJKT[kl] || []).forEach(function (x) { if (over.indexOf(x) >= 0 && lijkt.indexOf(x) < 0) lijkt.push(x); }); });
        extra = schud(lijkt).slice(0, graad);
      }
      schud(over).forEach(function (x) { if (extra.length < graad && extra.indexOf(x) < 0) extra.push(x); });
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
    return DIEREN.filter(function (d) { return d[1] <= staat.dierNiveau && kentLetters(klanken(d[0])); });
  }
  function magSamen(a, b) {
    return !DIEREN_NIET_SAMEN.some(function (p) { return p.indexOf(a) >= 0 && p.indexOf(b) >= 0 && a !== b; });
  }
  function kiesDieren(aantal) {
    var bekend = bekendeDieren();
    if (bekend.length < 4) return [];
    var plaatje = DIER_PLAATJES;   // eigen tekeningen uit dieren.js
    var erbij = taalGraad() <= 1 ? 2 : 3;   // makkelijk: drie dieren om uit te kiezen, anders vier
    return kiesUit('d:', bekend.map(function (d) { return d[0]; }), aantal).map(function (doel, nr) {
      var anderen = [];
      schud(bekend.map(function (d) { return d[0]; })).forEach(function (n) {
        // geen dieren die op het doel of op elkaar lijken
        if (anderen.length < erbij && n !== doel && [doel].concat(anderen).every(function (x) { return magSamen(n, x); })) anderen.push(n);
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
    // na zes figuren komen dezelfde vormen terug in een andere kleur, zodat er nooit twee gelijke tussen zitten
    for (var i = 0; i < aantal; i++) uit.push({ vorm: vormen[i % vormen.length], kleur: kleuren[(i + Math.floor(i / vormen.length)) % kleuren.length] });
    return uit;
  }
  function zelfde(a, b) { return a.vorm === b.vorm && a.kleur === b.kleur; }

  // ---------- puzzels ----------
  function maakReeks() {
    var graad = puzzelGraad();
    if (Math.random() < 0.6) {
      // makkelijk: rijen van twee figuren; moeilijker: ook rijen van drie figuren waarin er een vaker voorkomt
      var patroon = kies(graad <= 1 ? [[0, 1], [0, 1], [0, 1, 1], [0, 0, 1]] :
        graad === 2 ? [[0, 1], [0, 1, 1], [0, 0, 1], [0, 1, 2], [0, 0, 1, 1]] :
          [[0, 1, 1], [0, 0, 1], [0, 1, 2], [0, 0, 1, 1], [0, 1, 2, 1], [0, 0, 1, 2], [0, 1, 1, 2]]);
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
    // Makkelijk: alleen verder tellen. Moeilijker: vaker sprongen van 2, en vanaf niveau 3 ook sprongen van 5 (tot 50) en 10 (tot 100).
    var stappen = staat.rekenNiveau >= 3 ? [1, 1, 1, 1, -1, 2] : [1, 1, 1, -1];
    if (graad <= 1) stappen = [1];
    if (graad >= 3) stappen = staat.rekenNiveau >= 3 ? [1, 1, -1, 2, 2, 5, 10] : [1, 1, -1, 2];
    var stap = kies(stappen);
    var grens = stap === 1 ? getalMax() : stap === 5 ? 50 : stap === 10 ? 100 : (staat.rekenNiveau <= 1 ? 10 : 20);
    var start, getallen = [], n;
    do {
      start = Math.floor(Math.random() * (grens + 1));
      if (stap >= 5) start -= start % stap;   // sprongen van 5 en 10 beginnen op een rond getal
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
  // Makkelijk: drie precies dezelfde figuren en een heel andere.
  // Moeilijker: de afwijkende heeft de kleur (of de vorm) van een van de andere drie, dus alleen de vorm (of de kleur) verraadt hem.
  function maakNietBij() {
    var opVorm = Math.random() < 0.5, graad = puzzelGraad(), zelfde3 = Math.floor(Math.random() * 3);
    var vormen = schud(Object.keys(VORMEN)), kleuren = schud(Object.keys(KLEUREN)), figs = [];
    for (var i = 0; i < 3; i++) {
      if (graad <= 1) figs.push({ vorm: vormen[0], kleur: kleuren[0], goed: false });
      else figs.push(opVorm ? { vorm: vormen[0], kleur: kleuren[i], goed: false } : { vorm: vormen[i], kleur: kleuren[0], goed: false });
    }
    if (graad <= 1) figs.push({ vorm: vormen[1], kleur: kleuren[1], goed: true });
    else if (graad >= 3) figs.push(opVorm ? { vorm: vormen[1], kleur: kleuren[zelfde3], goed: true } : { vorm: vormen[zelfde3], kleur: kleuren[1], goed: true });
    else figs.push(opVorm ? { vorm: vormen[1], kleur: kleuren[3], goed: true } : { vorm: vormen[3], kleur: kleuren[1], goed: true });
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
    zetMeedoen();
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
    return '<header class="kop"><button class="stop" id="stop" aria-label="Stoppen">' + IK.kruis + '</button>' +
      '<div class="baan"><div class="balk"><div class="vulling" style="width:' + (vorig * 100).toFixed(1) + '%"></div></div>' +
      '<span class="maatje" id="maatje" data-naar="' + rondje.deel.toFixed(3) + '" style="left:' + baanPlek(vorig) + '"><span class="maatjein' + (W.kijktRechts.indexOf(maatje()[0]) >= 0 ? ' recht' : '') + '">' + maatje()[1] + '</span></span>' +
      '<span class="doel">' + W.doel + '</span></div></header>';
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
  // De prinses of de prins doet mee: de figuur staat tijdens het rondje in een hoek waar niets anders staat, juicht bij
  // een goed antwoord en leeft mee bij een fout. Ze draagt wat het kind haar in het kasteel heeft aangetrokken.
  function zetMeedoen() {
    var oud = document.getElementById('meedoen');
    if (oud && oud.parentNode) oud.parentNode.removeChild(oud);
    if (!rondje || !$('.opgave')) return;
    var m = document.createElement('div');
    m.id = 'meedoen'; m.className = 'meedoen'; m.setAttribute('aria-hidden', 'true');
    m.innerHTML = '<span class="meedoenin">' + heldTekening() + '</span>';
    app.appendChild(m);
    plaatsMeedoen();
  }
  // Eerst groot, links of rechts onder, dan steeds kleiner; past de figuur nergens zonder iets te raken, dan blijft ze weg.
  function plaatsMeedoen() {
    var m = document.getElementById('meedoen'), o = $('.opgave');
    if (!m || !o) return;
    var blokken = Array.prototype.slice.call(o.children), standen = [' groot', ' groot rechts', '', ' rechts', ' klein', ' klein rechts'];
    function vrij() {
      var r = m.getBoundingClientRect();
      return !blokken.some(function (b) {
        var q = b.getBoundingClientRect();
        return q.width > 0 && q.height > 0 && r.left < q.right + 8 && r.right > q.left - 8 && r.top < q.bottom + 8 && r.bottom > q.top - 8;
      });
    }
    for (var i = 0; i < standen.length; i++) { m.className = 'meedoen' + standen[i]; if (vrij()) return; }
    m.className = 'meedoen weg';
  }
  // Het maatje en de figuur juichen bij een goed antwoord; bij een fout schudt het maatje en leeft de figuur mee.
  function vier(goed) {
    var m = document.getElementById('maatje'), mee = document.getElementById('meedoen'), i;
    if (m) {
      var binnen = m.firstChild;
      binnen.classList.remove('spring', 'schudt', 'loop');
      void binnen.offsetWidth;   // de beweging opnieuw laten beginnen
      binnen.classList.add(goed ? 'spring' : 'schudt');
      for (i = 0; goed && i < 4; i++) {
        var vonk = document.createElement('span');
        vonk.className = 'vonk'; vonk.innerHTML = i % 2 ? IK.fonkel : IK.ster;
        vonk.style.left = m.style.left;
        vonk.style.setProperty('--dx', (i * 1.6 - 2.4).toFixed(1) + 'rem');
        vonk.style.animationDelay = (i * 0.06).toFixed(2) + 's';
        m.parentNode.appendChild(vonk);
        (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100); })(vonk);
      }
    }
    if (mee && mee.firstChild && rondje) {
      var fig = mee.firstChild;
      rondje.reeks = goed ? (rondje.reeks || 0) + 1 : 0;   // drie keer goed achter elkaar: een rondedansje
      fig.classList.remove('juich', 'dans', 'troost');
      void fig.offsetWidth;
      fig.classList.add(!goed ? 'troost' : rondje.reeks % 3 === 0 ? 'dans' : 'juich');
      for (i = 0; goed && i < 3; i++) {
        var hart = document.createElement('span');
        hart.className = 'meevonk'; hart.innerHTML = i === 1 ? IK.ster : W.vonk;
        hart.style.setProperty('--dx', ((i - 1) * 1.5).toFixed(1) + 'em');
        hart.style.setProperty('--dy', (-2.6 - (i % 2) * 0.8).toFixed(1) + 'em');
        hart.style.animationDelay = (i * 0.08).toFixed(2) + 's';
        mee.appendChild(hart);
        (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1300); })(hart);
      }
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
      '<div class="knoppen"><button class="luister" id="luister" aria-label="Luister">' + IK.luister + '</button>' +
      (c.hulp && !c.hulpAltijd ? '<button class="luister" id="hulp" aria-label="Hulp bij tellen">' + IK.hand + '</button>' : '') + '</div>' +
      c.opgave + (c.hulp ? '<div class="telhulp" id="telhulp">' + (c.hulpAltijd ? c.hulp : '') + '</div>' : '') + '</div>' +
      '<div class="toetsen">' + toetsen +
      '<button class="toets wis" data-t="wis" aria-label="Wissen">' + IK.wis + '</button><button class="toets" data-t="0">0</button><button class="toets ok" data-t="ok" aria-label="Klaar">' + IK.vink + '</button></div>' +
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
      '<button class="luister" id="luister" aria-label="Luister">' + IK.luister + '</button>' +
      '<div class="kernwoord">&#8364; ' + stap.bedrag + '</div>' +
      '<div class="bakje" id="bakje"></div>' +
      '<div class="geldrij">' + soorten.map(function (w) { return '<button class="geldknop" data-w="' + w + '" aria-label="' + w + ' euro">' + geldstuk(w) + '</button>'; }).join('') +
      '<button class="toets ok geldklaar" id="klaar" aria-label="Klaar">' + IK.vink + '</button></div>' +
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
      '<button class="luister' + (c.groot ? ' groot' : '') + '" id="luister" aria-label="Luister">' + IK.luister + '</button>' +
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
  // Drie woorden staan naast elkaar als ze kort zijn; lange woorden staan twee aan twee, met het derde in het midden eronder.
  // Staat er een heel lang woord bij (eekhoorn, schildpad), dan worden de letters iets kleiner zodat het in de knop past.
  function woordRij(woorden) {
    var lang = woorden.some(function (w) { return w.length >= 8; }) ? ' lang' : '';
    if (woorden.length !== 3) return 'woorden' + lang;
    return woorden.every(function (w) { return w.length <= 6; }) ? 'woorden drie' : 'woorden oneven' + lang;
  }
  function toonWoord(stap) {
    toonKeuze(stap, {
      opties: woordKnoppen(stap.opties, stap.doel), rij: woordRij(stap.opties), knop: 'woord', groot: true, log: 'woorden',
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
      rij: metPlaatje ? woordRij(stap.opties.map(function (o) { return o.naam; })) : 'keuzes', knop: metPlaatje ? 'woord' : 'keuze', log: 'woorden',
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
      '<button class="luister groot" id="luister" aria-label="Luister">' + IK.luister + '</button>' +
      '<div class="vakjes">' + stap.klanken.map(function () { return '<span class="vakje"></span>'; }).join('') + '</div>' +
      '<div class="lettertegels">' + stap.tegels.map(function (k, i) { return '<button class="lettertegel" data-i="' + i + '">' + k + '</button>'; }).join('') +
      '<button class="lettertegel wis" id="terug" aria-label="Wissen">' + IK.wis + '</button></div>' +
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
    // makkelijk 8 kaartjes, normaal 12, moeilijker 16 (dan komen dezelfde vormen ook in een andere kleur voor)
    var kaarten = [], paren = [4, 6, 8][puzzelGraad() - 1];
    losseFiguren(paren).forEach(function (f, i) { kaarten.push({ id: i, f: f }); kaarten.push({ id: i, f: f }); });
    kaarten = schud(kaarten);
    toon(kop() + '<main class="opgave">' +
      '<div class="memory m' + kaarten.length + '">' + kaarten.map(function (k, i) {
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
          if (gevonden === paren) verder(1000);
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
  function ks() { return staat[staat.wereld] || staat.kasteel; }   // de inrichting van de wereld die nu aan staat
  function draagt(id) { var k = typeof staat === 'object' && staat && ks(); return !!(k && k.draagt && k.draagt.indexOf(id) >= 0); }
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
    var K = draagt('jurk') ? JURK_BLAUW : JURK_ROZE;
    var zoom = '', u, x;
    for (u = 0.04; u < 1; u += 0.115) { x = 17 + 66 * u; zoom += '<circle cx="' + x.toFixed(1) + '" cy="' + (112.5 + 24 * u * (1 - u)).toFixed(1) + '" r="4.5"/>'; }
    var benen = '<rect x="42" y="106" width="6" height="17" rx="3" fill="' + HUID + '"/><rect x="52" y="106" width="6" height="17" rx="3" fill="' + HUID + '"/>' +
      muiltjes();
    var rok = '<g fill="' + K.e + '">' + zoom + '</g>' +
      '<path d="M37 68 Q14 98 17 112 Q50 124 83 112 Q86 98 63 68 Z" fill="' + K.a + '"/>' +
      '<path d="M37 68 Q14 98 17 112 Q26 115 33 116.5 Q34 92 46 70 Z" fill="' + K.b + '"/><path d="M63 68 Q86 98 83 112 Q74 115 67 116.5 Q66 92 54 70 Z" fill="' + K.b + '"/>' +
      '<path d="M17 112 Q50 124 83 112" stroke="#fff" stroke-width="1.4" fill="none" opacity=".9"/>' +
      '<g fill="#fff"><circle cx="44" cy="92" r="1"/><circle cx="56" cy="99" r="1.1"/><circle cx="48" cy="108" r="1"/><circle cx="27" cy="103" r="1"/><circle cx="73" cy="101" r="1"/><circle cx="52" cy="84" r=".9"/></g>';
    return '<svg class="fig2" style="width:.96em;height:1.32em" viewBox="0 -7 100 138" aria-hidden="true">' +
      '<path d="M30 28 Q17 62 27 94 Q34 99 40 93 Q46 99 50 93 Q54 99 60 93 Q66 99 73 94 Q83 62 70 28 Z" fill="#f2b53a"/>' +
      '<path d="M26.5 58 Q24.5 78 29.5 91 M73.5 58 Q75.5 78 70.5 91 M31 50 Q29 70 34 90 M69 50 Q71 70 66 90" stroke="#ffd772" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
      (zit ? '<g transform="translate(0 -11)">' + benen + '</g><g transform="translate(50 68) scale(1.14 .8) translate(-50 -68)">' + rok + '</g>' : benen + rok) +
      '<path d="M35 61 Q25 72 23 86" stroke="' + HUID + '" stroke-width="5.5" stroke-linecap="round" fill="none"/>' + staf() +
      '<circle cx="23" cy="87.5" r="4" fill="' + HUID + '"/>' + wuifArm() +
      '<path d="M38 54 Q50 50 62 54 L63 70 Q50 75 37 70 Z" fill="' + K.c + '"/><path d="M41 54.5 Q50 61 59 54.5" stroke="' + K.d + '" stroke-width="1.6" fill="none"/>' +
      '<path d="M50 66 c-3.6 -2.4 -3.6 -5.8 -1.8 -5.8 c1 0 1.8 .8 1.8 1.7 c0 -.9 .8 -1.7 1.8 -1.7 c1.8 0 1.8 3.4 -1.8 5.8 Z" fill="#ffd166"/>' +
      '<path d="M37 67.5 Q50 72.5 63 67.5 L63.4 71.5 Q50 76.5 36.6 71.5 Z" fill="#ffd166"/><path d="M60 69 l8 -3 -1 7 Z M60 70 l7 6 -8 -1 Z" fill="#ffbf3c"/>' +
      '<circle cx="35" cy="58.5" r="7.6" fill="' + K.a + '"/><circle cx="65" cy="58.5" r="7.6" fill="' + K.a + '"/><path d="M29 61 Q35 65 41 61 M59 61 Q65 65 71 61" stroke="' + K.d + '" stroke-width="1.5" fill="none"/>' +
      '<rect x="46" y="45" width="8" height="9" fill="' + HUID + '"/><path d="M44 51.5 Q50 56 56 51.5" stroke="#fff" stroke-width="1.1" fill="none"/><circle cx="50" cy="54.6" r="1.3" fill="#7fd3f7"/>' +
      '<g class="knik" style="transform-origin:50px 48px">' + hoofd(heldHoofd('prinses')) + '</g></svg>';
  }
  function prinsTekening(zit) {
    var K = draagt('jurk') ? { a: '#f6f0ff', b: '#ffd166' } : { a: '#4f7fe0', b: '#3f6ad0' };
    var L = draagt('schoentje') ? { a: '#ffd166', b: '#e0a100' } : { a: '#7a4a26', b: '#5e3718' };
    var benen = '<rect x="40" y="88" width="9" height="24" rx="3" fill="#35458f"/><rect x="51" y="88" width="9" height="24" rx="3" fill="#35458f"/>' +
      '<rect x="39" y="107" width="11" height="15" rx="3" fill="' + L.a + '"/><rect x="50" y="107" width="11" height="15" rx="3" fill="' + L.a + '"/><rect x="38.5" y="106" width="12" height="3.5" rx="1.5" fill="#ffd166"/><rect x="49.5" y="106" width="12" height="3.5" rx="1.5" fill="#ffd166"/>' +
      '<ellipse cx="42" cy="124.5" rx="8" ry="4.2" fill="' + L.b + '"/><ellipse cx="58" cy="124.5" rx="8" ry="4.2" fill="' + L.b + '"/>';
    return '<svg class="fig2" style="width:.96em;height:1.32em" viewBox="0 -7 100 138" aria-hidden="true">' +
      (zit ? '<path d="M33 56 Q20 84 25 102 Q50 108 75 102 Q80 84 67 56 Z" fill="#c0396b"/><path d="M37 60 Q28 84 31 101 Q50 105 69 101 Q72 84 63 60 Z" fill="#8e2a52"/><g transform="translate(0 -11)">' + benen + '</g>'
        : '<path d="M33 56 Q20 90 25 114 Q50 120 75 114 Q80 90 67 56 Z" fill="#c0396b"/><path d="M37 60 Q28 90 31 113 Q50 117 69 113 Q72 90 63 60 Z" fill="#8e2a52"/>' + benen) +
      '<path d="M35 61 Q25 72 23 86" stroke="' + K.a + '" stroke-width="6.5" stroke-linecap="round" fill="none"/>' + staf() + '<circle cx="23" cy="88" r="4" fill="' + HUID + '"/>' + wuifArm(K.a) +
      '<path d="M36 55 Q50 51 64 55 L66.5 93 Q50 98 33.5 93 Z" fill="' + K.a + '"/><path d="M47 52.5 L46 96 M53 52.5 L54 96" stroke="#ffd166" stroke-width="1.5"/>' +
      '<circle cx="50" cy="62" r="1.5" fill="#ffd166"/><circle cx="50" cy="69" r="1.5" fill="#ffd166"/>' +
      '<path d="M34.5 76 Q50 80.5 65.5 76 L65.8 81 Q50 85.5 34.2 81 Z" fill="#7a4a26"/><rect x="46.5" y="77.5" width="7" height="6.5" rx="1.2" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<circle cx="35" cy="58.5" r="7" fill="' + K.b + '"/><circle cx="65" cy="58.5" r="7" fill="' + K.b + '"/><path d="M29.5 60.5 Q35 64 40.5 60.5 M59.5 60.5 Q65 64 70.5 60.5" stroke="#ffd166" stroke-width="1.5" fill="none"/>' +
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
  function heldInBedKasteel() {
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
  function katTekening(vacht, licht, streep, oog, band) {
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
      '<path d="M34.5 59.5 Q50 68 65.5 59.5" stroke="' + (band || '#ff6fa8') + '" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="50" cy="66.5" r="3.4" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/><circle cx="50" cy="67.5" r=".9" fill="#a8744f"/></svg>';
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
  // ---- eigen tekens voor de knoppen en het feest, zodat het er op elk apparaat hetzelfde uitziet ----
  function ikoon(inhoud, extra) { return '<svg class="ik' + (extra ? ' ' + extra : '') + '" viewBox="0 0 48 48" aria-hidden="true">' + inhoud + '</svg>'; }
  var IK_SLOT = '<path d="M15 23 V15 a9 9 0 0 1 18 0 V23" fill="none" stroke="#b9a7d6" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="23" rx="6" fill="#ffd166" stroke="#e0a100" stroke-width="1.5"/>' +
    '<circle cx="24" cy="30" r="3.4" fill="#8a5a2b"/><path d="M22.4 31 h3.2 l1.1 7 h-5.4 Z" fill="#8a5a2b"/><path d="M14 26 Q15 24 18 24" stroke="#fff6c9" stroke-width="2" fill="none" stroke-linecap="round"/>';
  var IK = {
    vink: ikoon('<path d="M9 25 L20 36 L39 13" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    kruis: ikoon('<path d="M12 12 L36 36 M36 12 L12 36" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'),
    start: ikoon('<path d="M17 12 L39 24 L17 36 Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>'),
    wis: ikoon('<path d="M18 11 H39 Q43 11 43 15 V33 Q43 37 39 37 H18 L5 24 Z" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/><path d="M23 19 L33 29 M33 19 L23 29" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>'),
    luister: ikoon('<path d="M6 19 H14 L25 10 V38 L14 29 H6 Z" fill="#3b8fd0" stroke="#3b8fd0" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 18 Q36 24 32 30" fill="none" stroke="#5ab0e6" stroke-width="3.6" stroke-linecap="round"/><path d="M37 12 Q45 24 37 36" fill="none" stroke="#8fd0ff" stroke-width="3.6" stroke-linecap="round"/>'),
    hand: ikoon('<g transform="translate(2.5 0)"><g fill="#ffd9bd" stroke="#e0a47c" stroke-width="1.6" stroke-linejoin="round"><rect x="12.5" y="10" width="6" height="22" rx="3"/><rect x="19.2" y="5" width="6" height="26" rx="3"/><rect x="25.9" y="6.5" width="6" height="25" rx="3"/><rect x="32.6" y="11" width="6" height="21" rx="3"/>' +
      '<rect x="6" y="22" width="6.6" height="17" rx="3.3" transform="rotate(-28 12 38)"/><rect x="12" y="23" width="27" height="21" rx="9"/></g><rect x="13.6" y="24.5" width="23.8" height="9" fill="#ffd9bd"/><path d="M11 32 Q13.5 36 13 40" stroke="#ffd9bd" stroke-width="3" fill="none"/>' +
      '<path d="M18.5 25 v4 M25.2 25 v4 M31.9 25 v4" stroke="#e0a47c" stroke-width="1.2" stroke-linecap="round"/></g>'),
    slot: ikoon(IK_SLOT), slotIn: ikoon(IK_SLOT, 'in'),
    palet: ikoon('<path d="M24 5 C11 5 4 14 4 24 C4 35 13 43 24 43 C28 43 30 41 29 38 C28 35 30 32 34 32 H38 C42 32 44 28 44 23 C44 13 36 5 24 5 Z" fill="#f6dcb4" stroke="#c98a4b" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<circle cx="15" cy="17" r="3.9" fill="#ff5d7a"/><circle cx="25.5" cy="12.5" r="3.9" fill="#ffd166"/><circle cx="35.5" cy="18" r="3.9" fill="#6fc77a"/><circle cx="11.5" cy="28" r="3.9" fill="#5ab0e6"/><circle cx="18.5" cy="36" r="3.9" fill="#b388ee"/>'),
    deur: ikoon('<path d="M11 45 V17 a13 13 0 0 1 26 0 V45 Z" fill="#8e5bd0" stroke="#ffd166" stroke-width="3.2" stroke-linejoin="round"/><path d="M24 5 V45" stroke="#6f3fb5" stroke-width="1.6"/>' +
      '<circle cx="20.5" cy="29" r="2.1" fill="#ffd166"/><circle cx="27.5" cy="29" r="2.1" fill="#ffd166"/><path d="M15 18 a9 9 0 0 1 5 -7.5" stroke="#b388ee" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    boom: ikoon('<rect x="21" y="30" width="6" height="15" rx="2" fill="#a8703f"/><circle cx="14" cy="24" r="9" fill="#6fc77a"/><circle cx="34" cy="24" r="9" fill="#4fa35a"/><circle cx="24" cy="16" r="13" fill="#5fb96a"/>' +
      '<circle cx="18.5" cy="13.5" r="2.2" fill="#ffb3d1"/><circle cx="29.5" cy="19" r="2.2" fill="#ffb3d1"/><circle cx="14" cy="26" r="2" fill="#ffb3d1"/><circle cx="34" cy="27" r="2" fill="#ffb3d1"/><circle cx="23" cy="24.5" r="2" fill="#ffb3d1"/>'),
    kasteel: ikoon('<rect x="6" y="19" width="10" height="26" fill="#ffd6e9"/><rect x="32" y="19" width="10" height="26" fill="#ffd6e9"/><rect x="14" y="24" width="20" height="21" fill="#ffc3dc"/>' +
      '<path d="M3.5 20 L11 6 L18.5 20 Z M29.5 20 L37 6 L44.5 20 Z" fill="#b388ee"/><path d="M14 25 L24 9 L34 25 Z" fill="#8e5bd0"/><path d="M24 9 V2" stroke="#8e5bd0" stroke-width="1.4"/><path d="M24 2 l7 2.3 -7 2.3 Z" fill="#ff6fa8"/>' +
      '<path d="M20 45 v-9 a4 4 0 0 1 8 0 v9 Z" fill="#8e5bd0"/><rect x="9" y="27" width="4" height="6" rx="2" fill="#8e5bd0"/><rect x="35" y="27" width="4" height="6" rx="2" fill="#8e5bd0"/>'),
    ster: ikoon('<path transform="translate(1 1) scale(.46)" d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z" fill="#ffd166" stroke="#e0a100" stroke-width="5" stroke-linejoin="round"/>'),
    hart: ikoon('<path d="M24 41 C8 30 4 20 9 13 C13 8 20 9 24 15 C28 9 35 8 39 13 C44 20 40 30 24 41 Z" fill="#ff6fa8" stroke="#e0489a" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 19 Q12 14 16.5 13.5" stroke="#ffd6e9" stroke-width="2.6" fill="none" stroke-linecap="round"/>'),
    fonkel: ikoon('<path d="M24 3 L28.5 19.5 L45 24 L28.5 28.5 L24 45 L19.5 28.5 L3 24 L19.5 19.5 Z" fill="#ffe27a" stroke="#e0a100" stroke-width="1.6" stroke-linejoin="round"/><path d="M39 5 l1.3 3.7 3.7 1.3 -3.7 1.3 -1.3 3.7 -1.3 -3.7 -3.7 -1.3 3.7 -1.3 Z" fill="#ffd166"/>'),
    bloem: ikoon([0, 72, 144, 216, 288].map(function (h) { return '<circle cx="24" cy="12.5" r="9" fill="#ffb3d1" stroke="#ff8fc0" stroke-width="1.2" transform="rotate(' + h + ' 24 24)"/>'; }).join('') + '<circle cx="24" cy="24" r="6.5" fill="#ffd166" stroke="#e0a100" stroke-width="1"/>'),
    noot: ikoon('<path d="M21 34 V9 L39 5 V29" fill="none" stroke="#8e5bd0" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M21 15 L39 11" stroke="#8e5bd0" stroke-width="3.6"/>' +
      '<ellipse cx="15" cy="35" rx="7.5" ry="5.6" fill="#8e5bd0" transform="rotate(-18 15 35)"/><ellipse cx="33" cy="30" rx="7.5" ry="5.6" fill="#8e5bd0" transform="rotate(-18 33 30)"/>')
  };
  // ---- de overige dingen, zelf getekend ----
  function fig(w, h, vak, inhoud) { return '<svg class="fig2" style="width:' + w + 'em;height:' + h + 'em" viewBox="' + vak + '" aria-hidden="true">' + inhoud + '</svg>'; }
  var FONKEL = 'l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1 Z';
  function tulpTekening() {
    return fig(0.55, 1, '0 0 50 90', '<path d="M25 88 V42" stroke="#4fa35a" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M25 82 Q6 72 8 46 Q22 58 25 80 Z" fill="#5fb96a"/><path d="M25 82 Q44 72 42 50 Q28 60 25 80 Z" fill="#6fc77a"/>' +
      '<path d="M9 12 Q5 40 25 45 Q45 40 41 12 Q34 22 25 9 Q16 22 9 12 Z" fill="#ff6fa8"/>' +
      '<path d="M17 20 Q25 6 33 20 Q34 38 25 43 Q16 38 17 20 Z" fill="#ff8fc0"/><path d="M21 22 Q25 14 29 22" stroke="#ffc3dc" stroke-width="1.6" fill="none" stroke-linecap="round"/>');
  }
  function roosTekening() {
    return fig(0.55, 1, '0 0 50 90', '<path d="M25 88 V40" stroke="#4fa35a" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M25 66 Q10 62 8 50 Q20 52 25 62 Z" fill="#5fb96a"/><path d="M25 74 Q40 70 43 58 Q30 60 25 70 Z" fill="#6fc77a"/><path d="M25 54 l-4 -2 M25 80 l4 -2" stroke="#4fa35a" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M12 34 Q25 48 38 34 L32 43 Q25 47 18 43 Z" fill="#4fa35a"/>' +
      '<path d="M8 22 Q8 4 25 5 Q42 4 42 22 Q42 40 25 42 Q8 40 8 22 Z" fill="#e83e6c"/>' +
      '<path d="M14 16 Q25 4 36 16 Q38 28 25 30 Q12 28 14 16 Z" fill="#f2557f"/><path d="M19 17 Q25 10 31 17 Q32 24 25 25 Q18 24 19 17 Z" fill="#e83e6c"/>' +
      '<path d="M22 18 Q25 14 28 18 Q27 22 25 21" stroke="#b82a52" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M10 26 Q18 38 25 36 Q32 38 40 26" stroke="#b82a52" stroke-width="1.3" fill="none" stroke-linecap="round"/>');
  }
  function zonnebloemTekening() {
    var blad = '', i;
    for (i = 0; i < 14; i++) blad += '<ellipse cx="30" cy="9" rx="5" ry="11" fill="' + (i % 2 ? '#ffbf1f' : '#ffd93b') + '" transform="rotate(' + (i * 360 / 14).toFixed(1) + ' 30 28)"/>';
    return fig(0.62, 1.03, '0 0 60 100', '<path d="M30 98 V40" stroke="#4fa35a" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M30 74 Q10 70 8 54 Q24 56 30 70 Z" fill="#5fb96a"/><path d="M30 84 Q50 80 52 64 Q36 66 30 80 Z" fill="#6fc77a"/>' + blad +
      '<circle cx="30" cy="28" r="12.5" fill="#8a5a2b"/><circle cx="30" cy="28" r="8" fill="#a8703f"/><g fill="#6b4220"><circle cx="27" cy="25" r="1.1"/><circle cx="33" cy="26" r="1.1"/><circle cx="30" cy="31" r="1.1"/><circle cx="26" cy="30" r="1"/><circle cx="34" cy="31" r="1"/></g>');
  }
  function bloesemTekening() {
    var blad = '', i;
    for (i = 0; i < 5; i++) blad += '<circle cx="30" cy="13.5" r="11.5" fill="#ffb3d1" stroke="#ff8fc0" stroke-width="1" transform="rotate(' + i * 72 + ' 30 30)"/>';
    return fig(0.8, 0.8, '0 0 60 60', '<path d="M30 30 Q52 44 56 58 Q40 56 30 30 Z" fill="#6fc77a"/>' + blad + '<circle cx="30" cy="30" r="7.5" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/><g fill="#e0a100"><circle cx="28" cy="28" r="1"/><circle cx="33" cy="30" r="1"/><circle cx="29" cy="33" r="1"/></g>');
  }
  function paddenstoelTekening() {
    return fig(0.9, 0.93, '0 0 70 72', '<path d="M24 40 Q19 66 27 69 H43 Q51 66 46 40 Z" fill="#fff3e6" stroke="#e7d5c0" stroke-width="1.2"/>' +
      '<path d="M4 42 Q6 6 35 6 Q64 6 66 42 Q35 51 4 42 Z" fill="#f2557f" stroke="#d63a66" stroke-width="1.2"/>' +
      '<g fill="#fff"><circle cx="22" cy="24" r="6"/><circle cx="42" cy="17" r="5"/><circle cx="53" cy="32" r="4.5"/><circle cx="13" cy="36" r="3.5"/><circle cx="35" cy="35" r="4"/></g>' +
      '<circle cx="30" cy="53" r="1.9" fill="#2b2440"/><circle cx="40" cy="53" r="1.9" fill="#2b2440"/><path d="M31.5 58 Q35 61.5 38.5 58" stroke="#c0396b" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="26.5" cy="57" r="2.2" fill="#ff9fb8" opacity=".6"/><circle cx="43.5" cy="57" r="2.2" fill="#ff9fb8" opacity=".6"/>' +
      '<path d="M12 70 l3 -7 2 7 M52 70 l3 -8 3 8" stroke="#5fb96a" stroke-width="1.8" stroke-linecap="round" fill="none"/>');
  }
  function plantTekening() {
    return fig(0.72, 1, '0 0 60 84', '<path d="M30 54 Q6 46 6 20 Q26 26 30 54 Z" fill="#5fb96a"/><path d="M30 54 Q54 46 54 18 Q34 26 30 54 Z" fill="#6fc77a"/><path d="M30 54 Q19 26 30 4 Q41 26 30 54 Z" fill="#4fa35a"/>' +
      '<path d="M30 50 V12 M26 44 Q16 34 11 26 M34 44 Q44 34 49 24" stroke="#3f8f4d" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
      '<path d="M16 56 H44 L40 82 H20 Z" fill="#ff8fc0"/><rect x="13" y="50" width="34" height="9" rx="3.5" fill="#e0489a"/>' +
      '<path d="M30 76 c-5 -3.4 -5 -8 -2.5 -8 c1.4 0 2.5 1.1 2.5 2.4 c0 -1.3 1.1 -2.4 2.5 -2.4 c2.5 0 2.5 4.6 -2.5 8 Z" fill="#fff" opacity=".9"/>');
  }
  function boeketTekening() {
    function bl(x, y, k) { return '<circle cx="' + x + '" cy="' + y + '" r="9.5" fill="' + k + '"/><circle cx="' + x + '" cy="' + y + '" r="3.6" fill="#ffd166"/>'; }
    return fig(0.8, 1.03, '0 0 70 90', '<path d="M10 30 Q2 22 8 14 Q16 20 16 30 Z M60 30 Q68 22 62 14 Q54 20 54 30 Z M35 16 Q29 6 35 0 Q41 6 35 16 Z" fill="#5fb96a"/>' +
      '<path d="M12 36 L35 88 L58 36 Z" fill="#ffd6e9" stroke="#ff8fc0" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 36 L35 54 L58 36" fill="#ffc3dc" stroke="#ff8fc0" stroke-width="1.2" stroke-linejoin="round"/>' +
      bl(20, 27, '#ff8fc0') + bl(50, 27, '#b388ee') + bl(35, 17, '#fff') + bl(27, 38, '#fff6c9') + bl(43, 38, '#ff6fa8') +
      '<path d="M35 68 L24 60 V76 Z M35 68 L46 60 V76 Z" fill="#8e5bd0"/><circle cx="35" cy="68" r="3.2" fill="#6f3fb5"/>');
  }
  function beerKop(slaap) {
    return '<circle cx="20" cy="15" r="10" fill="#c98a4b"/><circle cx="20" cy="15" r="5" fill="#f1cfa0"/><circle cx="60" cy="15" r="10" fill="#c98a4b"/><circle cx="60" cy="15" r="5" fill="#f1cfa0"/>' +
      '<circle cx="40" cy="30" r="23" fill="#c98a4b"/><ellipse cx="40" cy="38" rx="10.5" ry="8.5" fill="#f1cfa0"/><ellipse cx="40" cy="34.5" rx="3.6" ry="2.6" fill="#5a3d2a"/>' +
      '<path d="M40 37 v3 M40 40 q-3 3 -6 1 M40 40 q3 3 6 1" stroke="#5a3d2a" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      (slaap ? '<path d="M27 27 q4 3 8 0 M45 27 q4 3 8 0" stroke="#2b2440" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
        : '<circle cx="31" cy="27" r="2.8" fill="#2b2440"/><circle cx="49" cy="27" r="2.8" fill="#2b2440"/><circle cx="32" cy="26" r=".9" fill="#fff"/><circle cx="50" cy="26" r=".9" fill="#fff"/>') +
      '<circle cx="25" cy="35" r="3.4" fill="#ff9fb8" opacity=".55"/><circle cx="55" cy="35" r="3.4" fill="#ff9fb8" opacity=".55"/>';
  }
  function beerTekening() {
    return fig(0.9, 1.08, '0 0 80 96', '<ellipse cx="21" cy="85" rx="13" ry="10" fill="#c98a4b"/><ellipse cx="59" cy="85" rx="13" ry="10" fill="#c98a4b"/><ellipse cx="19" cy="87" rx="6.5" ry="5.5" fill="#f1cfa0"/><ellipse cx="61" cy="87" rx="6.5" ry="5.5" fill="#f1cfa0"/>' +
      '<ellipse cx="40" cy="67" rx="24" ry="24" fill="#c98a4b"/><ellipse cx="40" cy="71" rx="14" ry="15" fill="#f1cfa0"/>' +
      '<ellipse cx="15" cy="62" rx="8" ry="13" fill="#b87a3d" transform="rotate(22 15 62)"/><ellipse cx="65" cy="62" rx="8" ry="13" fill="#b87a3d" transform="rotate(-22 65 62)"/>' +
      '<g class="knik" style="transform-origin:40px 52px">' + beerKop(false) + '</g>' +
      '<path d="M40 53 L28 47 V59 Z M40 53 L52 47 V59 Z" fill="#ff6fa8" stroke="#e0489a" stroke-width=".7" stroke-linejoin="round"/><circle cx="40" cy="53" r="3" fill="#e0489a"/>');
  }
  // de beer in bed: alleen het kopje boven de deken, precies over het bed heen
  function beerInBed(naast) {
    return BED_KOP + (naast ? '<g transform="translate(58 25) scale(.5)">' + beerKop(true) + '</g><path d="M62 55 Q78 45 96 52 V62 H62 Z" fill="#b388ee"/>'
      : '<g transform="translate(20 20) rotate(-8 40 30) scale(.56)">' + beerKop(true) + '</g><path d="M52 60 Q60 46 78 50 V62 H52 Z" fill="#b388ee"/><path d="M52 60 Q60 46 78 50 L76 56 Q63 54 58 66 L52 68 Z" fill="#e6d6fb"/>') + '</svg>';
  }
  function konijnTekening() {
    return fig(0.8, 1.14, '0 0 70 100', '<circle cx="56" cy="84" r="6.5" fill="#fff" stroke="#e2d3ee" stroke-width="1"/>' +
      '<ellipse cx="22" cy="94" rx="10.5" ry="5" fill="#fff" stroke="#e2d3ee" stroke-width="1"/><ellipse cx="48" cy="94" rx="10.5" ry="5" fill="#fff" stroke="#e2d3ee" stroke-width="1"/>' +
      '<ellipse cx="35" cy="76" rx="20" ry="20" fill="#fff" stroke="#e2d3ee" stroke-width="1.2"/><ellipse cx="35" cy="80" rx="11" ry="12" fill="#fdf3f8"/>' +
      '<ellipse cx="28" cy="79" rx="4.5" ry="7" fill="#fff" stroke="#e2d3ee" stroke-width="1"/><ellipse cx="42" cy="79" rx="4.5" ry="7" fill="#fff" stroke="#e2d3ee" stroke-width="1"/>' +
      '<g class="knik" style="transform-origin:35px 62px"><path d="M22 40 Q11 6 24 4 Q35 6 32 39 Z" fill="#fff" stroke="#e2d3ee" stroke-width="1.2"/><path d="M24 34 Q18 12 24 10 Q29.5 12 29 33 Z" fill="#ffc3dc"/>' +
      '<path d="M48 40 Q59 6 46 4 Q35 6 38 39 Z" fill="#fff" stroke="#e2d3ee" stroke-width="1.2"/><path d="M46 34 Q52 12 46 10 Q40.5 12 41 33 Z" fill="#ffc3dc"/>' +
      '<ellipse cx="35" cy="50" rx="19.5" ry="16.5" fill="#fff" stroke="#e2d3ee" stroke-width="1.2"/>' +
      '<g class="oog" style="transform-origin:27px 48px"><circle cx="27" cy="48" r="2.8" fill="#2b2440"/><circle cx="27.9" cy="47" r=".9" fill="#fff"/></g><g class="oog" style="transform-origin:43px 48px"><circle cx="43" cy="48" r="2.8" fill="#2b2440"/><circle cx="43.9" cy="47" r=".9" fill="#fff"/></g>' +
      '<path d="M32.7 53 h4.6 l-2.3 2.8 Z" fill="#ff7fa8"/><path d="M35 55.8 v1.8 M35 57.6 q-2.5 2.6 -5 .5 M35 57.6 q2.5 2.6 5 .5" stroke="#5a3d4a" stroke-width="1" fill="none" stroke-linecap="round"/>' +
      '<rect x="33.4" y="58.6" width="3.2" height="3.4" rx=".8" fill="#fff" stroke="#e2d3ee" stroke-width=".6"/>' +
      '<circle cx="23.5" cy="55" r="3" fill="#ff9fb8" opacity=".55"/><circle cx="46.5" cy="55" r="3" fill="#ff9fb8" opacity=".55"/></g>');
  }
  function vlinderTekening() {
    function kant(sp) {
      var x = function (v) { return sp ? 84 - v : v; };
      return '<g class="vleugel" style="transform-origin:42px 32px"><ellipse cx="' + x(22) + '" cy="20" rx="19" ry="16" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.2"/><ellipse cx="' + x(26) + '" cy="46" rx="14" ry="12" fill="#b388ee" stroke="#8e5bd0" stroke-width="1.2"/>' +
        '<circle cx="' + x(20) + '" cy="19" r="6" fill="#ffd6e9"/><circle cx="' + x(20) + '" cy="19" r="2.5" fill="#ffd166"/><circle cx="' + x(25) + '" cy="47" r="4" fill="#e6d6fb"/><circle cx="' + x(10) + '" cy="26" r="1.8" fill="#fff"/></g>';
    }
    return fig(0.95, 0.72, '0 0 84 64', kant(false) + kant(true) +
      '<path d="M41 10 Q36 2 31 3 M43 10 Q48 2 53 3" stroke="#5a3d6b" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="31" cy="3" r="1.5" fill="#5a3d6b"/><circle cx="53" cy="3" r="1.5" fill="#5a3d6b"/>' +
      '<ellipse cx="42" cy="34" rx="4" ry="17" fill="#5a3d6b"/><circle cx="42" cy="14" r="5.2" fill="#5a3d6b"/><circle cx="40.3" cy="13" r="1" fill="#fff"/><circle cx="43.7" cy="13" r="1" fill="#fff"/>');
  }
  function duifTekening() {
    return fig(1.05, 0.77, '0 0 96 70', '<path d="M20 40 L2 28 L7 41 L0 49 L22 49 Z" fill="#fff" stroke="#d9d0ea" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M16 44 Q30 24 58 30 Q76 32 80 44 Q70 59 44 59 Q24 58 16 44 Z" fill="#fff" stroke="#d9d0ea" stroke-width="1.3"/>' +
      '<circle cx="76" cy="30" r="11" fill="#fff" stroke="#d9d0ea" stroke-width="1.3"/><path d="M86 27.5 L95.5 31 L86 34 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".6"/>' +
      '<circle cx="79" cy="28" r="1.8" fill="#2b2440"/><circle cx="79.6" cy="27.4" r=".6" fill="#fff"/><circle cx="74" cy="34" r="2.6" fill="#ff9fb8" opacity=".5"/>' +
      '<g class="knik" style="transform-origin:44px 40px"><path d="M32 40 Q34 5 62 2 Q57 15 64 21 Q55 26 60 35 Q47 42 32 40 Z" fill="#f4eefb" stroke="#d9d0ea" stroke-width="1.3" stroke-linejoin="round"/><path d="M40 34 Q42 18 54 10 M47 35 Q49 24 57 19" stroke="#d9d0ea" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>' +
      '<path d="M92 41 c-4 -2.7 -4 -6.4 -2 -6.4 c1.1 0 2 .9 2 1.9 c0 -1 .9 -1.9 2 -1.9 c2 0 2 3.7 -2 6.4 Z" fill="#ff6fa8"/>');
  }
  function sterTekening() {
    var p = '', i, r, h;
    for (i = 0; i < 10; i++) { r = i % 2 ? 12.5 : 28; h = (i * 36 - 90) * Math.PI / 180; p += (i ? 'L' : 'M') + (32 + r * Math.cos(h)).toFixed(1) + ' ' + (35 + r * Math.sin(h)).toFixed(1) + ' '; }
    return fig(0.8, 0.8, '0 0 64 66', '<path d="' + p + 'Z" fill="#ffd166" stroke="#e0a100" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<circle cx="26.5" cy="35" r="2.3" fill="#5a3d2a"/><circle cx="37.5" cy="35" r="2.3" fill="#5a3d2a"/><path d="M28 40.5 Q32 44.5 36 40.5" stroke="#5a3d2a" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="23" cy="40" r="2.4" fill="#ff9fb8" opacity=".7"/><circle cx="41" cy="40" r="2.4" fill="#ff9fb8" opacity=".7"/><path class="twinkel" d="M55 5 ' + FONKEL + '" fill="#fff"/>');
  }
  function maanTekening() {
    return fig(0.8, 0.8, '0 0 64 64', '<path d="M40 4 A30 30 0 1 0 60 44 A24 24 0 1 1 40 4 Z" fill="#ffe27a" stroke="#e0a100" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M19 30 q3.5 3 7 0" stroke="#5a3d2a" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M19 41 Q23 45 28 42" stroke="#5a3d2a" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="15.5" cy="37" r="2.8" fill="#ff9fb8" opacity=".7"/>' +
      '<path class="twinkel" d="M48 20 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".5"/><circle cx="56" cy="10" r="1.4" fill="#fff"/>');
  }
  function diamantTekening() {
    return fig(0.78, 0.66, '0 0 64 54', '<path d="M14 4 H50 L62 20 H2 Z" fill="#bfe9ff"/><path d="M2 20 H62 L32 52 Z" fill="#7fd3f7"/><path d="M22 20 L32 52 L42 20 Z" fill="#a6e0fb"/>' +
      '<path d="M14 4 L22 20 L32 4 L42 20 L50 4 M22 20 L32 52 L42 20 M2 20 H62" stroke="#fff" stroke-width="1.3" fill="none" stroke-linejoin="round"/>' +
      '<path d="M14 4 H50 L62 20 L32 52 L2 20 Z" fill="none" stroke="#4aa3df" stroke-width="1.6" stroke-linejoin="round"/><path class="twinkel" d="M54 2 ' + FONKEL + '" fill="#fff"/>');
  }
  function cadeauTekening() {
    return fig(0.85, 0.95, '0 0 70 78', '<rect x="8" y="32" width="54" height="42" rx="4" fill="#ff8fc0"/><g fill="#fff" opacity=".85"><circle cx="18" cy="46" r="2"/><circle cx="52" cy="50" r="2"/><circle cx="20" cy="64" r="2"/><circle cx="50" cy="66" r="2"/></g>' +
      '<rect x="4" y="23" width="62" height="13" rx="3.5" fill="#ff6fa8"/><rect x="30" y="23" width="10" height="51" fill="#8e5bd0"/>' +
      '<path d="M35 24 Q14 2 9 13 Q9 25 35 24 Z M35 24 Q56 2 61 13 Q61 25 35 24 Z" fill="#b388ee" stroke="#8e5bd0" stroke-width="1.3" stroke-linejoin="round"/><circle cx="35" cy="23" r="4.5" fill="#8e5bd0"/>');
  }
  function kaarsTekening() {
    return fig(0.47, 0.9, '0 0 44 84', '<ellipse cx="22" cy="76" rx="18" ry="5.5" fill="#ffd166" stroke="#e0a100" stroke-width="1"/><rect x="12" y="62" width="20" height="13" rx="3.5" fill="#ffbf3c" stroke="#e0a100" stroke-width="1"/>' +
      '<rect x="15" y="27" width="14" height="38" rx="3" fill="#fff0f7" stroke="#ffc3dc" stroke-width="1.1"/><path d="M15 33 Q18 40 20.5 33 Q22 37 24 33 V28 H15 Z" fill="#ffd6e9"/>' +
      '<path d="M22 27 v-4" stroke="#5a3d2a" stroke-width="1.3" stroke-linecap="round"/><ellipse class="vlam" cx="22" cy="14" rx="6" ry="10" fill="#ffb703"/><ellipse cx="22" cy="16.5" rx="2.6" ry="5" fill="#fff3b0"/>');
  }
  function cupcakeTekening() {
    return fig(0.7, 0.84, '0 0 60 72', '<path d="M12 40 H48 L43 70 H17 Z" fill="#b388ee"/><path d="M20 42 l2 26 M27 42 l1 27 M33 42 l-1 27 M40 42 l-2 26" stroke="#8e5bd0" stroke-width="1.5"/>' +
      '<path d="M8 41 Q5 29 17 28 Q15 16 30 16 Q45 16 43 28 Q55 29 52 41 Q30 46 8 41 Z" fill="#ffd6e9" stroke="#ffb3d1" stroke-width="1"/><path d="M20 20 Q30 4 40 20 Q30 24 20 20 Z" fill="#ff8fc0"/>' +
      '<circle cx="30" cy="9" r="5.2" fill="#ff5d7a"/><path d="M30 4 q2 -4 5 -4" stroke="#4fa35a" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="28.3" cy="7.5" r="1.2" fill="#fff" opacity=".7"/>' +
      '<g stroke-width="2" stroke-linecap="round"><path d="M16 34 l3 1" stroke="#7fd3f7"/><path d="M26 30 l3 -1" stroke="#ffd166"/><path d="M36 35 l3 1" stroke="#8e5bd0"/><path d="M44 33 l2 -2" stroke="#6fd08c"/><path d="M22 38 l2 -2" stroke="#ff6fa8"/></g>');
  }
  function theepotTekening() {
    function bloem(x, y) { var u = '', i; for (i = 0; i < 5; i++) u += '<circle cx="' + x + '" cy="' + (y - 4) + '" r="2.6" fill="#fff" transform="rotate(' + i * 72 + ' ' + x + ' ' + y + ')"/>'; return u + '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#ffd166"/>'; }
    return fig(1.05, 0.79, '0 0 96 72', '<path d="M70 42 Q86 36 88 14 L95 16 Q96 44 72 56 Z" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M24 28 Q3 27 5 43 Q7 58 25 55" stroke="#e0489a" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="46" cy="67" rx="17" ry="3.8" fill="#e0489a"/><ellipse cx="46" cy="44" rx="28" ry="24" fill="#ff8fc0" stroke="#e0489a" stroke-width="1.3"/>' +
      '<path d="M26 34 Q30 26 38 24" stroke="#ffd6e9" stroke-width="3" fill="none" stroke-linecap="round"/>' + bloem(40, 46) + bloem(57, 52) +
      '<ellipse cx="46" cy="22" rx="17" ry="5.5" fill="#ff6fa8" stroke="#e0489a" stroke-width="1.2"/><circle cx="46" cy="14.5" r="4.8" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<path class="twinkel" d="M88 9 q-4 -3 0 -6 M93 9 q-4 -4 0 -8" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>');
  }
  function boekenTekening() {
    function boek(x, y, w, k) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="16" rx="3" fill="' + k + '"/><rect x="' + (x + 9) + '" y="' + (y + 3) + '" width="' + (w - 10) + '" height="10" rx="1" fill="#fff"/><path d="M' + (x + 12) + ' ' + (y + 6.5) + ' h' + (w - 16) + ' M' + (x + 12) + ' ' + (y + 9.5) + ' h' + (w - 16) + '" stroke="#e3d6ee" stroke-width=".8"/><rect x="' + (x + 3) + '" y="' + y + '" width="2.5" height="16" fill="#ffd166"/>'; }
    return fig(0.95, 0.7, '0 0 84 62', boek(8, 44, 68, '#8e5bd0') + boek(14, 28, 60, '#ff6fa8') + boek(10, 12, 56, '#5ab0e6') +
      '<path d="M40 11 c-5 -3.4 -5 -8 -2.5 -8 c1.4 0 2.5 1.1 2.5 2.4 c0 -1.3 1.1 -2.4 2.5 -2.4 c2.5 0 2.5 4.6 -2.5 8 Z" fill="#ff8fc0"/>');
  }
  function spiegelTekening() {
    return fig(0.68, 1.1, '0 0 64 104', '<path d="M22 76 L13 100 M42 76 L51 100" stroke="#e0a100" stroke-width="5" stroke-linecap="round"/><path d="M12 100 H52" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>' +
      '<ellipse cx="32" cy="44" rx="27" ry="38" fill="#ffd166" stroke="#e0a100" stroke-width="1.6"/><ellipse cx="32" cy="44" rx="20.5" ry="31.5" fill="#d6f1ff" stroke="#e0a100" stroke-width="1"/>' +
      '<path d="M20 30 Q22 20 30 16 M22 42 Q23 38 25 35" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/><path class="twinkel" d="M41 54 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" fill="#fff"/>' +
      '<path d="M32 9 c-6 -4 -6 -9.5 -3 -9.5 c1.6 0 3 1.3 3 2.8 c0 -1.5 1.4 -2.8 3 -2.8 c3 0 3 5.5 -3 9.5 Z" fill="#ff6fa8" stroke="#e0489a" stroke-width=".7"/>');
  }
  function schilderijTekening() {
    return fig(0.95, 0.81, '0 0 84 72', '<rect x="3" y="3" width="78" height="66" rx="6" fill="#ffd166" stroke="#e0a100" stroke-width="1.6"/><rect x="11" y="11" width="62" height="50" fill="#cfeeff" stroke="#e0a100" stroke-width="1"/>' +
      '<circle cx="60" cy="23" r="6" fill="#ffe27a"/><path d="M11 50 Q28 36 44 48 Q58 40 73 50 V61 H11 Z" fill="#a9e092"/>' +
      '<rect x="33" y="34" width="18" height="18" fill="#ffc3dc"/><rect x="29" y="30" width="7" height="22" fill="#ffd6e9"/><rect x="48" y="30" width="7" height="22" fill="#ffd6e9"/>' +
      '<path d="M27.5 30 L32.5 20 L37.5 30 Z M46.5 30 L51.5 20 L56.5 30 Z M35 34 L42 24 L49 34 Z" fill="#b388ee"/><path d="M39.5 52 v-6 a2.5 2.5 0 0 1 5 0 v6 Z" fill="#8e5bd0"/>' +
      '<g fill="#fff6c9"><circle cx="7" cy="7" r="2.2"/><circle cx="77" cy="7" r="2.2"/><circle cx="7" cy="65" r="2.2"/><circle cx="77" cy="65" r="2.2"/></g>');
  }
  var JURK_ROZE = { a: '#ff8fc0', b: '#ff6fa8', c: '#e0489a', d: '#ffd6e9', e: '#ffe3f0' }, JURK_BLAUW = { a: '#8fd0ff', b: '#5ab0e6', c: '#3b8fd0', d: '#d6efff', e: '#e3f4ff' };
  var HANGER = '<path d="M36 13 q-1 -9 5 -9 q5 0 4 5" stroke="#b98a5a" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M18 21 L36 12 L54 21" stroke="#b98a5a" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  function jurkTekening() {
    var K = JURK_BLAUW, zoom = '', x;
    for (x = 10; x <= 62; x += 8.7) zoom += '<circle cx="' + x.toFixed(1) + '" cy="' + (89 + 5 * (1 - Math.pow((x - 36) / 30, 2))).toFixed(1) + '" r="4.6"/>';
    return fig(0.8, 1.07, '0 0 72 100', HANGER + '<g fill="' + K.e + '">' + zoom + '</g>' +
      '<path d="M25 42 Q3 76 5 89 Q36 99 67 89 Q69 76 47 42 Z" fill="' + K.a + '"/><path d="M25 42 Q3 76 5 89 Q14 92 20 93 Q22 68 32 44 Z" fill="' + K.b + '"/><path d="M47 42 Q69 76 67 89 Q58 92 52 93 Q50 68 40 44 Z" fill="' + K.b + '"/>' +
      '<g fill="#fff"><circle cx="32" cy="64" r="1.1"/><circle cx="42" cy="72" r="1.2"/><circle cx="36" cy="84" r="1.1"/><circle cx="16" cy="80" r="1"/><circle cx="56" cy="78" r="1"/></g>' +
      '<path d="M26 20 Q36 26 46 20 L48 43 Q36 48 24 43 Z" fill="' + K.c + '"/><path d="M28 21.5 Q36 29 44 21.5" stroke="' + K.d + '" stroke-width="1.6" fill="none"/>' +
      '<circle cx="22.5" cy="24" r="7.5" fill="' + K.a + '"/><circle cx="49.5" cy="24" r="7.5" fill="' + K.a + '"/><path d="M24 40.5 Q36 45.5 48 40.5 L48.4 44.5 Q36 49.5 23.6 44.5 Z" fill="#ffd166"/>');
  }
  function pakTekening() {
    return fig(0.8, 1.07, '0 0 72 100', HANGER + '<path d="M20 21 Q36 27 52 21 L56 88 Q36 94 16 88 Z" fill="#f6f0ff" stroke="#d9d0ea" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M32 24 L30 91 M40 24 L42 91" stroke="#ffd166" stroke-width="2"/><circle cx="36" cy="38" r="2" fill="#ffd166"/><circle cx="36" cy="48" r="2" fill="#ffd166"/>' +
      '<path d="M18.5 62 Q36 67 53.5 62 L54 68 Q36 73 18 68 Z" fill="#7a4a26"/><rect x="32" y="62.5" width="8" height="8" rx="1.3" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<ellipse cx="19" cy="24" rx="9" ry="6" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/><ellipse cx="53" cy="24" rx="9" ry="6" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/><path d="M27 22 L36 28 L45 22 L43 19 L36 23.5 L29 19 Z" fill="#fff" stroke="#d9d0ea" stroke-width=".7"/>');
  }
  function schoentjeTekening() {
    return fig(0.9, 0.56, '0 0 84 52', '<path d="M6 30 Q4 15 16 14 Q26 14 30 24 Q44 35 66 34 Q80 34 80 42 Q80 47 74 47 H40 Q30 47 26 40 L22 35 V47 H10 Q6 47 6 41 Z" fill="#cfeeff" stroke="#7fc4ee" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<path d="M11 28 Q10 20 16 19 M40 37 Q52 41 66 40" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="67" cy="37" r="3.6" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<path class="twinkel" d="M50 8 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" fill="#fff" stroke="#bfe9ff" stroke-width=".5"/><path class="twinkel" d="M72 18 ' + FONKEL + '" fill="#fff"/>');
  }
  function laarsTekening() {
    return fig(0.7, 0.84, '0 0 60 72', '<rect x="12" y="63" width="46" height="6" rx="2.5" fill="#a8744f"/><path d="M16 8 H38 V44 Q54 46 56 58 V65 H14 Z" fill="#ffd166" stroke="#e0a100" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<rect x="13" y="4" width="28" height="11" rx="3.5" fill="#ffbf3c" stroke="#e0a100" stroke-width="1.2"/><path d="M21 22 Q19 34 21 46" stroke="#fff6c9" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path class="twinkel" d="M28 24 l1.8 4.5 4.8 .5 -3.6 3.2 1.1 4.7 -4.1 -2.4 -4.1 2.4 1.1 -4.7 -3.6 -3.2 4.8 -.5 Z" fill="#fff"/>');
  }
  function muiltjes() {
    return draagt('schoentje')
      ? '<ellipse cx="42.5" cy="125" rx="7.6" ry="4.1" fill="#cfeeff" stroke="#7fc4ee" stroke-width="1"/><ellipse cx="57.5" cy="125" rx="7.6" ry="4.1" fill="#cfeeff" stroke="#7fc4ee" stroke-width="1"/><path d="M38 124 h5 M53 124 h5" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><circle cx="39.5" cy="123.4" r="1.5" fill="#ffd166"/><circle cx="60.5" cy="123.4" r="1.5" fill="#ffd166"/>'
      : '<ellipse cx="42.5" cy="125" rx="7.6" ry="4.1" fill="#e0489a"/><ellipse cx="57.5" cy="125" rx="7.6" ry="4.1" fill="#e0489a"/><circle cx="39.5" cy="123.4" r="1.5" fill="#ffd166"/><circle cx="60.5" cy="123.4" r="1.5" fill="#ffd166"/>';
  }
  function tafelTekening() {
    return fig(1.5, 0.97, '0 0 130 84', '<ellipse cx="65" cy="78" rx="28" ry="5.5" fill="#ffd166" stroke="#e0a100" stroke-width="1"/><rect x="60" y="40" width="10" height="36" fill="#ffbf3c" stroke="#e0a100" stroke-width="1"/>' +
      '<path d="M5 16 Q5 44 14 49 Q22 40 30 49 Q38 40 46 49 Q54 40 62 49 Q70 40 78 49 Q86 40 94 49 Q102 40 110 49 Q118 40 125 16 Z" fill="#ffd6e9" stroke="#ff8fc0" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<g fill="#ff8fc0" opacity=".8"><circle cx="22" cy="36" r="2"/><circle cx="44" cy="38" r="2"/><circle cx="65" cy="39" r="2"/><circle cx="86" cy="38" r="2"/><circle cx="108" cy="36" r="2"/></g>' +
      '<ellipse cx="65" cy="16" rx="60" ry="12.5" fill="#fff0f7" stroke="#ff8fc0" stroke-width="1.5"/><ellipse cx="65" cy="16" rx="51" ry="9" fill="none" stroke="#ffc3dc" stroke-width="1.2" stroke-dasharray="3 3"/>');
  }
  var KAT_KLEUR = { kat: ['#f6a23c', '#ffe6c2', '#d97b1c', '#6cc777'], poes: ['#bdb8cc', '#ffffff', '#928ca8', '#5ab0e6'], zwartekat: ['#463e5e', '#6a6288', '#2b2440', '#ffd166'] };
  // een kat die ligt te slapen, voor op het bed of de bank
  function katLigTekening(vacht, licht, streep) {
    return fig(1.2, 0.66, '0 0 112 62', '<path d="M92 44 Q113 40 105 54 Q86 62 56 57" stroke="' + vacht + '" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M62 57.5 Q59 57.5 56 57" stroke="' + licht + '" stroke-width="8" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="62" cy="40" rx="40" ry="18" fill="' + vacht + '"/><path d="M60 23 q2.5 6 0 11 M72 24 q2.5 6 0 11 M84 27 q2.5 5 0 9" stroke="' + streep + '" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="46" cy="54" rx="8" ry="5" fill="' + licht + '"/><ellipse cx="62" cy="55" rx="8" ry="5" fill="' + licht + '"/>' +
      '<g class="knik" style="transform-origin:30px 46px"><path d="M11 23 L13 2 L28 14 Z M49 23 L47 2 L32 14 Z" fill="' + vacht + '"/><path d="M15 17 L16 8 L23 13.5 Z M45 17 L44 8 L37 13.5 Z" fill="#ffb3cf"/>' +
      '<ellipse cx="30" cy="30" rx="21.5" ry="18" fill="' + vacht + '"/><path d="M30 13 v6 M25 14 l1 5 M35 14 l-1 5" stroke="' + streep + '" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M18 30 q4 3.5 8 0 M34 30 q4 3.5 8 0" stroke="#2b2440" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="26" cy="38" rx="5.8" ry="4.4" fill="' + licht + '"/><ellipse cx="34" cy="38" rx="5.8" ry="4.4" fill="' + licht + '"/><path d="M28 34.5 h4 l-2 2.5 Z" fill="#ff7fa8"/>' +
      '<path d="M30 37 v1.5 M30 38.5 q-2.2 2.3 -4.4 .4 M30 38.5 q2.2 2.3 4.4 .4" stroke="#5a3d4a" stroke-width=".9" fill="none" stroke-linecap="round"/>' +
      '<path d="M21 37.5 l-10 -2 M21 39.5 l-10 1.5 M39 37.5 l10 -2 M39 39.5 l10 1.5" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".9"/>' +
      '<circle cx="17" cy="36" r="2.6" fill="#ff9fb8" opacity=".5"/><circle cx="43" cy="36" r="2.6" fill="#ff9fb8" opacity=".5"/></g>');
  }
  function heldTekening(zit) { return W.heldTekening(zit); }
  // Wat de prinses of prins kan dragen: sleep het op de figuur en het gaat aan; een tik op de figuur legt het weer neer.
  var DRAAGBAAR = { kroon: 1, strik: 1, toverstaf: 1, ballon: 1, jurk: 1, schoentje: 1 };
  function heldNaam() { return W.heldNaam(); }
  function draagZin(id) { return W.draagZin(id); }
  function draagZinKasteel(id) {
    var prins = staat.held === 'prins';
    return { kroon: 'draagt de kroon', strik: 'heeft de strik om', toverstaf: 'heeft de toverstaf', ballon: 'houdt de ballon vast',
      jurk: prins ? 'heeft het feestpak aan' : 'heeft de nieuwe jurk aan', schoentje: prins ? 'heeft de gouden laarzen aan' : 'heeft de glazen muiltjes aan' }[id];
  }
  // ---- dingen die op of in iets anders horen ----
  // kasteel.op[id] = waar het ding op zit, ligt of staat: de figuur op bed, bank, troon of eenhoorn; katten en de beer
  // op bed of bank; de taart, de theepot, het cakeje, de kaars en de bloemen op de tafel.
  var KATTEN = ['kat', 'poes', 'zwartekat'], OP_TAFEL = ['taart', 'theepot', 'cupcake', 'kaars', 'boeket'];
  // De rollen komen uit de wereld: wie de figuur is, waar die op kan rijden, wie er op een meubel gaat liggen en wie de knuffel is.
  function isRijdier(id) { return W.rijdieren.indexOf(id) >= 0; }
  function isLigger(id) { return W.liggers.indexOf(id) >= 0; }
  function soortOp(id) { return id === W.held ? 'held' : W.opTafel.indexOf(id) >= 0 ? 'ding' : 'dier'; }
  function magOp(id, anker) {
    if (id === W.held) return ['bed', 'bank', 'troon'].indexOf(anker) >= 0 || isRijdier(anker);
    if (isLigger(id) || id === W.knuffel) return anker === 'bed' || anker === 'bank';
    return W.opTafel.indexOf(id) >= 0 && anker === 'tafel';
  }
  // de plekken op een meubel, als deel van zijn vak (0 = links of boven, 1 = rechts of onder)
  var PLEKKEN_OP = {
    bed: { dier: [[0.78, 0.66]] },
    bank: { held: [[0.5, 0.644]], dier: [[0.72, 0.76], [0.28, 0.76]] },
    eenhoorn: { held: [[0.443, 0.455]] },
    tafel: { ding: [[0.5, 0.23], [0.17, 0.25], [0.83, 0.25]] }
  };
  function inBed(id, anker) { return anker === 'bed' && (id === W.held || id === W.knuffel); }   // ligt onder de deken
  function opAnker(id, d) {
    var a = ks().op[id];
    if (!a || !d[id]) return '';
    if (a === 'troon') return d === ks().binnen ? a : '';
    return d[a] ? a : '';
  }
  function ridders(anker, d) { return Object.keys(ks().op).filter(function (id) { return opAnker(id, d) === anker; }); }
  function zelfdeSoort(id, anker, d) { return ridders(anker, d).filter(function (x) { return !inBed(x, anker) && soortOp(x) === soortOp(id); }); }
  function vak(html) { var m = /width:([\d.]+)em;height:([\d.]+)em/.exec(html); return m ? [+m[1], +m[2]] : [1, 1]; }
  function schaal(y, id) { return (0.7 + 0.006 * y) * (MAAT[id] || 1); }
  // hoe groot een ding getekend wordt: op een meubel even groot als het meubel het vraagt
  function schaalOp(id, d) {
    var a = opAnker(id, d);
    if (!a) return schaal(d[id][1], id);
    if (a === 'troon') return schaal(46, id);
    if (inBed(id, a)) return schaal(d.bed[1], 'bed');
    return (0.7 + 0.006 * d[a][1]) * (isLigger(id) ? (a === 'bed' ? 0.62 : 0.85) : isRijdier(a) ? MAAT[W.held] * 0.9 : (MAAT[id] || 1));
  }
  // het plaatje van een ding: de figuur zit of slaapt, een kat op een meubel ligt, de beer in bed slaapt
  function beeldVan(id, d) {
    var a = opAnker(id, d);
    if (id === W.held && a) return a === 'bed' ? W.heldInBed() : heldTekening(true);
    if (id === W.knuffel && a === 'bed') return W.knuffelInBed(opAnker(W.held, d) === 'bed');
    if (a && isLigger(id)) return W.ligTekening(id);
    return spul(id)[1];
  }
  // waar een ding staat dat op een meubel hoort, in procenten van de plaat
  function plekOp(id, d) {
    var a = opAnker(id, d);
    if (a === 'troon') return [50, 46];
    var p = d[a];
    if (inBed(id, a)) return p.slice();
    var s = soortOp(id), rij = zelfdeSoort(id, a, d), slot = PLEKKEN_OP[a][s][Math.max(0, rij.indexOf(id))] || PLEKKEN_OP[a][s][0];
    var va = vak(spul(a)[1]), vr = vak(beeldVan(id, d)), fa = schaal(p[1], a), fr = schaalOp(id, d);
    var voet = id === W.held ? (isRijdier(a) ? W.zadel[a] : 0.87) : isLigger(id) ? 0.93 : 0.96;
    // 1 em van de plaat is 1/11 van de breedte: 9,09 procent breed en 13,64 procent hoog
    return [Math.round((p[0] + (slot[0] - 0.5) * va[0] * fa * 9.091) * 10) / 10,
      Math.round((p[1] + ((slot[1] - 0.5) * va[1] * fa - (voet - 0.5) * vr[1] * fr) * 13.636) * 10) / 10];
  }
  // alles wat op een meubel hoort op zijn plek zetten (na elke verplaatsing)
  function syncOp(d) { Object.keys(ks().op).forEach(function (id) { if (opAnker(id, d)) d[id] = plekOp(id, d); }); }
  // iets gaat van de plaat af: het is nergens meer op, en wat erop stond blijft los staan
  function losVan(id, d) {
    var op = ks().op;
    delete op[id];
    Object.keys(op).forEach(function (r) { if (op[r] === id && d[r]) delete op[r]; });
  }
  function deNaam(id) { return W.namen[id] || spul(id)[2].replace(/^een /, 'De '); }
  function opZin(id, a) {
    if (id === W.held) return heldNaam() + (a === 'bed' ? ' gaat slapen. Welterusten!' : isRijdier(a) ? ' rijdt op ' + deNaam(a).replace(/^./, function (c) { return c.toLowerCase(); }) + '.' : ' zit op de ' + a + '.');
    if (a === 'tafel') return deNaam(id) + ' staat op de tafel.';
    if (id === W.knuffel) return deNaam(id) + (a === 'bed' ? ' ligt in bed.' : ' zit op de bank.');
    return deNaam(id) + ' ligt lekker op ' + (a === 'bed' ? 'het bed.' : 'de bank.');
  }
  // Na het neerzetten: iets draagbaars op de figuur gaat aan; wat bij een meubel hoort en erop losgelaten wordt, gaat erop.
  function zetNeer(id, d) {
    var k = ks(), p = d[id], h = d[W.held], doel = '';
    if (DRAAGBAAR[id] && h && opAnker(W.held, d) !== 'bed' && Math.abs(p[0] - h[0]) < 7 && Math.abs(p[1] - h[1]) < 14) {
      delete d[id]; delete k.op[id]; k.draagt.push(id); zetHeld(); spreek(heldNaam() + ' ' + draagZin(id) + '.'); return;
    }
    delete k.op[id];
    ['bed', 'bank'].concat(W.rijdieren, ['tafel', 'troon']).forEach(function (a) {
      if (doel || !magOp(id, a)) return;
      if (a === 'troon') { if (d === k.binnen && Math.abs(p[0] - 50) < 9 && p[1] > 34 && p[1] < 68) doel = a; return; }
      var m = d[a];
      if (!m) return;
      var v = vak(spul(a)[1]), f = schaal(m[1], a), bx = v[0] * f * 9.091 * 0.48, by = v[1] * f * 13.636 * 0.5;
      if (Math.abs(p[0] - m[0]) > bx || p[1] - m[1] > by * 0.9 || m[1] - p[1] > by * 1.7) return;
      if (!inBed(id, a) && zelfdeSoort(id, a, d).length >= PLEKKEN_OP[a][soortOp(id)].length) return;   // vol
      doel = a;
    });
    if (doel) { k.op[id] = doel; spreek(opZin(id, doel)); }
    syncOp(d);
  }
  // tik op de figuur: het laatste wat hij of zij draagt gaat af en ligt ernaast
  function zetAf(d) {
    var id = ks().draagt.pop(), h = d[W.held], a = opAnker(W.held, d), opzij = 9;
    // zit of rijdt de figuur, dan komt het ding naast het meubel of de eenhoorn te liggen, niet erachter
    if (a && a !== 'troon') { h = d[a]; opzij = Math.round(vak(spul(a)[1])[0] * schaal(h[1], a) * 9.091 / 2) + 2; }
    d[id] = [h[0] + opzij > 95 ? Math.max(5, Math.round(h[0] - opzij)) : Math.round(h[0] + opzij), Math.min(93, Math.round(h[1] + 6))];
    zetHeld();
    return id;
  }
  // zet de prinses of de prins in de lijst, naar de keuze in het ouderdeel; bij de prins horen een feestpak en laarzen
  function zetHeld() { W.zetHeld(); }
  function zetHeldKasteel() {
    var prins = staat.held === 'prins', p = spul('prinses'), j = spul('jurk'), s = spul('schoentje');
    p[1] = heldTekeningKasteel(); p[2] = prins ? 'een prins' : 'een prinses';
    j[1] = prins ? pakTekening() : jurkTekening(); j[2] = prins ? 'een feestpak' : 'een jurk';
    s[1] = prins ? laarsTekening() : schoentjeTekening(); s[2] = prins ? 'een gouden laars' : 'een glazen muiltje';
  }
  // Grote en kleine prijzen wisselen elkaar af: na een paar kleine dingen komt er steeds een grote prijs.
  var GROOT = ['eenhoorn', 'prinses', 'bed', 'regenboog', 'taart', 'fee', 'draaimolen', 'bank', 'zwaan', 'piano'];
  function isGroot(id) { return GROOT.indexOf(id) >= 0; }
  var SPULLEN = [   // id, plaatje, naam voor de stem. Bij elk nieuw level komt het eerstvolgende ding vrij dat ze nog niet heeft.
    ['kat', katTekening.apply(null, KAT_KLEUR.kat), 'een kat'], ['eenhoorn', eenhoornTekening(), 'een eenhoorn'], ['tulp', tulpTekening(), 'een tulp'], ['strik', strikTekening(), 'een strik'],
    ['prinses', prinsesTekening(), 'een prinses'], ['roos', roosTekening(), 'een roos'], ['beer', beerTekening(), 'een knuffelbeer'], ['kroon', kroonTekening(), 'een kroon'],
    ['bed', bedTekening(), 'een bed'], ['poes', katTekening.apply(null, KAT_KLEUR.poes), 'een poes'], ['ballon', ballonTekening(), 'een ballon'], ['vlinder', vlinderTekening(), 'een vlinder'],
    ['regenboog', regenboogTekening(), 'een regenboog'], ['spiegel', spiegelTekening(), 'een spiegel'], ['zonnebloem', zonnebloemTekening(), 'een zonnebloem'], ['konijn', konijnTekening(), 'een konijn'],
    ['tafel', tafelTekening(), 'een tafel'], ['taart', taartTekening(), 'een taart'], ['ster', sterTekening(), 'een ster'], ['schilderij', schilderijTekening(), 'een schilderij'], ['cadeau', cadeauTekening(), 'een cadeau'],
    ['fee', feeTekening(), 'een fee'], ['zwartekat', katTekening.apply(null, KAT_KLEUR.zwartekat), 'een zwarte kat'], ['bloesem', bloesemTekening(), 'een bloem'], ['kaars', kaarsTekening(), 'een kaars'],
    ['draaimolen', draaimolenTekening(), 'een draaimolen'], ['diamant', diamantTekening(), 'een diamant'], ['cupcake', cupcakeTekening(), 'een cakeje'], ['maan', maanTekening(), 'een maan'],
    ['bank', bankTekening(), 'een bank'], ['paddenstoel', paddenstoelTekening(), 'een paddenstoel'], ['toverstaf', toverstafTekening(), 'een toverstaf'], ['boeket', boeketTekening(), 'een bos bloemen'],
    ['zwaan', zwaanTekening(), 'een zwaan'], ['duif', duifTekening(), 'een duif'], ['jurk', jurkTekening(), 'een jurk'], ['plant', plantTekening(), 'een plant'],
    ['schoentje', schoentjeTekening(), 'een glazen muiltje'], ['boeken', boekenTekening(), 'een stapel boeken'], ['theepot', theepotTekening(), 'een theepot'], ['piano', pianoTekening(), 'een piano']
  ];
  // hoe groot een ding is ten opzichte van de rest
  var MAAT = { kat: 1.15, poes: 1.15, zwartekat: 1.15, prinses: 1.35, eenhoorn: 1.5, bed: 1.5, bank: 1.9, tafel: 1.45, piano: 1.2, draaimolen: 1.5, fee: 1.1, taart: 1.1, zwaan: 1.1, regenboog: 1.25,
    kroon: 0.8, strik: 0.8, tulp: 1.15, roos: 1.1, zonnebloem: 1.1, bloesem: 0.7, paddenstoel: 0.85, boeket: 0.9, vlinder: 0.7, duif: 0.9, ster: 0.9, diamant: 0.75, cadeau: 0.9,
    cupcake: 0.8, theepot: 0.8, boeken: 0.9, spiegel: 1.25, jurk: 1.1, schoentje: 0.8 };
  // volgorde van voor de binnenkant er was: daarmee wordt bepaald wat iemand al had
  var OUDE_VOLGORDE = ['kat', 'eenhoorn', 'tulp', 'prinses', 'regenboog', 'roos', 'kroon', 'poes', 'vlinder', 'fee', 'zonnebloem', 'strik', 'konijn', 'ster', 'zwartekat', 'bloesem', 'zwaan', 'diamant', 'draaimolen', 'maan', 'paddenstoel', 'toverstaf', 'taart', 'duif'];
  // zoveel rondjes zijn er in totaal nodig voor level 1, 2, 3 enzovoort: eerst snel, daarna rustiger
  var LEVEL_BIJ = [0, 1, 2, 3, 5, 7, 9, 11, 13, 16, 19, 22, 25, 28, 31, 35, 39, 43, 47, 51, 56, 61, 66, 71, 76, 81, 86, 91, 96, 101, 107, 113, 119, 125, 131, 137, 144, 151, 158, 165, 172];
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
    kroon: 'ding', diamant: 'ding', toverstaf: 'ding', cadeau: 'ding', schoentje: 'ding',
    regenboog: 'lucht', ballon: 'lucht', vlinder: 'lucht', fee: 'lucht', ster: 'lucht', maan: 'lucht', duif: 'lucht'
  };
  // ---------- het kasteel reageert op tikken ----------
  // Per ding: de beweging, het geluidje, wat er opspringt en (soms) de toonhoogte. Zo klinkt elke kat en elke bloem anders.
  var REACTIE = {
    kat: ['spring', 'miauw', 'hart', 1], poes: ['spring', 'miauw', 'hart', 1.22], zwartekat: ['spring', 'miauw', 'hart', 0.84],
    eenhoorn: ['steiger', 'hinnik', 'ster'], prinses: ['spring', 'giechel', 'hart'], beer: ['wiebel', 'piepje', 'hart'],
    konijn: ['huppel', 'boing', 'ster'], zwaan: ['wiebel', 'toet', 'fonkel'], vlinder: ['vlieg', 'fladder', 'bloem'], duif: ['vlieg', 'roekoe', 'hart'],
    fee: ['draai', 'tover', 'ster'], toverstaf: ['fonkel', 'tover', 'ster'], regenboog: ['veer', 'boog', 'ster'],
    ster: ['fonkel', 'pling', 'ster', 1.12], maan: ['wiebel', 'pling', 'fonkel', 0.75], diamant: ['fonkel', 'pling', 'fonkel', 1.33], kroon: ['fonkel', 'pling', 'fonkel', 1],
    spiegel: ['fonkel', 'pling', 'fonkel', 0.89], schoentje: ['fonkel', 'pling', 'fonkel', 1.19], jurk: ['draai', 'pling', 'fonkel', 0.67], strik: ['wiebel', 'pling', 'hart', 0.94],
    tulp: ['wiebel', 'pling', 'bloem', 0.5], roos: ['wiebel', 'pling', 'bloem', 0.56], zonnebloem: ['wiebel', 'pling', 'bloem', 0.63], bloesem: ['wiebel', 'pling', 'bloem', 0.67],
    boeket: ['wiebel', 'pling', 'bloem', 0.75], plant: ['wiebel', 'pling', 'bloem', 0.42], paddenstoel: ['veer', 'boing', 'fonkel'],
    ballon: ['spring', 'boing', 'ster'], bed: ['veer', 'plof', 'ster'], bank: ['veer', 'plof', 'hart'], tafel: ['schud', 'tok', ''],
    piano: ['schud', 'piano', 'noot'], draaimolen: ['molen', 'molen', 'noot'], taart: ['uit', 'puf', ''], kaars: ['uit', 'puf', ''],
    cadeau: ['schud', 'rammel', 'ster'], theepot: ['kantel', 'fluit', ''], cupcake: ['veer', 'pling', 'hart', 0.84], boeken: ['wiebel', 'tok', ''], schilderij: ['schommel', 'tok', '']
  };
  // hoe lang een beweging duurt, in milliseconden; daarna beweegt het ding weer zoals altijd
  var DUUR = { spring: 700, steiger: 1000, huppel: 800, wiebel: 700, vlieg: 1500, draai: 900, fonkel: 700, veer: 600, schud: 500, molen: 2600, uit: 3500, kantel: 1100, schommel: 1200, wip: 500, sus: 1700, hup: 600 };
  // sterretjes, hartjes, bloemen of nootjes die van een ding opspringen
  function deeltjes(scene, p, soort, aantal) {
    if (!soort) return;
    for (var i = 0; i < aantal; i++) {
      var s = document.createElement('span');
      s.className = 'opspring'; s.innerHTML = IK[soort];
      s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      s.style.setProperty('--dx', ((i - (aantal - 1) / 2) * 1.3).toFixed(2) + 'em');
      s.style.setProperty('--dy', (-2.7 - (i % 2) * 0.9).toFixed(2) + 'em');
      s.style.animationDelay = (i * 0.07).toFixed(2) + 's';
      scene.appendChild(s);
      (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1500); })(s);
    }
  }
  // Een tik op een ding: het beweegt en maakt zijn geluidje. Wie ergens op zit of ligt, blijft daarbij op zijn plek.
  function reageer(id) {
    var scene = $('#scene'), d = plaatDingen(), r = REACTIE[id];
    if (!scene || !d[id] || !r) return;
    var a = opAnker(id, d), anker = a && a !== 'troon' ? a : id, groep = ridders(anker, d);
    var wie = [id], bij = id, beweging = r[0], aantal = 5;
    if (anker === 'bed' && (id === 'bed' || inBed(id, 'bed')) && groep.some(function (x) { return inBed(x, 'bed'); })) {
      // er slaapt iemand in bed: niet wakker maken, wel een slaapliedje
      wie = [anker].concat(groep); bij = anker; beweging = 'sus'; r = ['sus', 'slaap', 'noot']; aantal = 3;
    } else if (groep.length && (id === anker || isRijdier(anker))) {
      // een meubel of de eenhoorn met iemand erop: samen een sprongetje, zodat niemand eraf valt
      wie = [anker].concat(groep); bij = anker; beweging = 'hup'; r = REACTIE[anker];
    } else if (a && (beweging === 'spring' || beweging === 'huppel')) beweging = 'wip';   // wie zit of ligt, springt niet weg
    var em = scene.getBoundingClientRect().width / 11, hup = em * (isRijdier(anker) ? 0.3 : anker === 'tafel' ? 0.06 : 0.12);
    wie.forEach(function (x) {
      var el = scene.querySelector('[data-id="' + x + '"]');
      if (!el) return;
      Object.keys(DUUR).forEach(function (k) { el.classList.remove('r-' + k); });
      void el.offsetWidth;   // de beweging opnieuw laten beginnen
      if (beweging === 'hup') el.style.setProperty('--hup', hup.toFixed(1) + 'px');
      el.classList.add('r-' + beweging, 'reageert');
      clearTimeout(el.reactieTimer);
      el.reactieTimer = setTimeout(function () { el.classList.remove('r-' + beweging, 'reageert'); }, DUUR[beweging]);
    });
    GELUID[r[1]](r[3]);
    deeltjes(scene, d[bij], r[2], aantal);
  }
  // Het maatje: een dier dat tijdens het rondje naar het kasteel loopt. Ze kiest het zelf uit de dieren die ze heeft.
  var MAATJES = ['kat', 'eenhoorn', 'poes', 'konijn', 'zwartekat', 'zwaan'];
  // welk maatje ze koos: in het kasteel staat dat waar het altijd stond, in een andere wereld bij die wereld zelf
  function maatjeKeuze() { return staat.wereld === 'kasteel' || !staat[staat.wereld] ? staat.maatje : ks().maatje; }
  function vrijeMaatjes() { return SPULLEN.filter(function (x) { return heeft(x[0]) && MAATJES.indexOf(x[0]) >= 0; }); }
  function maatje() {
    var vrij = vrijeMaatjes();
    return vrij.filter(function (x) { return x[0] === maatjeKeuze(); })[0] || vrij.filter(function (x) { return x[0] === W.rijdieren[0]; })[0] || vrij[0];
  }
  function confetti() {
    var soorten = W.confetti, uit = '';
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
  function heldTekeningKasteel(zit) { return staat.held === 'prins' ? prinsTekening(zit) : prinsesTekening(zit); }
  // ---------- de ridderburcht ----------
  // Een tweede wereld met eigen cadeaus. De regels zijn dezelfde als in het kasteel; alleen de tekeningen verschillen.
  IK.burcht = ikoon('<rect x="6" y="20" width="10" height="25" fill="#c9c4d8"/><rect x="32" y="20" width="10" height="25" fill="#c9c4d8"/><rect x="14" y="26" width="20" height="19" fill="#b3adc4"/><rect x="18" y="12" width="12" height="16" fill="#d9d4e6"/>' +
    '<g fill="#a59fb8"><rect x="5" y="15" width="3" height="6"/><rect x="9.5" y="15" width="3" height="6"/><rect x="14" y="15" width="3" height="6"/><rect x="31" y="15" width="3" height="6"/><rect x="35.5" y="15" width="3" height="6"/><rect x="40" y="15" width="3" height="6"/>' +
    '<rect x="17" y="7" width="3.6" height="6"/><rect x="22.2" y="7" width="3.6" height="6"/><rect x="27.4" y="7" width="3.6" height="6"/></g>' +
    '<path d="M24 8 V1" stroke="#6b6578" stroke-width="1.4"/><path d="M24 1 l7 2.3 -7 2.3 Z" fill="#e0453d"/><path d="M20 45 v-9 a4 4 0 0 1 8 0 v9 Z" fill="#3a3350"/>' +
    '<rect x="9.5" y="27" width="3" height="7" rx="1.5" fill="#4a4460"/><rect x="35.5" y="27" width="3" height="7" rx="1.5" fill="#4a4460"/>');
  IK.vlam = ikoon('<path d="M24 3 Q38 18 35 31 Q32 44 24 44 Q16 44 13 31 Q10 18 24 3 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 19 Q31 28 29.5 35 Q28 41 24 41 Q20 41 18.5 35 Q17 28 24 19 Z" fill="#ffe27a"/>');
  IK.schild = ikoon('<path d="M7 7 Q24 2 41 7 V24 Q41 38 24 45 Q7 38 7 24 Z" fill="#d6453d" stroke="#ffd166" stroke-width="3" stroke-linejoin="round"/><path d="M24 6 V43 M9 22 H39" stroke="#ffd166" stroke-width="3.4"/>');
  GELUID.blaf = function () { klank(430, 0, 0.11, { soort: 'sawtooth', naar: 250, vol: 0.13 }); klank(470, 0.2, 0.13, { soort: 'sawtooth', naar: 240, vol: 0.13 }); };
  GELUID.grom = function () { klank(170, 0, 0.55, { soort: 'sawtooth', naar: 95, tril: 16, vol: 0.11 }); ruis(0.12, 0.4, { f: 700, vol: 0.1 }); };
  function ster5(cx, cy, r) {
    var p = '', i, s, h;
    for (i = 0; i < 10; i++) { s = i % 2 ? r * 0.45 : r; h = (i * 36 - 90) * Math.PI / 180; p += (i ? 'L' : 'M') + (cx + s * Math.cos(h)).toFixed(1) + ' ' + (cy + s * Math.sin(h)).toFixed(1) + ' '; }
    return p + 'Z';
  }
  // de helm, in de maten van het hoofd: open aan de voorkant, zodat het gezicht te zien blijft
  var HELM = '<path d="M50 7 Q45 -7 56 -10 Q67 -9 69 3 Q62 -3 56 0 Q52 2 50 7 Z" fill="#e0453d" stroke="#b8302a" stroke-width=".8" stroke-linejoin="round"/><path d="M53 2 Q54 -5 60 -6" stroke="#ff8a7a" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
    '<path d="M30 33 Q28 6 50 6 Q72 6 70 33 L65.5 33 L65.5 27 Q50 20 34.5 27 L34.5 33 Z" fill="#c9ced9" stroke="#8f96a8" stroke-width="1" stroke-linejoin="round"/>' +
    '<path d="M29.6 31 L30 41.5 Q32.5 44.5 36 42 L34.5 31 Z M70.4 31 L70 41.5 Q67.5 44.5 64 42 L65.5 31 Z" fill="#b4bac8" stroke="#8f96a8" stroke-width=".9" stroke-linejoin="round"/>' +
    '<path d="M50 6.5 V22.5" stroke="#8f96a8" stroke-width="1.6"/><path d="M34.5 27 Q50 20 65.5 27" stroke="#ffd166" stroke-width="2" fill="none"/>' +
    '<path d="M35 22 Q37 12 45 9.5" stroke="#eef1f6" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="32.5" cy="36" r="1" fill="#8f96a8"/><circle cx="67.5" cy="36" r="1" fill="#8f96a8"/>';
  // het schild, 60 breed en 70 hoog
  var SCHILD = '<path d="M6 6 Q30 0 54 6 V34 Q54 56 30 67 Q6 56 6 34 Z" fill="#ffd166" stroke="#e0a100" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M11 10.5 Q30 5.5 49 10.5 V34 Q49 52 30 61 Q11 52 11 34 Z" fill="#d6453d"/><path d="M30 8 V61 M11 30 H49" stroke="#ffd166" stroke-width="5"/>' +
    '<circle cx="30" cy="30" r="6" fill="#ffd166" stroke="#e0a100" stroke-width="1"/><path d="M15 15 Q19 12.5 24 12" stroke="#ff8a7a" stroke-width="2" stroke-linecap="round" fill="none"/>';
  var RIDDER_KLEUR = { meisje: { a: '#8e5bd0', b: '#6f3fb5' }, jongen: { a: '#3b6fd6', b: '#2a52b0' } };
  function ridderHaar() { return staat.held === 'prins' ? HAAR.prins : HAAR.prinses; }
  // de arm die zwaait; met het zwaard erin als de ridder het draagt
  function ridderArm() {
    var zw = draagt('zwaard') ? '<path d="M80.5 36.8 L84 8 L86.9 4.3 L88.8 8.6 L85.3 37.4 Z" fill="#dfe4ec" stroke="#8f96a8" stroke-width=".7" stroke-linejoin="round"/><path d="M82.9 36 L86.5 7.5" stroke="#fff" stroke-width=".9" opacity=".8"/>' +
      '<path d="M82.7 38 L81.9 46" stroke="#8a5a2b" stroke-width="2.8" stroke-linecap="round"/><circle cx="81.8" cy="47.3" r="2.1" fill="#ffd166" stroke="#e0a100" stroke-width=".5"/><path d="M76.9 36.4 L88.9 37.8" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round"/>' : '';
    return '<g class="wuif" style="transform-origin:65px 60px"><path d="M65 60 Q77 56 82 43" stroke="#aab1c2" stroke-width="6.5" stroke-linecap="round" fill="none"/>' + zw + '<circle cx="82.4" cy="41.6" r="4" fill="' + HUID + '"/></g>';
  }
  // De ridder: een jongen of een meisje, naar de keuze in het ouderdeel. Zelfde hoofd en maten als de prinses en de prins.
  function ridderTekening(zit) {
    var meisje = staat.held !== 'prins', h = ridderHaar(), K = RIDDER_KLEUR[meisje ? 'meisje' : 'jongen'];
    var benen = '<rect x="40" y="88" width="9" height="24" rx="3" fill="#8f96a8"/><rect x="51" y="88" width="9" height="24" rx="3" fill="#8f96a8"/>' +
      '<path d="M41.5 100 h6 M41.5 104 h6 M52.5 100 h6 M52.5 104 h6" stroke="#aab1c2" stroke-width="1" stroke-linecap="round"/>' +
      '<rect x="39" y="107" width="11" height="15" rx="3" fill="#8a5a2b"/><rect x="50" y="107" width="11" height="15" rx="3" fill="#8a5a2b"/><rect x="38.5" y="106" width="12" height="3.5" rx="1.5" fill="#c9ced9"/><rect x="49.5" y="106" width="12" height="3.5" rx="1.5" fill="#c9ced9"/>' +
      '<ellipse cx="42" cy="124.5" rx="8" ry="4.2" fill="#6b4220"/><ellipse cx="58" cy="124.5" rx="8" ry="4.2" fill="#6b4220"/>';
    var haar = meisje ? '<path d="M31 28 Q21 54 29 76 Q35 80 40 75 Q50 80 60 75 Q65 80 71 76 Q79 54 69 28 Z" fill="' + h.haar + '"/><path d="M27.5 52 Q26 64 30 73 M72.5 52 Q74 64 70 73" stroke="' + h.glans + '" stroke-width="1.3" stroke-linecap="round" fill="none"/>' : '';
    return '<svg class="fig2" style="width:.96em;height:1.32em" viewBox="0 -7 100 138" aria-hidden="true">' + haar +
      (zit ? '<g transform="translate(0 -11)">' + benen + '</g>' : benen) +
      '<path d="M35 61 Q25 72 23 86" stroke="#aab1c2" stroke-width="6.5" stroke-linecap="round" fill="none"/><circle cx="23" cy="88" r="4" fill="' + HUID + '"/>' + ridderArm() +
      '<path d="M36 55 Q50 51 64 55 L67 99 L61.3 95.5 L55.7 100.5 L50 96.5 L44.3 100.5 L38.7 95.5 L33 99 Z" fill="' + K.a + '"/>' +
      '<path d="M36 55 L33 99 L38.7 95.5 L40.5 54 Z M64 55 L67 99 L61.3 95.5 L59.5 54 Z" fill="' + K.b + '"/>' +
      '<path d="' + ster5(50, 66.5, 6.2) + '" fill="#ffd166" stroke="#e0a100" stroke-width=".5" stroke-linejoin="round"/>' +
      '<path d="M34.6 77 Q50 81.5 65.4 77 L65.7 82 Q50 86.5 34.3 82 Z" fill="#7a4a26"/><rect x="46.5" y="78.5" width="7" height="6.5" rx="1.2" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<circle cx="35" cy="58.5" r="7.2" fill="#c9ced9" stroke="#8f96a8" stroke-width=".8"/><circle cx="65" cy="58.5" r="7.2" fill="#c9ced9" stroke="#8f96a8" stroke-width=".8"/>' +
      '<path d="M30.5 56.5 Q33 52.8 37 52.6 M60.5 56.5 Q63 52.8 67 52.6" stroke="#eef1f6" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M29.5 60.5 Q35 64 40.5 60.5 M59.5 60.5 Q65 64 70.5 60.5" stroke="#8f96a8" stroke-width="1.2" fill="none"/>' +
      '<rect x="46" y="45" width="8" height="9" fill="' + HUID + '"/><path d="M42 54 L50 58.5 L58 54 L56 51 L50 54.5 L44 51 Z" fill="#aab1c2"/>' +
      (draagt('schild') ? '<g transform="translate(9.5 64) scale(.46)">' + SCHILD + '</g>' : '') +
      '<g class="knik" style="transform-origin:50px 48px">' + hoofd({ haar: h.haar, glans: h.glans, meisje: h.meisje, kroon: false }) + (draagt('helm') ? HELM : '') + '</g></svg>';
  }
  var BURCHT_DEKEN = '#c8423c', BURCHT_OMSLAG = '#ffe9c4';
  function burchtBedTekening() {
    return BED_KOP +
      '<rect x="8" y="84" width="7" height="10" rx="2" fill="#6b4220"/><rect x="135" y="84" width="7" height="10" rx="2" fill="#6b4220"/>' +
      '<rect x="16" y="68" width="122" height="18" rx="3" fill="#a8703f" stroke="#8a5a2b" stroke-width="1.2"/><path d="M18 77 H136" stroke="#8a5a2b" stroke-width=".9" opacity=".6"/>' +
      '<rect x="5" y="16" width="17" height="74" rx="5" fill="#a8703f" stroke="#8a5a2b" stroke-width="1.2"/><circle cx="13.5" cy="13" r="6" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<path d="M8.5 36 h10 v7 q0 5 -5 7.5 q-5 -2.5 -5 -7.5 Z" fill="#d6453d" stroke="#ffd166" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<rect x="131" y="44" width="14" height="46" rx="5" fill="#a8703f" stroke="#8a5a2b" stroke-width="1.2"/><circle cx="138" cy="42" r="5" fill="#ffd166" stroke="#e0a100" stroke-width=".8"/>' +
      '<rect x="20" y="55" width="113" height="16" rx="5" fill="#fff" stroke="#e6dccb" stroke-width="1"/>' +
      '<rect x="22" y="40" width="36" height="19" rx="9" fill="#fff" stroke="#e6dccb" stroke-width="1.2" transform="rotate(-7 40 50)"/>' +
      '<rect x="56" y="50" width="78" height="29" rx="6" fill="' + BURCHT_DEKEN + '"/><rect x="54" y="48" width="15" height="32" rx="6" fill="' + BURCHT_OMSLAG + '"/>' +
      '<g fill="#ffd166"><path d="' + ster5(84, 62, 5) + '"/><path d="' + ster5(110, 66, 5) + '"/><circle cx="97" cy="71" r="1.5"/><circle cx="123" cy="56" r="1.5"/><circle cx="74" cy="72" r="1.3"/></g></svg>';
  }
  // de ridder in bed: alleen het hoofd op het kussen en de deken met een bobbel, precies over het bed heen
  function ridderInBed() {
    var meisje = staat.held !== 'prins', h = ridderHaar();
    return BED_KOP + (meisje ? '<ellipse cx="38" cy="45" rx="23" ry="15" fill="' + h.haar + '"/>' : '') +
      '<g transform="translate(-2.5 15.5) rotate(-12 40 34) translate(-2.5 7.5) scale(.85)">' + hoofd({ haar: h.haar, glans: h.glans, meisje: h.meisje, slaap: true }) + '</g>' +
      '<path d="M52 60 Q60 43 82 47 Q112 41 134 53 V73 Q134 79 128 79 H58 Q52 79 52 73 Z" fill="' + BURCHT_DEKEN + '"/><path d="M52 60 Q60 43 82 47 L80 56 Q64 53 58 68 L52 70 Z" fill="' + BURCHT_OMSLAG + '"/>' +
      '<g fill="#ffd166"><path d="' + ster5(96, 60, 5) + '"/><path d="' + ster5(118, 65, 5) + '"/><circle cx="84" cy="70" r="1.5"/><circle cx="108" cy="72" r="1.4"/></g>' +
      '<g class="zz" fill="#3b6fd6" font-family="sans-serif" font-weight="700"><text x="62" y="30" font-size="11">z</text><text x="72" y="19" font-size="15">z</text><text x="86" y="7" font-size="19">z</text></g></svg>';
  }
  // de knuffeldraak in bed: alleen het kopje boven de deken
  function knuffeldraakInBed(naast) {
    return BED_KOP + (naast ? '<g transform="translate(58 25) scale(.5)">' + knuffelKop(true) + '</g><path d="M62 55 Q78 45 96 52 V62 H62 Z" fill="' + BURCHT_DEKEN + '"/>'
      : '<g transform="translate(20 20) rotate(-8 40 30) scale(.56)">' + knuffelKop(true) + '</g><path d="M52 60 Q60 46 78 50 V62 H52 Z" fill="' + BURCHT_DEKEN + '"/><path d="M52 60 Q60 46 78 50 L76 56 Q63 54 58 66 L52 68 Z" fill="' + BURCHT_OMSLAG + '"/>') + '</svg>';
  }
  function helmTekening() { return fig(0.83, 1, '26 -12 48 58', '<path d="M33 26 Q50 19 67 26 L66 42 Q50 40 34 42 Z" fill="#4a4f5e"/>' + HELM + '<path class="twinkel" d="M66 2 ' + FONKEL + '" fill="#fff"/>'); }
  function schildTekening() { return fig(0.86, 1, '0 0 60 70', SCHILD); }
  function zwaardTekening() {
    return fig(0.5, 1.1, '0 0 40 88', '<path d="M16 62 V14 L20 4 L24 14 V62 Z" fill="#dfe4ec" stroke="#8f96a8" stroke-width="1.2" stroke-linejoin="round"/><path d="M20 10 V60" stroke="#fff" stroke-width="1.4" opacity=".8"/>' +
      '<rect x="17" y="66" width="6" height="13" rx="2" fill="#8a5a2b"/><path d="M17 70.5 h6 M17 74.5 h6" stroke="#6b4220" stroke-width="1"/>' +
      '<rect x="6" y="60" width="28" height="6.5" rx="3" fill="#ffd166" stroke="#e0a100" stroke-width="1"/><circle cx="20" cy="63.2" r="2" fill="#e0453d"/><circle cx="20" cy="82" r="4.5" fill="#ffd166" stroke="#e0a100" stroke-width="1"/>' +
      '<path class="twinkel" d="M31 14 ' + FONKEL + '" fill="#fff" stroke="#c9ced9" stroke-width=".4"/>');
  }
  function vaandelTekening() {
    return fig(0.62, 1.03, '0 0 60 100', '<ellipse cx="10" cy="96.5" rx="8" ry="2.6" fill="#6b4220" opacity=".5"/><rect x="8" y="8" width="4" height="89" rx="2" fill="#a8703f" stroke="#8a5a2b" stroke-width=".6"/><circle cx="10" cy="6" r="4.6" fill="#ffd166" stroke="#e0a100" stroke-width=".9"/>' +
      '<g class="vlag"><path d="M12 12 H57 L47 27 L57 42 H12 Z" fill="#d6453d" stroke="#b8302a" stroke-width="1" stroke-linejoin="round"/><path d="M12 16.5 H52.5 M12 37.5 H52.5" stroke="#ffd166" stroke-width="1.8"/>' +
      '<path d="' + ster5(28, 27.5, 7.5) + '" fill="#ffd166" stroke="#e0a100" stroke-width=".6" stroke-linejoin="round"/></g>');
  }
  function vliegerTekening() {
    return fig(0.8, 1.1, '0 0 72 100', '<path d="M36 62 Q30 76 38 86 Q43 93 36 99" stroke="#8a6a4a" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
      '<path d="M33 75 l-6 -3.5 v7 Z M33 75 l6 -3.5 v7 Z" fill="#e0453d"/><path d="M39.5 88 l-6 -3.5 v7 Z M39.5 88 l6 -3.5 v7 Z" fill="#ffd166" stroke="#e0a100" stroke-width=".5"/>' +
      '<path d="M8 34 L1 26 L4.5 36 L0 43 Z M64 34 L71 26 L67.5 36 L72 43 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M36 4 L64 34 L36 64 L8 34 Z" fill="#5fb96a" stroke="#3f8f4d" stroke-width="1.6" stroke-linejoin="round"/><path d="M36 4 L64 34 L36 64 Z" fill="#6fc77a"/><path d="M36 4 V64 M8 34 H64" stroke="#3f8f4d" stroke-width=".9" opacity=".6"/>' +
      '<path d="M31 9.5 L36 1 L41 9.5 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<circle cx="27" cy="29" r="5" fill="#fff"/><circle cx="45" cy="29" r="5" fill="#fff"/><circle cx="28" cy="29.8" r="2.6" fill="#2b2440"/><circle cx="46" cy="29.8" r="2.6" fill="#2b2440"/><circle cx="29" cy="28.6" r=".9" fill="#fff"/><circle cx="47" cy="28.6" r=".9" fill="#fff"/>' +
      '<circle cx="33" cy="40" r="1.3" fill="#3f8f4d"/><circle cx="39" cy="40" r="1.3" fill="#3f8f4d"/><path d="M28 45 Q36 52 44 45" stroke="#3f8f4d" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="22" cy="38" r="2.6" fill="#ff9fb8" opacity=".6"/><circle cx="50" cy="38" r="2.6" fill="#ff9fb8" opacity=".6"/>');
  }
  function vleermuisTekening() {
    function vleugel(sp) {
      var x = function (v) { return sp ? 96 - v : v; };
      return '<g class="vleugel" style="transform-origin:48px 30px"><path d="M' + x(44) + ' 26 Q' + x(30) + ' 6 ' + x(5) + ' 11 Q' + x(11) + ' 19 ' + x(9) + ' 30 Q' + x(17) + ' 26 ' + x(21) + ' 36 Q' + x(27) + ' 30 ' + x(33) + ' 40 Q' + x(38) + ' 34 ' + x(44) + ' 38 Z" fill="#8a68b8" stroke="#5b3b8c" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M' + x(44) + ' 27 Q' + x(30) + ' 16 ' + x(9) + ' 30 M' + x(44) + ' 28 Q' + x(34) + ' 24 ' + x(21) + ' 36" stroke="#5b3b8c" stroke-width=".9" fill="none"/></g>';
    }
    return fig(1.05, 0.7, '0 0 96 64', vleugel(false) + vleugel(true) +
      '<path d="M45 49 v5 M51 49 v5" stroke="#5b3b8c" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="48" cy="37" rx="10.5" ry="13.5" fill="#6b4a9c"/><ellipse cx="48" cy="40" rx="6" ry="8" fill="#8a68b8"/>' +
      '<path d="M39 16 L37.5 2 L46.5 11 Z M57 16 L58.5 2 L49.5 11 Z" fill="#6b4a9c"/><path d="M40.5 12.5 L40 6.5 L44 10.5 Z M55.5 12.5 L56 6.5 L52 10.5 Z" fill="#ffb3cf"/>' +
      '<circle cx="48" cy="21" r="11.5" fill="#6b4a9c"/><circle cx="43.5" cy="20" r="3.4" fill="#fff"/><circle cx="52.5" cy="20" r="3.4" fill="#fff"/><circle cx="44" cy="20.6" r="1.8" fill="#2b2440"/><circle cx="53" cy="20.6" r="1.8" fill="#2b2440"/><circle cx="44.6" cy="19.8" r=".6" fill="#fff"/><circle cx="53.6" cy="19.8" r=".6" fill="#fff"/>' +
      '<path d="M43.5 26.5 Q48 30.5 52.5 26.5" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M45.3 27.9 l1 2.6 1 -2.1 Z M48.7 28.4 l1 2.1 1 -2.6 Z" fill="#fff"/>' +
      '<circle cx="39.5" cy="25" r="2.2" fill="#ff9fb8" opacity=".6"/><circle cx="56.5" cy="25" r="2.2" fill="#ff9fb8" opacity=".6"/>');
  }
  // Draak om op te rijden: zelfde bouw en viewBox als eenhoornTekening, de ruiter zit op dezelfde plek.
  function draakTekening() {
    function been(x, voor, ab) {
      return '<g class="been ' + ab + (voor ? ' voor' : '') + '" style="transform-origin:' + (x + 4.5) + 'px 82px"><rect x="' + x + '" y="78" width="9" height="32" rx="4" fill="' + (voor ? '#5fb96a' : '#4fa35a') + '" stroke="' + (voor ? '#4fa35a' : '#3f8f4d') + '" stroke-width="1"/>' +
        '<rect x="' + (x - 0.6) + '" y="106.5" width="11.4" height="7.5" rx="2.8" fill="' + (voor ? '#4fa35a' : '#3f8f4d') + '"/>' +
        '<circle cx="' + (x + 4.6) + '" cy="112.5" r="1.3" fill="#fff3d6"/><circle cx="' + (x + 8.3) + '" cy="112.5" r="1.3" fill="#fff3d6"/></g>';
    }
    function vleugel(dx, dy, ox, oy, vlies, rand) {
      return '<g class="dvleugel" style="transform-origin:' + ox + 'px ' + oy + 'px"><g transform="translate(' + dx + ' ' + dy + ')">' +
        '<path d="M58 58 Q52 24 26 3 Q32 15 24 24 Q34 29 30 42 Q40 42 45 58 Z" fill="' + vlies + '" stroke="' + rand + '" stroke-width="1" stroke-linejoin="round"/>' +
        '<path d="M55 51 Q42 34 24 24 M53 53 Q42 45 30 42" stroke="' + rand + '" stroke-width="1.1" stroke-linecap="round" fill="none"/></g></g>';
    }
    return '<svg class="fig2" style="width:1.38em;height:1.3em" viewBox="0 -12 140 132" aria-hidden="true">' +
      '<g class="staart" style="transform-origin:34px 62px"><path d="M34 66 Q12 72 9 54 Q8 46 13 41" stroke="#5fb96a" stroke-width="10" stroke-linecap="round" fill="none"/>' +
      '<path d="M30 69.5 Q15 71 12 58" stroke="#a9e092" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".8"/>' +
      '<path d="M8 36.5 L19 31.5 L19 43.5 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width="1" stroke-linejoin="round"/></g>' +
      vleugel(11, -2, 66, 52, '#e88a2e', '#c96f14') +
      been(38, false, 'a') + been(82, false, 'b') +
      vleugel(0, 0, 55, 54, '#ff9f43', '#e07f1c') +
      '<path d="M30 61.5 L26.5 52.5 L35.5 55.5 Z M36 55.5 L35.5 46.5 L42 51.5 Z M71 47.5 L75.5 38.5 L80 48 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<ellipse cx="66" cy="68" rx="38" ry="22" fill="#5fb96a"/>' +
      '<path d="M32 76 Q66 84 100 76 Q91 89.5 66 90 Q41 89.5 32 76 Z" fill="#ffe9a6"/>' +
      '<path d="M44 80.5 q1 2.8 0 5 M54 81.5 q1 3 0 6 M66 82.5 v6.3 M78 81.5 q-1 3 0 6 M88 80.5 q-1 2.8 0 5" stroke="#e8c877" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
      '<circle cx="46" cy="62" r="3" fill="#4fa35a"/><circle cx="53" cy="69" r="2.2" fill="#4fa35a"/><circle cx="40" cy="70" r="1.8" fill="#4fa35a"/><circle cx="79" cy="60" r="2.4" fill="#4fa35a"/><circle cx="85" cy="67" r="1.6" fill="#4fa35a"/>' +
      been(50, true, 'b') + been(93, true, 'a') +
      '<g class="knik" style="transform-origin:94px 70px">' +
      '<path d="M88.5 58 L81 50 L91 49 Z M91.5 47.5 L86 38 L95.5 38 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M86 64 Q90 38 103 27 L121 44 Q108 56 105 78 Z" fill="#5fb96a"/>' +
      '<path d="M119.5 44.5 Q108 56 105.3 76.5 Q101.5 77 100 73 Q101 58 112.5 45.5 Z" fill="#ffe9a6"/>' +
      '<path d="M104.5 60 l4.6 1.4 M102.3 67 l4.2 1" stroke="#e8c877" stroke-width="1.2" stroke-linecap="round"/>' +
      '<path d="M103 23 L101 9.5 L109.5 20 Z M110 21 L113.5 7 L118 20.5 Z" fill="#fff3d6" stroke="#e6d3a3" stroke-width=".8" stroke-linejoin="round"/>' +
      '<ellipse cx="112" cy="32" rx="17" ry="14" transform="rotate(22 112 32)" fill="#5fb96a"/><ellipse cx="124" cy="40" rx="10.5" ry="8" fill="#a9e092"/>' +
      '<path d="M101 26 Q90 17 85 24 Q90 25 87.5 31 Q93 30 92 36 Q98 33 103 32 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/><path d="M99 28 Q93 26 89 26.5 M99.5 30.5 Q95 31 92.5 33" stroke="#e07f1c" stroke-width=".7" stroke-linecap="round" fill="none"/>' +
      '<g class="oog" style="transform-origin:115px 29px"><ellipse cx="115" cy="29" rx="5" ry="5.8" fill="#fff" stroke="#3f8f4d" stroke-width=".7"/><ellipse cx="116.2" cy="29.6" rx="2.8" ry="3.6" fill="#2b2440"/><circle cx="117.2" cy="28" r="1.2" fill="#fff"/><circle cx="115.4" cy="31.4" r=".5" fill="#fff"/></g>' +
      '<path d="M110.5 21.8 Q115 19.2 119.5 21.6" stroke="#3f8f4d" stroke-width="1.4" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="130" cy="37" rx="1.2" ry="1.6" fill="#3f8f4d"/>' +
      '<path d="M126.4 45.5 L127.8 48.4 L129.1 44.7 Z" fill="#fff" stroke="#d9d9d9" stroke-width=".3" stroke-linejoin="round"/>' +
      '<path d="M117 43.5 Q124 48.5 132 43" stroke="#2f6f3c" stroke-width="1.4" stroke-linecap="round" fill="none"/>' +
      '<circle cx="119.5" cy="39" r="3.2" fill="#ff9fb8" opacity=".55"/>' +
      '<path class="twinkel" d="M131.5 32.5 a2.2 2.2 0 0 1 1.2 -4 a2.4 2.4 0 0 1 4.2 .8 a1.9 1.9 0 0 1 -.6 3.6 Z M132.6 35.4 a1.1 1.1 0 1 0 2.2 0 a1.1 1.1 0 1 0 -2.2 0 Z" fill="#fff" opacity=".95"/>' +
      '</g></svg>';
  }

  // Staande hond, zijaanzicht, kijkt naar rechts.
  function hondTekening() {
    function been(x, voor, ab) {
      return '<g class="been ' + ab + (voor ? ' voor' : '') + '" style="transform-origin:' + (x + 4.2) + 'px 66px"><rect x="' + x + '" y="62" width="8.5" height="28" rx="4.2" fill="' + (voor ? '#d9a066' : '#c08a52') + '" stroke="' + (voor ? '#c08a52' : '#a8703f') + '" stroke-width=".8"/>' +
        '<ellipse cx="' + (x + 5) + '" cy="89.8" rx="5.8" ry="3.3" fill="' + (voor ? '#fff3e6' : '#ecdcc8') + '" stroke="#dcc7ae" stroke-width=".6"/></g>';
    }
    return fig(1.2, 1.05, '0 0 110 96',
      '<g class="staart" style="transform-origin:23px 50px"><path d="M23 50 Q10 44 12 28" stroke="#d9a066" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M11.6 32 Q11.6 30 12 28" stroke="#fff3e6" stroke-width="7" stroke-linecap="round" fill="none"/></g>' +
      been(24, false, 'a') + been(60, false, 'b') +
      '<ellipse cx="50" cy="56" rx="30" ry="17" fill="#d9a066"/>' +
      '<path d="M26 62 Q50 70 76 62 Q68 73 50 73 Q32 73 26 62 Z" fill="#fff3e6"/>' +
      '<ellipse cx="44" cy="46.5" rx="11" ry="6" fill="#a8703f"/><circle cx="58" cy="50" r="2.2" fill="#a8703f"/>' +
      been(33, true, 'b') + been(69, true, 'a') +
      '<path d="M63 50 Q67 32 78 25 L95 39 Q85 48 81 63 Q72 66 63 50 Z" fill="#d9a066"/>' +
      '<path d="M90 43 Q83 50 80.8 62.5 Q75 61 76 53 Q80 46 86 41 Z" fill="#fff3e6"/>' +
      '<path d="M68 38 Q78 46 89.5 45.5" stroke="#e0453d" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M69 37.3 Q78 44.3 88.5 44" stroke="#f0766f" stroke-width=".9" stroke-linecap="round" fill="none"/>' +
      '<circle cx="80" cy="48.5" r="3.1" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/><circle cx="80" cy="48.9" r=".9" fill="#e0a100"/>' +
      '<g class="knik" style="transform-origin:80px 40px">' +
      '<path d="M86 14 Q93 8 97.5 15 Q94 19 89 17 Z" fill="#a8703f"/>' +
      '<ellipse cx="84" cy="26" rx="15" ry="13.5" fill="#d9a066"/>' +
      '<ellipse cx="97" cy="32" rx="9.5" ry="7" fill="#fff3e6"/>' +
      '<ellipse cx="104.5" cy="28.5" rx="3" ry="2.4" fill="#2b2020"/><ellipse cx="105" cy="27.7" rx="1" ry=".6" fill="#fff" opacity=".6"/>' +
      '<path d="M98.6 36 Q98.4 41.5 101 41.5 Q103.4 41.5 102.8 36 Z" fill="#ff7fa8"/><path d="M100.8 37.6 v2.2" stroke="#e0557f" stroke-width=".6" stroke-linecap="round"/>' +
      '<path d="M97 35 Q101 38.5 105 34.5" stroke="#5a3d2a" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
      '<g class="oog" style="transform-origin:88px 23px"><ellipse cx="88" cy="23" rx="3.2" ry="3.8" fill="#2b2440"/><circle cx="89" cy="21.6" r="1.2" fill="#fff"/><circle cx="87.2" cy="24.7" r=".5" fill="#fff"/></g>' +
      '<path d="M85 17.6 q3 -1.8 6 -.3" stroke="#a8703f" stroke-width="1.1" stroke-linecap="round" fill="none"/>' +
      '<circle cx="90.5" cy="31.5" r="3" fill="#ff9fb8" opacity=".5"/>' +
      '<path d="M80 14 Q69 12 68 24 Q67.5 33 73 35 Q78.5 34 80 26 Q81 19 80 14 Z" fill="#a8703f"/><path d="M71 24 Q71 30 73.5 32.5" stroke="#c08a52" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
      '</g>');
  }

  // Dezelfde hond, liggend en slapend: zelfde opbouw en plekken als katLigTekening.
  function hondLigTekening() {
    return fig(1.2, 0.66, '0 0 112 62',
      '<path d="M96 42 Q110 40 106 52 Q100 58 88 56" stroke="#d9a066" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M91 56.3 Q89.5 56.2 88 56" stroke="#fff3e6" stroke-width="7" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="62" cy="40" rx="40" ry="18" fill="#d9a066"/>' +
      '<ellipse cx="74" cy="31" rx="11" ry="6" fill="#a8703f"/><circle cx="89" cy="37" r="2.3" fill="#a8703f"/>' +
      '<path d="M46 20 Q57 33 48 50" stroke="#e0453d" stroke-width="4.5" stroke-linecap="round" fill="none"/>' +
      '<circle cx="51.5" cy="47.5" r="2.7" fill="#ffd166" stroke="#e0a100" stroke-width=".7"/>' +
      '<ellipse cx="46" cy="54" rx="8" ry="5" fill="#fff3e6"/><ellipse cx="62" cy="55" rx="8" ry="5" fill="#fff3e6"/>' +
      '<path d="M42.5 53.5 v3 M46 54 v3 M49.5 53.5 v3 M58.5 54.5 v3 M62 55 v3 M65.5 54.5 v3" stroke="#c08a52" stroke-width=".8" stroke-linecap="round" opacity=".7"/>' +
      '<g class="knik" style="transform-origin:30px 46px">' +
      '<ellipse cx="30" cy="31" rx="20" ry="17" fill="#d9a066"/>' +
      '<path d="M20 28.5 q3.5 3.2 7 0 M33 28.5 q3.5 3.2 7 0" stroke="#2b2440" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="30" cy="39" rx="10" ry="7.5" fill="#fff3e6"/>' +
      '<ellipse cx="30" cy="35.5" rx="3.4" ry="2.5" fill="#2b2020"/><ellipse cx="30.8" cy="34.7" rx="1.1" ry=".6" fill="#fff" opacity=".6"/>' +
      '<path d="M30 38 v1.8 M30 39.8 q-2.4 2.4 -4.8 .5 M30 39.8 q2.4 2.4 4.8 .5" stroke="#5a3d2a" stroke-width="1" fill="none" stroke-linecap="round"/>' +
      '<circle cx="20" cy="37" r="2.6" fill="#ff9fb8" opacity=".5"/><circle cx="40" cy="37" r="2.6" fill="#ff9fb8" opacity=".5"/>' +
      '<path d="M16 16 Q5 17 4 31 Q3.5 42 10 43 Q16 41 17 30 Q18 22 16 16 Z M44 16 Q55 17 56 31 Q56.5 42 50 43 Q44 41 43 30 Q42 22 44 16 Z" fill="#a8703f"/>' +
      '<path d="M8 30 Q8 37 11 40 M52 30 Q52 37 49 40" stroke="#c08a52" stroke-width="1.2" stroke-linecap="round" fill="none"/></g>');
  }

  // Kop van de knuffeldraak, zelfde coordinatenstelsel als beerKop (alles binnen x 2-78, y 0-54).
  function knuffelKop(slaap) {
    return '<path d="M19 24 Q6 14 3 22 Q8 24 4 30 Q9 31 7 37 Q14 36 19 34 Z M61 24 Q74 14 77 22 Q72 24 76 30 Q71 31 73 37 Q66 36 61 34 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M25 14 L25 2 L35 9.5 Z M55 14 L55 2 L45 9.5 Z" fill="#fff3d6" stroke="#e6d3a3" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M36 9 L40 1 L44 9 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<circle cx="40" cy="30" r="23" fill="#6fc77a"/>' +
      '<circle cx="33" cy="14.5" r="1.7" fill="#5fb96a"/><circle cx="47.5" cy="13.5" r="1.3" fill="#5fb96a"/><circle cx="40" cy="17" r="1.1" fill="#5fb96a"/>' +
      '<ellipse cx="40" cy="39" rx="12.5" ry="9" fill="#a9e092"/>' +
      '<ellipse cx="36.5" cy="35.5" rx="1.1" ry="1.5" fill="#3f8f4d"/><ellipse cx="43.5" cy="35.5" rx="1.1" ry="1.5" fill="#3f8f4d"/>' +
      '<path d="M42.8 43.7 L44 46 L45.2 42.7 Z" fill="#fff" stroke="#d9d9d9" stroke-width=".3" stroke-linejoin="round"/>' +
      '<path d="M33 41.5 Q40 47 47 41.5" stroke="#2f6f3c" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      (slaap ? '<path d="M27 27 q4 3 8 0 M45 27 q4 3 8 0" stroke="#2b2440" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
        : '<circle cx="31" cy="27" r="3.2" fill="#2b2440"/><circle cx="49" cy="27" r="3.2" fill="#2b2440"/><circle cx="32.1" cy="25.9" r="1" fill="#fff"/><circle cx="50.1" cy="25.9" r="1" fill="#fff"/>') +
      '<circle cx="24.5" cy="35.5" r="3.4" fill="#ff9fb8" opacity=".55"/><circle cx="55.5" cy="35.5" r="3.4" fill="#ff9fb8" opacity=".55"/>';
  }

  // Zittende knuffeldraak van voren, zelfde bouw als beerTekening.
  function knuffeldraakTekening() {
    return fig(0.9, 1.08, '0 0 80 96',
      '<path d="M24 60 Q14 44 3 40 Q6.5 45 4.5 51 Q10 50 11 56 Q16 55 20 62 Z M56 60 Q66 44 77 40 Q73.5 45 75.5 51 Q70 50 69 56 Q64 55 60 62 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M54 86 Q78 94 75 80" stroke="#6fc77a" stroke-width="6.5" stroke-linecap="round" fill="none"/><path d="M71 79.5 L75.5 70.5 L79 80 Z" fill="#ff9f43" stroke="#e07f1c" stroke-width=".8" stroke-linejoin="round"/>' +
      '<ellipse cx="21" cy="85" rx="13" ry="10" fill="#6fc77a"/><ellipse cx="59" cy="85" rx="13" ry="10" fill="#6fc77a"/><ellipse cx="19" cy="87" rx="6.5" ry="5.5" fill="#a9e092"/><ellipse cx="61" cy="87" rx="6.5" ry="5.5" fill="#a9e092"/>' +
      '<ellipse cx="40" cy="67" rx="24" ry="24" fill="#6fc77a"/><ellipse cx="40" cy="71" rx="14" ry="15" fill="#ffe9a6"/>' +
      '<path d="M30.5 64 Q40 67 49.5 64 M28 70 Q40 73.5 52 70 M28 76 Q40 79.5 52 76 M32 82 Q40 84 48 82" stroke="#e8c877" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="15" cy="62" rx="8" ry="13" fill="#5fb96a" transform="rotate(22 15 62)"/><ellipse cx="65" cy="62" rx="8" ry="13" fill="#5fb96a" transform="rotate(-22 65 62)"/>' +
      '<g class="knik" style="transform-origin:40px 52px">' + knuffelKop(false) + '</g>');
  }
  // De tweede plaat: een vriendelijke ridderburcht van buiten, met slotgracht, ophaalbrug en een drakengrot.
  // Alles is getekend; wat beweegt krijgt een klasse, de beweging zelf staat in style.css.
  function burchtTekening() {
    // boograam met warm licht
    function venster(x, y) {
      return '<path d="M' + (x - 4) + ' ' + (y + 7) + ' v-8 a4 4 0 0 1 8 0 v8 Z" fill="#6f6985"/>' +
        '<path class="gloed" d="M' + (x - 2.7) + ' ' + (y + 5.8) + ' v-6.6 a2.7 2.7 0 0 1 5.4 0 v6.6 Z" fill="#ffe08a"/>' +
        '<path d="M' + x + ' ' + (y - 3.4) + ' v9.2 M' + (x - 2.7) + ' ' + (y + 1.5) + ' h5.4" stroke="#6f6985" stroke-width=".8"/>';
    }
    // kruisvormig schietgat
    function schietgat(x, y) {
      return '<path d="M' + x + ' ' + (y - 4) + ' v8 M' + (x - 2.3) + ' ' + (y - 0.6) + ' h4.6" stroke="#4a4460" stroke-width="1.5" stroke-linecap="round"/>';
    }
    // kantelen van x1 tot x2 boven op y, met een randje eronder
    function kantelen(x1, x2, y, n, kleur) {
      var w = (x2 - x1) / (2 * n - 1), uit = '', k;
      for (k = 0; k < n; k++) uit += '<rect x="' + (x1 + 2 * k * w).toFixed(1) + '" y="' + (y - 5) + '" width="' + w.toFixed(1) + '" height="5.5" fill="' + kleur + '"/>';
      return uit + '<rect x="' + x1 + '" y="' + y + '" width="' + (x2 - x1) + '" height="3" fill="#a39db6"/>';
    }
    // rood puntdak: punt op x, y; b is de halve breedte, h de hoogte; met mast en vlaggetje
    function dak(x, y, b, h, vlagkleur) {
      var pannen = [0.45, 0.72].map(function (t) {
        return '<path d="M' + (x - b * t).toFixed(1) + ' ' + (y + h * t).toFixed(1) + ' q' + (b * t).toFixed(1) + ' ' + (5 * t).toFixed(1) + ' ' + (2 * b * t).toFixed(1) + ' 0" fill="none" stroke="#8f2520" stroke-width=".8" opacity=".35"/>';
      }).join('');
      return '<path d="M' + (x - b) + ' ' + (y + h) + ' L' + x + ' ' + y + ' L' + (x + b) + ' ' + (y + h) + ' Q' + x + ' ' + (y + h + 4) + ' ' + (x - b) + ' ' + (y + h) + ' Z" fill="url(#rd)"/>' + pannen +
        '<path d="M' + (x - b * 0.55).toFixed(1) + ' ' + (y + h * 0.9).toFixed(1) + ' L' + (x - 1) + ' ' + (y + 5) + '" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".32"/>' +
        '<path d="M' + x + ' ' + (y + 1) + ' v-13" stroke="#6b6580" stroke-width="1.4" stroke-linecap="round"/>' +
        '<path class="vlag" d="M' + x + ' ' + (y - 12) + ' q5 -2 10 2.5 q-5 1 -10 4.5 Z" fill="' + vlagkleur + '"/>' +
        '<circle cx="' + x + '" cy="' + (y + 1) + '" r="1.8" fill="#ffd166"/>';
    }
    // slanke toren met een kraagje onder het dak
    function toren(x, y, b, onder) {
      return '<rect x="' + (x - b) + '" y="' + y + '" width="' + (2 * b) + '" height="' + (onder - y) + '" fill="url(#rm)"/>' +
        '<rect x="' + (x - b - 2) + '" y="' + (y - 1) + '" width="' + (2 * b + 4) + '" height="4.5" rx="1.5" fill="#a39db6"/>';
    }
    // dikke ronde hoektoren met kantelen
    function hoektoren(x) {
      return '<path d="M' + (x - 13) + ' 96 V165 Q' + x + ' 168.5 ' + (x + 13) + ' 165 V96 Z" fill="url(#rl)"/>' +
        kantelen(x - 15, x + 15, 96, 4, '#dedaea') + venster(x, 116) + schietgat(x, 142);
    }
    // gouden ster
    function ster(cx, cy, r) {
      var d = '', k, h, s;
      for (k = 0; k < 10; k++) {
        h = -Math.PI / 2 + k * Math.PI / 5;
        s = k % 2 ? r * 0.45 : r;
        d += (k ? ' L' : 'M') + (cx + s * Math.cos(h)).toFixed(1) + ' ' + (cy + s * Math.sin(h)).toFixed(1);
      }
      return '<path d="' + d + ' Z" fill="#ffd166"/>';
    }
    // blauwe wimpel met ster aan de muur
    function wimpel(x) {
      return '<path d="M' + (x - 4.5) + ' 115 h9 v12.5 l-4.5 3.5 -4.5 -3.5 Z" fill="#3b6fd6"/>' +
        '<path d="M' + (x - 5.5) + ' 115 h11" stroke="#5d5870" stroke-width="1.3" stroke-linecap="round"/>' + ster(x, 121.5, 2.6);
    }
    // fakkel met flakkerende vlam
    function fakkel(x) {
      return '<circle class="gloed" cx="' + x + '" cy="137.5" r="6.5" fill="#ffd166" opacity=".4"/>' +
        '<path d="M' + x + ' 148 v-6.5" stroke="#6b4a2e" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M' + (x - 2.2) + ' 140.6 h4.4 l-.9 2.4 h-2.6 Z" fill="#5d5870"/>' +
        '<g class="vlam"><path d="M' + x + ' 132.6 q3.4 4 2.1 6.4 a2.3 2.3 0 0 1 -4.2 0 q-1.3 -2.4 2.1 -6.4 Z" fill="#ff9f43"/>' +
        '<ellipse cx="' + x + '" cy="138.6" rx="1" ry="1.7" fill="#ffe66d"/></g>';
    }
    // appelboom
    function boom(x, y, s) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g class="zwaai"><rect x="-3" y="-2" width="6" height="22" rx="2" fill="#8a5a3c"/>' +
        '<circle cx="0" cy="-14" r="16" fill="#62bd6b"/><circle cx="-12" cy="-5" r="11" fill="#6fc876"/><circle cx="12" cy="-5" r="11" fill="#58b062"/>' +
        '<g fill="#e63946"><circle cx="-8" cy="-16" r="2.3"/><circle cx="6" cy="-20" r="2.3"/><circle cx="12" cy="-6" r="2.3"/><circle cx="-13" cy="-3" r="2.3"/><circle cx="1" cy="-8" r="2.3"/></g>' +
        '<g fill="#fff" opacity=".7"><circle cx="-8.7" cy="-16.7" r=".6"/><circle cx="5.3" cy="-20.7" r=".6"/><circle cx="11.3" cy="-6.7" r=".6"/></g></g></g>';
    }
    function struik(x, y, s) {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + (7 * s).toFixed(1) + '" fill="#58b062"/><circle cx="' + (x + 8 * s).toFixed(1) + '" cy="' + (y + 2 * s).toFixed(1) + '" r="' + (6 * s).toFixed(1) + '" fill="#6fc876"/>' +
        '<g fill="#e63946"><circle cx="' + (x - 2 * s).toFixed(1) + '" cy="' + (y - 2 * s).toFixed(1) + '" r="1.3"/><circle cx="' + (x + 4 * s).toFixed(1) + '" cy="' + (y + s).toFixed(1) + '" r="1.3"/><circle cx="' + (x + 10 * s).toFixed(1) + '" cy="' + (y + s).toFixed(1) + '" r="1.3"/></g>';
    }

    // zonnestralen rond de zon linksboven
    var stralen = '', i, h;
    for (i = 0; i < 12; i++) {
      h = i * Math.PI / 6;
      stralen += 'M' + (48 + 18 * Math.cos(h)).toFixed(1) + ' ' + (34 + 18 * Math.sin(h)).toFixed(1) + ' L' + (48 + 26 * Math.cos(h)).toFixed(1) + ' ' + (34 + 26 * Math.sin(h)).toFixed(1) + ' ';
    }
    // dennen op de achterheuvel
    var dennen = '', x, y, hoog;
    for (x = 3; x < 300; x += 8.5) {
      y = 119 + 5 * Math.sin(x / 46 + 1);
      hoog = 9 + (x * 7 % 5);
      dennen += '<path d="M' + (x - 4) + ' ' + y.toFixed(1) + ' l4 -' + hoog + ' l4 ' + hoog + ' Z" fill="' + (Math.round(x) % 2 ? '#7fcb8c' : '#6bbd80') + '"/>';
    }
    // klein vliegend draakje, getekend rond 0,0
    var draakje = '<g class="verredraak" fill="#6b9d74"><path d="M-5 1 Q-9 -.5 -12 2.5 l2.4 -.4 l-.8 2 Q-8 2.5 -5 3 Z"/>' +
      '<ellipse cx="0" cy="1.5" rx="6" ry="2.7"/><path d="M4 0 Q7 -4 9.5 -4 l1.5 -1.6 l.3 1.8 Q13.5 -3 12.2 -1.2 Q9 -1 6 2.5 Z"/>' +
      '<path d="M-2.5 0 L-6 -8.5 L-2.5 -6 L0 -9.5 L2 -6 L3.5 -.5 Z"/>' +
      '<path d="M-2 3.6 v1.8 M2 3.6 v1.8" stroke="#6b9d74" stroke-width="1" stroke-linecap="round"/><circle cx="10.8" cy="-3" r=".5" fill="#fff"/></g>';
    // drakengrot rechts: rotsbult, opening, ogen en rook
    var grot = '<path d="M232 162 Q234 132 246 116 Q256 100 272 101 Q288 102 296 118 Q300 128 300 162 Z" fill="#a59fb8"/>' +
      '<path d="M280 103 Q291 107 296 118 Q300 128 300 162 H288 Q293 128 280 103 Z" fill="#8c86a2"/>' +
      '<path d="M239 142 Q241 126 249 115" fill="none" stroke="#c6c1d6" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M242 150 l4 -3 M288 112 l4 4 M258 108 l5 -1.5 M292 140 l4 2" stroke="#8c86a2" stroke-width="1" stroke-linecap="round"/>' +
      '<path d="M247.5 162 Q246.5 121.5 266 119.5 Q285.5 121.5 284.5 162 Z" fill="#8c86a2"/>' +
      '<path d="M250 162 Q249 124 266 122 Q283 124 282 162 Z" fill="#3a3350"/>' +
      '<g class="oog" style="transform-origin:266px 137px"><ellipse cx="261" cy="137" rx="2.7" ry="2.3" fill="#ffd84d"/><ellipse cx="271" cy="137" rx="2.7" ry="2.3" fill="#ffd84d"/>' +
      '<circle cx="261.4" cy="137.2" r="1.1" fill="#3a3350"/><circle cx="271.4" cy="137.2" r="1.1" fill="#3a3350"/><circle cx="260.7" cy="136.4" r=".45" fill="#fff"/><circle cx="270.7" cy="136.4" r=".45" fill="#fff"/></g>' +
      '<path d="M262.5 142.5 q3.5 2.4 7 0" fill="none" stroke="#ffd84d" stroke-width=".9" stroke-linecap="round" opacity=".6"/>' +
      '<circle class="rook r1" cx="264" cy="118" r="3" fill="#fff" opacity=".85"/><circle class="rook r2" cx="267" cy="117" r="3" fill="#e4e1ec" opacity=".85"/><circle class="rook r3" cx="269" cy="119" r="3" fill="#fff" opacity=".85"/>';
    // rotsjes en een hoopje gouden munten voor de grot
    var rotsjes = '<ellipse cx="240" cy="158.4" rx="5" ry="3.2" fill="#a59fb8"/><ellipse cx="238.8" cy="157.4" rx="2.4" ry="1.1" fill="#c6c1d6"/>' +
      '<ellipse cx="246.4" cy="160" rx="3" ry="2" fill="#bdb7cc"/><ellipse cx="283" cy="155" rx="4" ry="2.8" fill="#8c86a2"/><ellipse cx="282" cy="154.2" rx="1.8" ry=".9" fill="#a59fb8"/>';
    var munten = '<g fill="#ffd166" stroke="#d99a2b" stroke-width=".4">' + [[288, 161], [293, 162], [297, 160.6], [290.4, 159], [295, 158.6], [292.6, 156.6]].map(function (p) {
      return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="2.6" ry="1.3"/>';
    }).join('') + '</g><path class="glinster" d="M296 151 l.9 2.1 2.1 .9 -2.1 .9 -.9 2.1 -.9 -2.1 -2.1 -.9 2.1 -.9 Z" fill="#fff"/>';
    // valhek: half opgehaald, spijlen van de boog tot y 141
    var spijlen = '', punten = '';
    [-9, -4.5, 0, 4.5, 9].forEach(function (dx) {
      var top = 139.5 - Math.sqrt(169 - dx * dx);
      spijlen += 'M' + (150 + dx) + ' ' + top.toFixed(1) + ' V139.6 ';
      punten += '<path d="M' + (150 + dx - 1.1) + ' 139.3 h2.2 l-1.1 1.7 Z"/>';
    });
    var valhek = '<path d="' + spijlen + 'M140.2 131 H159.8 M137.6 136 H162.4" fill="none" stroke="#8f96a8" stroke-width="1.2"/><g fill="#8f96a8">' + punten + '</g>';
    // klimop op de linker hoektoren
    var klimop = '<path d="M70 164 Q74 146 71 130 Q75 118 72 106" fill="none" stroke="#4fa35a" stroke-width="1.4"/>' +
      [[71, 156], [73, 146], [71, 137], [72, 127], [74, 118], [73, 110]].map(function (p, n) {
        return '<ellipse cx="' + (p[0] + (n % 2 ? 2 : -2)) + '" cy="' + p[1] + '" rx="2.2" ry="1.5" fill="#5fb96a"/>';
      }).join('');
    // schildje met gouden kruis op de donjon
    var schild = '<path d="M144 84 h12 v7 q0 6 -6 9 q-6 -3 -6 -9 Z" fill="#d8433b" stroke="#ffd166" stroke-width=".9"/><path d="M150 86.2 v11 M146.2 90.2 h7.6" stroke="#ffd166" stroke-width="1.6" stroke-linecap="round"/>';
    // losse steenstreepjes
    var stenen = '<g stroke="#9d97b0" stroke-width="1" stroke-linecap="round" opacity=".85"><path d="M96 119 h6 M116 136 h6 M97 154 h7 M117 157 h5 M178 119 h6 M197 136 h6 M179 157 h6 M198 154 h6 ' +
      'M134 66 h6 M159 81 h6 M134 101 h6 M160 99 h5 M83 106 h6 M84 128 h6 M83 152 h6 M211 106 h6 M222 128 h6 M212 152 h6 M127 121 h4 M169 122 h4 M126 156 h5 M169 157 h5 ' +
      'M103 78 h5 M112 96 h5 M185 76 h5 M192 96 h5"/></g>';
    // tien bloemetjes onderaan links en rechts
    var bloemen = [[12, 182, '#fff'], [26, 190, '#ffd166'], [44, 188, '#e63946'], [62, 192, '#fff'], [84, 190, '#ffd166'], [216, 190, '#e63946'], [236, 188, '#fff'], [256, 191, '#ffd166'], [276, 185, '#e63946'], [290, 190, '#fff']].map(function (b) {
      return '<g class="bloem"><path d="M' + b[0] + ' ' + (b[1] + 5) + ' V' + b[1] + '" stroke="#4fa35a" stroke-width="1"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="2.4" fill="' + b[2] + '"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r=".9" fill="#f29f05"/></g>';
    }).join('');

    return '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<radialGradient id="rz"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe98f"/><stop offset="1" stop-color="#ffe98f" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ea93"/><stop offset="1" stop-color="#68c26a"/></linearGradient>' +
      '<linearGradient id="rm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b3adc4"/><stop offset=".45" stop-color="#d9d4e6"/><stop offset="1" stop-color="#a39db6"/></linearGradient>' +
      '<linearGradient id="rl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9c4d8"/><stop offset=".45" stop-color="#eeeaf5"/><stop offset="1" stop-color="#bdb7cc"/></linearGradient>' +
      '<linearGradient id="rd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0574e"/><stop offset=".42" stop-color="#f58a7c"/><stop offset="1" stop-color="#b8302a"/></linearGradient>' +
      '<linearGradient id="rw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9e2fa"/><stop offset="1" stop-color="#6fc3ee"/></linearGradient></defs>' +
      // 1. zon, wolken, vogels en het draakje in de verte
      '<circle class="zonnegloed" cx="48" cy="34" r="40" fill="url(#rz)"/><path class="stralen" d="' + stralen + '" stroke="#ffe98f" stroke-width="2.4" stroke-linecap="round" opacity=".85"/><circle cx="48" cy="34" r="13" fill="#fff3b0"/>' +
      '<g class="wolk" fill="#fff" opacity=".93"><ellipse cx="226" cy="44" rx="24" ry="8"/><ellipse cx="242" cy="38" rx="16" ry="8"/><ellipse cx="214" cy="39" rx="12" ry="6"/></g>' +
      '<g class="wolk traag" fill="#fff" opacity=".88"><ellipse cx="118" cy="24" rx="20" ry="6.5"/><ellipse cx="106" cy="19" rx="13" ry="6"/></g>' +
      draakje + '<g fill="none" stroke="#5d5870" stroke-width="1.2" stroke-linecap="round"><path class="vogel" d="M0 0 q3 -3.5 6 0 q3 -3.5 6 0"/><g transform="translate(0 22)"><path class="vogel laat" d="M0 0 q2.4 -3 5 0 q2.4 -3 5 0"/></g></g>' +
      // 2. bergen met sneeuwtopjes
      '<path d="M0 122 L28 98 L54 112 L88 86 L124 114 L168 108 L206 88 L232 104 L264 62 L300 96 V200 H0 Z" fill="#b9c0d8" opacity=".85"/>' +
      '<path d="M22 103.1 L28 98 L34 101.2 L30.5 100.6 L28 103.5 L25.5 101.5 Z M81 91.4 L88 86 L96 92.2 L91 90.5 L87.5 93.5 L84.5 90.5 Z M198 92.2 L206 88 L213 92.3 L208.5 91 L205 94 L202 91.5 Z M253 76.4 L264 62 L276 73.3 L270 71.5 L265 77 L260 72.5 Z" fill="#fff" opacity=".85"/>' +
      // 3. dennen en achterheuvel
      dennen + '<path d="M0 128 Q70 106 150 122 T300 118 V200 H0 Z" fill="#a9dd8f"/>' +
      // 4. drakengrot
      grot +
      // 5. voorheuvel met rotsjes, munten en appelbomen
      '<path d="M0 152 Q90 136 170 152 T300 148 V200 H0 Z" fill="url(#rg)"/>' + rotsjes + munten + boom(22, 140, 1) + boom(52, 146, 0.65) +
      // 6. slotgracht en graseilandje
      '<ellipse cx="150" cy="171" rx="116" ry="14" fill="#4f9fd0"/><ellipse cx="150" cy="169.8" rx="115" ry="13.3" fill="url(#rw)"/>' +
      '<ellipse class="glinster" cx="74" cy="173" rx="14" ry="2.2" fill="#fff" opacity=".55"/><ellipse class="glinster" cx="226" cy="174" rx="12" ry="2" fill="#fff" opacity=".5"/>' +
      '<ellipse class="rimpel" cx="62" cy="170" rx="7" ry="2" fill="none" stroke="#fff" stroke-width=".8"/><ellipse class="rimpel later" cx="236" cy="170" rx="7" ry="2" fill="none" stroke="#fff" stroke-width=".8"/>' +
      '<ellipse cx="92" cy="178.5" rx="4.6" ry="1.7" fill="#5fb96a"/><ellipse cx="206" cy="179" rx="4.2" ry="1.6" fill="#5fb96a"/><circle cx="92" cy="177.8" r="1.4" fill="#fff"/>' +
      '<ellipse cx="150" cy="164.5" rx="88" ry="7.5" fill="#8fcf7d"/><ellipse cx="150" cy="164.5" rx="80" ry="4" fill="#3f8f4d" opacity=".3"/>' +
      // 7. de burcht: donjon, slanke torens, weermuur, hoektorens en poortgebouw
      '<rect x="130" y="60" width="40" height="104" fill="url(#rl)"/>' + kantelen(128, 172, 60, 5, '#e4e0ee') +
      '<path d="M150 56 V30" stroke="#6b6580" stroke-width="1.6" stroke-linecap="round"/><path class="vlag" d="M150 30.5 q8 -3.5 17 3 q-9 1.5 -17 8 Z" fill="#e0574e"/><circle cx="150" cy="30" r="1.9" fill="#ffd166"/>' +
      venster(141, 73) + venster(159, 73) + schild +
      toren(110, 70, 10, 164) + toren(190, 70, 10, 164) + dak(110, 44, 13, 26, '#e0574e') + dak(190, 44, 13, 26, '#3b6fd6') +
      venster(110, 84) + venster(190, 84) + schietgat(110, 100) + schietgat(190, 100) +
      '<rect x="82" y="112" width="136" height="52" fill="url(#rm)"/>' + kantelen(82, 218, 112, 14, '#cfcadd') +
      wimpel(110) + wimpel(190) + venster(110, 144) + venster(190, 144) + schietgat(99, 127) + schietgat(119.5, 127) + schietgat(180.5, 127) + schietgat(201, 127) +
      hoektoren(80) + hoektoren(220) + klimop +
      '<rect x="124" y="108" width="52" height="56" fill="url(#rl)"/>' + kantelen(122, 178, 108, 6, '#e4e0ee') + schietgat(138, 117) + schietgat(162, 117) + stenen +
      '<path d="M134 164 V139 a16 16 0 0 1 32 0 V164 Z" fill="#8f889e"/><path d="M137 164 V139.5 a13 13 0 0 1 26 0 V164 Z" fill="#3a3350"/>' + valhek +
      fakkel(129) + fakkel(171) +
      // 8. ophaalbrug met kettingen en het zandpad
      '<path d="M137 163 H163 L172 182 H128 Z" fill="#b07a45"/>' +
      '<path d="M135.1 167 H164.9 M133 171.5 H167 M130.6 176.5 H169.4" stroke="#8a5a30" stroke-width=".7"/><path d="M137 163 L128 182 M163 163 L172 182" stroke="#8a5a30" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M135.5 129 L129.5 180 M164.5 129 L170.5 180" stroke="#5d5870" stroke-width="1.1" stroke-dasharray="1.6 1.2"/><circle cx="135.5" cy="129" r="1.3" fill="#5d5870"/><circle cx="164.5" cy="129" r="1.3" fill="#5d5870"/>' +
      '<path d="M128 182 Q124 191 108 200 H192 Q176 191 172 182 Z" fill="#ecd9ae"/>' +
      '<g fill="#d9c391"><ellipse cx="144" cy="187" rx="3.4" ry="1.3"/><ellipse cx="158" cy="191" rx="4" ry="1.4"/><ellipse cx="138" cy="195" rx="4.4" ry="1.5"/><ellipse cx="163" cy="197" rx="4" ry="1.4"/></g>' +
      // 9. struiken naast de gracht en bloemetjes onderaan
      struik(8, 170, 1) + struik(30, 177, 0.8) + struik(270, 175, 0.9) + struik(284, 169, 0.7) + bloemen + '</svg>';
  }
  // De binnenkant van de burcht: een warme ridderzaal. Ook hier kan het kind dingen neerzetten.
  function burchtBinnenTekening() {
    var x, y, rij, i, voegen = '', planken = '', bandvoegen = '';
    // Rond af op een decimaal, zodat er geen lange kommagetallen in de uitvoer komen.
    function n(v) { return String(Math.round(v * 10) / 10); }
    // Een vlam: bladvorm met de punt omhoog, flakkert vanaf de voet.
    function vlam(cx, voet, breed, hoog, kleur) {
      return '<path class="vlam" d="M' + n(cx) + ' ' + n(voet) + ' Q' + n(cx - breed) + ' ' + n(voet - hoog * 0.4) + ' ' + n(cx) + ' ' + n(voet - hoog) +
        ' Q' + n(cx + breed) + ' ' + n(voet - hoog * 0.4) + ' ' + n(cx) + ' ' + n(voet) + ' Z" fill="' + kleur + '"/>';
    }
    // Blokkenpatroon in de muur: rijen van 14 hoog, om en om verspringend.
    for (rij = 0; rij < 8; rij++) {
      y = 7 + rij * 14;
      if (rij > 0) voegen += 'M0 ' + y + ' H300 ';
      for (x = 14 + (rij % 2) * 14; x < 300; x += 28) voegen += 'M' + x + ' ' + y + ' V' + Math.min(y + 14, 112) + ' ';
    }
    for (x = 22; x < 300; x += 32) bandvoegen += 'M' + x + ' 113 V128 ';
    // Plankennaden in perspectief, zelfde formule als de tegels in de troonzaal.
    function bovenX(xb) { return 150 + (xb - 150) * 0.5625; }
    function naadX(xb, hoogte) { return bovenX(xb) + (xb - bovenX(xb)) * (hoogte - 130) / 70; }
    for (x = -150; x <= 450; x += 25) planken += 'M' + bovenX(x).toFixed(1) + ' 130 L' + x + ' 200 ';
    // Korte dwarsnaden: de kopse kanten van de planken, verspringend.
    for (i = 0, x = -150; x < 450; x += 25, i++) {
      [i % 2 ? 148 : 160, i % 2 ? 178 : 188].forEach(function (h) {
        planken += 'M' + naadX(x, h).toFixed(1) + ' ' + h + ' H' + naadX(x + 25, h).toFixed(1) + ' ';
      });
    }
    // Boograam in de steen, zonder gordijnen.
    function raam(m) {
      return '<path d="M' + (m - 20) + ' 100 V53 a20 20 0 0 1 40 0 V100 Z" fill="#a59fb8"/>' +
        '<path d="M' + (m - 17) + ' 98 V53 a17 17 0 0 1 34 0 V98 Z" fill="url(#zs)"/>' +
        '<circle cx="' + (m + 7) + '" cy="52" r="5" fill="#fff3b0"/>' +
        '<path d="M' + (m - 17) + ' 98 V87 Q' + (m - 4) + ' 74 ' + (m + 17) + ' 88 V98 Z" fill="#8fcf7a"/>' +
        '<path d="M' + m + ' 36 V98 M' + (m - 17) + ' 68 H' + (m + 17) + '" stroke="#a59fb8" stroke-width="2.4" fill="none"/>' +
        '<rect x="' + (m - 23) + '" y="97" width="46" height="5" rx="1.5" fill="#c9c4d8"/><rect x="' + (m - 21) + '" y="101" width="42" height="1.2" fill="#8f89a6"/>';
    }
    // Houten wielkroonluchter met drie kaarsen.
    function lamp(m) {
      var kaarsen = [-10, 10, 0].map(function (dx) {
        var top = dx ? 16 : 18.5;
        return '<rect x="' + n(m + dx - 1.2) + '" y="' + top + '" width="2.4" height="7" fill="#fff6e0"/>' +
          '<ellipse class="vlam" cx="' + (m + dx) + '" cy="' + n(top - 2.6) + '" rx="1.7" ry="3" fill="#ffb703"/>';
      }).join('');
      return '<g class="lamp"><path d="M' + m + ' -2 V9 M' + m + ' 9 L' + (m - 13) + ' 24 M' + m + ' 9 L' + (m + 13) + ' 24" stroke="#6b4220" stroke-width="1.1" fill="none"/>' +
        '<ellipse cx="' + m + '" cy="25" rx="14" ry="3.6" fill="#8a5a2b" stroke="#6b4220" stroke-width="1"/>' +
        '<ellipse cx="' + m + '" cy="24.4" rx="9" ry="1.8" fill="#6b4220"/>' + kaarsen +
        '<circle cx="' + m + '" cy="29.6" r="1.8" fill="#ffd166"/></g>';
    }
    // Hangend vaandel: het gouden stokje hangt vast, het doek wiegt.
    function vaandel(m, kleur) {
      return '<rect x="' + (m - 10) + '" y="40" width="20" height="2.4" rx="1.2" fill="#ffd166"/><circle cx="' + (m - 10) + '" cy="41.2" r="2" fill="#ffd166"/><circle cx="' + (m + 10) + '" cy="41.2" r="2" fill="#ffd166"/>' +
        '<g class="vlagje"><path d="M' + (m - 8) + ' 42 H' + (m + 8) + ' V90 L' + m + ' 83 L' + (m - 8) + ' 90 Z" fill="' + kleur + '"/>' +
        '<path d="M' + (m - 8) + ' 46 H' + (m + 8) + '" stroke="#ffd166" stroke-width="1.2" fill="none"/>' +
        '<path d="M' + m + ' 54 l2.1 4.6 4.9 .6 -3.7 3.4 1 4.9 -4.3 -2.5 -4.3 2.5 1 -4.9 -3.7 -3.4 4.9 -.6 Z" fill="#ffd166"/></g>';
    }
    // Muurfakkel met vlam en gloed.
    function fakkel(m) {
      return '<g opacity=".3"><circle class="gloed" cx="' + m + '" cy="57" r="10" fill="#ffb703"/></g>' +
        '<rect x="' + (m - 3.5) + '" y="72" width="7" height="2.6" rx="1" fill="#6b4220"/>' +
        '<path d="M' + n(m - 1.8) + ' 64 H' + n(m + 1.8) + ' L' + n(m + 0.8) + ' 79 H' + n(m - 0.8) + ' Z" fill="#6b4220"/>' +
        '<rect x="' + (m - 3) + '" y="62" width="6" height="3" rx="1" fill="#8a5a2b"/>' +
        vlam(m, 63, 6.5, 12, '#ff9f43') + vlam(m, 63, 3.4, 7, '#ffe27a');
    }
    // Zwaard, rechtop getekend en daarna gedraaid om het midden boven de schouw.
    function zwaard(hoek) {
      return '<g transform="rotate(' + hoek + ' 53 37)"><path d="M51.8 20 L53 15 L54.2 20 V49 H51.8 Z" fill="#c9ced9"/><path d="M53 17 V49" stroke="#aeb4c2" stroke-width=".5" fill="none"/>' +
        '<rect x="47" y="49" width="12" height="2.4" rx="1.2" fill="#ffd166"/><rect x="52" y="51.4" width="2" height="5.6" fill="#6b4220"/><circle cx="53" cy="58.2" r="1.7" fill="#ffd166"/></g>';
    }
    return '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<linearGradient id="zw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b3c8"/><stop offset="1" stop-color="#d5d0e0"/></linearGradient>' +
      '<linearGradient id="zf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c9a0"/><stop offset="1" stop-color="#c9a373"/></linearGradient>' +
      '<linearGradient id="zs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fc4f2"/><stop offset="1" stop-color="#ffe9c9"/></linearGradient></defs>' +
      // Muur met voegen, stenen band onderaan en houten balk bovenaan.
      '<rect width="300" height="131" fill="url(#zw)"/><path d="' + voegen + '" stroke="#a59fb8" stroke-width=".8" opacity=".5" fill="none"/>' +
      '<rect y="112" width="300" height="19" fill="#a59fb8"/><rect y="111" width="300" height="2" fill="#8f89a6"/><path d="' + bandvoegen + '" stroke="#8f89a6" stroke-width=".8" opacity=".5" fill="none"/>' +
      '<rect width="300" height="7" fill="#8a5a2b"/><rect y="6" width="300" height="1.4" fill="#6b4220"/>' +
      // Houten vloer met plankennaden en plint.
      '<rect y="130" width="300" height="70" fill="url(#zf)"/><path d="' + planken + '" stroke="#b98f5e" stroke-width=".8" opacity=".75" fill="none"/><rect y="128" width="300" height="3.5" fill="#8a5a2b"/>' +
      raam(248) +
      // Haard: lichtvlek op de vloer, stenen omlijsting, boog, opening met vuur.
      '<g opacity=".25"><ellipse class="gloed" cx="53" cy="138" rx="30" ry="5.5" fill="#ff9f43"/></g>' +
      '<rect x="24" y="66" width="58" height="65" fill="#a59fb8" stroke="#8f89a6" stroke-width="1"/>' +
      '<path d="M24 79 H82 M24 92 H82 M24 105 H82 M24 118 H82 M38 66 V79 M53 66 V79 M68 66 V79 M27.5 92 V105 M78.5 92 V105 M27.5 118 V131 M78.5 118 V131" stroke="#8f89a6" stroke-width=".8" fill="none"/>' +
      '<path d="M30 131 V91 Q53 70 76 91 V131 Z" fill="#bdb7cc"/><path d="M33 131 V92 Q53 74 73 92 V131 Z" fill="#3a3350"/>' +
      '<path d="M49.5 77.5 H56.5 L55.6 85 H50.4 Z" fill="#c9c4d8"/>' +
      '<g opacity=".55"><ellipse class="gloed" cx="53" cy="117" rx="17" ry="13" fill="#ff9f43"/></g>' +
      vlam(44.5, 126, 9, 17, '#ff9f43') + vlam(61.5, 126, 9, 19, '#ff9f43') + vlam(53, 127, 13, 28, '#ffb703') + vlam(53, 127, 6.5, 15, '#ffe27a') +
      '<rect x="41" y="124" width="24" height="4.6" rx="2.3" fill="#6b4220" transform="rotate(-8 53 126.3)"/><rect x="41" y="125" width="24" height="4.6" rx="2.3" fill="#8a5a2b" transform="rotate(8 53 127.3)"/>' +
      '<circle cx="64.6" cy="128.9" r="1.5" fill="#e3c9a0"/>' +
      '<rect x="20" y="60" width="66" height="8" rx="2" fill="#8a5a2b"/><rect x="22" y="66.4" width="62" height="1.4" fill="#6b4220"/>' +
      // Boven de schouw: gekruiste zwaarden met een schild ervoor.
      zwaard(-42) + zwaard(42) +
      '<path d="M45 29.5 H61 V39 Q61 46 53 49.5 Q45 46 45 39 Z" fill="#c8423c" stroke="#ffd166" stroke-width="1.1"/><path d="M53 32 V46.5 M47.5 37 H58.5" stroke="#ffd166" stroke-width="2" fill="none"/>' +
      // Baldakijn met gouden franje boven de troon.
      '<path d="M110 22 Q150 6 190 22 L186 37 Q150 25 114 37 Z" fill="#c8423c"/><path d="M114 37 Q150 25 186 37 l-6 7 -6 -6 -6 6 -6 -7 -6 6 -6 -6 -6 6 -6 -6 -6 7 -6 -6 -6 6 Z" fill="#ffd166"/>' +
      // Podium en troon: zelfde plek en maat als in de troonzaal.
      '<rect x="100" y="124" width="100" height="9" rx="2" fill="#a59fb8"/><rect x="109" y="117" width="82" height="8" rx="2" fill="#bdb7cc"/>' +
      '<path d="M128 119 V60 Q150 40 172 60 V119 Z" fill="#8a5a2b"/><path d="M133.5 117 V64 Q150 49 166.5 64 V117 Z" fill="#c8423c"/>' +
      '<path d="M143 61.5 V53 l3.5 3.6 3.5 -5.8 3.5 5.8 3.5 -3.6 V61.5 Z" fill="#ffd166"/><circle cx="150" cy="58.6" r="1.1" fill="#3b6fd6"/>' +
      '<rect x="124" y="102" width="52" height="11" rx="4" fill="#e0574e"/><rect x="120" y="92" width="9" height="27" rx="3.5" fill="#6b4220"/><rect x="171" y="92" width="9" height="27" rx="3.5" fill="#6b4220"/>' +
      '<circle cx="124.5" cy="91" r="4" fill="#ffd166"/><circle cx="175.5" cy="91" r="4" fill="#ffd166"/><circle cx="128" cy="59" r="3" fill="#ffd166"/><circle cx="172" cy="59" r="3" fill="#ffd166"/>' +
      // Rode loper met gouden randen.
      '<path d="M134 133 H166 L196 200 H104 Z" fill="#c8423c"/><path d="M137.5 133 L111 200 M162.5 133 L189 200" stroke="#ffd166" stroke-width="1.6" fill="none"/>' +
      fakkel(116) + fakkel(184) + vaandel(98, '#3b6fd6') + vaandel(202, '#d6453d') +
      // Stenen zuilen aan de randen met gouden bandjes.
      '<rect width="13" height="131" fill="#c9c4d8"/><rect x="287" width="13" height="131" fill="#c9c4d8"/><rect y="0" width="16" height="6" fill="#ffd166"/><rect x="284" width="16" height="6" fill="#ffd166"/><rect y="124" width="17" height="8" fill="#ffd166"/><rect x="283" y="124" width="17" height="8" fill="#ffd166"/>' +
      '<path d="M3.5 8 V122 M9.5 8 V122 M290.5 8 V122 M296.5 8 V122" stroke="#b3adc6" stroke-width="1" fill="none"/>' +
      lamp(96) + lamp(204) +
      // Kleine fonkels op de muur, de vloer blijft leeg.
      '<g class="fonkel" fill="#fff8d6"><path d="M70 22 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M238 44 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M150 72 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M170 13 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/><path d="M36 50 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1 Z"/></g></svg>';
  }
  // ---------- werelden ----------
  // Elke wereld heeft zijn eigen cadeaus, platen en hoofdfiguur. De regels (rijden, zitten, slapen, dragen, tikken) zijn
  // voor alle werelden gelijk; wat verschilt staat hier. De levels tellen voor alle werelden samen.
  var WERELDEN = {
    kasteel: {
      naam: 'Prinsessenkasteel', huis: 'kasteel', hetHuis: 'Het kasteel', tuin: 'de tuin', inrichten: 'Kasteel inrichten', figuren: ['Prinses', 'Prins'],
      held: 'prinses', rijdieren: ['eenhoorn'], zadel: { eenhoorn: 0.775 }, liggers: KATTEN, knuffel: 'beer', opTafel: OP_TAFEL,
      namen: { cupcake: 'Het cakeje', beer: 'De knuffelbeer' }, kijktRechts: ['eenhoorn'],
      spullen: SPULLEN, maat: MAAT, groot: GROOT, beweging: BEWEGING, reactie: REACTIE, maatjes: MAATJES, draagbaar: DRAAGBAAR, plekkenOp: PLEKKEN_OP,
      buiten: KASTEEL_SVG, binnen: BINNEN_SVG, doel: IK.kasteel, vonk: IK.hart, confetti: [IK.ster, IK.hart, IK.fonkel, IK.bloem],
      heldTekening: heldTekeningKasteel, heldInBed: heldInBedKasteel, knuffelInBed: beerInBed,
      ligTekening: function (id) { return katLigTekening.apply(null, KAT_KLEUR[id]); },
      heldNaam: function () { return staat.held === 'prins' ? 'De prins' : 'De prinses'; }, draagZin: draagZinKasteel, zetHeld: zetHeldKasteel
    }
  };
  // De ridderburcht. Ronde 1: de eerste twaalf cadeaus; 'komtNog' laat zien dat er nog meer cadeaus aankomen.
  var BURCHT_KAT = ['#463e5e', '#6a6288', '#2b2440', '#ffd166', '#e0453d'];
  var BURCHT_SPULLEN = [
    ['hond', hondTekening(), 'een hond'], ['draak', draakTekening(), 'een draak'], ['vlag', vaandelTekening(), 'een vlag'], ['helm', helmTekening(), 'een helm'],
    ['ridder', '', 'een ridder'], ['schild', schildTekening(), 'een schild'], ['knuffeldraak', knuffeldraakTekening(), 'een knuffeldraak'], ['zwaard', zwaardTekening(), 'een zwaard'],
    ['bed', burchtBedTekening(), 'een bed'], ['zwartekat', katTekening.apply(null, BURCHT_KAT), 'een zwarte kat'], ['vlieger', vliegerTekening(), 'een drakenvlieger'], ['vleermuis', vleermuisTekening(), 'een vleermuis']
  ];
  var CADEAU_BEELD = cadeauTekening();   // voor 'komt nog': een dicht cadeau
  WERELDEN.burcht = {
    naam: 'Ridderburcht', huis: 'burcht', hetHuis: 'De burcht', tuin: 'het veld', inrichten: 'Burcht inrichten', komtNog: true,
    held: 'ridder', rijdieren: ['draak'], zadel: { draak: 0.775 }, liggers: ['hond', 'zwartekat'], knuffel: 'knuffeldraak', opTafel: [],
    namen: {}, kijktRechts: ['draak', 'hond'],
    spullen: BURCHT_SPULLEN,
    maat: { hond: 1.1, draak: 1.6, ridder: 1.35, bed: 1.5, zwartekat: 1.15, helm: 0.8, schild: 0.85, zwaard: 0.9, vlag: 1.2, vlieger: 1, vleermuis: 0.8 },
    groot: ['draak', 'ridder', 'bed'],
    beweging: { hond: 'dier', draak: 'dier', zwartekat: 'dier', helm: 'ding', schild: 'ding', zwaard: 'ding', vlieger: 'lucht', vleermuis: 'lucht' },
    reactie: {
      hond: ['spring', 'blaf', 'ster'], draak: ['steiger', 'grom', 'vlam'], ridder: ['spring', 'giechel', 'ster'], knuffeldraak: ['wiebel', 'piepje', 'ster'],
      zwartekat: ['spring', 'miauw', 'ster', 0.84], vlag: ['wiebel', 'pling', 'ster', 0.6], helm: ['fonkel', 'tok', 'fonkel'], schild: ['fonkel', 'tok', 'fonkel'],
      zwaard: ['fonkel', 'pling', 'fonkel', 1.3], bed: ['veer', 'plof', 'ster'], vlieger: ['vlieg', 'fladder', 'ster'], vleermuis: ['vlieg', 'piepje', 'ster']
    },
    maatjes: ['hond', 'draak', 'zwartekat'], draagbaar: { helm: 1, schild: 1, zwaard: 1 },
    plekkenOp: { bed: { dier: [[0.78, 0.66]] }, draak: { held: [[0.443, 0.455]] } },
    buiten: burchtTekening(), binnen: burchtBinnenTekening(), doel: IK.burcht, vonk: IK.vlam, confetti: [IK.ster, IK.vlam, IK.fonkel, IK.schild],
    heldTekening: ridderTekening, heldInBed: ridderInBed, knuffelInBed: knuffeldraakInBed,
    ligTekening: function (id) { return id === 'hond' ? hondLigTekening() : katLigTekening.apply(null, BURCHT_KAT); },
    heldNaam: function () { return 'De ridder'; },
    draagZin: function (id) { return { helm: 'zet de helm op', schild: 'pakt het schild', zwaard: 'pakt het zwaard' }[id]; },
    zetHeld: function () { BURCHT_SPULLEN[4][1] = ridderTekening(); }
  };
  var W = WERELDEN.kasteel;   // de wereld die nu aan staat
  function zetWereld() {
    if (!WERELDEN[staat.wereld]) staat.wereld = 'kasteel';
    W = WERELDEN[staat.wereld];
    SPULLEN = W.spullen; MAAT = W.maat; GROOT = W.groot; BEWEGING = W.beweging; REACTIE = W.reactie; MAATJES = W.maatjes; DRAAGBAAR = W.draagbaar; PLEKKEN_OP = W.plekkenOp;
    document.body.setAttribute('data-wereld', staat.wereld);
    zetHeld();
  }
  function rondjesTotaal() { return Object.keys(staat.dagen).reduce(function (som, d) { return som + staat.dagen[d]; }, 0); }
  function levelNu() { var r = rondjesTotaal(), l = 0; while (l < LEVEL_BIJ.length && LEVEL_BIJ[l] <= r) l++; return l; }
  function spul(id) { return SPULLEN.filter(function (x) { return x[0] === id; })[0]; }
  function heeft(id) { return ks().vrij.indexOf(id) >= 0; }
  function geplaatst(id) { return !!(ks().dingen[id] || ks().binnen[id] || draagt(id)); }
  function losseSpullen() { return SPULLEN.filter(function (x) { return heeft(x[0]) && !geplaatst(x[0]); }); }
  function volgendeDingen(n) { return SPULLEN.filter(function (x) { return !heeft(x[0]); }).slice(0, n); }
  // Geeft voor elk gehaald level het eerstvolgende ding dat ze nog niet heeft. Wat ze heeft raakt ze nooit kwijt.
  function geefNieuw() {
    var nieuw = [];
    while (ks().vrij.length < levelNu()) {
      var x = volgendeDingen(1)[0];
      if (!x) break;
      ks().vrij.push(x[0]); nieuw.push(x);
    }
    return nieuw;
  }
  function isBinnen() { return ks().kant === 'binnen'; }
  function plaatDingen() { return isBinnen() ? ks().binnen : ks().dingen; }
  function kasteelPlaat(bewerk, neer) {
    var d = plaatDingen();
    // van achter naar voor: wat lager op de plaat staat is dichterbij; wat op een meubel hoort staat net voor dat meubel
    function diepte(id) { var a = opAnker(id, d); return a && a !== 'troon' ? d[a][1] + (id === W.held ? 0.01 : id === W.knuffel ? 0.02 : 0.03) : d[id][1]; }
    var dingen = Object.keys(d).filter(function (id) { return spul(id); }).sort(function (a, b) { return diepte(a) - diepte(b); }).map(function (id, nr) {
      var x = spul(id), p = d[id], beeld = beeldVan(id, d);
      var stil = opAnker(id, d) || ridders(id, d).length;   // wat ergens op zit, en het meubel of dier eronder, beweegt niet los van elkaar
      var klasse = 'plek b-' + (stil ? 'rust' : (BEWEGING[id] || 'rust')) + (id === neer ? ' neer' : '');
      var stijl = ' style="left:' + p[0] + '%;top:' + p[1] + '%;font-size:' + schaalOp(id, d).toFixed(2) + 'em;animation-delay:-' + (nr * 0.7).toFixed(1) + 's"';
      return bewerk ? '<button class="' + klasse + ' sleep" data-id="' + id + '"' + stijl + ' aria-label="' + x[2] + '">' + beeld + '</button>'
        : '<span class="' + klasse + '" data-id="' + id + '"' + stijl + '>' + beeld + '</span>';
    }).join('');
    return '<div class="scene' + (bewerk ? ' bewerk' : '') + (isBinnen() ? ' binnen' : '') + (staat.wereld === 'kasteel' ? '' : ' ' + staat.wereld) + '" id="scene">' + (isBinnen() ? W.binnen : W.buiten) + dingen +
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
    if (!k.op) { k.op = {}; if (k.heldIn) k.op.prinses = k.heldIn; }   // versie 15 kende alleen de plek van de figuur
    delete k.heldIn;
    if (!k.vrij) {
      k.vrij = OUDE_VOLGORDE.slice(0, Math.min(levelNu(), OUDE_VOLGORDE.length));
      Object.keys(k.dingen).forEach(function (id) { if (spul(id) && k.vrij.indexOf(id) < 0) k.vrij.push(id); });
    }
    if (!k.draagt) {   // wie de kroon of de toverstaf al had en nergens had neergezet: de figuur houdt hem aan
      k.draagt = [];
      ['kroon', 'toverstaf'].forEach(function (id) { if (k.vrij.indexOf(id) >= 0 && !k.dingen[id] && !k.binnen[id]) k.draagt.push(id); });
    }
  }
  // level, rondjes tot het volgende level als bolletjes, en wat er dan vrijkomt als schaduw met een slotje
  function levelRij() {
    var l = levelNu(), komt = volgendeDingen(1)[0], uit = '<div class="levelrij"><div class="levelbol" aria-label="Level ' + l + '"><small>level</small>' + l + '</div>';
    if (l < LEVEL_BIJ.length && (komt || W.komtNog)) {
      var nodig = LEVEL_BIJ[l] - LEVEL_BIJ[l - 1], gedaan = rondjesTotaal() - LEVEL_BIJ[l - 1], pips = '';
      for (var i = 0; i < nodig; i++) pips += '<span class="pip' + (i < gedaan ? ' vol' : '') + '"></span>';
      uit += '<div class="pips" aria-label="' + gedaan + ' van de ' + nodig + ' rondjes">' + pips + '</div>' +
        (komt ? '<div class="volgend' + (isGroot(komt[0]) ? ' groot' : '') + '" aria-label="Dit krijg je bij level ' + (l + 1) + '"><span class="silhouet">' + komt[1] + '</span><span class="slot">' + IK.slot + '</span></div>'
          : '<div class="volgend komtnog" aria-label="Het cadeau voor level ' + (l + 1) + ' komt nog"><span class="silhouet">' + CADEAU_BEELD + '</span><small>komt nog</small></div>');
    }
    return uit + '</div>';
  }
  function inrichtKnop() {
    var los = losseSpullen().length;
    return '<button class="inricht" id="inricht" aria-label="' + W.inrichten + '">' + IK.palet + (los ? '<span class="teller">' + los + '</span>' : '') + '</button>';
  }
  // de knop waarmee ze naar binnen of weer naar buiten gaat
  function wisselKnop() {
    return '<button class="inricht wissel" id="wissel" aria-label="' + (isBinnen() ? 'Naar buiten' : 'Naar binnen') + '">' + (isBinnen() ? IK.boom : IK.deur) + '</button>';
  }
  function wissel() { ks().kant = isBinnen() ? 'buiten' : 'binnen'; bewaar(); piep(true); }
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
          return '<span class="ding dicht' + (isGroot(x[0]) ? ' groot' : '') + '" aria-label="Komt bij level ' + (l + 1 + i) + '"><span class="silhouet">' + x[1] + '</span><small>' + IK.slotIn + ' ' + (l + 1 + i) + '</small></span>';
        }).join('') + (W.komtNog && dicht.length < 3 ? '<span class="ding dicht komtnog" aria-label="Meer cadeaus komen nog"><span class="silhouet">' + CADEAU_BEELD + '</span><small>komt nog</small></span>' : '') +
        '</div>' + wisselKnop() + '<button class="toets ok inrichtklaar" id="klaar" aria-label="Klaar">' + IK.vink + '</button></div></main>');
      $('#klaar').onclick = function () { if (!bezig) thuis(); };
      $('#wissel').onclick = function () { if (bezig) return; wissel(); neer = null; teken(); spreek(isBinnen() ? 'Dit is de binnenkant van je ' + W.huis + '.' : 'Dit is ' + W.tuin + ' van je ' + W.huis + '.'); };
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
        var zweef = null, wacht = null, laatste = ev;
        function dichtbij(e) { return Math.abs(e.clientX - sx) < 8 && Math.abs(e.clientY - sy) < 8; }
        // Wat op de plaat staat gaat pas mee als de vinger beweegt of even blijft liggen: een korte tik laat het ding
        // op zijn plek reageren, zonder dat het eerst opspringt.
        function pakOp() {
          if (zweef) return;
          clearTimeout(wacht);
          zweef = document.createElement('div');
          zweef.className = 'zweef'; zweef.innerHTML = spul(id)[1]; zweef.style.fontSize = maat + 'px';
          document.body.appendChild(zweef);
          el.classList.add('weg');
          if (vanPlaat) ridders(id, plaatDingen()).forEach(function (r) { var re = scene.querySelector('[data-id="' + r + '"]'); if (re) re.classList.add('weg'); });
          volg(laatste);
        }
        function plek(e) {
          var r = scene.getBoundingClientRect(), x = e.clientX, y = e.clientY - omhoog;
          return { x: x, y: y, binnen: x >= r.left && x <= r.right && y >= r.top && y <= r.bottom, px: (x - r.left) / r.width * 100, py: (y - r.top) / r.height * 100 };
        }
        function volg(e) {
          laatste = e;
          if (!zweef) { if (!dichtbij(e)) pakOp(); return; }
          var p = plek(e);
          zweef.style.left = p.x + 'px'; zweef.style.top = p.y + 'px';
          if (p.binnen) scene.classList.add('boven'); else scene.classList.remove('boven');
        }
        function los(e) {
          clearTimeout(wacht);
          el.onpointermove = el.onpointerup = el.onpointercancel = null;
          var opgepakt = !!zweef;
          if (opgepakt && zweef.parentNode) zweef.parentNode.removeChild(zweef);
          scene.classList.remove('boven');
          bezig = false; neer = null;
          if (e.type === 'pointerup' && vanPlaat && dichtbij(e)) {
            // een tik: wat de figuur draagt gaat af; draagt de figuur niets, of is het een ander ding, dan reageert het
            if (id === W.held && ks().draagt.length) { neer = zetAf(plaatDingen()); piep(true); bewaar(); teken(); return; }
            if (opgepakt) teken();
            reageer(id);
            return;
          }
          if (e.type === 'pointerup') {
            var p = plek(e), d = plaatDingen();
            if (p.binnen) {
              d[id] = [Math.round(Math.min(95, Math.max(5, p.px)) * 10) / 10, Math.round(Math.min(93, Math.max(7, p.py)) * 10) / 10];
              var half = vak(spul(id)[1])[1] * schaal(d[id][1], id) * 13.636 / 2;   // de onderkant blijft op de plaat
              if (d[id][1] + half > 101) d[id][1] = Math.round((101 - half) * 10) / 10;
              zetNeer(id, d);
              piep(true); neer = id;   // het ding ploft op zijn plek
            } else { delete d[id]; losVan(id, d); }
            bewaar();
          }
          teken();
        }
        try { el.setPointerCapture(ev.pointerId); } catch (e) { /* oudere browser: slepen werkt dan zolang de vinger op het ding blijft */ }
        el.onpointermove = volg;
        el.onpointerup = los;
        el.onpointercancel = los;
        if (vanPlaat) wacht = setTimeout(pakOp, 300); else pakOp();
      };
    }
    teken();
    spreek('Sleep iets naar je ' + W.huis + '.');
  }

  function klaar() {
    rondje = null;
    staat.dagen[vandaag()] = (staat.dagen[vandaag()] || 0) + 1;
    var was = ks().level, nieuw = geefNieuw(), nu = levelNu();   // wat er door dit rondje is vrijgekomen
    ks().level = nu;
    var grote = nieuw.some(function (x) { return isGroot(x[0]); });   // een grote prijs wordt groter gevierd
    bewaar();
    checkRekenNiveau();
    toon('<main class="klaar' + (nieuw.length ? ' metcadeau' : '') + '">' + confetti() + '<div class="grootster"><span class="feestheld">' + heldTekening() + '</span><span class="feestmaatje">' + maatje()[1] + '</span>' + ster(true) + '</div><h1>Klaar!</h1>' +
      (nieuw.length ? '<div class="cadeau' + (grote ? ' groot' : '') + '">' + nieuw.slice(-4).map(function (x) { return '<span>' + x[1] + '</span>'; }).join('') + '</div>' : '') +
      levelRij() + '<div class="thuisknoppen">' + (nieuw.length ? inrichtKnop() : '') +
      '<button class="start klein" id="thuis" aria-label="Verder">' + IK.vink + '</button></div></main>');
    piep(true);
    if (!nieuw.length) spreek(nu > was && W.komtNog ? 'Goed gedaan! Je hebt level ' + nu + ' gehaald. Je cadeau voor je ' + W.huis + ' komt nog.' : 'Goed gedaan! Je rondje is klaar.');
    else spreek((grote ? 'Wauw, een grote prijs! ' : 'Goed gedaan! ') + 'Je hebt level ' + nu + ' gehaald. Je krijgt ' +
      (nieuw.length > 3 ? 'nieuwe dingen' : nieuw.map(function (x) { return x[2]; }).join(' en ')) + ' voor je ' + W.huis + '.');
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
    if (geefNieuw().length || ks().level !== levelNu()) { ks().level = levelNu(); bewaar(); }
    toon('<main class="thuis metkasteel"><button class="ouders" id="ouders">Ouders</button>' +
      '<div class="thuisplaat" id="plaat">' + kasteelPlaat(false) + '</div>' +
      '<div class="thuiskant"><div class="titelrij"><button class="maatjeknop" id="maatjeknop" aria-label="Kies je maatje"><span>' + maatje()[1] + '</span></button><h1>Leerrondje</h1><span class="held">' + heldTekening() + '</span></div>' +
      levelRij() + '<div class="week">' + weekRij() + '</div>' +
      '<div class="thuisknoppen">' + wisselKnop() + inrichtKnop() + '<button class="start" id="start" aria-label="Start">' + IK.start + '</button></div></div></main>');
    $('#start').onclick = startRondje;
    $('#ouders').onclick = poort;
    $('#inricht').onclick = inrichtScherm;
    // een tik op een ding laat het reageren; een tik op de plaat zelf gaat naar het inrichten
    $('#plaat').onclick = function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.plek') : null;
      if (el && el.getAttribute('data-id')) reageer(el.getAttribute('data-id')); else inrichtScherm();
    };
    $('#wissel').onclick = function () { wissel(); thuis(); };
    // tikken op de poort van het kasteel: naar binnen
    if ($('#deur')) $('#deur').onclick = function (e) { e.stopPropagation(); wissel(); thuis(); };
    // tikken op het maatje wisselt naar het volgende dier dat ze heeft
    $('#maatjeknop').onclick = function () {
      var vrij = vrijeMaatjes();
      var volgend = vrij[(vrij.indexOf(maatje()) + 1) % vrij.length][0];
      if (staat.wereld === 'kasteel') staat.maatje = volgend; else ks().maatje = volgend;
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
    // Bovenaan de moeilijkheid: drie graden die alles in een keer zetten, of zelf instellen met de losse knoppen eronder.
    var eigen = !GRADEN[staat.graad], tip = graadTip();
    var WAT = {
      makkelijk: ['Sommen tot 5. Gaat dat goed, dan vanzelf tot 10.', 'Begint met getallen tot 20 en de getallenlijn tot 10. Nog geen klok en geen geld.',
        'Korte dierennamen, zoals kat en muis. Drie antwoorden om uit te kiezen.', 'Eenvoudige puzzels en een memory met 8 kaartjes.'],
      normaal: ['Sommen tot 10. Gaat dat goed, dan vanzelf tot 20, nog niet over het tiental.', 'Klok, geld, getallen en de getallenlijn doen mee.',
        'Ook dierennamen als hond en slang. Vier antwoorden om uit te kiezen.', 'Memory met 12 kaartjes.'],
      moeilijk: ['Sommen tot 20. Gaat dat goed, dan vanzelf ook over het tiental.', 'Getallen tot 100. Tellen met sprongen van 2, 5 en 10.',
        'Lange dierennamen, zoals olifant. Bij spelling liggen er letters bij die op elkaar lijken.', 'Lastiger puzzels en een memory met 16 kaartjes.']
    };
    var NU = ['tot 5', 'tot 10', 'tot 20, niet over het tiental', 'tot 20, ook over het tiental'];
    var graadBlok = '<section><h3>Hoe moeilijk?</h3><div class="graden">' +
      GRAAD_RIJ.concat(['eigen']).map(function (g) {
        var aan = g === 'eigen' ? eigen : staat.graad === g;
        return '<button class="graad' + (aan ? ' aan' : '') + '" data-g="' + g + '" aria-pressed="' + aan + '">' + (GRADEN[g] ? GRADEN[g].naam : 'Zelf instellen') + '</button>';
      }).join('') + '</div>' +
      (eigen ? '<p>Je stelt elk onderdeel hieronder zelf in.</p>' :
        '<ul class="wat">' + WAT[staat.graad].map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' +
        '<p>De sommen staan nu op: <b>' + NU[staat.rekenNiveau - 1] + '</b>.</p>') +
      (tip ? '<p class="tip">' + tip + '</p>' : '') +
      '<p class="klein">Wisselen kan altijd. ' + W.hetHuis + ' en alles wat is vrijgespeeld blijft staan.</p></section>';
    // De wereld en de hoofdfiguur: prinsessenkasteel of ridderburcht, meisje of jongen.
    var burcht = staat.wereld === 'burcht', jongen = staat.held === 'prins';
    var wereldBlok = '<section><h3>Wereld en hoofdfiguur</h3><div class="graden">' + Object.keys(WERELDEN).map(function (w) {
      var aan = staat.wereld === w;
      return '<button class="graad' + (aan ? ' aan' : '') + '" data-w="' + w + '" aria-pressed="' + aan + '">' + WERELDEN[w].naam + '</button>';
    }).join('') + '</div><div class="graden">' + [['prinses', burcht ? 'Meisje (ridder)' : 'Meisje (prinses)'], ['prins', burcht ? 'Jongen (ridder)' : 'Jongen (prins)']].map(function (h) {
      var aan = (h[0] === 'prins') === jongen;
      return '<button class="graad' + (aan ? ' aan' : '') + '" data-held="' + h[0] + '" aria-pressed="' + aan + '">' + h[1] + '</button>';
    }).join('') + '</div>' +
      '<p>De levels tellen voor beide werelden. Elke wereld heeft eigen cadeaus en onthoudt zijn eigen inrichting. De opgaven zijn in beide werelden gelijk.</p>' +
      (burcht ? '<p class="klein">De ridderburcht is nog in opbouw. De eerste twaalf cadeaus zijn er, de rest komt in een volgende versie.</p>' : '') + '</section>';
    toon('<main class="ouder">' +
      '<div class="rij"><h2>Voor ouders</h2><button id="terug" class="hoofd">Klaar</button></div>' +
      wereldBlok + graadBlok +

      '<section><h3>Letters die je kind kent</h3><p>Vink aan wat op school behandeld is. De app gebruikt alleen woorden met deze letters. Nu ' +
      '<b id="aantal">' + bekend + '</b> van de ' + WOORDEN.length + ' woorden en ' + bekendeDieren().length + ' van de ' + DIEREN.length + ' dieren beschikbaar.</p>' +
      '<div class="letters">' + ALLE_KLANKEN.map(function (k) {
        return '<button class="letter' + (staat.letters[k] ? ' aan' : '') + '" data-k="' + k + '">' + k + '</button>';
      }).join('') + '</div>' +
      '<div class="rij links"><button id="allesaan">Alles aan</button><button id="allesuit">Alles uit</button></div>' +
      (bekend < 4 ? '<p class="let">Minder dan 4 woorden beschikbaar. Het rondje bevat dan vooral sommen en puzzels.</p>' : '') +
      '</section>' +

      (eigen ? '<section><h3>Lezen, spelling en puzzels</h3><label class="vink">Dieren <select id="dieren">' +
      keuzes(['Alleen korte woorden, zoals kat en muis', 'Ook woorden als hond en slang', 'Ook lange woorden, zoals olifant'], staat.dierNiveau) +
      '</select></label>' +
      '<label class="vink">Lezen en spelling <select id="taalgraad">' +
      keuzes(['Makkelijk: drie antwoorden, een extra letter bij spelling', 'Normaal: vier antwoorden, twee extra letters', 'Moeilijker: drie extra letters die op elkaar lijken'], taalGraad()) +
      '</select></label>' +
      '<label class="vink">Puzzels en memory <select id="puzzelgraad">' +
      keuzes(['Makkelijk: memory met 8 kaartjes', 'Normaal: memory met 12 kaartjes', 'Moeilijker: memory met 16 kaartjes'], puzzelGraad()) +
      '</select></label></section>' +

      '<section><h3>Rekenen</h3><label>Niveau <select id="niveau">' +
      keuzes(['Tot 5', 'Tot 10', 'Tot 20, niet over het tiental', 'Tot 20, over het tiental'], staat.rekenNiveau) + '</select></label>' +
      '<label class="vink"><input type="checkbox" id="auto"' + (staat.rekenAuto ? ' checked' : '') + '> Vanzelf een niveau omhoog bij 17 van de laatste 20 goed</label>' +
      '<label class="vink"><input type="checkbox" id="metklok"' + (staat.onderdelen.klok ? ' checked' : '') + '> Klok met hele uren</label>' +
      '<label class="vink"><input type="checkbox" id="metgeld"' + (staat.onderdelen.geld ? ' checked' : '') + '> Geld (munten van 1 en 2 euro, biljetten van 5 en 10 euro)</label>' +
      '<label class="vink"><input type="checkbox" id="metgetallen"' + (staat.onderdelen.getallen ? ' checked' : '') + '> Getallen lezen (tot 20 op het eerste niveau, tot 50 op het tweede, daarna tot 100)</label>' +
      '<label class="vink"><input type="checkbox" id="metlijn"' + (staat.onderdelen.lijn ? ' checked' : '') + '> Getallenlijn (tot 10 op het eerste niveau, daarna tot 20)</label></section>' : '') +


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
    $$('.graad[data-g]').forEach(function (knop) {
      knop.onclick = function () {
        var g = knop.getAttribute('data-g');
        if (g === staat.graad) return;   // nog een keer op dezelfde graad tikken zet de sommen niet terug naar het begin
        kiesGraad(g); bewaar(); ouderScherm();
      };
    });
    if (eigen) {
      $('#dieren').onchange = function () { staat.dierNiveau = +this.value; bewaar(); ouderScherm(); };
      $('#taalgraad').onchange = function () { staat.taalGraad = +this.value; bewaar(); };
      $('#puzzelgraad').onchange = function () { staat.puzzelGraad = +this.value; bewaar(); };
      $('#niveau').onchange = function () { staat.rekenNiveau = +this.value; bewaar(); };
      $('#auto').onchange = function () { staat.rekenAuto = this.checked; bewaar(); };
      $('#metklok').onchange = function () { staat.onderdelen.klok = this.checked; bewaar(); };
      $('#metgeld').onchange = function () { staat.onderdelen.geld = this.checked; bewaar(); };
      $('#metgetallen').onchange = function () { staat.onderdelen.getallen = this.checked; bewaar(); };
      $('#metlijn').onchange = function () { staat.onderdelen.lijn = this.checked; bewaar(); };
    }
    $$('.graad[data-w]').forEach(function (knop) {
      knop.onclick = function () {
        staat.wereld = knop.getAttribute('data-w'); zetWereld();
        geefNieuw(); ks().level = levelNu();   // de andere wereld heeft meteen alles tot het level
        bewaar(); ouderScherm();
      };
    });
    $$('.graad[data-held]').forEach(function (knop) {
      knop.onclick = function () { staat.held = knop.getAttribute('data-held'); zetHeld(); bewaar(); ouderScherm(); };
    });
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
      // De instellingen blijven staan; de sommen beginnen weer onderaan de gekozen graad (bij zelf instellen op het eerste niveau).
      ['letters', 'stem', 'tempo', 'zacht', 'held', 'wereld', 'dierNiveau', 'onderdelen', 'graad', 'rekenTop', 'rekenAuto', 'taalGraad', 'puzzelGraad'].forEach(function (k) { staat[k] = oud[k]; });
      staat.rekenNiveau = GRADEN[staat.graad] ? GRADEN[staat.graad].reken[0] : 1;
      zetWereld();
      bewaar(); ouderScherm();
    };
  }

  // ---------- start ----------
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  window.addEventListener('resize', plaatsMeedoen);
  window.LEERRONDJE = {
    reageer: reageer, get REACTIE() { return REACTIE; }, GELUID: GELUID, plaatsMeedoen: plaatsMeedoen, volgende: volgende,
    GRADEN: GRADEN, zetGraad: zetGraad, kiesGraad: kiesGraad, boek: boek, graadTip: graadTip, kiesSommen: kiesSommen, checkRekenNiveau: checkRekenNiveau, ouderScherm: ouderScherm, laad: laad, standaard: standaard,
    telhulp: telhulp, sommen: sommen, klanken: klanken, bekendeWoorden: bekendeWoorden, buren: buren, rijmdeel: rijmdeel,
    maakReeks: maakReeks, maakNietBij: maakNietBij, maakRondje: maakRondje, klok: klok, geldstuk: geldstuk, geldLos: geldLos, geldGretig: geldGretig, getalBuren: getalBuren, getallenlijn: getallenlijn, kiesStem: kiesStem, klaar: klaar, maatje: maatje, levelNu: levelNu, get SPULLEN() { return SPULLEN; }, WERELDEN: WERELDEN, zetWereld: zetWereld, LEVEL_BIJ: LEVEL_BIJ, PLEKKEN: PLEKKEN,
    staat: function () { return staat; }, rondje: function () { return rondje; }
  };
  migreerKasteel();
  zetWereld();
  thuis();
})();
