import { describe, expect, it } from 'vitest';
import { generateMatrixA } from '../src/crypto/matrix';
import { SCLOUD_128 } from '../src/crypto/params';
import {
  CROP,
  TOY_MODULE,
  expandModule,
  negacyclicMatrix,
  sampleToyPolys,
  scloudCorner,
  sharingCount,
  structureCounts,
  toyModuleGrid,
  type StructureCell,
} from '../src/crypto/structure';

/**
 * The structure panel's claims, checked against the mathematics rather than
 * against the panel's own code.
 *
 * Every reference routine here is written in this file. The negacyclic product
 * is computed by schoolbook polynomial multiplication with the reduction
 * X^n = −1 applied term by term; nothing is imported from the panel to compute
 * an expected value. The last block runs each check against a deliberately
 * broken implementation and asserts the check FAILS, so a green run means the
 * check can see the mechanism and not just a flag.
 */

// ── independent reference arithmetic ────────────────────────────────────────

/** a·s in Z_q[X]/(X^n + 1), by schoolbook multiplication. */
function polyMulNegacyclic(a: number[], s: number[], q: number): number[] {
  const n = a.length;
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const k = i + j;
      const term = a[i] * s[j];
      if (k < n) out[k] += term;
      else out[k - n] -= term; // X^n = −1
    }
  }
  return out.map((v) => ((v % q) + q) % q);
}

function matVec(M: number[][], v: number[], q: number): number[] {
  return M.map((row) => (row.reduce((acc, m, j) => acc + m * v[j], 0) % q + q) % q);
}

function seeded(tag: number): Uint8Array {
  const s = new Uint8Array(32);
  for (let i = 0; i < 32; i++) s[i] = (tag * 31 + i * 7) & 0xff;
  return s;
}

function randomPoly(n: number, q: number, salt: number): number[] {
  // Deterministic, spread across [0, q): no Math.random, so a failure reproduces.
  return Array.from({ length: n }, (_, i) => (i * 2654435761 + salt * 40503) % q);
}

const values = (g: StructureCell[][]): number[][] => g.map((row) => row.map((c) => c.value));

// ── checks, written once so the mutation block can reuse them ───────────────

function negacyclicHolds(mk: (a: number[], q: number) => number[][], n: number, q: number): boolean {
  for (let salt = 1; salt <= 6; salt++) {
    const a = randomPoly(n, q, salt);
    const s = randomPoly(n, q, salt + 100);
    const got = matVec(mk(a, q), s, q);
    const want = polyMulNegacyclic(a, s, q);
    if (got.some((v, i) => v !== want[i])) return false;
  }
  return true;
}

function cornerMatchesKem(corner: StructureCell[][], seed: Uint8Array): boolean {
  const A = generateMatrixA(seed, SCLOUD_128);
  for (let i = 0; i < CROP; i++) for (let j = 0; j < CROP; j++) {
    if (corner[i][j].value !== A[i][j]) return false;
  }
  return true;
}

// ── a) the negacyclic rule ──────────────────────────────────────────────────

describe('negacyclic block = multiplication in Z_q[X]/(X^n + 1)', () => {
  it('matches schoolbook a·s for the toy (n = 8) and for ML-KEM\'s ring (n = 256, q = 3329)', () => {
    expect(negacyclicHolds(negacyclicMatrix, 8, 3329)).toBe(true);
    expect(negacyclicHolds(negacyclicMatrix, 256, 3329)).toBe(true);
  });

  it('X · X^(n−1) = X^n = −1, so the product is [q−1, 0, …, 0]', () => {
    for (const n of [8, 256]) {
      const q = 3329;
      const a = new Array<number>(n).fill(0); a[1] = 1;      // X
      const s = new Array<number>(n).fill(0); s[n - 1] = 1;  // X^(n−1)
      const want = new Array<number>(n).fill(0); want[0] = q - 1;
      expect(matVec(negacyclicMatrix(a, q), s, q)).toEqual(want);
    }
  });

  it('the expanded module matrix times a module vector equals Σ_j a_ij·s_j, block by block', () => {
    const { k, n, q } = TOY_MODULE;
    const polys = sampleToyPolys(seeded(3));
    const s = Array.from({ length: k }, (_, j) => randomPoly(n, q, 50 + j));
    const got = matVec(values(expandModule(polys, k, n, q)), s.flat(), q);
    const want: number[] = [];
    for (let bi = 0; bi < k; bi++) {
      const acc = new Array<number>(n).fill(0);
      for (let bj = 0; bj < k; bj++) {
        polyMulNegacyclic(polys[bi * k + bj], s[bj], q).forEach((v, t) => { acc[t] = (acc[t] + v) % q; });
      }
      want.push(...acc);
    }
    expect(got).toEqual(want);
  });
});

// ── b) the left matrix is the KEM's own A ───────────────────────────────────

