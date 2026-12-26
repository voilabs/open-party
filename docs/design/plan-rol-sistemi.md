# Plan, rol ve kullanıcı ayrıntıları: tasarım

Tarih: 21 Aralık 2026. Durum: 1. aşama (kullanım ölçümü ve sınırlar) uygulandı; 2. ve 3. aşama öneri.

Codex (gpt-6.1-sol) bağımsız bir tasarım çıkardı, ben de ayrıca kodu inceledim. Aşağıdaki karar ikisinin birleşimi; ayrıldığımız yerlerde hangisinin neden seçildiği yazıyor. Bu belge open party'nin bugünkü koduna dayanıyor:

- `apps/server/src/plans.ts`, `settings.ts`, `billing.ts`
- `user_plans` tablosu
- `user.role`
- odalardaki sahip / moderatör / üye rolleri

## Temel ilke

**Masraf tarayıcıdan geliyor.** Her oda, bir sunucuda çalışan gerçek bir Firefox demek. Kalite ve FPS sınırı kullanıcıya "premium" hissi verir, ama faturayı belirleyen tarayıcı süresi ve aynı anda açık tarayıcı sayısıdır. Bu yüzden ilk iş kullanım ölçümü; plan kataloğu ve yetki sistemi onun üstüne kurulur.

Mevcut öncelik sırası korunuyor:

1. Yönetici sabitlemesi
2. Panel tavanları ve özellik anahtarları
3. Oda sahibinin planı
4. Odanın kendi seçimi

Odanın limitini her zaman sahibinin planı belirler; izleyicinin planı belirlemez.

**Her şey panelden yönetilir; Polar yalnızca ödemeyi alır.** Yönetici günlük işler için Polar'ın paneline gitmez. Bizim panel tek doğruluk kaynağıdır ve değişiklikleri Polar'a kendisi gönderir. Bunun için Polar'ın Core API'si, organizasyon erişim anahtarıyla kullanılır:

- **Plan ve fiyatlar:** Panelde plan sürümü ve fiyat oluşturunca Polar'da ürün ve fiyat kendiliğinden açılır. Fiyat değişikliği yeni bir fiyat olarak eklenir, eski aboneler eski fiyatta kalır.
- **İndirim kodları:** Panelden oluşturulur: yüzde ya da sabit tutar, hangi planlarda geçerli olduğu, süresi ve kullanım sınırı. Bir aboneye sonradan da uygulanabilir.
- **İade ve abonelik:** Tam ya da kısmi iade panelden yapılır. Abonelik iptali (dönem sonunda ya da hemen) panelden yapılır. İade aboneliği kendiliğinden bitirmez, bu yüzden panel ikisini ayrı düğmeler olarak gösterir.
- **Görmek:** Ödemeler, faturalar ve abonelik durumu kullanıcı sayfasında görünür; Polar'dan çekilir.

**Polar'da kalmak zorunda olanlar:**

- Ödeme sayfası ve kart bilgisi. Kart bilgisi hiçbir zaman bizim sunucumuzdan geçmemeli.
- Vergi ve fatura kesimi (satıcı olarak Polar yapıyor).
- Banka hesabı, para çekme ve şirket doğrulaması. Bunlar bir kez yapılır.

Paneldeki her para hareketi (iade, iptal, indirim) önce onay ister ve yönetim kaydına yazılır.

## Bugünkü koddaki zayıflıklar (doğrulandı)

