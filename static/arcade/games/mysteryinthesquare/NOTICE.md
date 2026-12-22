# NOTICE — Mystery in the Square

- **Oyun:** Mystery in the Square / Mistério na Praça
- **Yazar:** Claudio Drews ([@ClaudioDrews](https://github.com/ClaudioDrews))
- **Kaynak:** https://github.com/ClaudioDrews/mystery-in-the-square
- **Lisans:** MIT — tam metin `LICENSE` dosyasındadır.
- **Tür:** Prosedürel dedektiflik / hikâye oyunu; Pelotas'ta geçen altı özgün senaryo, İngilizce ve Portekizce (`locales/en.json`, `locales/pt-BR.json`).

## Bu pakete özel değişiklikler

- Oyunun resmî `index.html` dosyası ve `locales/` klasörü temel alındı.
- Çevrimdışı Arcade sözleşmesi için `index.html` başına Content-Security-Policy meta etiketi ve `../../arcade_bridge.js` betiği eklendi.
- Harici Google Fonts `<link>` etiketleri kaldırıldı; oyun sistemdeki monospace yazı tipi yedeğiyle çalışır.
- İsteğe bağlı OpenRouter yapay zekâ sohbeti, CSP'nin `connect-src 'self'` kuralı nedeniyle bu çevrimdışı pakette devre dışıdır. Oyun API anahtarı olmadan tamamen oynanabilir; vaka üretimi, sorgulama, delil panosu ve sonlar yerel olarak çalışır.
