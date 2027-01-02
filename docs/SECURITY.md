# Open Party — Güven modeli ve gizlilik sınırları

> **Anonimlik garantisi verilmez.** Open Party, Tor ağına bağlı bir Firefox ESR'yi *sizin* bilgisayarınızda değil, *bir sunucuda* çalıştırır.
> O sunucuyu işleten kişi ya da kurum, tarayıcıda olan her şeyi görebilecek konumdadır. Bu belge kimin neyi görebildiğini,
> neyin saklandığını ve neyin saklanmadığını anlatır. Okumadan hassas bir iş için kullanmayın.

## 1. Trafik nereden geçer

```
 Siz (tarayıcı) ──HTTPS/WSS──> edge proxy ──> nginx ──> backend  (hesap, oda, sohbet, kontrol olayları)
 Siz (tarayıcı) <──WebRTC (yalnızca TURN relay)── streamer      (görüntü + ses)
 Siz (tarayıcı) <──WSS (yedek yol)── backend <── streamer         (WebRTC çalışmazsa görüntü + ses)
                                                    │
 worker: tarayıcı ──(yalnızca iç ağ)──> tor ──> Tor ağı ──> ziyaret edilen site
```

| Yol | Neden geçer | Kim görür |
|---|---|---|
| Sizin cihazınız → Open Party sunucusu | Arayüz, sohbet, fare/klavye olayları, görüntü akışı | Sunucu işletmecisi ve ağ yolu (IP adresiniz, bağlantı saatleriniz). **Bu yol Tor'dan geçmez.** |
| Sizin cihazınız ↔ TURN | WebRTC görüntü/ses | TURN işletmecisi (IP adresiniz, trafik hacmi). Medya DTLS-SRTP ile şifrelidir. |
| Sizin cihazınız ↔ Open Party sunucusu (WebSocket yedeği) | WebRTC kurulamazsa görüntü/ses | Sunucu işletmecisi; TURN kullanılmaz. |
| Uzak tarayıcı → site | Sitenin kendisi | Site, Tor çıkış düğümünün IP'sini görür; sizin IP'nizi ya da sunucunun IP'sini görmez. |

**Tor yalnızca uzak tarayıcının internete çıkışını korur.** Sizin Open Party sunucusuna olan bağlantınızı korumaz.

**Çıkış yolu panelden değiştirilebilir.** Bu belge varsayılanı, yani Tor'u anlatır. Süper Admin odaları doğrudan sunucudan, Cloudflare WARP'tan, bir proxy'den ya da TURN makinesinden de çıkarabilir; o zaman siteler seçilen yolun IP'sini görür. Yayın sunucusunun kendi IP'si yalnızca doğrudan çıkışta sitelere gider. Ayrıntılar bölüm 4'te.

**İstisna: ev interneti modu.** Oda sahibi masaüstü uygulamasından açarsa o odanın tarayıcısı Tor (ya da panelde seçilen yol) yerine sahibinin kendi bağlantısından çıkar ve siteler onun ev IP'sini görür. Ayrıntılar bölüm 4'te.

## 2. Sunucu işletmecisi neyi görebilir

Root erişimi olan biri, teknik olarak şunları görebilir ya da kaydedebilir:

- Uzak tarayıcının ekranını ve sesini (yayın sunucuda üretilir),
- yazdığınız her tuşu ve fare hareketini (girdi sunucu üzerinden uzak tarayıcıya iletilir),
- açılan sayfaları, girilen parolaları, çerezleri (profil sunucunun belleğindedir),
- hesap bilgilerinizi, oda üyeliklerinizi ve sohbet mesajlarınızı (veritabanındadır),
- IP adresinizi ve bağlantı saatlerinizi.

Yazılım ekran, ses ve girdiyi **kalıcı olarak kaydetmez** (aşağıya bakın), ama değiştirilmiş bir sunucunun kaydetmesini engelleyemez. Kaynağı açık
olsa da, sunucunun gerçekten bu kodu çalıştırdığını dışarıdan doğrulamanın bir yolu yoktur. **İşletmeciye güvenmiyorsanız
kullanmayın; kendi sunucunuza kurun.**

