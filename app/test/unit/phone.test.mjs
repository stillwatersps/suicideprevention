// Phone numbers (src/logic/phone.js): what is dialled is never a different number from the one typed, and no button for
// one of the person's own people says 988 or 911 and calls someone else. Every number is made up; nothing is dialled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dialable, callable, samePhone, calledBy, tidyPerson } from '../../src/logic/phone.js';
import { cleanStored } from '../../src/logic/clean.js';
import { smsLink } from '../../src/extras-logic.js';
import { addEntry, cleanPlan, emptyPlan } from '../../src/logic/plan.js';
import { reachable } from '../../src/logic/reach.js';
import { CONFIG } from '../../src/core/config.js';

const each = (pairs) => { for (const [typed, to] of Object.entries(pairs)) assert.equal(dialable(typed), to, typed); };

test('ordinary numbers are dialled as they are', () => each({
  '555 0100': '5550100', '(555) 010-0100': '5550100100', '+1 (555) 010-0123': '+15550100123', '1-555-010-0100': '15550100100', '555.010.0100': '5550100100', '555,010,0100': '5550100100',
  '+44 20 7946 0000': '+442079460000', '+33 1 23 45 67 89': '+33123456789', '*67 555-0100': '5550100', '988': '988', '911': '911', '741741': '741741', '\u202a(555)\u00a0010\u20110100\u202c': '5550100100',
}));

test('letters are the digits they share a key with', () => each({
  '1-800-799-SAFE': '18007997233', '1-833-TLC-MAMA': '18338526262', '1-800-FLOWERS': '18003569377', '1 800 GO FEDEX': '18004633339', '(800) FLOWERS': '8003569377', '800-799-safe': '8007997233', '+1 800 CALL-ATT': '+18002255288',
  '1-800-799-SAFE (7233)': '18007997233', '1-800-799-SAFE ext. 12': '18007997233', '1-800-MATTRESS': '18006288737', '555-SAFE': '5557233',
}));

test('an extension, a pause, a second number or a note is left off, and never joined on', () => each({
  '555-0100 x204': '5550100', '555-0100x204': '5550100', '555-0100,123': '5550100', '555-0100 ext. 123': '5550100', '(555) 010-0100 x204': '5550100100', '(555) 010-0100 ext. 12': '5550100100', '555-010-0100,,204#': '5550100100',
  '(555) 010-0100;12': '5550100100', '555-0100 #204': '5550100', '555-0100 (204)': '5550100', '1-555-010-0100,204': '15550100100', '1-555-0100,204': '15550100', '555-0100 extensi\u00f3n 12': '5550100', '555-0100 anexo 12': '5550100', '555-0100 int. 204': '5550100',
  '555-0100 or 555-0101': '5550100', '555-0100 / 555-0101': '5550100', '555-0100 mom': '5550100', '555-0100 casa': '5550100', '555-0100 \u0434\u043e\u0431. 12': '5550100', 'cell 555-010-0100': '5550100100', '4321 ext 5': '4321',
  '988,1': '988', '988 press 1': '988', '988 x1': '988', '988 Lifeline': '988', '741741 HOME': '741741', 'HOME 741741': '741741', 'Text HOME to 741-741': '741741',
}));

test('too little to be a number: no button', () => {
  for (const no of ['', null, undefined, '+', 'abc', '12', 'javascript:alert(1)', 'x204']) assert.equal(callable(no), no === 'x204' ? '204' : '', String(no));
  assert.equal(callable('555-0100 x2'), '5550100');
});

