# Yerel Dönüştürücü

PNG, JPEG, WebP ve HEIC görsellerini cihazda dönüştüren Türkçe bir uygulama. React ve TypeScript arayüzü, Vite ile statik web sitesi olarak derlenir. Tauri aynı arayüzü ve dönüştürme motorunu Windows ve macOS’ta çalıştırır.

## Yerelde çalıştırma

Node.js 24 LTS ve npm gerekir.

```sh
npm ci
npm run dev
```

Tarayıcıda `http://127.0.0.1:1420` adresini açın. `npm run check` TypeScript denetimini çalıştırır. `npm run build` üretim dosyalarını `dist/` dizinine yazar. `npm run preview` bu çıktıyı yerel olarak sunar.

## Desteklenen dönüşümler

| Kaynak | Hedefler |
| --- | --- |
| PNG | JPEG, WebP |
| JPEG (JPG, JPEG, JPE) | PNG, WebP |
| WebP | PNG, JPEG |
| HEIC (HEVC kodlamalı HEIC ve HEIF) | JPEG, PNG, WebP |

**Arka planı kaldır** seçeneği bu dört kaynak biçimiyle çalışır. Görseli ekledikten sonra seçeneği işaretleyip dönüştürün. Sonucu önizleyebilir ve saydam PNG olarak kaydedebilirsiniz. İlk kullanımda web sitesi model ve çalışma zamanı dosyalarını kendi adresinden indirir. Fotoğraf cihazda işlenir ve yüklenmez. Model belirgin bir ön planı ayırır. İnce saç tellerinde ve karmaşık arka planlarda sonuç görüntüye göre değişebilir.

Uygulama hedef kodlayıcıları çalışırken denetler. Örneğin bir WebView WebP çıktısı üretemiyorsa WebP hedef olarak görünmez. PNG ve WebP saydamlığı koruyabilir. JPEG’e dönüştürürken saydam alanlar beyaz yapılır. JPEG ve WebP için kayıplı kodlama kalitesi seçilebilir. Boyut, en-boy oranı korunarak %100, %75, %50 veya %25 olarak seçilir. Çıktıya kaynak dosyanın EXIF gibi metadata alanları kopyalanmaz. HEIC dosyasındaki ana fotoğraf dönüştürülür. Animasyonlu PNG ve WebP, HEIC görsel dizileri, GIF ve SVG desteklenmez.

Dosya başına 32 MiB, 24 megapiksel ve kenar başına 8.192 piksel sınırı vardır. Kuyrukta 40 dosya ve toplam 256 MiB, çıktı başına 64 MiB, bekleyen çıktılar için toplam 128 MiB sınırı uygulanır. Toplu iş sırasında görseller sırayla dönüştürülür. Çıktı belleği dolduğunda tamamlanan dosyaları kaydedip kuyruktan kaldırarak işleme devam edebilirsiniz.

Dosya içeriği, adları ve dönüşüm geçmişi cihazda kalır. Tarayıcı kaydı indirme olarak başlatır. Masaüstü sürümünde sistemin kaydetme penceresi açılır. Dosya listesi ve çıktılar uygulama oturumu boyunca bellekte tutulur. İndirme sayfası yalnızca siteye ait statik sürüm bilgisini okur ve kurulum dosyaları GitHub Releases üzerinden indirilir.

## GitHub Pages

1. Projeyi hedef GitHub deposunun `main` dalına gönderin.
2. Depoda **Settings → Pages → Build and deployment → Source** altında **GitHub Actions** seçin.
3. **Actions → Web sitesi → Run workflow** ile ilk yayını başlatın. `main` dalına sonraki gönderimler de yayını tetikler.