Odadaki diğer katılımcılar da ekranı görür. Kontrol yetkisi olan herkes tarayıcıyı kullanabilir.

**Yöneticiler ve özel odalar:** yönetici rolü yalnızca herkese açık odalarda ek yetki verir. Özel odaya davetsiz giremez. Panelde özel odanın
yalnızca var olduğunu ve yayınının teknik durumunu görür; adını, sahibini, üyelerini, izleyici sayısını, sayfa başlığını ve sohbetini görmez. Odayı
kapatabilir. Oda özele çevrilince yöneticinin ek yetkisi ve açtığı davetler anında düşer. Özel odalar uygulamadan bildirilemez. Kullanıcı kılığına
girme ve parola belirleme uçları kapalıdır.

**Açık sayfanın adresi:** odalar doğrudan ya da TURN makinesinden çıkıyorsa siteler bizim adresimizi görür; o zaman oda yetkisi olan yönetici, özel odalar dahil, o an açık olan sayfanın
adresini Odalar sayfasında görür. Adres her seferinde worker'a sorulur (`/sessions/:id/page`, `apps/worker/page.ts`), hiçbir yere yazılmaz; giriş anahtarına benzeyen parçalar `…` ile gizlenir (`cleanPage`).
Tor, WARP, proxy ya da oda sahibinin kendi bağlantısı kullanılıyorsa adres verilmez; bunu hem worker hem sunucu denetler.

**Bildirilen odaların incelenmesi:** yönetici, herkese açık bir odanın canlı görüntüsünü ve sohbetini odaya katılmadan yalnızca o oda hakkında
bekleyen (sonuçlanmamış) bir bildirim varken görebilir (`/admin/rooms/:id`, WebSocket `?review=1`). Sunucu her bağlantıda odanın herkese açık,
kapanmamış ve açık bildirimli olduğunu denetler; bildirimsiz bir oda, herkese açık olsa da 404 döner. İnceleme bağlantısı üye eklemez, üye listesinde
ve izleyici sayısında görünmez, akışa katılma/ayrılma satırı yazmaz, tarayıcıyı başlatmaz; yalnızca görüntü pazarlığını (answer/ice/keyframe) yapabilir,
sohbet, girdi, tepki ve oylar sunucuda düşürülür. Son açık bildirim sonuçlanınca, oda özele çevrilince ya da kapanınca bağlantılar her replikada
kapanır. Her inceleme yönetici işlem kaydına `room.review` olarak düşer (yönetici ve oda başına 10 dakikada bir).

**Şifreleme:** oda adları ve sohbet veritabanında AES-256-GCM ile şifreli durur (`apps/server/src/seal.ts`). Anahtar `DATA_KEY` değişkeninden, yoksa
`BETTER_AUTH_SECRET`'tan türetilir ve veritabanına yazılmaz: çalınan bir yedek ya da veritabanı kopyası tek başına okunamaz. **Uçtan uca şifreleme
değildir.** Uzak tarayıcı sunucuda çalıştığı için ekranı, girdiyi ve anahtarı çalışan sunucuya tam erişimi olan işletmeci yine de görebilir. Üyelik
kayıtları (hangi hesap hangi odada) şifreli değildir. Redis yalnızca bellekte tutulur ve şifrelenmez. Anahtar değişirse eski sohbet ve oda adları
okunamaz hale gelir.

## 3. Ne saklanır, ne saklanmaz

