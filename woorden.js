// Woordenlijst groep 3: klankzuivere woorden zonder medeklinkerclusters.
// Elk woord wordt door de app in klanken (letters en lettergroepen) gesplitst.
// Een woord doet alleen mee als alle klanken ervan in het ouderdeel zijn aangevinkt.

var KLANKEN_MEER = ['sch', 'aa', 'ee', 'oo', 'uu', 'ie', 'oe', 'eu', 'ui', 'ou', 'au', 'ij', 'ei', 'ch', 'ng'];
var KLANKEN_LOS = 'abdefghijklmnoprstuvwz'.split('');
var ALLE_KLANKEN = KLANKEN_LOS.concat(['aa', 'ee', 'oo', 'uu', 'ie', 'oe', 'eu', 'ui', 'ou', 'au', 'ij', 'ei', 'ch', 'ng', 'sch']);

var WOORDEN = [
  // korte a
  'kat', 'mat', 'rat', 'pan', 'man', 'kan', 'van', 'tak', 'zak', 'pak', 'dak', 'bak', 'jas', 'tas', 'kas', 'was',
  'gat', 'nat', 'bal', 'val', 'mal', 'kam', 'ram', 'tam', 'lam', 'map', 'kap', 'lap', 'vak', 'lat', 'gas', 'pas',
  // korte e
  'pen', 'hen', 'ben', 'pet', 'net', 'vet', 'wet', 'zet', 'mes', 'les', 'bes', 'bel', 'vel', 'wel', 'hek', 'bek',
  'nek', 'lek', 'weg', 'zeg', 'heg', 'rem', 'ren',
  // korte i
  'vis', 'mis', 'pit', 'wit', 'zit', 'pin', 'zin', 'kin', 'min', 'tin', 'pil', 'wil', 'kip', 'lip', 'tip', 'dik',
  'tik', 'til',
  // korte o
  'pot', 'rot', 'mot', 'tol', 'bol', 'hol', 'vol', 'sok', 'bok', 'hok', 'rok', 'kok', 'mok', 'top', 'pop', 'kop',
  'sop', 'dop', 'hop', 'bos', 'los', 'mos', 'vos', 'zon', 'ton', 'bon', 'non',
  // korte u
  'bus', 'mus', 'kus', 'zus', 'rug', 'mug', 'dun', 'put', 'hut', 'nut', 'lus', 'juf', 'suf',
  // aa
  'aap', 'kaas', 'maan', 'baan', 'haan', 'kaal', 'zaal', 'paal', 'taal', 'maal', 'haas', 'baas', 'vaas', 'raam',
  'naam', 'zaag', 'laag', 'maag', 'vaag', 'gaat', 'laat', 'maat', 'zaak', 'taak', 'vaak', 'haak', 'raak', 'kaak',
  'jaar', 'haar', 'maar', 'paar', 'naar', 'daar', 'gaar',
  // ee
  'been', 'teen', 'week', 'weet', 'heet', 'meet', 'zeep', 'reep', 'veel', 'geel', 'heel', 'deel', 'neef', 'leeg',
  'veeg', 'zeef', 'mees', 'lees', 'wees',
  // oo
  'boom', 'room', 'zoom', 'boot', 'poot', 'noot', 'rook', 'kook', 'ook', 'zoon', 'boon', 'toon', 'loon', 'doos',
  'roos', 'boos', 'hoop', 'koop', 'loop', 'hoog', 'boog', 'oog',
  // uu
  'vuur', 'muur', 'duur', 'uur', 'buur', 'zuur', 'puur',
  // ie
  'vier', 'dier', 'bier', 'mier', 'kier', 'hier', 'ziek', 'piek', 'riem', 'niet', 'giet', 'ziet', 'lief', 'dief',
  'kies', 'vies', 'wiel', 'ziel', 'kiel', 'tien', 'zien', 'wie', 'die',
  // oe
  'boek', 'koek', 'zoek', 'hoek', 'doek', 'voet', 'moet', 'zoet', 'roet', 'doet', 'poes', 'soep', 'roep', 'hoep',
  'toen', 'boen', 'zoen', 'koel', 'doel', 'boef', 'moe', 'koe', 'hoe', 'toe',
  // eu
  'neus', 'reus', 'keus', 'deuk', 'jeuk', 'leuk', 'heup',
  // ui
  'huis', 'muis', 'luis', 'buis', 'duif', 'tuin', 'buik', 'duik', 'ruik', 'uil', 'kuil', 'vuil', 'huil', 'buil',
  'ruit', 'duim', 'ruim', 'luik', 'uit', 'bui', 'lui',
  // ou en au
  'hout', 'zout', 'fout', 'bout', 'kou', 'jou', 'nou', 'saus', 'paus',
  // ij
  'ijs', 'wijn', 'pijn', 'lijn', 'mijn', 'zijn', 'fijn', 'rijk', 'kijk', 'dijk', 'lijk', 'wijk', 'pijl', 'bijl',
  'wijs', 'lijm', 'rijm', 'pijp', 'rijp', 'vijf', 'lijf', 'bij', 'hij', 'jij', 'mij', 'wij', 'zij', 'rij',
  // ei
  'ei', 'reis', 'geit', 'wei', 'mei', 'zeil', 'eis', 'eik',
  // ch
  'lach', 'pech', 'toch', 'zich',
  // ng
  'ring', 'ding', 'zing', 'lang', 'bang', 'tang', 'wang', 'gang', 'hang', 'vang', 'jong', 'tong', 'long', 'eng',
  'zong',
  // sch
  'schip', 'schat', 'schop', 'schep', 'schil', 'school', 'schaap', 'schoen', 'schuur', 'schaal', 'schaar',
  'schoot', 'schuim', 'schuif'
];