test('calls, texts and the plan all use it, and the number is kept as it was typed', () => {
  const typed = '1-800-799-SAFE ext. 1204';
  assert.equal(smsLink([typed, '555-0100,123', 'none'], 'Hi', 'ios'), 'sms://open?addresses=18007997233,5550100&body=Hi');
  assert.deepEqual(reachable({ people: [{ name: 'Sam', phone: typed }] }, 5), [{ name: 'Sam', phone: typed, dial: '18007997233' }]);
  const plan = addEntry(emptyPlan(), 'people', { name: 'Sam', phone: typed }, CONFIG.plan, 'now');
  assert.equal(plan.people[0].phone, typed);
  assert.equal(cleanPlan(plan, CONFIG.plan).people[0].phone, typed, 'and comes back from a backup that way');
  assert.equal(addEntry(plan, 'people', { name: 'Sam', phone: '1-800-799-HELP' }, CONFIG.plan, 'now').people.length, 2, 'another number is another entry');
  for (const lang of ['en', 'es']) assert.equal(readFileSync(new URL(`../../src/text/redesign.${lang}.html`, import.meta.url), 'utf8').match(/type="tel" maxlength="40"/g).length, 2, 'the field holds an extension');
});

test('two numbers are the same one whatever is between the digits; letters or an extension make another', () => {
  assert.ok(samePhone('+1 (555) 010-0100', '1-555-010-0100') && samePhone('1-800-799-SAFE', '1 800 799 safe'));
  assert.ok(!samePhone('1-800-799-SAFE', '1-800-799-HELP') && !samePhone('555-0100', '555-0100 x2') && !samePhone('555-0100', '555-0101'));
});

test('a name that holds 988 or 911 is not what the button says, unless that is the number', () => {
  for (const name of ['988 Suicide & Crisis Lifeline', 'Lifeline, 988', '9-8-8', '\uff19\uff18\uff18 Lifeline', '9\u200b88', '9\ufe0f\u20e38\ufe0f\u20e38\ufe0f\u20e3', '98B', '911', 'Emergency 9-1-1', '9l1']) assert.equal(calledBy(name, '555 0199 x2'), '5550199', name);
  for (const name of ['Sam', 'Gil', 'Unit 1988', 'Bus 9881', 'Mar\u00eda, casa', '']) assert.equal(calledBy(name, '555 0199'), name);
  assert.deepEqual([calledBy('988', '988'), calledBy('988 Lifeline', '988,1'), calledBy('911', '911'), calledBy('988', '911')], ['988', '988 Lifeline', '911', '911']);
});

