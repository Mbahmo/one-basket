// @ts-check
// The marketplace's data: vendors with their own shipping rules, and the offers each one lists. All of it is made up.
// Every amount is in cents, so no total ever goes through floating point money.

/**
 * @typedef {{ id: string, name: string, shipping: number, freeFrom: number | null }} Vendor
 *   `shipping` is one flat fee per order. `freeFrom` is the subtotal that makes it free, or null for never.
 * @typedef {{ vendorId: string, price: number, stock: number }} Offer
 * @typedef {{ id: string, name: string, category: string, offers: Offer[] }} Product
 */

/** @type {Vendor[]} */
export const VENDORS = [
  { id: 'ember', name: 'Ember & Clove', shipping: 600, freeFrom: 3500 },
  { id: 'harbor', name: 'Harbor Pantry', shipping: 450, freeFrom: null },
  { id: 'juniper', name: 'Juniper Lane', shipping: 700, freeFrom: 5000 },
];

/** @type {Product[]} */
export const PRODUCTS = [
  { id: 'smoked-paprika', name: 'Smoked paprika, 100 g', category: 'spices', offers: [
    { vendorId: 'ember', price: 850, stock: 40 }, { vendorId: 'harbor', price: 690, stock: 12 },
  ] },
  { id: 'saffron', name: 'Saffron threads, 1 g', category: 'spices', offers: [
    { vendorId: 'ember', price: 1450, stock: 9 }, { vendorId: 'juniper', price: 1290, stock: 3 },
  ] },
  { id: 'chili-crisp', name: 'Chili crisp, 210 g', category: 'sauces', offers: [
    { vendorId: 'ember', price: 1200, stock: 25 }, { vendorId: 'harbor', price: 1150, stock: 18 },
    { vendorId: 'juniper', price: 1090, stock: 30 },
  ] },
  { id: 'fish-sauce', name: 'Fish sauce, 250 ml', category: 'sauces', offers: [
    { vendorId: 'harbor', price: 780, stock: 22 }, { vendorId: 'juniper', price: 820, stock: 14 },
  ] },
  { id: 'jasmine-rice', name: 'Jasmine rice, 2 kg', category: 'staples', offers: [
    { vendorId: 'harbor', price: 990, stock: 50 }, { vendorId: 'juniper', price: 940, stock: 16 },
  ] },
  { id: 'coconut-sugar', name: 'Coconut sugar, 500 g', category: 'staples', offers: [
    { vendorId: 'ember', price: 760, stock: 0 }, { vendorId: 'juniper', price: 720, stock: 27 },
  ] },
  { id: 'spice-grinder', name: 'Hand spice grinder', category: 'tools', offers: [
    { vendorId: 'ember', price: 2900, stock: 7 }, { vendorId: 'juniper', price: 2750, stock: 5 },
  ] },
  { id: 'clay-mortar', name: 'Clay mortar and pestle', category: 'tools', offers: [
    { vendorId: 'harbor', price: 2400, stock: 4 }, { vendorId: 'juniper', price: 2600, stock: 8 },
  ] },
];

export const CATEGORIES = [...new Set(PRODUCTS.map((product) => product.category))].sort();

/** @param {string} id */
export function vendorById(id) {
  const vendor = VENDORS.find((each) => each.id === id);
  if (!vendor) {
    throw new Error(`Unknown vendor ${id}`);
  }
  return vendor;
}

/** @param {number} cents */
export const money = (cents) => `$${(cents / 100).toFixed(2)}`;