### Kalıcı (PostgreSQL)
| Veri | Ne zaman silinir |
|---|---|
| Hesap: e-posta, kullanıcı adı, ad, parola özeti, giriş oturumları | Hesap silinince |
| **Giriş oturumlarının IP adresi ve tarayıcı bilgisi (user agent)** — kimlik doğrulama kütüphanesi kaydeder | Oturum kapanınca / süresi dolunca / hesap silinince |
| Bağlı masaüstü uygulamaları: bilgisayar adı, bağlanma ve son görülme zamanı, anahtarın yalnızca özeti | Uygulamadan çıkınca, siteden kaldırılınca, parola sıfırlanınca veya hesap silinince |
| Profil resmi dosyaları (uploads volume) | Değiştirilince, kaldırılınca veya hesap silinince |
| Odalar, üyelikler, roller, davet bağlantıları | Oda sonlandıktan 30 gün sonra tüm satırlarıyla silinir. Hesap silinince o hesabın odaları kapanır ve silinir. |
| Sohbet mesajları (son 50'si odaya girene gösterilir) | Oda sonlandırılınca. Hesap silinince başkalarının odalarındaki mesajlar da silinir. |
| Tarayıcı oturum kaydı: başlangıç/bitiş zamanı, kapanış nedeni, worker, yumuşatılmış fps/gecikme/bit hızı örnekleri | 90 gün (adres veya içerik içermez) |
| Cihaz bildirimleri: push adresi, cihazın açık anahtarı, dil, hangi haberlerin istendiği | Kapatılınca, o oturumdan çıkılınca, push hizmeti adresi geçersiz sayınca veya hesap silinince |
| Kullanıcı tercihleri (tema, varsayılan kalite…) | Hesap silinince |
| Kabul edilen koşul sürümü ve zamanı | Hesap silinince |
| Oda bildirimleri | Sonuçlandıktan 1 yıl sonra |
| Ödeme bildirimleri (`billing_events`: Polar'ın gönderdiği ad, e-posta, ülke, tutar; kart numarası yok) | 10 yıl; hesap silinince silinmez |

Bu süreleri `apps/server/src/legal.ts` içindeki görev 6 saatte bir uygular. Kullanıcıya gösterilen metin `/gizlilik` ve `/privacy` sayfasıdır; ikisi
birlikte değiştirilmelidir. İşletmeci bilgilerini yönetim panelinden (`/admin/site`) ya da `.env` içindeki `LEGAL_*` alanlarından doldurmalıdır; panelde kaydedilen değer önceliklidir. Yöneticilerin paneldeki işlemleri (`admin_log`: kim, ne, hangi hesap veya oda numarası, ne zaman) 180 gün tutulur; oda adı ve içeriği bu kayda yazılmaz. Metinler hukuki danışmanlık değildir: yayına
almadan önce bir hukukçuya okutun (hizmet verdiğiniz ülkelerdeki kurallar: GDPR, KVKK, yurt dışına aktarım, yer sağlayıcı yükümlülükleri).

### Geçici (Redis, bellekte)
| Veri | Süre |
|---|---|
| Çalışan oturum, kimin bağlı olduğu, kontrol kilidi | Oturum boyunca |
| Sesli sohbette kimin olduğu, mikrofon ve kamera açık mı | Ayrılınca |
| Ev interneti modunu kimin açtığı | Kapanınca, en geç 30 saniyede |
| Etkin sekmenin başlığı | Oturum kapanınca silinir |
| **İzleme sırası: eklenen bağlantıların tam adresi** | Her eklemede 24 saatlik süre yenilenir; oda elle sonlandırılınca silinir (boşaldığı için kapanan oturumda silinmez, süre dolunca gider) |
| Etkinlik akışı: katılma/ayrılma, yetki değişikliği, sıradan açılan sitenin **yalnızca alan adı** | Son 100 olay; 24 saatten eskiler gösterilmez, Redis'te her yeni olayla süresi yenilenir |

### Kalıcı olarak saklanmaz
- Tarama geçmişi, ziyaret edilen sayfaların adresleri (izleme sırasına sizin eklediğiniz bağlantılar dışında),
- ekran görüntüsü, görüntü veya ses kaydı,
- tuş vuruşları, fare hareketleri; pano içeriği yalnızca aktarım sırasında bellekte bulunur,
- tarayıcı profili: her oturum `/tmp` altında, o oturuma özel bir klasörde açılır ve kapanınca silinir. Çerezler, girişler ve
  sekmeler bir sonraki oturuma taşınmaz.

Oturum kaydı (session recording) bilinçli olarak yoktur ve eklenmeyecektir.

## 4. Ağ korumaları

- **Fail-closed çıkış:** worker container'ının internete rotası yoktur; yalnızca iç ağlardaki `tor` servisine ve kontrol ağındaki backend/streamer'a ulaşır. Tor
  durursa uzak tarayıcı hiçbir yere bağlanamaz, açık internete "düşmez".
- **Tor dışındaki çıkış yolları** (`apps/streamer/exit.ts`, `apps/server/src/exit.ts`; panelde *Oda interneti*, yalnızca Süper Admin): worker yine internete çıkamaz;
  bağlantıları streamer container'ındaki ayrı bir süreç dışarı taşır. Tor seçiliyken bu süreç çalışmaz ve portu kapalıdır.
  - Yeni yol önce denenir, çalışırsa kullanılır. Kullanımdaki yol bozulursa hiçbir şey başka yola geçmez: sayfalar açılmaz, sunucunun IP'si sızmaz.
  - Yalnızca 80, 443, 8080 ve 8443 portları. Yerel ve özel IP aralıkları, bulut sağlayıcılarının iç adresleri ve makinenin kendi adresleri reddedilir; doğrudan ve TURN yolunda ad çözüldükten sonra denetlenir ve denetlenen adrese bağlanılır (DNS rebinding olmaz).
  - **Bilinen sınır:** proxy yolunda site adını proxy çözer, bu yüzden iç ağa giden bir adı engellemek proxy'nin işidir. Proxy, gidilen alan adlarını görür. Proxy'ye giden hat ayrıca şifrelenmez.
  - TURN makinesine giden hat TLS 1.3'tür: yayın sunucusu yalnızca bilinen tek sertifikayı kabul eder, makine de yalnızca ortak anahtarı bilen bağlantıyı taşır (açık proxy değildir). Anahtarı TURN makinesi panelden kendisi alır, yol bırakılınca siler. 3480 (TCP) portu açık olmalıdır.
  - Proxy girişi ve anahtar veritabanında şifreli durur, panel şifreyi geri göstermez. Sitelerin hangi adresi gördüğünü bulmak için checkip.amazonaws.com ve icanhazip.com'a birkaç dakikada bir istek gider.
  - **WARP** (`apps/warp`): Cloudflare'in kendi programı imajda yoktur; panelde Cloudflare'in şartları kabul edilince imzalı paket deposundan indirilir ve sunucu kendini kaydeder. Ek yetkisi yoktur, yerel proxy modunda çalışır. Site adları WARP'ın içinden 1.1.1.1'e sorulur, dönen adres denetlenir. Cloudflare gidilen adresleri görebilir ve WARP'ı kimlik gizleme aracı olarak sunmaz.
  - Doğrudan çıkışta sunucunun IP'sini odada site açan herkes öğrenebilir; panel seçerken bunu sorar. Öteki yollarda her denetimde yolun gösterdiği adres yayın sunucusunun kendi adresiyle karşılaştırılır: aynıysa (TURN ya da proxy aynı makinedeyse) yol kullanılmaz, ilk denetim bitmeden de hiçbir bağlantı çıkmaz. **Bilinen sınır:** sunucu kendi adresini öğrenemezse bu karşılaştırma yapılamaz; API başka bir makinedeyse onun adresiyle karşılaştırılmaz.
- **DNS:** Firefox sitelerin adlarını SOCKS üzerinden Tor çıkışında çözer (`network.proxy.socks_remote_dns`, DoH kapalı). worker yalnızca iç ağdaki `tor` servisinin adresini Docker'ın iç DNS'iyle çözer; dışarıya DNS sorgusu gitmez.
- **Devre ayrımı:** Tor `IsolateSOCKSAuth IsolateDestAddr` ile çalışır. Her oda, worker içinde yalnızca 127.0.0.1'i dinleyen kendi SOCKS aktarıcısından geçer; aktarıcı her bağlantıya odaya özel rastgele bir SOCKS kimliği verir. Böylece iki oda asla aynı devreyi paylaşmaz; ancak bir odanın içindeki siteler aynı devre grubunu kullanır (Tor Browser'daki site başına ayrım yoktur). Tarayıcı, odayı açan kişinin saat dilimini kullanır; siteler bunu görebilir. Oda sahibi ve moderatörler "Yeni Tor devresi" ile ön eki yenileyebilir: yeni bağlantılar yeni devreden çıkar, açık bağlantılar ve çerezler etkilenmez (bu tam bir "yeni kimlik" değildir).
- **Ev interneti modu** (`apps/worker/relay.ts`, `apps/server/src/desktop.ts`, `apps/desktop`): odanın SOCKS aktarıcısı bağlantıları Tor yerine
  worker → backend → masaüstü uygulaması tünelinden yollar. worker'ın kendisi yine internete çıkamaz.
  - Yalnızca oda sahibi açabilir, yalnızca **özel** odada; oda herkese açılırsa, sahibi değişirse veya özellik kapatılırsa birkaç saniyede kesilir.
  - Uygulamanın anahtarı yalnızca `/api/desktop/*` yollarını açar: sohbet okuyamaz, odaya giremez, hesabı değiştiremez.
  - Uygulama yerel ve özel IP aralıklarını reddeder, adı kendi çözer ve denetlediği adrese bağlanır (DNS rebinding olmaz). Yalnızca 80, 443, 8080 ve 8443 portları.
  - **Bilinen sınır:** kişinin kendi genel IP adresi engellenmez. Modem yönetim sayfası bu adresten içeriye de açılıyorsa odadan erişilebilir.
  - İnternetini veren biri varken açılan tarayıcı hiçbir sayfayı Tor'dan yüklemez: tünel bağlanana kadar bekler (en çok 60 saniye, tünel gelmezse Tor'a döner). Tor çalışmıyorsa oda yine de açılır.
  - Sohbetteki link önizlemeleri bu modda da Tor'dan (ya da panelde seçilen yoldan) alınır; yoksa odadaki herkes, yalnızca bir link yazarak kişinin evinden istek yaptırabilirdi.
  - Tünel beklenmedik biçimde koparsa oda 20 saniye hiçbir yere bağlanamaz, geri gelmezse Tor'a döner. Bilerek kapatılınca hemen Tor'a döner.
  - Backend tünelden geçen baytları görür ama kaydetmez. HTTPS sitelerde içerik şifrelidir; gidilen alan adları tünel mesajlarında açıktır.
