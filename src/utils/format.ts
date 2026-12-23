/** 3桁区切り */
export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('ja-JP');
}

/** 万・億・兆の単位つき（短い表示用） */
export function fmtJP(n: number): string {
  const v = Math.floor(n);
  if (v >= 1e12) return `${trim(v / 1e12)}兆`;
  if (v >= 1e8) return `${trim(v / 1e8)}億`;
  if (v >= 1e4) return `${trim(v / 1e4)}万`;
  return v.toLocaleString('ja-JP');
}

function trim(x: number): string {
  return x >= 100 ? Math.floor(x).toLocaleString('ja-JP') : x >= 10 ? x.toFixed(1).replace(/\.0$/, '') : x.toFixed(2).replace(/\.?0+$/, '');
}

export function fmtMult(m: number): string {
  return `×${m >= 100 ? Math.round(m).toLocaleString('ja-JP') : Number(m.toFixed(2)).toString()}`;
}
