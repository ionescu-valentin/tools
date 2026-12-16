import type { CrosswordWord } from '../../models/crossword.model';
import { normalizeCrosswordLetter } from '../../utils/crossword-letters';

/**
 * Hidden-word fillers. Each entry takes the start, middle or end of a familiar
 * word and clues it with a small word game ("Middle of planet!" -> ANE). They
 * give the generator a deep supply of fair two- and three-letter answers for
 * closing tight gaps without resorting to blocked squares.
 */
const EN_BASES = [
  'planet', 'harbor', 'garden', 'window', 'market', 'castle', 'forest', 'island',
  'rocket', 'winter', 'summer', 'pencil', 'guitar', 'camera', 'candle', 'dinner',
  'engine', 'fabric', 'flower', 'galaxy', 'jungle', 'kettle', 'ladder', 'magnet',
  'needle', 'oyster', 'parrot', 'quarry', 'ribbon', 'sailor', 'temple', 'umbrella',
  'valley', 'walnut', 'yogurt', 'zebra', 'basket', 'cactus', 'dolphin', 'feather',
  'giraffe', 'hamster', 'iceberg', 'journal', 'kitchen', 'lantern', 'machine',
  'network', 'octopus', 'penguin', 'quarter', 'rainbow', 'spider', 'traffic',
  'unicorn', 'volcano', 'whisper', 'airport', 'balcony', 'compass', 'diamond',
  'emerald', 'freedom', 'glacier', 'horizon', 'imagine', 'journey', 'blanket',
  'bicycle', 'cabinet', 'dolphin', 'elevator', 'factory', 'gorilla', 'haircut',
  'icecream', 'jasmine', 'kangaroo', 'library', 'mushroom', 'necklace', 'orchard',
  'painting', 'question', 'railway', 'sandwich', 'treasure', 'uniform', 'village',
  'weather', 'yellow', 'zeppelin', 'acrobat', 'butterfly', 'carnival', 'daylight',
  'elephant', 'firework', 'goldfish', 'honeybee', 'inkwell', 'jackpot', 'keyboard',
  'lighthouse', 'moonlight', 'notebook', 'overcoat', 'popcorn', 'quicksand',
  'rooster', 'sunflower', 'teapot', 'underwater', 'violinist', 'windmill',
  'xylophone', 'yesterday', 'zeppelin', 'airplane', 'backpack', 'campfire',
  'doorbell', 'eggplant', 'football', 'grapefruit', 'headlight', 'ironing',
  'jellyfish', 'kneecap', 'landscape', 'mailbox', 'nightgown', 'oatmeal',
  'pancake', 'quotation', 'raincoat', 'seashell', 'toothbrush', 'upstairs',
  'vegetable', 'waterfall', 'yardstick', 'zookeeper', 'alphabet', 'birdcage',
  'cupboard', 'drumstick', 'earring', 'fishhook', 'gateway', 'hillside',
  'icehouse', 'jumpsuit', 'keyhole', 'lampshade', 'mousetrap', 'newspaper',
  'outdoors', 'paintbrush', 'quilted', 'riverbank', 'skateboard', 'treehouse',
  'upstream', 'vase', 'wristwatch', 'yearbook', 'zigzag',
  'quartz', 'xylitol', 'maze', 'puzzle', 'sphinx', 'rhythm', 'lyrics', 'oxygen',
];

