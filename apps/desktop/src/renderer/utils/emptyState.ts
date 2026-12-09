// An empty state: a small picture drawn in code and one line of text, in place of a bare sentence.
import { ARTS, ART_PALETTE, type ArtName } from './arts';
import { pixelArt } from './pixelArt';

/** Fills `host` with the picture and the text. Safe to call again on every relabel. */
export function fillEmpty(host: HTMLElement, art: ArtName, text: string): void {
  host.classList.add('empty-state');
  const line = document.createElement('span');
  line.className = 'empty-text';
  line.textContent = text;
  host.replaceChildren(pixelArt(ARTS[art], ART_PALETTE, 4), line);
}
