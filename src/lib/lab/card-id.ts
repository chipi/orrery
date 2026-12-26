/** The suffix of a card's field ids: none for the first card of its formula on the page, its place
 *  for a repeat (Get to Mars has two porkchops), so no two fields share an id. */
export function cardIdSuffix(cells: readonly { formulaId: string }[], i: number): string {
  return cells.slice(0, i).some((c) => c.formulaId === cells[i].formulaId) ? `-${i + 1}` : '';
}
