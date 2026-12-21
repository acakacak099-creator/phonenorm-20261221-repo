// Fastest Phone Normalizer: one pass over the input bytes, no strings per line.
// A line is read in the kit's seven steps: extension tail, noise characters,
// international prefix, calling code from the 46-code table, trunk 0, national
// length and first-digit rules, then the E.164 answer or INVALID.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Calling-code table: code,trunk(1 = drop one leading 0),national-length
// mask (bit n set when n digits are allowed),special (1 = Italy keeps a
// leading 0, 2 = North American plan, national part must start 2-9).
const TABLE =
  '1,0,1024,2 20,1,1792,0 27,1,512,0 30,0,1024,0 31,1,512,0 32,1,768,0 ' +
  '33,1,512,0 34,0,512,0 39,0,4032,1 40,1,512,0 41,1,512,0 44,1,1536,0 ' +
  '45,0,256,0 46,1,896,0 47,0,256,0 48,0,512,0 49,1,4032,0 51,1,768,0 ' +
  '52,0,1024,0 55,1,3072,0 56,0,512,0 60,1,1792,0 61,1,512,0 64,1,1792,0 ' +
  '65,0,256,0 66,1,768,0 81,1,1536,0 82,1,1792,0 84,1,1536,0 86,1,3072,0 ' +
  '90,1,1024,0 91,1,1024,0 92,1,1536,0 94,1,512,0 212,1,512,0 234,1,1280,0 ' +
  '254,1,512,0 351,0,512,0 353,1,896,0 380,1,512,0 420,0,512,0 852,0,256,0 ' +
  '886,1,768,0 966,1,512,0 971,1,768,0 972,1,768,0';

// Lookup by the first three digits: a one-digit code fills 100 slots, a
// two-digit code fills 10, a three-digit code fills its own slot. No code in
// the table begins with another, so the slots never collide.
const LOOKUP = new Int32Array(1000);
for (const row of TABLE.split(' ')) {
  const parts = row.split(',');
  const code = +parts[0];
  const codeLen = code < 10 ? 1 : code < 100 ? 2 : 3;
  const packed =
    codeLen | (+parts[1] << 2) | (+parts[2] << 3) | (+parts[3] << 15);
  const start = codeLen === 1 ? code * 100 : codeLen === 2 ? code * 10 : code;
  const count = codeLen === 1 ? 100 : codeLen === 2 ? 10 : 1;
  for (let k = 0; k < count; k++) LOOKUP[start + k] = packed;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

let out = Buffer.allocUnsafe(n * 2 + 1024);
let op = 0;
const digits = new Uint8Array(80);
const INVALID = new Uint8Array([73, 78, 86, 65, 76, 73, 68, 10]);

let i = 0;
while (i < n) {
  if (op + 24 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, op);
    out = bigger;
  }
  let nd = 0;
  let plus = 0;
  let bad = 0;

  // Scan one line: collect digits, note a leading +, drop noise. The first
  // letter or # starts the extension tail, which must match exactly.
  for (;;) {
    if (i >= n) break;
    const c = buf[i];
    if (c === 10) { i++; break; }
    if (c === 13) { i++; if (i < n && buf[i] === 10) i++; break; }
    if (c >= 48 && c <= 57) { digits[nd++] = c - 48; i++; continue; }
    if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 ||
        c === 40 || c === 41) { i++; continue; }
    if (c === 43) {
      if (plus || nd > 0) bad = 1;
      plus = 1;
      i++;
      if (!bad) continue;
    } else if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      // Extension tail: marker, blanks, 1-6 digits, blanks, end of line.
      let ok = 1;
      if (c === 35) {
        i++;
      } else if ((c | 32) === 120) { // x
        i++;
      } else if ((c | 32) === 101) { // e: ext, ext. or extension
        if (i + 2 < n && (buf[i + 1] | 32) === 120 &&
            (buf[i + 2] | 32) === 116) {
          i += 3;
          if (i < n && buf[i] === 46) {
            i++;
          } else if (i + 5 < n && (buf[i] | 32) === 101 &&
                     (buf[i + 1] | 32) === 110 && (buf[i + 2] | 32) === 115 &&
                     (buf[i + 3] | 32) === 105 && (buf[i + 4] | 32) === 111 &&
                     (buf[i + 5] | 32) === 110) {
            i += 6;
          }
        } else {
          ok = 0;
        }
      } else {
        ok = 0;
      }
      if (ok) {
        while (i < n && (buf[i] === 32 || buf[i] === 9)) i++;
        let extDigits = 0;
        while (i < n && buf[i] >= 48 && buf[i] <= 57) { i++; extDigits++; }
        if (extDigits === 0 || extDigits > 6) ok = 0;
        while (i < n && (buf[i] === 32 || buf[i] === 9)) i++;
        if (i < n && buf[i] === 13) i++;
        if (i < n && buf[i] !== 10) ok = 0;
      }
      if (!ok) bad = 1;
      while (i < n && buf[i] !== 10) i++;
      if (i < n) i++;
      break;
    } else {
      bad = 1;
    }
    if (bad) {
      while (i < n && buf[i] !== 10) i++;
      if (i < n) i++;
      break;
    }
  }

  // Steps 3-7 on the collected digits.
  let start = -1; // index of the calling code, or -2 for the NANP shortcut
  if (!bad && nd > 0) {
    if (plus) {
      start = 0;
    } else if (nd >= 2 && digits[0] === 0 && digits[1] === 0) {
      start = 2;
    } else if (nd >= 3 && digits[0] === 0 && digits[1] === 1 &&
               digits[2] === 1) {
      start = 3;
    } else if (digits[0] === 0) {
      start = -1;
    } else if (nd === 10 && digits[0] >= 2) {
      start = -2;
    } else {
      start = 0;
    }
  }

  if (start === -2) {
    out[op++] = 43;
    out[op++] = 49;
    for (let k = 0; k < 10; k++) out[op++] = digits[k] + 48;
    out[op++] = 10;
    continue;
  }

  let written = 0;
  if (start >= 0 && nd - start >= 8) {
    const info = LOOKUP[digits[start] * 100 + digits[start + 1] * 10 +
                        digits[start + 2]];
    if (info !== 0) {
      const codeLen = info & 3;
      let nat = start + codeLen;
      if (((info >> 2) & 1) && digits[nat] === 0) nat++;
      const natLen = nd - nat;
      const special = info >> 15;
      if (natLen >= 6 && natLen <= 11 &&
          (((info >> 3) >> natLen) & 1) &&
          (digits[nat] !== 0 || special === 1) &&
          (special !== 2 || digits[nat] >= 2)) {
        out[op++] = 43;
        for (let k = start; k < start + codeLen; k++) {
          out[op++] = digits[k] + 48;
        }
        for (let k = nat; k < nd; k++) out[op++] = digits[k] + 48;
        out[op++] = 10;
        written = 1;
      }
    }
  }
  if (!written) {
    out.set(INVALID, op);
    op += 8;
  }
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outDir + '/' + outName, out.subarray(0, op), { mode: 0o644 });
