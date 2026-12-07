# Welcoming language check, December 7, 2026

- **Owner:** Claude, at one founder's request.
- **Branch:** `claude/jolly-mayer-2m6eno` (pull request 5). Not on `main`, not on the public website.
- **Status:** changes made as drafts. No qualified person has reviewed them, and no fluent reader has
  checked the Spanish.

## What was asked

Scan the website for wording that might feel unwelcoming or harmful, log it, and decide how to replace it.

## How it was checked

- Pulled the visible text, alt text and labels of all 29 pages (14 English, 14 Spanish, and the
  page-not-found page).
- Searched for words that safe-messaging and inclusive-language guidance warns about: "committed",
  "successful", "suicidal" used about a person, "victim", "suffer", "crazy", "selfish", "attention
  seeking", gendered or family-only assumptions, and similar. See [[SAFETY]] for the guidance used.
- Read every English page in full for tone: blame, pressure, labels, and assumptions about family,
  friends, money, faith, gender, or the senses.
- Searched the Spanish pages for adjectives that describe the reader in the masculine only, such as
  "solo", "seguro", "listo", "abrumado" and "deprimido".

None of the words the guidance warns against were found. "Suicidal" appears only as "suicidal
thoughts" or "suicidal behavior", never as a label for a person. "Died by suicide" is used throughout.

## Changed

English, each with its Spanish twin:

| Page | Was | Now | Why |
| --- | --- | --- | --- |
| If you're struggling right now | Name a few things you can see and hear around you. | Name a few things you can see, hear, or feel around you. | Leaves no one out who can't see or hear. The check-in already says "see, hear, and feel" |
| If you're struggling right now | Reach out to someone you trust. … You can say you're having a hard time. | Adds: "If no one comes to mind, 988 is there for this too." | Someone with no one to call could read the step as a door closed to them |
| Make a safety plan, step 4 | List family members or friends you can tell… | Adds: "If no one comes to mind yet, that's okay: step 5 is always there." | Same reason. The under-18 sentence already had a fallback; adults had none |
| Get Help, Research | whether you are depressed | whether you feel depressed | Describes a feeling, not a label for the person |
| Research | suicides rose on average | suicide deaths rose on average | Counts deaths of people rather than "suicides" as events |
| After a loss | most people … are glad they were honest about it … being honest gives | … glad they were open about it … being open gives | Right after "that's your choice", "honest" implied that not telling is dishonest |
| Daily check-in | What used to make you excited to wake up? | What used to be something you looked forward to? | For someone thinking of suicide, waking up can itself be the hard part. The new question asks the same thing more gently |
| Daily check-in | Who makes you feel understood? | Who, or what, makes you feel understood? | Doesn't assume the person has someone |

Spanish only: the pages spoke to the reader in the masculine, so a woman or nonbinary reader was
addressed as a man. Where a page already said "o segura" or "o abrumada", others didn't. Each is now
worded so it fits anyone:

| Page | Was | Now |
| --- | --- | --- |
| Home (heading and page description), wallet card and poster | No estás solo. | No tienes que pasar por esto a solas. |
| Home | Si te sientes abrumado | Si sientes que todo te supera |
| Ahora mismo | sentirte apoyado / cargar con todo tú solo | sentir apoyo / cargar con todo a solas |
| Obtener ayuda, Investigación | te sientas deprimido | sientas depresión |
| Obtener ayuda, Plan de seguridad | un lugar donde te sientas seguro / que te parezca seguro | un lugar que te dé seguridad |
| Plan de seguridad | a quien te sientas seguro de decírselo | a quien te dé confianza decírselo |
| Después de un intento | no estás solo (twice) / Cuando estés listo | no tienes que pasar por esto a solas / puede ayudarte a ver que otras personas han pasado por lo mismo / Cuando te sientas con ánimo |
| Ayudar a alguien | no lo dejes solo | Quédate a su lado |
| Ayudar a alguien, Adolescentes | Si estás con tu amigo … quédate con él … sigue hablando con él | Si estás con tu amigo o amiga … quédate a su lado … sigue la conversación |
| Después de una pérdida | se alegran de haber sido honestas | se alegran de haberlo contado |

## Looked at and kept, for the reviewer

- **"Don't act shocked, or dare them to do it"** (Help Someone). Jarring, but it is 988's own advice
  and names a real harm.
- **"Being a burden to others"** and the other warning signs. NIMH's list, under "What they talk about".
- **"Many people who feel this way are living with a mental health condition that can be treated"**
  (After an attempt). AFSP's words. It could read as a label; softening it would change the source.
- **"Risk stays higher for the whole first year"** (After an attempt). A statistic on a page for people
  who survived an attempt. It is paired with a step (follow-up care), as the guidance asks.
- **"Encourage your friend to talk to a trusted adult, such as a parent…"** For some teens a parent isn't
  safe. Get Help and For Teens already say "even if there is no adult you can tell".
- **"Loved ones of victims"** (Disaster Distress Helpline). SAMHSA's own wording, about disasters.
- **Spanish generic masculine for groups and roles**, such as "un consejero" and "un amigo", and the
  warning-sign adjectives on Ayudar a alguien ("ansioso", "atrapado"). Standard Spanish usage; a fluent
  reader should say whether to change them.
- **"You are not alone."** (English home and card). Gender-neutral in English, so unchanged.

## Checks

- `python3 tools/check_site.py`: passed. Review packets rebuilt.
- `python3 tools/test_browser.py`: passed apart from the six crisis-strip results this machine's fonts
  always give, which GitHub's run doesn't show. Desktop Chrome and phone-size
  emulation only, not a real phone.

## Next

- The licensed therapist and a fluent Spanish reader check these lines with the rest of the drafts.
- The app's own screens don't use any of the changed lines. Its built copy of the website pages picks
  them up when this branch is merged into the app's branch and the app is rebuilt.
