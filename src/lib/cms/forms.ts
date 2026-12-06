import type { CategoryNode, NavigationMenuDto, NavigationNode } from '@shared/types/catalog';

import type { CmsBlock } from './blocks';

/**
 * The enquiry forms a shopper can open right now, and what each is called (Prompt 07, lead
 * decision 6). The backend accepts a `formKey` only when a live surface offers it: an active
 * LEAD_FORM navigation item, a live category's `leadFormKey`, or an active LEAD_FORM_CTA block on
 * a live page (`enquiry.service.ts:25-28`), and since BC-35 the public settings'
 * `checkout.assisted_enquiry_form`. There is no list of forms, so the storefront rebuilds the set
 * from the same surfaces it can read: the menus, the category tree, the home's blocks and the
 * settings. Pure: the proxy (404 for anything else) and the page (its title) both use it.
 */
export interface OfferedForm {
  key: string;
  /** A service category's name, else the menu item's label, else the CTA's headline. */
  title: string;
  /** The CTA's subheadline, when a CTA offers the form. */
  intro: string | null;
}

const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/i;

function categories(nodes: readonly CategoryNode[] | null | undefined, depth = 0): CategoryNode[] {
  if (!nodes || depth > 6) return [];
  return nodes.flatMap((node) =>
    node.isActive ? [node, ...categories(node.children, depth + 1)] : [],
  );
}

function leadItems(
  nodes: readonly NavigationNode[] | null | undefined,
  depth = 0,
): NavigationNode[] {
  if (!nodes || depth > 6) return [];
  return nodes.flatMap((node) => [
    ...(node.type === 'LEAD_FORM' ? [node] : []),
    ...leadItems(node.children, depth + 1),
  ]);
}

/** BC-35: the assisted-order form's title, in the panel's dialog and on its own page. */
export const ASSISTED_FORM_TITLE = 'Complete your order with us';

export function offeredForms(input: {
  menus: readonly (NavigationMenuDto | null)[];
  tree: readonly CategoryNode[];
  blocks: readonly CmsBlock[];
  /** BC-35: `checkout.assisted_enquiry_form`, the form the assisted-order panel offers. */
  assisted?: string | null;
}): Map<string, OfferedForm> {
  const forms = new Map<string, OfferedForm>();
  const offer = (
    key: string | null | undefined,
    title: string | null | undefined,
    intro: string | null,
  ) => {
    const formKey = key?.trim();
    const name = title?.trim();
    if (!formKey || !KEY.test(formKey) || !name) return;
    const known = forms.get(formKey);
    forms.set(
      formKey,
      known ? { ...known, intro: known.intro ?? intro } : { key: formKey, title: name, intro },
    );
  };
  for (const node of categories(input.tree)) offer(node.leadFormKey, node.name, null);
  for (const menu of input.menus) {
    for (const item of leadItems(menu?.items)) offer(item.leadFormKey, item.label, null);
  }
  for (const block of input.blocks) {
    if (block.type === 'LEAD_FORM_CTA') offer(block.formKey, block.headline, block.subheadline);
  }
  offer(input.assisted, ASSISTED_FORM_TITLE, null);
  return forms;
}

/** The menus whose LEAD_FORM items can offer a form (the shell reads the same ones). */
export const FORM_MENUS = [
  'MAIN',
  'TOP_BAR',
  'FOOTER_PRIMARY',
  'FOOTER_SECONDARY',
  'MOBILE',
] as const;
