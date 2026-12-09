/**
 * Numero di righe mostrate quando `--wm-description-max-lines` non è valida o assente. Lo stesso
 * valore è il fallback di `-webkit-line-clamp` in `tab-description.component.scss`: cambiano insieme.
 */
export const DEFAULT_MAX_LINES = 5;

/** Limite della descrizione letto dalle variabili CSS. */
export interface DescriptionClampConfig {
  maxLines: number;
  maxHeight: number | null;
}

/**
 * Legge `--wm-description-max-lines` e `--wm-description-max-height` dallo stile calcolato.
 * `maxLines` è un intero >= 1 (altrimenti il default); `maxHeight` è in px se la variabile è una
 * lunghezza in px > 0, altrimenti `null`.
 */
export function readClampConfig(element: HTMLElement): DescriptionClampConfig {
  const style = getComputedStyle(element);
  const rawLines = style.getPropertyValue('--wm-description-max-lines').trim();
  const rawHeight = style.getPropertyValue('--wm-description-max-height').trim();
  const lines = /^\d+$/.test(rawLines) ? parseInt(rawLines, 10) : NaN;
  const heightMatch = /^(\d+(?:\.\d+)?)px$/.exec(rawHeight);
  const height = heightMatch ? parseFloat(heightMatch[1]) : NaN;
  return {
    maxLines: lines >= 1 ? lines : DEFAULT_MAX_LINES,
    maxHeight: height > 0 ? height : null,
  };
}

/** Estensione verticale di un rettangolo di testo, in px dall'inizio del content box. */
interface LineInterval {
  top: number;
  bottom: number;
}

/**
 * Restituisce i fondi delle righe di testo, in px dall'inizio del content box (sotto il
 * `padding-top`), in ordine crescente. Si ricavano da `Range.getClientRects()` sui nodi di testo
 * (esclusi quelli dentro `<style>` e `<script>`), quindi tengono conto di margini, `<br>` e
 * `line-height` effettiva. Con un elemento non renderizzato (`display: none`, nessun rettangolo)
 * l'elenco è vuoto e `computeClampLines` restituisce 1.
 */
export function getLineBottoms(element: HTMLElement): number[] {
  return groupLineBottoms(collectLineIntervals(element));
}

/**
 * Raccoglie i rettangoli dei nodi di testo di `element`, allargati alla `line-height`, in px
 * dall'inizio del content box.
 */
function collectLineIntervals(element: HTMLElement): LineInterval[] {
  const style = getComputedStyle(element);
  const contentTop =
    element.getBoundingClientRect().top +
    (parseFloat(style.borderTopWidth) || 0) +
    (parseFloat(style.paddingTop) || 0);
  const intervals: LineInterval[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    const tag = parent ? parent.tagName : '';
    if ((node.textContent || '').trim() !== '' && tag !== 'STYLE' && tag !== 'SCRIPT') {
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      // Il rettangolo del testo è l'area del font, più piccola della riga quando la line-height è
      // maggiore: si aggiunge metà dell'interlinea da ogni lato (con `normal` non c'è nulla).
      const lineHeight = parseFloat(getComputedStyle(parent || element).lineHeight);
      for (let i = 0; i < rects.length; i++) {
        if (rects[i].height > 0) {
          const halfLeading = lineHeight > rects[i].height ? (lineHeight - rects[i].height) / 2 : 0;
          intervals.push({
            top: rects[i].top - halfLeading - contentTop,
            bottom: rects[i].bottom + halfLeading - contentTop,
          });
        }
      }
    }
    node = walker.nextNode();
  }
  return intervals;
}

/**
 * Raggruppa gli intervalli per riga e restituisce il fondo di ciascuna. Un intervallo appartiene
 * alla riga corrente se il suo centro verticale cade nella riga (o il centro della riga cade
 * nell'intervallo): non conta la sovrapposizione, perché con `line-height` minore dell'area del
 * font le righe consecutive si sovrappongono. Vale anche con font diversi (`<strong>` più grande,
 * `<sup>`...): il fondo della riga è il massimo del gruppo.
 */
function groupLineBottoms(intervals: LineInterval[]): number[] {
  const sorted = [...intervals].sort((a, b) => a.top - b.top);
  const result: number[] = [];
  let groupTop = 0;
  let groupBottom = 0;
  sorted.forEach((interval, index) => {
    const center = (interval.top + interval.bottom) / 2;
    const groupCenter = (groupTop + groupBottom) / 2;
    const sameLine =
      index > 0 &&
      ((center >= groupTop && center <= groupBottom) ||
        (groupCenter >= interval.top && groupCenter <= interval.bottom));
    if (sameLine) {
      groupTop = Math.min(groupTop, interval.top);
      groupBottom = Math.max(groupBottom, interval.bottom);
      result[result.length - 1] = groupBottom;
    } else {
      groupTop = interval.top;
      groupBottom = interval.bottom;
      result.push(groupBottom);
    }
  });
  return result;
}

/**
 * Calcola quante righe intere mostrare. Senza `maxHeight` sono `maxLines`; altrimenti sono le
 * righe il cui fondo sta dentro `maxHeight`, almeno 1.
 */
export function computeClampLines(element: HTMLElement, config: DescriptionClampConfig): number {
  if (config.maxHeight === null) {
    return config.maxLines;
  }
  const maxHeight = config.maxHeight;
  return Math.max(1, getLineBottoms(element).filter(bottom => bottom <= maxHeight).length);
}
