// Tarayıcıda test.html ile, Node ile de "node takip.test.js" komutuyla çalışır.
(function () {
  'use strict';
  const browser = typeof document !== 'undefined';
  if (!browser) require('./takip.js');
  const { parseScript, tokenize, Follower } = globalThis.Takip;

  const lines = [];
  let failed = 0;
  function check(name, got, want) {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) failed++;
    lines.push(ok ? `ok    ${name}` : `HATA  ${name}\n      beklenen ${JSON.stringify(want)}\n      gelen    ${JSON.stringify(got)}`);
  }

  check('yüzde', tokenize('%50', 'tr'), ['yuzde', 'elli']);
  check('binlik ayırıcı ve ek', tokenize("1.250'ye", 'tr'), ['bin', 'iki', 'yuz', 'elliye']);
  check('Türkçe harfler', tokenize('İĞNE ışık', 'tr'), ['igne', 'isik']);
  check('İngilizce sayı', tokenize('1,215', 'en'), ['one', 'thousand', 'two', 'hundred', 'fifteen']);

  const p = parseScript('[gülümse] Merhaba dünya [1]\n\n- Yeni satır[dur]\nson [bitti]', 'tr');
  check('notlar okunmaz', p.words, ['Merhaba', 'dünya', '- Yeni', 'satır', 'son']);
  check('notların yeri', p.cues, [{ at: 0, text: 'gülümse' }, { at: 4, text: 'dur' }, { at: 4, text: 'bitti' }]);
  check('satır başları', p.lines, [0, 2, 4]);
  check('yalnız not', parseScript('[dur]', 'tr').words, []);
  check('kapanmamış parantez', parseScript('bir [iki üç', 'tr').tokens, ['bir', 'iki', 'uc']);

  const text = 'Bugün sizlerle yeni projemizi konuşacağız ve sonra sorularınızı tek tek cevaplayacağım';
  const feed = (f, s) => { const h = tokenize(s, 'tr'); for (let i = 1; i <= h.length; i++) f.hear(h.slice(0, i)); return f.pos; };
  const fresh = () => new Follower(parseScript(text, 'tr').tokens);
  check('düz okuma', feed(fresh(), text), 11);
  check('metin dışı konuşmada bekler', feed(fresh(), 'bugün sizlerle yeni şey pardon telefonum çaldı galiba'), 3);
  check('cümle atlama', feed(fresh(), 'sonra sorularınızı tek tek'), 10);

  // Her yedi kelimeden yaklaşık biri bozuk veya eksik duyulur; sonunda yerini kaybetmemeli.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const syllables = ['ka', 'le', 'mi', 'to', 'ru', 'sa', 'ne', 'bi', 'do', 'gu', 'pe', 'yı', 'çe', 'şo'];
  const word = () => Array.from({ length: 2 + Math.floor(random() * 3) }, () => syllables[Math.floor(random() * syllables.length)]).join('');
  const vocabulary = Array.from({ length: 400 }, word);
  const long = Array.from({ length: 3000 }, () => vocabulary[Math.floor(random() * vocabulary.length)]);
  const f = new Follower(parseScript(long.join(' '), 'tr').tokens);
  const heard = [];
  let worst = 0;
  long.forEach((w, i) => {
    const r = random();
    if (r > 0.07) heard.push(...tokenize(r < 0.14 ? word() : w, 'tr'));
    f.hear(heard);
    worst = Math.max(worst, Math.abs(i + 1 - f.pos));
  });
  check('3.000 kelime, bozuk duyma: en çok 8 kelime sapma', worst <= 8, true);
  lines.push(`      en büyük sapma ${worst} kelime`);

  lines.push('', failed ? `${failed} test başarısız` : 'Tüm testler geçti');
  if (browser) { document.getElementById('out').textContent = lines.join('\n'); document.title = failed ? 'HATA' : 'Geçti'; }
  else { console.log(lines.join('\n')); process.exitCode = failed ? 1 : 0; }
})();
