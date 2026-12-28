// The site's words. Those the panel has (OILang, read by lib/locales.ts) are laid over the ones built in here, by path:
// scripts/i18n.ts sends these to the panel as site.<path> keys (site.hero.l1, site.how.steps.0.1…).
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Language, Words } from './locales';

/** What the page being rendered is in. The middleware sets it, so everything here is only for code that runs in a page. */
type Reader = { language: Language; languages: Language[]; words: Record<string, Words> };
const reader = new AsyncLocalStorage<Reader>();
export const inLanguage = <T>(r: Reader, page: () => T) => reader.run(r, page);
const now = () => { const r = reader.getStore(); if (!r) throw new Error('no language: this runs outside of a page'); return r; };
/** "tr", "en", or the full code of any other language. */
export const lang = () => now().language.short;
export const languages = () => now().languages;

const tr = {
  title: 'open party: tek tarayıcı, herkes içinde',
  description: 'Arkadaşlarınla tek bir tarayıcıyı birlikte aç. Herkes aynı sayfayı görür, aynı sesi duyar; fareyi isteyen sırayla kullanır.',
  nav: { features: 'Özellikler', how: 'Nasıl çalışır', login: 'Giriş yap', cta: 'Oda aç', lang: 'Dil',
    product: 'Ürün', pricing: 'Fiyatlar', all: 'Tüm özellikler', seeAll: 'Hepsini gör', main: 'Ana menü', open: 'Menüyü aç', close: 'Menüyü kapat', download: 'İndir', dev: 'Geliştiriciler' },
  catText: { Watch: 'Aynı görüntü, aynı ses, tepkiler', Drive: 'Kumanda sırası, touchpad, klavye', Decide: 'Oylamalı sıra, anket, mola', Talk: 'Görüntünün yanında sohbet', Door: 'Davetler, şifre, moderatörler' },
  usesSec: { title: 'Bir link, her türlü gece', text: 'Film, maç, alışveriş ya da tatil planı: odada ne açarsanız herkes aynı anda görür.' },
  /** A headline and a few words for the page of each part of a room. */
  catPage: {
    Watch: ['Aynı anda gülün', 'Oda tek bir tarayıcıyı herkese canlı yayınlar. Görüntü de ses de aynı yerden gelir, kimsenin geri sayım yapması gerekmez.'],
    Drive: ['Kumanda elden ele', 'İsteyen ister, odayı yöneten verir. Telefonun touchpad olur, klavyen ortak sayfaya yazar.'],
    Decide: ['Ne izleyeceğiz derdi bitti', 'Linkleri sıraya atın ve oylayın, kararsız kalınca anket açın. Mola da tek geri sayımla herkese aynı anda.'],
    Talk: ['Fısıldaşmak serbest', 'Sohbet görüntünün hemen yanında. Yanıtla, planı en üste sabitle; geç gelen de ne kaçırdığını görsün.'],
    Door: ['Kapıyı sen açarsın', 'Oda baştan özeldir. Kimin geleceğine, linkin ne zaman söneceğine ve kimin çıkacağına sen karar verirsin.'],
  },
  /** The words inside the scenes of the feature pages. */
  scenes: {
    remote: 'Kumanda', pad: 'Parmağını burada gezdir', ad: 'REKLAM', question: 'Bu gece ne var?', minutes: '{0} dk', find: 'Sohbette ara', none: 'Böyle bir mesaj yok',
    missed: [['Mira', 'odaya geldi'], ['Sam', 'kumandayı aldı'], ['Jonas', 'çıktı']],
    small: [['Jonas', 'mısır hazır 🍿'], ['Mira', 'başlıyoruz!'], ['Sam', 'bunu kaydettim 😂']],
  },
  howPage: {
    link: 'Adım adım gör', sub: 'Bir isim, bir link, bir film. Hepsi bu.', coming: ['geliyorum 🍿', '2 dakika!', 'yer ayırın'],
    know: 'Başlamadan bilmen iyi olur',
    facts: [
      ['Çoğu site açılır, hepsi değil', 'Firefox’ta açılan sayfaların çoğu çalışır. Bazı ücretli yayın servisleri ortak tarayıcıları engeller ya da kopya koruması ister; büyük geceden önce dene.'],
      ['Özel hesaplarını dışarıda tut', 'Kumanda kimdeyse giriş yapılmış hesabı o kullanabilir, siteyi işleten de odayı görebilir. Banka gibi hesapları kendi tarayıcında aç.'],
      ['Görüntü kaydedilmez', 'Görüntü, ses ve yazdıkların kaydedilmez. Hesabın, odaların, IP adresinle birlikte girişlerin ve oda bitene kadar sohbet saklanır. Anonimlik sözü vermiyoruz.'],
    ],
  },
  featuresPage: { title: 'Bir odada olan her şey', sub: 'Tek tarayıcı, herkes içinde. Odanın yapabildiği her şey, ne işe yaradığıyla birlikte.', cta: 'Odanı aç' },
  pricing: {
    title: 'Film gecesi ücretsiz', sub: 'Odanı aç, linki at, izlemeye başla. Büyük ekranda izliyorsan Premium var.',
    meta: 'open party ücretsiz. {0} ile odandaki herkes {1}p ve {2} FPS izler: {3}.',
    monthly: 'Aylık', yearly: 'Yıllık', free: 'Ücretsiz', freeTag: 'Arkadaşlarınla film gecesi için gereken her şey', freeAll: 'Bütün oda özellikleri', freeCta: 'Ücretsiz başla', paidTag: 'Televizyon ve büyük ekran için', paidCta: '{0} ile başla',
    perMonth: 'ay', perYear: 'yıl', yearlyNote: 'Ayda {0} eder, yıllık faturalanır', hours: '{0} saat', minutes: '{0} dakika',
    rows: { time: 'Ayda {0} tarayıcı süresi', timeInf: 'Sınırsız tarayıcı süresi', browsers: 'Aynı anda {0} tarayıcı', browsersInf: 'Sınırsız tarayıcı', members: 'Odada {0} kişiye kadar', membersInf: 'Odada sınırsız kişi', badge: '{0} rozeti dahil' },
    both: 'Hepsinde var', ownerTitle: 'Bir kişi alır, bütün oda yararlanır', owner: 'Kaliteyi odayı kuranın planı belirler. Sende {0} varsa odana gelen herkes {1}p izler; onların bir şey almasına gerek yok.',
    off: 'Şu an her şey ücretsiz. Planlar açıldığında burada görünecek.', down: 'Premium fiyatları şu an yüklenemedi. Biraz sonra tekrar dene.', fine: 'Fiyatlara ülkene göre vergi eklenebilir. Ödemeler Polar üzerinden alınır; istediğin zaman iptal edersin.',
  },
  downloadPage: {
    title: 'Hangi ekranda izliyorsun?', meta: 'open party’yi Windows, macOS ve Linux için indir ya da tarayıcıda aç. Telefon uygulaması yolda.', home: 'Uygulamayı indir',
    tabs: { pc: 'Bilgisayar', web: 'Tarayıcı', phone: 'Telefon' },
    pc: ['Kendi penceresinde', 'Sekmelerin arasında kaybolmaz. Bildirimlerin gelir, kısayolların çalışır, oda hep elinin altında durur.'],
    web: ['Kurmadan, hemen', 'Linke tıkla ve gir. Bilgisayarda da telefonda da çalışır, güncellemek için bir şey yapmazsın.'],
    phone: ['Uygulama yolda', 'Telefon uygulaması henüz hazır değil. O gelene kadar odalar telefonun tarayıcısında açılır, Kontrol sekmesi de touchpad olur.'],
    get: '{0} için indir', open: 'Tarayıcıda aç', others: 'Diğer sistemler', soon: 'İlk sürüm hazırlanıyor. O zamana kadar tarayıcıda açabilirsin.', poke: 'Uyandır', sleepy: ['henüz değil…', 'beş dakika daha', 'az kaldı!'],
    systems: 'İlk açılışta bilgisayarın soru sorabilir', why: 'Dosyalar henüz imzalı değil, bu yüzden Windows ve macOS bir kez onay ister.', version: 'Sürüm {0}', size: '{0} MB', wait: 'Hazırlanıyor',
    list: {
      windows: ['Windows', 'Windows 10 ve 11', 'Dosyayı aç, Kur düğmesine bas. Mavi pencere çıkarsa “Ek bilgi”ye, sonra “Yine de çalıştır”a bas.'],
      macos: ['macOS', 'Deneme sürümü, henüz az denendi', 'Uygulamayı Applications klasörüne taşı ve aç. Engellenirse Sistem Ayarları, Gizlilik ve Güvenlik bölümünde “Yine de Aç”a bas.'],
      linux: ['Linux', 'Deneme sürümü, x86-64', 'Arşivi aç, içindeki install.sh dosyasını çalıştır. Uygulamayı menüne ekler.'],
    },
    own: ['Kendi sunucunu mu kuracaksın?', 'Open Party açık kaynak. Kendi makinende çalıştırabilir, yayın sunucusu ekleyebilirsin.', 'Geliştirici sayfasına git'],
  },
  devPage: {
    title: 'Parti senin makinende', sub: 'Open Party açık kaynak. Tek komutla kendi sunucuna kurar, istersen parçalara bölüp birkaç makineye dağıtırsın.', meta: 'Open Party’yi kendi sunucuna kur: tam paket, yalnız yayın sunucusu, yalnız arayüz ya da TURN. Komutlar ve yeni yayın sunucusu ekleme.',
    source: 'Kaynak kodu', start: 'Kurulumu başlat', partsTitle: 'Beş parça, istersen hepsi tek sunucuda', partsText: 'Kurulum sihirbazı birkaç soru sorar, sonunda yapıştıracağın tek bir satır ya da Dokploy kodu verir.',
    parts: { api: 'API', web: 'Uygulama', site: 'Site', node: 'Yayın', turn: 'TURN' },
    needs: [['Linux bir sunucu', 'Docker yoksa kurulum onu da kurmayı önerir.'], ['Oda başına 2,5 GB bellek', 'Her oda kendi Firefox’unu açar.'], ['Bir alan adı', 'app. ve api. adresleri onun altında açılır.']],
    node: { title: 'Kalabalık mı oldu? Bir sunucu daha', text: 'Her yayın sunucusu yeni odalara yer açar. API yeni odayı en boş olana verir.', main: 'Ana sunucu', fresh: 'Yeni sunucu', code: 'kurulum kodu', added: 'ev2 eklendi',
      note: 'İki makine arasında WireGuard ya da Tailscale gibi özel bir ağ olmalı. 9400 ve 9500 portlarındaki trafik şifresizdir, kurulum da herkese açık bir adresi kabul etmez.' },
    split: { title: 'Parçaları ayır', turn: ['TURN’ü ayrı tut', 'Ziyaretçiler TURN sunucusunun IP’sini görür. Ayrı makinede durursa ve ana sunucun bir proxy arkasındaysa ana adresin gizli kalır.'], web: ['Arayüzü başka yerde barındır', 'Uygulama ve site başka bir makinede çalışabilir. Oturum çerezi ortak olduğu için app. ve api. aynı alan adında kalmalı.'] },
    care: { title: 'Kurduktan sonra', text: 'Kurulum klasöründe, yani /opt/openparty içinde, openparty adında bir komut kalır.', list: ['Nelerin çalıştığını gösterir', 'Günlükleri canlı akıtır', 'Yedek alır, sonra yeni sürüme geçer', 'Veritabanını, yüklemeleri ve ayarları tek dosyada saklar', 'Kaldırır, verilerine dokunmaz'] },
    honest: 'Tor yalnızca odadaki tarayıcının trafiğini taşır. Sunucuyu işleten kişi odada olanları görebilir, bunu misafirlerine söyle.', end: 'Kodu oku, değiştir, kendin barındır', license: 'AGPL-3.0 lisanslı. Değiştirip ağ üzerinden sunarsan kaynağını da paylaşman gerekir.',
  },
  setupPage: {
    title: 'Kurulum', meta: 'Birkaç soruya cevap ver, Open Party’yi sunucuna kuracak tek satırı ya da Dokploy kodunu al.', next: 'Devam', back: 'Geri', copy: 'Kopyala', copied: 'Kopyalandı', now: 'Şu anki adım',
    steps: { parts: 'Parçalar', address: 'Adres', admin: 'Yönetici', db: 'Veritabanı', code: 'Bağlantı', where: 'Nereye', done: 'Kur' },
    parts: { q: 'Bu sunucuda ne çalışsın?', text: 'Emin değilsen hepsini açık bırak.',
      list: {
        app: ['Uygulama', 'Arkadaşlarının girdiği ekran: giriş, odalar, sohbet.'], site: ['Tanıtım sitesi', 'Ana sayfa, gizlilik ve koşullar. Şu an baktığın site.'], api: ['API', 'Beyni: hesapları, odaları ve mesajları tutar.'],
        node: ['Yayın sunucusu', 'Odadaki tarayıcıyı açar, görüntüsünü yayınlar. En çok bellek isteyen parça.'], turn: ['TURN', 'Görüntüyü ve sesi odadakilere taşır.'],
      },
      hints: { noNode: 'Yayın sunucusu olmadan giriş yapılır ama odadaki tarayıcı açılmaz. Sonradan ekleyebilirsin.', noTurn: 'TURN olmadan görüntü ve ses gelmez. Başka bir makinede çalışması gerekir.', noApi: 'API başka bir sunucuda çalışıyor olmalı.' },
      local: 'Önce kendi bilgisayarımda denemek istiyorum', localText: 'Bu satırı terminale yapıştır. Docker yeter, alan adı gerekmez. Windows’ta WSL içinde çalıştır.' },
    address: { q: 'Hangi adreste açılsın?', text: 'Alan adını bir kez yaz, gerisini ondan çıkarırız.', plain: 'Sunucunun adresi ne?', domain: 'Alan adın', gives: { site: 'Tanıtım sitesi', app: 'Uygulama', api: 'API' }, ip: 'Bu sunucunun IP adresi', ipHelp: 'Sunucuyu kiraladığın panelde yazar. Görüntü ve ses bu adrese gelir.', turn: 'TURN sunucusunun adresi', turnHelp: 'Henüz yoksa böyle bırak, TURN’ü kurunca bu adı ona yönlendirirsin.' },
    admin: { q: 'Yönetici kim olsun?', text: 'Kurulumdan sonra bu e-postayla kayıt ol, yönetim paneli sana açılır.', email: 'E-posta adresin' },
    db: { q: 'Veritabanı nerede dursun?', text: 'Hesaplar ve mesajlar burada saklanır.', ours: ['Siz kurun', 'Ayrı bir şey yapman gerekmez. PostgreSQL aynı sunucuda çalışır.'], own: ['Benim veritabanım var', 'Boş bir PostgreSQL veritabanının linkini verirsin.'], link: 'Veritabanı linki', help: 'Link bu sayfadan çıkmaz, yalnızca en sonda alacağın kurulumun içine yazılır. Dokploy’da açtığın veritabanının Internal Connection URL’i de olur.' },
    code: { q: 'API’nle tanıştıralım', text: 'İki sunucunun birbirine güvenmesi için ortak anahtarları gerekir.', paste: 'Ana sunucudaki ayarlar', help: 'API Dokploy’daysa Environment sekmesindeki her şeyi kopyalayıp buraya yapıştır. Komutla kurduysan orada sudo /opt/openparty/openparty code çalıştır ve verdiği kodu yapıştır.', bind: 'Bu sunucunun özel ağ adresi', bindHelp: 'API’nin bu makineye ulaştığı adres, örneğin Tailscale ya da WireGuard’daki. Aradaki trafik şifresiz olduğu için herkese açık bir IP olmaz.' },
    where: { q: 'Nereye kuruyoruz?', text: 'Ayarların hazır. Son soru bu.', dokploy: ['Dokploy', 'Bir kod veririz, Dokploy’a yapıştırırsın. Alan adları ve HTTPS kendiliğinden eklenir.'], server: ['Kendi sunucum', 'Bir satır veririz, terminale yapıştırırsın. Gerekirse Docker’ı da kurar.'], proxy: 'Sunucuda zaten nginx ya da Caddy gibi bir şey çalışıyor' },
    done: { q: 'Hazır, sıra sende', text: 'Yaptıkça işaretle.', again: 'Baştan başla', secret: 'Bunun içinde şifrelerin var, kimseyle paylaşma.',
      dns: ['Alan adlarını yönlendir', 'Alan adını aldığın yerde bu adlar için birer A kaydı aç, hepsi sunucunun IP adresine gitsin. Cloudflare kullanıyorsan SSL ayarını Full yap.'],
      ports: ['Portları aç', 'Sunucunun güvenlik duvarında şunlara izin ver:'],
      create: ['Dokploy’da boş bir servis aç', 'Projende Create Service → Compose’u seç, bir ad ver ve oluştur. Çalışan bir servisin içine yapıştırma, ayarları silinir.'],
      paste: ['Kurulum kodunu yapıştır', 'Servisin Advanced sekmesinde Import kutusunu bul. Kodu yapıştır, Load’a, açılan pencerede Import’a bas.'], code: 'Kurulum kodu',
      deploy: ['Deploy’a bas', 'General sekmesinde. Alan adların Domains sekmesine kendiliğinden eklenmiş olur.'], isolated: 'Aynı sekmede Enable Isolated Deployment ayarını görüyorsan kapat ve Save’e bas. Açık kalırsa yayın sunucusu ve TURN çalışmaz. Görmüyorsan bir şey yapman gerekmez.',
      run: ['Bu satırı sunucunda çalıştır', 'Sunucuna SSH ile bağlan ve yapıştır.'],
      proxy: ['Proxy’ni bağla', 'Bu adları şu adrese yönlendir, WebSocket’e de izin ver:'],
      tell: ['API’ne yeni sunucuyu söyle', 'API Dokploy’daysa ilk satırı Environment’taki WORKERS ayarına ekle, varsa öncekiyle arasına virgül koy ve yeniden Deploy et. Komutla kurduysan ikinci satırı orada çalıştır.'],
      turn: ['API’ne TURN adresini söyle', 'API’nin ayarlarındaki TURN adresi bu olmalı:'],
      open: ['Aç ve kayıt ol', 'Şu adrese gir, bu e-postayla kayıt ol:'], see: ['Aç ve bak', 'Birkaç dakika içinde burada:'] },
    errors: { parts: 'En az bir parça seç.', domain: 'Bu bir alan adına benzemiyor. Örnek: ornek.com', ip: 'Herkese açık bir IP adresi gerekir. Örnek: 203.0.113.7', turnHost: 'Bir IP adresi ya da alan adı yaz.', email: 'Geçerli bir e-posta yaz.', db: 'Link şuna benzemeli: postgres://kullanıcı:şifre@adres:5432/ad', dbLocal: 'localhost burada işe yaramaz, çünkü konteynerin kendisi demek. Sunucunun ulaşabildiği bir adres yaz.', code: 'İçinde gereken anahtarları bulamadım. Kodun ya da ayarların tamamını yapıştır.', bind: 'Özel bir adres gerekir. Örnek: 10.0.0.7 ya da 100.64.0.7' },
  },
  notFound: { title: 'Bu sayfa yok', text: 'Link eski olabilir ya da yanlış yazılmış olabilir.', home: 'Ana sayfaya dön' },
  hero: {
    l1: 'Film gecesi,', l2: 'herkes kendi kanepesinden',
    sub: 'Arkadaşlarınla tek bir tarayıcıyı birlikte aç. Herkes aynı sayfayı görür, aynı sesi duyar; fareyi isteyen sırayla kullanır.',
    cta: 'Oda aç', link: 'openparty.me/invite/7fK2mQ…',
    url: 'kısa animasyon filmi', driver: 'Kumanda Mira’da', ask: 'Kumandayı iste',
    chat: [['Jonas', 'ses sende iyi mi?'], ['', 'evet, harika'], ['Mira', 'şu sahneyi bekleyin 👀']],
    s1: 'kumanda sende!',
  },
  demo: { room: 'Cuma gecesi', you: 'Sen', youDrive: 'Kumanda sende', pricing: 'Ücretsiz başla, istersen Premium', pricingText: 'Odalar herkese ücretsiz. Premium bir oda sahibinin odasında herkes 1080p, 60 FPS izler.', pricingCta: 'Fiyatlara bak', poke: 'Dokun, ses versin', chirp: ['cik cik!', 'parti!', 'hadi izleyelim!', 'vırak!'] },
  uses: ['Film gecesi', 'Maç', 'Dizi maratonu', 'Birlikte alışveriş', 'Tatil planı', 'Video çukuru', 'Ders çalışma', 'Oyun izleme'],
  how: {
    title: 'Üç adımda içerdesiniz',
    steps: [
      ['Oda aç', 'Bir isim ver. Sen herkese açmadıkça onu yalnızca davet ettiklerin bulabilir.'],
      ['Linki at', 'Grup sohbetine bırak. Arkadaşların giriş yapar ve içeridedir, bilgisayardan ya da telefondan.'],
      ['İstediğiniz yere gidin', 'Her zamanki gibi ara ya da adresini yaz. Herkes zaten aynı sayfaya bakıyor.'],
    ],
  },
  big: {
    title: 'Kanepeden yönetilen parti',
    drive: ['Kumanda', 'Fare sırası sende', 'Aynı anda tek kişi kullanır, diğerleri ister. Telefonda Kontrol sekmesi touchpad olur, yani koltuktan yönetmek gayet mümkün.', ['İste, onay al', 'İki parmakla kaydır', 'Telefon klavyesi']],
    queue: ['Sıra', 'Sıra varsa tartışma yok', 'Herkes link atar, her linke bir oy verir. Siz izlerken en çok istenen yukarı çıkar.', [['Kısa animasyon', 3], ['Kedi videoları', 2], ['Kamp rotası', 1]]],
    point: ['Göster', 'Orası. Hayır, orası', 'Görüntüye tıkla, herkes tam o noktada adının yazdığı bir halka görsün. Kumanda sende olmasa da olur.'],
    chat: ['Sohbet', 'Film boyunca fısıldaşın', 'Sohbet görüntünün yanında durur, tam ekranda köşeye küçülür. Yanıtla, planı sabitle, esprileri sakla.', ['📌 21:00 film, sonra maç', 'tamamdır 👍']],
  },
  all: { count: '{0} özellik, hepsi odada' },
  tiles: { polls: ['Anket ve mola', 'Sırada ne izleneceğine karar verin ya da herkesin gördüğü bir geri sayımla mola verin.'] },
  cats: { Watch: 'İzle', Drive: 'Yönet', Decide: 'Karar ver', Talk: 'Konuş', Door: 'Kapı' },
  lock: {
    title: 'Senin odan, senin davetlilerin',
    text: 'Odalar baştan özeldir. Her davetin süresi kendiliğinden dolabilir, şifre de bir dokunuş uzakta. Biri geceyi bozarsa odadan çıkar.',
    chips: ['Süreli linkler', 'Oda şifresi', 'Moderatörler', 'Çıkar ya da yasakla'],
  },
  end: { a: 'Buyur', b: 'gel', text: 'Odanı kur, linki at, birlikte izleyin.', cta: 'Oda aç' },
  footer: { privacy: 'Gizlilik', terms: 'Kullanım koşulları', made: 'Arkadaşlarla izlemek için yapıldı.', legal: 'Yasal', account: 'Hesap', register: 'Kayıt ol', by: ['Bir', 'ürünüdür'] },
  legal: { effective: 'Yürürlük tarihi: 26 Aralık 2026' },
  a11y: { skip: 'İçeriğe geç', heroAlt: 'Bir open party odası: ortada herkesin izlediği film, sağda sohbet, altta odadaki arkadaşlar' },
};

