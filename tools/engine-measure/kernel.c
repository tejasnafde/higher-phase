// Throwaway: freight, works and worth of kernel.ts, rule for rule, to see what a compiled core would give. Same answers wanted.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
typedef int32_t I; typedef int64_t L;
static I N, G, W, R, E, *first, *to, *via, *cost, *room0, *spare0, *want0, *rec, *stand, *stock0;
static I dist[2000], from[2000], by[2000]; static L heap[20000]; static int n;
static void push(L k) { int i = n++; while (i > 0) { int p = (i - 1) >> 1; if (heap[p] <= k) break; heap[i] = heap[p]; i = p; } heap[i] = k; }
static L freight(I *spare, I *want, I *room) {
  L moved = 0;
  for (I g = 0; g < G; g++) for (int pass = 0; pass < 24; pass++) {
    n = 0; int did = 0;
    for (I i = 0; i < N; i++) { from[i] = -1; if (spare[i * G + g] > 0) { dist[i] = 0; push(i); } else dist[i] = 2000000000; }
    while (n > 0) {
      L top = heap[0], last = heap[--n]; int i = 0;
      for (;;) { int c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heap[c + 1] < heap[c]) c++; if (heap[c] >= last) break; heap[i] = heap[c]; i = c; } heap[i] = last;
      I d = (I)(top / 1024), u = (I)(top % 1024); if (d > dist[u]) continue;
      I w = want[u * G + g];
      if (w > 0) { I can = w, v = u; while (from[v] >= 0) { if (room[by[v]] < can) can = room[by[v]]; v = from[v]; } if (spare[v * G + g] < can) can = spare[v * G + g];
        if (can > 0) { spare[v * G + g] -= can; want[u * G + g] -= can; for (I x = u; from[x] >= 0; x = from[x]) room[by[x]] -= can; moved += can; did++; } }
      for (I k = first[u]; k < first[u + 1]; k++) { I e = via[k]; if (room[e] <= 0) continue; I x = to[k], nd = d + cost[e >> 1]; if (nd < dist[x]) { dist[x] = nd; from[x] = u; by[x] = e; push((L)nd * 1024 + x); } }
    }
    if (!did) break;
  }
  return moved;
}
static I ran[20000];
static L works(I *stock) { L sum = 0; for (I r = 0; r < R; r++) { I need[64] = {0}, *s = stock + r * G, *st = stand + r * W;
  for (I w = 0; w < W; w++) for (I k = 0; k < 4; k++) need[rec[w * 10 + k]] += st[w] * rec[w * 10 + 4 + k];
  for (I w = 0; w < W; w++) { L m = 1000; for (I k = 0; k < 4; k++) { I g = rec[w * 10 + k]; if (need[g] > 0) { L q = (L)s[g] * 1000 / need[g]; if (q < m) m = q; } } ran[r * W + w] = (I)m; }
  for (I w = 0; w < W; w++) { I q = (I)((L)st[w] * ran[r * W + w] / 1000); for (I k = 0; k < 4; k++) s[rec[w * 10 + k]] -= q * rec[w * 10 + 4 + k]; sum += q; }
  for (I w = 0; w < W; w++) s[rec[w * 10 + 8]] += (I)((L)st[w] * ran[r * W + w] / 1000) * rec[w * 10 + 9]; } return sum; }
static L worth(I *stock) { static I v[20000], best[20000]; for (I i = 0; i < N * G; i++) v[i] = 100;
  for (int s = 0; s < 6; s++) { memset(best, 0, sizeof best);
    for (I r = 0; r < R; r++) for (I w = 0; w < W; w++) { L out = (L)v[r * G + rec[w * 10 + 8]] * rec[w * 10 + 9]; for (I k = 0; k < 4; k++) { I g = rec[w * 10 + k]; L x = out / (rec[w * 10 + 4 + k] * 4); if (stock[r * G + g] < 300000 && x > best[r * G + g]) best[r * G + g] = (I)(x < 100000 ? x : 100000); } }
    for (I u = 0; u < N; u++) for (I k = first[u]; k < first[u + 1]; k++) { I x = to[k], c = cost[via[k] >> 1]; for (I g = 0; g < G; g++) { I y = v[x * G + g] - c * 4; if (y > best[u * G + g]) best[u * G + g] = y; } }
    for (I i = 0; i < N * G; i++) v[i] = (v[i] + best[i]) >> 1; }
  L t = 0; for (I i = 0; i < N * G; i++) t += v[i]; return t; }
static int cmp(const void *a, const void *b) { double x = *(double *)a, y = *(double *)b; return (x > y) - (x < y); }
static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
int main(int c, char **a) {
  (void)c; FILE *f = fopen(a[1], "rb"); I h[5]; fread(h, 4, 5, f); N = h[0]; G = h[1]; W = h[2]; R = h[3]; E = h[4];
  I len[] = {N + 1, E * 2, E * 2, E, E * 2, N * G, N * G, W * 10, R * W, R * G}, **p[] = {&first, &to, &via, &cost, &room0, &spare0, &want0, &rec, &stand, &stock0};
  for (int i = 0; i < 10; i++) { *p[i] = malloc(4 * len[i]); fread(*p[i], 4, len[i], f); }
  I *s = malloc(4 * N * G), *w = malloc(4 * N * G), *r = malloc(8 * E); const char *name[] = {"freight", "works", "worth"};
  for (int j = 0; j < 3; j++) { double t[61]; L x = 0; for (int i = 0; i < 61; i++) { memcpy(s, j ? stock0 : spare0, 4 * (j ? R : N) * G); memcpy(w, want0, 4 * N * G); memcpy(r, room0, 8 * E); double b = now(); x = j == 0 ? freight(s, w, r) : j == 1 ? works(s) : worth(s); t[i] = now() - b; } qsort(t, 61, 8, cmp); printf("C %-10s median %8.3f worst %7.2f ms = %lld\n", name[j], t[30], t[60], (long long)x); }
}
