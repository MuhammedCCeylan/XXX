# NOTICE — EmulatorJS

- **Bileşen:** EmulatorJS **4.2.3** (stable) — [EmulatorJS/EmulatorJS](https://github.com/EmulatorJS/EmulatorJS)
- **Lisans:** GNU General Public License v3.0 — tam metin `LICENSE` dosyasındadır (35.111 bayt).
- **Kaynak:** https://github.com/EmulatorJS/EmulatorJS (sürüm v4.2.3) ve resmî CDN `https://cdn.emulatorjs.org/stable/data/`
- **Tür:** Tarayıcı tabanlı RetroArch/libretro ön yüzü; WebAssembly çekirdekleriyle GBA, SNES, N64 ve PS1 emülasyonu.

## Pakete dahil edilen EmulatorJS dosyaları

- `data/loader.js`, `data/emulator.min.js`, `data/emulator.min.css`, `data/version.json`
- `data/compression/`: `extract7z.js`, `extractzip.js`, `libunrar.js`, `libunrar.wasm`
- `data/localization/`: `en-US.json`, `tr-TR.json`
- `data/cores/`: `mgba`, `snes9x`, `mupen64plus_next`, `pcsx_rearmed` çekirdeklerinin `-wasm`, `-legacy-wasm`, `-thread-wasm`, `-thread-legacy-wasm` `.data` paketleri ve `reports/*.json` raporları

## Çekirdekler ve üçüncü taraf lisansları

| Çekirdek | Sistem | Üst kaynak | Lisans (özet) |
|---|---|---|---|
| `mgba` | Game Boy Advance / GB / GBC | mGBA | MPL-2.0 |
| `snes9x` | Super Nintendo | Snes9x | Snes9x lisansı (özgür kullanım, ticari dağıtım kısıtları için üst kaynağa bakın) |
| `mupen64plus_next` | Nintendo 64 | Mupen64Plus | GPL-2.0+ / GPL-3.0 (çekirdek paketine göre) |
| `pcsx_rearmed` | PlayStation | PCSX-ReARMed | GPL-2.0+ |

Çekirdeklerin tam lisans metinleri ilgili `.data` arşivlerinin içinde ve üst kaynak repolarında bulunur; EmulatorJS GPL-3.0 altında bu çekirdekleri organize eder. Bu paket, EmulatorJS kaynak kodunu değiştirmeden yerel/çevrimdışı kullanım için yeniden dağıtır.

## Bu pakete özel değişiklikler

- `emulator.min.js` içindeki sürüm denetimi URL'si (`https://cdn.emulatorjs.org/stable/data/version.json`) yerel `data/version.json` yoluna çevrildi; böylece çevrimdışı CSP (`connect-src 'self'`) altında harici istek denenmez.
- Çevrimdışı Arcade sözleşmesi için sarmalayıcı `index.html` başına Content-Security-Policy meta etiketi (`'wasm-unsafe-eval'` ve `blob:` izinleriyle) ve `../../arcade_bridge.js` betiği eklendi.
- Emscripten ile derlenmiş WASM çekirdek glue'su (`cwrap` vb.) çalışma anında `eval` kullandığından, yalnız bu oyunun CSP'sinde `script-src` için `'unsafe-eval'` istisnası gerekir; `default-src 'self'`, `object-src 'none'`, `connect-src 'self' blob: data:` ve `worker-src 'self' blob:` kısıtları aynen korunur (harici ağ erişimi yoktur). Bu istisna `tests/test_arcade.py` içinde yalnız `emulatorjs` oyununa tanınır.
- ROM dosyaları pakete **dahil edilmez**; kullanıcı kendi cihazından seçer ve dosya yalnızca tarayıcı içinde `blob:` URL'siyle açılır.
- Harici bağlantılar (CDN yedek indirme yolu, bilgi URL'leri) CSP `connect-src 'self'` nedeniyle kullanılmaz; tüm gerekli dosyalar `data/` altında yereldir.
