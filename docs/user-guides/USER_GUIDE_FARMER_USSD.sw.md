# OFSP Marketplace: Mwongozo wa USSD kwa Mkulima

> **Rasimu:** Mwongozo huu wa Kiswahili ni rasimu. Unasubiri kukaguliwa na mzungumzaji asilia wa Kiswahili. Maandishi ya skrini yamenakiliwa kutoka kwenye mfumo wa USSD (toleo la Kiswahili), nayo pia ni rasimu. Toleo kamili ni la Kiingereza: [Farmer USSD guide](USER_GUIDE_FARMER_USSD.md).

*Kwa wakulima na wakulima viongozi wanaotumia OFSP Marketplace kwa simu yoyote, bila intaneti. Desemba 2026.*

Piga **\*789\*3030#** kutoka kwa namba ya simu iliyosajiliwa kwenye akaunti yako. Menyu inakuwezesha kujibu maagizo, kuthibitisha malipo, kupanga ukusanyaji, kuangalia bei, kujibu maombi ya wanunuzi, kununua miche, kusoma ushauri na kubadilisha bei ya mazao yako.

Menyu inaanza kwa Kiingereza. Chagua **8. Language / Lugha** kisha **1. Kiswahili** ([sehemu ya 11](#11-lugha)). Skrini zilizo hapa chini ni za Kiswahili. Majina, kiasi na tarehe zako zitakuwa tofauti.

- Unatumia simu janja? Soma [Mwongozo wa Mkulima](USER_GUIDE_FARMER.sw.md).

## Yaliyomo

1. [Kuanza: PIN yako](#1-kuanza-pin-yako)
2. [Menyu kuu na jinsi ya kusogea](#2-menyu-kuu-na-jinsi-ya-kusogea)
3. [1. Maagizo yangu: kubali au kataa](#3-maagizo-yangu-kubali-au-kataa)
4. [Wakati wa pesa: thibitisha malipo](#4-wakati-wa-pesa-thibitisha-malipo)
5. [2. Malipo yangu](#5-malipo-yangu)
6. [3. Ukusanyaji](#6-ukusanyaji)
7. [4. Bei za soko](#7-bei-za-soko)
8. [5. Maombi ya wanunuzi](#8-maombi-ya-wanunuzi)
9. [6. Pembejeo](#9-pembejeo)
10. [7. Ushauri wa kilimo](#10-ushauri-wa-kilimo)
11. [8. Lugha](#11-lugha)
12. [9. Mazao yangu](#12-mazao-yangu)
13. [Muhtasari wa haraka](#13-muhtasari-wa-haraka)
14. [Tatizo likitokea](#14-tatizo-likitokea)

---

## 1. Kuanza: PIN yako

**Mara ya kwanza.** Piga **\*789\*3030#**. Utaombwa kutengeneza PIN ya tarakimu 4 (*Welcome to OFSP Marketplace. Create a 4-digit PIN…* kwa Kiingereza; kwa Kiswahili: *Karibu OFSP Marketplace. Tengeneza PIN ya tarakimu 4 kulinda akaunti yako. Weka PIN mpya:*).

Andika tarakimu 4 na ubonyeze **Tuma** (Send), kisha andika PIN ile ile tena (*Weka PIN ile ile tena:*). Skrini itaonyesha *PIN imehifadhiwa.* na menyu kuu.

Chagua PIN isiyo rahisi kukisia. Hizi zinakataliwa (*PIN ni rahisi kukisia…*): tarakimu moja mara nne (1111), tarakimu zinazofuatana (1234, 9876), jozi zinazojirudia (1212), PIN zinazojulikana sana, na tarakimu 4 za mwisho za namba yako ya simu.

**Kila mara baadaye.** Piga **\*789\*3030#** na uweke PIN yako:

<img src="images/sw/ussd/pin.webp" alt="Skrini ya USSD: OFSP Marketplace, Weka PIN yako ya tarakimu 4" width="220">

> **Tahadhari:** usimwambie mtu PIN yako. Hakuna mtu wa OFSP Marketplace atakayekuomba PIN.

---

## 2. Menyu kuu na jinsi ya kusogea

<img src="images/sw/ussd/main.webp" alt="Menyu kuu ya USSD: 1 Maagizo yangu, 2 Malipo yangu, 3 Ukusanyaji, 4 Bei za soko, 5 Maombi ya wanunuzi, 6 Pembejeo, 7 Ushauri wa kilimo, 8 Lugha/Language, 9 Mazao yangu, 0 Toka" width="220">

Andika namba ya unachotaka na ubonyeze **Tuma**.

| Andika | Kufanya |
|---|---|
| `98` | **Rudi** skrini moja nyuma |
| `99` | Nenda **Mwanzo** (menyu kuu) |
| `6` | Ona **Zaidi** kwenye orodha ndefu (orodha inaonyesha hadi vitu 5 kwa skrini) |
| `0` | **Toka** (kwenye menyu kuu) |

Ukikaa muda mrefu bila kujibu, kipindi kinaisha. Piga tena na uweke PIN.

---

## 3. Maagizo yangu: kubali au kataa

Chagua **1. Maagizo yangu**. Kila mstari unaonyesha kilo, jumla na hali:

```
Maagizo yangu
1. 50 kg KSh 2,000 - Jipya - kubali?
2. 40 kg KSh 1,540 - Amesema amelipa
3. 20 kg KSh 900 - Inasubiri malipo
4. 10 kg KSh 450 - Imekamilika
98. Rudi 99. Mwanzo
```

Chagua agizo. Agizo **jipya** linaonyesha mnunuzi, aina, bei na jumla:

<img src="images/sw/ussd/order-new.webp" alt="Agizo jipya kwenye USSD: Mnunuzi Sarah Mwangi, 50 kg Kabode kwa KSh 40/kg, Jumla KSh 2,000, 1 Kubali agizo, 2 Kataa agizo" width="220">

- Andika **1** (**Kubali agizo**) kama una mazao. Skrini inasema *Umekubali … Tutakujulisha mnunuzi akilipa.*
- Andika **2** (**Kataa agizo**) kama huwezi kuuza.

Kwa agizo lililokubaliwa linalosubiri malipo, **1. Maelezo ya ukusanyaji** inaonyesha mahali na tarehe ya ukusanyaji kama umepangwa.

---

## 4. Wakati wa pesa: thibitisha malipo

Mnunuzi anakulipa **moja kwa moja**: kwa M-Pesa kwenye namba yako, kwa benki, au pesa taslimu mkikubaliana. OFSP Marketplace haishiki pesa zako na haitozi ada. Baada ya kulipa, mnunuzi anaandika namba ya muamala, nawe unapata SMS.

1. **Fungua ujumbe wako wa M-Pesa** na utafute kiasi na namba ya muamala.
2. Piga **\*789\*3030#**, chagua **1. Maagizo yangu** na agizo lenye **Amesema amelipa**.

<img src="images/sw/ussd/order-paid.webp" alt="Skrini ya malipo: Sarah Mwangi amesema amelipa KSh 1,540, Namba ya M-Pesa QJK3XYZ7AB, Angalia M-Pesa yako, 1 Ndiyo, nimepokea KSh 1,540, 2 Sijapokea pesa" width="220">

3. Kama pesa iko kwenye M-Pesa yako, andika **1** (**Ndiyo, nimepokea KSh …**). Skrini inasema *Asante. Umethibitisha kupokea KSh 1,540 …*
4. Kama **haipo**, andika **2** (**Sijapokea pesa**). Utaulizwa tena:

```
Ripoti kwamba hujapokea KSh 1,540? Tutamjulisha mnunuzi na kukupigia simu.
1. Ndiyo, ripoti
98. Rudi
```

Andika **1** kuripoti. Timu yetu itakupigia wewe na mnunuzi.

> **Tahadhari:** thibitisha tu ukiona pesa kwenye M-Pesa yako.

---

## 5. Malipo yangu

Chagua **2. Malipo yangu** kuona pesa wanunuzi wanasema wamekutumia. Chagua mstari kuona agizo, kiasi, hali, namba ya M-Pesa na tarehe.

```
Malipo yangu
1. KSh 1,540 - Angalia M-Pesa
2. KSh 450 - Imepokelewa
98. Rudi 99. Mwanzo
```

---

## 6. Ukusanyaji

Chagua **3. Ukusanyaji**:

```
Ukusanyaji
1. Panga ukusanyaji
2. Ukusanyaji wangu
98. Rudi 99. Mwanzo
```

### Panga ukusanyaji

1. Andika **1** (**Panga ukusanyaji**) na uchague kituo cha kukusanya.
2. Chagua tarehe. Kila mstari unaonyesha tarehe, saa na nafasi, kwa mfano `1. 3 Des 2026 11:00 (nafasi 850 kg)`.
3. Skrini ya tarehe inaonyesha *Nafasi iliyobaki*. Andika **1** (**Panga tarehe hii**).
4. Andika kilo ngapi (*Kilo ngapi? (hadi 850 kg)*).
5. Kagua na uandike **1** (**Ndiyo, panga**), au **2** kughairi. Utaona *Ukusanyaji umepangwa: … Tutakutumia SMS.*

### Ukusanyaji wangu: ghairi, au sema mazao yamechukuliwa

Andika **2** (**Ukusanyaji wangu**) na uchague ukusanyaji:

<img src="images/sw/ussd/booking.webp" alt="Ukusanyaji: Kivaani, 3 Des 2026 11:00, 150 kg, Imepangwa, 1 Ghairi ukusanyaji, 2 Mazao yangu yamechukuliwa" width="220">

- **1. Ghairi ukusanyaji** inaghairi.
- **2. Mazao yangu yamechukuliwa**: tumia lori likishachukua mazao yako. Chagua aina (*Aina gani ilichukuliwa?*), kisha daraja (*Daraja gani?*: 1 Daraja A, 2 Daraja B, 3 Daraja C; chagua kadirio lako, kituo kitakagua mazao yakifika). Skrini inasema *Asante. Ukusanyaji umerekodiwa.*

Dereva naye anaweza kuthibitisha. Risiti yenye msimbo wa QR iko kwenye programu ya simu janja (**Uchukuzi → Risiti**).

---

## 7. Bei za soko

Chagua **4. Bei za soko** kuona bei ya wastani kwa kilo:

```
Bei za sasa (kwa kilo)
Kabode daraja B: KSh 39.25
Kenya daraja A: KSh 45
98. Rudi 99. Mwanzo
```

---

## 8. Maombi ya wanunuzi

Chagua **5. Maombi ya wanunuzi** kuona wanunuzi wanahitaji nini. Chagua ombi:

```
Sarah Mwangi anataka Kabode 300 kg
Kabla ya: 9 Des 2026
Bei: KSh 44 kwa kg
1. Toa mazao yangu
98. Rudi 99. Mwanzo
```

1. Andika **1** (**Toa mazao yangu**). Utaona mazao yako yaliyo kituoni (kwa mfano `1. Kabode daraja B 260 kg`). Chagua moja.
2. Andika bei yako kwa kilo (*Bei yako kwa kilo kwa KSh (mfano 45):*).
3. Andika kilo ngapi.
4. Kagua na uandike **1** (**Ndiyo, tuma**). Utaona *Ofa yako imetumwa kwa mnunuzi.*

Unaweza kutoa tu mazao yaliyo tayari kwenye kituo cha kukusanya. Kama huna, skrini inasema *Huna mazao kwenye kituo cha kukusanya ya kutoa. Peleka mazao kituoni kwanza.* Maombi ya bei (zabuni zenye hati) na ofa za bei yanajibiwa kwenye programu ya simu janja.

---

## 9. Pembejeo

Chagua **6. Pembejeo**, kisha bidhaa. Skrini inaonyesha bei, ngapi zipo na mahali pa kuchukua:

```
Kabode vines (certified)
KSh 5 kwa cutting
Zipo: 800
Chukua: Nairobi
Ngapi (cutting)?
98. Rudi 99. Mwanzo
```

Andika ngapi, kagua jumla na uandike **1** (**Ndiyo, agiza**). Utaona *Agizo … limetumwa. Duka litathibitisha kwa SMS. Lipa na uchukue …*. Unalipa dukani ukichukua.

---

## 10. Ushauri wa kilimo

Chagua **7. Ushauri wa kilimo** na kichwa cha ushauri ili kuusoma. Ushauri huo huo unakuja pia kwa SMS na kwenye programu.

---

## 11. Lugha

Chagua **8. Lugha/Language**:

```
Chagua lugha / Choose language
1. Kiswahili
2. English
```

Chaguo lako linakumbukwa, na programu ya simu janja na SMS zako zitatumia lugha hiyo pia.

---

## 12. Mazao yangu

Chagua **9. Mazao yangu** kuona mazao yako yanayouzwa na yaliyo vituoni:

<img src="images/sw/ussd/produce.webp" alt="Mazao yangu: 1 Kabode 200 kg KSh 40/kg inauzwa, 2 Kakamega 120 kg KSh 42/kg rekebisha, 3 Kabode B 260 kg kituoni" width="220">

Maneno ya mwisho ya kila mstari yanamaanisha: **inauzwa**, **inasubiri** (idhini ya mkulima kiongozi), **rekebisha** (imerudishwa; irekebishe kwenye programu ya simu janja), **kituoni** (mazao yaliyo kwenye kituo).

### Badilisha bei

1. Chagua mazao yanayouzwa na uandike **1** (**Badilisha bei**).
2. Andika bei mpya kwa kilo (*Bei mpya kwa kilo kwa KSh (sasa KSh 40):*).
3. Andika **1** (**Ndiyo, badilisha**). Kama mazao yalishaidhinishwa, skrini inasema *Mkulima kiongozi ataidhinisha tena.* Wanunuzi wataona bei mpya baada ya idhini ya mkulima kiongozi.

### Mazao yaliyopokelewa kituoni: thibitisha bei

Kituo kikipima mazao yako, hayawekwi sokoni mpaka ukubali bei. Utapata SMS ikikuuliza kama uuze kwa bei ya wastani ya leo. Piga **\*789\*3030#**, fungua **9. Mazao yangu** na uchague mazao yaliyo tayari kuuzwa. Chagua **Ndiyo** kuuza kwa bei hiyo, au badilisha bei na uandike bei yako. Kisha mkulima kiongozi ataikagua na wanunuzi wataiona.

---

## 13. Muhtasari wa haraka

| Nataka… | Piga **\*789\*3030#**, PIN, kisha |
|---|---|
| Kuona maagizo yangu | **1** |
| Kukubali agizo | **1** → agizo → **1** |
| Kukataa agizo | **1** → agizo → **2** |
| Kuthibitisha nimepokea pesa | **1** → agizo (**Amesema amelipa**) → **1** |
| Kuripoti pesa haijafika | **1** → agizo → **2** → **1** |
| Kuona malipo yangu | **2** |
| Kupanga ukusanyaji | **3** → **1** → kituo → tarehe → **1** → kilo → **1** |
| Kughairi ukusanyaji | **3** → **2** → ukusanyaji → **1** |
| Kusema mazao yamechukuliwa | **3** → **2** → ukusanyaji → **2** → aina → daraja |
| Kuangalia bei | **4** |
| Kutoa mazao kwa mnunuzi | **5** → ombi → **1** → mazao → bei → kilo → **1** |
| Kuagiza miche | **6** → bidhaa → idadi → **1** |
| Kusoma ushauri | **7** → kichwa |
| Kubadilisha lugha | **8** → **1** Kiswahili / **2** English |
| Kubadilisha bei | **9** → mazao → **1** → bei → **1** |
| Kuweka sokoni mazao yaliyopokelewa kituoni | **9** → mazao yaliyo tayari kuuzwa → **Ndiyo** au badilisha bei |
| Rudi / Mwanzo / Zaidi | **98** / **99** / **6** |

---

## 14. Tatizo likitokea

**PIN si sahihi.** Una majaribio 3 (*PIN si sahihi. Majaribio 2 yamebaki.*). Ukikosea mara 3:

```
Umekosea PIN mara nyingi. Huduma imefungwa. Jaribu tena baada ya dakika 30 au piga simu kwa msaada wa OFSP.
```

Subiri dakika 30. Likijirudia, muda unaongezeka (dakika 60, kisha 120, hadi saa 24). Kama umesahau PIN, piga simu kwa msaada wa OFSP: wanaweza kufungua akaunti au kuweka upya PIN ili utengeneze mpya ukipiga tena. Programu ya simu janja inaendelea kufanya kazi kwa nenosiri lako.

**"Namba hii haijasajiliwa kwenye OFSP Marketplace."** Umepiga kutoka namba isiyo na akaunti ya mkulima. Tumia simu iliyosajiliwa, au mwombe mkulima kiongozi au afisa ugani akusajili.

**"Huduma hii ya USSD ni kwa wakulima waliosajiliwa pekee."** USSD ni ya wakulima na wakulima viongozi.

**"Akaunti yako haitumiki kwa sasa."** Piga simu kwa msaada wa OFSP.

**"Agizo hili limebadilika."** Kuna aliyebadilisha agizo (kwa mfano mnunuzi ameghairi). Rudi uangalie tena.

**"Samahani, kuna tatizo" au kipindi kinaisha.** Piga tena. Hakuna kilichohifadhiwa ambacho hukukithibitisha.

**Hakuna mtandao kabisa.** USSD inahitaji mtandao wa simu lakini si data. Nenda mahali penye mtandao na upige tena.

**Mzozo.** Ukiripoti kwamba pesa haikufika, au mnunuzi akiripoti tatizo la mazao, agizo litaonyesha **Tatizo limeripotiwa** na timu yetu itakupigia. Usithibitishe malipo mpaka jambo litatuliwe.
