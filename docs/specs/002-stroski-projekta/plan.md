# 002 – Stroški projekta: tehnični načrt

- **Specifikacija:** [spec.md](spec.md)
- **Status:** pregledano (2026-12-09)

## Pregled rešitve

- Nova končna točka `GET /api/projects/:id/costs` vrne strošek dela, strošek materiala in skupni strošek projekta.
- Model `projectModel.ts` prebere vse vnose ur projekta (`steviloUr`, `urnaPostavka`) in jih sešteje v celih številih, da ni napak plavajoče vejice. Na cente zaokroži šele končni seštevek. Strošek materiala je 0.
- Pravice preverita controller in model po vzorcu `updateProject`: `ADMIN` vsak projekt, `PROJECT_MANAGER` samo projekt, ki ga vodi, `WORKER` nikoli.
- Stran `ProjectDetails.tsx` dobi razdelek »Stroški projekta« z vrsticami Delo, Material in Skupaj. Prikaže se samo administratorju in vodji projekta.

## Podatkovni model

- Uporabljene tabele in polja:
  - `Projekt`: `id`, `idVodjaProjekta` (obstoj projekta in pravica vodje)
  - `Ure`: `idProjekt`, `steviloUr` (`Decimal(5,2)`), `urnaPostavka` (`Decimal(10,2)`), indeks `[idProjekt]` že obstaja
- Sprememba sheme: **ne**. Seštevek se ne shrani (SK-4).

## API

### `GET /api/projects/:id/costs`

- **Dostop:** `requireEmployee`, vloga in vodja se preverita v controllerju in modelu
- **Vhod:** `:id` v poti, celo število > 0
- **Vrstni red preverjanja:** veljaven `id` (400) → `WORKER` (403) → model: obstoj projekta (404) in vodja (403) → izračun
- **Odgovor 200:**

```json
{
  "costs": {
    "stroskiDela": 239.6,
    "stroskiMateriala": 0,
    "skupniStroski": 239.6
  }
}
```

- **Izračun:**
  - za vsak vnos: `Math.round(steviloUr * 100) * Math.round(urnaPostavka * 100)`, kar je natančen znesek v desettisočinkah evra (obe polji imata dve decimalki)
  - vsota vseh vnosov, nato `Math.round(vsota / 100)` v cente in `/ 100` v evre
  - primer: 3 vnosi po 0,33 ure × 10,01 € = 9,9099 € → **9,91 €** (z zaokroževanjem pri vsakem vnosu bi bilo 9,90 €)
  - `stroskiMateriala` je 0, `skupniStroski` = (centi dela + centi materiala) / 100
- **Napake:**

| Status | `code` | Kdaj | Sporočilo |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | `id` ni celo število > 0 | »Identifikator projekta ni veljaven.« |
| 401 | `UNAUTHORIZED` | ni prijave (middleware) | obstoječe |
| 403 | `FORBIDDEN` | `WORKER` ali vodja tujega projekta | »Stroškov tega projekta ne morete pregledati.« |
| 404 | `NOT_FOUND` | projekt ne obstaja | »Projekt ne obstaja.« |
| 500 | `SERVICE_ERROR` | nepričakovana napaka | »Stroškov projekta trenutno ni mogoče izračunati.« |

## Spremembe po datotekah

| Datoteka | Sprememba |
|---|---|
| `backend/src/models/projectModel.ts` | `getProjectCosts(projectId, managerId?)`: `projekt.findUnique` (`NOT_FOUND`, `NOT_MANAGER`, kot v `updateProject`), `ure.findMany({ where: { idProjekt }, select: { steviloUr, urnaPostavka } })`, izračun po pravilu zgoraj, vrne `{ stroskiDela, stroskiMateriala, skupniStroski }` |
| `backend/src/controllers/projectController.ts` | `showProjectCosts`: validacija `id`, 403 za `WORKER`, za `PROJECT_MANAGER` poda `employee.id` kot `managerId`, za `ADMIN` `undefined`; `NOT_FOUND` → 404, `NOT_MANAGER` → 403 |
| `backend/src/routes/projectRoute.ts` | `projectRouter.get("/:id/costs", requireEmployee, showProjectCosts)` |
| `backend/tests/projects.test.ts` | nov `describe("US-08 Samodejni izračun stroškov projekta")` |
| `BuildManager/src/pages/ProjectDetails.tsx` | razdelek »Stroški projekta« in nalaganje stroškov |
| `BuildManager/tests/ProjectDetails.test.tsx` | nov test strani |
| `docs/02-funkcionalnosti-in-obseg.md` | projektni vodja »pregleduje skupne stroške projektov, ki jih vodi« |
| `docs/07-pregled-projekta.md` | vrstica za US-08 v »Dopolnitve po pregledu« |

