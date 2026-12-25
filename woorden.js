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

// Dieren: woord en moeilijkheid; het plaatje staat in dieren.js. Moeilijkheid (1 = kort woord, 2 = met twee medeklinkers achter elkaar, 3 = lang woord).
// Een dier doet alleen mee als alle letters ervan in het ouderdeel zijn aangevinkt.
var DIEREN = [
  ['kat', 1], ['vis', 1], ['kip', 1], ['koe', 1],
  ['muis', 1], ['geit', 1], ['aap', 1], ['uil', 1],
  ['mug', 1], ['bij', 1], ['haan', 1], ['beer', 1],
  ['duif', 1], ['vos', 1], ['mier', 1], ['haai', 1],
  ['hond', 2], ['paard', 2], ['eend', 2], ['slang', 2],
  ['spin', 2], ['krab', 2], ['slak', 2], ['hert', 2],
  ['wolf', 2], ['rups', 2], ['schaap', 2], ['zwaan', 2],
  ['leeuw', 2], ['kreeft', 2],
  ['varken', 3], ['kikker', 3], ['tijger', 3], ['olifant', 3],
  ['zebra', 3], ['giraf', 3], ['egel', 3], ['walvis', 3],
  ['dolfijn', 3], ['vlinder', 3], ['kameel', 3], ['krokodil', 3],
  ['konijn', 3], ['papegaai', 3], ['eekhoorn', 3], ['lama', 3],
  ['gorilla', 3], ['flamingo', 3], ['schildpad', 3], ['neushoorn', 3],
  ['nijlpaard', 3], ['kangoeroe', 3]
];
// Dieren die op elkaar lijken komen niet samen in een opgave.
var DIEREN_NIET_SAMEN = [['kip', 'haan'], ['tijger', 'leeuw'], ['paard', 'zebra'], ['geit', 'schaap']];
