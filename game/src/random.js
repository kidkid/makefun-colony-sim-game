// Bramblewick Colony — seeded randomness. One clear job: deterministic dice for the
// world generator, colonist names and event draws, so a seed replays the same map.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seed) {
    this.next = mulberry32(seed);
  }
  // float in [0, 1)
  float() { return this.next(); }
  // integer in [min, max]
  int(min, max) { return min + Math.floor(this.next() * (max - min + 1)); }
  // pick one element of an array
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  // chance in [0, 1]
  chance(p) { return this.next() < p; }
  // shuffled copy of an array
  shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}