- **Sesli ve kameralı sohbet** tarayıcılar arasında WebRTC ile, yalnızca TURN üzerinden gider. Sunucu `typ relay` dışındaki adayları iletmez ve `raddr` alanını siler,
  yani üyeler birbirinin IP'sini öğrenmez. TURN, DTLS-SRTP ile şifreli paketleri açamaz. Sinyalleşme backend'den geçtiği için kötü niyetli bir işletmeci teoride araya girebilir.
- **Bildirimler** (`apps/server/src/push.ts`): Web Push, metin RFC 8291 ile alıcının cihazına şifrelenir. Push hizmeti (Google, Mozilla, Apple, Microsoft)
  metni okuyamaz; kime, ne zaman bildirim gittiğini ve **backend'in çıkış IP adresini** görür. Origin'i gizliyorsanız backend'in çıkışını ayrı bir adresten verin.
  Yalnızca bu dört hizmetin adreslerine istek atılır, başka adres kabul edilmez. Sunucu anahtarı ilk kullanımda üretilir ve veritabanında şifreli durur.
- **Onion servisi yoktur.** Open Party sunucusunun kendisi bir .onion adresiyle yayınlanmaz.
- **Origin IP:** sunucu ayrı bir edge proxy'nin arkasında durmalıdır. WebRTC `iceTransportPolicy: relay` kullanır, bu yüzden
  ziyaretçiler ICE adaylarında yalnızca TURN sunucusunun IP'sini görür. TURN'ü origin'den ayrı bir makineye kurun.
