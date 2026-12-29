// @ts-check
// Wires the page: the product list, the cart, and the chat's tools, approval and cards. The chat element takes these
// properties whether AI Connect's script has loaded yet or not.

import { basketView } from './basketView.js';
import { Cart } from './cart.js';
import { PRODUCTS, money, vendorById } from './catalog.js';
import { planCard } from './planCard.js';
import { APPROVAL, shopTools } from './shopTools.js';

/** @param {string} selector */
function find(selector) {
  const node = document.querySelector(selector);
  if (!node) {
    throw new Error(`The page has no ${selector}`);
  }
  return node;
}

for (const { name, offers } of PRODUCTS) {
  const item = document.createElement('li');
  const title = document.createElement('strong');
  title.textContent = name;
  const prices = document.createElement('span');
  prices.textContent = offers
    .map(({ vendorId, price, stock }) => `${vendorById(vendorId).name} ${stock ? money(price) : 'sold out'}`)
    .join(' · ');
  item.append(title, prices);
  find('#products').append(item);
}

const cart = new Cart();
const cartBody = find('#cart-body');
const emptyButton = /** @type {HTMLButtonElement} */ (find('#empty-cart'));

function drawCart() {
  cartBody.replaceChildren(cart.basket ? basketView(cart.basket) : 'Your cart is empty.');
  emptyButton.hidden = !cart.basket;
}

cart.addEventListener('change', drawCart);
emptyButton.addEventListener('click', () => cart.empty());
drawCart();

Object.assign(find('aiconnect-chat'), {
  tools: shopTools(cart),
  approval: APPROVAL,
  renderToolResults: planCard,
});
