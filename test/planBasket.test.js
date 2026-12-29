import assert from 'node:assert/strict';
import test from 'node:test';
import { BasketError, planBasket } from '../src/planBasket.js';

const VENDORS = [
  { id: 'a', name: 'A', shipping: 500, freeFrom: 2000 },
  { id: 'b', name: 'B', shipping: 400, freeFrom: null },
];
const offers = (a, b, stock = 10) => [{ vendorId: 'a', price: a, stock }, { vendorId: 'b', price: b, stock }];
const market = (products) => ({ vendors: VENDORS, products });
const vendorsOf = (basket) => basket.parcels.map((parcel) => parcel.vendorId);

test('one delivery wins when a second shipping fee costs more than the lower prices save', () => {
  const plan = planBasket([{ productId: 'x', quantity: 1 }, { productId: 'y', quantity: 1 }], 'lowest_total', market([
    { id: 'x', name: 'X', category: 'c', offers: offers(700, 600) },
    { id: 'y', name: 'Y', category: 'c', offers: offers(600, 700) },
  ]));
  assert.deepEqual(vendorsOf(plan), ['b']);
  assert.equal(plan.total, 600 + 700 + 400);
  assert.equal(plan.itemByItemTotal, 600 + 600 + 500 + 400);
});

test('a dearer offer wins when it lifts the parcel to free shipping', () => {
  const plan = planBasket([{ productId: 'x', quantity: 1 }, { productId: 'y', quantity: 1 }], 'lowest_total', market([
    { id: 'x', name: 'X', category: 'c', offers: offers(1500, 1500) },
    { id: 'y', name: 'Y', category: 'c', offers: offers(500, 450) },
  ]));
  assert.deepEqual(vendorsOf(plan), ['a']);
  assert.equal(plan.shipping, 0, 'a subtotal of exactly the threshold ships free');
  assert.equal(plan.total, 2000);
});

test('fewest_parcels pays more for one delivery, and lowest_total splits the same basket', () => {
  const lines = [{ productId: 'x', quantity: 1 }, { productId: 'y', quantity: 1 }];
  const shop = market([
    { id: 'x', name: 'X', category: 'c', offers: offers(2000, 4000) },
    { id: 'y', name: 'Y', category: 'c', offers: offers(3000, 900) },
  ]);
  const cheap = planBasket(lines, 'lowest_total', shop);
  assert.deepEqual([cheap.parcels.length, cheap.total], [2, 2000 + 900 + 400]);
  const few = planBasket(lines, 'fewest_parcels', shop);
  assert.deepEqual([few.parcels.length, few.total], [1, 5000]);
});

test('an offer without the stock for the whole quantity is left out', () => {
  const shop = market([{ id: 'x', name: 'X', category: 'c', offers: [
    { vendorId: 'a', price: 100, stock: 2 }, { vendorId: 'b', price: 900, stock: 5 },
  ] }]);
  assert.deepEqual(vendorsOf(planBasket([{ productId: 'x', quantity: 2 }], 'lowest_total', shop)), ['a']);
  assert.deepEqual(vendorsOf(planBasket([{ productId: 'x', quantity: 3 }], 'lowest_total', shop)), ['b']);
  assert.throws(() => planBasket([{ productId: 'x', quantity: 6 }], 'lowest_total', shop), /most one vendor has is 5/);
});

test('two lines of one product count together against the stock', () => {
  const shop = market([{ id: 'x', name: 'X', category: 'c', offers: [{ vendorId: 'b', price: 100, stock: 3 }] }]);
  const twice = (quantity) => [{ productId: 'x', quantity }, { productId: 'x', quantity }];
  assert.equal(planBasket(twice(1), 'lowest_total', shop).parcels[0].items[0].quantity, 2);
  assert.throws(() => planBasket(twice(2), 'lowest_total', shop), BasketError);
});

test('arguments a model may get wrong are refused with a message it can act on', () => {
  for (const lines of [undefined, [], 'saffron']) {
    assert.throws(() => planBasket(lines), /basket is empty/);
  }
  assert.throws(() => planBasket([null]), /No product has the id/);
  assert.throws(() => planBasket([{ productId: 'Saffron', quantity: 1 }]), /Search the products/);
  for (const quantity of [0, -1, 1.5, '2', NaN, 100]) {
    assert.throws(() => planBasket([{ productId: 'saffron', quantity }]), /whole number from 1 to 99/);
  }
  assert.throws(() => planBasket([{ productId: 'coconut-sugar', quantity: 28 }]), /most one vendor has is 27/);
});

// Two simple shoppers the plan must never lose to: one buys each product where it is cheapest, the other buys
// everything from one vendor.
test('on random markets, the plan never costs more than either simple way to shop', () => {
  let seed = 7;
  const random = (max) => {
    seed = (seed * 48271) % 2147483647;
    return seed % max;
  };
  for (let round = 0; round < 300; round += 1) {
    const vendors = ['a', 'b', 'c'].map((id) => ({
      id, name: id, shipping: 100 + random(900), freeFrom: random(2) ? 1000 + random(4000) : null,
    }));
    const products = ['p', 'q', 'r', 's'].map((id) => ({
      id, name: id, category: 'c', offers: vendors.map((vendor) => ({
        vendorId: vendor.id, price: 100 + random(2500), stock: 9,
      })),
    }));
    const lines = products.map(({ id }) => ({ productId: id, quantity: 1 + random(3) }));
    const plan = planBasket(lines, 'lowest_total', { products, vendors });
    assert.equal(plan.total, plan.parcels.reduce((sum, parcel) => sum + parcel.subtotal + parcel.shipping, 0));
    assert.ok(plan.total <= plan.itemByItemTotal);
    for (const { id, shipping, freeFrom } of vendors) {
      const subtotal = lines.reduce((sum, { productId, quantity }) => sum + quantity
        * products.find((each) => each.id === productId).offers.find((offer) => offer.vendorId === id).price, 0);
      const alone = subtotal + (freeFrom !== null && subtotal >= freeFrom ? 0 : shipping);
      assert.ok(plan.total <= alone, `round ${round}: everything from ${id} costs ${alone}, the plan ${plan.total}`);
    }
  }
});
