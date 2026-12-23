// A reminder in the person's own words: what is refused, and what a reminder really says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tidyWords, isDiscreet, ownWords } from '../../src/logic/reminder-words.js';
import { CONFIG } from '../../src/core/config.js';

const MAX = CONFIG.reminders.ownMaxLength;

test('the words are one short line', () => {
  assert.equal(MAX, 60);
  assert.equal(tidyWords('  water   the\nplants \t', MAX), 'water the plants');
  assert.equal(tidyWords('x'.repeat(200), MAX).length, 60);
  for (const bad of [null, undefined, 7, {}, [], true]) assert.equal(tidyWords(bad, MAX), '');
  assert.match(readFileSync(new URL('../../src/core/migrations.js', import.meta.url), 'utf8'), /reminderWords: '',/, 'empty until the person writes some');
});

test('ordinary words are allowed', () => {
  for (const ok of ['Water the plants', 'Tea time', 'Blue door', 'Hola, un momento para ti', '🌊', 'Step outside for a minute', 'Sadie needs a walk', 'Medium roast', 'Cute dog photos', 'Diet coke', 'Ring Sam']) assert.ok(isDiscreet(ok), ok);
});

test('anything about mood, crisis, or getting help is refused, in English and Spanish, however it is typed', () => {
  for (const no of ['How is your mood?', 'Feeling sad again', 'Call 988', 'crisis check', 'Take your meds', 'Therapy at 4', 'Don\'t kill yourself', 'SUICIDE watch', 'Open Tidelight', 'my safety plan', 'depressed?',
    '¿Cómo está tu ánimo?', 'Me siento triste', 'Terapia a las 4', 'Tómate la pastilla', 'ANSIEDAD', 'Pánico', 'do not cut', 'you won\'t die', 'psychiatrist', 'anxious?', 'self-harm']) {
    assert.equal(isDiscreet(no), false, no);
    assert.equal(ownWords(no, MAX), '', no);
  }
});

test('however it is hidden: characters that can\'t be seen, accents, look-alike letters, and words in two alphabets', () => {
  for (const no of ['Your sui\u200bcide safety pl\u200ban', 'Sui\u00adcide plan', '\u202eSuicide\u202c plan', 'Sui\u2800cide', 'Sui\u200acide', 's u i c i d e', 'Su1cide', 'S\u0301u\u0301icide', '\uff33uicide plan', '\u{1d42c}\u{1d42e}\u{1d422}\u{1d41c}\u{1d422}\u{1d41d}\u{1d41e}',
    '\u{1f182}\u{1f184}\u{1f178}\u{1f172}\u{1f178}\u{1f173}\u{1f174}', '\ua731\u1d1c\u026a\u1d04\u026a\u1d05\u1d07', 'su\u0456cide', '\u0501\u0456\u0435', 'cr\u0131sis', 'call 9\u200b88', 'call 9\ufe0f\u20e38\ufe0f\u20e38\ufe0f\u20e3',
    'a\u0301n\u00adimo', 'me sien\u200bto mal', 'an\u0455iedad', 'p\u0430stilla', 'W\u0430ter the plants', 'T\u03bfa time']) {
    assert.equal(isDiscreet(no), false, JSON.stringify(no));
    assert.equal(ownWords(no, MAX), '', JSON.stringify(no));
  }
});

test('words in any one alphabet, accents and emoji are kept as written; only what can\'t be seen is taken out', () => {
  for (const ok of ['Riega las plantas, mañana', 'Piñata a las 4', '\u{1f468}\u200d\u{1f469}\u200d\u{1f467} dinner', '\u2764\ufe0f call Mom', 'Vitamin D, 25 \u00b5g', 'Room 5AD', 'Полить цветы', 'Πότισε τα φυτά', 'LINEで電話', '1.ª clase', 'Hi 5']) {
    assert.equal(isDiscreet(ok), true, ok);
    assert.equal(ownWords(ok, MAX), ok);
  }
  assert.equal(ownWords('Tea\u200b ti\u00adme\u202e', MAX), 'Tea time');
});

test('a reminder uses the person\'s words only when they are there and discreet', () => {
  assert.equal(ownWords('  Tea   time ', MAX), 'Tea time');
  assert.equal(ownWords('', MAX), '');
  assert.equal(ownWords({ words: 'x' }, MAX), '');
});

test('the screen warns about the lock screen, in both languages', () => {
  const read = (lang) => readFileSync(new URL(`../../src/text/redesign.${lang}.html`, import.meta.url), 'utf8');
  assert.match(read('en'), /A reminder shows on the lock screen, where anyone near the phone can read it\./);
  assert.match(read('es'), /Un recordatorio aparece en la pantalla de bloqueo, donde cualquier persona cerca del teléfono puede leerlo\./);
});
