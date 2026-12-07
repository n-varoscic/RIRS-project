---
name: specifikacija-funkcionalnosti
description: Specifikacijski tok za novo uporabniško zgodbo v BuildManagerju (spec.md → plan.md → tasks.md → implementacija → PR) v mapi docs/specs/NNN-ime/. Uporabi, ko uporabnik reče, da začenjava novo funkcionalnost ali zgodbo (npr. »US-14«), ko je treba napisati ali dopolniti spec.md, plan.md ali tasks.md, ali ko pripravljaš opis PR za funkcionalnost.
---

# Specifikacijski tok za novo funkcionalnost

Vsaka nova funkcionalnost dobi mapo `docs/specs/NNN-ime/`, kjer je `NNN` naslednja prosta trimestna številka (`001`, `002` …), `ime` pa kratek opis v kebab-case brez šumnikov (npr. `001-mesecne-ure`). Predloge so v mapi `predloge/` poleg tega skilla.

Faze si sledijo po vrsti. **Po vsaki fazi se ustavi in počakaj na uporabnikov pregled.** Ne nadaljuj, dokler uporabnik ne potrdi ali popravi dokumenta.

## 0. Priprava

1. Preberi zgodbo v `docs/05-uporabniske-zgodbe/USx-*.md`, vloge v `docs/02-funkcionalnosti-in-obseg.md` in stanje v `docs/07-pregled-projekta.md`.
2. Preveri, ali so tabele v `backend/prisma/schema.prisma` dovolj. Če zgodba zahteva spremembo sheme, to zapiši kot odprto vprašanje. Sheme ne spreminjaj brez potrditve (AGENTS.md).
3. Ustvari vejo `feature/us-XX-ime`, če uporabnik tega še ni naredil.
4. Ustvari mapo, kopiraj `predloge/opombe.md` in vanjo zapiši datum začetka.

## 1. spec.md – KAJ (zahteve)

- Izhajaj iz `predloge/spec.md`. Sprejemne kriterije prepiši iz zgodbe in jih oštevilči (`SK-1`, `SK-2` …), da se nanje sklicujeta plan in testi.
- Vsak kriterij mora biti preverljiv: kdo, kaj naredi, kaj sistem pokaže ali vrne.
- Zapiši, kaj **ni** del te funkcionalnosti, in omejitve (npr. »material še ne obstaja, strošek materiala je 0,00 EUR«).
- Nejasnosti zapiši v »Odprta vprašanja« in jih postavi uporabniku. Ne ugibaj.
- **Ustavi se:** uporabnik pregleda in potrdi `spec.md`.

## 2. plan.md – KAKO (tehnični načrt)

- Izhajaj iz `predloge/plan.md`. Načrt mora biti tako konkreten, da ga lahko izvede drug agent:
  - API pogodba za vsako končno točko: metoda, pot, vhod, odgovor (primer JSON), napake s statusi, kdo sme klicati
  - spremembe po datotekah (`backend/src/models/…`, `…/controllers/…`, `BuildManager/src/pages/…`)
  - podatkovni model: katere tabele in polja se berejo, ali je potrebna sprememba sheme (privzeto: ne)
  - testi: kateri test pokrije kateri `SK-x`
  - tveganja in alternative, ki si jih zavrnil, z razlogom
- Pri končnih točkah upoštevaj skill `nova-api-koncna-tocka`, pri straneh `nova-stran`, pri testih `pisanje-testov`.
- Upoštevaj ADR-je: logika in preverjanje vlog sta na backendu (ADR-0002).
- **Ustavi se:** uporabnik pregleda `plan.md`. Njegove popravke vnesi v plan in jih zabeleži v `opombe.md`.

## 3. tasks.md – KORAKI

- Izhajaj iz `predloge/tasks.md`. Razdeli plan na majhne naloge (`T1`, `T2` …), ki jih je mogoče preveriti posamično.
- Vrstni red: backend model → controller → route → backend testi → frontend stran → meni in pot → frontend testi → dokumentacija → končno preverjanje.
- Vsaka naloga navede datoteke in `SK-x`, ki ga pokrije.
- Zadnja naloga je vedno: lint in testi v obeh aplikacijah ter build.

## 4. Implementacija

- Izvajaj naloge po vrsti. Po vsaki odkljukaj `- [x]` v `tasks.md`.
- Po vsakem sklopu (backend, frontend) zaženi `npm run lint` in `npm test` v tej aplikaciji. Hook samodejno popravi slog posamezne datoteke, testov pa ne zažene.
- Če med delom ugotoviš, da je plan napačen, se ustavi, popravi `plan.md` in uporabniku povej, kaj se je spremenilo.
- Če je na voljo MCP `playwright` in uporabnik ima zagnano aplikacijo, preveri stran v brskalniku. Prijavo opravi uporabnik.

## 5. Beleženje posegov (`opombe.md`)

Vsakič, ko te uporabnik popravi ali mora poseči ročno, dodaj vrstico v tabelo v `opombe.md`: kaj je bilo narobe, kdo je popravil in ali je bila zaradi tega dopolnjena datoteka `AGENTS.md` ali skill. Iz te tabele nastane opis PR.

## 6. Opis PR

Ko so naloge opravljene, lint, testi in build pa zeleni, pripravi opis PR po `predloge/opis-pr.md` in ga shrani v `docs/specs/NNN-ime/opis-pr.md`. Opis naj bo kratek: vsaka točka predloge je ena vrstica, podrobnosti (potek, razlaga skillov, posegi) ostanejo v `opombe.md` in `plan.md`. Obvezni so orodje in model, število popravkov agenta in dopolnitve v AGENTS.md ali skillih. PR odpre uporabnik, ali agent, kadar mu uporabnik to izrecno naroči.
