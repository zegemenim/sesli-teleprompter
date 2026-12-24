// Konuşma takip motoru: duyulan kelimeleri metindeki yerle eşleştirir.
// Ekrandan ve mikrofondan bağımsızdır; sadece kelime listeleriyle çalışır.
(function (root) {
  'use strict';

  const NUMBERS = {
    tr: {
      ones: ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'],
      tens: ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'],
      zero: 'sıfır', scales: ['', 'bin', 'milyon', 'milyar'],
    },
    en: {
      ones: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
        'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
      tens: ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
      zero: 'zero', scales: ['', 'thousand', 'million', 'billion'],
    },
  };

  function numberToWords(digits, lang) {
    const L = NUMBERS[lang];
    if (!L) return [digits];
    const n = Number(digits);
    if (digits.length > 12 || (digits.length > 1 && digits[0] === '0')) {
      return [...digits].map((d) => (d === '0' ? L.zero : L.ones[+d]));
    }
    if (n === 0) return [L.zero];
    const groups = [];
    for (let rest = n; rest > 0; rest = Math.floor(rest / 1000)) groups.push(rest % 1000);
    const out = [];
    for (let g = groups.length - 1; g >= 0; g--) {
      const v = groups[g];
      if (!v) continue;
      if (lang === 'tr' && g === 1 && v === 1) { out.push('bin'); continue; }
      const h = Math.floor(v / 100);
      let r = v % 100;
      if (h) {
        if (lang === 'tr') { if (h > 1) out.push(L.ones[h]); out.push('yüz'); }
        else out.push(L.ones[h], 'hundred');
      }
      if (lang === 'en' && r < 20) { if (r) out.push(L.ones[r]); r = 0; }
      if (r >= 10) out.push(L.tens[Math.floor(r / 10)]);
      if (r % 10) out.push(L.ones[r % 10]);
      if (g) out.push(L.scales[g]);
    }
    return out;
  }

  // Büyük/küçük harf, noktalama ve Türkçe harf farklarını siler.
  function fold(s) {
    return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]/gu, '');
  }

  // Tek bir yazılı kelimeyi, ağızdan çıktığı haliyle kelimelere açar ("%50" -> yuzde elli).
  function spoken(word, lang) {
    let w = word.replace(/[’‘`´]/g, "'");
    if (!/\d/.test(w)) { const f = fold(w); return f ? [f] : []; }
    if (lang === 'tr') w = w.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1 virgül ');
    if (lang === 'en') w = w.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d)\.(?=\d)/g, '$1 point ');
    if (lang === 'tr') w = w.replace(/%\s*(?=\d)/g, 'yüzde ');
    if (lang === 'en') w = w.replace(/(\d)\s*%/g, '$1 percent');
    const out = [];
    for (const m of w.matchAll(/(\d+)(?:'(\p{L}+))?|\p{L}+/gu)) {
      if (!m[1]) { out.push(fold(m[0])); continue; }
      const words = numberToWords(m[1], lang).map(fold);
      if (m[2]) words[words.length - 1] += fold(m[2]);
      out.push(...words);
    }
    return out.filter(Boolean);
  }

  function tokenize(text, lang) {
    return text.split(/\s+/).flatMap((w) => spoken(w, lang));
  }

  // words: ekranda görünen kelimeler. tokens: eşleştirilecek kelimeler.
  // owner[t]: t. eşleşme kelimesinin ait olduğu ekran kelimesi.
  // cues: [köşeli parantez] içindeki sahne notları; okunmaz, at. kelimeyle gösterilir.
  // lines: her satırın (paragrafın) ilk kelimesi.
  function parseScript(text, lang) {
    const words = [], tokens = [], owner = [], cues = [], lines = [];
    let lead = '', newLine = true;
    for (const [raw] of text.matchAll(/\n|\[[^\]\n]{1,80}\]|[^\s\[]+|\[/g)) {
      if (raw === '\n') { newLine = true; continue; }
      if (raw.length > 2 && raw[0] === '[' && raw.endsWith(']')) {
        const note = raw.slice(1, -1).trim();
        if (/\p{L}/u.test(note)) cues.push({ at: words.length, text: note }); // [1] gibi dipnotlar atlanır
        continue;
      }
      const t = spoken(raw, lang);
      if (!t.length) { // tek başına duran tire, yıldız vb.
        if (words.length && !newLine) words[words.length - 1] += ' ' + raw; else lead += raw + ' ';
        continue;
      }
      if (newLine) { lines.push(words.length); newLine = false; }
      words.push(lead + raw);
      lead = '';
      for (const x of t) { tokens.push(x); owner.push(words.length - 1); }
    }
    for (const c of cues) c.at = Math.max(0, Math.min(c.at, words.length - 1));
    return { words, tokens, owner, cues, lines };
  }

  function editDistance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  const weight = (w) => (w.length <= 2 ? 0.45 : w.length === 3 ? 0.6 : 1);

  // İki kelimenin eşleşme puanı. partial: son duyulan kelime henüz yarım olabilir.
  function similarity(heard, script, partial) {
    if (heard === script) return weight(script);
    if (partial && heard.length >= 3 && script.startsWith(heard)) return 0.9 * weight(heard);
    const max = Math.max(heard.length, script.length);
    const min = Math.min(heard.length, script.length);
    if (min < 4) return 0;
    let common = 0;
    while (common < min && heard[common] === script[common]) common++;
    if (common >= 4 && common / max >= 0.6) return 0.8; // aynı kök, farklı ek
    if (min / max < 0.7) return 0;
    const ratio = 1 - editDistance(heard, script) / max;
    return ratio >= 0.7 ? ratio : 0;
  }

  const TAIL = 8;         // son kaç duyulan kelimeye bakılır
  const BACK = 40;        // geriye arama mesafesi
  const AHEAD = 60;       // ileriye arama mesafesi
  const MAX_GAP = 3;      // zincir içinde atlanabilecek kelime
  const MAX_UNMATCHED = 2; // sondaki tanınmayan kelime sayısı

  class Follower {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0; // söylenmesi beklenen sıradaki kelime
      this.newSession();
    }

    newSession() { this.heardLen = 0; this.baseline = 0; }

    // Elle konum değişince, önceden duyulanlar artık hesaba katılmaz.
    moveTo(pos) {
      this.pos = Math.max(0, Math.min(this.tokens.length, pos));
      this.baseline = this.heardLen;
    }

    // heard: oturumda şu ana kadar duyulan tüm kelimeler. Yeni konumu döndürür.
    hear(heard) {
      const shrunk = heard.length < this.heardLen;
      this.heardLen = heard.length;
      const h = heard.slice(Math.max(this.baseline, heard.length - TAIL));
      const best = this.align(h);
      if (!best) return this.pos;
      const delta = best.end - this.pos;
      let need;
      if (delta === 0) return this.pos;
      if (delta < 0) {
        // Geri dönüş: ancak cümle gerçekten yeniden okunuyorsa. Tanıma sonucu
        // düzeltilirken (kısalma, son kelimenin değişmesi) yerinde kalır.
        if (shrunk || best.unmatched || best.count < 3) return this.pos;
        need = 2.4;
      } else if (delta === 1) need = 0.4;
      else if (delta === 2) need = 0.9;
      else if (delta <= 4) need = 1.4;
      else if (delta <= 10) need = 1.9;
      else need = 2.7;
      if (best.score >= need) this.pos = best.end;
      return this.pos;
    }

    align(h) {
      const m = h.length;
      if (!m) return null;
      const from = Math.max(0, this.pos - BACK);
      const s = this.tokens.slice(from, this.pos + AHEAD);
      const score = h.map(() => new Float64Array(s.length));
      const count = h.map(() => new Int16Array(s.length));
      let best = null;
      for (let i = 0; i < m; i++) {
        const partial = i === m - 1;
        for (let j = 0; j < s.length; j++) {
          // [duyulan kelime sayısı, metin kelimesi sayısı, puan]
          const options = [[1, 1, similarity(h[i], s[j], partial)]];
          if (j && h[i].length >= 5 && h[i] === s[j - 1] + s[j]) options.push([1, 2, 1]);
          if (i && s[j].length >= 5 && h[i - 1] + h[i] === s[j]) options.push([2, 1, 1]);
          for (const [dh, ds, gain] of options) {
            if (!gain) continue;
            let prev = 0, prevCount = 0;
            for (let gi = 0; gi <= MAX_GAP; gi++) {
              const pi = i - dh - gi;
              if (pi < 0) break;
              for (let gj = 0; gj <= MAX_GAP; gj++) {
                const pj = j - ds - gj;
                if (pj < 0) break;
                const v = score[pi][pj] - 0.3 * gi - 0.4 * gj;
                if (score[pi][pj] > 0 && v > prev) { prev = v; prevCount = count[pi][pj]; }
              }
            }
            if (gain + prev > score[i][j]) {
              score[i][j] = gain + prev;
              count[i][j] = prevCount + 1;
            }
          }
          const unmatched = m - 1 - i;
          if (!score[i][j] || unmatched > MAX_UNMATCHED) continue;
          const end = from + j + 1;
          const rank = score[i][j] - 0.25 * unmatched - 0.02 * Math.abs(end - this.pos);
          if (!best || rank > best.rank) best = { rank, end, unmatched, score: score[i][j], count: count[i][j] };
        }
      }
      return best;
    }
  }

  root.Takip = { parseScript, tokenize, Follower };
})(typeof window === 'undefined' ? globalThis : window);
