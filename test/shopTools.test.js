import assert from 'node:assert/strict';
import test from 'node:test';
import { Cart } from '../src/cart.js';
import { APPROVAL, TOOL_DEFINITIONS, shopTools } from '../src/shopTools.js';

const PANTRY = [
  { productId: 'smoked-paprika', quantity: 1 }, { productId: 'chili-crisp', quantity: 1 },
  { productId: 'jasmine-rice', quantity: 1 },
];

async function call(name, args, cart = new Cart()) {
  return JSON.parse(await shopTools(cart).callTool(name, args));
}

test('search matches every word, filters by category and lists all products with no arguments', async () => {
  assert.deepEqual((await call('search_products', { query: 'PAPRIKA smoked' })).map(({ id }) => id), ['smoked-paprika']);
  assert.deepEqual((await call('search_products', { category: 'tools' })).map(({ id }) => id),
    ['spice-grinder', 'clay-mortar']);
  assert.equal((await call('search_products', {})).length, 8);
  assert.deepEqual(await call('search_products', { query: 'umbrella' }), []);
});

test('plan_basket gives the model finished amounts as text and leaves the cart alone', async () => {
  const cart = new Cart();
  const plan = await call('plan_basket', { lines: PANTRY }, cart);
  assert.deepEqual(plan.parcels.map(({ vendor, shipping }) => [vendor, shipping]), [['Harbor Pantry', '$4.50']]);
  assert.deepEqual([plan.items, plan.shipping, plan.total], ['$28.30', '$4.50', '$32.80']);
  assert.equal(plan.savedAgainstCheapestPerItem, '$5.90');
  assert.equal(cart.basket, null);
});

test('fill_cart ignores a price the model sends and uses the shop\'s own', async () => {
  const cart = new Cart();
  let changes = 0;
  cart.addEventListener('change', () => { changes += 1; });
  await call('fill_cart', { lines: PANTRY.map((line) => ({ ...line, price: 1, unitPrice: 1 })), total: 3 }, cart);
  assert.equal(cart.basket.total, 3280);
  assert.equal(changes, 1);
});

test('a refused call throws, and the cart keeps what it held', async () => {
  const cart = new Cart();
  await call('fill_cart', { lines: PANTRY }, cart);
  const before = cart.basket;
  await assert.rejects(call('fill_cart', { lines: [{ productId: 'saffron', quantity: 50 }] }, cart), /most one vendor/);
  await assert.rejects(call('plan_basket', { lines: PANTRY, goal: 'cheapest' }), /lowest_total or fewest_parcels/);
  await assert.rejects(call('delete_shop', {}), /Unknown tool/);
  assert.equal(cart.basket, before);
});

test('the one tool that changes something is the one that always asks', () => {
  const writes = TOOL_DEFINITIONS.filter((tool) => !tool.annotations.readOnlyHint).map((tool) => tool.name);
  assert.deepEqual(writes, ['fill_cart']);
  assert.deepEqual(APPROVAL.rules, [{ tool: 'fill_cart', effect: 'ask' }]);
});