- **Tarayıcı:** her sunucunun tek tarayıcısı vardır, panelden seçilir: Firefox ESR (varsayılan), Open Party'nin kendi tarayıcısı, Chromium, Brave ya da Tor Browser. Oda, açıldığı sunucununkini kullanır. Amaç sunucunun IP'sini sitelerden gizlemektir; bunu tarayıcı değil ağ sağlar
  (worker'ın Tor'dan ya da panelde seçilen yoldan başka çıkışı yoktur, tarayıcı ayarı yok sayılsa bile doğrudan bağlantı kurulamaz).
  Tor Browser dışındakilerde onun parmak izi korumaları **yoktur**: siteler tarayıcıyı "Linux'ta Firefox ESR" ya da "Linux'ta Chromium" olarak görür ve
  çerez/parmak izi yoluyla aynı odanın ziyaretlerini birbirine bağlayabilir. WebRTC, konum, DoH, ön yükleme, telemetri
  ve Safe Browsing kapalıdır. uBlock Origin Lite dışında eklenti kurulamaz; Brave reklamı kendisi engeller, listelerini açılışta odanın yolundan yeniler (cüzdan, ödül, VPN, asistan ve kendi Tor pencereleri kapalıdır). Geçmiş ve indirme kapalıdır; çerezler ve
  açık sekmeler yalnızca odanın RAM'deki profilinde tutulur ve oturum kapanınca silinir.
  - Tor Browser odaları panelde hangi yol seçilirse seçilsin yalnızca Tor ağından çıkar ve boşta kapanınca sekmelerini saklamaz. Yeni sekme ve uBlock eklentileri içinde olduğu için parmak izi, bir bilgisayardaki Tor Browser ile **birebir aynı değildir**. Dosyası imaj kurulurken Tor Project'in imza anahtarıyla doğrulanır.
  - Kendi tarayıcımız (`apps/worker/browser`) Electron'un paketlediği Chromium motorudur, sürümü imaj her kurulduğunda yenilenir. Siteler korumalı (sandbox) süreçlerde çalışır, Node'a ve tarayıcının kendi arayüzüne ulaşamaz. İzinlerden yalnızca tam ekran, imleç kilidi ve panoya yazma verilir. Sistemin kendi pencereleri (yazdır, dosya aç) `no-dialogs.c` ile açılmadan iptal edilir. Reklam listeleri imajın içindedir, imaj yenilenince yenilenir.
  - Hepsinde masaüstü özellikleri kapalıdır: indirme, kaydetme, yazdırma, dosya seçme, site uygulaması (PWA) kurma, ek pencere, ayar sayfaları, geliştirici araçları, hesap eşitleme. Tarayıcı makinenin dosyalarını açamaz (`file://` engelli) ve worker'ın anahtarını göremez.