## Frontend

- **Pot in meni:** brez sprememb, razdelek je na obstoječi poti `/projekti/:id/detajli`.
- **Kdo vidi:** `canViewCosts = vloga ADMIN || canManageAssignments` (vodja tega projekta, obstoječa spremenljivka). Služi samo za prikaz, pravice preveri backend.
- **Nalaganje:** ločen `useEffect` po vzorcu nalaganja aktivnih zaposlenih v isti datoteki. Ko je `canViewCosts` resničen, pokliče `GET /api/projects/:id/costs`, ob 401 počisti prijavo in preusmeri na `/login`. Stroški se naložijo ob vsakem odprtju strani (SK-4).
- **Razdelek »Stroški projekta«:** kartica pod osnovnimi podatki, ikona `Wallet` iz `lucide-react`, vrstice kot v »Razčlenitev stroškov« na wireframu 06:
  - Delo: `stroskiDela`
  - Material: `stroskiMateriala`, pod njim manjša opomba »Evidenca materiala še ni na voljo.«
  - Skupaj (krepko, ločeno s črto): `skupniStroski`
- **Zneski:** `Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" })` (`239,60 €`), kot pri dogovorjeni ceni na isti strani.
- **Stanja:** »Nalaganje stroškov …«, napaka z `role='alert'` samo v razdelku, ostala stran deluje naprej.

## Testi

Backend (`backend/tests/projects.test.ts`, `describe("US-08 Samodejni izračun stroškov projekta")`):

| SK | Test |
|---|---|
| SK-1 | strošek dela je vsota ur × urna postavka iz vnosov (8 × 15 + 6,5 × 18,40 = 239,60), poizvedba po `idProjekt` |
| SK-1 | zaokroži se samo končni seštevek (3 × 0,33 × 10,01 = 9,91) |
| SK-2 | strošek materiala je 0 |
| SK-3 | skupni strošek je vsota dela in materiala |
| SK-4 | dva zaporedna klica z različnimi vnosi vrneta različna zneska, baza se ne spreminja |
| SK-5 | projekt brez ur vrne 0 za vse tri zneske |
| SK-6 | administrator dobi stroške poljubnega projekta |
| SK-6 | vodja dobi stroške svojega projekta, za tuj projekt 403 in ure se ne berejo |
| SK-6 | delavec dobi 403, baza se ne kliče |
| – | neveljaven `id` vrne 400, neobstoječ projekt 404 |

Frontend (`BuildManager/tests/ProjectDetails.test.tsx`, `describe("US-08 Samodejni izračun stroškov projekta (stran)")`, lažen `fetch` po URL):

| SK | Test |
|---|---|
| SK-3 | administrator vidi Delo, Material in Skupaj v EUR iz odgovora backenda |
| SK-2, SK-5 | material je 0,00 € z opombo, da evidence še ni |
| SK-4 | ob odprtju strani se stroški zahtevajo z backenda |
| SK-6 | vodja projekta vidi stroške |
| SK-6 | uporabnik, ki ni administrator ali vodja projekta, razdelka ne vidi in stroškov ne zahteva |
| – | napaka backenda se prikaže v razdelku, osnovni podatki ostanejo |

## Tveganja in zavrnjene alternative

- **Zavrnjeno: shranjen seštevek v tabeli `Projekt`.** Potrebna bi bila sprememba baze in posodabljanje ob vsaki spremembi ur, seštevek in vnosi bi se lahko razšli (spec, SK-4).
- **Zavrnjeno: `SUM("steviloUr" * "urnaPostavka")` s `$queryRaw`.** Bilo bi natančno v bazi, a mimo tipiziranih Prisma poizvedb in brez lažne baze v testih. Projekt ima nekaj sto vnosov, zato je seštevanje v modelu dovolj hitro.
- **Zavrnjeno: Prisma `aggregate` z `_sum`.** Ne zna sešteti zmnožka dveh stolpcev.
- **Zavrnjeno: stroški v odgovoru `GET /api/projects/:id`.** Ločena končna točka se lahko uporabi pri US-13 (donosnost) in v MCP strežniku, napaka pri izračunu pa ne pokvari prikaza projekta.
- **Tveganje: plavajoča vejica.** Rešeno z računanjem v celih številih (desettisočinke evra) in enim zaokroževanjem na koncu.