// How people in each country write their numbers, and what a phone must dial. Every number is made up.
const WRITTEN = {
  'United Kingdom': { '020 7946 0018': '02079460018', '(020) 7946 0018': '02079460018', '07700 900123': '07700900123', '01632 960 123': '01632960123', '+44 (0)20 7946 0018': '+442079460018', '+44(0)7700 900123': '+447700900123', '(+44) (0)20 7946 0018': '+442079460018',
    '0044 (0)161 496 0123': '00441614960123', '020 7946 0018 ext 4321': '02079460018', '020 7946 0018,4321': '02079460018', '020 7946 0018 (4321)': '02079460018' },
  Ireland: { '085 123 4567': '0851234567', '(01) 234 5678': '012345678', '+353 (0)85 123 4567': '+353851234567', '00353 (0)87 123 4567': '00353871234567' },
  Germany: { '030/1234567': '0301234567', '030 / 1234567': '0301234567', '(0 30) 12 34 56-78': '03012345678', '06221/54-0123': '06221540123', '0171/123/45/67': '01711234567', '+49 (0)30 1234567': '+49301234567', '+49 (0) 30 / 123 45 67': '+49301234567',
    '+49 (0)1511/2345678': '+4915112345678', '+49 (0)6221/54-0123': '+496221540123', '+49 (0)6131/234567': '+496131234567', '+49 35201/12345': '+493520112345', '+49 36412/12345': '+493641212345', '0049 171/1234567': '00491711234567', '0049 6221 / 123456': '00496221123456',
    '030 1234567/68': '0301234567', '+49 (0)2151/123456': '+492151123456', '+49 (0) 6221 / 12345': '+49622112345', '+49 33701/12345': '+493370112345', '011 49 171/1234567': '011491711234567', '0171/1234567 / 0172/7654321': '01711234567', '+49 35201/1234567 / +49 171/1234567': '+49352011234567', '\u260e +49 171 1234567': '+491711234567' },
  Austria: { '0664/123 45 67': '06641234567', '01/123 45 67': '011234567', '+43 (0)664/123 45 67': '+436641234567', '+43 664/1234/567': '+436641234567', '+43 (0)2742/90051': '+43274290051', '+43 (0)5522/12345': '+43552212345' },
  Switzerland: { '044 123 45 67': '0441234567', '044/123\'45\'67': '0441234567', '+41 (0)44 123 45 67': '+41441234567', '0041 (0)79 123 45 67': '0041791234567' },
  France: { '01 23 45 67 89': '0123456789', '06.12.34.56.78': '0612345678', '01/23/45/67/89': '0123456789', '01,23,45,67,89': '0123456789', '+33 (0)6 12 34 56 78': '+33612345678', '(+33) 6 12 34 56 78': '+33612345678', '#31#+33 6 12 34 56 78': '+33612345678', '0033 6 12 34 56 78': '0033612345678' },
  Belgium: { '02/123 45 67': '021234567', '0475/12.34.56': '0475123456', '0032 475/12.34.56': '0032475123456', '+32 (0)475/12.34.56': '+32475123456' },
  Netherlands: { '020-1234567': '0201234567', '06-12345678': '0612345678', '+31 (0)20 123 4567': '+31201234567', '+31-(0)6-12345678': '+31612345678' },
  // In Italy the 0 is dialled from abroad too.
  Italy: { '06 1234 5678': '0612345678', '347/1234567': '3471234567', '0039 333/7654321': '00393337654321', '0039 333/1234567': '00393331234567', '0039 (347) 123 4567': '00393471234567', '+39 0444/123456': '+390444123456', '+39 (0)6 1234 5678': '+390612345678', '0039 (0)2 1234567': '0039021234567' },
  Spain: { '912 34 56 78': '912345678', '(+34) 612 345 678': '+34612345678' },
  Portugal: { '21 234 5678': '212345678', '+351 912 345 678': '+351912345678' },
  Poland: { '(22) 123-45-67': '221234567', '+48 (0)22 123 45 67': '+48221234567', '0048 (22) 123 45 67': '0048221234567' },
  Czechia: { '+420 601 234 567': '+420601234567' },
  Slovakia: { '0905/123 456': '0905123456', '+421 (0)905/123 456': '+421905123456', '+421 905/123/456': '+421905123456', '00421 905/123456': '00421905123456' },
  Hungary: { '06-20/123-4567': '06201234567', '(06 1) 234-5678': '0612345678', '0036 20/123-4567': '0036201234567' },
  Croatia: { '01/2345-678': '012345678', '00385 91/123-4567': '00385911234567' },
  Serbia: { '011/123-4567': '0111234567', '00381 63/123-4567': '00381631234567', '+381 (0)64/123-4567': '+381641234567', '011/123-4567, 064/123-4567': '0111234567' },
  Romania: { '021.234.56.78': '0212345678', '+40 (0)722/123 456': '+40722123456' },
  Greece: { '210 123 4567': '2101234567', '0030 (210) 123 4567': '00302101234567' },
  Turkey: { '0 (212) 123 45 67': '02121234567', '+90 (212) 123 45 67': '+902121234567' },
  Russia: { '8 (495) 123-45-67': '84951234567', '+7 (495) 123-45-67': '+74951234567', '+7 (495) 123-45-67 (204)': '+74951234567', '8-916-123-45-67 \u0434\u043e\u0431. 12': '89161234567' },
  Ukraine: { '(044) 123-45-67': '0441234567', '+380 (44) 123-45-67': '+380441234567', '+380 45631/1-23-45': '+3804563112345' },
  Sweden: { '08-123 456 78': '0812345678', '+46 (0)70-123 45 67': '+46701234567' },
  Norway: { '22 12 34 56': '22123456', '+47 912 34 567': '+4791234567' },
  Finland: { '(09) 123 4567': '091234567', '+358 (0)40 123 4567': '+358401234567' },
  Israel: { '054-123-4567': '0541234567', '972-54-123-4567': '972541234567', '+972 (0)54-123-4567': '+972541234567' },
  Egypt: { '\u0660\u0661\u0660 \u0661\u0662\u0663\u0664 \u0665\u0666\u0667\u0668': '01012345678', '+20 100 123 4567': '+201001234567' },
  'Saudi Arabia': { '\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667': '0501234567', '+\u0669\u0667\u0661 \u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667': '+971501234567', '+\u0669\u0666\u0666 \u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667': '+966501234567', '050-\u0661\u0662\u0663-4567': '0501234567' },
  Iran: { '\u06f0\u06f9\u06f1\u06f2 \u06f3\u06f4\u06f5 \u06f6\u06f7\u06f8\u06f9': '09123456789', '+98 (0)912 345 6789': '+989123456789' },
  India: { '98765 43210': '9876543210', '+91 (0)98765 43210': '+919876543210', '(011) 2345 6789': '01123456789', '(011) 2345 6789/90': '01123456789', '\u096f\u096e\u096d\u096c\u096b \u096a\u0969\u0968\u0967\u0966': '9876543210' },
  Bangladesh: { '\u09e6\u09e7\u09ed\u09e7\u09e8-\u09e9\u09ea\u09eb\u09ec\u09ed\u09ee': '01712345678' },
  Thailand: { '\u0e50\u0e58\u0e51-\u0e52\u0e53\u0e54-\u0e55\u0e56\u0e57\u0e58': '0812345678', '+66 (0)81 234 5678': '+66812345678' },
  Japan: { '03-1234-5678': '0312345678', '03(1234)5678': '0312345678', '+81-466(12)3456': '+81466123456', '+81 (0)3-1234-5678': '+81312345678', '\uff10\uff13\uff0d\uff11\uff12\uff13\uff14\uff0d\uff15\uff16\uff17\uff18': '0312345678', '03-1234-5678\u4ee3\u8868': '0312345678' },
  Korea: { '02)123-4567': '021234567', '010-1234-5678': '01012345678', '+82 (0)10-1234-5678': '+821012345678' },
  China: { '138 1234 5678': '13812345678', '0086 (755) 1234 5678': '008675512345678' },
  Taiwan: { '(02)2345-6789': '0223456789', '02-2345-6789#123': '0223456789', '+886-2-2345-6789#123': '+886223456789' },
  'Hong Kong': { '2123 4567 / 2123 4568': '21234567' },
  Philippines: { '0917-123-4567': '09171234567', '+63 (2) 8123-4567 loc. 12': '+63281234567' },
  Indonesia: { '0812-3456-7890': '081234567890', '(021) 1234567, 1234568': '0211234567' },
  Australia: { '(02) 5550 1234': '0255501234', '+61 (0)2 5550 1234': '+61255501234', '13 11 14': '131114', '0011 44 20 7946 0018': '0011442079460018' },
  'New Zealand': { '+64 (0)21 123 4567': '+64211234567' },
  Brazil: { '(11) 91234-5678': '11912345678', '+55 (11) 91234-5678': '+5511912345678', '(0xx11) 3456-7890': '01134567890', '+55 (0xx11) 3456-7890': '+551134567890', '(11) 3456-7890 / 7891': '1134567890' },
  Argentina: { '+54 9 11 4123-4567': '+5491141234567', '(011) 4123-4567 / 4568': '01141234567', '011 4123-4567 / 011 4123-4568': '01141234567' },
  Mexico: { '55 5555 0123': '5555550123', '+52 1 (55) 1234 5678': '+5215512345678' },
  Venezuela: { '0212-123.45.67': '02121234567', '+58 (0)212-123.45.67': '+582121234567' },
  'South Africa': { '011 123 4567': '0111234567', '+27 (0)11 123 4567': '+27111234567', '011 123 4567 / 082 123 4567': '0111234567' },
  Nigeria: { '+234 (0)803 123 4567': '+2348031234567' },
  Kenya: { '0712 345 678': '0712345678', '+254 (0)712 345678': '+254712345678' },
  'United States': { '011 44 (0)20 7946 0018': '011442079460018', '011 49 6131/234567': '011496131234567', '011 49 30 (123) 4567': '01149301234567', '555/010/0100': '5550100100', '+1/555/010/0100': '+15550100100', '1.555.010.0100': '15550100100', '555-010-0100/0101': '5550100100',
    '555 010 0100 555 010 0101': '5550100100', '(555) 010-0100 (555) 010-0101': '5550100100', '[555] 010-0100 [204]': '5550100100', '*67 1-555-010-0100 x5': '15550100100', '*82 (555) 010-0100': '5550100100', '*675550100': '5550100', '0800 FLOWERS': '0800',
    '988, 1-555-010-0100': '988', '988 / 1-555-010-0100': '988', '911 / 555-010-0100': '911', '988 (555) 010-0100': '988', '911 234 567': '911234567', '988 12 34 56': '988123456', '911 or 555-010-0100': '911', '988 (press 1)': '988', '988-1': '988', '988 #1': '988', '911 234': '911234', '911-23': '91123', '988/234': '988234', '9881': '9881', '(911) 234': '911234',
    '741741 & 555-010-0100': '741741', '741741 #5': '741741', '555-010-0100: 800-799-SAFE': '5550100100' },
};
test('numbers from many countries, as they are written there, keep every digit', () => {
  assert.ok(Object.keys(WRITTEN).length >= 25 && Object.values(WRITTEN).flatMap(Object.keys).length >= 100);
  for (const [country, pairs] of Object.entries(WRITTEN)) for (const [typed, to] of Object.entries(pairs)) assert.equal(dialable(typed), to, country + ': ' + typed);
});