| Yer | Sorun |
|---|---|
| `plans.ts:7` | İki plan koda gömülü. Oda sayısı, eşzamanlı tarayıcı ve oturum süresi plana bağlı değil, herkes için tek bir genel ayar. |
| `settings.ts:29` | Plan limitleri site ayarlarının içinde. Panelde bir değer değişince mevcut abonelerin hakkı da anında değişiyor; eski aboneyi koruma imkânı yok. |
| `plans.ts:12` | `past_due` (ödemesi geciken) abonelik süresiz premium kalıyor. Belirli bir ödemesiz süre olmalı. |
| `billing.ts:91` | Webhook önce Redis'e "görüldü" diye yazılıyor, sonra uygulanıyor. Hata olursa anahtar siliniyor, bu doğru; ama tam bu anda süreç çökerse Polar'ın tekrar denemesi "duplicate" alıyor ve olay kayboluyor. |
| `billing.ts:119` | Elle verilen plan bir sütunu eziyor. Bitiş tarihi ve geçmişi yok. |
| `schema.ts:121` | Tarayıcı oturumu onu başlatanı kaydediyor, oda sahibini kaydetmiyor. Sahiplik devredilirse kullanım yanlış kişiye yazılır. |
| `admin.ts:13` | Yönetim kaydına yazılamazsa hata sessizce yutuluyor, işlem kayıtsız sürüyor. |
| `access.ts:20` | Moderatör `canControl` kapalı olsa bile her zaman kontrol alabiliyor. Bu bilinçli bir kuralsa belgelenmeli, değilse düzeltilmeli. |
| `routes.ts:423` | Yönetim panelinde tek bir kapı var: ya her şeye yetkilisin ya hiçbir şeye. |
| `reports` | Bildirimler bir odaya bağlı; bir kişiye, ya da bildirildiği andaki oda sahibine bağlı değil. Kullanıcı sayfasında "bu kişi hakkındaki bildirimler" gösterilemiyor. |

## 1. Plan kataloğu

**Karar:** Şimdilik Ücretsiz ve Premium kalsın, ama değerleri koddan ve site ayarlarından çıkıp veritabanına, **sürümlü** olarak taşınsın. Codex ile aynı görüşteyiz.

- **`plans`:** `id`, `slug` (free / premium), `name`, `active`, `sort`.
- **`plan_versions`:** her sürüm yayınlandıktan sonra değiştirilemez. Hak alanları tek tek, tipli sütunlar olarak tutuluyor; `jsonb` yerine bunu seçtim, çünkü sorgulanabilir ve doğrulanabilir:
  - `max_quality`, `max_fps`, `max_members`
  - `max_rooms`, `max_concurrent_browsers`
  - `monthly_browser_seconds`, `max_session_seconds`
  - `features text[]`
  - `version`, `published_at`
- **`plan_prices`:** aylık ve yıllık için ayrı Polar ürünleri, aynı sürüme bağlanır. Alanlar: `interval`, `polar_product_id`, `polar_price_id`, `currency`, `amount_minor`, `active`.

**Eski aboneyi koruma (grandfathering):** Bir abonelik, başladığı sürüme bağlı kalır. Yeni sürüm yalnızca yeni abonelere uygulanır. Eskileri taşımak, duyurulan ayrı bir işlemdir.

**Yıllık abonelik:** Kullanım hakkı yine aylık yenilenir. Yıllık abone 12 ayın saatini baştan almaz.

**İndirim kodu:** Tamamen Polar'da yönetilir; yüzde ya da sabit indirim, süre ve kullanım sınırı orada var. Kendi kupon sistemimizi yazmıyoruz.

**Deneme süresi:** İlk aşamada yok. Kullanım verisi birikince 7 gün ve az bir saat hakkıyla eklenebilir. Polar'ın deneme kötüye kullanımı korumasıyla birlikte çalışır.

**Kod ile veritabanının ayrımı:** Hak alanlarının adları ve doğrulama kuralları kodda kalır, değerleri veritabanında. Site ayarlarında yalnızca işletim ayarları kalır: tavanlar, sabitlemeler, kayıtların açık olup olmadığı.

## 2. Planın kimde olduğu: tek geçmiş tablosu

**Burada Codex'ten ayrıldım.** Codex hem `plan_grants` hem `plan_assignments` önerdi; ikisi büyük ölçüde aynı şeyi tutuyor ve hangisinin geçerli olduğu karışır. Tek bir tablo yeter:

- **`plan_assignments`:** `id`, `user_id`, `plan_version_id`, `source`, `source_id`, `starts_at`, `ends_at`, `revoked_at`, `actor_id`, `reason`.
  - `source` şunlardan biri: `polar` (abonelik), `grant` (yöneticinin hediyesi veya telafisi), `manual` (elle sabitleme).
