# 001 – Pregled mesečnih ur: tehnični načrt

- **Specifikacija:** [spec.md](spec.md)
- **Status:** pregledano (2026-12-07, uporabnica)

## Pregled rešitve

- Obstoječo končno točko `GET /api/hours?month=LLLL-MM` razširiva: neobvezen parameter `employeeId` (samo `ADMIN`), v odgovoru še polje `summary` s seštevki in pri vsakem vnosu `zaposleni`. Nove končne točke ni.
- `ADMIN` brez `employeeId` dobi vnose vseh zaposlenih, z `employeeId` pa vnose izbranega zaposlenega. `WORKER` in `PROJECT_MANAGER` vedno dobita samo svoje vnose. Z `employeeId` backend njun zahtevek zavrne s 403.
- Seštevke po projektih in skupno izračuna model `hourModel.ts` iz istih vrstic, ki jih vrne v `hours` (ADR-0002).
- Stran `/ure` (`Hours.tsx`) dobi izbiro meseca in leta, pod tabelo pa seštevke iz `summary`. `ADMIN` namesto obrazca za vnos vidi izbiro zaposlenega in stolpec »Zaposleni«.
- Seznam zaposlenih za izbiro da obstoječa končna točka `GET /api/employees` (`requireAdmin`), ki vrne tudi deaktivirane.

## Podatkovni model

- Uporabljene tabele in polja:
  - `Ure`: `id`, `idZaposleni`, `datum`, `steviloUr`, `urnaPostavka` (indeks `[idZaposleni, datum]` že obstaja)
  - `Projekt`: `id`, `naziv`
  - `Zaposleni`: `id`, `ime`, `priimek` (pri vnosu), `aktiven` (v izbiri zaposlenega)
- Sprememba sheme: **ne**

## API

### `GET /api/hours`

- **Dostop:** `requireEmployee` (nespremenjeno), vloga se preveri v controllerju
- **Vhod (query):**

| Parameter | Obvezen | Pravilo |
|---|---|---|
| `month` | da | `LLLL-MM`, mesec 01–12 (obstoječa `parseMonth`) |
| `employeeId` | ne | celo število > 0, sme ga podati samo `ADMIN` |

- **Vrstni red preverjanja:** veljaven `month` in `employeeId` (400) → vloga (403) → model.
- **Kateri vnosi:**

| Klicatelj | `employeeId` | Pogoj `where` |
|---|---|---|
| `WORKER`, `PROJECT_MANAGER` | ni podan | `idZaposleni = prijavljeni`, `datum` v mesecu |
| `WORKER`, `PROJECT_MANAGER` | podan | 403, baza se ne kliče |
| `ADMIN` | ni podan | samo `datum` v mesecu (vsi zaposleni) |
| `ADMIN` | podan | `idZaposleni = employeeId`, `datum` v mesecu; zaposleni mora obstajati |

Obdobje: `datum >= Date.UTC(leto, mesec - 1, 1)` in `datum < Date.UTC(leto, mesec, 1)` (december → 1. januar naslednjega leta).

- **Odgovor 200:**

```json
{
  "hours": [
    {
      "id_Ure": 12,
      "datum": "2026-11-21",
      "steviloUr": 6.5,
      "urnaPostavka": 15,
      "projekt": { "id_Projekt": 10, "naziv": "Hiša Novak" },
      "zaposleni": { "id_Zaposleni": 3, "ime": "Ana", "priimek": "Kovač" }
    },
    {
      "id_Ure": 11,
      "datum": "2026-11-20",
      "steviloUr": 8,
      "urnaPostavka": 15,
      "projekt": { "id_Projekt": 10, "naziv": "Hiša Novak" },
      "zaposleni": { "id_Zaposleni": 3, "ime": "Ana", "priimek": "Kovač" }
    }
  ],
  "summary": {
    "projekti": [
      { "id_Projekt": 10, "naziv": "Hiša Novak", "steviloUr": 14.5 }
    ],
    "skupajUr": 14.5
  }
}
```

- `hours` je razvrščen po `datum` padajoče, nato po `id` padajoče (kot zdaj).
- `summary.projekti` vsebuje samo projekte z vsaj enim vnosom v mesecu, razvrščene po nazivu (`localeCompare(…, "sl")`).
- Seštevek se računa v stotinkah (`Math.round(steviloUr * 100)`) in na koncu deli s 100, da ni napak plavajoče vejice (npr. 0,1 + 0,2).
- Prazen mesec: `{ "hours": [], "summary": { "projekti": [], "skupajUr": 0 } }`.

- **Napake:**

