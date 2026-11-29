/**
 * Priority+ main navigation (DECISIONS D25). Labels never wrap; the items that do not fit move
 * into "More". The row is measured by a few lines of inline script placed right after it, so the
 * decision is made before the first paint and redone on every resize and once the web fonts load:
 * no layout shift, no React state, nothing to hydrate. The script only writes `data-visible` on
 * the list (`suppressHydrationWarning` there); CSS generated for the row's item count does the rest.
 *
 * `data-visible`: absent (no script yet: everything shown, "More" hidden) · `measure` (everything
 * shown, "More" too, never painted) · `all` · `k` (the first k items fit).
 */
export const NAV_FIT_SOURCE = `function(row){
if(!row||!row.parentElement)return;
var nav=row.parentElement;
function fit(){
row.setAttribute('data-visible','measure');
var items=[],more=null,kids=row.children,i;
for(i=0;i<kids.length;i++){if(kids[i].hasAttribute('data-nav-item'))items.push(kids[i]);else if(kids[i].hasAttribute('data-nav-more'))more=kids[i];}
var gap=parseFloat(getComputedStyle(row).columnGap)||0,room=nav.clientWidth,widths=[],total=0;
for(i=0;i<items.length;i++){widths.push(items[i].getBoundingClientRect().width);total+=widths[i]+(i?gap:0);}
if(total<=room){row.setAttribute('data-visible','all');return;}
var reserve=more?more.getBoundingClientRect().width+gap:0,used=0,k=0;
while(k<widths.length&&used+(k?gap:0)+widths[k]+reserve<=room){used+=(k?gap:0)+widths[k];k++;}
row.setAttribute('data-visible',String(k));
}
fit();
if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(nav);else addEventListener('resize',fit);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
}`;

/** The inline script for one row: it runs as the parser reaches it, right after the list. */
export const NAV_FIT_SCRIPT = `(${NAV_FIT_SOURCE})(document.currentScript&&document.currentScript.previousElementSibling);`;

/** The rules for a row of `count` items: hide the items past k, show "More" with exactly those. */
export function navFitCss(count: number): string {
  const row = '[data-nav-row]';
  const states = Array.from({ length: count }, (_, k) => k);
  const rules = [
    '[data-nav-more]{display:none}',
    `${row}:is(${['measure', ...states].map((k) => `[data-visible="${k}"]`).join(',')})>[data-nav-more]{display:block}`,
    ...states.map(
      (k) => `${row}[data-visible="${k}"]>[data-nav-item]:nth-child(n+${k + 1}){display:none}`,
    ),
    ...states
      .filter((k) => k > 0)
      .map(
        (k) =>
          `${row}[data-visible="${k}"] [data-nav-overflow]>li:nth-child(-n+${k}){display:none}`,
      ),
  ];
  return rules.join('');
}
