# 002 – Stroški projekta: specifikacija

- **Uporabniška zgodba:** [US-08 Samodejni izračun stroškov projekta](../../05-uporabniske-zgodbe/US8-samodejni-izracun-stroskov-projekta.md)
- **Status:** potrjeno (2026-12-09)
- **Veja:** `feature/us-08-stroski-projekta`

## Namen

Administrator želi pri projektu videti samodejno izračunan strošek dela, strošek materiala in skupni strošek. US-08 je edina MVP funkcionalnost, ki ob prevzemu ni bila implementirana ([07 – Pregled projekta](../../07-pregled-projekta.md)).

## Vloge in pravice

| Vloga | Kaj lahko | Česa ne more |
|---|---|---|
| `ADMIN` | vidi stroške vsakega projekta | |
| `PROJECT_MANAGER` | vidi stroške projektov, ki jih vodi | videti stroškov tujih projektov; videti stroškov po posameznih zaposlenih |
| `WORKER` | | videti stroškov |

## Sprejemni kriteriji

| Oznaka | Kriterij (preverljiv) |
|---|---|
| SK-1 | Strošek dela je vsota zmnožkov `steviloUr × urnaPostavka` vseh vnosov ur projekta, pri čemer se uporabi urna postavka, shranjena pri vnosu. Kasnejša sprememba urne postavke zaposlenega ne spremeni stroška že vnesenih ur. |
| SK-2 | Strošek materiala je vsota zmnožkov količine in cene na enoto vnosov porabe materiala. Evidence materiala (US-07) še ni, zato je strošek materiala vedno 0,00 EUR. |
| SK-3 | Skupni strošek je vsota stroška dela in stroška materiala. Na strani podrobnosti projekta so strošek dela, strošek materiala in skupni strošek prikazani ločeno, v EUR z dvema decimalkama (npr. `1.234,50 €`). |
| SK-4 | Stroški se izračunajo ob vsakem prikazu iz trenutnih vnosov in se nikjer ne shranijo. Ko je dodan nov vnos ur, ga prikazani stroški ob naslednjem odprtju strani upoštevajo. |
| SK-5 | Če projekt nima evidentiranih ur, je strošek dela prikazan kot 0,00 EUR. Strošek materiala je prikazan kot 0,00 EUR (SK-2). |
| SK-6 | Stroške vidita `ADMIN` za vsak projekt in `PROJECT_MANAGER` za projekte, ki jih vodi. Prikazani so samo skupni zneski za projekt (delo, material, skupaj), brez razčlenitve po zaposlenih. Za `WORKER` in za vodjo tujega projekta backend zahtevek za stroške zavrne s 403, frontend pa razdelka ne prikaže. |

SK-6 ni dobesedno v zgodbi, ki navaja samo administratorja. Pravico projektnega vodje je dodala uporabnica (odprta vprašanja spodaj), zato se dopolni tudi `docs/02`.

## Ni del te funkcionalnosti

- Evidenca porabe materiala in katalog materiala (US-07, zahteva novi tabeli v bazi)
- Donosnost, dobiček in marža (US-13)
- Generiranje in pošiljanje računov (US-09, US-11)
- Izvoz poročila CSV (US-15)
- Graf gibanja stroškov (wireframe `06-finance-in-racuni.png`)
- Urejanje in brisanje vnosov ur (v aplikaciji ga ni; ko bo, stroški zaradi SK-4 ne potrebujejo posebne obravnave)
- Stroški na seznamu projektov

## Omejitve in predpostavke

- Brez spremembe podatkovne baze. Za strošek dela sta dovolj polji `steviloUr` in `urnaPostavka` v tabeli `Ure`.
- Izračun in preverjanje vloge sta na backendu (ADR-0002), frontend samo prikaže zneske.
- Upoštevajo se vsi vnosi ur projekta, ne glede na mesec, status projekta in na to, ali je zaposleni še dodeljen projektu ali aktiven.
- Zneski se zaokrožijo na cente šele pri končnem seštevku, ne pri vsakem vnosu.
- V `docs/02` se projektnemu vodji doda pravica »pregleduje skupne stroške projektov, ki jih vodi«.

## Odprta vprašanja

| Vprašanje | Predlog agenta | Odgovor |
|---|---|---|
| Kje so stroški prikazani? | Kot razdelek »Stroški projekta« na obstoječi strani podrobnosti projekta (`/projekti/:id/detajli`), z vrsticami Delo, Material in Skupaj kot v »Razčlenitev stroškov« na wireframu 06. Ločeno stran »Stroški in donosnost« naredi US-13. | Razdelek na strani podrobnosti projekta. |
| Ali projektni vodja vidi stroške projektov, ki jih vodi? | Ne. Po `docs/02` stroške pregleduje administrator, vodja pa tega med svojimi pravicami nima. | Da, za projekte, ki jih vodi, samo skupni zneski brez razčlenitve po zaposlenih. |
| Kako prikazati material, dokler evidence ni? | Vrstica »Material: 0,00 €« s kratko opombo »Evidenca materiala še ni na voljo.«, da je jasno, zakaj je znesek 0. | Da. |
