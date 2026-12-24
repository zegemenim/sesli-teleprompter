# Sesli Teleprompter

Konuştukça ilerleyen teleprompter. Söylediğiniz kelime kaybolur, sıradaki birkaç kelime ekranda aynı noktaya gelir; böylece gözünüz satır takip etmez. Kurulum ve hesap gerektirmez.

[English below](#voice-teleprompter)

![Okuma ekranı](okuma.png)

![Hazırlık ekranı](hazirlik.png)

## Özellikler

- **Sesinizi takip eder.** Durursanız bekler, metin dışına çıkarsanız yerini korur, cümle atlarsanız doğru yeri bulur.
- **Sabit hızda da akar.** Mikrofon kullanmak istemezseniz veya tarayıcınız konuşmayı tanımıyorsa dakikada kaç kelime akacağını seçin.
- **Birden çok metin saklar.** `.txt` ve `.md` dosyalarını açabilir veya sürükleyip bırakabilirsiniz.
- **Sahne notları.** `[gülümse]` gibi köşeli parantez içindeki notlar gösterilir ama okunması beklenmez.
- **Süre ve hız.** Sonunda konuşmanızın ne kadar sürdüğünü ve dakikada kaç kelime okuduğunuzu gösterir.
- Yazı boyutu, dikey konum, görünen kelime sayısı ve camlı prompter için ayna görüntüsü ayarlanır.
- Arayüz Türkçe ve İngilizcedir. Sekiz konuşma dili seçilebilir; rakamların okunuşu Türkçe ve İngilizcede tanınır.

## Çalıştırma

**Windows:** Yeşil **Code** düğmesinden ZIP olarak indirin, ayıklayın ve `Baslat.bat` dosyasına çift tıklayın. Uygulamayı kullanırken açılan siyah pencereyi kapatmayın.

**macOS ve Linux:** Klasörde şu komutu çalıştırıp Chrome'da `http://localhost:8765` adresini açın:

```
python3 -m http.server 8765 --bind 127.0.0.1
```

Sesle takip için Chrome veya Edge gerekir.

## Tuşlar

| Tuş | İşlev |
|---|---|
| Boşluk | Duraklat / devam et |
| ← → | Bir kelime geri / ileri |
| ↑ ↓ | Önceki / sonraki satır |
| Page Up / Page Down | Beş kelime geri / ileri |
| Home | Baştan |
| + − | Yazı boyutu |
| F | Tam ekran |
| Esc | Metne dön |

## Gizlilik

Metinleriniz yalnızca tarayıcınızda saklanır. Sesle takipte ses, tarayıcının konuşma tanıma hizmetine gönderilir (örneğin Chrome'da Google'a) ve internet gerekir. Sabit hızda akış mikrofonu kullanmaz.

## Geliştirme

Derleme adımı ve bağımlılık yoktur.

- `takip.js`: duyulan kelimeleri metindeki yerle eşleştiren motor
- `app.js`: ekranlar, ayarlar ve mikrofon
- `dil.js`: arayüz metinleri; yeni dil buraya eklenir
- `takip.test.js`: motorun testleri. `test.html` sayfasını açın veya `node takip.test.js` çalıştırın.

---

# Voice Teleprompter

A teleprompter that follows your voice. The word you say disappears and the next few words move to the same spot on screen, so your eyes do not travel along lines. No install, no account.

## Features

- **Follows your voice.** It waits when you pause, holds its place when you go off script, and finds the right spot when you skip a sentence.
- **Steady speed too.** If you would rather not use a microphone, or your browser cannot recognize speech, set a speed in words per minute.
- **Saves several scripts.** Open or drop `.txt` and `.md` files.
- **Stage notes.** Notes in square brackets, such as `[smile]`, are shown but not expected to be read.
- **Time and pace.** At the end you see how long you spoke and your words per minute.
- Adjustable text size, vertical position, number of visible words, and a mirror image for glass prompters.
- Interface in Turkish and English. Eight speech languages; spoken numbers are matched in Turkish and English.

## Run it

**Windows:** Choose **Code**, then **Download ZIP**, extract it, and double-click `Baslat.bat`. Keep the black window open while you use the app.

**macOS and Linux:** Run this in the folder, then open `http://localhost:8765` in Chrome:

```
python3 -m http.server 8765 --bind 127.0.0.1
```

Voice following needs Chrome or Edge.

## Privacy

Your scripts stay in your browser. When following your voice, audio goes to the browser's speech recognition service (Google, in Chrome) and you need to be online. Steady speed does not use the microphone.

## License

[MIT](LICENSE)
