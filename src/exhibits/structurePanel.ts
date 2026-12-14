/**
 * Structure panel: two public matrices, computed in the browser.
 *
 * Left is the top-left corner of this lab's own Scloud+-128 matrix A (read with
 * the KEM's `generateMatrixARow`). Right is a toy module-LWE matrix over
 * Z_3329[X]/(X^8 + 1), expanded block by block with the negacyclic rule. Picking
 * a cell outlines every cell set by the same random number, so the difference
 * between "every entry is its own draw" and "a few draws fill the matrix" is
 * something the reader finds, not something the page asserts.
 *
 * The readout's share count and coefficient position are computed from the grid
 * on every selection. Nothing in it is a canned sentence per side.
 */

import { SCLOUD_128 } from '../crypto/params';
import { bytesToHex, randomBytes } from '../crypto/utils';
import {
  CROP,
  TOY_MODULE,
  magnitude,
  scloudCorner,
  sharingCount,
  structureCounts,
  toyModuleGrid,
  type StructureCell,
} from '../crypto/structure';

type Side = 'scloud' | 'module';
interface Pos { r: number; c: number; }

const CELL = 11; // CSS px per cell; the canvas scales down on narrow screens

export function renderStructurePanel(container: HTMLElement): void {
  const params = SCLOUD_128;
  const counts = structureCounts(params);
  const fmt = (x: number): string => x.toLocaleString('en-US');
  const { k, n, q } = TOY_MODULE;

  container.innerHTML = `
    <p>Both matrices below are computed in your browser. Point at a cell, tap it, or focus a
       matrix and use the arrow keys. The outline marks every cell that the <em>same random
       number</em> sets.</p>
    <div class="lattice-compare">
      <div class="lattice-card structure-card">
        <h4><span class="structure-name scloud">Scloud+</span> · plain LWE</h4>
        <p class="lattice-note">The top-left ${CROP}×${CROP} corner of this lab's own Scloud+-128 matrix A.</p>
        <div class="structure-canvas" id="structure-scloud" role="group" tabindex="0"
             aria-label="Scloud+ matrix corner, ${CROP} by ${CROP} cells. Arrow keys move between cells."
             aria-describedby="structure-readout">
          <canvas aria-hidden="true"></canvas>
        </div>
        <p class="structure-count" id="structure-count-scloud">This corner: ${fmt(CROP * CROP)} entries from
           ${fmt(CROP * CROP)} random numbers. The full matrix: ${counts.scloudDim} × ${counts.scloudDim} =
           ${fmt(counts.scloudDraws)} random numbers.</p>
      </div>
      <div class="lattice-card structure-card">
        <h4><span class="structure-name mlkem">Module-LWE</span> · the ML-KEM shape (toy)</h4>
        <p class="lattice-note">${k}×${k} blocks, each one polynomial over Z<sub>${q}</sub>[X]/(X<sup>${n}</sup>+1).
           ML-KEM uses the same ring rule with n = 256.</p>
        <div class="structure-canvas" id="structure-module" role="group" tabindex="0"
             aria-label="Toy module matrix, ${CROP} by ${CROP} cells in ${k} by ${k} blocks. Arrow keys move between cells."
             aria-describedby="structure-readout">
          <canvas aria-hidden="true"></canvas>
        </div>
        <p class="structure-count" id="structure-count-module">This toy: ${fmt(counts.toyEntries)} entries from
           ${fmt(counts.toyDraws)} random numbers. ML-KEM-512: ${fmt(counts.mlkemDim)} × ${fmt(counts.mlkemDim)} =
           ${fmt(counts.mlkemEntries)} entries from ${fmt(counts.mlkemDraws)}.</p>
      </div>
    </div>
    <div class="btn-group structure-controls">
      <button class="btn btn-secondary" id="structure-reseed" type="button">New seed</button>
      <span class="structure-seed">Seed <code id="structure-seed"></code></span>
    </div>
    <p id="structure-readout" class="structure-readout" role="status" aria-live="polite">No cell selected yet.</p>
    <p class="lattice-note">ML-KEM generates each matrix entry from the seed and entry indices, sampling in the NTT domain. The
       toy samples plain coefficients so the ring's shape is visible. This lab expands A with
       SHAKE-128, where the paper uses AES-128 in CTR mode.</p>
  `;

  const seedEl = container.querySelector('#structure-seed') as HTMLElement;
  const readout = container.querySelector('#structure-readout') as HTMLElement;
  const wraps: Record<Side, HTMLElement> = {
    scloud: container.querySelector('#structure-scloud') as HTMLElement,
    module: container.querySelector('#structure-module') as HTMLElement,
  };

  let seed = randomBytes(32);
  const grids: Record<Side, StructureCell[][]> = { scloud: [], module: [] };
  const cursor: Record<Side, Pos> = { scloud: { r: 0, c: 0 }, module: { r: 0, c: 0 } };
  let selected: { side: Side } & Pos | null = null;

  function build(): void {
    grids.scloud = scloudCorner(seed, params, CROP);
    grids.module = toyModuleGrid(seed);
    const hex = bytesToHex(seed);
    seedEl.textContent = `${hex.slice(0, 16)}…`;
    container.dataset.seed = hex;
  }

  function colors(): Record<string, string> {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string): string => css.getPropertyValue(name).trim() || fallback;
    return {
      scloud: v('--accent', '#58a6ff'),
      module: v('--success', '#3fb950'),
      ring: v('--text', '#e6edf3'),
      block: v('--control-border', '#657385'),
    };
  }

  function draw(side: Side): void {
    const canvas = wraps[side].querySelector('canvas') as HTMLCanvasElement;
    const dpr = window.devicePixelRatio || 1;
    const size = CROP * CELL;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const col = colors();
    const modulus = side === 'scloud' ? params.q : q;
    const grid = grids[side];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = col[side];
    for (let r = 0; r < CROP; r++) {
      for (let c = 0; c < CROP; c++) {
        ctx.globalAlpha = 0.12 + 0.88 * magnitude(grid[r][c].value, modulus);
        ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
      }
    }
    ctx.globalAlpha = 1;
    if (side === 'module') {
      ctx.strokeStyle = col.block;
      ctx.lineWidth = 1;
      for (let b = 1; b < k; b++) {
        const p = b * n * CELL + 0.5;
        ctx.beginPath();
        ctx.moveTo(p, 0); ctx.lineTo(p, size);
        ctx.moveTo(0, p); ctx.lineTo(size, p);
        ctx.stroke();
      }
    }
    if (selected && selected.side === side) {
      const source = grid[selected.r][selected.c].source;
      ctx.strokeStyle = col.ring;
      for (let r = 0; r < CROP; r++) {
        for (let c = 0; c < CROP; c++) {
          if (grid[r][c].source !== source) continue;
          const here = r === selected.r && c === selected.c;
          ctx.lineWidth = here ? 2.5 : 1.5;
          ctx.strokeRect(c * CELL + 0.75, r * CELL + 0.75, CELL - 1.5, CELL - 1.5);
        }
      }
    }
  }

  function describe(side: Side, r: number, c: number): string {
    const grid = grids[side];
    const cell = grid[r][c];
    const shared = sharingCount(grid, cell.source);
    const where = `row ${r + 1}, column ${c + 1}: ${cell.value}.`;
    if (side === 'scloud') {
      const sharing = shared === 1
        ? 'Its own random number. No other cell comes from the same draw.'
        : `That random number sets ${shared} cells.`;
      return `Scloud+, ${where} ${sharing}`;
    }
    const block = Math.floor(cell.source / n);
    const t = cell.source % n;
    const bi = Math.floor(block / k) + 1;
    const bj = (block % k) + 1;
    const wrap = cell.negated
      ? ` Here it appears negated, because the diagonal wrapped and X${sup(n)} = −1.`
      : '';
    return `Toy module, ${where} Coefficient ${t} of block (${bi}, ${bj})'s polynomial. ` +
      `That one random number sets ${shared} cells.${wrap}`;
  }

  function select(side: Side, r: number, c: number): void {
    selected = { side, r, c };
    cursor[side] = { r, c };
    draw('scloud');
    draw('module');
    readout.textContent = describe(side, r, c);
  }

  function cellAt(side: Side, ev: PointerEvent): Pos | null {
    const box = wraps[side].querySelector('canvas')!.getBoundingClientRect();
    const c = Math.floor(((ev.clientX - box.left) / box.width) * CROP);
    const r = Math.floor(((ev.clientY - box.top) / box.height) * CROP);
    return r >= 0 && r < CROP && c >= 0 && c < CROP ? { r, c } : null;
  }

  (['scloud', 'module'] as Side[]).forEach((side) => {
    const wrap = wraps[side];
    // Mouse follows the pointer. Touch selects on tap only, so a swipe over the
    // matrix still scrolls the page.
    wrap.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const pos = cellAt(side, ev);
      if (pos && (selected?.side !== side || selected.r !== pos.r || selected.c !== pos.c)) {
        select(side, pos.r, pos.c);
      }
    });
    wrap.addEventListener('pointerdown', (ev) => {
      const pos = cellAt(side, ev);
      if (pos) select(side, pos.r, pos.c);
    });
    wrap.addEventListener('focus', () => {
      if (selected?.side !== side) select(side, cursor[side].r, cursor[side].c);
    });
    wrap.addEventListener('keydown', (ev) => {
      const { r, c } = selected?.side === side ? selected : cursor[side];
      const next: Record<string, Pos> = {
        ArrowUp: { r: Math.max(0, r - 1), c },
        ArrowDown: { r: Math.min(CROP - 1, r + 1), c },
        ArrowLeft: { r, c: Math.max(0, c - 1) },
        ArrowRight: { r, c: Math.min(CROP - 1, c + 1) },
        Home: { r, c: 0 },
        End: { r, c: CROP - 1 },
      };
      const to = next[ev.key];
      if (!to) return;
      ev.preventDefault();
      select(side, to.r, to.c);
    });
  });

  container.querySelector('#structure-reseed')!.addEventListener('click', () => {
    seed = randomBytes(32);
    build();
    if (selected) select(selected.side, selected.r, selected.c);
    else { draw('scloud'); draw('module'); }
  });

  build();
  draw('scloud');
  draw('module');
}

function sup(x: number): string {
  const digits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return String(x).split('').map((d) => digits[Number(d)]).join('');
}
