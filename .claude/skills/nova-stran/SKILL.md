---
name: nova-stran
description: Postopek za dodajanje nove strani ali večje komponente v frontend BuildManager (React + Vite + shadcn/ui + Tailwind) – pot v App.tsx, povezava v meniju glede na vlogo, klic backenda s prijavnim žetonom, stanja nalaganja in napak, slovenska besedila, test in preverjanje v brskalniku. Uporabi, ko dodajaš ali bistveno spreminjaš stran v BuildManager/src/pages ali menijsko povezavo.
---

# Nova stran v frontendu

Vzorec za obstoječe strani: `src/pages/Hours.tsx` (nalaganje, obrazec, tabela) in `src/pages/Projects.tsx`. Videz strani preveri v `docs/06-wireframes.md` in `docs/wireframes/`.

## 1. Stran (`src/pages/<Ime>.tsx`)

- Ime datoteke v PascalCase, komponenta s privzetim izvozom (`export default function MonthlyHours()`).
- Vsa besedila (naslovi, gumbi, sporočila, prazna stanja) so slovenska. Datume in števila prikaži s `sl-SI`:
  `new Intl.DateTimeFormat("sl-SI").format(new Date(\`${datum}T00:00:00\`))`, `stevilo.toLocaleString("sl-SI")`,
  zneske z `toLocaleString("sl-SI", { style: "currency", currency: "EUR" })`.
- Samostalnik ob številu uporabi v pravilni slovenski obliki: 1 ura, 2 uri, 3 in 4 ure, 5 ur, pri decimalnem številu 6,5 ure (enako 101, 102 … po zadnjih dveh števkah). Vzorec je `formatHoursLabel` v `Hours.tsx`. Ne piši »1 ur«.
- Stran ne računa poslovnih podatkov (vsote stroškov, pravice). Te vrne backend (ADR-0002). Na frontendu je dovoljeno samo oblikovanje za prikaz.

### Klic backenda

```tsx
useEffect(() => {
  const controller = new AbortController();

  async function load() {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL ?? "http://localhost:3000"}/api/hours?month=${month}`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("accessToken") ?? ""}` },
          signal: controller.signal,
        },
      );

      if (response.status === 401) {
        clearSession();               // odstrani accessToken, refreshToken, expiresAt, user
        navigate("/login", { replace: true });
        return;
      }

      const result = (await response.json()) as { hours?: HourEntry[]; message?: string };
      if (!response.ok || !result.hours) {
        setError(result.message ?? "Podatkov ni mogoče pridobiti.");
        return;
      }
      setHours(result.hours);
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        setError("Povezava s strežnikom ni uspela.");
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }

  void load();
  return () => controller.abort();
}, [month, navigate]);
```

- Tipi odgovorov naj se ujemajo z API (`id_Ure`, `steviloUr` …), definiraj jih na vrhu datoteke.
- Prikaži vsa stanja: nalaganje (»Nalaganje …«), napaka (rdeče obvestilo z `role='alert'`), prazno stanje (npr. »V tem mesecu ni evidentiranih ur.«) in podatki.
- Sporočilo napake vzemi iz `result.message`, ki ga vrne backend, sicer uporabi splošno slovensko sporočilo.

### Videz

- Komponente iz `@/components/ui/*` (`Button`, `Input`, `Label`, `Select`, `Table` …), ikone iz `lucide-react`.
- Vsebina je v karticah: `section` z `rounded-xl border border-slate-200 bg-white shadow-sm`. Postavitev (meni, širina) ureja `Layout.tsx`.
- Vsako polje obrazca ima `Label` s `htmlFor`, da je dostopno in da ga test najde z `getByLabelText`.
- Komponent v `src/components/ui/` ne spreminjaj ročno (shadcn). Nova se doda s `npx shadcn add <ime>`, samo po dogovoru z uporabnikom.

## 2. Pot (`src/App.tsx`)

- Strani za prijavljene dodaj znotraj poti z `AuthProvider` in `Layout`: `<Route path='mesecne-ure' element={<MonthlyHours />} />`.
- Pot je slovenska, z malimi črkami in vezaji (`/ure`, `/projekti/:id/detajli`).

## 3. Meni (`src/components/AppSidebar.tsx`)

- Dodaj `SidebarMenuItem` z ikono, `tooltip`, `isActive={pathname === "/pot"}` in `Link`.
- Vidnost po vlogi: `isAdmin` (`ADMIN`), `canViewProjects` (`ADMIN` ali `PROJECT_MANAGER`), brez pogoja za vse. Skrivanje v meniju ni zaščita. Pravice mora vedno preveriti tudi backend.
- Če spremeniš vidnost, posodobi `tests/AppSidebar.test.tsx`.

## 4. Test (`tests/<Ime>.test.tsx`)

Uporabi skill `pisanje-testov` (frontend del). Najmanj:
- prikaz podatkov iz lažnega odgovora backenda
- prazno stanje in napaka
- preusmeritev na `/login` ob 401
- razlike po vlogah (npr. izbira zaposlenega samo za `ADMIN`)

## 5. Preverjanje

```bash
cd BuildManager
npm run lint
npm test
npm run build      # tsc -b ujame napake tipov, ki jih Vitest ne
```

V brskalniku: če je na voljo MCP `playwright` in uporabnik ima zagnana backend in frontend, odpri `http://localhost:5173/<pot>`, preveri izris, interakcijo in napake v konzoli (`browser_console_messages`). Če se odpre prijava, prosi uporabnika, naj se prijavi v odprtem oknu. Gesla ne vpisuj sam.
