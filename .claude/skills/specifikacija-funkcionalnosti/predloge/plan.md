# NNN – Ime funkcionalnosti: tehnični načrt

- **Specifikacija:** [spec.md](spec.md)
- **Status:** osnutek | pregledano (datum, kdo)

## Pregled rešitve

Kratek opis pristopa v nekaj alinejah.

## Podatkovni model

- Uporabljene tabele in polja:
- Sprememba sheme: ne / da (zakaj; potrebna potrditev uporabnika)

## API

### `METODA /api/pot`

- **Dostop:** `requireEmployee` / `requireAdmin` + dodatno preverjanje v controllerju
- **Vhod:** query/body z validacijo
- **Odgovor 200:**

```json
{}
```

- **Napake:**

| Status | `code` | Kdaj |
|---|---|---|
| 400 | `VALIDATION_ERROR` | |
| 401 | `UNAUTHORIZED` | ni prijave (middleware) |
| 403 | `FORBIDDEN` | |
| 500 | `SERVICE_ERROR` | nepričakovana napaka |

## Spremembe po datotekah

| Datoteka | Sprememba |
|---|---|
| `backend/src/models/…` | |
| `backend/src/controllers/…` | |
| `backend/src/routes/…` | |
| `BuildManager/src/pages/…` | |

## Frontend

- Pot, vidnost v meniju po vlogah, stanja (nalaganje, napaka, prazen seznam)

## Testi

| SK | Test (datoteka: opis) |
|---|---|
| SK-1 | |

## Tveganja in zavrnjene alternative

-
