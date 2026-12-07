NEXORA STORE - ANDROID APK KAYNAK PROJESI

Bu paket, mevcut NEXORA STORE HTML arayuzunu Android WebView uygulamasina sarar.
APK bu ZIP'in icinde hazir bulunmaz; GitHub Actions ile derlenir.

GEREKSINIM:
- GitHub hesabi
- Proje dosyalarini yeni bir GitHub deposuna yuklemek
- Actions sekmesinden Build NEXORA STORE APK akisinin tamamlanmasini beklemek

GITHUB ILE APK OLUSTURMA:
1. GitHub'da yeni, bos bir repository olustur.
2. Bu ZIP'i ac ve icindeki tum dosyalari (app, .github, build.gradle,
   settings.gradle, gradle.properties, README_TR.txt) deponun ana dizinine yukle.
3. GitHub deposunda Actions sekmesini ac.
4. "Build NEXORA STORE APK" akisini secip Run workflow de.
5. Islem basarili olunca calismanin Artifacts bolumunden NEXORA-STORE-APK
   paketini indir. ZIP icindeki app-debug.apk dosyasi APK'dir.

NOTLAR:
- Bu bir debug APK'dir; test/kişisel kullanım içindir, Play Store yayını için
  imzalı release paketi ve mağaza hazırlıkları ayrıca gerekir.
- Mevcut araçlar HTML uygulamasındaki özelliklerdir. Bu paket tek başına
  200 özellik eklemez; var olan arayüzü Android uygulaması içinde açar.
- Paket internet izni istemez; uygulama içeriği assets klasöründen yerel açılır.


NEXORA STORE – OKUL ARAÇLARI GÜNCELLEMESİ
- Açılış ekranına hızlı hesap makinesi eklendi.
- Çarpım tablosu alıştırması eklendi.
- Kesir hesaplayıcı eklendi.
- Yüzde bulma aracı eklendi.
- Temel geometri yardımcısı eklendi.
- Mevcut araçlar, favoriler, notlar ve görev listesi korunmuştur.
