/* Seeded RNG (mulberry32) — dùng chung cho engine đua và decor.
   Cùng seed → cùng chuỗi random → nhiều client chạy race giống hệt nhau
   (nền tảng cho multiplayer deterministic sim ở Phase B). */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed ngẫu nhiên 32-bit — server sẽ phát seed này cho cả phòng. */
export function randomSeed(): number {
  return (Math.random() * 0xffffffff) >>> 0;
}
