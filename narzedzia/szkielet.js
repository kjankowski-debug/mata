// Wymiary szkieletu i numery kości, wspólne dla narzędzia i apki (ruch3d.js czyta je z tego pliku jako SZK).
const SZK = (() => {
  const c = Math.cos(35 * Math.PI / 180), s = Math.sin(35 * Math.PI / 180), ARM = [0, -s, c], UA = 27.4, FA = 25.8, TH = 43.4, SH = 41.8;
  const mv = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
  const S0 = [-1.2, 50, 15.3], E0 = mv(S0, ARM, UA), W0 = mv(E0, ARM, FA), HP = [0, 0, 8.6], K0 = [0, -TH, 8.6], A0 = [0, -TH - SH, 8.6];
  // 0-3 środek, 4-18 prawa strona, 19-33 lewa
  const B = { pelvis: 0, chest: 1, neck: 2, head: 3, shH: 4, ua: 5, elH: 6, fa: 7, wr: 8, hand: 9, f1: 10, f2: 11, thumb: 12, hipH: 13, thigh: 14, knH: 15, shank: 16, foot: 17, toe: 18, side: 15, count: 34 };
  return { ARM, UA, FA, TH, SH, S0, E0, W0, HP, K0, A0, B, NECK: [-1.6, 54, 0], HEAD: [.2, 62.4, 0], HAND: { o: ARM, u: [1, 0, 0], n: [0, -c, -s] } };
})();
if (typeof module !== 'undefined') module.exports = SZK;