## 5. İzolasyon sınırları

Aynı worker'daki odalar ayrı süreç, ayrı profil klasörü, ayrı X ekranıdır (Tor devre ayrımı için bkz. bölüm 4); ama **çekirdek düzeyinde
aynı kullanıcıdır**. Bir tarayıcı açığından yararlanan saldırgan aynı worker'daki diğer odalara ulaşabilir. Daha güçlü
izolasyon için `WORKER_MAX_SESSIONS=1` ile oda başına ayrı worker çalıştırın.

## 6. İşletmeci kontrol listesi

- [ ] HTTPS zorunlu, edge proxy'de geçerli sertifika; `PUBLIC_URL` https ile başlıyor.
- [ ] `.env` içindeki tüm `change-me` değerleri `openssl rand -hex 32` ile değiştirildi.
- [ ] TURN ayrı bir makinede, `TURN_SECRET` güçlü.
- [ ] Edge proxy ve nginx erişim kayıtlarında ne tuttuğunuza karar verdiniz ve bunu kullanıcılarınıza söylüyorsunuz
      (bu yazılım giriş oturumlarında IP adresini saklar; proxy'niz ayrıca erişim kaydı tutabilir).
- [ ] Silinen hesapların profil resimlerini uploads volume'dan temizliyorsunuz.
- [ ] Veritabanı yedekleri hesap bilgilerini içerir; sohbet ve oda adları şifrelidir. Yedekleri yine de şifreleyin, `.env` dosyasını onlarla aynı yerde tutmayın.
- [ ] Gizlilik politikanız bu belgeyle çelişmiyor ve "anonim" kelimesini vaat olarak kullanmıyor.

## 7. Güvenlik açığı bildirimi

Bir açık bulursanız lütfen herkese açık bir issue açmadan önce depo sahibine özel olarak bildirin. Mümkünse yeniden üretme
adımlarını ve etkilenen sürümü ekleyin.