İş akışı Pages’in verdiği base path’i kullanır. Bu sayede hem `/<depo>/` altında hem kök adreste çalışır. İndirme sayfası site adresinin sonuna `#indir` eklenerek doğrudan açılabilir. Depoda iki kurulum dosyasını da içeren bir Release oluşunca iş akışı bağlantıları `release.json` içine yazar. İlk Release yayımlanana kadar sayfa kurulum dosyalarının erişilebilir olmadığını gösterir. [Vite Pages kılavuzu](https://vite.dev/guide/static-deploy#github-pages)

## Masaüstünde geliştirme ve paketleme

Her platformda Node.js 24 LTS, npm ve güncel Rust stable gerekir. Ardından projenin kökünde `npm ci` komutunu çalıştırın. [Tauri önkoşulları](https://v2.tauri.app/start/prerequisites/)

### Windows 10/11 x64

Visual Studio Build Tools ile **Desktop development with C++** iş yükünü ve bir Windows SDK kurun. Microsoft Edge WebView2 Runtime gerekir. Rust hedefi `x86_64-pc-windows-msvc` olmalıdır.

```powershell
npm run tauri -- dev
npm run tauri -- build --bundles nsis --target x86_64-pc-windows-msvc -- --locked
```

NSIS kurulum EXE’si `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/` altındadır. Paket mevcut kullanıcı için kurulur ve WebView2 eksikse Microsoft yükleyicisini indirir. [Tauri Windows paketleme](https://v2.tauri.app/distribute/windows-installer/)

### macOS 13.3 ve üzeri

Xcode Command Line Tools gerekir. Evrensel DMG paketi Apple Silicon ve Intel Mac’leri kapsar.

```sh
xcode-select --install
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run tauri -- dev
npm run tauri -- build --bundles dmg --target universal-apple-darwin -- --locked
```

DMG, `src-tauri/target/universal-apple-darwin/release/bundle/dmg/` altındadır. DMG’yi açıp uygulamayı **Uygulamalar** klasörüne sürükleyin. macOS paketi Apple Silicon uyumlu ad hoc imza kullanır. Apple noter onayı ve Windows dağıtım sertifikası gerektiğinde projeye ait imzalama bilgilerini CI ortamında yapılandırın. Mevcut paketler ilk açılışta işletim sistemi uyarısı gösterebilir. [Tauri macOS imzalama ve noter onayı](https://v2.tauri.app/distribute/sign/macos/) · [Tauri Windows imzalama](https://v2.tauri.app/distribute/sign/windows/)

## GitHub Release yayımlama

Sürüm artırırken `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` ve `src-tauri/Cargo.lock` içindeki proje sürümünü eşitleyin. Kilit dosyalarını npm ve Cargo ile güncelleyin. Sürüm commit’i `main` dalına ulaştıktan sonra eşleşen etiketi gönderin. Örneğin 0.2.0 için:

```sh
git tag v0.2.0
git push origin v0.2.0
```

**Masaüstü sürümü** iş akışı Windows EXE ve evrensel macOS DMG paketlerini ayrı çalıştırıcılarda derler. Her iki derleme başarılı olduğunda etiket için GitHub Release oluşturur ve dosyaları ekler. Başarılı iş akışının ardından **Web sitesi** güncel Release bağlantılarıyla tekrar yayımlanır.

Henüz yayımlanmamış bir etiketi yeniden paketlemek için **Actions → Masaüstü sürümü → Run workflow** ekranını kullanın. Var olan etiketi ve kullanılacak macOS çalıştırıcısını seçin. Derleme kaynakları belirtilen etiketten alınır.

## Yeni format ekleme

- `src/conversion/types.ts` format, ayar ve dönüştürücü sözleşmelerini tanımlar.
- `src/conversion/image-formats.ts` raster görselleri imzalarından tanır, piksel sınırlarını uygular ve animasyonları reddeder.
- `src/conversion/canvas-image.ts` cihazdaki kod çözme, boyutlandırma ve kodlamayı yapar.
- `src/conversion/heic-image.ts` HEIC dosyalarını algılar ve `heic-decoder.ts` içinde WebAssembly ile çözülen pikselleri ortak kodlayıcıya verir. Kod çözücü yalnızca bir HEIC dosyası açıldığında yüklenir.
- `src/conversion/registry.ts` format gruplarını, kaynak-hedef eşleşmelerini, hedefin ayarlarını ve kullanılabilirlik denetimlerini bir araya getirir. Yeni bir aile için algılayıcı ve motor ekleyip kayıtlarını buraya ekleyin. Arayüz hedef seçeneklerini bu kayıtlardan alır.
- `src/platform.ts` web indirmesini ve Tauri’nin yerel kaydetme penceresini yönetir.

Bağımlılık lisansları ve telif bildirimleri [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) ve [public/licenses](public/licenses) altında bulunur.