test('a code in front that hides who calls is left off for calls and messages; a number that is itself a code gets no button', () => {
  assert.equal(smsLink(['*67 (555) 010-0100', '#31#0612345678', '*31#0171 1234567', '0049 171/1234567', '\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667', '*21*5550100100#'], 'Hi', 'ios'), 'sms://open?addresses=5550100100,0612345678,01711234567,00491711234567,0501234567&body=Hi');
  for (const code of ['*21*5550100100#', '*2345', '*#06#', '#5550100', '123#']) assert.equal(callable(code), '', code);
  assert.deepEqual(['*67 (555) 010-0100', '*82-1-555-010-0100', '#31#+33 6 12 34 56 78'].map(callable), ['5550100100', '15550100100', '+33612345678']);
});

test('half a character can\'t stop a message', () => {
  assert.equal(smsLink(['555-0100'], 'x\ud83d', 'ios'), 'sms://open?addresses=5550100&body=x%EF%BF%BD');
  assert.equal(smsLink(['555-0100'], '\u{1f499} ok', 'android'), 'sms:5550100?body=%F0%9F%92%99%20ok');
});

test('no name can be drawn as 988 or 911 on a button that calls someone else', () => {
  const names = ['\u202e889\u202c Lifeline', '\u2067889\u2069', '\u202e119', '988\u202c', '\u200f8 8 9 Lifeline', '\u05d08 8 9', '\u200f88 9', '\u061c1 1 9', '\u277e\u277d\u277d', '\u2788\u2787\u2787', '\u2792\u2791\u2791', '\u24fd\u24fc\u24fc', '9\u24eb', '\u2468\u2467\u2467',
    '\u0669\u0668\u0668', '\u06f9\u06f1\u06f1', '\u096f\u096e\u096e', '\u09ef\u09e7\u09e7', '\u0a6f\u0a67\u0a67', '\u09ed\u09ea\u09ea', '\u0b688\u0a6a', '\u{1d7d7}\u{1d7d6}\u{1d7d6}', '9 - 8 - 8', '9_1_1', '9-l-l', '9 B B', '9||', '988 or 911', '9    8    8 Lifeline', '9...8...8', '9 -- \u2022 1 / 1'];
  for (const name of names) {
    const shown = calledBy(name, '555 0199');
    if (/[\u202a-\u202e\u2066-\u2069]/.test(name) && !/^988/.test(name)) assert.ok(['5550199', name.replace(/[\u202a-\u202e\u2066-\u2069]/g, '')].includes(shown), JSON.stringify(name)); // without its marks it is drawn as it reads
    else assert.equal(shown, '5550199', JSON.stringify(name));
  }
  assert.equal(calledBy('988 or 911', '988'), '988', 'one that holds both');
  assert.equal(calledBy('\u200f0123 555 212', '\u200f0123 555 212'), '0123555212', 'a number in place of a name is not drawn turned round');
});

