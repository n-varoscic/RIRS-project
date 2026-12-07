# 001 – Pregled mesečnih ur: specifikacija

- **Uporabniška zgodba:** [US-14 Pregled mesečnih ur zaposlenih](../../05-uporabniske-zgodbe/US14-pregled-mesecnih-ur-zaposlenih.md)
- **Status:** potrjeno (2026-12-07)
- **Veja:** `feature/us-14-mesecne-ure`

## Namen

Zaposleni želi za izbrani mesec videti svoje vnose ur, seštevek ur po projektih in skupno število ur. Administrator potrebuje enak pregled za vse zaposlene ali za izbranega zaposlenega.

Stran `/ure` že prikazuje vnose prijavljenega zaposlenega, vendar samo za tekoči mesec in brez seštevka po projektih ([07 – Pregled projekta](../../07-pregled-projekta.md), US-06). Ta funkcionalnost obstoječi pregled dopolni.

## Vloge in pravice

| Vloga | Kaj lahko | Česa ne more |
|---|---|---|
| `ADMIN` | izbere mesec in pregleda vnose vseh zaposlenih ali enega izbranega zaposlenega (tudi deaktiviranega), s seštevki | vnašati ur na strani `/ure` (obrazca za vnos ne vidi) |
| `PROJECT_MANAGER` | izbere mesec in pregleda svoje vnose s seštevki | pregledati ur drugih zaposlenih, tudi članov projektov, ki jih vodi |
| `WORKER` | izbere mesec in pregleda svoje vnose s seštevki | pregledati ur drugih zaposlenih |

## Sprejemni kriteriji

| Oznaka | Kriterij (preverljiv) |
|---|---|
| SK-1 | Prijavljen zaposleni na strani `/ure` izbere mesec in leto (privzeto je tekoči mesec). Sistem prikaže vse njegove vnose ur z datumom v izbranem mesecu in nobenega vnosa iz drugih mesecev. |
| SK-2 | Pri vsakem vnosu so prikazani datum (`DD. MM. LLLL`), naziv projekta in število ur. |
| SK-3 | Sistem za izbrani mesec prikaže seštevek ur za vsak projekt, ki ima v tem mesecu vsaj en vnos, in skupno število ur. Seštevke izračuna backend. |
| SK-4 | `WORKER` in `PROJECT_MANAGER` dobita samo svoje vnose. Zahtevek za evidenco drugega zaposlenega backend zavrne s statusom 403, frontend pa jima izbire zaposlenega ne prikaže. |
| SK-5 | `ADMIN` za izbrani mesec privzeto vidi vnose vseh zaposlenih, pri vsakem vnosu tudi ime in priimek zaposlenega. Ko izbere zaposlenega, vidi samo njegove vnose, seštevki po projektih in skupno pa veljajo samo zanj. |

## Ni del te funkcionalnosti

- Urejanje in brisanje vnosov ur (wireframe `04-evidenca-ur.png` ima »Uredi · Izbriši«, zgodba tega ne zahteva; predlog je v `docs/07`)
- Urne postavke in stroški dela v pregledu (US-08)
- Izvoz evidence (US-15)
- Pregled ur članov projekta za projektnega vodjo
- Spremembe vnosa ur (obrazec iz US-06 ostane, kot je)
- Potrjevanje ur in omejitev dnevne vsote ur

## Omejitve in predpostavke

- Brez spremembe podatkovne baze. Dovolj so tabele `Ure`, `Projekt` in `Zaposleni`.
- Preverjanje vloge, filtriranje po zaposlenem in seštevki so na backendu (ADR-0002).
- Izbrati je mogoče katerikoli mesec, tudi pretekel ali prihodnji. Neveljaven mesec (npr. `2026-13`) backend zavrne s 400.
- Prazen mesec: sistem prikaže sporočilo, da v izbranem mesecu ni evidentiranih ur, in skupno 0 ur.
- Vnosi so razvrščeni po datumu, najnovejši najprej.
- Ure so prikazane s slovensko decimalno vejico (npr. `6,5`), seštevki v pravilni slovenski obliki (1 ura, 2 uri, 3 ure, 5 ur, 6,5 ure).
- Nov vnos ur, ki pade v izbrani mesec, se takoj prikaže v seznamu in seštevkih.
- `ADMIN` na `/ure` vidi samo pregled, brez obrazca za vnos. Backend za vnos ur (`POST /api/hours`) ostane nespremenjen.
- V izbiri zaposlenega za `ADMIN` so vsi zaposleni, deaktivirani z oznako »(neaktiven)«.

## Odprta vprašanja

| Vprašanje | Predlog agenta | Odgovor |
|---|---|---|
| Ali naj ima `ADMIN` na `/ure` še obrazec za vnos lastnih ur? | Ne. Po `docs/02` administrator ure pregleduje, ne vnaša, zato vidi samo pregled. Zdaj vidi obvestilo »Trenutno niste dodeljeni nobenemu projektu.« | Ne, `ADMIN` vidi samo pregled (uporabnica, 2026-12-07). |
| Ali so v izbiri zaposlenega za `ADMIN` tudi deaktivirani zaposleni? | Da, ker imajo lahko ure v preteklih mesecih. Označeni so z »(neaktiven)«. | Da, z oznako »(neaktiven)« (uporabnica, 2026-12-07). |
| Ali naj `ADMIN` pri pregledu vseh zaposlenih dobi še seštevek ur po zaposlenih? | Ne, zgodba zahteva seštevek po projektih. Seštevek posameznika dobi z izbiro zaposlenega. | Ne (uporabnica, 2026-12-07). |