- **Geçerli plan:** şu an açık olan atamalar arasında önce `manual`, sonra en güçlü `grant`, sonra `polar`. Bulunamazsa Ücretsiz.
- **Hediyeler üst üste binmez** ve kullanım sayacını sıfırlamaz. Hediye vermek bir neden ister, bitiş tarihi önerilir.
- **"Ücretsiz" sabitleme uyarısı:** Kullanıcıyı elle Ücretsiz'e sabitlemek, Polar aboneliği sürüyorsa uyarı gösterir, çünkü kişi ödemeye devam ediyor olur.
- **Polar tarafı:**
  - `billing_customers`: `user_id`, `polar_customer_id`, `synced_at`.
  - `subscriptions`: `polar_subscription_id`, `plan_price_id`, `status`, `period_start`, `period_end`, `cancel_at_period_end`, `past_due_since`, `event_at`.
  - Abonelik değişince ilgili `plan_assignments` satırı açılır ya da kapanır.
- **Ödemesiz süre:** `past_due` en fazla 3 gün premium tutar, sonra düşer. Bu süre panelden ayarlanabilir.
- **Webhook dayanıklılığı:**
  - Olaylar `billing_events` tablosuna yazılıyor: `event_id` birincil anahtar, `payload`, `received_at`, `processed_at`, `error`. Kayıt ve uygulama aynı veritabanı işleminde (transaction) yapılıyor; Redis'teki "görüldü" anahtarı kalkıyor.
  - Günde bir kez Polar'dan abonelikler çekilip karşılaştırılıyor (reconcile).

## 3. Kullanım ölçümü ve sınırlar

**Ne sayılır:** Tarayıcının açık kaldığı saniyeler. İzleyici sayısı ve kimin başlattığı fark etmez; süre oda sahibine yazılır. Açılamayan başlatmalar ve bizim tarafımızdaki kesintiler sayılmaz.

**Burada da Codex'ten ayrıldım.** Codex şunları önerdi:

- Saniye rezervasyonu
- Worker'ın yenilediği kiralar (lease)
- Kilitli kota satırları
- Bölünmüş kullanım segmentleri

Bu, tek kişilik bir ürün için ilk aşamada fazla. Bizde zaten iki parça var: her saniye çalışan bir oturum döngüsü, ve sahipsiz tarayıcıyı 9 saniyede kapatan süpürücü. İlk aşama bunların üstüne kurulsun:

- **`browser_sessions`'a yeni sütunlar:** `owner_id` (başlangıçtaki sahip), `plan_version_id` ve `accounted_until`. Sahiplik devredilince oturum o anda bölünür: eski sahibin payı kapanır, yeni satır yeni sahiple açılır.
- **`usage_periods`:** `user_id`, `starts_at`, `ends_at`, `allowance_seconds`, `used_seconds`. UTC takvim ayına göre tutulur, devretmez.
- **Sayma:** Süpürücü dakikada bir, çalışan her oturum için `accounted_until`'dan şimdiye kadarki süreyi tek bir SQL güncellemesiyle `used_seconds`'a ekler. Güncelleme `accounted_until`'ı da ilerletir; böylece tekrar denense bile çift sayılmaz.
- **Başlatırken kontrol:**
  - Eşzamanlı tarayıcı sınırı ve kalan süre aynı veritabanı işleminde, satır kilidiyle kontrol edilir. Böylece iki sekmeden aynı anda başlatılsa bile sınır aşılmaz.
  - Kalan süre bittiyse tarayıcı açılmaz; sebebi kullanıcıya açıkça söylenir.
- **Çalışırken:**
  - Kalan sürenin %80'inde, %95'inde ve son 5 dakikasında odaya uyarı gider.
  - Süre bitince tarayıcı kapanır, oda kalır.
  - En fazla 1 dakikalık taşmayı kabul ediyoruz.
