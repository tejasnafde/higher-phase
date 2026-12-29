// `flat` of tests/bench/kernel.ts, line for line.
typedef int i32;
#ifdef __wasm__
#define OUT __attribute__((export_name("owed")))
#else
#define OUT
#endif
#define MIN(a, b) ((a) < (b) ? (a) : (b))
typedef struct { i32 *shifts, *row_at, *rel_at, *edge_row, *edge_rel, *given, *by_row, *seen, stamp; } W;

static i32 place(W *w, i32 i, i32 want) {
  i32 left = want;
  for (i32 p = w->row_at[i]; p < w->row_at[i + 1] && left > 0; p++) {
    i32 e = w->by_row[p], k = w->edge_rel[e];
    if (w->seen[k] == w->stamp) continue;
    w->seen[k] = w->stamp;
    i32 got = MIN(left, w->shifts[k]);
    w->shifts[k] -= got;
    for (i32 f = w->rel_at[k]; f < w->rel_at[k + 1] && got < left; f++) {
      i32 j = w->edge_row[f];
      if (j == i || w->given[f] == 0) continue;
      i32 moved = place(w, j, MIN(left - got, w->given[f]));
      w->given[f] -= moved;
      got += moved;
    }
    w->given[e] += got;
    left -= got;
  }
  return want - left;
}
static i32 take(W *w, i32 i, i32 want) {
  i32 left = want;
  for (i32 got = left; left > 0 && got > 0; left -= got) { w->stamp++; got = place(w, i, left); }
  return left;
}
OUT void owed(i32 *m, unsigned long len) {
  (void)len;
  i32 R = m[0], K = m[1], G = m[2], room = m[3], M = m[4], E = m[5];
  i32 *answer = m + m[6], *key = m + 8, *def = key + R, *now = def + R, *from = now + R, *till = from + G;
  i32 *rel_key = till + G, *shifts = rel_key + K, *list = shifts + K, *member = list + K + 1;
  i32 *row_at = member + M, *rel_at = row_at + R + 1, *edge_row = rel_at + K + 1, *edge_rel = edge_row + E, *given = edge_rel + E, *by_row = given + E, *seen = by_row + E;
  for (i32 *p = row_at; p < answer; p++) *p = 0;
  i32 n = 0;
  for (i32 k = 0; k < K; k++) {
    i32 first = n;
    rel_at[k] = n;
    for (i32 p = list[k]; p < list[k + 1]; p++) {
      i32 g = member[p];
      for (i32 i = from[g]; i < till[g]; i++) {
        if (key[i] != rel_key[k]) continue;
        i32 q = n;
        while (q > first && edge_row[q - 1] > i) { edge_row[q] = edge_row[q - 1]; q--; }
        if (q > first && edge_row[q - 1] == i) { for (; q < n; q++) edge_row[q] = edge_row[q + 1]; continue; }
        edge_row[q] = i;
        n++;
      }
    }
    for (i32 e = first; e < n; e++) { edge_rel[e] = k; row_at[edge_row[e] + 1]++; }
  }
  rel_at[K] = n;
  for (i32 i = 0; i < R; i++) row_at[i + 1] += row_at[i];
  for (i32 e = 0; e < n; e++) { i32 i = edge_row[e]; by_row[row_at[i]] = e; row_at[i]++; }
  for (i32 i = R; i > 0; i--) row_at[i] = row_at[i - 1];
  row_at[0] = 0;
  W w = {shifts, row_at, rel_at, edge_row, edge_rel, given, by_row, seen, 0};
  for (i32 i = 0; i < R; i++) { i32 want = def[i] - now[i]; answer[i] = take(&w, i, want > 0 ? want : 0); }
  if (room) for (i32 i = 0; i < R; i++) answer[i] = now[i] - take(&w, i, now[i]);
}
