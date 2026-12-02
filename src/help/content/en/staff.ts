import type { HelpGuide } from "../../types.ts";

const S = "USER_GUIDE_STAFF";
const STAFF: HelpGuide["audience"] = ["staff"];
const ADMIN: HelpGuide["audience"] = ["admin"];

/** Office staff and administrator guides (desk). */
export const staff: HelpGuide[] = [
  {
    id: "staff-home",
    audience: STAFF,
    category: "s-people",
    title: "Staff home and programme targets",
    summary: "This month, the programme targets and what is waiting for you.",
    keywords: ["staff home", "admin home", "dashboard", "targets", "progress", "this month", "waiting"],
    hero: { kind: "illustration", name: "office-desk", alt: "" },
    intro: [
      "Staff accounts are created by an administrator. Your account may be limited to an area; then you see only farmers, groups and figures in that area. A staff member with no area sees every county.",
    ],
    points: [
      {
        title: "What is on Staff home?",
        body: [
          "**This month** (1): orders placed, value of delivered orders, farmers and buyers registered, fresh stock at centres. **Programme targets** (2) with progress bars. What is waiting for you (for example a listing waiting for approval), collection centres and the latest actions.",
        ],
        figure: { kind: "shot", id: "s-home", alt: "Staff home: This month (1) and Programme targets (2)." },
      },
      {
        title: "What do the targets count?",
        body: ["Farmers reached (farmers with at least one completed sale or confirmed delivery), produce delivered to centres, the share that is grade A, and the value of completed orders, each as actual of target. An administrator sets them."],
      },
      {
        title: "Where is everything?",
        body: ["The menu on the left: **Dashboard**, **Users**, **Listing approvals**, **Messages to users**, **Farmer groups**, **Collection centres**, **Locations**, **Produce settings**, **Activity logs**, **Analytics**, **Reports** and **Help**."],
      },
    ],
    action: { label: "Open Staff home", to: "/dashboard/staff" },
    related: ["staff-users", "admin-targets"],
    legacyIds: [`${S}#3-staff-home-and-programme-targets`, `${S}#1-sign-in-and-first-steps`, `${S}#2-where-things-are`],
  },
  {
    id: "staff-users",
    audience: STAFF,
    category: "s-people",
    title: "Open an account",
    summary: "Add a farmer, buyer, centre manager, transporter, input provider or officer.",
    keywords: ["add user", "create user", "new account", "register farmer", "open account", "users", "role"],
    steps: [
      {
        title: "Open Users",
        body: ["Open **Users**. Search (1) by name, phone or email and filter by role and status. Press **Add a user** (2)."],
        figure: { kind: "shot", id: "s-users", alt: "Users: Search (1) and Add a user (2)." },
      },
      {
        title: "Choose the role",
        body: ["Choose the **Role** (1). Only an administrator can give the Staff or Administrator role."],
        figure: { kind: "shot", id: "s-add-user", alt: "Add a user: Role (1), First name (2) and Create user (3)." },
      },
      {
        title: "Type their details",
        body: ["Type the **First name** (2), last name, phone and email (optional)."],
      },
      {
        title: "Say where they live or work",
        body: ["Choose the county, sub-county, ward and, for farmers, the village and farmer group. For a collection centre manager, choose the centre."],
      },
      {
        title: "Create it",
        body: ["Press **Create user** (3). A password is made and sent to them by SMS."],
      },
    ],
    callouts: [
      { tone: "note", text: "Farmers and buyers cannot sign up themselves: **How to join** on the sign-in screen tells them to ask their lead farmer or officer, or call you." },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["staff-accounts", "staff-upload"],
    legacyIds: [`${S}#4-users-add-edit-suspend-delete`, `${S}#add-a-user`],
  },
  {
    id: "staff-accounts",
    audience: STAFF,
    category: "s-people",
    title: "Edit, suspend or delete an account",
    summary: "Change details or role, send a new password, suspend, reactivate or delete.",
    keywords: ["edit user", "change role", "reset password", "suspend", "reactivate", "delete account", "actions"],
    points: [
      {
        title: "Where are the actions?",
        body: ["On **Users**, press **Actions** on a row."],
      },
      {
        title: "What can I change?",
        body: [
          "**Edit details** (names, email, place, village, group; people change their own phone from their profile), **Change role** (with a reason kept in the activity log), **Send a new password by SMS** (the old one stops working), **Suspend** with a reason and **Reactivate**.",
        ],
      },
      {
        title: "How do I delete an account?",
        body: ["**Delete account**: they can no longer sign in and disappear from the list; their past orders and records are kept. An account with open orders or jobs cannot be deleted: suspend it instead."],
      },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["staff-users", "admin-staff"],
    legacyIds: [`${S}#manage-an-account`],
  },
  {
    id: "staff-upload",
    audience: STAFF,
    category: "s-people",
    title: "Upload farmers from a CSV file",
    summary: "Open many farmer accounts at once from a spreadsheet.",
    keywords: ["csv", "upload", "bulk", "many farmers", "template", "excel", "spreadsheet"],
    steps: [
      {
        title: "Open the upload",
        body: ["On **Users**, press **Upload farmers (CSV)**."],
      },
      {
        title: "Fill the template",
        body: ["Press **Download template** and fill one farmer per row: first_name, last_name, gender, phone, email, county, subcounty, ward, village, farmer_group (name or code)."],
      },
      {
        title: "Check the file",
        body: ["Choose the file and check it. Nothing is created yet; fix any problems it shows."],
      },
      {
        title: "Create the farmers",
        body: ["Create them. Each farmer gets a password by SMS. Press **Download results (CSV)** to keep the list of who was created and who was not."],
      },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["staff-users", "staff-groups"],
    legacyIds: [`${S}#5-upload-farmers-from-a-csv-file`],
  },
  {
    id: "staff-approvals",
    audience: STAFF,
    category: "s-people",
    title: "Listing approvals",
    summary: "Approve or return farmers' listings when the lead farmer cannot.",
    keywords: ["listing approvals", "approve listing", "return listing", "commodity approval"],
    steps: [
      {
        title: "Open Listing approvals",
        body: ["Open **Listing approvals**. It shows listings waiting for a check (1), with the farmer's group (or *Not in a farmer group*)."],
        figure: { kind: "shot", id: "s-approvals", alt: "Listing approvals: a listing (1) and Approve (2)." },
      },
      {
        title: "Check it",
        body: ["Normally the farmer's lead farmer checks it. Look at the price against the market, the photos, the grade and the kg."],
      },
      {
        title: "Approve or return",
        body: ["Press **Approve** (2) and **Yes, approve**, or **Return to farmer** with reasons and a comment, then **Return listing**."],
      },
    ],
    action: { label: "Open Listing approvals", to: "/dashboard/lead-farmer" },
    related: ["lead-check", "lead-return"],
    legacyIds: [`${S}#6-listing-approvals`],
  },
  {
    id: "staff-messages",
    audience: STAFF,
    category: "s-people",
    title: "Send a message to users",
    summary: "Send an SMS and in-app message to groups of users, with a Kiswahili version.",
    keywords: ["messages", "sms", "broadcast", "outreach", "announcement", "kiswahili version", "ujumbe"],
    steps: [
      {
        title: "Choose who gets it",
        body: ["Open **Messages to users**. Under **Who should get it?** (1) tick the roles, then choose where: everywhere, one county, one sub-county or one farmer group. The screen shows how many people it will reach."],
        figure: { kind: "shot", id: "s-messages", alt: "Messages to users: Who should get it? (1), Message in English (2) and Kiswahili version (3)." },
      },
      {
        title: "Write it in English",
        body: ["Choose a topic, write the title and the **Message in English** (2). The counter shows the SMS length."],
      },
      {
        title: "Add the Kiswahili version",
        body: ["Write the **Kiswahili version** (3). People who use the app in Kiswahili get it; leave it empty to send English to everyone."],
      },
      {
        title: "Send it",
        body: ["Press **Send to … people** and confirm (for more than 20 people you confirm once more). **Messages sent** lists what was sent and how many it reached."],
      },
    ],
    callouts: [{ tone: "warning", text: "An SMS cannot be taken back." }],
    action: { label: "Open Messages to users", to: "/dashboard/staff/messages" },
    related: ["officer-advice"],
    legacyIds: [`${S}#7-messages-to-users`],
  },
  {
    id: "staff-groups",
    audience: STAFF,
    category: "s-people",
    title: "Farmer groups and lead farmers",
    summary: "Create groups, add members, choose the lead farmer, delete a group.",
    keywords: ["farmer group", "group", "members", "lead farmer", "make lead farmer", "delete group", "kikundi"],
    hero: { kind: "illustration", name: "group-people", alt: "" },
    steps: [
      {
        title: "Create a group",
        body: ["Open **Farmer groups** and press **Create a group** (1). Type the name, choose the county, sub-county, ward (optional) and a description, and save."],
        figure: { kind: "shot", id: "s-groups", alt: "Farmer groups: Create a group (1) and a group (2)." },
      },
      {
        title: "Open the group",
        body: ["Press a group (2) to open its page: code, location, members, lead farmer and status. **Edit details** changes it or marks it inactive."],
      },
      {
        title: "Add members",
        body: ["Press **Add members**, search, tick farmers and add them. A farmer in another group moves to this one."],
      },
      {
        title: "Choose the lead farmer",
        body: ["On a member, press **Make lead farmer**. They approve listings for the group; their account becomes a lead farmer account and they must sign in again."],
      },
      {
        title: "Delete a group",
        body: ["Press **Delete group**. If it has members, choose the group to move them to first. To keep a group but stop using it, mark it inactive instead."],
      },
    ],
    action: { label: "Open Farmer groups", to: "/dashboard/staff/farmer-groups" },
    related: ["staff-users", "admin-villages"],
    legacyIds: [`${S}#8-farmer-groups`],
  },
  {
    id: "staff-centres",
    audience: STAFF,
    category: "s-setup",
    title: "Collection centres",
    summary: "Add or change main and ward centres, their manager and capacity.",
    keywords: ["collection centre", "aggregation centre", "add centre", "ward centre", "main centre", "manager", "capacity", "kituo"],
    steps: [
      {
        title: "Open Collection centres",
        body: ["Open **Collection centres**: main and ward centres (2) with place, stock and capacity, manager and status. Search and filter by type and status."],
        figure: { kind: "shot", id: "s-centres", alt: "Collection centres: Add a collection centre (1) and a centre (2)." },
      },
      {
        title: "Add or edit a centre",
        body: [
          "Press **Add a collection centre** (1) (or **Edit**). Fill the name, county, sub-county, ward, place, map location (optional), type (a ward centre needs the main centre it reports to), how much it holds, the manager and the status, and save.",
        ],
      },
      {
        title: "Link the manager",
        body: ["Choose the centre's **Manager**. A new manager who sees errors usually is not linked yet: edit the centre and choose them."],
      },
    ],
    callouts: [{ tone: "note", text: "Centres cannot be deleted: change their status instead. Ward centres send loads to their main centre, which receives them under **Receive from ward**." }],
    action: { label: "Open Collection centres", to: "/dashboard/staff/aggregation-centers" },
    related: ["staff-places"],
    legacyIds: [`${S}#9-collection-centres`],
  },
  {
    id: "staff-places",
    audience: STAFF,
    category: "s-setup",
    title: "Locations and produce settings",
    summary: "The places and the varieties, kinds of produce and grades everyone chooses from.",
    keywords: ["locations", "county", "ward", "village", "produce settings", "variety", "grades", "units"],
    points: [
      {
        title: "What is Locations?",
        body: [
          "The counties, sub-counties, wards and villages used by every place picker. Choose a tab (1), search, and use **Add …** (2), **Edit** or **Delete**. Deleting a place can delete the places inside it, and people or groups using it will show no place.",
        ],
        figure: { kind: "shot", id: "s-locations", alt: "Locations: the tabs (1) and Add (2)." },
      },
      {
        title: "What is Produce settings?",
        body: ["What farmers, centres and buyers choose from: varieties (with their position in lists), kinds of produce with their units, and quality grades (1). Use **Add …** and **Edit**."],
        figure: { kind: "shot", id: "s-produce", alt: "Produce settings: the tabs (1)." },
      },
    ],
    related: ["staff-centres"],
    legacyIds: [`${S}#10-locations`, `${S}#11-produce-settings`],
  },
  {
    id: "staff-records",
    audience: STAFF,
    category: "s-records",
    title: "Activity log, analytics and reports",
    summary: "Who did what, the numbers for a period, and reports to download or print.",
    keywords: ["activity log", "audit", "analytics", "reports", "csv", "pdf", "print", "export"],
    hero: { kind: "illustration", name: "reports-chart", alt: "" },
    points: [
      {
        title: "Who did what?",
        body: [
          "**Activity logs**: accounts created, roles changed, orders placed, payments declared and confirmed, stock confirmed, listings approved or returned, messages sent and more, newest first. Filter (1) by what happened, who did it and dates, and press **Download CSV** (2).",
        ],
        figure: { kind: "shot", id: "s-logs", alt: "Activity logs: the filters (1) and Download CSV (2)." },
      },
      {
        title: "Where are the numbers?",
        body: ["**Analytics**: orders, value, average value per order, people and stock for the period you choose, compared with the period before, with a day-by-day table and **Download CSV**."],
      },
      {
        title: "How do I make a report?",
        body: ["**Reports**: choose a **Report** (1) and a period, and press **Make report** (2). Read it on screen, or use **Download CSV**, **Download PDF** or **Print**. **Reports made before** keeps them."],
        figure: { kind: "shot", id: "s-reports", alt: "Reports: Report (1) and Make report (2)." },
      },
    ],
    related: ["staff-disputes"],
    legacyIds: [`${S}#12-activity-log`, `${S}#13-analytics-and-reports`],
  },
  {
    id: "staff-disputes",
    audience: STAFF,
    category: "s-records",
    title: "Payment problems and disputes",
    summary: "What to do when a farmer says the money did not arrive or a buyer reports a problem.",
    keywords: ["dispute", "payment problem", "not received", "something is wrong", "problem reported", "ussd pin reset"],
    points: [
      {
        title: "How do payments work?",
        body: ["Payments are made off the platform: the buyer pays the farmer by M-Pesa or bank and enters the code; the farmer confirms the money arrived. OFSP Marketplace never holds money and charges no fee."],
      },
      {
        title: "A farmer says “I have not received it”",
        body: [
          "The order shows a problem reported and both are told *we will call you*. Find it in **Activity logs** (and the order number in reports), call both sides, and check the M-Pesa or bank message the buyer received. The *Payment proof and deliveries* report summarises the evidence.",
        ],
      },
      {
        title: "A farmer is locked out of USSD",
        body: ["After 3 wrong PINs it unlocks by itself after 30 minutes (longer on repeat). A forgotten PIN is reset by technical support; the farmer creates a new PIN at the next dial."],
      },
    ],
    related: ["staff-records", "confirm-payment"],
    legacyIds: [`${S}#15-payments-and-disputes`, `${S}#17-if-something-goes-wrong`],
  },
  {
    id: "admin-area",
    audience: ADMIN,
    category: "s-admin",
    title: "Set the area a person can see",
    summary: "Limit an officer or staff member to a county, sub-county or ward.",
    keywords: ["area", "scope", "officer area", "county", "can see all counties", "permissions"],
    steps: [
      {
        title: "Edit the person",
        body: ["**Users** → **Actions** → **Edit details** on an officer or staff member."],
      },
      {
        title: "Choose the area",
        body: ["Under the area this person can see, choose the county, and optionally the sub-county and ward, or tick that they can see all counties."],
      },
      {
        title: "Save",
        body: ["Save the changes. An officer with no area sees no farmers; a staff member with no area sees every county."],
      },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["admin-villages", "staff-accounts"],
    legacyIds: [`${S}#14-admin-only`, `${S}#set-the-area-a-person-can-see`],
  },
  {
    id: "admin-villages",
    audience: ADMIN,
    category: "s-admin",
    title: "Choose the villages a lead farmer covers",
    summary: "Decide whose listings a lead farmer approves.",
    keywords: ["lead farmer villages", "villages", "coverage", "approve listings", "vijiji"],
    steps: [
      {
        title: "Edit the lead farmer",
        body: ["**Users** → **Actions** → **Edit details** on a lead farmer."],
      },
      {
        title: "Tick the villages",
        body: ["Under the villages this lead farmer covers, choose a ward and tick its villages. Chosen villages are listed; remove one with its button."],
      },
      {
        title: "Save",
        body: ["Save the changes. The lead farmer now approves listings from farmers in those villages."],
      },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["admin-area", "staff-groups"],
    legacyIds: [`${S}#choose-the-villages-a-lead-farmer-covers`],
  },
  {
    id: "admin-targets",
    audience: ADMIN,
    category: "s-admin",
    title: "Set programme targets",
    summary: "Set the targets staff see on their home page.",
    keywords: ["targets", "programme targets", "goals", "set targets", "change targets", "malengo"],
    steps: [
      {
        title: "Open Admin home",
        body: ["On **Admin home**, press **Set targets** (or **Change targets**)."],
      },
      {
        title: "Fill the targets",
        body: ["Fill the targets (1): farmers to reach, produce to deliver (kg), grade A share (%) and value of completed orders (KSh). Leave a box empty for no target. Choose the period if you want."],
        figure: { kind: "shot", id: "a-targets", alt: "Set targets: the targets (1) and Save targets (2)." },
      },
      {
        title: "Save",
        body: ["Press **Save targets** (2). Staff see the targets and progress on their home page."],
      },
    ],
    action: { label: "Open Admin home", to: "/dashboard/staff" },
    related: ["staff-home"],
    legacyIds: [`${S}#set-programme-targets`],
  },
  {
    id: "admin-staff",
    audience: ADMIN,
    category: "s-admin",
    title: "Staff accounts, passwords and deleting staff",
    summary: "Open staff accounts, set a password yourself, and delete a staff account.",
    keywords: ["staff account", "administrator", "set password", "delete staff", "suspend staff"],
    points: [
      {
        title: "How do I add a staff member?",
        body: ["**Add a user** with the role **Staff** (or **Administrator**). Set the area or let them see all counties. For any new account you can choose to set the password yourself and tell them, instead of an SMS password."],
      },
      {
        title: "How do I set someone's password?",
        body: ["**Actions** → **Choose a password myself** sets a password you then tell the person."],
      },
      {
        title: "How do I delete a staff account?",
        body: ["**Actions** → **Delete account**, and confirm. Their past records are kept. To stop them for a while, **Suspend** instead."],
      },
    ],
    action: { label: "Open Users", to: "/dashboard/staff/users" },
    related: ["staff-accounts", "admin-area"],
    legacyIds: [`${S}#staff-accounts-passwords-and-deleting-staff`],
  },
];
