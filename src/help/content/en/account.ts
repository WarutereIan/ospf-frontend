import type { HelpGuide } from "../../types.ts";

/** Guides for everyone: joining, signing in, language, profile, finding help. */
export const account: HelpGuide[] = [
  {
    id: "how-to-join",
    audience: ["public"],
    category: "start",
    title: "How to join",
    summary: "Read this if you do not have an account yet: accounts are opened for you.",
    keywords: ["register", "sign up", "new account", "open account", "join", "jisajili", "kujiunga", "akaunti"],
    hero: { kind: "illustration", name: "group-people", alt: "" },
    intro: [
      "There is no form to sign yourself up. OFSP Marketplace accounts are opened for you, so every farmer and buyer is known.",
    ],
    points: [
      {
        title: "I am a farmer",
        body: [
          "Ask your lead farmer or the extension officer in your ward to register you. Give them your name, phone number and village.",
          "You get an SMS with your password. You can then sign in on a smartphone, or dial **{{ussd}}** on any phone.",
        ],
        figure: { kind: "shot", id: "how-to-join", alt: "How to join: the farmers section with Dial *789*3030# (1), and the buyers and partners section (2)." },
      },
      {
        title: "I am a buyer, transporter, input provider or centre manager",
        body: [
          "Call the OFSP Marketplace office (the number is on **How to join** (2)), or talk to the collection centre in Kangundo. The office opens your account and sends your password by SMS.",
        ],
      },
      {
        title: "I am an extension officer or office staff",
        body: ["An administrator opens your account and chooses the area you can see."],
      },
    ],
    action: { label: "Open How to join", to: "/register" },
    related: ["sign-in", "ussd-start"],
    legacyIds: ["USER_GUIDE_FARMER#get-an-account"],
  },
  {
    id: "sign-in",
    audience: ["public"],
    category: "start",
    title: "Sign in",
    summary: "How to sign in on a phone or computer, the first time and every time.",
    keywords: ["log in", "login", "open the app", "website", "ofspmarketplace.com", "kuingia", "ingia"],
    hero: { kind: "illustration", name: "sign-in", alt: "" },
    steps: [
      {
        title: "Open the website",
        body: ["Open **ofspmarketplace.com** in the browser on your phone or computer."],
      },
      {
        title: "Type your phone number and password",
        body: [
          "Type your **Phone number or email** (1), for example 0712 345 678, and your **Password** (2). The password came by SMS when your account was opened.",
        ],
        figure: {
          kind: "shot",
          id: "login",
          alt: "Sign in: Phone number or email (1), Password (2), Sign in (3), Forgot your password? (4) and How to join (5).",
        },
      },
      {
        title: "Press Sign in",
        body: [
          "Press **Sign in** (3). You land on your first screen: **Today** for farmers and centre managers, **Buy** for buyers, **Jobs** for transporters, **Orders** for input providers, and your home page for officers and staff.",
        ],
      },
      {
        title: "Choose your language if you want",
        body: ["The app starts in English. Press **SW** at the top for Kiswahili. Your choice is saved."],
      },
    ],
    callouts: [
      { tone: "warning", text: "Never tell anyone your password, not even OFSP Marketplace staff. On a shared phone, sign out when you finish (**More** → **Sign out**)." },
    ],
    action: { label: "Go to sign in", to: "/login" },
    related: ["forgot-password", "login-trouble", "language"],
    legacyIds: ["USER_GUIDE_FARMER#1-sign-in-and-first-steps", "USER_GUIDE_BUYER#1-sign-in-and-first-steps", "USER_GUIDE_LEAD_FARMER#1-sign-in-and-first-steps"],
  },
  {
    id: "forgot-password",
    audience: ["public"],
    category: "start",
    title: "Forgot your password",
    summary: "Get a code by SMS and choose a new password.",
    keywords: ["reset password", "lost password", "forgot", "new password", "code", "nimesahau", "nenosiri"],
    steps: [
      {
        title: "Press Forgot your password?",
        body: ["On the sign-in screen, press **Forgot your password?**."],
      },
      {
        title: "Ask for a code",
        body: ["Type the **Phone number or email** (1) you sign in with and press **Send me a code** (2)."],
        figure: { kind: "shot", id: "forgot-password", alt: "Reset your password: Phone number or email (1) and Send me a code (2)." },
      },
      {
        title: "Type the code and a new password",
        body: [
          "Type the 6-digit code from the SMS (it can take a minute), then your **New password** twice, and press **Save new password**. Then sign in with the new password.",
        ],
      },
    ],
    callouts: [{ tone: "note", text: "Your USSD PIN is not your password. A forgotten USSD PIN is reset by OFSP support." }],
    action: { label: "Reset my password", to: "/forgot-password" },
    related: ["sign-in", "login-trouble"],
  },
  {
    id: "login-trouble",
    audience: ["public"],
    category: "problems",
    title: "I cannot sign in",
    summary: "What the sign-in messages mean and what to do.",
    keywords: ["can't log in", "cannot login", "wrong password", "too many tries", "blocked", "not active", "locked", "siwezi kuingia"],
    points: [
      {
        title: "It says “Wrong phone number or password”",
        body: [
          "Check the number (for example 0712 345 678) and the password, and try again. If you forgot the password, press **Forgot your password?**.",
        ],
      },
      {
        title: "It says “Too many tries. Wait a minute and try again.”",
        body: ["Wait one minute before you try again. Pressing again and again keeps you waiting longer."],
      },
      {
        title: "It says “This account is not active”",
        body: ["Your account was suspended. Call the OFSP Marketplace office or your extension officer."],
      },
      {
        title: "I have no smartphone or no data",
        body: ["Farmers can do the main jobs on any phone: dial **{{ussd}}**. The web app needs internet."],
      },
      {
        title: "Nothing loads",
        body: ["You may be offline. Move to a place with signal and press **Try again**."],
      },
    ],
    related: ["forgot-password", "no-network", "ussd-start"],
  },
  {
    id: "language",
    audience: ["public", "everyone"],
    category: "start",
    title: "Change the language",
    summary: "Use the app in English or Kiswahili; your SMS and USSD follow your choice.",
    keywords: ["kiswahili", "swahili", "english", "lugha", "badilisha lugha", "translate"],
    steps: [
      {
        title: "Press EN or SW",
        body: [
          "The switch is at the top of every screen (1) and on the sign-in screen. Press **SW** for Kiswahili or **EN** for English.",
        ],
        figure: { kind: "shot", id: "language-switch", alt: "The top bar with the EN | SW language switch (1)." },
      },
      {
        title: "Keep using the app",
        body: [
          "Your choice is saved on this phone and in your account. When you are signed in, your SMS and USSD **{{ussd}}** use the same language.",
        ],
      },
      {
        title: "Change it again any time",
        body: ["The switch is also in **More** and in **Profile and language**."],
      },
    ],
    callouts: [{ tone: "note", text: "The Kiswahili words in the app are new. If something reads wrong, tell your extension officer or the office." }],
    related: ["profile", "ussd-language"],
  },
  {
    id: "profile",
    audience: ["everyone"],
    category: "start",
    title: "Your profile",
    summary: "Change your name, phone, M-Pesa number, place, email, password and alerts.",
    keywords: ["account", "settings", "change phone", "email", "bank", "business name", "location", "notifications", "wasifu"],
    points: [
      {
        title: "Where is it?",
        body: [
          "Open **More** → **Profile and language** (on a computer: **Profile and language** in the menu or top bar). It shows your name and phone (1), **Language** (2) and **More about you** (3).",
        ],
        figure: { kind: "shot", id: "profile", alt: "Profile and language: your name and phone (1), Language (2) and More about you (3)." },
      },
      {
        title: "How do I change my phone number?",
        body: ["Press **Change phone number**. We send a code to the new number; type it to save."],
      },
      {
        title: "What is in More about you?",
        body: [
          "**Email** (added or changed with a code), **Where you are** (county, sub-county, ward, village and a landmark), a few words **About you**, a business name for buyers, transporters and input providers, a **Bank account** (optional, only you see it) and **Notifications on this phone**.",
        ],
      },
      {
        title: "How do I change my password or sign out?",
        body: ["At the bottom: **Change password**, and **Sign out**."],
      },
    ],
    callouts: [{ tone: "tip", text: "Farmers: keep your M-Pesa number right. Buyers send your money to it." }],
    action: { label: "Open Profile and language", to: "/dashboard/profile" },
    related: ["language", "farmer-first-steps"],
    legacyIds: ["USER_GUIDE_FARMER#11-profile-and-language", "USER_GUIDE_BUYER#12-profile-and-language"],
  },
  {
    id: "using-help",
    audience: ["everyone"],
    category: "start",
    title: "Find help in the app",
    summary: "Where the guides are, how to search them, and who to call.",
    keywords: ["help", "guide", "how to", "support", "call", "msaada", "mwongozo"],
    hero: { kind: "illustration", name: "hero-help", alt: "" },
    steps: [
      {
        title: "Open the guides",
        body: [
          "On a phone, press **More** and then **How-to guides** (1). On a computer, press **Help** in the menu on the left.",
        ],
        figure: { kind: "shot", id: "more-help", alt: "The More sheet: How-to guides (1) and Dial *789*3030# (2)." },
      },
      {
        title: "Search in your own words",
        body: [
          "Type what you want to do in the search box (1), for example *confirm payment* or *pickup*. Spelling mistakes are fine. The guides also work without internet once the app has loaded.",
        ],
        figure: { kind: "shot", id: "help-centre", alt: "The help centre: the search box (1) and the topic cards (2)." },
      },
      {
        title: "Or open a topic",
        body: ["Under the search box, the topics (2) list the guides for your work."],
      },
      {
        title: "Use How do I…? on busy screens",
        body: [
          "Screens like an order, the sell form, pickups, payments and stock in have a **How do I…?** link at the top. It opens the guide for that screen without leaving it.",
        ],
      },
      {
        title: "Still stuck? Call",
        body: [
          "In **More** → **Help**, press **Call** to phone the office (when a number is shown), or **Dial {{ussd}}**. Your lead farmer and extension officer can also help.",
        ],
      },
    ],
    related: ["sign-in", "no-network"],
  },
  {
    id: "no-network",
    audience: ["everyone"],
    category: "problems",
    title: "No network or the app is slow",
    summary: "What works without internet, and what to do when nothing loads.",
    keywords: ["offline", "no internet", "no data", "no signal", "slow", "try again", "not loading", "hakuna mtandao"],
    hero: { kind: "illustration", name: "offline", alt: "" },
    points: [
      {
        title: "What does the offline strip mean?",
        body: [
          "When the phone has no network, a strip at the top (1) says *You are offline. You can look around, but changes will not be sent until you are back online.*",
        ],
        figure: { kind: "shot", id: "offline", alt: "Home with the offline strip at the top (1)." },
      },
      {
        title: "A list says “No network” with Try again",
        body: ["Move to a place with signal and press **Try again**. Nothing you did not send was lost."],
      },
      {
        title: "Did my change go through?",
        body: [
          "Only when the app says so (for example *Order accepted*). If you were offline, open the screen again when you are back online and check before doing it twice.",
        ],
      },
      {
        title: "Farmers: no data at all",
        body: ["Dial **{{ussd}}** on any phone. USSD needs mobile signal but no data."],
      },
    ],
    related: ["login-trouble", "ussd-start"],
    legacyIds: ["USER_GUIDE_FARMER#14-if-something-goes-wrong"],
  },
];
