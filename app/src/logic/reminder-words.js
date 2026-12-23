// A reminder in the person's own words. A reminder shows on the lock screen, so the app's rule
// holds for these words too: nothing about mood, crisis, or getting help. Pure rules, no browser.
// A draft: no licensed reviewer has seen the list below.

// A reminder may not contain any of these, in English or Spanish, matched without accents or
// capitals. PARTS match anywhere in the line (so "skill" and "pillow" are refused too: the list
// errs on the side of refusing). WORDS match only as whole words ("cut", not "cute").
const PARTS = ['suicid', 'kill', 'dying', 'death', 'crisis', 'self-harm', 'self harm', 'selfharm', 'mood', 'feel', 'depress', 'anxi', 'panic', 'therap', 'counsel', 'psych', 'medic',
  'pill', 'mental', 'safety plan', 'hotline', 'lifeline', 'tidelight',
  'matar', 'morir', 'muert', 'autolesi', 'cortar', 'animo', 'sentir', 'siento', 'triste', 'depres', 'ansie', 'panico', 'terap', 'psic', 'pastilla', 'plan de seguridad'];
const WORDS = ['die', 'dead', 'cut', 'sad', 'hurt', 'harm', 'meds', '988', '911', 'dano'];

// Characters that can't be seen. Those that hold an emoji together stay in what is kept.
const HIDDEN = /[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;
const HIDDEN_BUT_EMOJI = /(\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f\u200d\u{e0020}-\u{e007f}]*)|[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;
// Letters of other alphabets, and a few of ours, that look like a plain one: each is followed by the one it looks like.
const ALIKE = Object.fromEntries('аaвbсcԁdеeһhнhіiјjкkӏlмmпnоoрpԛqгrѕsтtцuүuуyѵvԝwхxαaβbδdεeΗhηnιiκkΜmμuΝnνvοoρpςsτtΥyυuχxωwıiɩiɨiɪiɑaɛeɡgłløođdħhŧtʉu'.match(/../g).map((two) => two.split('')));
// Letters in a box or a circle, and the pairs that make a flag. Digits in a circle that aren't already plain ones (1 to 10, and 11 to 20).
const boxed = (c) => {
  const at = c.codePointAt(0);
  if (at >= 0x1f1e6 && at <= 0x1f1ff) return String.fromCharCode(at - 0x1f1e6 + 97);
  if (at >= 0x1f150 && at <= 0x1f189) return String.fromCharCode(((at - 0x1f150) % 32) + 97);
  if (at >= 0x2776 && at <= 0x2793) return String(((at - 0x2776) % 10) + 1);
  return at >= 0x24eb && at <= 0x24fe ? String(at < 0x24f5 ? at - 0x24eb + 11 : at - 0x24f5 + 1) : c;
};
// Digits of any alphabet as 0 to 9. In each alphabet the ten stand in a row, from zero.
export const plainDigits = (text) => String(text).replace(/(?![0-9])\p{Nd}/gu, (c) => {
  const at = c.codePointAt(0);
  let first = at;
  while (/\p{Nd}/u.test(String.fromCodePoint(first - 1))) first -= 1;
  return String((at - first) % 10);
});
// A name or a number without the marks that force the direction of what follows: with them, "889" is drawn as "988". Names in
// Arabic or Hebrew don't need them: their direction comes from the letters.
export const unforced = (text) => String(text).replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
// The words as an eye takes them: plain small letters, no accents, nothing hidden. For checking only, never kept or shown.
export const seenAs = (text) => plainDigits(String(text).replace(HIDDEN, '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\0-\x7f]/gu, (c) => ALIKE[c] || ALIKE[c.toLowerCase()] || boxed(c))).toLowerCase();
// A word in more than one alphabet is made to look like another word.
const ALPHABETS = ['Latin', 'Greek', 'Cyrillic', 'Armenian', 'Cherokee', 'Coptic', 'Lisu'].map((name) => new RegExp('\\p{Script=' + name + '}', 'u'));
const mixed = (word) => ALPHABETS.filter((one) => one.test(word)).length > 1;

// One line, nothing hidden in it, at most `maxLength` long. Anything that isn't text is empty.
export function tidyWords(value, maxLength) {
  return typeof value === 'string' ? value.replace(HIDDEN_BUT_EMOJI, '$1').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength).trim() : '';
}
// True when the words say nothing a stranger reading the lock screen shouldn't learn. A help, not a guarantee: there is
// always another way to write a word.
export function isDiscreet(words) {
  const bare = String(words).replace(HIDDEN, '').replace(/\p{M}/gu, '');
  if (/[\u1d00-\u1d2b]/.test(bare) || bare.split(/[^\p{L}]+/u).some(mixed)) return false; // small capitals, and mixed alphabets
  const seen = ' ' + seenAs(words) + ' ';
  const read = seen.replace(/[013457@$!]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }[c])); // "su1cide"
  return !PARTS.some((part) => seen.includes(part) || read.includes(part)) && !WORDS.some((word) => new RegExp('[^a-z0-9]' + word + '[^a-z0-9]').test(seen))
    && !read.replace(/[^a-z]/g, '').includes('suicid'); // however it is spaced
}
// The words a reminder will really use: the person's, if they are there and discreet; else none.
export function ownWords(stored, maxLength) {
  const words = tidyWords(stored, maxLength);
  return words && isDiscreet(words) ? words : '';
}
