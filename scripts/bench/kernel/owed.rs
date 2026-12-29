// `flat` of tests/bench/kernel.ts, line for line, in Rust that checks every index.
#![cfg_attr(target_arch = "wasm32", no_std)]
#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

struct Work<'a> { shifts: &'a mut [i32], row_at: &'a [i32], rel_at: &'a [i32], edge_row: &'a [i32], edge_rel: &'a [i32], given: &'a mut [i32], by_row: &'a [i32], seen: &'a mut [i32], stamp: i32 }

fn place(w: &mut Work, i: usize, want: i32) -> i32 {
    let mut left = want;
    let mut p = w.row_at[i] as usize;
    while p < w.row_at[i + 1] as usize && left > 0 {
        let e = w.by_row[p] as usize;
        p += 1;
        let k = w.edge_rel[e] as usize;
        if w.seen[k] == w.stamp { continue; }
        w.seen[k] = w.stamp;
        let mut got = left.min(w.shifts[k]);
        w.shifts[k] -= got;
        let mut f = w.rel_at[k] as usize;
        while f < w.rel_at[k + 1] as usize && got < left {
            let j = w.edge_row[f] as usize;
            if j != i && w.given[f] != 0 {
                let moved = place(w, j, (left - got).min(w.given[f]));
                w.given[f] -= moved;
                got += moved;
            }
            f += 1;
        }
        w.given[e] += got;
        left -= got;
    }
    want - left
}
fn take(w: &mut Work, i: usize, want: i32) -> i32 {
    let mut left = want;
    let mut got = left;
    while left > 0 && got > 0 { w.stamp += 1; got = place(w, i, left); left -= got; }
    left
}
fn cut<'a>(rest: &mut &'a mut [i32], n: usize) -> &'a mut [i32] {
    let (a, b) = core::mem::take(rest).split_at_mut(n);
    *rest = b;
    a
}
pub fn solve(m: &mut [i32]) {
    let (head, mut rest) = m.split_at_mut(8);
    let [r, k, g, room, mm, e] = [head[0] as usize, head[1] as usize, head[2] as usize, head[3], head[4] as usize, head[5] as usize];
    let key = cut(&mut rest, r); let def = cut(&mut rest, r); let now = cut(&mut rest, r);
    let from = cut(&mut rest, g); let till = cut(&mut rest, g);
    let rel_key = cut(&mut rest, k); let shifts = cut(&mut rest, k); let list = cut(&mut rest, k + 1); let member = cut(&mut rest, mm);
    let row_at = cut(&mut rest, r + 1); let rel_at = cut(&mut rest, k + 1);
    let edge_row = cut(&mut rest, e); let edge_rel = cut(&mut rest, e); let given = cut(&mut rest, e); let by_row = cut(&mut rest, e);
    let seen = cut(&mut rest, k); let answer = cut(&mut rest, r);
    for part in [&mut *row_at, &mut *rel_at, &mut *edge_row, &mut *edge_rel, &mut *given, &mut *by_row, &mut *seen] { part.fill(0); }
    let mut n = 0usize;
    for k in 0..k {
        let first = n;
        rel_at[k] = n as i32;
        for p in list[k] as usize..list[k + 1] as usize {
            let g = member[p] as usize;
            for i in from[g]..till[g] {
                if key[i as usize] != rel_key[k] { continue; }
                let mut q = n;
                while q > first && edge_row[q - 1] > i { edge_row[q] = edge_row[q - 1]; q -= 1; }
                if q > first && edge_row[q - 1] == i { while q < n { edge_row[q] = edge_row[q + 1]; q += 1; } continue; }
                edge_row[q] = i;
                n += 1;
            }
        }
        for e in first..n { edge_rel[e] = k as i32; row_at[edge_row[e] as usize + 1] += 1; }
    }
    rel_at[k] = n as i32;
    for i in 0..r { row_at[i + 1] += row_at[i]; }
    for e in 0..n { let i = edge_row[e] as usize; by_row[row_at[i] as usize] = e as i32; row_at[i] += 1; }
    for i in (1..=r).rev() { row_at[i] = row_at[i - 1]; }
    row_at[0] = 0;
    let mut w = Work { shifts, row_at, rel_at, edge_row, edge_rel, given, by_row, seen, stamp: 0 };
    for i in 0..r { answer[i] = take(&mut w, i, (def[i] - now[i]).max(0)); }
    if room != 0 { for i in 0..r { answer[i] = now[i] - take(&mut w, i, now[i]); } }
}

/// # Safety
/// The caller owns `len` whole numbers from `m` on.
#[no_mangle]
pub unsafe extern "C" fn owed(m: *mut i32, len: usize) { solve(core::slice::from_raw_parts_mut(m, len)) }

// As a program: every question in the file, 30 times over; prints the milliseconds of each pass, and a sum of the answers.
#[cfg(not(target_arch = "wasm32"))]
fn main() {
    let bytes = std::fs::read(std::env::args().nth(1).unwrap()).unwrap();
    let all: Vec<i32> = bytes.chunks_exact(4).map(|b| i32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect();
    let mut m = vec![0i32; 1 << 22];
    for _ in 0..30 {
        let (mut at, mut spent, mut sum) = (0usize, 0u128, 0i64);
        while at < all.len() {
            let n = all[at] as usize;
            m[..n].copy_from_slice(&all[at + 1..at + 1 + n]);
            at += 1 + n;
            let t = std::time::Instant::now();
            solve(&mut m);
            spent += t.elapsed().as_nanos();
            let from = m[6] as usize;
            for (i, x) in m[from..from + m[0] as usize].iter().enumerate() { sum += *x as i64 * (i as i64 % 97 + 1); }
        }
        println!("{} {}", spent as f64 / 1e6, sum);
    }
}
