# Eklenti yazmak

Eklenti, içinde `phoenix-eklenti.json` dosyası olan bir klasördür. Kendi programlarından oluşur ve
istediğin dilde yazılır; kodunun hiçbir parçası Phoenix'in içinde çalışmaz. Bir eklenti üç şey
yapabilir, birini ya da hepsini:

| Bölüm | Ne işe yarar |
|---|---|
| `events` | Sohbetlerde ne olduğunu duyan, istersen sohbete yazan program |
| `mcp` | Ajanlara araç veren MCP sunucusu |
| `agent` | Agent Client Protocol (ACP) konuşan kendi ajanın |

## Tanım dosyası

```json
{
  "schema": 1,
  "id": "sayac",
  "name": "Sayaç",
  "version": "1.0.0",
  "publisher": "Adın",
  "description": "Ne yaptığını anlatan tek satır.",
  "events": {
    "command": "node",
    "args": ["{folder}/dinle.mjs"],
    "kinds": ["turn_finished"],
    "text": false,
    "write": false
  },
  "mcp": { "command": "node", "args": ["{folder}/sunucu.mjs"] },
  "agent": { "command": "node", "args": ["{folder}/ajan.mjs"] },
  "sites": ["api.example.com"],
  "secrets": ["ORNEK_ANAHTAR"]
}
```

- `schema`, `id`, `name` ve `version` zorunludur; `events`, `mcp` ve `agent` alanlarından en az biri
  olmalıdır. Phoenix'in tanımadığı alan reddedilir, böylece yazım yanlışı gözden kaçmaz.
- `id` harf, rakam, `-` ve `_` alır, `phoenix` ile başlayamaz. Araçlarının adı
  `mcp__<id>__<araç>` olur.
- `command` klasördeki bir dosya ya da `PATH` üzerindeki bir programdır. `{folder}`, Phoenix'in
  kopyayı tuttuğu klasörün yerine geçer.
- `secrets` ortam değişkeni adlarıdır. Kullanıcı değerleri Phoenix'e yazar; değerler sistemin
  anahtar kasasında durur ve yalnızca senin programlarına verilir. Dosyaya hiçbir anahtar yazma.
- `sites`, internette nereye bağlandığını kullanıcıya söyler. Phoenix bunu denetleyemez ve öyle
  yazar.

## Olayları duymak

Phoenix `events` programını başlatır ve standart girdisine her satırda bir JSON nesnesi yazar:

```json
{"type":"turn_finished","session":"<sohbet kimliği>","at_ms":1798300000000}
```

`kinds` şunlardan seçilir: `session_started`, `turn_started`, `waiting_for_you`, `turn_finished`,
`turn_failed`, `session_ended`. Bunlarda metin yoktur. `"text": true` yazarsan ve kullanıcı izin
verirse söylenenler de gelir:

```json
{"type":"said","session":"<sohbet kimliği>","at_ms":1798300000000,"from":"agent","text":"..."}
```

`"write": true` yazarsan ve kullanıcı izin verirse, standart çıktına yazdığın bir satır sohbete
mesaj yazar:

```json
{"type":"send","session":"<sohbet kimliği>","text":"Derleme yeşil."}
```

Mesaj eklentinin kimliğiyle başlar ve ajana bunu kullanıcının yazmadığı söylenir. Bir saatte 60'tan
çok mesaj programı durdurur. Başka satırlar dikkate alınmaz; anahtar yazdırma.

Girdisi kapanınca program biter.

## Araç vermek

`mcp`, standart girdi ve çıktı üzerinden konuşan sıradan bir MCP sunucusudur. Her çağrı Phoenix'in
izinlerinden geçer: kullanıcıya öteki araçlar gibi sorulur.

## Ajan getirmek

`agent`, standart girdi ve çıktı üzerinden ACP konuşan herhangi bir programdır. Projenin klasöründe
başlatılır. Model menüsünde "Eklenti ajanı" altında eklentinin adıyla görünür.

- Dosya değiştirmeden ya da komut çalıştırmadan önce `session/request_permission` ile sor ve
  `allow_once` türünde bir seçenek sun; Phoenix başka bir "evet" vermez.
- Komut için `"kind": "execute"` ve `rawInput.command` içinde komutun kendisini gönder. Tek bir
  dosyadaki değişiklik için içerik olarak `diff` gönder. Kullanıcı böylece tam olarak ne olacağını
  görür.
- `agentCapabilities.loadSession` değerini aç ve `session/load` isteğini cevapla; yoksa program
  kapandıktan sonra sohbet süremez.
- Phoenix senin yerine dosya okumaz, komut çalıştırmaz ve sana MCP sunucusu vermez.

Bir programı sormaya hiçbir şey zorlayamaz. Bu yüzden Phoenix kullanıcıya böyle bir ajanın sormadan
da iş yapabileceğini söyler. Projesiz sohbette, zamanlanmış görevde ve her komutun izin beklemesi
gereken yerde onu çalıştırmaz.

## Denemek

Ayarlar, Eklentiler, "Klasörden kur". Phoenix klasörü `.git` olmadan kopyalar ve eklentinin ne
istediğini gösterir; eklenti kapalı gelir. Kopyadaki bir dosya değişirse eklenti artık açılmaz; bu
yüzden her değişiklikten sonra klasörü yeniden kur. Klasörde en çok 20.000 dosya ve 500 MB
olabilir, içinde bağlantı (link) olamaz.