// Dieren: woord, plaatje en moeilijkheid (1 = kort woord, 2 = met twee medeklinkers achter elkaar, 3 = lang woord).
// Een dier doet alleen mee als alle letters ervan in het ouderdeel zijn aangevinkt.
var DIEREN = [
  ['kat', '\uD83D\uDC08', 1], ['vis', '\uD83D\uDC1F', 1], ['kip', '\uD83D\uDC14', 1], ['koe', '\uD83D\uDC04', 1],
  ['muis', '\uD83D\uDC01', 1], ['geit', '\uD83D\uDC10', 1], ['aap', '\uD83D\uDC12', 1], ['uil', '\uD83E\uDD89', 1],
  ['mug', '\uD83E\uDD9F', 1], ['bij', '\uD83D\uDC1D', 1], ['haan', '\uD83D\uDC13', 1], ['beer', '\uD83D\uDC3B', 1],
  ['duif', '\uD83D\uDD4A\uFE0F', 1], ['vos', '\uD83E\uDD8A', 1], ['mier', '\uD83D\uDC1C', 1], ['haai', '\uD83E\uDD88', 1],
  ['hond', '\uD83D\uDC15', 2], ['paard', '\uD83D\uDC0E', 2], ['eend', '\uD83E\uDD86', 2], ['slang', '\uD83D\uDC0D', 2],
  ['spin', '\uD83D\uDD77\uFE0F', 2], ['krab', '\uD83E\uDD80', 2], ['slak', '\uD83D\uDC0C', 2], ['hert', '\uD83E\uDD8C', 2],
  ['wolf', '\uD83D\uDC3A', 2], ['rups', '\uD83D\uDC1B', 2], ['schaap', '\uD83D\uDC11', 2], ['zwaan', '\uD83E\uDDA2', 2],
  ['leeuw', '\uD83E\uDD81', 2], ['kreeft', '\uD83E\uDD9E', 2],
  ['varken', '\uD83D\uDC16', 3], ['kikker', '\uD83D\uDC38', 3], ['tijger', '\uD83D\uDC05', 3], ['olifant', '\uD83D\uDC18', 3],
  ['zebra', '\uD83E\uDD93', 3], ['giraf', '\uD83E\uDD92', 3], ['egel', '\uD83E\uDD94', 3], ['walvis', '\uD83D\uDC0B', 3],
  ['dolfijn', '\uD83D\uDC2C', 3], ['vlinder', '\uD83E\uDD8B', 3], ['kameel', '\uD83D\uDC2A', 3], ['krokodil', '\uD83D\uDC0A', 3],
  ['konijn', '\uD83D\uDC07', 3], ['papegaai', '\uD83E\uDD9C', 3], ['eekhoorn', '\uD83D\uDC3F\uFE0F', 3], ['lama', '\uD83E\uDD99', 3],
  ['gorilla', '\uD83E\uDD8D', 3], ['flamingo', '\uD83E\uDDA9', 3], ['schildpad', '\uD83D\uDC22', 3], ['neushoorn', '\uD83E\uDD8F', 3],
  ['nijlpaard', '\uD83E\uDD9B', 3], ['kangoeroe', '\uD83E\uDD98', 3]
];
// Dieren die op elkaar lijken komen niet samen in een opgave.
var DIEREN_NIET_SAMEN = [['kip', 'haan'], ['tijger', 'leeuw'], ['paard', 'zebra'], ['geit', 'schaap']];