test('names in Arabic, Hebrew and with emoji are what the button says, as they are', () => {
  for (const name of ['\u05d9\u05d5\u05e1\u05d9 \u05db\u05d4\u05df', '\u0645\u062d\u0645\u062f \u0662', '\u05d3\u05d9\u05e8\u05d4 119', '\u0645\u0631\u064a\u0645\u200f', '\u{1f468}\u200d\u{1f469}\u200d\u{1f467} Home', 'Unit 889', 'Cloud9 Lila']) assert.equal(calledBy(name, '555 0199'), name);
  // Letters further on in Unicode that also run from right to left: Phoenician and Adlam.
  for (const name of ['\u{10900} 8 8 9', '\u{1e900} 1 1 9']) assert.equal(calledBy(name, '555 0199'), '5550199', name);
  for (const name of ['\u{10900}\u{10901}', '\u{1e900}\u{1e901} 2']) assert.equal(calledBy(name, '555 0199'), name);
  assert.equal(calledBy('\u2068\u05d9\u05d5\u05e1\u05d9\u2069', '555 0199'), '\u05d9\u05d5\u05e1\u05d9', 'only the marks that force a direction go');
});

test('the same number in another alphabet\'s digits is the same number', () => {
  assert.ok(samePhone('\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667', '050-123-4567') && !samePhone('\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0668', '050-123-4567'));
});

