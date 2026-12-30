/** One photo's place in its row: its part of the row's width, and how many gaps that row has. */
export type RowPlace = { share: number; gaps: number };

/**
 * Justified rows: every photo keeps its own shape and every row fills the width. The breaks are chosen from the
 * photo shapes (width / height) so the rows come out about equally high and no photo ends up alone on a row it
 * could share. Worked out up front, not measured in the browser, so the rows are right on the first paint.
 *
 * `target` is the width / height of a good row; a row of several photos never gets flatter than `max`.
 */
export function photoRows(ratios: number[], { target, max }: { target: number; max: number }): RowPlace[] {
  const n = ratios.length;
  // cost[i]: the best way to break up the first i photos; start[i]: where the last of those rows begins
  const cost = [0, ...Array<number>(n).fill(Infinity)];
  const start = Array<number>(n + 1).fill(0);
  for (let end = 1; end <= n; end++) {
    let row = 0;
    for (let first = end - 1; first >= 0; first--) {
      row += ratios[first];
      if (first < end - 1 && row > max) break;
      const c = cost[first] + Math.log(row / target) ** 2;
      if (c < cost[end]) {
        cost[end] = c;
        start[end] = first;
      }
    }
  }

  const places = Array<RowPlace>(n);
  for (let end = n; end > 0; end = start[end]) {
    const row = ratios.slice(start[end], end);
    const width = row.reduce((sum, r) => sum + r, 0);
    row.forEach((r, i) => (places[start[end] + i] = { share: r / width, gaps: row.length - 1 }));
  }
  return places;
}
