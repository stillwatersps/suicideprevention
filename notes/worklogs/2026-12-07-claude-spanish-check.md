---
type: handoff
owner: Claude Code, at one founder's request
branch: claude/jolly-mayer-2m6eno (website) and app/circle-log (app)
---

# A machine check of the Spanish, for the fluent reader

Date: December 7, 2026.

**What this is, and isn't.** A founder asked for the Spanish to be checked against a Spanish dictionary and grammar
rules. An AI assistant did that with tools, on the 14 Spanish website pages and the app's Spanish text, about 42,000
words. It is not a fluent reader's review, and the Spanish is still an unreviewed AI translation. Every finding below
is for the fluent Spanish reader to confirm or overrule.

## How it was checked

- **LanguageTool 6.6** (Spanish), run offline. Its rules cover accents (tú/tu, él/el, sí/si, qué/que), agreement,
  capitals for days, months and languages, opening ¿ and ¡, and spacing, following the Real Academia Española's norms.
  Its dictionary checked spelling.
- **Rule checks written for this**: y→e and o→u, de el / a el, mixed tú and usted, English-style title case,
  common calques (aplicar, remover, eventualmente, soportar, en base a, a nivel de), and time formats.
- **988's own Spanish pages**, read the same day, for the crisis wording: https://988lifeline.org/es/ ,
  https://988lifeline.org/es/obten-ayuda/ and https://988lifeline.org/es/obten-ayuda/que-puede-esperar/ .
- **Not read:** the RAE's dictionary and the Diccionario panhispánico de dudas (rae.es), and FundéuRAE (fundeu.es).
  This environment's network blocks rae.es, and the assistant's web reader refused fundeu.es. Adding them to the
  environment was proposed and rejected by the environments service. A person can open them in a browser.

## What it found

The mechanics are clean: no missing accents, no missing ¿ or ¡, no capitalized days or months, no y→e or o→u slips,
and the crisis wording matches 988's Spanish ("Envía AYUDA al 988", "Línea 988 de Prevención del Suicidio y Crisis",
«siguiente» to accept the terms). Nearly all of the checker's 1,894 hits were English names and cited English titles,
which are meant to stay in English.

### Fixed

1. **"Si tú u otra persona está en peligro"** became **"están"**, in every Spanish page's footer and two other
   sentences (16 places). A subject joined by *o* that includes *tú* takes the plural.
2. **"marca 988 y luego presiona 2"** became **"llama al 988 y marca 2"**, the wording used everywhere else, on Get
   Help and After a loss.
3. **"te comparte recursos"**, a common U.S. calque, became **"comparte contigo recursos"** (Get Help).
4. In the app, **"Borrar todo la borra."** read as "deleting all deletes it". It is now **"Borrar todo, en Tu camino,
   la borra."**, like the lines around it.

The review packets were rebuilt with these.

### For the fluent reader: not changed

The app's reviewed-words lock (`app/test/unit/reviewed-strings.test.mjs`) stops any change to a line already in the
reviewer's packet until a reviewer approves it. So these wait for the fluent reader:

1. **"los Ajustes del teléfono" (10 lines in the app).** On a U.S. Spanish iPhone, and on Spanish Android phones in
   the Americas, the settings app is called **Configuración**; "Ajustes" is Spain's name. A person told to open
   "Ajustes" may not find it. The website already says "Configuración". Suggested: "la Configuración del teléfono".
   The app's own settings screen can stay "Ajustes", or become "Configuración" too, for one word throughout. Seven of
   the ten are locked, so all ten were left alone rather than leave the app half one word and half the other.
2. **"¿Quieres enviar tu mensaje, con dónde estás, a …?"** (the place alert) copies English word order. Suggested:
   "¿Quieres enviar tu mensaje y tu ubicación a …?"
3. **Tú or usted.** The site and app say *tú* throughout. 988's Spanish pages mostly say *usted* in body text, and *tú*
   in their footer and buttons. *Tú* suits teens and a warm tone; some older readers expect *usted*. A choice, not an
   error.
4. **"la 988"** (about 50 times) is shorthand for "la Línea 988". It reads naturally, but some readers may expect
   "la Línea 988" each time.
5. **"Texto al 988"** on the crisis buttons is short, like 988's own "Texto" button. "Envía un texto al 988" is fuller.
6. **"basado en evidencia"** (Research) is common in U.S. health Spanish; "basado en la evidencia" or "con base
   científica" are more standard.
7. **"preajuste"** (meditation presets) isn't in the main dictionaries; "ajuste guardado" is plainer.

## Checks run

`python3 tools/check_site.py` passed. The review packets were rebuilt with `python3 tools/make_review_packet.py`.
The app's word lock was updated for the one new line changed (`node app/tools/strings.mjs snapshot app/redesign-dev`);
no reviewed line was changed.

## Next step

The fluent Spanish reader goes through the list above with the Spanish packet, and decides on tú or usted.
