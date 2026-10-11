---
title: "Shaharga bir sahifa reytingga olib chiqmaydi — shuning uchun maʼlumot saytida 2,053 ta orphan bor"
description: "azan.su 2,153 ta shahar sahifasini eʼlon qiladi va ularning 2,053 tasiga umuman ichki havola kelmaydi. Sahifalar sonining kamligi muammo hech qachon boʻlmagan."
published: 2026-10-01
country: RU
locale: uz
sourceLocale: en
translation: machine
---

azan.su 2,153 ta shahar sahifasini olib yuradi. Ularning 2,053 tasi — 95% — orphan
(havolasiz qolgan, «sirotsiz») sahifalardir. Bosh sahifa 101 ta shaharga havola beradi,
shahar sahifasining pastki qismi 21 ta shaharga, qolganini esa sitemap (sayt xaritasi)
roʻyxatlaydi. Google orphanga sitemap orqali yetib boradi — bu topish (discovery) boʻlib,
havola emas.

Ishontiradigan xulosa shuki, saytga kamroq sahifa kerak. Oʻlchov esa boshqacha aytadi.

## Sahifalar roʻyxati muhim emas

Ikki raqib koʻproq joy eʼlon qiladi va yana ham gʻalaba qilmaydi:

| sayt | eʼlon qilingan joylar | «время намаза в москве» boʻyicha natija |
|---|---|---|
| azan.su | 2,153 | birinchi 10 taga kirishmagan |
| azaneum.ru | 10,653 | 1-sahifada yoʻq |
| vremya-namaza.su | 10,653 | 1-sahifada yoʻq |

Koʻp shaharga ega boʻlish boʻyicha musobaqa allaqachon yutqilgan, demak joy qoʻshish
bu saytga kirish yoʻli emas. Maʼlumot sayti esa bir xil WordPress mavzusini oltita
domen ustida bir xil shaharlar roʻyxati bilan ishlatadi — bu uning oʻz muammosi, bu
sayt meros qilib olmaydi.

Nima haqiqatan ish kelgani, oʻlchov boʻyicha, torroq edi: u har bir shahar uchun
asosiy hisoblash usulini va mazhabni toʻgʻri oladi, roʻyxatdagi hech bir raqib esa
buni qilmaydi.

## Sitemap havolalari vazin olmaydi

Orphanlarni tuzatishning aniq yoʻli — ularni sitemap orqali zanjirga ulash: har bir
shaharni boshqa har bir shaharning sitemapiga qoʻyish. Bu ishlamaydi, chunki krawler
sitemapdan faqat `<loc>` elementlarini oladi va ular orasidagi havolalarga
ergashmaydi. Sitemap — bu topish roʻyxati. Bu link grafigi (havolalar grafigi) emas.

Agar oʻlchov «nol orphan sahifa» boʻlsa, uni asosiy HTML dagi haqiqiy `<a href>`
elementlari tuzatadi.

## Shahar sahifasiga haqiqatda nima qoʻyiladi

Taxminan oʻttizta tashqi havola, va ularning har birida oʻquvchi foydalanadigan sabob
bor:

- Yoʻl izchiligi (breadcrumb), toʻrt pogʻona chuqurlikda
- Eng yaqin boshqa joylar **haqiqiy masofa boʻyicha**, sakkiztadan oʻn
  ikkitagacha, har biri masofasi bilan belgilangan. Geografik yaqinlik — oʻquvchining
  bosishga haqiqiy sababi bor boʻlgan yagona roʻyxat, shuning uchun u maʼno olib
  boradi va link sxemasi deb oʻqilmaydi.
- Tilni almashtirgich, bu hamda hreflang klasteri, shuning uchun u havolalar boʻlishi
  shart
- Shu oy, keyingi oy
- Hisoblash usuli sahifasi

Ataylab yoʻq qilingan narsa: «namoz vaqtlari bir xil boʻlgan shaharlar» uchun sahifa.
Bunday sahifa faqat havolalarni ushlab turish uchun mavjud boʻladi, bu esa doorway
construction ning taʼrifi; bitta shaharda bir nechta shunday roʻyxat — kichik masshtabda
xilshi narsa.

## Buzilgan boshqa narsalar

Bular ham sahifalar soni haqida emas:

- `lastmod` uchta sitemap faylida ham 2023-01-09 da muzlatilgan
- `changefreq=monthly` va `priority=1` — hatto kichik qishloq sahifasida ham. Google
  ikkalasini ham eʼtibordan chetda deb qayd etadi, shuning uchun bu faqat har qanday
  signalni yoʻq qiladi.
- robots.txt ichidagi `Disallow: /*?` — soʻrov parametrlarini indekslanadigan sahifalar
  deb modellashtirishning oqibati
- Open Graph yoʻq, Twitter Card yoʻq, JSON-LD yoʻq, RSS yoʻq, pastki qismda toʻrtta
  egakakor til boʻlsa ham hreflang yoʻq
- WordPress REST API `/wp-json/wp/v2/users` manzilida ochiq turibdi va Administrator
  nomli 1-sonli foydalanuvchini qaytaradi
- `<head>` ichida `type="topAd"` deb belgilangan reklamali blok, shuning uchun reklama
  kontentdan oldin yuklanadi

## Bu sayt oʻrniga qanday raqamni eʼlon qiladi

Halol roʻyxat — bu kamida besh ming kishiga ega joylar yoki maʼmuriy boʻlinishning
markazi boʻlgan joylar. Aholi soni oʻz-oʻzidan yomon chegara: u shu besh davlatdagi
aholi punktlarining faqat 1.3 dan 2.3% ida bor, chunki GeoNames da raqam kimdir bir
marta yuborgan joyda saqlanadi. Lekin u har bir maʼmuriy markazda bor: Kazakhstan da
21 dan 21 ta, Russia da 81 dan 81 ta, Uzbekistan da 13 dan 14 ta.

Shuning uchun chegara «yetarlicha katta, yoki markaz» boʻlib qoladi, va har bir
eʼlon qilingan joy bitta jumla bilan oʻtadi. Bu 1,642 ta joy beradi — maʼlumot
saytidagi 2,153 tadan kam — va farq aholi punktlari bilan maydon nomini olgan
qishloqlar orasidagi farq.

Yondashuv emas, son emas. Havolalar grafigi va aniqlik raqamlari.