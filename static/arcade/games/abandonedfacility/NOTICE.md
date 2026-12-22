# NOTICE — The Abandoned Facility

- **Oyun:** The Abandoned Facility (Director's Cut)
- **Yazar:** Harvey Rayhanson ([@Rayhanson-Git](https://github.com/Rayhanson-Git))
- **Kaynak:** https://github.com/Rayhanson-Git/The-Abandoned-Facility
- **Lisans:** MIT — tam metin `LICENSE` dosyasındadır (telif: Copyright (c) 2026 Harvey Rayhanson).
- **Tür:** Twine / Chapbook 2.3.1 ile yapılmış seçim tabanlı hikâye: 76 bölüm, 8 bulmaca, 7 son.

## Üçüncü taraf bileşenler

- **Chapbook 2.3.1** (Chris Klimas) — MIT lisansı; oyunun derlenmiş `index.html` dosyasına gömülüdür.
- **Barlow Condensed** ve **Public Sans** yazı tipleri — SIL Open Font License 1.1; tam OFL metni `media/fonts/public-sans-OFL.txt` dosyasında ve oyunun stil bölümünde yer alır.
- **Surf sesi** — Ganesh Mohan T'nin "Sea waves.wav" (Wikimedia Commons) kaydından işlenmiştir; CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Bu kaynaktan türetilen ses dosyaları aynı lisansla paylaşılır.

## Bu pakete özel değişiklikler

- Oyunun resmî `scripts/build.mjs` çıktısı (`dist/`) temel alındı.
- Çevrimdışı Arcade sözleşmesi için `index.html` başına Content-Security-Policy meta etiketi, `../../arcade_bridge.js` betiği ve `viewport-fit=cover` içeren viewport meta etiketi eklendi.
- Paylaşım görseli `social.png` pakete dahil edilmedi; oynanış, hikâye ve medya dosyaları değiştirilmedi.

## CSP uyumu için Chapbook yaması

- Chapbook 2.3.1 çalışma zamanı `[if ...]` koşullarını, `Start` pasajının `--` ayraçlı değişken bölümünü ve Twine özel scriptlerini `new Function(...)` ile değerlendiriyordu; bu, `'unsafe-eval'` içermeyen çevrimdışı Arcade CSP'si altında engelleniyordu.
- Twine özel scripti (`twine-user-script`, 95.935 karakter) `story-user.js` dosyasına taşındı ve `<script type="module" src="story-user.js">` olarak ana modülün ardından yüklendi; HTML'deki `text/twine-javascript` etiketi kaldırıldı.
- `[if ...]` koşul değerlendiricisi ve değişken bölümü ayrıştırıcısı, yalnızca `!`, `&&`, `||`, parantez, değişken adı, `true/false` ve sayı destekleyen `window.__cfEval` adlı güvenli, özyinelemeli bir ayrıştırıcıyla değiştirildi.
- Hikâye metni, pasajlar, bulmacalar, medya dosyaları ve oynanış değiştirilmedi. Pakette kalan `new Function` kullanımları (`[javascript]` makrosu, `{...}` modifier eklemeleri, özel script çalıştırıcısı) bu hikâye tarafından çağrılmaz.
