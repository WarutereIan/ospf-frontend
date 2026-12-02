# OFSP Marketplace: Farmer USSD guide

*For farmers and lead farmers who use OFSP Marketplace on any phone, without internet. Updated December 2026.*

Dial **\*789\*3030#** from the phone number registered on your account. The menu lets you answer orders, confirm payments, book pickups, check prices, answer buyer requests, buy vines, read advice and change the price of your produce. It uses the same words as the web app and your SMS.

The screens below are the real USSD texts from the system. Your names, amounts and dates will differ.

- Smartphone users: see the [Farmer guide](USER_GUIDE_FARMER.md).
- Kiswahili: [Mwongozo wa USSD kwa Mkulima (Kiswahili)](USER_GUIDE_FARMER_USSD.sw.md).

## Contents

1. [Start: your PIN](#1-start-your-pin)
2. [The main menu and moving around](#2-the-main-menu-and-moving-around)
3. [1. My orders: accept or decline](#3-my-orders-accept-or-decline)
4. [The money moment: confirm payment](#4-the-money-moment-confirm-payment)
5. [2. My payments](#5-my-payments)
6. [3. Pickups](#6-pickups)
7. [4. Market prices](#7-market-prices)
8. [5. Buyer requests](#8-buyer-requests)
9. [6. Buy vines/inputs](#9-buy-vinesinputs)
10. [7. Farming advice](#10-farming-advice)
11. [8. Language / Lugha](#11-language--lugha)
12. [9. My produce](#12-my-produce)
13. [SMS messages you get](#13-sms-messages-you-get)
14. [Quick reference](#14-quick-reference)
15. [If something goes wrong](#15-if-something-goes-wrong)

---

## 1. Start: your PIN

**First time.** Dial **\*789\*3030#**. You are asked to create a 4-digit PIN:

```
Welcome to OFSP Marketplace.
Create a 4-digit PIN to protect your account.
Enter new PIN:
```

Type 4 digits and press **Send**, then type the same PIN again (*Enter the same PIN again:*). The screen shows *PIN saved.* and the main menu.

Choose a PIN that is hard to guess. These are refused (*PIN too easy to guess…*): the same digit four times (1111), digits in a row (1234, 9876), repeating pairs (1212), very common PINs, and the last 4 digits of your phone number.

**Every time after.** Dial **\*789\*3030#** and enter your PIN:

<img src="images/ussd/pin.webp" alt="USSD screen: OFSP Marketplace, Enter your 4-digit PIN" width="220">

> **Careful:** keep your PIN secret. Nobody from OFSP Marketplace will ask for it. Do not let others dial with your phone.

---

## 2. The main menu and moving around

<img src="images/ussd/main.webp" alt="USSD main menu: 1 My orders, 2 My payments, 3 Pickups, 4 Market prices, 5 Buyer requests, 6 Buy vines/inputs, 7 Farming advice, 8 Language / Lugha, 9 My produce, 0 Exit" width="220">

Type the number of what you want and press **Send**.

| Type | To |
|---|---|
| `98` | go **Back** one screen |
| `99` | go to the **Main** menu |
| `6` | see **More** in a long list (lists show up to 5 items per screen) |
| `0` | **Exit** (from the main menu) |

If you wait too long, the session ends. Dial again and enter your PIN.

---

## 3. My orders: accept or decline

Choose **1. My orders**. Each line shows the kilograms, the total and the status:

```
My orders
1. 50 kg KSh 2,000 - New - accept?
2. 40 kg KSh 1,540 - Buyer says paid
3. 20 kg KSh 900 - Waiting for payment
4. 10 kg KSh 450 - Done
98. Back 99. Main
```

Choose an order. A **new** order shows the buyer, the variety, the price and the total:

<img src="images/ussd/order-new.webp" alt="USSD new order: ORD-20261202-000005, Buyer Sarah Mwangi, 50 kg Kabode at KSh 40/kg, Total KSh 2,000, 1 Accept order, 2 Decline order" width="220">

- Type **1** (**Accept order**) if you have the produce. The screen says *You accepted … We will tell you when the buyer pays.*
- Type **2** (**Decline order**) if you cannot sell it.

For an accepted order that is waiting for payment, **1. Pickup details** shows the pickup place and date if a pickup is booked.

---

## 4. The money moment: confirm payment

The buyer pays you **directly**: by M-Pesa to your number, by bank, or in cash as you agree. OFSP Marketplace never holds your money and takes no fee. After paying, the buyer enters the M-Pesa code, and you get an SMS:

> *Sarah Mwangi says they paid KSh 1,540 for ORD-20261202-000001 (M-Pesa code QJK3XYZ7AB). Check your M-Pesa, then dial \*789\*3030# to confirm.*

1. **Open your M-Pesa messages** and look for the amount and the code.
2. Dial **\*789\*3030#**, choose **1. My orders** and the order marked **Buyer says paid**.

<img src="images/ussd/order-paid.webp" alt="USSD payment screen: Sarah Mwangi says they paid KSh 1,540, M-Pesa code QJK3XYZ7AB, Check your M-Pesa, 1 Yes, I received KSh 1,540, 2 I have not received it" width="220">

3. If the money is in your M-Pesa, type **1** (**Yes, I received KSh …**). The screen says *Thank you. You confirmed receiving KSh 1,540 …*
4. If it is **not** there, type **2** (**I have not received it**). You are asked again:

```
Report that you have not received KSh 1,540? We will tell the buyer and call you.
1. Yes, report it
98. Back
```

Type **1** to report. Our team calls you and the buyer.

> **Careful:** only confirm when you can see the money in your M-Pesa.

---

## 5. My payments

Choose **2. My payments** to see what buyers say they sent you. Choose a line to see the order, amount, status, M-Pesa code and date.

```
My payments
1. KSh 1,540 - Check M-Pesa
2. KSh 450 - Received
98. Back 99. Main
```

---

## 6. Pickups

Choose **3. Pickups**:

```
Pickups
1. Book a pickup
2. My pickups
98. Back 99. Main
```

### Book a pickup

1. Type **1** (**Book a pickup**) and choose the collection centre.
2. Choose a date. Each line shows the date, time and free space, for example `1. 3 Dec 2026 11:00 am (850 kg free)`.
3. The date screen shows *Space left*. Type **1** (**Book this date**).
4. Type how many kg (*How many kg? (up to 850 kg)*).
5. Check the summary and type **1** (**Yes, book**), or **2** to cancel. You see *Pickup booked: … We will send you an SMS.*

### My pickups: cancel, or say your produce was collected

Type **2** (**My pickups**) and choose a pickup:

<img src="images/ussd/booking.webp" alt="USSD pickup: Kivaani, near the church, 3 Dec 2026 11:00 am, 150 kg, Booked, 1 Cancel pickup, 2 My produce was collected" width="220">

- **1. Cancel pickup** cancels the booking.
- **2. My produce was collected**: use it when the truck has taken your produce. Choose the variety (*Which variety was collected?*), then the grade (*Which grade?*: 1 Grade A, 2 Grade B, 3 Grade C; give your best guess, the centre checks it when the produce arrives). The screen says *Thank you. The collection is recorded.*

The driver can also confirm the pickup. The pickup receipt with its QR code is in the web app (**Pickups → Receipt**).

---

## 7. Market prices

Choose **4. Market prices** to see the average price per kg of produce for sale:

```
Prices now (per kg)
Kabode grade B: KSh 39.25
Kenya grade A: KSh 45
98. Back 99. Main
```

---

## 8. Buyer requests

Choose **5. Buyer requests** to see what buyers need. Choose a request:

```
Sarah Mwangi wants 300 kg Kabode
By: 9 Dec 2026
Price: KSh 44 per kg
1. Offer my produce
98. Back 99. Main
```

1. Type **1** (**Offer my produce**). You see your produce at the collection centre (for example `1. Kabode grade B 260 kg`). Choose one.
2. Type your price per kg (*Your price per kg in KSh (e.g. 45):*).
3. Type how many kg.
4. Check and type **1** (**Yes, send**). You see *Your offer was sent to the buyer.*

You can only offer produce that is already at a collection centre. If you have none, the screen says *You have no produce at a collection centre to offer. Take your produce to a centre first.* Requests for quotes (tenders with documents) and price offers are answered in the web app.

---

## 9. Buy vines/inputs

Choose **6. Buy vines/inputs**, then a product. The screen shows the price, how many are available and where to collect:

```
Kabode vines (certified)
KSh 5 per cutting
Available: 800
Collect at: Nairobi
How many (cutting)?
98. Back 99. Main
```

Type how many, check the total and type **1** (**Yes, order**). You see *Order … sent. The shop will confirm by SMS. Pay and collect at …*. You pay the shop when you collect.

---

## 10. Farming advice

Choose **7. Farming advice** and a title to read the advice from your extension officer. The same advice also comes by SMS and in the web app.

---

## 11. Language / Lugha

Choose **8. Language / Lugha**:

```
Chagua lugha / Choose language
1. Kiswahili
2. English
```

The menu starts in English until you choose. Your choice is remembered, and the web app and your SMS use it too.

---

## 12. My produce

Choose **9. My produce** to see your produce for sale and your produce held at collection centres:

<img src="images/ussd/produce.webp" alt="USSD My produce: 1 Kabode 200 kg KSh 40/kg on sale, 2 Kakamega 120 kg KSh 42/kg fix it, 3 Kabode B 260 kg at centre" width="220">

The words at the end of each line mean: **on sale**, **waiting** (for your lead farmer's approval), **fix it** (returned; fix it in the web app), **at centre** (produce held at a centre).

### Change the price

1. Choose produce that is for sale and type **1** (**Change price**).
2. Type the new price per kg (*New price per kg in KSh (now KSh 40):*).
3. Type **1** (**Yes, change**). If the produce was already approved, the screen says *The lead farmer must approve it again.* Buyers see the new price after your lead farmer approves it.

### Produce a centre received: confirm the price

When a collection centre weighs your produce, it is not put on sale until you agree the price. You get an SMS asking whether to sell it at today's average price. Dial **\*789\*3030#**, open **9. My produce** and choose the produce that is ready to sell. Choose **Yes** to sell at that price, or **Change price** and type your own price. Your lead farmer then checks it and buyers can see it.

Other produce at a centre is shown for information only (variety, grade, centre).

---

## 13. SMS messages you get

You get an SMS (in your language) when:

- a buyer orders your produce (*New order … Accept or decline: dial \*789\*3030#…*);
- a buyer says they paid (with the M-Pesa code);
- an order is collected, delivered or done (*… is done: paid and delivered*);
- your listing is approved or needs changes;
- a centre received your produce (asking whether to sell it at today's average price);
- a pickup is booked, changed, cancelled, or is tomorrow (reminder);
- a buyer needs produce (*… needs 300 kg Kabode by …*), wants prices for a larger order, or offers a price;
- your offer was not taken, or your price was chosen;
- an officer or the office sends advice or a message.

---

## 14. Quick reference

| I want to… | Dial **\*789\*3030#**, PIN, then |
|---|---|
| See my orders | **1** |
| Accept an order | **1** → order → **1** |
| Decline an order | **1** → order → **2** |
| Confirm I received the money | **1** → order (**Buyer says paid**) → **1** |
| Report money not received | **1** → order → **2** → **1** |
| See pickup details of an order | **1** → order → **1. Pickup details** |
| See my payments | **2** |
| Book a pickup | **3** → **1** → centre → date → **1** → kg → **1** |
| Cancel a pickup | **3** → **2** → pickup → **1** |
| Say my produce was collected | **3** → **2** → pickup → **2** → variety → grade |
| Check prices | **4** |
| Offer produce to a buyer | **5** → request → **1** → produce → price → kg → **1** |
| Order vines | **6** → product → number → **1** |
| Read advice | **7** → title |
| Change language | **8** → **1** Kiswahili / **2** English |
| Change a price | **9** → produce → **1** → price → **1** |
| Put produce a centre received on sale | **9** → produce ready to sell → **Yes** or **Change price** |
| Back / Main menu / More | **98** / **99** / **6** |

---

## 15. If something goes wrong

**Wrong PIN.** You have 3 tries (*Wrong PIN. 2 attempts left.*). After 3 wrong PINs:

```
Too many wrong PINs. USSD is locked. Try again in 30 minutes or call OFSP support.
```

Wait 30 minutes. If it happens again the wait gets longer (60, then 120 minutes, up to 24 hours). If you forgot your PIN, call OFSP support: they can unlock your account or reset the PIN so you create a new one at your next dial. The web app keeps working with your password.

**"This number is not registered on OFSP Marketplace."** You dialled from a number that has no farmer account. Use your registered phone, or ask your lead farmer or extension officer to register you.

**"This USSD service is for registered farmers only."** USSD is for farmers and lead farmers. Buyers and other partners use the web app.

**"Your account is not active."** Call OFSP support.

**"This order has changed."** Someone changed the order (for example the buyer cancelled). Go back and look again.

**"Sorry, something went wrong" or the session ends.** Dial again. Nothing you did not confirm was saved.

**No network at all.** USSD needs mobile signal but no data. Move to a place with signal and dial again.

**A dispute.** If you reported that the money did not arrive, or the buyer reported a problem with the produce, the order shows **Problem reported** and our team calls you. Do not confirm the payment until it is sorted out.
