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


NEXORA AI 2.1 — AI sohbet ekranı ve sunucu
================================================

Android uygulamasında NEXORA AI sekmesi eklendi. AI bağlantısı için server klasöründeki Node.js servisi internette HTTPS ile yayımlanmalıdır. Uygulamayı tek başına derlemek AI servisini otomatik yayımlamaz.

SUNUCUYU YAYINLAMA (YETİŞKİN DESTEĞİYLE)
1. Bu projeyi GitHub deposuna gönder.
2. Render gibi bir Node.js hosting hizmetinde kök dizin olarak `server` klasörünü seç veya projedeki render.yaml yapılandırmasını kullan.
3. Sunucunun gizli environment ayarına OPENAI_API_KEY ekle. Gerçek anahtarı APK, HTML, GitHub deposu veya sohbet içine yazma.
4. OPENAI_MODEL için varsayılan gpt-6.2-sol kullanılabilir. İstersen sağlayıcının hesabında erişilebilir başka bir model seçilebilir.
5. Yayınlanan HTTPS sunucu adresini kopyala.
6. APK içindeki NEXORA AI > Bağlantı ayarları bölümüne bu adresi girip kaydet.
7. GET /health adresi {"ok":true} veriyorsa sunucu çalışıyor demektir.

GELİŞTİRİCİ TESTİ
- Node.js 20 veya üzeri gerekir.
- server klasöründe: npm start
- Üretim ortamında OPENAI_API_KEY değişkeni sunucuya güvenli biçimde eklenmelidir.

ÖNEMLİ
- API anahtarı yalnızca sunucuda tutulur; Android istemcisine gönderilmez.
- Kamuya açık bir uygulamada sınırsız ve ücretsiz kullanım garanti edilemez. AI sağlayıcısının kota, fiyat ve hız sınırları geçerlidir. Sunucudaki IP tabanlı temel istek sınırı, hesabın kötüye kullanımını ve beklenmedik faturaları azaltmak içindir; günlük kullanıcı üyelik kotası değildir.
- AI kullanımı sağlayıcıya ücret çıkarabilir. 18 yaşından küçük kullanıcılar hesap ve faturalandırma işlemlerini ebeveyn/vasisinin izni ve yardımıyla yürütmelidir.
- Sohbet geçmişi cihazda yerel olarak tutulur. Sohbet içeriği yanıt oluşturmak için sunucuya ve AI sağlayıcısına iletilir.
- AI yanıtları hata içerebilir; önemli bilgi ve okul çalışmaları doğrulanmalıdır.
- Bu kaynak kodu hazırlandı; bulut sunucusu henüz dağıtılmadı ve gerçek API anahtarı eklenmedi.
