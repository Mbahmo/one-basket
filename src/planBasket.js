// @ts-check
// Splits a basket between vendors. The cheapest offer for each product is often not the cheapest basket: every vendor
// adds its own shipping fee, and some drop it above a subtotal. So the planner prices whole baskets, not products.
//
// It tries every way to assign each line to one vendor that can fill it, and keeps the best. That is exact and easy
// to check, and MAX_LINES bounds the work: 8 lines with 3 vendors each are 6,561 baskets.

import { PRODUCTS, VENDORS } from './catalog.js';

export const MAX_LINES = 8;
export const MAX_QUANTITY = 99;

/**
 * @typedef {import('./catalog.js').Vendor} Vendor
 * @typedef {import('./catalog.js').Product} Product
 * @typedef {{ productId: string, quantity: number }} Line
 * @typedef {{ productId: string, name: string, quantity: number, unitPrice: number, total: number }} ParcelItem
 * @typedef {{ vendorId: string, vendor: string, items: ParcelItem[], subtotal: number, shipping: number }} Parcel
 * @typedef {{ parcels: Parcel[], items: number, shipping: number, total: number }} Basket
 * @typedef {'lowest_total' | 'fewest_parcels'} Goal
 */

/** An error whose message is written for the model, which can correct its call from it. */
export class BasketError extends Error {}

/**
 * @param {Line[]} lines
 * @param {Product[]} products
 * @returns {{ product: Product, quantity: number }[]}
 */
function readLines(lines, products) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new BasketError('The basket is empty. Send at least one product with a quantity.');
  }
  /** @type {Map<Product, number>} */
  const wanted = new Map();
  for (const line of lines) {
    const { productId, quantity } = line ?? {};
    const product = products.find((each) => each.id === productId);
    if (!product) {
      throw new BasketError(`No product has the id "${productId}". Search the products for the right id.`);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BasketError(`The quantity of "${productId}" must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }
    // Two lines of one product are one line, so together they cannot pass the stock.
    const sum = (wanted.get(product) ?? 0) + quantity;
    if (sum > MAX_QUANTITY) {
      throw new BasketError(`The quantity of "${productId}" must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }
    wanted.set(product, sum);
  }
  if (wanted.size > MAX_LINES) {
    throw new BasketError(`A basket holds at most ${MAX_LINES} different products.`);
  }
  return [...wanted].map(([product, quantity]) => ({ product, quantity }));
}

/**
 * Groups one assignment into parcels and adds each vendor's shipping.
 * @param {ParcelItem[]} items
 * @param {string[]} vendorIds the vendor of the item at the same index
 * @param {Vendor[]} vendors
 * @returns {Basket}
 */
function priceBasket(items, vendorIds, vendors) {
  const parcels = vendors.filter(({ id }) => vendorIds.includes(id)).map((vendor) => {
    const own = items.filter((_, index) => vendorIds[index] === vendor.id);
    const subtotal = own.reduce((sum, item) => sum + item.total, 0);
    const free = vendor.freeFrom !== null && subtotal >= vendor.freeFrom;
    return { vendorId: vendor.id, vendor: vendor.name, items: own, subtotal, shipping: free ? 0 : vendor.shipping };
  });
  const itemsTotal = parcels.reduce((sum, parcel) => sum + parcel.subtotal, 0);
  const shipping = parcels.reduce((sum, parcel) => sum + parcel.shipping, 0);
  return { parcels, items: itemsTotal, shipping, total: itemsTotal + shipping };
}

/**
 * Whether `a` beats `b`. The other measure settles a tie, so the answer never depends on the catalog's order alone.
 * @param {Basket} a
 * @param {Basket} b
 * @param {Goal} goal
 */
function better(a, b, goal) {
  const price = a.total - b.total;
  const parcels = a.parcels.length - b.parcels.length;
  return (goal === 'fewest_parcels' ? parcels || price : price || parcels) < 0;
}

/**
 * The best basket for the goal, and what buying each product at its own lowest price would have cost.
 * @param {Line[]} lines
 * @param {Goal} [goal]
 * @param {{ products?: Product[], vendors?: Vendor[] }} [market]
 * @returns {Basket & { goal: Goal, itemByItemTotal: number }}
 */
export function planBasket(lines, goal = 'lowest_total', { products = PRODUCTS, vendors = VENDORS } = {}) {
  const choices = readLines(lines, products).map(({ product, quantity }) => {
    const offers = product.offers.filter((offer) => offer.stock >= quantity);
    if (offers.length === 0) {
      const most = Math.max(0, ...product.offers.map((offer) => offer.stock));
      throw new BasketError(most === 0
        ? `"${product.id}" is out of stock at every vendor.`
        : `No single vendor has ${quantity} of "${product.id}". The most one vendor has is ${most}.`);
    }
    return offers.map(({ vendorId, price }) => ({
      vendorId,
      item: { productId: product.id, name: product.name, quantity, unitPrice: price, total: price * quantity },
    }));
  });

  /** @type {Basket | null} */
  let best = null;
  /** @param {{ vendorId: string, item: ParcelItem }[]} picked */
  const visit = (picked) => {
    if (picked.length < choices.length) {
      for (const choice of choices[picked.length]) {
        visit([...picked, choice]);
      }
      return;
    }
    const basket = priceBasket(picked.map(({ item }) => item), picked.map(({ vendorId }) => vendorId), vendors);
    if (!best || better(basket, best, goal)) {
      best = basket;
    }
  };
  visit([]);

  const cheapest = choices.map((offers) => offers.reduce((a, b) => (b.item.total < a.item.total ? b : a)));
  const itemByItem = priceBasket(cheapest.map(({ item }) => item), cheapest.map(({ vendorId }) => vendorId), vendors);
  return { .../** @type {Basket} */ (/** @type {unknown} */ (best)), goal, itemByItemTotal: itemByItem.total };
}