const RO_BASES = [
  'codru', 'săptămână', 'cultură', 'coleg', 'bohoc', 'pahar', 'planetă',
  'grădină', 'fereastră', 'piață', 'castel', 'pădure', 'insulă', 'rachetă',
  'iarnă', 'vară', 'creion', 'chitară', 'cameră', 'lumânare', 'cină', 'motor',
  'țesătură', 'floare', 'galaxie', 'junglă', 'ceainic', 'scară', 'magnet',
  'stridie', 'papagal', 'carieră', 'panglică', 'marinar', 'templu', 'umbrelă',
  'vale', 'nucă', 'iaurt', 'zebră', 'coș', 'cactus', 'delfin', 'fulg', 'girafă',
  'hamster', 'aisberg', 'jurnal', 'bucătărie', 'felinar', 'mașină', 'rețea',
  'caracatiță', 'pinguin', 'sfert', 'curcubeu', 'păianjen', 'trafic', 'unicorn',
  'vulcan', 'șoaptă', 'aeroport', 'balcon', 'busolă', 'diamant', 'smarald',
  'libertate', 'ghețar', 'orizont', 'imagina', 'călătorie', 'pătură', 'bicicletă',
  'dulap', 'lift', 'fabrică', 'gorilă', 'frizerie', 'înghețată', 'iasomie',
  'cangur', 'bibliotecă', 'ciupercă', 'colier', 'livadă', 'pictură', 'întrebare',
  'cale ferată', 'sandviș', 'comoară', 'uniformă', 'sat', 'vreme', 'galben',
  'dirijabil', 'acrobat', 'fluture', 'carnaval', 'zori', 'elefant', 'artificii',
  'peștișor', 'albina', 'călimară', 'jackpot', 'tastatură', 'far', 'lună',
  'caiet', 'palton', 'floricele', 'nisip mișcător', 'cocoș', 'floarea-soarelui',
  'ceainic', 'subacvatic', 'viorist', 'moară', 'xilofon', 'ieri', 'dirijabil',
  'avion', 'rucsac', 'foc de tabără', 'sonerie', 'vinete', 'fotbal', 'grepfrut',
  'far', 'călcat', 'meduză', 'genunchi', 'peisaj', 'cutie poștală', 'cămașă de noapte',
  'fulgi de ovăz', 'clătită', 'citat', 'scoică', 'periuță',
  'etaj', 'legumă', 'cascadă', 'metru', 'grădinar', 'alfabet', 'colivie',
  'bufet', 'pulpă', 'cercei', 'undita', 'poartă', 'povârniș', 'seră',
  'salopetă', 'gaura cheii', 'abajur', 'cursă de șoareci', 'ziar', 'aer liber',
  'penel', 'pilote', 'mal', 'trotinetă', 'casă în copac',
  'ceas de mână', 'anuar', 'zigzag', 'cuarț', 'labirint', 'sfinx', 'ritm',
  'versuri', 'oxigen',
];

const EN_LABELS = { start: 'Start of', middle: 'Middle of', end: 'End of' } as const;
const RO_LABELS = { start: 'Început de', middle: 'Mijloc de', end: 'Sfârșit de' } as const;

function buildWordplay(
  bases: readonly string[],
  labels: { start: string; middle: string; end: string },
): CrosswordWord[] {
  const seen = new Set<string>();
  const result: CrosswordWord[] = [];
  for (const base of bases) {
    // Multi-word bases can make the answer itself one of the clue's words
    // ("Început de fulgi de ovăz!" -> FULGI), which leaks the answer. Keep
    // hidden-word bases to a single word.
    if (!/^[A-Za-zĂÂÎȘȚăâîșț]+$/.test(base)) {
      continue;
    }
    const folded = normalizeCrosswordLetter(base);
    if (folded.length < 5) {
      continue;
    }
    for (const length of [2, 3, 4, 5]) {
      if (folded.length <= length) {
        continue;
      }
      const middleStart = Math.floor((folded.length - length) / 2);
      const slices: Array<[keyof typeof EN_LABELS, string]> = [
        ['start', folded.slice(0, length)],
        ['middle', folded.slice(middleStart, middleStart + length)],
        ['end', folded.slice(-length)],
      ];
      for (const [kind, answer] of slices) {
        if (seen.has(answer)) {
          continue;
        }
        seen.add(answer);
        result.push({ answer, clue: `${labels[kind]} ${base}!` });
      }
    }
  }
  return result;
}

export const WORDPLAY_EN: readonly CrosswordWord[] = buildWordplay(EN_BASES, EN_LABELS);
export const WORDPLAY_RO: readonly CrosswordWord[] = buildWordplay(RO_BASES, RO_LABELS);
