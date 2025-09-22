export function formatNGR(E: number, N: number, precision: 1 | 2 | 3 | 4 | 5 = 3): string {
  if (!isFinite(E) || !isFinite(N)) return "";
  const e = Math.round(E);
  const n = Math.round(N);
  const e100k = Math.floor(e / 100000);
  const n100k = Math.floor(n / 100000);
  if (e100k < 0 || e100k > 6 || n100k < 0 || n100k > 12) return `${e} ${n}`;

  let l1 = (19 - n100k) - ((19 - n100k) % 5) + Math.floor((e100k + 10) / 5);
  let l2 = ((19 - n100k) * 5) % 25 + (e100k % 5);
  if (l1 > 7) l1++;
  if (l2 > 7) l2++;
  const letPair = String.fromCharCode(l1 + 65) + String.fromCharCode(l2 + 65);

  const eR = e % 100000;
  const nR = n % 100000;
  const eStr = ("00000" + eR).slice(-5).slice(0, precision);
  const nStr = ("00000" + nR).slice(-5).slice(0, precision);
  return `${letPair} ${eStr} ${nStr}`;
}

export function formatEN(E: number, N: number): string {
  return `${Math.round(E)}E ${Math.round(N)}N`;
}
