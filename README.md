# Encriva Cloud

Kendi sunucunuzda çalışan, birlikte kullanılan bir uzak tarayıcı. Her oda sunucuda Tor ağına bağlı kendi Firefox ESR'sini açar; odadaki
herkes aynı ekranı canlı izler, sohbet eder ve izin verilenler tarayıcıyı sırayla kullanır.

> **Önce okuyun:** Tor yalnızca *uzak tarayıcının* internete çıkışını korur. Sizin sunucuya olan bağlantınız Tor'dan geçmez
> ve sunucu işletmecisi tarayıcıda olan her şeyi görebilecek konumdadır. **Anonimlik garantisi verilmez.**
> Ayrıntılar: [docs/SECURITY.md](docs/SECURITY.md).

## Neler var

- **Ortak tarayıcı:** WebRTC ile düşük gecikmeli görüntü ve ses (yalnızca TURN relay). WebRTC olmazsa, tarayıcı WebCodecs
  destekliyorsa WebSocket yoluna kendiliğinden geçer.
- **Kontrol:** aynı anda tek kişi kullanır, diğerleri "Kontrol iste" der. Oda sahibi ve moderatörler yetki verir, alır ve
  her an devralabilir. Oda sahipliği başka bir üyeye devredilebilir (alıcı onaylar).
- **Birlikte izleme:** oylamalı izleme sırası, emoji tepkileri, "buraya bak" imleç işaretleri (izleyici: tık, sürücü: Alt+tık),
  resim içinde resim.
- **Oda:** sohbet, katılımcılar, son 24 saatin etkinlik akışı, davet bağlantıları (isteğe bağlı süre ve kullanım sınırı), şifreli odalar,
  hareketsizlik ve azami süre uyarıları.
- **Mobil:** alttan açılan çekmeceler, dokunmatik kontrol ve isteğe bağlı dokunmatik yüzey modu (göreceli imleç, iki parmakla
  kaydırma, çift dokun-sürükle).
- **Klavye:** `?` kısayol listesi, `P` panel, `M` ses, `F` tam ekran, `Shift+Esc` klavyeyi uzak tarayıcıdan geri al.
- **Yönetim (`/admin`):** kullanıcılar, odalar, bildirimler (bekleyen bildirimi olan herkese açık odayı katılmadan izleme: canlı görüntü ve sohbet), canlı oturumlar, worker'lar; oda özelliklerini (sohbet, sıra, anket, mola, pano…) tek tek kapatma, yayın ayarlarını sabitleme, sınırlar, kayıt ve oda açmayı durdurma, yasal bilgiler, duyuru ve yönetici işlem kaydı.
- **Tarayıcı:** Firefox ESR + uBlock Origin Lite, tüm trafik Tor üzerinden. Geçmiş ve indirme kapalı. İstisna: tarayıcı hareketsizlikten kapanırsa açık sekmeler (ve her sekmenin geri/ileri sayfaları) "kaldığı yerden aç" için Redis'te en fazla 1 saat tutulur; yeniden açılınca, oda sonlandırılınca ya da süre dolunca silinir. Veritabanına veya diske yazılmaz. Başka eklenti kurulamaz. Varsayılan ana sayfa ve arama: Encriva.

## Mimari

```
apps/web_old   React + Vite + Tailwind + Radix/vaul arayüzü
apps/site      Astro tanıtım sitesi: ana sayfa ve yasal sayfalar (/, /gizlilik, /kosullar, /privacy, /terms)
apps/server    Bun + Elysia API, WebSocket hub, Better Auth, Drizzle (PostgreSQL), Redis
apps/worker    Xvfb + PulseAudio + Firefox ESR (oda başına bir süreç), internete yalnızca tor üzerinden çıkar (kontrol ağıyla backend/streamer'a ulaşır)
apps/streamer  GStreamer (H.264/VP8 + Opus), webrtcbin, girdi enjeksiyonu
infra/         tor, nginx, turn yapılandırmaları
```

Ayrıntılı akış: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Kurulum

Gereken: Docker + Docker Compose, ayrı bir makinede TURN sunucusu ([infra/turn](infra/turn)), önünde HTTPS sonlandıran bir
edge proxy.

```bash
cp .env.example .env
# .env: tüm change-me değerlerini değiştirin (openssl rand -hex 32), PUBLIC_URL ve TURN_URLS'i gerçek adreslerle
# doldurun. SMTP_URL ayarlıysa e-posta doğrulaması zorunlu olur; kullanmayacaksanız örnek değeri silin.
docker compose up -d --build
```

