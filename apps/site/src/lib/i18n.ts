// The site is built once per language (tools/build.sh sets SITE_LANG); nginx serves the build that matches the
// OPENPARTY_LOCALE cookie. So the language is fixed at build time.
// The words below are the source: scripts/i18n.ts sends them to the panel's translations as site.<path> keys (site.hero.l1,
// site.how.steps.0.1…), and src/i18n/<locale>.json, pulled back from the panel, is laid over them at build time.
import trSnap from '../i18n/tr-TR.json';
import enSnap from '../i18n/en-GB.json';
export type Lang = 'tr' | 'en';
export const lang: Lang = process.env.SITE_LANG === 'en' ? 'en' : 'tr';

const tr = {
  title: 'open party: tek tarayıcı, herkes içinde',
  description: 'Arkadaşlarınla tek bir tarayıcıyı birlikte aç. Herkes aynı sayfayı görür, aynı sesi duyar; fareyi isteyen sırayla kullanır.',
  nav: { features: 'Özellikler', how: 'Nasıl çalışır', login: 'Giriş yap', cta: 'Oda aç', lang: 'Dil',
    product: 'Ürün', pricing: 'Fiyatlar', all: 'Tüm özellikler', seeAll: 'Hepsini gör', main: 'Ana menü', open: 'Menüyü aç', close: 'Menüyü kapat', },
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
    product: 'Product', pricing: 'Pricing', all: 'All features', seeAll: 'See all', main: 'Main menu', open: 'Open menu', close: 'Close menu', },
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
function overlay<T>(base: T, snap: Record<string, string>, path: string): T {
  if (typeof base === 'string') return (snap[path] ?? base) as T;
  if (Array.isArray(base)) return base.map((x, i) => overlay(x, snap, `${path}.${i}`)) as T;
  if (base && typeof base === 'object') return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, overlay(v, snap, `${path}.${k}`)])) as T;
  return base;
}
const snap = (lang === 'en' ? enSnap : trSnap) as Record<string, string>;
export const t: Dict = overlay(lang === 'en' ? en : tr, snap, 'site');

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
export const FEATURES = overlay(lang === 'en' ? FEATURES_EN : FEATURES_TR, snap, 'site.features');

/** Every word in both languages, for scripts/i18n.ts. features.N.0 is a category id, not a word. */
export const SOURCE = { 'tr-TR': { ...tr, features: FEATURES_TR }, 'en-GB': { ...en, features: FEATURES_EN } };

/** The legal pages of each language, and where each one's twin lives. */
export const LEGAL = { privacy: '/privacy', terms: '/terms' };
