# One Basket

A marketplace page whose AI chat plans one basket across several vendors, shipping included. Answers run on the visitor's own AI account through [AI Connect](https://github.com/tensorpass/aiconnect).

The cheapest offer for each product is often not the cheapest basket, because every vendor adds its own shipping. Smoked paprika, chili crisp and jasmine rice cost $38.70 when each is bought at its lowest price. One Basket finds the same three for $32.80.

## How it works

The AI decides what to look for, and the page's code does the arithmetic.

- `search_products` finds products with each vendor's price and stock.
- `plan_basket` splits a basket for the lowest total or the fewest deliveries. It checks every split, for up to 8 different products.
- `fill_cart` fills the cart after the visitor approves. It takes only products and quantities and prices them again, so the AI can never set a price.

## Run it

No install and no build step. Serve the folder, then open http://localhost:8080 in a browser with AI Wallet, or sign in with OpenRouter in the chat:

```bash
python3 -m http.server 8080
```

`npm test` runs the tests on Node.js 22 or later.

## Limits

- The vendors, products and prices are made up, and the cart lives in the page. A real shop would plan on its server and check stock again at checkout.
- The approval card shows the basket as raw data. The Web Component has no way to draw it yet ([issue 1616](https://github.com/tensorpass/aiconnect/issues/1616)).

By Anthony Lee. The code was written with Claude, an AI assistant.