type Dict = typeof tr;
const en: Dict = {
  title: 'open party: one browser, everyone in it',
  description: 'Open one browser together with your friends. Everyone sees the same page and hears the same sound; anyone can take a turn with the mouse.',
  nav: { features: 'Features', how: 'How it works', login: 'Log in', cta: 'Open a room', lang: 'Language',
    product: 'Product', pricing: 'Pricing', all: 'All features', seeAll: 'See all', main: 'Main menu', open: 'Open menu', close: 'Close menu', download: 'Download', dev: 'Developers' },
  catText: { Watch: 'Same picture, same sound, reactions', Drive: 'Taking turns, touchpad, keyboard', Decide: 'Voted queue, polls, breaks', Talk: 'Chat beside the picture', Door: 'Invites, passwords, moderators' },
  usesSec: { title: 'One link, any kind of night', text: 'A film, the match, shopping or a trip plan: whatever you open in the room, everyone sees at the same time.' },
  catPage: {
    Watch: ['Laugh at the same time', 'The room streams one browser to everyone, live. Picture and sound come from the same place, so nobody has to count down.'],
    Drive: ['Pass the mouse around', 'Anyone can ask, whoever runs the room says yes. Your phone becomes a touchpad and your keyboard types into the shared page.'],
    Decide: ['What to watch, settled', 'Throw links in the queue and vote, or start a poll when you can’t decide. Breaks come with one countdown for everyone.'],
    Talk: ['Whispering is allowed', 'Chat sits right beside the picture. Reply, pin the plan to the top, and let latecomers see what they missed.'],
    Door: ['You open the door', 'A room is private from the start. You decide who comes in, when the link runs out and who has to leave.'],
  },
  scenes: {
    remote: 'Remote', pad: 'Slide around here', ad: 'AD', question: 'What’s on tonight?', minutes: '{0} min', find: 'Search the chat', none: 'No message like that',
    missed: [['Mira', 'came in'], ['Sam', 'took the mouse'], ['Jonas', 'left']],
    small: [['Jonas', 'popcorn is ready 🍿'], ['Mira', 'here we go!'], ['Sam', 'saving this one 😂']],
  },
  howPage: {
    link: 'See it step by step', sub: 'A name, a link, a film. That’s all.', coming: ['on my way 🍿', '2 minutes!', 'save me a seat'],
    know: 'Good to know before you start',
    facts: [
      ['Most sites work, not all', 'Most pages that open in Firefox do. Some paid streaming services block shared browsers or need copy protection, so try yours before the big night.'],
      ['Keep private accounts out', 'Whoever has the mouse can use what is logged in, and whoever runs this site could see the room. Open your bank in your own browser.'],
      ['The picture is not saved', 'Nor are the sound and what you type. We do keep your account, your rooms, sign-ins with their IP address, and chat until the room ends. We don’t promise anonymity.'],
    ],
  },
  featuresPage: { title: 'Everything in a room', sub: 'One browser, everyone in it. Everything a room can do, and what it is good for.', cta: 'Open your room' },
  pricing: {
    title: 'Movie night is free', sub: 'Open a room, send the link, start watching. Premium is there if you watch on a big screen.',
    meta: 'open party is free. With {0} everyone in your room watches in {1}p at {2} FPS: {3}.',
    monthly: 'Monthly', yearly: 'Yearly', free: 'Free', freeTag: 'Everything you need for a movie night with friends', freeAll: 'Every room feature', freeCta: 'Start for free', paidTag: 'For TVs and big screens', paidCta: 'Start with {0}',
    perMonth: 'month', perYear: 'year', yearlyNote: 'Comes to {0} a month, billed yearly', hours: '{0} hours', minutes: '{0} minutes',
    rows: { time: '{0} of browser time a month', timeInf: 'Unlimited browser time', browsers: '{0} browser at a time', browsersInf: 'Unlimited browsers', members: 'Up to {0} people in a room', membersInf: 'Unlimited people in a room', badge: '{0} badge included' },
    both: 'In every plan', ownerTitle: 'One person pays, the whole room gets it', owner: 'The room owner’s plan sets the quality. If you have {0}, everyone who comes to your room watches in {1}p, and they don’t need to buy anything.',
    off: 'Everything is free right now. Plans will show up here once they open.', down: 'Premium prices could not be loaded right now. Try again in a moment.', fine: 'Tax may be added depending on your country. Payments go through Polar; cancel any time.',
  },
  downloadPage: {
    title: 'Which screen are you on?', meta: 'Download open party for Windows, macOS and Linux, or open it in your browser. The phone app is on its way.', home: 'Get the app',
    tabs: { pc: 'Computer', web: 'Browser', phone: 'Phone' },
    pc: ['A window of its own', 'It doesn’t get lost between your tabs. Notifications arrive, shortcuts work, and the room stays close at hand.'],
    web: ['Nothing to install', 'Click the link and you’re in. It works on a laptop and on a phone, and there is nothing to update.'],
    phone: ['The app is on its way', 'The phone app isn’t ready yet. Until it is, rooms open in your phone’s browser, and the control tab works as a touchpad.'],
    get: 'Download for {0}', open: 'Open in the browser', others: 'Other systems', soon: 'The first version is being prepared. Until then you can open it in the browser.', poke: 'Wake it up', sleepy: ['not yet…', 'five more minutes', 'nearly there!'],
    systems: 'Your computer may ask first', why: 'The files aren’t signed yet, so Windows and macOS want a yes from you once.', version: 'Version {0}', size: '{0} MB', wait: 'Being prepared',
    list: {
      windows: ['Windows', 'Windows 10 and 11', 'Open the file and press Install. If a blue window shows up, choose “More info”, then “Run anyway”.'],
      macos: ['macOS', 'Early version, not tested much yet', 'Move the app to Applications and open it. If it is blocked, choose “Open Anyway” in System Settings, under Privacy & Security.'],
      linux: ['Linux', 'Early version, x86-64', 'Unpack the archive and run install.sh inside. It adds the app to your menu.'],
    },
    own: ['Want a server of your own?', 'Open Party is open source. Run it on your own machine and add streaming servers as you grow.', 'Go to the developer page'],
  },
  devPage: {
    title: 'The party, on your machine', sub: 'Open Party is open source. One command puts it on your own server, or you can split it into parts over several machines.', meta: 'Run Open Party on your own server: the whole package, only a streaming server, only the interface, or TURN. The commands, and how to add a streaming server.',
    source: 'Source code', start: 'Start the setup', partsTitle: 'Five parts, all on one server if you like', partsText: 'The setup asks a few questions and ends with a single line to paste, or a code for Dokploy.',
    parts: { api: 'API', web: 'App', site: 'Site', node: 'Stream', turn: 'TURN' },
    needs: [['A Linux server', 'If Docker is missing, the installer offers to add it.'], ['2.5 GB of memory per room', 'Every room opens its own Firefox.'], ['A domain', 'The app. and api. addresses open under it.']],
    node: { title: 'Getting crowded? Add a server', text: 'Every streaming server makes space for more rooms. The API gives a new room to the least busy one.', main: 'Main server', fresh: 'New server', code: 'install code', added: 'ev2 was added',
      note: 'The two machines need a private network between them, such as WireGuard or Tailscale. Traffic on ports 9400 and 9500 is not encrypted, and the installer refuses a public address.' },
    split: { title: 'Split it up', turn: ['Keep TURN apart', 'Visitors see the IP of the TURN server. With TURN on its own machine and your main server behind a proxy, your main address stays private.'], web: ['Host the interface elsewhere', 'The app and the site can run on another machine. They share a session cookie with the API, so app. and api. have to stay on one domain.'] },
    care: { title: 'Once it runs', text: 'The installer leaves a command called openparty in its folder, /opt/openparty.', list: ['Shows what is running', 'Follows the logs live', 'Makes a backup, then moves to the new version', 'Keeps the database, uploads and settings in one file', 'Removes it and leaves your data alone'] },
    honest: 'Tor only carries the traffic of the browser in the room. Whoever runs the server can see what happens in there, so tell your guests.', end: 'Read it, change it, host it', license: 'Licensed under AGPL-3.0. If you offer a changed version over a network, you have to share its source.',
  },
  setupPage: {
    title: 'Setup', meta: 'Answer a few questions and get the single line, or the Dokploy code, that puts Open Party on your server.', next: 'Next', back: 'Back', copy: 'Copy', copied: 'Copied', now: 'Current step',
    steps: { parts: 'Parts', address: 'Address', admin: 'Admin', db: 'Database', code: 'Connect', where: 'Where', done: 'Install' },
    parts: { q: 'What should run on this server?', text: 'Not sure? Leave everything on.',
      list: {
        app: ['App', 'The screen your friends use: log-in, rooms, chat.'], site: ['Public site', 'The home page, privacy and terms. The site you are looking at.'], api: ['API', 'The brain: it keeps the accounts, rooms and messages.'],
        node: ['Streaming server', 'Opens the browser in the room and streams its picture. It needs the most memory.'], turn: ['TURN', 'Carries the picture and sound to everyone in the room.'],
      },
      hints: { noNode: 'Without a streaming server people can log in, but the browser in the room won’t open. You can add one later.', noTurn: 'Without TURN there is no picture or sound. It has to run on another machine.', noApi: 'The API has to be running on another server.' },
      local: 'I want to try it on my own computer first', localText: 'Paste this line into a terminal. Docker is enough, no domain needed. On Windows, run it inside WSL.' },
    address: { q: 'Where should it open?', text: 'Type your domain once, the rest follows from it.', plain: 'What is the server’s address?', domain: 'Your domain', gives: { site: 'Public site', app: 'App', api: 'API' }, ip: 'IP address of this server', ipHelp: 'You find it in the panel where you rent the server. Picture and sound go through this address.', turn: 'Address of the TURN server', turnHelp: 'Don’t have one yet? Leave it like this and point the name to it once TURN is installed.' },
    admin: { q: 'Who is the admin?', text: 'Sign up with this e-mail after installing, and the admin panel opens for you.', email: 'Your e-mail address' },
    db: { q: 'Where should the database live?', text: 'Accounts and messages are kept there.', ours: ['Set it up for me', 'Nothing else to do. PostgreSQL runs on the same server.'], own: ['I have my own', 'You give the link of an empty PostgreSQL database.'], link: 'Database link', help: 'The link never leaves this page, it only goes into the install you get at the end. The Internal Connection URL of a database made in Dokploy works too.' },
    code: { q: 'Let’s introduce it to your API', text: 'The two servers need the same keys to trust each other.', paste: 'Settings from the main server', help: 'If the API is on Dokploy, copy everything in its Environment tab and paste it here. If you used the command, run sudo /opt/openparty/openparty code there and paste what it prints.', bind: 'Private network address of this server', bindHelp: 'The address your API reaches this machine at, such as its Tailscale or WireGuard one. Traffic between them is not encrypted, so a public IP won’t do.' },
    where: { q: 'Where are we installing it?', text: 'Your settings are ready. This is the last question.', dokploy: ['Dokploy', 'You get a code to paste into Dokploy. The domains and HTTPS are added for you.'], server: ['My own server', 'You get one line to paste into the terminal. It adds Docker too if needed.'], proxy: 'Something like nginx or Caddy already runs on the server' },
    done: { q: 'Ready, over to you', text: 'Tick things off as you go.', again: 'Start over', secret: 'Your passwords are in here, so don’t share it.',
      dns: ['Point your domain', 'Where you bought the domain, add an A record for each of these names, all leading to the server’s IP address. On Cloudflare, set SSL to Full.'],
      ports: ['Open the ports', 'Allow these in the server’s firewall:'],
      create: ['Make an empty service in Dokploy', 'In your project choose Create Service → Compose, name it and create it. Don’t paste into a service that is already running: its settings would be erased.'],
      paste: ['Paste the install code', 'Find the Import box in the service’s Advanced tab. Paste the code, press Load, then Import in the window that opens.'], code: 'Install code',
      deploy: ['Press Deploy', 'It is in the General tab. Your domains are already in the Domains tab.'], isolated: 'If you see Enable Isolated Deployment in the same tab, switch it off and press Save. The streaming server and TURN don’t work with it on. If you don’t see it, there is nothing to do.',
      run: ['Run this line on your server', 'Connect to your server over SSH and paste it.'],
      proxy: ['Connect your proxy', 'Send these names to the address below, and allow WebSocket:'],
      tell: ['Tell your API about the new server', 'If the API is on Dokploy, add the first line to WORKERS in its Environment tab, with a comma after anything already there, and deploy again. If you used the command, run the second line there.'],
      turn: ['Tell your API the TURN address', 'The TURN address in your API’s settings has to be:'],
      open: ['Open it and sign up', 'Go to this address and sign up with this e-mail:'], see: ['Open it', 'In a few minutes it is here:'] },
    errors: { parts: 'Choose at least one part.', domain: 'That doesn’t look like a domain. Example: example.com', ip: 'A public IP address is needed. Example: 203.0.113.7', turnHost: 'Type an IP address or a domain.', email: 'Type a valid e-mail address.', db: 'The link should look like postgres://user:password@host:5432/name', dbLocal: 'localhost won’t work here, because it means the container itself. Use an address the server can reach.', code: 'The keys aren’t in there. Paste the whole code or all of the settings.', bind: 'A private address is needed. Example: 10.0.0.7 or 100.64.0.7' },
  },
  notFound: { title: 'This page doesn’t exist', text: 'The link may be old, or mistyped.', home: 'Back to the home page' },
  hero: {
    l1: 'Movie night,', l2: 'from every couch',
    sub: 'Open one browser together with your friends. Everyone sees the same page and hears the same sound; anyone can take a turn with the mouse.',
    cta: 'Open a room', link: 'openparty.me/invite/7fK2mQ…',
    url: 'short animated film', driver: 'Mira has the mouse', ask: 'Ask for the mouse',
    chat: [['Jonas', 'is the sound ok for you?'], ['', 'yes, perfect'], ['Mira', 'wait for this scene 👀']],
    s1: 'your turn!',
  },
  demo: { room: 'Friday night', you: 'You', youDrive: 'You have the mouse', pricing: 'Start free, go Premium if you like', pricingText: 'Rooms are free for everyone. In a Premium owner’s room everyone watches in 1080p at 60 FPS.', pricingCta: 'See pricing', poke: 'Poke a friend', chirp: ['tweet!', 'party!', 'let’s watch!', 'ribbit!'] },
  uses: ['Movie night', 'The match', 'Series marathon', 'Shopping together', 'Trip planning', 'Video rabbit holes', 'Study session', 'Watching games'],
  how: {
    title: 'In you go, in three steps',
    steps: [
      ['Open a room', 'Give it a name. Only people you invite can find it, unless you list it for everybody.'],
      ['Drop the link', 'Into the group chat it goes. Friends sign in and they are there, laptop or phone.'],
      ['Go anywhere', 'Search or type an address like you always do. Everyone is already looking at it.'],
    ],
  },
  big: {
    title: 'A party you run from the sofa',
    drive: ['Drive', 'Your turn with the mouse', 'One person drives at a time, everyone else can ask. On a phone the control tab becomes a touchpad, so the sofa is a fine place to steer from.', ['Ask and get a yes', 'Two-finger scroll', 'Phone keyboard']],
    queue: ['Queue', 'The queue keeps the peace', 'Everybody throws in links and gets one vote for each. The most wanted one climbs to the top while you watch.', [['Short animation', 3], ['Cat videos', 2], ['Camping route', 1]]],
    point: ['Point', 'There. No, there', 'Click the picture and everyone sees a ring with your name on that exact spot. You don’t need the mouse for it.'],
    chat: ['Chat', 'Whisper all through the film', 'Chat sits beside the picture and shrinks to a corner in full screen. Reply, pin the plan, save the jokes.', ['📌 9pm film, then the match', 'deal 👍']],
  },
  all: { count: '{0} features, all in the room' },
  tiles: { polls: ['Polls and breaks', 'Settle what to watch next, or call a break with one countdown everyone sees.'] },
  cats: { Watch: 'Watch', Drive: 'Drive', Decide: 'Decide', Talk: 'Talk', Door: 'Door' },
  lock: {
    title: 'Your room, your guest list',
    text: 'Rooms are private by default. Every invite can run out by itself, and a password is one tap away. If someone spoils the evening, they are out.',
    chips: ['Links that expire', 'Room password', 'Moderators', 'Remove or ban'],
  },
  end: { a: 'Come', b: 'in', text: 'Set up your room, drop the link, watch together.', cta: 'Open a room' },
  footer: { privacy: 'Privacy', terms: 'Terms of use', made: 'Made for watching with friends.', legal: 'Legal', account: 'Account', register: 'Sign up', by: ['A', 'product'] },
  legal: { effective: 'Effective date: 26 December 2026' },
  a11y: { skip: 'Skip to content', heroAlt: 'An open party room: the film everyone is watching, the chat on the right, the friends in the room below' },
};

