# Open Party — Mimari

## Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0)
| Referans | Kullanım |
|---|---|
| `tor/` (alpine tor, SocksPort + SocksPolicy, IsolateSOCKSAuth) | `infra/tor/` — onion service kısmı **çıkarıldı** (spesifikasyon: onion yok). Her oda kendi SOCKS kimliğiyle ayrı devre alır. |
| `render/controller.js` (oturum başına süreç, tmpfs profil, PulseAudio null-sink, idle/hard timeout, sabit-zamanlı secret karşılaştırma) | `apps/worker/agent.ts` — CDP yok; kendi tarayıcımız (`apps/worker/browser`), Firefox ESR, Chromium, Brave ya da Tor Browser + Xvfb. |
| `render/seccomp.json` | `apps/worker/seccomp.json` — Firefox içerik sandbox'ı için user namespace'e izin veren profil. |
| `docker-compose.yml` internal ağlar (`render-ctl`, `render-egress`) | Aynı desen: worker'ın internete rotası yok, yalnızca `tor`'a ulaşır → **fail-closed**. |
| `src/live.ts` (JPEG-over-WS viewer) | WebRTC'ye geçildi; WS fallback H.264 Annex-B + WebCodecs. |

## Servisler
```
 internet ──HTTPS──> [ayrı edge reverse proxy] ──> nginx ──> frontend (statik)
                                                     └──> backend (Elysia, :3000)  ── postgres, redis
 backend ──ctl(internal)──> worker   (Xvfb + PulseAudio + odanın tarayıcısı, oda başına 1)
 backend ──ctl(internal)──> streamer (GStreamer webrtcbin + xdotool + xclip)
 worker ──egress-tor(internal)──> tor ──> Tor ağı       (worker'ın başka rotası YOK)
 worker ──ctl(internal)──> streamer:1080 (exit.ts) ──> doğrudan | WARP | proxy | TURN makinesi:3480 ──> site   (yalnızca panelde seçilirse)
 streamer ──media──> harici TURN (relay-only)  <── tarayıcılar
 worker ⇄ streamer : paylaşılan volume (/run/ow: X11 unix soketi + pulse soketi)
```
* **worker**: yalnızca `ctl` ve `egress-tor` (ikisi de `internal: true`). Tor düşerse tarayıcının hiçbir çıkışı yoktur. Süper Admin panelden başka bir çıkış yolu seçerse (`apps/server/src/exit.ts`) backend bunu sağlık denetiminde iki tarafa da söyler; yeniden başlayan bir container birkaç saniyede tekrar öğrenir.
* **streamer**: X ekranını ve pulse kaynağını unix soketlerinden okur, kodlar, TURN üzerinden yollar. Yakalama ve H.264 kodlama `opscreen.c` içinde: yalnızca değişen alanları okur, boşta kalan işlemciye göre kaliteyi ayarlar, yetmezse kare hızını yarıya indirip tarayıcıya da söyler (`/tmp/.X11-unix/rate-<ekran>`). Web içeriği burada çalışmaz.
* **TURN** origin dışında ayrı sunucuda (`infra/turn/`). Hem streamer hem istemci `iceTransportPolicy: relay` kullanır; ziyaretçi yalnızca TURN IP'sini görür.

## Akış
1. Kullanıcı oda açar → `rooms` satırı. Birisi odaya girince backend Redis'te kilit alır, en az yüklü worker/streamer çiftini seçer (oda o sunucunun tarayıcısıyla açılır: `workers.browser`), `POST worker/sessions` (Xvfb :N, pulse, tarayıcı profili tmpfs). ve `POST streamer/sessions`.
2. İstemci `/api/rooms/:id/ws` (cookie oturumu + oda yetkisi). Backend her izleyici için streamer'dan bir webrtcbin dalı ister; SDP/ICE backend üzerinden aktarılır. Tek kodlayıcı, `tee` ile tüm izleyicilere (ortak görüntü/ses).
3. Girdi: kontrol yetkisi olan kullanıcının olayları → backend doğrular, sınırlar → streamer `xdotool -` stdin.
4. WebRTC olmazsa: `?mode=ws` → streamer'ın appsink dalı H.264 AU'ları → binary WS → WebCodecs.