Arayüz `HTTP_BIND:HTTP_PORT` adresinde açılır (varsayılan `127.0.0.1:8080`); edge proxy'nizi buraya yönlendirin.
`ADMIN_EMAILS` içindeki hesaplar kayıt olunca yönetici olur.

### Önemli ayarlar

| Değişken | Anlamı |
|---|---|
| `MAX_ROOMS_PER_USER`, `MAX_SESSIONS_PER_USER`, `ROOM_MAX_MEMBERS` | Hesap ve oda sınırları |
| `SESSION_IDLE_MIN`, `SESSION_MAX_MIN` | Hareketsizlik ve azami oturum süresi (dakika) |
| `WORKER_MAX_SESSIONS` | Bir worker'daki oda sayısı. Güçlü izolasyon için `1` |
| `LOCK_QUALITY`, `LOCK_FPS`, `LOCK_CODEC`, `LOCK_VIEWPORT`, `LOCK_RESOLUTION` | Tüm odalarda sabit yayın ayarının başlangıç değeri (panelde kaydedilen değer önceliklidir); oda ayarlarından gizlenir, Hesap sayfasında kilitli olarak görünür. Mobil görünüm çözünürlüğü kendi belirler. |
| `ENCODER` | `auto`, donanım kodlayıcı varsa onu kullanır |
| `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_WEBHOOK_SECRET`, `POLAR_SERVER` | Premium aboneliği için Polar. Üçü de yoksa ödeme kapalıdır, yönetici Premium'u elle verebilir. `POLAR_SERVER=sandbox` (varsayılan) test ortamıdır; gerçek ödeme için `production` |

### Planlar ve ödeme

İki plan var: **Ücretsiz** ve **Premium**. Bir odanın sınırlarını (en yüksek kalite, FPS, katılımcı sayısı, yalnızca Premium'a açık özellikler) oda sahibinin planı belirler, izleyenlerin planı değil. Sınırlar `/admin/plans` sayfasından değişir; `/admin/stream` sayfasındaki üst sınırlar ve sabit değerler her zaman önce gelir. Ücretsiz bir oda sahibi 1080p veya 60 FPS isterse sunucu planın sınırına indirir.

Ödemeyi [Polar](https://polar.sh) satıcı (merchant of record) olarak alır: vergiyi ve faturayı o üstlenir, Türkiye'deki satıcılara Stripe Connect Express ile ödeme yapar. Kurulum:

1. Polar'da (test için [sandbox.polar.sh](https://sandbox.polar.sh)) aylık bir abonelik ürünü açın; kimliğini `POLAR_PRODUCT_ID` yapın.
2. `checkouts:write`, `customer_sessions:write` ve `subscriptions:write` izinli bir Organization Access Token'ı `POLAR_ACCESS_TOKEN` yapın.
3. Webhook olarak `https://<alan-adınız>/api/billing/webhook` adresini ekleyin, `subscription.*` olaylarını seçin ve verilen `whsec_…` sırrını `POLAR_WEBHOOK_SECRET` yapın.

Plan yalnızca imzası doğrulanan webhook ile açılıp kapanır. Bu sunucu kart bilgisi görmez; yalnızca Polar müşteri ve abonelik numarasını, abonelik durumunu ve dönem sonunu saklar (`user_plans` tablosu). Hesap silinince abonelik de Polar'da sonlandırılır. Polar'a hesabı tanımak için yalnızca hesap numarası ve e-posta gönderilir.

Yerelde gerçek Polar olmadan akışı denemek için: `docker compose exec backend bun scripts/polar-webhook-test.ts <e-posta> [active|canceled|revoked]` sahte imzalı bir webhook gönderir (`.env` içindeki `POLAR_WEBHOOK_SECRET` ile).

## Geliştirme

```bash
bun install --cwd apps/web_old && bun install --cwd apps/server
bun run typecheck
docker compose up -d --build backend frontend   # yalnızca değişen servisleri yeniden kur
```

Çalışan bir kurulumu uçtan uca denemek için (iki geçici hesap açar, oda kurar, davet eder, gerçek H.264 karelerini
bekler, kontrol/sahiplik devrini, Tor devresini ve profil resmini dener, sonra her şeyi siler):

```bash
bun run smoke                      # varsayılan http://localhost:8080
bun scripts/smoke.ts https://cloud.example.com
```

## Lisans

AGPL-3.0. Ayrıntılar: [LICENSE](LICENSE). Değiştirilmiş bir sürümü ağ üzerinden sunuyorsanız kaynak kodunu kullanıcılarınıza
açmanız gerekir.
# open-party
