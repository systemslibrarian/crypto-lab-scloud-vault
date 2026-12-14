/**
 * Matrix structure, computed rather than drawn.
 *
 * The comparison exhibit shows two public matrices side by side so a reader can
 * SEE what "structured" means:
 *
 *   - Scloud+ (plain LWE): the top-left corner of THIS LAB'S OWN matrix A, read
 *     through `generateMatrixARow`, the same function the KEM's keygen uses.
 *     Every entry is its own draw from the XOF.
 *
 *   - Module-LWE (the ML-KEM shape): a toy k×k grid of polynomials over
 *     R_q = Z_q[X]/(X^n + 1), each written out as the n×n matrix of
 *     "multiply by a". Because X^n = −1 in that ring, each block is NEGACYCLIC:
 *     M[i][j] = a[i−j] when i ≥ j, and −a[n+i−j] (mod q) when the diagonal
 *     wraps. A handful of coefficients fill the whole block.
 *
 * The toy keeps ML-KEM's modulus and ring rule and shrinks n to 8 so the
 * pattern is visible. It samples plain coefficients. ML-KEM itself samples each
 * entry of Â in the NTT domain from the seed and entry indices (FIPS 203), so
 * the toy shows the ring's shape, not ML-KEM's exact sampler.
 */

import { shake128 } from './keccak';
import { generateMatrixARow } from './matrix';
import type { SCloudParams } from './params';

/** ML-KEM's ring (FIPS 203): degree n = 256 over q = 3329. */
export const MLKEM_RING = { n: 256, q: 3329 } as const;
/** ML-KEM-512's module rank (FIPS 203). */
export const MLKEM512_K = 2;

/** The toy module the panel draws: ML-KEM's q and X^n = −1 rule, small n. */
export const TOY_MODULE = { k: 3, n: 8, q: 3329 } as const;

/** Side length of the corner of A the panel shows. Equal to toy k·n. */
export const CROP = TOY_MODULE.k * TOY_MODULE.n;

export interface StructureCell {
  /** Entry value in [0, q). */
  value: number;
  /** Which random draw set this entry. Cells sharing a source share a draw. */
  source: number;
  /** True where a negacyclic block wrapped and the draw appears negated. */
  negated: boolean;
}

/**
 * The n×n matrix of multiplication by a in Z_q[X]/(X^n + 1):
 * (a·s) as a coefficient vector equals M · s.
 */
export function negacyclicMatrix(a: ArrayLike<number>, q: number): number[][] {
  const n = a.length;
  const M: number[][] = [];
  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    for (let j = 0; j < n; j++) {
      row.push(i >= j ? a[i - j] : (q - a[n + i - j]) % q);
    }
    M.push(row);
  }
  return M;
}

/**
 * Sample k×k toy polynomials from a seed. Block (bi, bj) is drawn from
 * SHAKE-128(seed || bi || bj) with the 12-bit, reject-if-≥-q parse that ML-KEM
 * uses, read here as plain coefficients.
 */
export function sampleToyPolys(
  seed: Uint8Array,
  k: number = TOY_MODULE.k,
  n: number = TOY_MODULE.n,
  q: number = TOY_MODULE.q,
): number[][] {
  const polys: number[][] = [];
  for (let bi = 0; bi < k; bi++) {
    for (let bj = 0; bj < k; bj++) {
      const input = new Uint8Array(seed.length + 2);
      input.set(seed);
      input[seed.length] = bi;
      input[seed.length + 1] = bj;
      let len = 3 * n + 168;
      for (;;) {
        const buf = shake128(input, len);
        const coeffs: number[] = [];
        for (let p = 0; p + 2 < buf.length && coeffs.length < n; p += 3) {
          const d1 = buf[p] + 256 * (buf[p + 1] & 0x0f);
          const d2 = (buf[p + 1] >> 4) + 16 * buf[p + 2];
          if (d1 < q) coeffs.push(d1);
          if (d2 < q && coeffs.length < n) coeffs.push(d2);
        }
        if (coeffs.length === n) {
          polys.push(coeffs);
          break;
        }
        len *= 2;
      }
    }
  }
  return polys;
}

/**
 * Expand k×k polynomials (row-major) into the kn×kn integer matrix, keeping for
 * each cell which coefficient set it. Source = (block index)·n + coefficient.
 */
export function expandModule(polys: number[][], k: number, n: number, q: number): StructureCell[][] {
  const grid: StructureCell[][] = [];
  for (let r = 0; r < k * n; r++) {
    const row: StructureCell[] = [];
    for (let c = 0; c < k * n; c++) {
      const bi = Math.floor(r / n);
      const bj = Math.floor(c / n);
      const i = r % n;
      const j = c % n;
      const block = bi * k + bj;
      const t = (((i - j) % n) + n) % n;
      const a = polys[block][t];
      const negated = i < j;
      row.push({ value: negated ? (q - a) % q : a, source: block * n + t, negated });
    }
    grid.push(row);
  }
  return grid;
}

/** The toy module matrix for a seed, as drawn by the panel. */
export function toyModuleGrid(seed: Uint8Array): StructureCell[][] {
  const { k, n, q } = TOY_MODULE;
  return expandModule(sampleToyPolys(seed, k, n, q), k, n, q);
}

/**
 * The top-left size×size corner of the lab's own matrix A for this seed.
 * Source = the entry's flat index in A, so every cell is its own draw.
 */
export function scloudCorner(seed: Uint8Array, params: SCloudParams, size: number = CROP): StructureCell[][] {
  const grid: StructureCell[][] = [];
  for (let i = 0; i < size; i++) {
    const row = generateMatrixARow(seed, i, params);
    const cells: StructureCell[] = [];
    for (let j = 0; j < size; j++) cells.push({ value: row[j], source: i * params.n + j, negated: false });
    grid.push(cells);
  }
  return grid;
}

/** How many cells in the grid came from the same draw as `source`. */
export function sharingCount(grid: StructureCell[][], source: number): number {
  let count = 0;
  for (const row of grid) for (const cell of row) if (cell.source === source) count++;
  return count;
}

/** Shade by distance from zero mod q, so a and −a look alike. 0 → 0, q/2 → 1. */
export function magnitude(value: number, q: number): number {
  const c = value > q / 2 ? value - q : value;
  return Math.abs(c) / (q / 2);
}

/** The counts the panel prints, derived from parameters rather than typed. */
export function structureCounts(params: SCloudParams) {
  const mlkemDim = MLKEM512_K * MLKEM_RING.n;
  return {
    scloudDim: params.n,
    scloudDraws: params.n * params.n,
    mlkemDim,
    mlkemEntries: mlkemDim * mlkemDim,
    mlkemDraws: MLKEM512_K * MLKEM512_K * MLKEM_RING.n,
    toyEntries: CROP * CROP,
    toyDraws: TOY_MODULE.k * TOY_MODULE.k * TOY_MODULE.n,
  };
}
