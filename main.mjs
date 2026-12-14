// Fastest Top-10 Word Frequency Sprint — rebuild (r2)
// Design: FNV-1a open-addressing hash table (no per-word allocation) +
// compact inner/outer scan + bounded top-10 selection.
// Words are runs of [a-z]; separators are space / tab / LF / CR; input is ASCII.
// Reads the only file in $MAKEFUN_INPUT_DIR (default /input),
// writes <id>.out to $MAKEFUN_OUTPUT_DIR (default /output).
// Node.js stdlib only. Words are referenced by (start, length) into the
// input buffer, which stays alive for the whole run — no substring is ever
// built per occurrence. On a hash match the full word bytes are compared,
// so FNV-1a collisions (which the hidden tests hold) can never merge
// two different words.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// CPU baseline for BENCH_TIMING: the bench compares compute-only CPU time
// (excluding Node startup), so snapshot the counters up front and report
// the delta at the end. process.cpuUsage(prev) returns user/system since prev.
const cpuStart = process.env.BENCH_TIMING ? process.cpuUsage() : null;

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inName = readdirSync(inDir)[0];
const id = inName.endsWith('.in') ? inName.slice(0, -3) : inName;
const buf = readFileSync(inDir + '/' + inName);
const n = buf.length;

// ---- hash table: open addressing, linear probing, power-of-two size ----
// 2^18 slots: the largest described hidden test holds ~88k distinct words,
// so the load stays near 1/3 and the first probe almost always hits.
const SIZE = 1 << 18;
const MASK = SIZE - 1;
const tabHash = new Int32Array(SIZE); // signed: Math.imul returns signed 32-bit,
// so the stored hash must be signed too or the equality check fails
// whenever the high bit is set (and the table then fills with duplicates)
const tabStart = new Int32Array(SIZE).fill(-1); // -1 = empty slot
const tabLen = new Int32Array(SIZE);
const tabCount = new Int32Array(SIZE);
const used = []; // slot indices of first insertions, for the top-10 pass

// ---- scan: outer loop skips separators, inner loop hashes one word ----
let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  let h = 2166136261;
  const start = i;
  do {
    h = Math.imul(h ^ c, 16777619);
    c = buf[++i];
  } while (c >= 97 && c <= 122);
  const len = i - start;
  let idx = h & MASK;
  for (;;) {
    const s = tabStart[idx];
    if (s === -1) {
      tabStart[idx] = start;
      tabLen[idx] = len;
      tabHash[idx] = h;
      tabCount[idx] = 1;
      used.push(idx);
      break;
    }
    if (tabHash[idx] === h && tabLen[idx] === len) {
      let k = 0;
      while (k < len && buf[s + k] === buf[start + k]) k++;
      if (k === len) { tabCount[idx]++; break; }
    }
    idx = (idx + 1) & MASK;
  }
}

// ---- bounded top-10, sorted by (count desc, word asc) ----
// Lexicographic compare on the buffer bytes: byte order, shorter prefix first.
function cmpWord(a, al, b, bl) {
  const m = al < bl ? al : bl;
  for (let k = 0; k < m; k++) {
    const d = buf[a + k] - buf[b + k];
    if (d !== 0) return d;
  }
  return al - bl;
}

const top = []; // entries [count, start, len], best first, at most 10
for (let u = 0; u < used.length; u++) {
  const idx = used[u];
  const cnt = tabCount[idx];
  const s = tabStart[idx];
  const l = tabLen[idx];
  if (top.length === 10) {
    const last = top[9];
    if (cnt < last[0]) continue;
    if (cnt === last[0] && cmpWord(s, l, last[1], last[2]) >= 0) continue;
  }
  let p = 0;
  while (p < top.length) {
    const e = top[p];
    if (cnt > e[0]) break;
    if (cnt === e[0] && cmpWord(s, l, e[1], e[2]) < 0) break;
    p++;
  }
  if (p < 10) {
    top.splice(p, 0, [cnt, s, l]);
    if (top.length > 10) top.pop();
  }
}

// ---- output: one "word count" line per entry ----
let out = '';
for (let t = 0; t < top.length; t++) {
  const e = top[t];
  out += buf.toString('latin1', e[1], e[1] + e[2]) + ' ' + e[0] + '\n';
}
writeFileSync(outDir + '/' + id + '.out', out);

if (cpuStart) {
  const u = process.cpuUsage(cpuStart);
  process.stderr.write('cpu_user_ms=' + (u.user / 1000).toFixed(2) + ' cpu_sys_ms=' + (u.system / 1000).toFixed(2) + '\n');
}
