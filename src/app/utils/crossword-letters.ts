const DIACRITIC_TO_BASE: Record<string, string> = {
  Ă: 'A',
  Â: 'A',
  Î: 'I',
  Ș: 'S',
  Ț: 'T',
  ă: 'A',
  â: 'A',
  î: 'I',
  ș: 'S',
  ț: 'T',
};

/**
 * Crosswords use A-Z cells only. Romanian diacritics are folded to their base
 * letter so crossings, the letter tray and typed input all agree: Ă/Â -> A,
 * Î -> I, Ș -> S, Ț -> T.
 */
export function normalizeCrosswordLetter(letter: string): string {
  return letter
    .replace(/[ĂÂÎȘȚăâîșț]/g, (character) => DIACRITIC_TO_BASE[character] ?? character)
    .toLocaleUpperCase();
}

export function normalizeCrosswordAnswer(answer: string): string {
  return normalizeCrosswordLetter(answer);
}