| Status | `code` | Kdaj | Sporočilo |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | neveljaven `month` | »Mesec mora biti podan v obliki LLLL-MM.« (obstoječe) |
| 400 | `VALIDATION_ERROR` | `employeeId` ni celo število > 0 | »Izbrani zaposleni ni veljaven.« |
| 401 | `UNAUTHORIZED` | ni prijave (middleware) | obstoječe |
| 403 | `FORBIDDEN` | `WORKER` ali `PROJECT_MANAGER` poda `employeeId` | »Pregledate lahko samo svojo evidenco ur.« |
| 404 | `EMPLOYEE_NOT_FOUND` | `ADMIN` poda `employeeId`, ki ne obstaja | »Izbrani zaposleni ne obstaja.« |
| 500 | `SERVICE_ERROR` | nepričakovana napaka | »Delovnih ur trenutno ni mogoče pridobiti.« (obstoječe) |

`POST /api/hours` ostane nespremenjen.

## Spremembe po datotekah

| Datoteka | Sprememba |
|---|---|
| `backend/src/models/hourModel.ts` | `getMonthlyHours(year, month, employeeId?)`: `employeeId` undefined pomeni vse zaposlene. Če je podan, najprej `zaposleni.findUnique` in ob manjkajočem zaposlenem `HourError("EMPLOYEE_NOT_FOUND")`. V `select` za mesečni pregled še `zaposleni { id, ime, priimek }`. Nova funkcija `summarizeHours(hours)` vrne `{ projekti, skupajUr }`. Funkcija vrne `{ hours, summary }`. `createHourEntry` ostane, kot je. |
| `backend/src/controllers/hourController.ts` | `listMonthlyHours`: validacija `employeeId` (nova `parsePositiveInteger`), 403 za ne-admina z `employeeId`, za ne-admina se v model poda `employee.id`, za admina `employeeId` ali nič. Odgovor `{ hours, summary }`, 404 za `EMPLOYEE_NOT_FOUND`. |
| `backend/src/routes/hourRoute.ts` | brez spremembe |
| `backend/tests/hours.test.ts` | nov `describe("US-14 Pregled mesečnih ur zaposlenih")`, obstoječi test US-06 za mesečno evidenco prilagoditi novi obliki odgovora |
| `BuildManager/src/pages/Hours.tsx` | izbira meseca in leta, izbira zaposlenega in stolpec »Zaposleni« za `ADMIN`, seštevki iz `summary`, skrit obrazec za `ADMIN`, ponovno nalaganje po novem vnosu |
| `BuildManager/tests/Hours.test.tsx` | nov test strani |
| `docs/07-pregled-projekta.md` | kratka opomba, da je US-14 implementirana in da `ADMIN` na `/ure` nima več obrazca za vnos (predlog iz »Predlogi izboljšav«) |

## Frontend

