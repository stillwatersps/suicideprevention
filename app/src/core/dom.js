// The two lookups every screen uses, once for all of them: the first match, and a list of every match.
export const $ = (sel, scope) => (scope || document).querySelector(sel);
export const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