- **Plan değişince:**
  - Yükseltme hakkı hemen artırır, kullanılanı sıfırlamaz.
  - Düşürme bir sonraki dönemden itibaren geçerlidir.
  - Plan tekrar tekrar değiştirilerek hak yenilenemez.
- **Kullanıcıya görünen:** Ayarlar sayfasında kullanılan ve kalan saat, yenilenme tarihi ve açık tarayıcılar. Odada da süre azalınca küçük bir bildirim.
- **Codex'in tasarımını ne zaman almalı:** Worker kiraları ve rezervasyon, ancak birden fazla backend kopyasıyla gerçek bir yarış sorunu görülürse ya da taşma bir dakikadan uzunsa eklenir.

## 4. Site çalışanı rolleri

**Karar:** İzinler kodda tanımlanır ve sabit rollere paketlenir. Rolleri panelden serbestçe düzenleme ekranı yapılmaz; Codex ile aynı görüşteyiz.

| Rol | İzinler |
|---|---|
| `user` | Yok |
| `support` | `users.read`, `billing.read`, `usage.read`, `sessions.revoke`, `notes.read`, `notes.write` |
| `moderator` | `reports.read`, `reports.resolve`, `rooms.end`, `users.ban`, `users.unban`. Uzaklaştırma en fazla 30 gün olabilir, çalışanlara uygulanamaz. |
| `admin` | Hepsi, artı `plans.manage`, `grants.manage`, `roles.assign`, `settings.manage`, `users.delete`, `audit.read` |

**Uygulama:**

- Better Auth'un `createAccessControl` ve `ac.newRole` özellikleri kullanılır; varsayılan izinler korunur.
- `user.role` tek doğruluk kaynağı olarak kalır; ayrı bir rol tablosu açılmaz.
- **En önemli nokta:** Eklenti, bizim Elysia rotalarımızı kendiliğinden korumaz. `/admin` altındaki her rota kendi iznini açıkça istemeli, örneğin `need('reports.resolve')`. Panelin menüsü de izne göre gizlenir.
- Son yönetici, rolü düşürülerek ya da silinerek kaldırılamaz; bu kontrol tek bir veritabanı işleminde yapılır.
- Rol değişince kişinin açık oturumlarının yetkisi hemen yenilenir.
- Kimliğe bürünme (impersonation) kapalı kalır.
- Çalışan olmak hiçbir zaman özel odaya giriş hakkı vermez. Bildirilen odaları inceleme kuralı aynen geçerli: yalnızca açık bir bildirim varken ve yalnızca herkese açık odalarda.

**Yönetim kaydı (`admin_log`):** Şu alanlar eklenir: `target_type`, `before`, `after`, `reason`, `outcome`, `request_id`. Yetkili bir değişiklik, kaydıyla birlikte aynı veritabanı işleminde yazılır. Kayıt yazılamazsa işlem de yapılmaz.

## 5. Oda rolleri

Sahip, moderatör, üye ve `canControl` yeterli; oda başına izin şablonlarına gerek yok. Değişmesi gerekenler:

- `access.ts:20`'deki "moderatör her zaman kontrol alır" kuralı ya belgelenmeli ya da bayrağa uymalı. Önerim belgelemek; moderatörün kontrolü alabilmesi oda yönetimi için gerekli.
- Moderatörleri yalnızca sahip atar. Moderatör başka bir moderatörü atamaz ya da odadan atamaz.

## 6. Yönetim panelinde kullanıcı sayfası

Sekmeler:

- **Genel:** Geçerli plan, sürümü ve nereden geldiği (Polar / hediye / elle); varsa uzaklaştırma; son giriş.
- **Abonelik:** Abonelik geçmişi, ödemeler, iadeler ve faturalar. Bunlar sunucu üzerinden Polar'dan çekilir, ne zaman eşitlendiği gösterilir. Hediye ver / geri al, bir neden ister.
- **Kullanım:** Bu ay kullanılan ve kalan saat, geçmiş aylar, açık tarayıcılar.
- **Odalar ve oturumlar:** Sahibi olduğu odalar, tarayıcı oturumları ve giriş oturumları birbirinden ayrı listelenir. Yalnızca işletim bilgisi gösterilir, özel odaların içeriği gösterilmez.
- **Denetim:** Bu kişi hakkındaki bildirimler, uzaklaştırma geçmişi (nedeni ve bitişiyle) ve yalnızca çalışanların görebildiği notlar.
- **Zaman çizelgesi:** Mevcut kayıtlardan sayfalanarak oluşturulur: yönetim kaydı, plan atamaları, Polar olayları, bildirimler.

