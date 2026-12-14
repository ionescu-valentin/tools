export const crosswordsRo: Record<
  keyof typeof import('../en/crosswords').crosswordsEn,
  string
> = {
  'crosswords.appLabel': 'Cuvinte încrucișate',

  'crosswords.menu.eyebrow': 'CUVINTE ÎNCRUCIȘATE',
  'crosswords.menu.title': 'Un puzzle liniștit.',
  'crosswords.menu.tagline':
    'Indiciile stau în grilă. Completează cuvintele înainte să se termine timpul.',
  'crosswords.menu.grid': 'Grilă',
  'crosswords.menu.difficulty': 'Dificultate',
  'crosswords.menu.start': 'Începe puzzle-ul',
  'crosswords.menu.languageNote':
    'Cuvinte în {language}. Folosește comutatorul de limbă din antetul paginii pentru a-l schimba.',
  'crosswords.menu.howItWorks': 'Cum funcționează',
  'crosswords.menu.howTap':
    'Atinge un indiciu sau o literă pentru a alege un cuvânt, apoi scrie.',
  'crosswords.menu.howNothingMarked':
    'Nimic nu este marcat până când apeși Verifică răspunsurile.',
  'crosswords.menu.howCheckColors':
    'Verifică răspunsurile colorează cuvintele complete în verde sau roșu.',
  'crosswords.menu.howHints': 'Trei indicii pot dezvălui o literă când ești blocat.',
  'crosswords.menu.howFinish':
    'Termină fiecare cuvânt corect înainte ca cronometrul să ajungă la zero.',

  'crosswords.level.easy': 'Ușor',
  'crosswords.level.medium': 'Mediu',
  'crosswords.level.hard': 'Greu',
  'crosswords.level.easyDetail': '9 × 9 · până la 20 de cuvinte · 6 min',
  'crosswords.level.mediumDetail': '11 × 11 · până la 32 de cuvinte · 5 min',
  'crosswords.level.hardDetail': '13 × 13 · până la 40 de cuvinte · 4 min',

  'crosswords.game.time': 'Timp',
  'crosswords.game.correct': 'Corecte',
  'crosswords.game.pause': 'Pauză',
  'crosswords.game.resume': 'Continuă',
  'crosswords.game.clue': 'Indiciu',
  'crosswords.game.cluePrompt': 'Atinge un indiciu sau o literă pentru a începe.',
  'crosswords.game.checkAnswers': 'Verifică răspunsurile',
  'crosswords.game.feedback': '{count} din {total} corecte.',
  'crosswords.game.feedbackHint': 'Verifică cuvintele roșii sau completează spațiile.',
  'crosswords.game.hint': 'Indiciu · {count}',
  'crosswords.game.keyboard': 'Tastatură',
  'crosswords.game.puzzleLetters': 'Literele puzzle-ului',
  'crosswords.game.onScreenKeyboard': 'Tastatură pe ecran',
  'crosswords.game.typeLetter': 'Tastează {letter}',
  'crosswords.game.delete': 'Șterge',
  'crosswords.game.deleteLetter': 'Șterge litera',
  'crosswords.game.lettersInPuzzle': 'Literele din acest puzzle',
  'crosswords.game.keyboardHint':
    'Poți folosi și tastatura. Fă pauză cu bara de spațiu.',
  'crosswords.game.completed': 'FINALIZAT',
  'crosswords.game.timeUp': 'TIMP EXPIRAT',
  'crosswords.game.completeTitle': 'Puzzle finalizat.',
  'crosswords.game.timeUpTitle': 'Timpul a expirat.',
  'crosswords.game.resultCopy':
    '{solved} din {total} cuvinte rezolvate în {time}, cu {hints} indicii.',
  'crosswords.game.playAgain': 'Joacă din nou',
  'crosswords.game.newPuzzle': 'Puzzle nou',

  'crosswords.board.cell': 'Rândul {row}, coloana {column}, {letter}',
  'crosswords.board.empty': 'gol',
  'crosswords.board.clueAria': 'Indiciu: {clue}',
};
