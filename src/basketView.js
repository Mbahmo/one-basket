// @ts-check
// Draws a basket as the page's own HTML: under an answer in the chat, and in the cart. Everything is written with
// textContent, so a product name can never become markup.

import { money } from './catalog.js';

/** @typedef {import('./planBasket.js').Basket} Basket */

/**
 * @param {string} tag
 * @param {string} className
 * @param {...(Node | string)} children
 */
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  node.append(...children);
  return node;
}

/** @param {string} label @param {string} amount @param {string} [className] */
const row = (label, amount, className = '') => (
  el('div', `row ${className}`.trim(), el('span', '', label), el('span', 'amount', amount))
);

/** @param {Basket} basket */
export function basketView(basket) {
  const parcels = basket.parcels.map((parcel) => el('section', 'parcel',
    el('h3', '', parcel.vendor),
    ...parcel.items.map(({ name, quantity, total }) => row(`${quantity} × ${name}`, money(total))),
    row('Shipping', parcel.shipping === 0 ? 'Free' : money(parcel.shipping), 'quiet')));
  const deliveries = basket.parcels.length === 1 ? '1 delivery' : `${basket.parcels.length} deliveries`;
  return el('div', 'basket', ...parcels, row(`Total, ${deliveries}`, money(basket.total), 'total'));
}