/** The panel's words over the built-in ones, by path. A path the panel doesn't have keeps the built-in word. */
function overlay<T>(base: T, snap: Words, path: string): T {
  if (typeof base === 'string') return (snap[path] || base) as T;
  if (Array.isArray(base)) return base.map((x, i) => overlay(x, snap, `${path}.${i}`)) as T;
  if (base && typeof base === 'object') return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, overlay(v, snap, `${path}.${k}`)])) as T;
  return base;
}
type All = { t: Dict; features: [Cat, string, string][] };
const made = new WeakMap<Words, All>(), none: Words = {};
/** Turkish has its own words here; every other language falls back to English, as the panel has it. */
function all(): All {
  const { language: { code }, words } = now(), own = words[code] ?? none; let a = made.get(own);
  if (!a) {
    const isTr = code === 'tr-TR', snap = isTr ? own : { ...words['en-GB'], ...own };
    a = { t: overlay<Dict>(isTr ? tr : en, snap, 'site'), features: overlay(isTr ? FEATURES_TR : FEATURES_EN, snap, 'site.features') };
    if (own !== none) made.set(own, a);
  }
  return a;
}
/** Reads like the thing itself, but always in the language of the page being rendered. */
const live = <T extends object>(like: T, get: () => T) => new Proxy(like, {
  get: (_, k) => { const at = get(), v = Reflect.get(at, k); return typeof v === 'function' ? v.bind(at) : v; }, has: (_, k) => Reflect.has(get(), k) });