describe('the Scloud+ corner is the KEM\'s own matrix A', () => {
  it('every drawn cell equals generateMatrixA(seed)[i][j] for the same seed', () => {
    for (const tag of [1, 2]) {
      const seed = seeded(tag);
      expect(cornerMatchesKem(scloudCorner(seed, SCLOUD_128), seed)).toBe(true);
    }
  });

  it('is deterministic in the seed, and a different seed gives a different corner', () => {
    expect(values(scloudCorner(seeded(4), SCLOUD_128))).toEqual(values(scloudCorner(seeded(4), SCLOUD_128)));
    expect(values(scloudCorner(seeded(4), SCLOUD_128))).not.toEqual(values(scloudCorner(seeded(5), SCLOUD_128)));
    expect(values(toyModuleGrid(seeded(4)))).toEqual(values(toyModuleGrid(seeded(4))));
    expect(values(toyModuleGrid(seeded(4)))).not.toEqual(values(toyModuleGrid(seeded(5))));
  });
});

// ── c) who shares a random number ───────────────────────────────────────────

describe('sharing: one draw per cell on the left, n cells per draw on the right', () => {
  it('every Scloud+ cell is its own draw', () => {
    const g = scloudCorner(seeded(6), SCLOUD_128);
    expect(new Set(g.flat().map((c) => c.source)).size).toBe(CROP * CROP);
    for (const c of g.flat()) expect(sharingCount(g, c.source)).toBe(1);
  });

  it('every toy draw fills exactly n cells, all in one block, negated exactly where the diagonal wraps', () => {
    const { k, n } = TOY_MODULE;
    const g = toyModuleGrid(seeded(7));
    const bySource = new Map<number, Array<[number, number]>>();
    g.forEach((row, r) => row.forEach((cell, c) => {
      if (!bySource.has(cell.source)) bySource.set(cell.source, []);
      bySource.get(cell.source)!.push([r, c]);
    }));
    expect(bySource.size).toBe(k * k * n); // 72 draws
    for (const [source, cells] of bySource) {
      expect(cells.length).toBe(n);
      expect(sharingCount(g, source)).toBe(n);
      const blocks = new Set(cells.map(([r, c]) => `${Math.floor(r / n)},${Math.floor(c / n)}`));
      expect(blocks.size).toBe(1);
    }
    g.forEach((row, r) => row.forEach((cell, c) => expect(cell.negated).toBe(r % n < c % n)));
  });

  it('the toy coefficients are reduced mod q', () => {
    for (const p of sampleToyPolys(seeded(8))) for (const v of p) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(TOY_MODULE.q);
    }
  });
});

// ── d) the counts the panel prints ──────────────────────────────────────────

describe('printed counts come from the parameters', () => {
  it('Scloud+-128 is 600 × 600 (paper Table 2) = 360,000 independent entries', () => {
    // Expected values written from the SSR 2024 paper, not read back from params.
    expect(SCLOUD_128.specMN).toEqual([600, 600]);
    expect(SCLOUD_128.n).toBe(600); // the KEM's A is the drawn one
    expect(structureCounts(SCLOUD_128).scloudDraws).toBe(360_000);
  });

  it('ML-KEM-512 (FIPS 203: k = 2, n = 256) is a 512 × 512 matrix from 1,024 coefficients', () => {
    const c = structureCounts(SCLOUD_128);
    expect(c.mlkemDim).toBe(512);
    expect(c.mlkemEntries).toBe(262_144);
    expect(c.mlkemDraws).toBe(1_024);
  });

  it('the toy is 24 × 24 = 576 entries from 3 × 3 × 8 = 72 coefficients', () => {
    const c = structureCounts(SCLOUD_128);
    expect(CROP).toBe(24);
    expect(c.toyEntries).toBe(576);
    expect(c.toyDraws).toBe(72);
  });
});

// ── e) mutations: each check must catch a broken mechanism ──────────────────

describe('mutations are caught', () => {
  it('dropping the wrap sign flip (a cyclic, not negacyclic, block) fails the product check', () => {
    const cyclic = (a: number[], _q: number): number[][] =>
      a.map((_, i) => a.map((__, j) => a[(i - j + a.length) % a.length]));
    expect(negacyclicHolds(cyclic, 8, 3329)).toBe(false);
  });

  it('a circulant built from row 0 in place of the KEM\'s A fails the fidelity check', () => {
    const seed = seeded(9);
    const real = scloudCorner(seed, SCLOUD_128);
    const fake = real.map((_, i) => real[0].map((__, j) => real[0][(j - i + CROP) % CROP]));
    expect(cornerMatchesKem(fake, seed)).toBe(false);
  });

  it('a hardcoded share count of 1 on the module side contradicts the counted value', () => {
    const g = toyModuleGrid(seeded(10));
    const hardcoded = (): number => 1;
    expect(hardcoded()).not.toBe(sharingCount(g, g[0][0].source));
  });
});
