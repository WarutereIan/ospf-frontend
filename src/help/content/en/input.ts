import type { HelpGuide } from "../../types.ts";

const I = "USER_GUIDE_INPUT_PROVIDER";
const AUD: HelpGuide["audience"] = ["input"];

/** Input provider guides. */
export const input: HelpGuide[] = [
  {
    id: "input-products",
    audience: AUD,
    category: "i-shop",
    title: "Add and change products",
    summary: "Put vines, fertiliser or tools on sale with a price, stock and photos.",
    keywords: ["product", "add product", "price", "stock", "photo", "off sale", "delete product", "bidhaa"],
    hero: { kind: "illustration", name: "input-shop", alt: "" },
    intro: ["Farmers order your products in the app or on USSD (**6. Buy vines/inputs**). Start by adding your products."],
    steps: [
      {
        title: "Open Products",
        body: ["Open **Products** and press **Add a product** (1), or **Edit** on a product (2)."],
        figure: { kind: "shot", id: "i-products", alt: "Products: Add a product (1) and a product (2)." },
      },
      {
        title: "Fill in the details",
        body: [
          "Fill **Name** (1), category, **Price per unit (KSh)** (2), the unit (cutting, bag, kg, piece…), how many are in stock, a low-stock warning if you want, where farmers collect it and a description.",
        ],
        figure: { kind: "shot", id: "i-product-form", alt: "Add a product: Name (1), Price per unit (KSh) (2) and Save product (3)." },
      },
      {
        title: "Add photos",
        body: ["Add up to 6 product photos. Farmers see the first one."],
      },
      {
        title: "Put it on sale and save",
        body: ["Choose **On sale** or **Off sale**, and press **Save product** (3)."],
      },
    ],
    callouts: [
      { tone: "note", text: "A product with no stock goes off sale by itself. A product with open orders cannot be deleted: put it **Off sale** instead." },
    ],
    action: { label: "Open Products", to: "/dashboard/inputs" },
    related: ["input-orders", "input-customers"],
    legacyIds: [`${I}#3-add-and-edit-products`, `${I}#1-sign-in-and-first-steps`, `${I}#2-where-things-are`],
  },
  {
    id: "input-orders",
    audience: AUD,
    category: "i-shop",
    title: "Handle an order step by step",
    summary: "Accept a farmer's order, tell them when it is ready, and finish it when they collect and pay.",
    keywords: ["order", "accept order", "ready for pickup", "collected and paid", "note to farmer", "mark paid", "agizo"],
    steps: [
      {
        title: "Find the order",
        body: ["New orders are at the top of **Orders** (2) with the farmer, item, quantity, total and whether it is paid. Use **Search** (1) by order number, farmer name or phone."],
        figure: { kind: "shot", id: "i-orders", alt: "Orders: Search (1) and an order (2)." },
      },
      {
        title: "Accept or decline",
        body: ["Press **Accept order**, or **Decline** and confirm. Press the order to open it."],
      },
      {
        title: "Tell the farmer when it is ready",
        body: [
          "In the order you can write a **Note to the farmer (Optional)**, for example *ready on Friday after 2 pm*; it is sent with the next step. When the goods are ready, press **Ready for pickup** (or the delivery step if you deliver).",
        ],
      },
      {
        title: "Finish when they collect and pay",
        body: [
          "When the farmer has the goods, finish the order: choose that they collected and paid (type the M-Pesa code if you want), or that they collected but have not paid yet. Mark it paid later with **Mark paid**.",
        ],
      },
    ],
    callouts: [
      { tone: "warning", text: "Only confirm *paid* when you received the money. The farmer pays you directly; OFSP Marketplace takes no fee." },
    ],
    action: { label: "Open Orders", to: "/dashboard/input-orders" },
    related: ["input-products", "input-customers"],
    legacyIds: [`${I}#4-handle-an-order-step-by-step`, `${I}#5-get-paid-and-finish-the-order`],
  },
  {
    id: "input-customers",
    audience: AUD,
    category: "i-shop",
    title: "Customers, sales and payments",
    summary: "See who buys from you, what is still to be paid and your best sellers.",
    keywords: ["customers", "sales", "payments", "best sellers", "still to be paid", "wateja", "mauzo"],
    points: [
      {
        title: "Who are my customers?",
        body: [
          "**Customers** lists farmers who ordered from you (2), with their area, number of orders, last order, what they spent with you and **Call**. Use **Find a customer** (1). Press a customer to see their orders.",
        ],
        figure: { kind: "shot", id: "i-customers", alt: "Customers: Find a customer (1) and a customer (2)." },
      },
      {
        title: "How much did I sell?",
        body: ["**More** → **Sales** shows orders you marked as paid: this month (1), all time, still to be paid (2) (accepted orders not marked paid yet), best sellers and paid orders."],
        figure: { kind: "shot", id: "i-sales", alt: "Sales: This month (1) and Still to be paid (2)." },
      },
      {
        title: "What is Payments?",
        body: ["**More** → **Payments** shows payment records linked to your account. Your input sales are counted in **Sales**."],
      },
    ],
    action: { label: "Open Customers", to: "/dashboard/customers" },
    related: ["input-orders"],
    legacyIds: [`${I}#6-customers`, `${I}#7-sales-and-payments`],
  },
  {
    id: "input-trouble",
    audience: AUD,
    category: "problems",
    title: "Input provider: when something goes wrong",
    summary: "A product you cannot delete, an order that will not update, a farmer who did not pay.",
    keywords: ["problem", "cannot delete", "not paid", "dispute", "tatizo"],
    points: [
      {
        title: "“Could not delete the product. It may have open orders.”",
        body: ["Put it **Off sale** instead."],
      },
      {
        title: "“Could not update this order. Try again.”",
        body: ["Reload and check the order's current step."],
      },
      {
        title: "The farmer did not pay when collecting",
        body: ["Record that they collected but did not pay yet. The order stays in *still to be paid* until you press **Mark paid**."],
      },
      {
        title: "A dispute",
        body: ["Call the farmer. If you cannot agree, call OFSP support."],
      },
    ],
    related: ["input-orders", "no-network"],
    legacyIds: [`${I}#9-if-something-goes-wrong`],
  },
];