test('no other script makes an address for a call or a text by itself', () => {
  const src = new URL('../../src/', import.meta.url);
  const files = readdirSync(src, { recursive: true }).map(String).filter((name) => name.endsWith('.js'));
  const makes = files.filter((name) => /['"`](tel|sms):['"`/?]?/.test(readFileSync(new URL(name, src), 'utf8').replace(/\[href\^?="[^\]]*\]/g, '').replace(/^\s*\/\/.*$/gm, '')));
  assert.deepEqual(makes.sort(), ['extras-logic.js', 'ui/plan.js', 'ui/planwalk.js', 'ui/reach.js']);
  for (const name of makes) assert.match(readFileSync(new URL(name, src), 'utf8'), /logic\/phone\.js'/, name);
});

test('a line break in a number that came from Contacts is a space, so two numbers never become one', () => {
  for (const gap of ['\n', '\r\n', '\t', '\n\n']) assert.equal(dialable(tidyPerson('Sam', '555 010 0204' + gap + '555 010 0299').phone), '5550100204');
  assert.equal(tidyPerson('Sam', '\u202a555-0100\u202c').phone, '555-0100', 'marks that can\'t be seen still go, and leave nothing');
});

test('no saved word is ever changed for the sake of how it is drawn, whatever way it runs', () => {
  const lines = ['\u05dc\u05d0...\u05d9\u05d5\u05d3\u05e2\u05ea...\u05de\u05d4...\u05dc\u05e2\u05e9\u05d5\u05ea...\u05e2\u05dd...\u05e2\u05e6\u05de\u05d9...\u05d9\u05d5\u05ea\u05e8...\u05d4\u05d9\u05d5\u05dd', '\u0627\u0645\u064a,\u0627\u0628\u064a,\u0627\u062e\u064a,'.repeat(10), 'a\u05d01\u0628'.repeat(1250), 'a\u05d0'.repeat(18) + '\u00a0' + 'b\u0628'.repeat(400)];
  for (const line of lines) assert.equal(cleanStored('hope', [{ id: 'a', kind: 'reason', text: line }])[0].text, line);
});
