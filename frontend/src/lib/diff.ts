export type DiffOp = "same" | "diff";
export interface DiffSegment {
  text: string;
  op: DiffOp;
}

/** Strip accents/case for comparison only; display keeps original characters. */
function fold(ch: string): string {
  return ch.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Letter-level diff of `a` against `b` (longest common subsequence on
 * accent-folded characters). Returns segments of `a` marked same/diff,
 * so sibling forms can be rendered with only the differing letters highlighted.
 */
export function diffForms(a: string, b: string): DiffSegment[] {
  const A = Array.from(a);
  const B = Array.from(b);
  const fa = A.map(fold);
  const fb = B.map(fold);
  const n = A.length;
  const m = B.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] =
        fa[i] === fb[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const marks: DiffOp[] = new Array<DiffOp>(n).fill("diff");
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (fa[i] === fb[j]) {
      marks[i] = "same";
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  const out: DiffSegment[] = [];
  A.forEach((ch, k) => {
    const op = marks[k]!;
    const last = out[out.length - 1];
    if (last && last.op === op) last.text += ch;
    else out.push({ text: ch, op });
  });
  return out;
}

/** Share of `a` letters that match `b` (0..1). */
export function similarity(a: string, b: string): number {
  const seg = diffForms(a, b);
  const total = seg.reduce((s, x) => s + x.text.length, 0);
  if (!total) return 1;
  return seg.filter((s) => s.op === "same").reduce((s, x) => s + x.text.length, 0) / total;
}

export type AlignOp = { op: "same" | "extra" | "missing"; ch: string };

/**
 * Align what the user typed with the expected form (LCS on accent-folded letters).
 * `extra` = typed letter not in the answer, `missing` = answer letter not typed.
 */
export function alignTyped(typed: string, expected: string): AlignOp[] {
  const A = Array.from(typed);
  const B = Array.from(expected);
  const fa = A.map(fold);
  const fb = B.map(fold);
  const n = A.length;
  const m = B.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i]![j] = fa[i] === fb[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
  const out: AlignOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && fa[i] === fb[j]) {
      out.push({ op: "same", ch: B[j]! });
      i++;
      j++;
    } else if (j < m && (i >= n || dp[i]![j + 1]! >= dp[i + 1]![j]!)) {
      out.push({ op: "missing", ch: B[j]! });
      j++;
    } else {
      out.push({ op: "extra", ch: A[i]! });
      i++;
    }
  }
  return out;
}
