// La boutique parle aussi arabe et anglais, mais le catalogue est écrit en français.
// versFrancais() remplace les mots courants de la papeterie (« دفتر », « notebook ») par leur nom français
// avant la recherche : « 2 أقلام زرقاء » devient « 2 stylo bleu », « a calculator for middle school » devient
// « calculatrice collège ». Les mots inconnus restent tels quels, le français n'est pas touché.

// Mots et expressions arabes (sans voyelles ; le ال, le و, le ب et le ل collés au mot sont acceptés)
const ARABE = {
  'آلة حاسبة': 'calculatrice', 'آلات حاسبة': 'calculatrice', 'حاسبة': 'calculatrice',
  'قلم رصاص': 'crayon', 'أقلام رصاص': 'crayon', 'رصاص': 'crayon',
  'قلم تحديد': 'surligneur', 'أقلام تحديد': 'surligneur', 'قلم فوسفوري': 'surligneur', 'فوسفوري': 'surligneur',
  'قلم حبر': 'stylo', 'قلم جاف': 'stylo', 'قلم': 'stylo', 'أقلام': 'stylo', 'ستيلو': 'stylo',
  'دفتر': 'cahier', 'دفاتر': 'cahier', 'كراسة': 'cahier', 'كراسات': 'cahier', 'كناش': 'cahier', 'كنانش': 'cahier',
  'ممحاة': 'gomme', 'ممحاة': 'gomme', 'ممحاه': 'gomme', 'ممحايات': 'gomme', 'كومة': 'gomme', 'گومة': 'gomme',
  'مسطرة': 'règle', 'مساطر': 'règle', 'منقلة': 'rapporteur', 'بركار': 'compas', 'فرجار': 'compas', 'كوس': 'équerre', 'مثلث': 'équerre',
  'رزمة ورق': 'ramette', 'رزمة': 'ramette', 'ورق مقوى': 'bristol', 'ورق': 'papier', 'أوراق': 'feuilles', 'ورقة': 'feuilles',
  'غراء': 'colle', 'لصاق': 'colle', 'صمغ': 'colle', 'كولا': 'colle', 'مقص': 'ciseaux', 'مقصات': 'ciseaux',
  'دباسة': 'agrafeuse', 'دباسات': 'agrafeuse', 'مدبسة': 'agrafeuse', 'دبابيس': 'agrafes', 'ثقابة': 'perforatrice',
  'مصنف': 'classeur', 'مصنفات': 'classeur', 'ملف': 'classeur', 'ملفات': 'classeur', 'ظرف': 'enveloppe', 'أظرفة': 'enveloppe', 'ظروف': 'enveloppe',
  'قاموس': 'dictionnaire', 'قواميس': 'dictionnaire', 'معجم': 'dictionnaire', 'أطلس': 'atlas', 'خريطة': 'carte', 'خرائط': 'carte',
  'مبراة': 'taille crayon', 'براية': 'taille crayon', 'مقلمة': 'trousse', 'مقلمات': 'trousse', 'سبورة': 'tableau', 'لوحة': 'ardoise',
  'طباشير': 'craie', 'شريط لاصق': 'ruban adhésif', 'سكوتش': 'ruban adhésif', 'مشبك': 'trombone', 'مشابك': 'trombone',
  'مفكرة': 'agenda', 'مذكرة': 'bloc notes', 'رواية': 'roman', 'قصة': 'conte', 'قصص': 'conte', 'حبر': 'encre', 'خرطوشة': 'cartouche', 'بطاريات': 'piles',
  'أزرق': 'bleu', 'زرقاء': 'bleu', 'زرق': 'bleu', 'أحمر': 'rouge', 'حمراء': 'rouge', 'أسود': 'noir', 'سوداء': 'noir',
  'أخضر': 'vert', 'خضراء': 'vert', 'أبيض': 'blanc', 'بيضاء': 'blanc', 'أصفر': 'jaune', 'صفراء': 'jaune', 'ملون': 'couleur', 'ملونة': 'couleur',
  'مربعات كبيرة': 'grands carreaux', 'مربعات صغيرة': 'petits carreaux', 'مسطر': 'ligné', 'صفحة': 'pages', 'صفحات': 'pages',
  'سم': 'cm', 'سنتيمتر': 'cm', 'مم': 'mm', 'غرام': 'g',
  'ابتدائي': 'primaire', 'الابتدائي': 'primaire', 'إعدادي': 'collège', 'إعدادية': 'collège', 'ثانوي': 'lycée', 'ثانوية': 'lycée',
  'قسم': 'classe', 'فصل': 'classe', 'تلميذ': 'élève', 'تلاميذ': 'élève', 'تلميذا': 'élève', 'طالب': 'élève', 'طلاب': 'élève', 'لائحة': 'liste', 'قائمة': 'liste',
  'واحد': '1', 'واحدة': '1', 'اثنان': '2', 'اثنين': '2', 'جوج': '2', 'ثلاثة': '3', 'ثلاث': '3', 'أربعة': '4', 'خمسة': '5', 'ستة': '6',
  'سبعة': '7', 'ثمانية': '8', 'تسعة': '9', 'عشرة': '10',
  // les petits mots qui ne nomment pas un article
  'من': '', 'في': '', 'على': '', 'مع': '', 'أريد': '', 'بغيت': '', 'عندكم': '', 'هل': '', 'لدي': '', 'تجهيز': '', 'أجل': '',
};

