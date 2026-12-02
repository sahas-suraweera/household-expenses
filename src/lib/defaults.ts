import { db } from "./db";

export const MEMBERS = ["Sahas", "Manavi", "Susil", "Family", "Business", "Other"];
/** "Family" (shared spending), "Business" (company/business spending) and "Other" can have income/spending but never hold accounts, cards or loans. */
export const NO_ACCOUNTS = ["Family", "Business", "Other"];
export const canHold = (m: { name: string }) => !NO_ACCOUNTS.includes(m.name);

type Tree = [name: string, icon: string, items: string[]][];

export const EXPENSE_TREE: Tree = [
  ["Groceries", "🛒", ["Monthly bulk shop", "Rice & grains", "Vegetables", "Fruits", "Meat & fish", "Dairy & eggs", "Spices & dry goods", "Bread & bakery", "Snacks & drinks", "Cleaning & toiletries"]],
  ["Utilities", "💡", ["Electricity", "Water", "Gas", "Phone", "Internet", "TV"]],
  ["Housing", "🏠", ["Rent", "Repairs & maintenance", "Furniture & appliances", "Household items"]],
  ["Transport", "🚌", ["Bus", "Train", "Season ticket", "Fuel", "Taxi / PickMe", "Vehicle service", "Parking & tolls", "Other"]],
  ["Food outside", "🍛", ["Restaurants", "Takeaway", "Office / school lunch"]],
  ["Health", "💊", ["Doctor", "Medicines", "Tests & scans"]],
  ["Education", "📚", ["School / university fees", "Tuition classes", "Books & stationery"]],
  ["Clothing & personal", "👕", ["Clothing", "Shoes", "Salon & personal care"]],
  ["Insurance", "🛡️", ["Life", "Health", "Vehicle"]],
  ["Loans & EMI", "🏦", ["Loan interest", "Credit card interest & fees", "Leasing"]],
  ["Donations & religious", "🪔", ["Temple / church", "Charity", "Alms giving"]],
  ["Gifts & celebrations", "🎁", ["Gifts", "Weddings & events", "Festivals"]],
  ["Entertainment", "🎬", ["Subscriptions", "Outings & trips"]],
  ["Company expenses", "🏢", ["Travel", "Supplies", "Client meetings", "Fuel", "Other"]],
  ["Savings & investments", "🐖", ["Fixed deposit", "Savings deposit"]],
  ["Other", "🏷️", []],
];

export const INCOME_TREE: Tree = [
  ["Salary", "💼", []],
  ["Business / side income", "🧾", []],
  ["Rent received", "🏘️", []],
  ["Interest & investments", "📈", []],
  ["Gifts received", "🎁", []],
  ["Other income", "💰", []],
];

export const ICON_CHOICES = ["🏢", "🛒", "💡", "🏠", "🚌", "🍛", "💊", "📚", "👕", "🛡️", "🏦", "🪔", "🎁", "🎬", "🐖", "🏷️", "💼", "🧾", "📈", "💰", "🐶", "👶", "✈️", "📱", "🔧", "☕", "🎓", "🚗", "💇"];

export async function createCategoryTree() {
  for (const [kind, tree] of [["EXPENSE", EXPENSE_TREE], ["INCOME", INCOME_TREE]] as const) {
    for (const [i, [name, icon, items]] of tree.entries()) {
      const group = await db.category.create({ data: { name, kind, icon, sortOrder: i } });
      for (const [j, item] of items.entries())
        await db.category.create({ data: { name: item, kind, parentId: group.id, sortOrder: j } });
    }
  }
}

/** Makes sure the family members, a cash wallet each and the category tree exist. Safe to run again. */
export async function ensureDefaults() {
  for (const [i, name] of MEMBERS.entries()) {
    await db.member.upsert({ where: { name }, create: { name, sortOrder: i }, update: { sortOrder: i } });
  }
  if ((await db.category.count()) === 0) await createCategoryTree();
  if ((await db.account.count()) === 0) {
    const members = await db.member.findMany({ where: { name: { in: MEMBERS.filter((n) => !NO_ACCOUNTS.includes(n)) } } });
    for (const m of members) await db.account.create({ data: { name: "Cash", type: "CASH", ownerId: m.id, sortOrder: 0 } });
  }
  if (!(await db.setting.findUnique({ where: { key: "currency" } })))
    await db.setting.create({ data: { key: "currency", value: "LKR" } });
}
