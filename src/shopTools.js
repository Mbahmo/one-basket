// @ts-check
// The tools the visitor's model may call, as the object AI Connect takes for a page with no MCP server: listTools
// gives the definitions, and callTool runs one call and returns text for the model to read.
//
// The model chooses what to look for, and this file does the arithmetic. fill_cart takes product ids and quantities
// and plans the basket again, so a price the model remembers wrongly, or was talked into, never reaches the cart.

import { CATEGORIES, PRODUCTS, money, vendorById } from './catalog.js';
import { BasketError, MAX_LINES, MAX_QUANTITY, planBasket } from './planBasket.js';

/** @typedef {import('./planBasket.js').Basket} Basket */

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
const GOALS = ['lowest_total', 'fewest_parcels'];

const BASKET_SCHEMA = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_LINES,
      items: {
        type: 'object',
        properties: {
          productId: { type: 'string', description: 'An id that search_products returned' },
          quantity: { type: 'integer', minimum: 1, maximum: MAX_QUANTITY },
        },
        required: ['productId', 'quantity'],
      },
    },
    goal: {
      type: 'string',
      enum: GOALS,
      description: 'lowest_total by default. fewest_parcels when the visitor prefers fewer deliveries to a lower price.',
    },
  },
  required: ['lines'],
};

export const TOOL_DEFINITIONS = [
  {
    name: 'search_products',
    title: 'Search the products',
    description: 'Finds products by words of their name and by category, with every vendor\'s price and stock. '
      + 'With no arguments it lists every product. An empty list means nothing matched.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Words of the product\'s name, such as "paprika"' },
        category: { type: 'string', enum: CATEGORIES },
      },
    },
  },
  {
    name: 'plan_basket',
    title: 'Plan the basket',
    description: 'Splits a basket between vendors and returns the exact cost with each vendor\'s shipping. Call it for '
      + 'every total you state. It changes nothing.',
    annotations: READ_ONLY,
    inputSchema: BASKET_SCHEMA,
  },
  {
    name: 'fill_cart',
    title: 'Fill the cart',
    description: 'Replaces the visitor\'s cart with this basket, at the prices plan_basket gives. It places no order '
      + 'and takes no payment. Call it only when the visitor asks for it.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: BASKET_SCHEMA,
  },
];

// Every call of fill_cart waits for the visitor's Approve, whatever they approved before.
export const APPROVAL = { mode: 'ask', rules: [{ tool: 'fill_cart', effect: 'ask' }] };

/** @param {{ query?: unknown, category?: unknown }} args */
function searchProducts({ query, category }) {
  const words = typeof query === 'string' ? query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  return PRODUCTS
    .filter((product) => !category || product.category === category)
    .filter((product) => words.every((word) => product.name.toLowerCase().includes(word)))
    .map(({ id, name, offers }) => ({
      id,
      name,
      offers: offers.map(({ vendorId, price, stock }) => ({
        vendor: vendorById(vendorId).name, price: money(price), stock,
      })),
    }));
}

/**
 * Money as text, since a model that reads 3490 may well say $3,490.
 * @param {Basket & { itemByItemTotal: number }} basket
 */
function describe(basket) {
  return {
    parcels: basket.parcels.map(({ vendor, items, shipping }) => ({
      vendor,
      items: items.map(({ name, quantity, total }) => ({ name, quantity, total: money(total) })),
      shipping: shipping === 0 ? 'free' : money(shipping),
    })),
    items: money(basket.items),
    shipping: money(basket.shipping),
    total: money(basket.total),
    savedAgainstCheapestPerItem: money(Math.max(0, basket.itemByItemTotal - basket.total)),
  };
}

/** @param {Record<string, unknown>} args */
function planFrom({ lines, goal = 'lowest_total' }) {
  if (!GOALS.includes(/** @type {string} */ (goal))) {
    throw new BasketError(`The goal must be ${GOALS.join(' or ')}.`);
  }
  return planBasket(
    /** @type {import('./planBasket.js').Line[]} */ (lines),
    /** @type {import('./planBasket.js').Goal} */ (goal),
  );
}

/** @param {import('./cart.js').Cart} cart */
export function shopTools(cart) {
  return {
    async listTools() {
      return TOOL_DEFINITIONS;
    },

    /**
     * AI Connect gives the model the message of an error thrown here as a tool error, so the model can correct itself.
     * @param {string} name
     * @param {Record<string, unknown>} args
     */
    async callTool(name, args) {
      switch (name) {
        case 'search_products':
          return JSON.stringify(searchProducts(args));
        case 'plan_basket':
          return JSON.stringify(describe(planFrom(args)));
        case 'fill_cart': {
          const basket = planFrom(args);
          cart.fill(basket);
          return JSON.stringify({ cart: 'filled', ...describe(basket) });
        }
        default:
          throw new Error(`Unknown tool ${name}`);
      }
    },
  };
}