// Mots et expressions anglais (au singulier : le s final est retiré avant de chercher)
const ANGLAIS = {
  'exercise book': 'cahier', 'copybook': 'cahier', 'notebook': 'cahier', 'jotter': 'cahier',
  'pencil case': 'trousse', 'pencil sharpener': 'taille crayon', 'sharpener': 'taille crayon', 'pencil': 'crayon',
  'ballpoint pen': 'stylo', 'ballpoint': 'stylo', 'biro': 'stylo', 'pen': 'stylo', 'highlighter': 'surligneur', 'marker': 'marqueur',
  'eraser': 'gomme', 'rubber': 'gomme', 'ruler': 'règle', 'protractor': 'rapporteur', 'compasse': 'compas', 'compass': 'compas', 'set square': 'équerre',
  'calculator': 'calculatrice', 'ream': 'ramette', 'paper': 'papier', 'sheet': 'feuilles', 'card': 'bristol', 'index card': 'fiches',
  'glue stick': 'colle bâton', 'glue': 'colle', 'scissor': 'ciseaux', 'scissors': 'ciseaux', 'stapler': 'agrafeuse', 'staple': 'agrafes', 'hole punch': 'perforatrice',
  'ring binder': 'classeur', 'binder': 'classeur', 'folder': 'chemise', 'envelope': 'enveloppe', 'dictionary': 'dictionnaire', 'dictionarie': 'dictionnaire',
  'atlas': 'atlas', 'map': 'carte', 'whiteboard': 'tableau blanc', 'board': 'tableau', 'slate': 'ardoise', 'chalk': 'craie',
  'sticky tape': 'ruban adhésif', 'tape': 'ruban adhésif', 'paper clip': 'trombone', 'paperclip': 'trombone', 'sticky note': 'notes repositionnables',
  'notepad': 'bloc notes', 'pad': 'bloc', 'diary': 'agenda', 'planner': 'agenda', 'novel': 'roman', 'tale': 'conte', 'storie': 'conte', 'story': 'conte',
  'ink': 'encre', 'cartridge': 'cartouche', 'usb stick': 'clé usb', 'usb key': 'clé usb', 'flash drive': 'clé usb', 'battery': 'piles', 'batterie': 'piles',
  'blue': 'bleu', 'red': 'rouge', 'black': 'noir', 'green': 'vert', 'white': 'blanc', 'yellow': 'jaune', 'colour': 'couleur', 'color': 'couleur',
  'large square': 'grands carreaux', 'small square': 'petits carreaux', 'lined': 'ligné', 'page': 'pages', 'grid': 'quadrillé',
  'primary school': 'primaire', 'primary': 'primaire', 'elementary': 'primaire', 'middle school': 'collège', 'junior high': 'collège', 'high school': 'lycée',
  'classroom': 'classe', 'class': 'classe', 'pupil': 'élève', 'student': 'élève', 'list': 'liste', 'school': 'scolaire',
  'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10', 'twelve': '12', 'twenty': '20', 'thirty': '30',
  'the': '', 'a': '', 'an': '', 'for': '', 'of': '', 'with': '', 'and': '', 'some': '', 'my': '', 'please': '', 'need': '', 'want': '', 'equip': '', 'i': '', 'do': '', 'you': '', 'have': '',
};

// L'arabe s'écrit avec ou sans hamza, avec ou sans voyelles : on compare des formes simplifiées
const simplifierArabe = (s) => s
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // voyelles, tatweel
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/گ/g, 'ك');

const CHIFFRES = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

const trier = (o) => Object.entries(o).sort((a, b) => b[0].length - a[0].length);
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Une seule expression régulière par langue, l'expression la plus longue d'abord (« قلم رصاص » avant « قلم »)
const AR = new Map(trier(ARABE).map(([a, f]) => [simplifierArabe(a), f]));
const RE_AR = new RegExp(`(?<![\\p{L}])(?:و|ف)?(?:بال|لل|كال|ال|ب|ل)?(${[...AR.keys()].map(echapper).join('|')})(?![\\p{L}])`, 'gu');
const EN = new Map(trier(ANGLAIS));
const RE_EN = new RegExp(`\\b(${[...EN.keys()].map((k) => echapper(k).replace(/ /g, '\\s+')).join('|')})(?:e?s)?\\b`, 'gi');

/** Le texte avec les mots arabes et anglais de la papeterie remplacés par leur nom français. */
export function versFrancais(texte) {
  let t = String(texte ?? '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (c) => CHIFFRES[c]).replace(/،/g, ',');
  if (/[\u0600-\u06FF]/.test(t)) {
    t = simplifierArabe(t).replace(RE_AR, (_, mot) => ` ${AR.get(mot)} `);
  }
  if (/[a-z]/i.test(t)) {
    t = t.replace(RE_EN, (_, mot) => ` ${EN.get(mot.toLowerCase().replace(/\s+/g, ' ')) ?? mot} `);
  }
  // les lignes restent des lignes : une liste collée garde un article par ligne
  return t.replace(/[\u0600-\u06FF]+/g, ' ').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').trim();
}