5. Sesli/kameralı sohbet: tarayıcılar arası WebRTC (kişi sınırı yok, herkes herkese, yalnızca TURN). Backend yalnızca kimin içeride olduğunu tutar ve sinyali taşır (`apps/server/src/voice.ts`). N kişi N×(N-1) TURN tahsisi açar (20 kişi: 380), her biri bir port ister; TURN'ün port aralığı geniş, `total-quota` kapalıdır. Kalabalıklaştıkça tarayıcı kişi başına bit hızını ve görüntü boyutunu düşürür, yükleme toplamda ~1,5 Mbit/s'de kalır.
6. Ev interneti: masaüstü uygulaması (`apps/desktop`, Rust + GPUI) `/api/desktop/tunnel` WebSocket'ini açar, backend onu odanın worker'ına bağlar, worker'daki oda aktarıcısı bağlantıları oraya çoklar (`apps/worker/relay.ts`).
7. Bildirimler: `apps/server/src/push.ts` Web Push gönderir (oda açılınca, film gecesi planlanınca ve bir saat kala). Tarayıcı tarafı `apps/web/src/lib/push.ts` ve `apps/web/public/sw.js`; service worker hiçbir şeyi önbelleğe almaz.

## Durum (Redis)
`ow:room:<id>:session` (worker, display, başlangıç, son aktivite), `ow:worker:<id>` (heartbeat TTL 15s), `ow:user:<id>:sessions` (kullanıcı başına sınır), `ow:rl:*` (rate limit). Sweeper her 10s: idle timeout, max süre, ölü worker → crash recovery (oda yeniden başlatılır, istemciler otomatik yeniden bağlanır).

## Ölçek
Tek sunucuda tüm servisler. Yatay: ek `worker`+`streamer` çiftleri `WORKER_ID` ile kaydolur (heartbeat), backend durumsuzdur (Redis + Postgres), birden çok backend replikası çalışabilir; oda WS'leri Redis pub/sub ile odayı tutan replikaya yönlendirilmez — her oda bir backend'e "sahip" kilidiyle bağlanır ve olaylar pub/sub ile yayılır.

## Panelden güncelleme
Hiçbir konteynere Docker erişimi verilmez. Panel (yalnızca Super Admin) `ops/ask/update` adında boş bir dosya bırakır; makinenin kendi systemd servisi (`openparty agent`, install.sh kurar) bunu görüp normal `openparty update` komutunu çalıştırır ve durumu `ops/state/state.json` dosyasına yazar. Konteynerler bu dosyayı yalnızca okuyabilir. Paneli ele geçiren biri en fazla en yeni sürümün kurulmasını isteyebilir. Uzak yayın sunucularına aynı istek streamer ajanı üzerinden gider (`/machine`, `/machine/update`).
Çalışan ve en yeni sürüm, CI'ın imajlara koyduğu etiketlerden okunur (`updates.ts`). Dokploy kurulumları ve systemd'siz makineler panelden güncellenemez.
Yalnızca TURN çalıştıran makineye dışarıdan ulaşılmaz: "güncelle" isteğini, şifrelerini sorduğu `POST /api/turn/sync` cevabında alır (`update <istek>`, her istek bir kez), ne durumda olduğunu da aynı istekle bildirir (`x-state`). Sürümü, indirdiği dosyaların commit'idir (`ops/version`).

Yeni TURN sunucusu: Süper Admin panelde kod üretince iki saat içinde ilk kez görünen makine "eklenen" sayılır. Backend 3478'den röle alabildiği anda adresini kullanıma koyar (`join`, `turn.ts`); port kapalıysa her eşitlemede yeniden dener.

## TURN şifresi
coturn şifreleri komut satırından değil bellekteki küçük bir veritabanından okur (`infra/turn/start.sh`), bu yüzden yeniden başlamadan değişir. TURN makinesindeki servis 15 saniyede bir `POST /api/turn/sync` ile hangi şifreleri tutması gerektiğini sorar ve elindekilerin özetini bildirir; anahtarı sunucu kodundan gelir. Yeni şifre, dinleyen bütün TURN makineleri onu alana kadar kullanılmaz; eskisi, onunla verilmiş 6 saatlik kimlikler bitene kadar geçerli kalır. API her adrese gerçekten bağlanıp (`turncheck.ts`) "cevap yok" ile "şifre yanlış" durumunu ayırır.

## Bilinçli sınırlar (dürüst notlar)
* Tarayıcının kimliği değiştirilmez, Marionette/WebDriver/CDP açılmaz (navigator.webdriver sızdırır). Bu yüzden **sekme listesi ve URL**, tarayıcının kendi araç çubuğundan yayında görünür; üst bardaki kontroller (yeni/kapat/önceki/sonraki sekme, geri/ileri/yenile, adres) klavye kısayollarıyla gerçek tarayıcıyı sürer. Etkin sekme başlığı X pencere adından okunur.
* "Mobil görünüm" = dar pencere (letterboxing dahil); mobil UA taklidi yapılmaz.
* Aynı worker içindeki odalar ayrı süreç, ayrı profil, ayrı Xvfb, ayrı SOCKS devresidir; çekirdek düzeyinde ayrı kullanıcı değildir. Daha güçlü izolasyon için oda başına bir worker container'ı çalıştırın (`WORKER_MAX_SESSIONS=1`, birden çok worker).
