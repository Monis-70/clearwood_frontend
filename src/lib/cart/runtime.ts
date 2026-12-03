import type { CartDto } from '@shared/types/cart';

import { browserRequest } from '@/lib/api/browser';
import { cartRoutes } from '@/lib/api/endpoints';
import { CART_HINT, setCount } from '@/lib/shopper-hints';

import { outcomeOf, planCartAction, planWishlistAction, problemOf, type Fields } from './actions';
import { describeChanges, isCartDto, toCartView, type CartView } from './model';
import { DONE_WORDS, PROBLEM_WORDS, problemWords } from './words';

/**
 * Prompt 09 A4 (the browser side of the actions), downloaded on the first action so `/cart` and
 * `/wishlist` stay light: the same plans as the no-JavaScript forms (`actions.ts`), through the
 * same-origin `/api/v1` (the `cw_cart` cookie stays first-party). A cart write names the version
 * this island holds (`If-Match`, BC-24): when another tab moved first the API answers 409, the
 * cart is read again and what changed is said (D51).
 */
export interface ActionResult {
  /** The cart as it is now, or null when it could not be read. */
  view: CartView | null;
  message: string;
  tone: 'done' | 'problem';
}

async function freshView(): Promise<CartView> {
  const view = toCartView((await browserRequest<CartDto>(cartRoutes.get)).data);
  setCount(CART_HINT, view.quantityTotal);
  return view;
}

export async function runCartAction(
  action: string,
  fields: Fields,
  current: CartView,
): Promise<ActionResult> {
  const plan = planCartAction(action, { ...fields, version: String(current.version) });
  if ('problem' in plan) {
    return {
      view: null,
      message: problemWords(plan.problem) ?? PROBLEM_WORDS.invalid,
      tone: 'problem',
    };
  }
  try {
    const { data } = await browserRequest<unknown>(plan.def, {
      params: plan.params,
      query: plan.query,
      body: plan.body,
      ifMatch: plan.ifMatch,
    });
    // `validate` answers a report, not a cart: read the cart it changed.
    const view = isCartDto(data) ? toCartView(data) : await freshView();
    setCount(CART_HINT, view.quantityTotal);
    const outcome = outcomeOf(plan, data);
    return 'done' in outcome
      ? { view, message: DONE_WORDS[outcome.done], tone: 'done' }
      : { view, message: problemWords(outcome.problem) ?? PROBLEM_WORDS.failed, tone: 'problem' };
  } catch (error) {
    const problem = problemOf(error);
    if (problem === 'conflict' || problem === 'not-found') {
      try {
        const view = await freshView();
        return {
          view,
          message:
            problem === 'conflict' ? describeChanges(current, view) : PROBLEM_WORDS['not-found'],
          tone: 'problem',
        };
      } catch {
        // Fall through: say what went wrong with the action itself.
      }
    }
    return { view: null, message: problemWords(problem) ?? PROBLEM_WORDS.failed, tone: 'problem' };
  }
}

/** A wishlist action; the page then renders the lists again from the server (`router.refresh`). */
export async function runWishlistAction(
  action: string,
  fields: Fields,
): Promise<{ message: string; tone: 'done' | 'problem' }> {
  const plan = planWishlistAction(action, fields);
  if ('problem' in plan) {
    return { message: problemWords(plan.problem) ?? PROBLEM_WORDS.invalid, tone: 'problem' };
  }
  try {
    const { data } = await browserRequest<{ cart?: CartDto }>(plan.def, {
      params: plan.params,
      body: plan.body,
    });
    if (data && isCartDto(data.cart)) setCount(CART_HINT, data.cart.quantityTotal);
    return { message: DONE_WORDS[plan.done], tone: 'done' };
  } catch (error) {
    return { message: problemWords(problemOf(error)) ?? PROBLEM_WORDS.failed, tone: 'problem' };
  }
}
