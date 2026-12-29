// @ts-check
// The page's cart. It holds one planned basket at a time and tells the page when that changes.

/** @typedef {import('./planBasket.js').Basket} Basket */

export class Cart extends EventTarget {
  /** @type {Basket | null} */
  basket = null;

  /** @param {Basket} basket */
  fill(basket) {
    this.basket = basket;
    this.dispatchEvent(new Event('change'));
  }

  empty() {
    this.basket = null;
    this.dispatchEvent(new Event('change'));
  }
}