- **Pot in meni:** ostaneta `/ure` in povezava »Ure« za vse vloge. `App.tsx` in `AppSidebar.tsx` se ne spreminjata.
- **Vloga:** prebere se iz `localStorage.user.vloga` (kot v `AppSidebar.tsx`). Služi samo za prikaz, pravice preveri backend.
- **Naslov:** `ADMIN` »Evidenca delovnih ur«, ostali »Moje delovne ure« (kot zdaj).
- **Obrazec »Nov vnos«:** samo za `WORKER` in `PROJECT_MANAGER`. Za `ADMIN` se ne izriše in `GET /api/projects/assigned` se ne kliče.
- **Izbira obdobja:** dva nativna `<select>` z oznakama »Mesec« (januar–december) in »Leto« (od tekočega leta − 4 do tekočega leta + 1), oblikovana s Tailwind razredi kot `Input`. Privzeto tekoči mesec. Stanje je en niz `month` (`LLLL-MM`).
- **Izbira zaposlenega (samo `ADMIN`):** nativni `<select>` z oznako »Zaposleni«. Prva možnost je »Vsi zaposleni«, nato zaposleni iz `GET /api/employees` (»Priimek Ime«, deaktivirani z »(neaktiven)«). Če seznama ni mogoče naložiti, se prikaže napaka, pregled vseh zaposlenih pa deluje naprej.
- **Nalaganje evidence:** `useEffect` na `[month, employeeId, reloadKey, navigate]` pokliče `GET /api/hours?month=…` (za `ADMIN` z izbranim zaposlenim še `&employeeId=…`). Ob 401 počisti prijavo in preusmeri na `/login`.
- **Tabela:** stolpci Datum, Zaposleni (samo `ADMIN`, »Ime Priimek«), Projekt, Ure. Datum s `sl-SI` (`20. 11. 2026`), ure s `toLocaleString("sl-SI")`.
- **Seštevki:** pod tabelo vrstica po projektih (»Hiša Novak: 14,5 ure · Prenova: 4 ure«) in desno »Skupaj: 18,5 ure«, kot na wireframu `04-evidenca-ur.png`. Vrednosti so iz `summary`, frontend ne sešteva.
- **Oblika besede »ura«:** funkcija `formatHoursLabel` (1 ura, 2 uri, 3 in 4 ure, 5 ur, decimalno 6,5 ure). Dodano po pregledu v brskalniku (`opombe.md`, #1).
- **Stanja:** »Nalaganje evidence …«, napaka z `role='alert'`, prazno stanje »V izbranem mesecu ni evidentiranih ur.« s »Skupaj: 0 ur«.
- **Nov vnos:** po uspešnem `POST` se `reloadKey` poveča, če datum vnosa pade v izbrani mesec. Seznam in seštevki se tako na novo naložijo z backenda, ne dodajo se lokalno.
- **Zgradba:** pregled ostane v `Hours.tsx` kot ločena komponenta v isti datoteki (`MonthlyOverview`), da je stran pregledna, klic backenda pa ostane v strani.

## Testi

Backend (`backend/tests/hours.test.ts`, `describe("US-14 Pregled mesečnih ur zaposlenih")`):

| SK | Test |
|---|---|
| SK-1 | delavec dobi samo svoje ure v izbranem mesecu (pogoj `idZaposleni` in obdobje) |
| SK-1 | december se konča pred 1. januarjem naslednjega leta |
| SK-1 | neveljaven mesec vrne 400 in baza se ne kliče |
| SK-2 | vsak vnos ima datum `LLLL-MM-DD`, naziv projekta in število ur |
| SK-3 | seštevek po projektih in skupno, z decimalnimi urami (8 + 6,5 na enem projektu, 4 na drugem) |
| SK-3 | seštevek ni pokvarjen zaradi plavajoče vejice (0,1 + 0,2 = 0,3) |
| SK-3 | prazen mesec vrne prazne seštevke in 0 ur |
| SK-4 | delavec z `employeeId` dobi 403 in baza se ne kliče |
| SK-4 | projektni vodja z `employeeId` dobi 403 |
| SK-5 | administrator brez `employeeId` dobi ure vseh zaposlenih (pogoj brez `idZaposleni`), pri vnosu je zaposleni |
| SK-5 | administrator z `employeeId` dobi samo ure izbranega zaposlenega |
| SK-5 | neobstoječ zaposleni vrne 404, neveljaven `employeeId` vrne 400 |

Frontend (`BuildManager/tests/Hours.test.tsx`, `describe("US-14 Pregled mesečnih ur zaposlenih")`, lažen `fetch` po URL):

| SK | Test |
|---|---|
| SK-1 | privzeto naloži tekoči mesec, po izbiri drugega meseca in leta pokliče `month=` z novo vrednostjo |
| SK-2 | vrstica prikaže datum `20. 11. 2026`, projekt in ure `6,5` |
| SK-3 | prikaže seštevke po projektih in skupno iz `summary` |
| SK-3 | prazen mesec prikaže sporočilo in »Skupaj: 0 ur« |
| SK-3 | seštevek je zapisan v pravilni slovenski obliki (1 ura, 2 uri, 3 ure, 5 ur, 101 ura, 6,5 ure) |
| SK-4 | delavec ne vidi izbire zaposlenega in stolpca »Zaposleni«, zahtevek nima `employeeId` |
| SK-5 | administrator vidi izbiro zaposlenega z »Vsi zaposleni« in »(neaktiven)«, nima obrazca za vnos |
| SK-5 | po izbiri zaposlenega zahtevek vsebuje `employeeId`, v tabeli je stolpec »Zaposleni« |
| – | ob 401 preusmeri na `/login`, napaka backenda se prikaže |

## Tveganja in zavrnjene alternative

- **Sprememba odgovora `GET /api/hours`:** obstoječi ključ `hours` ostane, dodana sta `summary` in `zaposleni`, zato stari klici delujejo naprej. Obnašanje za `ADMIN` se spremeni (prej svoje ure, zdaj vsi zaposleni). Edini klicatelj je `Hours.tsx`, ki se spremeni v istem PR.
- **Zavrnjeno: nova končna točka `GET /api/hours/summary`.** Vnosi in seštevki bi se brali z dvema poizvedbama za isto obdobje in bi se lahko razlikovali. En odgovor je preprostejši za stran in teste.
- **Zavrnjeno: Prisma `groupBy` za seštevke.** Vrstice se tako ali tako naložijo za tabelo, seštevek v modelu jih ne bere še enkrat. `fakePrisma` bi potreboval novo metodo.
- **Zavrnjeno: `<input type="month">`.** Firefox in Safari na računalniku ga prikažeta kot navadno besedilno polje.
- **Zavrnjeno: shadcn `Select` za mesec in zaposlenega.** Radix Select v jsdom ne deluje zanesljivo (skill `pisanje-testov`), nativni `<select>` se da testirati z `getByLabelText`.
- **Tveganje: veliko vnosov pri pregledu vseh zaposlenih.** Za en mesec in velikost podjetja je to nekaj sto vrstic, zato straničenja ne delava.
