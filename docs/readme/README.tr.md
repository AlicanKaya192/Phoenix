<p align="center"><img src="../../assets/phoenix-logo.svg" alt="Phoenix logosu" width="128"></p>

<h1 align="center">Phoenix</h1>

<p align="center">Adıyla seslendiğin, bilgisayarını senin için kullanan ve yapay zekâ ajanlarını tek pencerede toplayan masaüstü programı.</p>

<p align="center">
  <a href="../../README.md">English</a> · <strong>Türkçe</strong> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.zh.md">中文</a>
</p>

<p align="center"><a href="../video/phoenix.tr.mp4"><img src="../images/video.tr.webp" alt="Phoenix tanıtım videosunu izle" width="820"></a></p>

“Phoenix, VS Code'u aç ve sıfırdan bir sinir ağı yaz” dersin. Phoenix programı açar, kodu yazar, çalıştırır ve bitince sana söyler. Bu sırada hangi adımda olduğunu ekranın üstündeki küçük pencerede, yani adada görürsün.

Aynı program Claude, Codex, Gemini ve kendi bilgisayarındaki modellerle yazışman için de kullanılır. Bunlara ajan denir: soruya cevap vermenin yanında dosya yazan, komut çalıştıran ve program kullanan yapay zekâ. Ajanlar senin hesabınla, senin bilgisayarında çalışır. Phoenix hesap satmaz ve ücret almaz.