Yeni tablolar:

- **`staff_notes`:** `id`, `user_id`, `author_id`, `body`, `created_at`, `redacted_at`.
- **`user_sanctions`:** `id`, `user_id`, `actor_id`, `reason` (zorunlu), `starts_at`, `expires_at`, `revoked_at`, `revoked_by`. Uzaklaştırma kişinin açık bağlantılarını keser, sahibi olduğu tarayıcıları kapatır ve girişlerini iptal eder.
- **`reports` tablosuna yeni sütunlar:** `subject_user_id`, `owner_id_at_report`, `resolved_by`, `resolution`.

## 7. Geçiş yolu

1. Yeni tabloları oluştur.
2. Bugünkü site ayarlarından `free v1` ve `premium v1` sürümlerini üret.
3. `user_plans` içindeki her satırı dönüştür:
   - Polar aboneliği `subscriptions` tablosuna ve `plan_assignments`'a `source='polar'` olarak gider.
   - `manual_plan` alanı `plan_assignments`'a `source='manual'` olarak gider; nedeni "taşındı, geçmiş bilinmiyor" diye yazılır.
4. Bir süre eski ve yeni plan hesaplayıcısını yan yana çalıştır ve farkları kaydet. Fark kalmayınca yenisine geç.
5. Sonra eski ayar anahtarlarını ve `user_plans`'ı kaldır.

`user.role` olduğu gibi kalır; yalnızca yeni rol değerleri kabul edilmeye başlar.

## 8. Şimdilik yapılmayacaklar

- Panelden serbest izin ve rol düzenleyici
- Takım veya kurumsal hesaplar, cüzdan, aşım ücretlendirmesi
- Kendi kupon sistemimiz (Polar'da var)
- Tam bir müşteri yönetimi (CRM) sistemi
- Worker kiraları ve saniye rezervasyonu (3. bölümdeki koşul gerçekleşene kadar)
- Deneme süresi (kullanım verisi birikene kadar)

**Riskler:**

- Deneme süresinin kötüye kullanımı
- Kota yarışları
- Sahipsiz kalan tarayıcılar
- Kaçırılan ödeme olayları
- Polar'ın Türkiye'deki satıcıyı onaylaması: ödeme ülkeleri listesinde Türkiye var, ama gerçek başvuru yayından önce yapılıp doğrulanmalı.

## 9. Aşamalar

**1. aşama: masrafı kontrol et**

- Tarayıcı oturumlarına sahip bilgisi eklenir; kullanım dakikada bir sayılır.
- Plana göre eşzamanlı tarayıcı ve aylık saat sınırı konur.
- Kullanıcıya kalan süre gösterilir, uyarılar gider.
- `past_due` için ödemesiz süre konur.
- Webhook olayları veritabanına alınır.

Henüz plan sürümleri yok: yeni hak alanları geçici olarak bugünkü ayarlara eklenir.

**2. aşama: plan kataloğu**

- Sürümlü planlar ve aylık/yıllık fiyatlar.
- Tek geçmiş tablosuyla hediye ve elle atama.
- Polar ile günlük eşitleme.
- 7. bölümdeki geçiş.
- Yönetim panelinde plan sürümü düzenleme ekranı.

**3. aşama: çalışanlar ve kullanıcı sayfası**

- `support` ve `moderator` rolleri, her rotada izin kontrolü.
- Kullanıcı sayfasının bütün sekmeleri, notlar ve uzaklaştırma geçmişi.
- Bildirimlerin kişiye bağlanması.
- Yönetim kaydının genişletilmesi.
