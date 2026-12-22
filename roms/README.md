# Arcade ROM Kütüphanesi

Bu klasör GitHub Pages'teki **Arcade → EmulatorJS** kartının otomatik ROM kütüphanesidir.

## ROM nasıl eklenir?

1. GitHub'da bu `roms/` klasörüne gir.
2. **Add file → Upload files** ile ROM dosyalarını yükle ve **Commit changes** yap.
3. `.github/workflows/scan-roms.yml` otomatik çalışır ve `roms/manifest.json` dosyasını günceller.
4. GitHub Pages yayını tamamlanınca (genelde 1-2 dakika) Telegram → **OSINT Studio → Arcade → EmulatorJS** ekranındaki **GitHub ROM kütüphanesi** listesinde görünür. Bir ROM'a dokunduğunda indirilip doğru çekirdekle otomatik başlar.

Alt klasörler desteklenir; manifest göreli yolları tarar. `manifest.json` dosyasını elle düzenlemeye gerek yoktur, workflow günceller.

## Otomatik algılanan uzantılar

| Sistem | Uzantılar | Çekirdek |
|---|---|---|
| Game Boy Advance / GB / GBC | `.gba`, `.gb`, `.gbc` | `mgba` |
| Super Nintendo | `.sfc`, `.smc` | `snes9x` |
| Nintendo 64 | `.z64`, `.n64`, `.v64` | `mupen64plus_next` |
| PlayStation 1 | `.chd`, `.pbp`, `.img` | `pcsx_rearmed` |

`.zip`, `.7z`, `.cue`, `.bin` dosyaları otomatik listeye girmez; EmulatorJS ekranındaki manuel **ROM dosyası seç** akışıyla açılabilir. PS1 için tek dosyalık `.chd`, `.pbp` veya `.img` önerilir.

## Sınırlar

- GitHub tek dosya sınırı 100 MB'dır; web arayüzünden yükleme çoğu zaman 25 MB ile sınırlıdır. Daha büyük dosyalar için `git push` gerekir.
- GitHub Pages sitesinin toplam boyutu yaklaşık 1 GB ile sınırlıdır.
- Çok büyük veya bozuk dosyalar tarayıcıda açılmayabilir.

## Yasal uyarı

Bu depo **herkese açıktır**. Buraya yalnızca yasal olarak dağıtma hakkına sahip olduğun ROM'ları koy:

- Homebrew / açık kaynak / public domain oyunlar
- Kendi yasal dump'ların (ancak herkese açık depoya koymak dağıtım sayılacağı için yalnızca lisansı izin veriyorsa)

Ticari telifli ROM'ları herkese açık depoya yüklemek telif ihlalidir ve GitHub telif bildirimiyle kaldırılabilir.

## Örnek ROM

`ucity.gbc` — **uCity** (Game Boy Color), AntonioND tarafından geliştirilmiş açık kaynak bir şehir kurma oyunudur; **GPL-3.0** lisansıyla dahil edilmiştir. Kaynak: https://github.com/AntonioND/ucity — lisans metni: `ucity-gpl-3.0.txt`.
