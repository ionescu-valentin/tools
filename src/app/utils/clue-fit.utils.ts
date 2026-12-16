/**
 * Shrinks a clue label until its wrapped text fits inside the clue square.
 * Returns the largest font size that fits (never larger than preferredSize).
 */
export function fitClueText(
  text: HTMLElement,
  block: HTMLElement,
  preferredSize: number,
  minSize = 1.2,
): number {
  const blockStyle = getComputedStyle(block);
  const availableWidth =
    block.clientWidth -
    parseFloat(blockStyle.paddingLeft) -
    parseFloat(blockStyle.paddingRight);
  const availableHeight =
    block.clientHeight -
    parseFloat(blockStyle.paddingTop) -
    parseFloat(blockStyle.paddingBottom);

  const setSize = (size: number): void => {
    text.style.fontSize = `${size}px`;
  };

  if (availableWidth <= 0 || availableHeight <= 0) {
    setSize(preferredSize);
    return preferredSize;
  }

  const range = document.createRange();
  range.selectNodeContents(text);

  const fitsAt = (size: number): boolean => {
    setSize(size);
    const textHeight = text.getBoundingClientRect().height;
    const textWidth = range.getBoundingClientRect().width;
    return textHeight <= availableHeight + 0.25 && textWidth <= availableWidth + 0.15;
  };

  if (fitsAt(preferredSize)) {
    setSize(preferredSize);
    return preferredSize;
  }

  if (!fitsAt(minSize)) {
    setSize(minSize);
    return minSize;
  }

  let low = minSize;
  let high = preferredSize;
  for (let step = 0; step < 12; step += 1) {
    const mid = (low + high) / 2;
    if (fitsAt(mid)) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const fitted = Math.floor(low * 100) / 100;
  setSize(fitted);
  return fitted;
}
