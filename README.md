# Direksiyon PC

Rampage V987 PACE direksiyonunun ayarlarını telefon yerine bilgisayardan yapmanı sağlayan Windows uygulaması. Kurulum yok, tek dosya.

### [⬇ DireksiyonPC.exe indir](https://github.com/Anilyldrmm/direksiyon-pc/releases/latest/download/DireksiyonPC.exe)

> [!IMPORTANT]
> **Bilgisayarında Bluetooth olmalı ve açık olmalı.** Uygulama direksiyona ayarları USB kablosundan değil, Bluetooth üzerinden (Bluetooth Low Energy) gönderir. Direksiyon USB ile takılı olsa bile Bluetooth olmadan uygulama ona bağlanamaz. Masaüstü bilgisayarında Bluetooth yoksa Bluetooth 4.0 veya üstü bir USB alıcı tak.

## Neler yapar

- **Oyunlar:** 15 hazır oyun ayarını tek tıkla direksiyona yükler. Kendi profillerini de kaydedebilirsin.
- **Ayarlar:** Dönüş açısı, kuvvet, yay, sönümleme, sürtünme ve atalet.
- **Tuşlar:** Direksiyondaki tuşlara başka bir tuş, klavye tuşu veya fare tıklaması atar.
- **Pedallar:** Gaz, fren ve debriyajın tepki eğrisini değiştirir.
- **Test:** Direksiyon açısını, pedalları, vitesi ve bastığın tuşları canlı gösterir.

## Gerekenler

- Windows 10 veya 11 (64 bit)
- Bluetooth 4.0 veya üstü (Bluetooth Low Energy destekli)
- Rampage V987 PACE direksiyon
- Microsoft Edge WebView2 Runtime. Windows 11'de hazır gelir. Uygulama açılmazsa [Microsoft'un sayfasından](https://developer.microsoft.com/microsoft-edge/webview2/) kur.

Uygulama yalnızca V987 PACE ile denendi.

## Kullanım

1. Direksiyonu güce ve USB ile bilgisayara tak.
2. Bilgisayarın Bluetooth'unu aç. Windows'un Bluetooth ayarlarından eşleştirme yapman gerekmez.
3. Telefondaki direksiyon uygulaması bağlıysa kapat. Direksiyon aynı anda tek cihaza bağlanır.
4. `DireksiyonPC.exe` dosyasını aç. Uygulama direksiyonu bulup kendisi bağlanır.

Windows ilk açılışta "Windows kişisel bilgisayarınızı korudu" uyarısı gösterebilir, çünkü dosya dijital olarak imzalı değil. Devam etmek için **Ek bilgi**, ardından **Yine de çalıştır** seçeneğine tıkla.

Profillerin, exe ile aynı klasördeki `DireksiyonPC-profiller.json` dosyasında durur. Başka bilgisayara geçerken iki dosyayı birlikte taşı.

## Bağlanmıyorsa

- Bilgisayarın Bluetooth'unun açık olduğuna bak.
- Telefondaki uygulamayı tamamen kapat.
- Direksiyonun fişini çekip yeniden tak.
- Bluetooth alıcısını direksiyona yakın bir USB girişine tak.

## Kaynaktan derleme

Windows SDK kurulu olmalı. PowerShell'de:

```powershell
powershell -ExecutionPolicy Bypass -File derle.ps1
```

## Not

Bu proje Rampage'in resmi uygulaması değildir. Marka adları, oyun adları ve oyun görselleri sahiplerine aittir. `lib` klasöründeki WebView2 dosyaları Microsoft'a aittir ve [kendi lisansıyla](lib/WebView2-LICENSE.txt) dağıtılır.