export const t: Dict = live({} as Dict, () => all().t);

/** Every feature of a room, by group: [group, name, one line]. */
type Cat = keyof Dict['cats'];
const FEATURES_TR: [Cat, string, string][] = [
  ['Watch', 'Aynı görüntü, aynı ses', 'Tek tarayıcı herkese yayınlanır, kimsenin “üç, iki, bir, başlat” demesi gerekmez'],
  ['Watch', 'Tepkiler', 'Bütün odanın gördüğü, ekranda süzülen sekiz emoji'],
  ['Watch', 'Tam ekranda sohbet', 'Köşede küçük bir sohbet penceresi kalır, istersen kapatırsın'],
  ['Watch', 'Resim içinde resim', 'Başka bir işle uğraşırken oda küçük bir pencerede dursun'],
  ['Watch', 'Oda ışığı', 'Görüntünün renkleri çevresine hafifçe yayılır'],
  ['Watch', 'Büyüteç', 'Küçük yazıları büyüt, diğerlerinin ekranı değişmesin'],
  ['Watch', 'Uyku zamanlayıcısı', '1 dakikadan 8 saate kadar ayarla, vakti gelince odadan çıkarsın'],
  ['Drive', 'Kumanda tek kişide', 'Aynı imleç için kimse kavga etmez'],
  ['Drive', 'Kumandayı iste', 'Odayı yönetenlere istek gider, evet ya da hayır derler'],
  ['Drive', 'Kumandayı geri al', 'Oda sahibi ve moderatörler istedikleri an devralabilir'],
  ['Drive', 'Telefonun touchpad olsun', 'Kaydır, dokun, iki parmakla gezin, sağ tık için basılı tut'],
  ['Drive', 'Kendi klavyen', 'Ortak sayfaya bilgisayardan ya da telefondan yaz'],
  ['Drive', 'Reklam engelleyici içinde', 'Ortak tarayıcıda baştan açık gelir'],
  ['Decide', 'Oylamalı sıra', 'Bağlantı ekleyin, oylayın, en çok istenen önce açılsın'],
  ['Decide', 'Anketler', 'Soruyu sor, süre ver, sonuçları canlı izle'],
  ['Decide', 'Molalar', '2, 5, 10 ya da 15 dakika, herkese tek geri sayım'],
  ['Decide', 'Yerini göster', 'Görüntüye tıkla, adının yazdığı halka herkeste belirsin'],
  ['Talk', 'Görüntünün yanında sohbet', 'Yanıtlar ve emojilerle, oda bitene kadar kayıtlı'],
  ['Talk', 'Mesaj sabitle', 'Plan en üstte dursun, geç gelen de görsün'],
  ['Talk', 'Kaydet ve ara', 'Güzel mesajları kendine sakla, sonra bul'],
  ['Talk', 'Ne kaçırdım?', 'Kısa bir liste kimin geldiğini, gittiğini ve kumandayı aldığını gösterir'],
  ['Door', 'Baştan özel', 'Oda, sen herkese açmadıkça hiçbir listede görünmez'],
  ['Door', 'Süresi dolan davetler', 'Bir saat, bir ay ya da belli bir kişi sayısından sonra'],
  ['Door', 'Oda şifresi', 'İstediğin an bir kilit daha'],
  ['Door', 'Moderatörler', 'Güvendiğin arkadaşların geceyi seninle yönetsin'],
  ['Door', 'Çıkar ve yasakla', 'Tadı kaçıran biri olursa kapı dışarı'],
];
const FEATURES_EN: [Cat, string, string][] = [
  ['Watch', 'Same picture, same sound', 'One browser streams to everyone, so nobody has to count down to press play'],
  ['Watch', 'Reactions', 'Eight emoji that float over the picture for the whole room'],
  ['Watch', 'Full screen with chat', 'A small chat window stays in the corner, and you can close it'],
  ['Watch', 'Picture in picture', 'Keep the room in a small window while you do something else'],
  ['Watch', 'Room light', 'The colours of the picture glow softly around it'],
  ['Watch', 'Magnifier', 'Zoom in on small print without changing it for the others'],
  ['Watch', 'Sleep timer', 'Set it from 1 minute to 8 hours, and you slip out on time'],
  ['Drive', 'One driver at a time', 'No two people fighting over the same pointer'],
  ['Drive', 'Ask for the mouse', 'The people in charge get a request and say yes or no'],
  ['Drive', 'Take it back', 'Owners and moderators can take over at any moment'],
  ['Drive', 'Touchpad on your phone', 'Slide, tap, scroll with two fingers, hold for a right click'],
  ['Drive', 'Your own keyboard', 'Type into the shared page from a laptop or a phone'],
  ['Drive', 'Ad blocker included', 'The shared browser comes with one already switched on'],
  ['Decide', 'A queue with votes', 'Add links, vote, and the most wanted one goes first'],
  ['Decide', 'Polls', 'Ask a question, set a time, see the bars move'],
  ['Decide', 'Breaks', '2, 5, 10 or 15 minutes, with one countdown for all'],
  ['Decide', 'Point at it', 'Click the picture and a ring with your name appears for everyone'],
  ['Talk', 'Chat beside the picture', 'With replies and emoji, saved until the room ends'],
  ['Talk', 'Pin a message', 'Keep the plan at the top where latecomers can see it'],
  ['Talk', 'Save and search', 'Keep the good lines for yourself and find them again'],
  ['Talk', 'What did I miss', 'A short activity list shows who came, went and drove'],
  ['Door', 'Private by default', 'A room is only listed if you make it public'],
  ['Door', 'Invites that run out', 'After an hour, a month, or a number of people'],
  ['Door', 'Room password', 'One more lock, whenever you want it'],
  ['Door', 'Moderators', 'Trusted friends can run the evening with you'],
  ['Door', 'Remove and ban', 'If someone ruins it, they are out'],
];
export const FEATURES = live([] as All['features'], () => all().features);

/** Every word in both languages, for scripts/i18n.ts. features.N.0 is a category id, not a word. */
export const SOURCE = { 'tr-TR': { ...tr, features: FEATURES_TR }, 'en-GB': { ...en, features: FEATURES_EN } };

/** The legal pages of each language, and where each one's twin lives. */
export const LEGAL = { privacy: '/privacy', terms: '/terms' };