Başlamak için [Phoenix'i kur](#kurulum), ajanlarından birini bağla ve ilk mesajını yaz. Ses modelleri yüklüyse sesle konuşmayı da açabilirsin.

**İçindekiler:** [Ada ve ses](#ada-ve-sesle-kullanma) · [Ajanlar](#ajanlarla-çalışma) · [İzinler](#güvenlik-ve-izinler) · [Kontrol odası](#kontrol-odası-ve-ekip) · [Vault](#vault) · [Telefon](#telefon) · [Otomasyon](#otomasyon) · [Geliştirici araçları](#geliştirici-araçları) · [Görünüm](#görünüm-ve-kısayollar) · [Gizlilik](#gizlilik) · [Kurulum](#kurulum) · [Derleme](#kaynaktan-derleme) · [Sorular](#sık-sorulanlar)

## Ada ve sesle kullanma

![Ekranın üst kenarında duran ada, ajanın o an yaptığı adımı gösteriyor](../images/island.png)

Ada, ekranın üst kenarında duran küçük bir penceredir. Hangi programda olursan ol, Phoenix'in ne yaptığını orada görürsün ve onunla oradan konuşursun.

### Bir istek nasıl ilerler

1. **Seslenirsin.** Mikrofon yalnızca “Phoenix” sözünü bekler. Ada açılınca seni duymuş demektir; isteğini aynı cümlede söyleyebilirsin.
2. **Phoenix işi yapar.** Ajan gereken programı açar ve penceresine bakar. Orada tıklar, yazar, sürükler ya da çizer.
3. **Ada adımları gösterir.** O anki adım sade sözlerle yazar. Fareyi adanın üstüne getirince adımlar ve kaçıncı adımda olduğu görünür.
4. **Sonucu duyarsın.** İş bitince Phoenix bunu kısa bir cümleyle söyler. Soru sorduğunda adını söylemeden cevap verebilirsin.

![Phoenix'in VS Code'da sinir ağı yazdığı ekran; adada o anki adım yazıyor](../images/computer.png)

### Neler söyleyebilirsin

| Söylediğin | Ne olur |
|---|---|
| “Phoenix, VS Code'u aç ve sıfırdan bir sinir ağı yaz” | VS Code'u açar, kodu yazar, çalıştırır, bitince haber verir |
| “Phoenix, hesap makinesini aç” | Program, yapay zekâya sorulmadan açılır |
| “Phoenix, yarın yağmur yağacak mı?” | Hava durumunu birkaç sözle söyler; ilk seferde şehrini sorar |
| “Phoenix, yirmi dakika sonra fırını kapatmamı hatırlat” | Süre dolunca hatırlatır |
| “Phoenix, sesi yüzde otuz yap” | Bilgisayarın sesini ayarlar |
| “Phoenix, ekran görüntüsü al” | Görüntüyü Resimler klasörüne koyar |
| “Phoenix, ne durumda?” | Süren işin hangi noktada olduğunu anlatır |
| “Phoenix, dur, evi mavi yap” | Süren işi bırakır ve yeni isteğe geçer |
| “Phoenix, yeni sohbet aç” | Sonraki isteğin ayrı bir sohbette başlar |
| “Phoenix, düşük çabayla Opus'a geç” | Sohbet o modelle sürer; çaba söylemezsen yüksek çabayla çalışır |
| “Phoenix, Claude ile bir hesap makinesi yaz” | Bu işi Claude kendi sohbetinde yapar; sen seçtiğin modelle konuşmayı sürdürürsün |
| “Phoenix, hangi modeldesin?” | Modeli ve çabasını söyler, adada da gösterir |
| “Phoenix, geri çekil” | Ekrandan çekilir; süren iş devam eder |

Bir iş sürerken başka bir şey de isteyebilirsin. Söylediğin o işle ilgiliyse işe eklenir. İlgisizse Phoenix ona ayrıca cevap verir ve ilk iş durmaz. Phoenix konuşurken adını söylersen susar ve seni dinler. Ses, parlaklık, müzik, saat, pil, ekran kilidi, klasör ve sayfa kaydırma gibi kısa komutlar yapay zekâya gitmeden yerine getirilir.

Phoenix'i çağırınca ada, “Dinliyorum” yazısının altında hangi modelle konuştuğunu gösterir. Yeni sohbet, adada ya da ana pencerede en son seçtiğin modelle başlar. Ayarlar'ın Ada penceresi bölümünde başlangıç modelini ve çabasını sabitleyebilirsin. Söylediğin model başka bir ajanınsa aynı sohbet onunla sürer. Phoenix o ana kadar konuşulanları bir sonraki mesajınla ona verir; anahtara ya da parolaya benzeyen metinler önce gizlenir, düşünce izi ve araç çıktıları gitmez. Geçiş yapmadan başka bir modele verdiğin iş farklıdır: ona yalnızca o isteğin gider, isteğin önceki sözüne dayanıyorsa bir önceki cümlen de eklenir.

### Neyi sorar

- Program açmak, çizmek, dosya yazmak ve internette aramak için sesli istekte izin beklemez. Bu ayarı kapatabilirsin.
- Silmeden, göndermeden, internetten indirmeden ve program kurmadan önce sorar. “Evet” ya da “hayır” demen yeter.
- Veri silen komutları yalnızca elinle onaylarsın; bunun için ses yetmez.
- “Hepsini kabul et” dersen o sohbette artık sormaz. Geri alınamayan işler yine sorulur. “Yine sor” deyince eski hâline döner.

### Ayarlar ve sınırlar

Sesle konuşma ve bilgisayarı kullanma kapalı gelir. Sesle konuşmayı Ayarlar → Ada penceresi sayfasından açarsın. İkisi de şimdilik yalnızca Windows'ta çalışır.

- Sesli isteğin başka bir programı kullanmayı gerektiriyorsa Phoenix bu ayarı açar ve bunu sana söyler. “Sesle istediğini sormadan yap” kapalıysa önce sorar.
- Terminaller, sistem ayarları, parola yöneticileri ve Phoenix'in kendi penceresi ajanlara kapalıdır. Her birini ayarlardan ayrıca açabilirsin.
- Parola kutuları, ajanın gördüğü görüntüde kapatılır. Phoenix bu kutuları programın verdiği bilgiden tanır.
- Kullanılan pencerenin görüntüsü ajanın modeline gider. Bilgisayarı Claude, Codex ve Gemini kullanabilir; yerel modeller kullanamaz.
- `Ctrl+Alt+Esc`, hangi programda olursan ol, ajanların bilgisayarı kullanmasını hemen durdurur.
- Adadaki mikrofon düğmesi dinlemeyi tamamen kapatır. Süren iş devam eder. Aynı iş için kendi tuşunu tanıtımda ya da ayarlarda atayabilirsin; her programda çalışır.
- Phoenix arayüzün on dilinde anlar ve konuşur. Türkçe arayüzde Türkçe, ötekilerde İngilizce başlar; dili Ayarlar'dan seçersin. Çincenin sesi ayrıca iner. Cevapları kadın ya da erkek sesiyle dinleyebilir veya ekranda yazı olarak görebilirsin. Sesi bilgisayarında yapay zekâyla üretilir.

### Adada başka neler var

- **Yazarak sorma:** `Ctrl+Shift+Boşluk` tuşlarına kısa basınca yazı kutusu açılır. Basılı tutarken konuşursan bırakınca gider.
- **İzin kartı:** Bir ajan izin isterse kart adada da çıkar. Yanlış bir tık sayılmasın diye izin düğmesi basılı tutulur.
- **Yol gösterme:** Ajan kendisi tıklamadan, basman gereken yeri ekranında işaretleyebilir.
- **Ek kartlar:** Pano geçmişi, yapılacaklar listesi ve seçtiğin programların bildirimleri. Hepsi kapalı gelir.
- **Gizlenme:** Ada, ekran paylaşımında ve kayıtlarda görünmez; tam ekran programların üstüne çıkmaz. İkisini de değiştirebilirsin.

## Ajanlarla çalışma

![Bir ajanla sohbet: cevap, kullanılan araçlar ve yazı kutusu](../images/chat.png)

| Ajan | Nasıl çalışır |
|---|---|
| Claude | Bilgisayarındaki Claude Code programı ve kendi hesabınla |
| Codex | Bilgisayarındaki Codex CLI programı ve kendi hesabınla |
| Gemini | Google'ın Antigravity CLI programı (`agy`) ve kendi hesabınla |
| Yerel modeller | Ollama, LM Studio, llama.cpp, vLLM ya da Jan ile; yalnızca sohbet eder, araç kullanmaz |
| Eklenti ajanları | Agent Client Protocol (ACP) konuşan ve eklentiyle gelen programlar |

CLI, komut satırından çalışan program demektir. Phoenix bu programları senin yerine başlatır. Birini bağlaman başlamak için yeter. Model listesini de ajanın kendisi verir; yeni bir model çıkınca listede görünür.

- **Sohbet ve Kod:** Sohbet tarafında soru sorar, yazı ve dosya hazırlatırsın. Kod tarafında bir klasör seçersin ve ajan o klasördeki dosyalarla çalışır.
- **Yan yana:** Bir pencerede iki, dört ya da altı sohbet açabilirsin.
- **İş sürerken yazma:** Mesajın sıraya girer, çalışan ajana hemen iletilir ya da işi kesip yerine geçer. Hangisi olacağını sen seçersin.
- **Dallanma:** Bir sohbeti istediğin mesajdan çatallayabilir, altına alt sohbet açabilir ya da seçtiğin yazıyı yan sohbette sorabilirsin.
- **İş kolları:** Ajan bir işi parçalara bölebilir. Her parça sağda kendi konuşmasıyla açılır.
- **`@` ile seslenme:** Yazı kutusuna `@` yazar, başka bir ajanı ya da kendi tanımladığın ajanı seçersin. Mesajın son cevapla birlikte ona gider ve kendi sohbetinde açılır.
- **Aynı sohbette başka ajan:** Model menüsünden herhangi bir ajanın modelini seç, sohbet hemen onunla sürer. Yeni ajan o ana kadar konuşulanları okur; yani o bölüm onun şirketine de gider.
- **Sohbetlerini getirme:** Claude Code, Codex ve Antigravity'deki sohbetlerini, istersen bütün bir projeyi, menüden Phoenix'e aktarır ve burada sürdürürsün. ChatGPT ve claude.ai sohbetleri, hesabından indirdiğin veri dosyasıyla gelir. Sohbetler kopyalanır; asılları değişmez.
- **Önce plan:** Ajandan önce plan isteyebilirsin. Planın bir satırına yorum yazar, onaylamadan işi başlatmazsın.
- **Mesajı zamanlama:** Mesaj bir saat sonra, sabah ya da kullanım hakkın yenilenince gider.
- **Sesle yazma:** Yazı kutusundaki mikrofon söylediklerini on dilde yazıya çevirir.
- **Model yönlendirme:** Yazdığın kurallara göre her işe uygun modeli Phoenix seçer. Kapalı gelir.
- **Kullanım:** Hesabının ne kadar dolduğunu ajanın bildirdiği gibi gösterir. Bildirilmeyen değeri tahmin etmez.

![Tek pencerede yan yana açık dört sohbet](../images/side-by-side.png)

Kendi ajanlarını da tanımlayabilirsin. Her birine ad, rol, yetki, kural ve bir karakter verirsin. İstersen hangi modelle ve ne kadar çabayla çalışacağını da seçersin. Bu tanım, altında hangi model çalışırsa çalışsın geçerli kalır.

## Güvenlik ve izinler

![Bir komut için çıkan izin kartı ve cevap seçenekleri](../images/permission.png)

Ajan komut çalıştırmak istediğinde bir kart çıkar. Bir kez izin verebilir, bu oturumda aynı şey için sormamasını söyleyebilir ya da reddedip ne yapacağını yazabilirsin. Yıkıcı görünen komutlar her seferinde sorulur.

- **Komut kuralları:** Bir kalıp için “izin ver”, “sor” ya da “yasakla” dersin. Yasak, “sorma” ayarında da geçerlidir. Bir komutu yazıp kurallarının ona ne diyeceğini önceden görebilirsin.
- **Kapalı duran yerler:** Ajanların giriş dosyaları hazır gelişte kapalıdır. `.env` gibi anahtar dosyaları okunmadan önce sorulur.
- **Sır isteme:** Ajan bir parola ya da anahtar isterse ayrı bir kart çıkar. Phoenix değeri yalnızca o komuta verir, sohbette ve kayıtta gizler.
- **Şifreli geçmiş:** Oturum geçmişi bilgisayarında şifreli durur. Anahtarı işletim sisteminin anahtarlığındadır.
- **Kapsayıcı:** Claude ve Codex'i Docker kapsayıcısında çalıştırabilirsin. Ajan orada proje klasörü dışındaki dosyalarını görmez. Kapalı gelir.
- **Gözlemci:** İkinci bir model araç çağrılarına bakıp seni uyarabilir. Hiçbir şeyi durdurmaz. Kapalı gelir.
- **Denetim ve politika:** Güvenlik denetimi, gevşetilen ayarları tek listede gösterir. Bir bilgisayarı yöneten kişi, ayarların ne kadar gevşetilebileceğini politika dosyasıyla sınırlayabilir.

Bilmen gereken iki sınır var. Komut kuralları komutun yazısına bakar; bir dosyaya adını yazmadan ulaşan komutu tanıyamaz. Codex'in ayarını gevşetirsen Codex bazı işleri hiç sormaz ve Phoenix bunları denetleyemez. Ayarı değiştirirken bu uyarı ekranda da yazar.

## Kontrol odası ve ekip

![Çalışan ajanları, etkinliği ve bilgisayarın durumunu gösteren kontrol odası](../images/control-room.png)

Kontrol odası, çalışan bütün ajanları tek ekranda gösterir: ne yaptıkları, hangilerinin onay beklediği, ne kadar kullanım harcandığı ve bilgisayarın yükü. “Hepsini durdur” bütün ajanları askıya alır.

- **Devretme:** Bir cevabı ve notunu başka bir ajana verirsin. Gönderenin kim olduğunu model değil Phoenix yazar.
- **Ekip odası:** Aynı projedeki ajanlar ortak bir odada yazışır. Sen de yazar, `@` ile birine seslenir ya da bir lider seçersin. Kapalı gelir ve ajanların birbirine başlatabildiği tur sayısı sınırlıdır.
- **Görev panosu:** İşleri kart olarak yazar, bir karttan ajan başlatırsın. Ajan kendi çalışma kopyasında çalışır.
- **Birleştirme kuyruğu:** Dalları ayrı bir klasörde birlikte dener ve sorun çıkaranı arar. Ana dal yalnızca senin onayınla değişir.
- **Proje hafızası:** Ajan öğrendiği bir bilgiyi önerir. Onaylarsan aynı projedeki sonraki oturumlar onu bulur.

## Vault

![Notların beynin çevresinde dizildiği vault haritası](../images/vault-map.png)

Vault, notlarının durduğu sıradan bir klasördür ve notlar düz Markdown dosyalarıdır. İstersen açarsın.

- Yeni bir sohbet başlarken oraya kaydedilsin mi diye sorulur. Evet dersen sohbet ilerledikçe notu yazılır.
- Obsidian kullanıyorsan kendi vault'unu bağlayabilirsin; iki program aynı notları kullanır. İstersen notlarını kopyalarsın.
- Harita üç görünümde açılır. Halkada yeni değişen notlar ortadaki beyne yakın durur, küme görünümünde klasörler balon olur, düzlemde notlar arasındaki bağlar çizgiyle görünür.
- Ajanlar notlarını yalnızca sen izin verirsen okur. Yazmaları için ayrı izin gerekir ve her not için sorulur.
- Silinen ve üzerine yazılan notlar çöp kutusunda durur. Sen boşaltmadıkça gitmez.

## Telefon

![Android uygulamasında sohbet listesi ve onay bekleyen bir iş](../images/phone.png)

Android uygulaması, masadan kalkınca sohbetlerini telefondan sürdürmeni sağlar. Telefon bilgisayara aynı ağda doğrudan bağlanır, arada sunucu yoktur. Bilgisayarın açık olması gerekir; ev dışından bağlanılmaz. Bağlamak için bilgisayarda Ayarlar → Telefon ve eşleşme sayfasını açar, çıkan kodu telefonla okutur ve iki ekranda aynı doğrulama kodunu görünce onaylarsın.

- Sohbetleri okur, ajana yazar ve yeni sohbet açarsın. Sohbetin ajanını ve modelini de değiştirebilirsin.
- İzin isteklerini cevaplarsın. Onaylarken telefonun parmak izini ya da ekran kilidini ister.
- İstatistikler gün gün durur. Bir güne dokununca saatlerini, modellerini ve sohbetlerini görürsün.
- Uygulama arkadayken bir ajan bitince ya da cevabını bekleyince bildirim gelir. Bildirimde yazışmanın metni görünmez.
- Vault'undaki notları telefonda okur ya da seçtiğin bir klasöre kopyalarsın. Telefonda değiştirdiğin notun üstüne yazılmaz.
- Mesajı mikrofonla yazabilir, yardım sayfasını açabilir ve uygulamayı kendi içinden güncelleyebilirsin.

### Ajan telefonunu da kullanır

Bu parça, yayınlar sayfasındaki uygulama dosyasında yoktur; çünkü birçok telefon, mağaza dışından gelip Android'in erişilebilirlik hizmetini isteyen uygulamayı kurmuyor. İstersen uygulamayı `PHOENIX_HANDS=1` ayarıyla kaynak koddan kendin derlersin.

“Telefonumda ayarları aç, pili yüzde kaç bak” dersin; ajan uygulamayı açar, ekrandaki yazıları okur, dokunur, kaydırır ve yazar. Her adımı bilgisayardaki sohbette görürsün. Bunun için üç ayrı izin gerekir: bilgisayardaki telefon yetkisi, uygulamadaki anahtar ve Android'in erişilebilirlik ayarı. Üçü de kapalı gelir.

- Göndermeden, satın almadan, silmeden ve telefonun ayarlarında bir yere dokunmadan önce sorar.
- Parola alanlarına yazmaz. Phoenix'in kendi uygulamasına ve Android'in izin pencerelerine dokunmaz.
- Telefon kilitliyken hiçbir şey yapmaz.

Yeni eşleşen telefon yalnızca, telefonda görünmesini seçtiğin sohbetleri okur. Yazma ve onay yetkisini bilgisayardan verirsin. Telefondan başlayan iş sıkı kipte çalışır, yani ajan her komutu sorar.

Telefona uygulama kurmadan kendi Telegram botundan da yazabilirsin. Bu yol kapalı gelir, mesajlar Telegram'ın sunucularından geçer ve izinler yine bilgisayarda verilir.

## Otomasyon

![Zamanlanmış görevlerin listesi: zaman, son sonuç ve açma anahtarı](../images/routines.png)

- **Zamanlanmış görevler:** Belirlediğin saatte ya da aralıkta bir ajan işi kendi başına yapar. Göreve yalnızca gereken izinleri verirsin. Kurala uymayan istek seni bekler ya da reddedilir. Kullanıma üst sınır koyabilirsin.
- **Tetikleyiciler:** Görev, imzalı bir web isteği (webhook) gelince ya da seçtiğin GitHub deposunda yeni bir istek (PR) veya sorun (issue) açılınca başlar.
- **Kancalar:** Ajan dosya yazınca, tur bitince ya da sohbetin ajanı kapanınca onayladığın komut çalışır. Komut değişirse yeniden onay ister.
- **Tarifler ve yığınlar:** Tarif, işi adım adım yazan bir dosyadır ve aynı işi başka değerlerle yeniden çalıştırır. Adımları önce tek tek onaylarsın. Yığın, bir tarifi verdiğin her değer için sırayla çalıştırır ve rapor tutar.
- **Kalıcı talimatlar:** Süresi bitene kadar projedeki her turda ajana hatırlatılır.
- **Bitiş bildirimi:** Her çalışmadan sonra verdiğin adrese kısa bir haber gönderir. Yazdıkların gönderilmez.

Yeni görev, tetikleyiciler ve bitiş bildirimi kapalı gelir. Görevin çalışması için Phoenix'in açık olması gerekir; kaçırılan bir çalıştırma en çok bir kez telafi edilir.

## Geliştirici araçları

- **Terminal:** Sohbetin yanında açılır. Ajan onu göremez; seçtiğin satırları mesajına ekleyebilirsin.
- **Önizleme:** Yaptığın sayfa sohbetin yanında açılır. Bir öğe seçer ya da sayfanın üstüne çizer, ne değişeceğini yazarsın.
- **Fark:** Değişen satırları gösterir. Bir satıra yorum yazıp ajana gönderirsin. Riskli görünen kalıplar işaretlenir.
- **Ayrı çalışma kopyası (worktree):** Her ajan görevi, projenin kendi dalındaki bir kopyasında çalışabilir.
- **Kontrol noktaları:** Git deposu olan bir klasörde her mesajdan sonra kayıt alınır. Dosyaları o noktaya geri döndürebilirsin.
- **Ajan tarayıcısı:** Ajan, izin verdiğin siteleri boş açılan ayrı bir tarayıcıda gezer. Giriş formlarını, parolanı görmeden ve senin onayınla doldurabilir. Kapalı gelir.
- **MCP:** Model Context Protocol, ajanlara dışarıdan araç veren ortak yoldur. Sunucu ekler, var olanları içe aktarır ya da bir hizmetteki hesabını bağlarsın.
- **Beceriler:** Ajanın bir işi nasıl yapacağını anlatan metinlerdir. Hazır gelenleri açar, kendin yazar ya da GitHub'da ararsın.
- **Blender, Unity ve Unreal Engine:** Bu programlardan biri bilgisayarındaysa Phoenix onun becerisini kendiliğinden açar. Ajan modeli, sahneyi ya da kodu arka planda hazırlar; istersen açık olan programda, gözünün önünde yapar. Komutları için her zamanki gibi izin ister. Beceriyi istediğin zaman kaldırırsın. Blender kısmı Blender 5.3'ün Python paketiyle denendi. Unity ve Unreal Engine kısımları üreticilerin belgelerine göre yazıldı, gerçek programda henüz denenmedi.
- **Eklentiler:** Bilgisayarındaki bir klasörden kurulur ve ayrı bir program olarak çalışır. Nasıl yazılacağı [eklenti kılavuzunda](../plugins.tr.md) anlatılır.
- **Yerel API ve tarayıcı sekmesi:** Kendi betiğin sohbetleri okuyabilir ama iş başlatamaz ve onay veremez. Phoenix'i aynı bilgisayardaki tarayıcının bir sekmesinde de kullanabilirsin. İkisi de kapalı gelir.

## Görünüm ve kısayollar

![Ayarlar penceresinde Güvenlik ve izinler sayfası](../images/settings.png)

Arayüz on dildedir: Türkçe, İngilizce, Almanca, Fransızca, Endonezce, Japonca, Korece, Brezilya Portekizcesi, Rusça ve Çince. Tema olarak Phoenix, koyu, açık ya da sistemin teması seçilir. Yazı boyutu, yoğunluk ve hareket de ayarlanır.

En çok kullanılan kısayollar: `Ctrl+N` yeni sohbet, `Ctrl+K` sohbetlerde arama, `Ctrl+Shift+P` komut paleti, `Ctrl+Shift+K` kontrol odası, `Ctrl+Shift+T` terminal. Hepsini Ayarlar → Kısayollar sayfasından değiştirebilirsin.

## Gizlilik

Phoenix kullanım verisi ve çökme raporu göndermez. Verini toplayan bir Phoenix sunucusu yoktur. Bilgisayarından çıkanlar şunlardır:

| Ne | Nereye gider |
|---|---|
| Mesajların, eklerin ve ajanın okudukları | Seçtiğin ajanın hizmetine: Anthropic, OpenAI ya da Google |
| Yerel modele yazdıkların | Bilgisayardan çıkmaz |
| Bilgisayarda söylediklerin | Ses bilgisayarda yazıya çevrilir ve kaydı tutulmaz; yazısı mesaj gibi ajana gider |
| Telefonda mikrofonla yazdıkların | Telefonun kendi ses tanımasına; dil telefonda yüklü değilse ses, telefonun ses hizmetine gider (çoğu telefonda Google) |
| Kullanılan programın görüntüsü | Ajanın modeline, bilgisayarı kullanma açıksa |
| Telefonunun ekranındaki yazılar | Ajanın modeline, ajanların telefonu kullanmasına izin verdiysen |
| Hava durumu | Yerin adı ve konumu ile gün, sesle sorunca open-meteo.com'a |
| Yeni sürüm denetimi | github.com'a; seninle ilgili bilgi gitmez, bilgisayarda kapatılabilir |
| Ses modellerini indirme | huggingface.co'ya, sen isteyince |
| Yedek gönderme | Senin yazdığın git deposuna, yalnızca şifreli; kapalı gelir |
| Beceri arama ve GitHub tetikleyicisi | Aradığın sözler ya da izlediğin deponun adı github.com'a |
| Telegram | Botunla yazışman Telegram'ın sunucularından geçer; kapalı gelir |
| Discord durumu | Phoenix kullandığın ve kaç ajanın çalıştığı; kapalı gelir |
| Telefon uygulaması | Aynı ağda doğrudan bilgisayarına, uçtan uca şifreli |

Eklediğin MCP sunucuları ve eklentiler kendi adreslerine bağlanabilir. Phoenix onların nereye bağlandığını denetleyemez. Ayarlarının, kurallarının ve sohbetlerinin yedeğini seçtiğin klasöre şifreli olarak alabilirsin. İstersen her yedek kendi git depona da gönderilir. Bütün sohbetlerini tek seferde Markdown ya da düz yazı dosyası olarak da dışarı verebilirsin. Vault yedeğe girmez, kendi klasöründe durur.

## Kurulum

Kurulum dosyaları [yayınlar sayfasındadır](../../../../releases): büyük pakette ses modelleri hazır gelir (yaklaşık 1,2 GB), küçük pakette ise onları istediğin zaman programın içinden indirirsin. Windows 10 ya da 11'de paketlerden birini, Android 9 ya da üstü telefonda uygulama dosyasını kur. Uygun bir ekran kartın varsa ayarlardan 1,9 GB'lık bir model daha indirebilirsin; Phoenix seni daha hızlı ve daha az hatayla duyar.

Phoenix ajan programlarını kendisi kurmaz. Kurulumdan sonra:

1. Kullanacağın ajanın programını kendi sayfasından kur: [Claude Code](https://code.claude.com/docs/en/setup), [Codex CLI](https://developers.openai.com/codex/cli) ya da [Antigravity CLI](https://antigravity.google/download). Yerel model kullanacaksan Ollama gibi bir sunucu yeter.
2. Phoenix'i aç ve ajanı bağla. Giriş, ajanın kendi ekranında yapılır; Phoenix parolanı görmez.
3. İlk mesajını yaz. Sesle konuşmak için Ayarlar → Ada penceresi sayfasında “‘Phoenix’ deyince dinle” ayarını aç.

macOS ve Linux paketleri henüz yok. Sesle konuşma ve bilgisayarı kullanma bu iki sistemde çalışmaz. Phoenix yeni sürüm olup olmadığına kendisi bakar. Sen “Güncelle” demeden kurmaz; imzası doğrulanmayan dosyayı hiç kurmaz.

## Kaynaktan derleme

Gerekenler:

- Rust 1.99. Sürümü `rust-toolchain.toml` belirler.
- Node 24.
- C ve C++ derleyicisi. OpenSSL ve whisper.cpp kaynaktan derlenir, bu yüzden ilk derleme uzun sürer.
- Windows'ta Strawberry Perl. Git ile gelen Perl, OpenSSL'i derleyemez. Derlemeden önce PowerShell'de yerini göster: `$env:OPENSSL_SRC_PERL = "C:/Strawberry/perl/bin/perl.exe"`.
- Linux'ta `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` ve `libxdo-dev`.

Deponun ana klasöründe:

```sh
cd apps/desktop
npm ci --ignore-scripts
cd ../..
node tools/installer.mjs
```

Paket `apps/desktop/src-tauri/target/release/bundle` klasörüne yazılır. Windows'ta ilk derlemede kurulum aracı NSIS github.com'dan indirilir.

Testler için ana klasörde `cargo test --workspace --locked`, `apps/desktop` klasöründe `npm run typecheck`, `npm run lint` ve `npm test` komutlarını çalıştır. Telefon uygulamasının kaynağı `apps/mobile` klasöründedir.

## Sık sorulanlar

- **Phoenix ücretli mi?** Hayır. Claude, Codex ve Gemini için kendi hesabın gerekir; o hizmetlerin ücretleri ve sınırları geçerlidir. Yerel modeller için hesap gerekmez.
- **Hesabımın parolasını görür mü?** Hayır. Girişi ajanın kendi ekranında yaparsın. Phoenix giriş bilgini görmez ve saklamaz.
- **Mikrofon sürekli açık mı?** Sesle konuşma kapalı gelir. Açarsan mikrofon açık kalır ve “Phoenix” sözünü bekler. Ses bilgisayarında işlenir, kaydı tutulmaz. Adadaki düğmeyle istediğin an kapatırsın.
- **Hangi dillerde konuşabilirim?** Phoenix'e ve yazı kutusundaki mikrofona arayüzün on dilinde konuşabilirsin. Hatırlatıcı, hava durumu ve sayfa kaydırma gibi anında yapılan işlerin çoğu Türkçe ve İngilizcededir; öteki dillerde bunları ajan yapar.
- **İnternetsiz çalışır mı?** Yerel bir modelle sohbet internetsiz çalışır. Ses modelleri de bir kez indikten sonra internet istemez. Claude, Codex ve Gemini için internet gerekir.
- **Telefondan ev dışında bağlanabilir miyim?** Hayır. Telefon ve bilgisayar aynı ağda olmalıdır.
- **Ajan bir şeyi bozarsa ne olur?** Git deposu olan bir klasörde kontrol noktasına dönebilirsin. `.env` gibi gizli dosyalar noktalara girmez. Git deposu olmayan klasörde kontrol noktası alınmaz.

## Lisans ve bildirimler

Phoenix ücretsizdir ve kaynak kodu açıktır; [Apache License 2.0](../../LICENSE) ile yayınlanır. Kullanabilir, değiştirebilir ve başkasına verebilirsin. Phoenix adı ve logosu bu lisansa girmez.

Phoenix bağımsız bir projedir. Claude Code, Codex ve Gemini ile çalışır; Anthropic, OpenAI ve Google ile bağlantısı yoktur. Adlar ve logolar sahiplerine aittir.

- Konuşmayı yazıya [Whisper](https://github.com/openai/whisper) çevirir ve [whisper.cpp](https://github.com/ggml-org/whisper.cpp) ile çalışır.
- Phoenix'in sesini [Supertonic](https://github.com/supertone-inc/supertonic) ve Türkçe kadın sesinde [EMA Lightning](https://huggingface.co/canberkkkkkk/ema-lightning) üretir. Bu sesler yapay zekâ ürünüdür ve gerçek bir kişinin sesi gibi sunulamaz. Çince sesi [MeloTTS](https://github.com/myshell-ai/MeloTTS) üretir.
- Hava durumu verisi [Open-Meteo.com](https://open-meteo.com/) tarafından sağlanır.

Başka projelerden alınan kodlar ve lisansları [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) dosyasındadır. Ses modellerinin lisansları [licenses](../../licenses) klasöründedir.
