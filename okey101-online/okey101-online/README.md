# 101 Okey (online)

Ek paket gerektirmez. Node.js 18 veya üstü yeterlidir.

## Kendi bilgisayarında deneme
1. https://nodejs.org adresinden Node.js (LTS) kur.
2. Zip dosyasını aç.
3. Klasörün içinde terminal aç (Windows: klasörün adres çubuğuna `cmd` yazıp Enter).
4. `node server.js` yaz.
5. Tarayıcıda http://localhost:3000 adresini aç.

İkinci oyuncuyu denemek için davet linkini gizli pencerede aç.
`localhost` linki yalnızca senin bilgisayarında çalışır. Aynı Wi-Fi'daki arkadaşların için
linkteki `localhost` yerine bilgisayarının yerel IP adresini yaz (ör. http://192.168.1.20:3000).

## Herkese açık yayın (örnek: Render)
1. https://github.com üzerinde yeni bir depo aç, bu klasörün İÇİNDEKİ her şeyi yükle
   (`public` klasörü de klasör olarak gitmeli).
2. https://render.com üzerinde GitHub hesabınla giriş yap, "New" > "Web Service" seç ve depoyu bağla.
3. Ayarlar: Language = Node, Build Command = `npm install`, Start Command = `node server.js`.
4. Yayın bitince verilen adresi aç, "Online Oyun" de, davet linkini arkadaşlarına gönder.

Menü adları ve ücret koşulları zamanla değişebilir; güncelini sitenin kendi sayfasından kontrol et.
Node çalıştıran başka bir hizmet ya da kendi sunucun da olur. Sunucu `PORT` ortam değişkenini kullanır.

## Bilinmesi gerekenler
- Odalar bellekte tutulur: sunucu yeniden başlar ya da uyku moduna geçerse oyun ve skorlar silinir.
- Tek bir sunucu kopyası çalıştır (birden fazla kopya odaları paylaşmaz).
- Sayfayı yenileyen oyuncu aynı koltuğa döner. Bağlantısı kopan oyuncunun sırasında 15 saniye beklenir,
  sonra onun yerine otomatik oynanır.
- Boş koltuklarda botlar oynar. Oyun başladıktan sonra linkle gelen, bir botun yerine geçer.
