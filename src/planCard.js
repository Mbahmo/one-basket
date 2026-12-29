// @ts-check
// The card under an answer that planned a basket. The page prices the call's own arguments again and draws that, so
// the card is right even when the model's sentence above it is not.

import { basketView } from './basketView.js';
import { planBasket } from './planBasket.js';

/** @typedef {{ call: { name: string, arguments: Record<string, any> }, result: string | null }} ToolActivity */

/** @param {ToolActivity} activity */
function planned({ call, result }) {
  if (call.name !== 'plan_basket' || !result) {
    return null;
  }
  try {
    return planBasket(call.arguments.lines, call.arguments.goal);
  } catch {
    // The tool refused these arguments too, and the model read why.
    return null;
  }
}

/** @param {{ tools: ToolActivity[] }} turn */
export function planCard(turn) {
  // A model may plan twice, such as once per goal. The last plan is the one its answer ends on.
  const basket = turn.tools.map(planned).filter((each) => each !== null).at(-1);
  return basket ? basketView(basket) : null;
}
