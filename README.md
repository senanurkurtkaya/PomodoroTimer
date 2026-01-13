# 🍅 Pomodoro Timer

Next.js App Router ile geliştirilmiş, modern ve özellik dolu bir Pomodoro timer uygulaması.

## ✨ Özellikler

### ⏱️ Timer
- **25/5 Döngüsü**: Varsayılan olarak 25 dakika odaklanma, 5 dakika mola
- **Otomatik Mod Değişimi**: Süre bitince otomatik olarak odaklanma ve mola arasında geçiş
- **Drift-Free Timer**: `Date.now()` tabanlı zamanlama ile hassas zaman takibi
- **Otomatik Başlatma**: İsteğe bağlı olarak mod değişince otomatik başlatma

### 🎮 Kontroller
- **Başlat/Duraklat**: Timer'ı kontrol etme
- **Sıfırla**: Mevcut modu başa alır ve süreyi varsayılana döndürür
- **Geç**: Mevcut modu bitmiş sayıp diğer moda geçer
- **mm:ss Formatı**: Kalan süre net bir şekilde gösterilir

### 🔊 Ses ve Bildirimler
- **Web Audio API Beep**: Harici dosya olmadan, Web Audio API ile üretilen beep sesi
- **Ses Açma/Kapama**: localStorage'da saklanan ses ayarı
- **Desktop Bildirimleri**: Session bitince desktop notification (opsiyonel)
- **Güvenli Bildirim İsteği**: Secure context (HTTPS/localhost) gerektirir

### 📊 İstatistikler
- **Günlük Takip**: Her gün için odaklanma süresi, mola süresi ve tamamlanan pomodoro sayısı
- **Son 7 Gün**: Geçmiş 7 günün detaylı istatistikleri
- **localStorage**: Tüm veriler tarayıcıda saklanır
- **İstatistik Sıfırlama**: Onay ile tüm istatistikleri sıfırlama

### 🎨 UI/UX
- **Modern Tasarım**: Tailwind CSS ile şık ve responsive arayüz
- **Mod Renklendirme**: Odaklanma (kırmızı) ve mola (yeşil) için farklı renkler
- **Responsive**: Mobil ve masaüstü uyumlu

## 🚀 Kurulum

### Gereksinimler
- Node.js 18+ 
- npm veya yarn

### Adımlar

1. **Bağımlılıkları yükleyin:**
```bash
npm install
```

2. **Geliştirme sunucusunu başlatın:**
```bash
npm run dev
```

3. **Tarayıcıda açın:**
```
http://localhost:3000
```

## 📁 Proje Yapısı

```
pomodoro-next/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx             # Ana sayfa
│   │   └── globals.css          # Global stiller
│   ├── components/
│   │   └── Pomodoro.tsx         # Ana Pomodoro bileşeni (use client)
│   └── lib/
│       ├── storage.ts           # localStorage yardımcıları
│       ├── time.ts              # Zaman formatlama
│       └── stats.ts             # İstatistik yönetimi
├── package.json
├── tsconfig.json
├── tailwind.config.js
├── next.config.js
└── README.md
```

## 🔧 Teknik Detaylar

### Timer Doğruluğu
Timer, `setInterval` ile saniye azaltma yerine `Date.now()` tabanlı bir yaklaşım kullanır:
- Başlatıldığında: `endTime = Date.now() + remainingMs`
- Her tick'te: `remaining = max(0, endTime - Date.now())`
- Tick frekansı: 250ms
- Bu yaklaşım, tarayıcı sekmesi arka planda olsa bile drift'i önler

### State Yönetimi
Harici state kütüphanesi (Redux, Zustand) kullanılmaz. Sadece React'in built-in `useState` ve `useEffect` hook'ları kullanılır.

### SSR/CSR
- `Pomodoro` bileşeni `'use client'` direktifi ile işaretlenmiştir
- localStorage erişimleri `typeof window !== 'undefined'` kontrolü ile korunur
- Private mode ve SSR durumları try/catch ile güvenli şekilde handle edilir

### Bildirimler
- Desktop bildirimleri için secure context (HTTPS veya localhost) gereklidir
- Permission reddedilirse uygulama bozulmaz, sadece bildirimler çalışmaz
- Kullanıcı izin vermek için "İzin İste" butonunu kullanabilir

### İstatistik Takibi
- Her tick'te (250ms) delta saniye hesaplanır
- Aktif moda göre (focus/break) ilgili istatistik artırılır
- Veriler `YYYY-MM-DD` formatında tarih anahtarları ile saklanır
- Her gün için: `focusSeconds`, `breakSeconds`, `pomodorosCompleted`

## 🎯 Kullanım

1. **Timer'ı Başlatın**: "Başlat" butonuna tıklayın
2. **Ayarları Yapın**: Ses, bildirim ve otomatik başlatma ayarlarını düzenleyin
3. **İstatistikleri Takip Edin**: Günlük ve haftalık istatistikleri görüntüleyin
4. **Modları Kontrol Edin**: "Geç" butonu ile modları manuel olarak değiştirin

## 📝 Notlar

- **Bildirimler**: Desktop bildirimleri için tarayıcı izni gereklidir. İlk kullanımda "İzin İste" butonuna tıklayın.
- **Secure Context**: Bildirimler sadece HTTPS veya localhost'ta çalışır.
- **Private Mode**: Bazı tarayıcılarda private mode'da localStorage çalışmayabilir. Uygulama bu durumu handle eder.
- **Veri Saklama**: Tüm veriler tarayıcının localStorage'ında saklanır. Tarayıcı verilerini temizlerseniz istatistikler sıfırlanır.

## 🛠️ Geliştirme

```bash
# Geliştirme modu
npm run dev

# Production build
npm run build

# Production sunucusu
npm start

# Lint kontrolü
npm run lint
```

## 📄 Lisans

Bu proje eğitim amaçlıdır.

