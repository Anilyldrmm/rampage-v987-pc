# Rampage V987 PC (Unofficial): V987 PACE direksiyon ayar programı

Rampage V987 PACE direksiyonunun telefondaki **Racing Wheel** ayar uygulamasının Windows için yapılmış, resmi olmayan PC portu. Dönüş açısı, force feedback, tuş atama ve pedal ayarlarını telefona gerek kalmadan bilgisayardan yaparsın. Ücretsiz, kurulum yok, tek dosya.

### [⬇ Rampage V987 PC'yi indir (Windows 10 / 11)](https://github.com/Anilyldrmm/rampage-v987-pc/releases/latest/download/RampageV987PC.exe)

> **ÖNEMLİ: Bilgisayarında Bluetooth olmalı ve açık olmalı.** Program direksiyona ayarları USB kablosundan değil, Bluetooth üzerinden (Bluetooth Low Energy) gönderir. Direksiyon USB ile takılı olsa bile Bluetooth olmadan program ona bağlanamaz. Bilgisayarında Bluetooth yoksa Bluetooth 4.0 veya üstü bir USB alıcı tak.

## Neler yapar

- **Oyunlar:** 15 hazır oyun ayarını tek tıkla direksiyona yükler: Assetto Corsa, Assetto Corsa Competizione, Euro Truck Simulator 2, Forza Horizon 5, F1 2020-2023, WRC, rFactor 2 ve diğerleri. Kendi profillerini de kaydedebilirsin.
- **Ayarlar:** Dönüş açısı, kuvvet (force feedback), yay, sönümleme, sürtünme ve atalet.
- **Tuşlar:** Direksiyondaki tuşlara başka bir tuş, klavye tuşu veya fare tıklaması atar.
- **Pedallar:** Gaz, fren ve debriyajın tepki eğrisini değiştirir.
- **Test:** Direksiyon açısını, pedalları, vitesi ve bastığın tuşları canlı gösterir.
- **Modele göre çizim:** Bağladığın direksiyonun çizimi görünür. V987, GT987, W270, XR1, 1080RS, G500, MWH-RSX, V995, PXN V10 ve V99 ürün fotoğraflarına bakılarak çizildi. Diğer modeller V987 çizimiyle açılır. Gerçek cihazda yalnızca V987 PACE denendi.

## Gerekenler

- Windows 10 veya 11 (64 bit)
- Bluetooth 4.0 veya üstü (Bluetooth Low Energy destekli)
- Rampage V987 PACE veya aşağıdaki [uyumlu modellerden](#hangi-direksiyonlarla-çalışır) biri
- Microsoft Edge WebView2 Runtime. Windows 11'de hazır gelir. Program açılmazsa [Microsoft'un sayfasından](https://developer.microsoft.com/microsoft-edge/webview2/) kur.

## Hangi direksiyonlarla çalışır

| Model | Durum |
| --- | --- |
| Rampage V987 PACE | Denendi, çalışıyor |
| Bluetooth adı `FFB WHEEL` ile başlayanlar: V980, V981, V983, V985, V987, V1500, GT987, X5, GX, PCYES W270, RYUNIX XR1, NITRO 3-BT ve benzerleri | Telefon uygulamasında aynı bağlantı kodunu kullanır, çalışması beklenir ama denenmedi |
| PXN V10, PXN V99, FORCE V995 | Telefon uygulamasında aynı bağlantı kodunu kullanır, çalışması beklenir ama denenmedi |
| PXN V12, V12 Lite, VD6, VD10 ve `DD WHEEL` modelleri | Çalışmaz, farklı bir bağlantı kodu kullanır |

Denenmemiş bir modelde programı kullandıysan sonucu [Issues](https://github.com/Anilyldrmm/rampage-v987-pc/issues) sayfasına yazabilirsin.

## Kullanım

1. Direksiyonu güce ve USB ile bilgisayara tak.
2. Bilgisayarın Bluetooth'unu aç. Windows'un Bluetooth ayarlarından eşleştirme yapman gerekmez.
3. Telefondaki direksiyon uygulaması bağlıysa kapat. Direksiyon aynı anda tek cihaza bağlanır.
4. `RampageV987PC.exe` dosyasını aç. Program direksiyonu bulup kendisi bağlanır.

Windows ilk açılışta "Windows kişisel bilgisayarınızı korudu" uyarısı gösterebilir, çünkü dosya dijital olarak imzalı değil. Devam etmek için **Ek bilgi**, ardından **Yine de çalıştır** seçeneğine tıkla.

Profillerin, exe ile aynı klasördeki `DireksiyonPC-profiller.json` dosyasında durur. Başka bilgisayara geçerken iki dosyayı birlikte taşı.

## Sık sorulanlar

### Rampage V987 ayarları bilgisayardan yapılır mı?

Evet, bu programla yapılır. Telefondaki uygulamanın direksiyon ayarları, tuş atama, pedal eğrisi ve test ekranı burada da var.

### Telefondaki uygulama ayar gönderirken takılıyor, ne yapabilirim?

Telefondaki uygulamayı kapat ve ayarları bu programdan gönder. Program bir profili yükledikten sonra direksiyondan geri okuyup doğrular.

### Rampage V987 driver (sürücü) arıyorum, bu o mu?

Hayır, bu bir ayar programı. Oyunların direksiyonu tanıması için bu programa gerek yok. Program yalnızca direksiyonun içindeki ayarları değiştirir. Ayarlar direksiyona yazılır, oyun oynarken programın açık olması gerekmez.

### Direksiyon bağlanmıyor

- Bilgisayarın Bluetooth'unun açık olduğuna bak.
- Telefondaki uygulamayı tamamen kapat.
- Direksiyonun fişini çekip yeniden tak.
- Bluetooth alıcısını direksiyona yakın bir USB girişine tak.

## English

Unofficial Windows PC port of the **Racing Wheel** mobile app for the **Rampage V987 PACE** force feedback steering wheel. Change rotation angle, force feedback, button mapping and pedal curves from your PC, load game presets, and test every input live. Other `FFB WHEEL` models, the PXN V10 and the PXN V99 use the same connection code in the mobile app and are expected to work, but only the V987 PACE has been tested. **Your PC must have Bluetooth (BLE) turned on**, because settings are sent over Bluetooth, not USB. The interface is in Turkish. [Download RampageV987PC.exe](https://github.com/Anilyldrmm/rampage-v987-pc/releases/latest/download/RampageV987PC.exe).

## Kaynaktan derleme

Windows SDK kurulu olmalı. PowerShell'de:

```powershell
powershell -ExecutionPolicy Bypass -File derle.ps1
```

## Not

Bu proje Rampage'in veya PXN'in resmi uygulaması değildir. Marka adları, oyun adları ve oyun görselleri sahiplerine aittir. `lib` klasöründeki WebView2 dosyaları Microsoft'a aittir ve [kendi lisansıyla](https://github.com/Anilyldrmm/rampage-v987-pc/blob/main/lib/WebView2-LICENSE.txt) dağıtılır.
