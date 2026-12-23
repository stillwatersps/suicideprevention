// Phone numbers. A number is shown as the person typed it; every address the app makes for a call or a message comes
// from here, so that what is dialled is never a different number. Pure: nothing here calls or sends.
// The rule: every digit typed is dialled, unless there is a clear sign that the rest isn't part of the number.
import { seenAs, plainDigits, unforced } from './reminder-words.js';

const digits = (text) => text.replace(/\D/g, '');
// The short numbers of the crisis services in notes/SAFETY.md. Words after one are a note ("741741 HOME"), not digits.
const SHORT = ['988', '911', '741741', '838255', '678678', '839863', '88788'];
// The letters on a phone's keys, a to z: 1-800-799-SAFE.
const keyed = (text) => digits(text.replace(/[a-z]/g, (c) => '22233344455566677778889999'[c.charCodeAt(0) - 97]));

// As a phone reads it: plain digits, small letters, and nothing in front, nor a code that hides who calls (*67, #31#): joined
// to the number for a message, its digits would make it another one. The 0 in "+44 (0)20" and "+55 (0xx11)" is only for
// calls inside the country, so it goes; not in Italy, San Marino and the Vatican, where the 0 is always dialled.
const read = (phone) => plainDigits(String(phone === null || phone === undefined ? '' : phone).normalize('NFKD')).toLowerCase().replace(/^[^\d+*#]+/, '')
  .replace(/^(\*(67|82)|[*#]31#)[^\d+*#]*(?=[\d+])/, '')
  .replace(/^((?:\+|00|011)[\s.)\p{Pd}]*(?!39|37[89])\d{1,3}[\s.)/\p{Pd}]*)(?:[([]\s*0\s*[)\]]|[([]?\s*0\s*xx(?=\s*\d))/u, '$1');

// What only spaces a number out. Any other mark may mean something.
const SPACING = '\\s.)\\]\\p{Pd}\\p{M}\\p{Cf}';
const spacing = new RegExp('[' + SPACING + ']', 'u');
const pastSpacing = new RegExp('[^\\d' + SPACING + ']', 'u');
// Whether the number, `out` so far, has ended at place `i`. `least` is how many digits a whole number has: with its country code
// more, so that "+49 35201/12345" isn't taken for two. A slash or a bracket alone is often just how a number is written.
function endsAt(text, i, out, least) {
  const c = text[i];
  const n = digits(out).length;
  const plain = spacing.test(c);
  if (/[;*#]/.test(c) || (c === ',' && (/^,\s*,/.test(text.slice(i)) || digits(text).length < 7))) return true; // a pause, or an extension
  if (!plain && c !== '(' && SHORT.slice(2).includes(out)) return true; // "741741 & ..."
  const rest = text.slice(i + 1).split(plain ? pastSpacing : /[\p{L};#,]/u)[0];
  const after = digits(rest).length;
  if (after > 6 && (n >= least || (n > 9 && n + after > 18))) return true; // a second whole number: no one number is this long
  if (n < least || !after || plain) return false;
  if (/[([]/.test(c)) return /^\s*\d+\D*$/.test(rest); // "555-0100 (204)", and nothing after it
  if (/[&=+|:]/.test(c) || (c === ',' && !text.slice(0, i).includes(','))) return true; // "555-0100,204", but not "01,23,45,67,89"
  return n >= Math.max(10, least + 1); // "030 1234567/68": two numbers that end differently
}

// What goes after "tel:" for a number as typed. Letters are digits only where the number isn't whole without them.
export function dialable(phone) {
  const text = read(phone);
  // 988 or 911 with a note, a choice from its menu, or a second whole number after it: "988 / 1-555-010-0100". With fewer
  // digits it is another number: "911 234" is six long.
  const service = /^(988|911)(?!\d)(\D*$|\D*[\p{L},;]|\D*\d\D*$|(?:\D*\d){10})/u.exec(text);
  if (service) return service[1];
  const star = /^[*#]/.test(text);
  const least = text[0] === '+' ? 10 : /^00/.test(text) ? 12 : /^011(?!\))/.test(text) ? 13 : text[0] === '1' ? 8 : 7;
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const n = digits(out).length;
    if (/\d/.test(c) || (c === '+' && !i) || (/[*#]/.test(c) && (star || (n < 7 && !SHORT.includes(out))))) out += c;
    else if (n > 2 && /\p{L}/u.test(c)) return spelled(text, i, out) || out;
    else if (n > 2 && endsAt(text, i, out, least)) return out;
  }
  return out;
}
// The number with the letters from `i` on as digits, or nothing where they are a note or an extension.
function spelled(text, i, out) {
  const one = /^\+?1/.test(text); // a U.S. number with its 1 in front
  const before = text.slice(0, i);
  const all = digits(out) + keyed(/^[a-z\d\s.\p{Pd}]*/u.exec(text.slice(i))[0]);
  const length = one ? 11 : all.length === 7 ? 7 : 10;
  if (digits(out).length > (one ? 7 : 6) || all.length < length || /^[*#]/.test(text) || SHORT.includes(digits(out)) || /^(x|ext\w*|anexo|int\w*)[^a-z\d]*\d/.test(text.slice(i))) return '';
  return one || /^8(00|33|44|55|66|77|88)/.test(out) || (/^\d{3}(\D|$)/.test(before) && /[\d).\p{Pd}]$/u.test(before)) ? (out[0] === '+' ? '+' : '') + all.slice(0, length) : '';
}
// The same, for a call or a message, or nothing where it isn't a number: too little is left, or it is a code for the phone
// itself ("*21*..."). Then there is no button.
export const callable = (phone) => { const to = dialable(phone); return digits(to).length > 2 && !/[*#]/.test(to) ? to : ''; };
// Whether two numbers, as typed, are the same one. An extension or letters make it another.
const bare = (phone) => plainDigits(phone).toLowerCase().replace(/[^\p{L}\d]/gu, '');
export const samePhone = (a, b) => bare(a) === bare(b);

// A person's name and number as they come in (from the phone's contacts, a file, or what was saved): nothing in them that
// can't be seen and changes the order they are drawn in. A line break is a space, or two numbers would become one.
export const tidyPerson = (name, phone) => ({ name: unforced(name), phone: String(phone).replace(/[\t\n\v\f\r\x85]+/g, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '') });

// 988 and 911 as an eye finds them in a name, however they are spaced.
const HELD = /(^|\D)9((?:[^\p{L}\d]*8){2}|[8b]{2}|(?:[^\p{L}\d]+[8b]){2}(?!\p{L})|(?:[^\p{L}\d]*1){2}|[1il|]{2}|(?:[^\p{L}\d]+[1il]){2}(?!\p{L}))(?!\d)/gu;
const held = (seen) => Array.from(seen.matchAll(HELD), (found) => (/[8b]/.test(found[2]) ? '988' : '911'));
// Digits of other alphabets that are drawn like our 9 and 8 and mean another number.
const DRAWN = { '\u09ed': 9, '\u0a67': 9, '\u0b68': 9, '\u0d6d': 9, '\u09ea': 8, '\u0a6a': 8 };
// What is written from right to left, or a mark that makes it so: beside it, "8 8 9" is drawn "9 8 8".
const TURNS = /[\u0590-\u08ff\u200e\u200f\u202a-\u202e\u2066-\u2069\ufb1d-\ufdff\ufe70-\ufefc\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
export const turns = (text) => TURNS.test(text);

// What a button for one of the person's own people calls them. Where the name holds 988 or 911 and the number is
// another one, it is the number itself, so that no button says "Call 988" and calls someone else.
export function calledBy(name, phone) {
  const to = dialable(phone);
  const seen = [seenAs(name), seenAs(String(name).replace(/[\u09ed\u0a67\u0b68\u0d6d\u09ea\u0a6a]/g, (c) => DRAWN[c]))];
  const turned = TURNS.test(name) ? seen.map((one) => one.split(/([a-z\d|]+)/).reverse().join('')) : [];
  const other = seen.concat(turned).some((one) => held(one).some((service) => service !== to));
  // A number in the place of a name, among letters or marks that turn it round, is drawn as another one.
  return other || (turned.length && digits(seen[0]).length > 6) ? to : unforced(name);
}
