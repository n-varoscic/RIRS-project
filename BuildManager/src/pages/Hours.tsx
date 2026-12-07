import { useEffect, useState, type FormEvent } from "react";
import { Clock3 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AssignedProject = {
  id_Projekt: number;
  naziv: string;
  status: string;
};

type HourEntry = {
  id_Ure: number;
  datum: string;
  steviloUr: number;
  urnaPostavka: number;
  projekt: {
    id_Projekt: number;
    naziv: string;
  };
  zaposleni?: {
    id_Zaposleni: number;
    ime: string;
    priimek: string;
  };
};

type HoursSummary = {
  projekti: { id_Projekt: number; naziv: string; steviloUr: number }[];
  skupajUr: number;
};

type Employee = {
  id_Zaposleni: number;
  ime: string;
  priimek: string;
  aktiven: boolean;
};

// Rezultat nalaganja evidence; key pove, za kateri zahtevek je
type MonthlyResult = {
  key: string;
  hours: HourEntry[];
  summary: HoursSummary;
  error: string;
};

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

const monthNames = [
  "januar",
  "februar",
  "marec",
  "april",
  "maj",
  "junij",
  "julij",
  "avgust",
  "september",
  "oktober",
  "november",
  "december",
];

const emptySummary: HoursSummary = { projekti: [], skupajUr: 0 };

// Nativni select z videzom komponente Input
const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

function today() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function getUserRole() {
  try {
    const user = JSON.parse(localStorage.getItem("user") ?? "null") as {
      vloga?: string;
    } | null;
    return user?.vloga;
  } catch {
    return undefined;
  }
}

function authorizationHeader() {
  return {
    Authorization: `Bearer ${localStorage.getItem("accessToken") ?? ""}`,
  };
}

function formatHours(hours: number) {
  return hours.toLocaleString("sl-SI");
}

// Slovenska oblika: 1 ura, 2 uri, 3 ure, 5 ur, pri decimalnem številu 6,5 ure
function formatHoursLabel(hours: number) {
  const value = formatHours(hours);
  if (!Number.isInteger(hours)) return `${value} ure`;

  const lastTwoDigits = Math.abs(hours) % 100;
  if (lastTwoDigits === 1) return `${value} ura`;
  if (lastTwoDigits === 2) return `${value} uri`;
  if (lastTwoDigits === 3 || lastTwoDigits === 4) return `${value} ure`;
  return `${value} ur`;
}

function clearSession() {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("expiresAt");
  localStorage.removeItem("user");
}

export default function Hours() {
  const navigate = useNavigate();
  // Vloga določa samo prikaz, pravice preveri backend
  const [isAdmin] = useState(() => getUserRole() === "ADMIN");
  const [projects, setProjects] = useState<AssignedProject[]>([]);
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState(today);
  const [hours, setHours] = useState("");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [employeeId, setEmployeeId] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesError, setEmployeesError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [monthlyResult, setMonthlyResult] = useState<MonthlyResult | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");

  const hoursQuery = new URLSearchParams(
    isAdmin && employeeId ? { month, employeeId } : { month },
  ).toString();
  const requestKey = `${hoursQuery}#${reloadKey}`;

  useEffect(() => {
    // Administrator ur ne vnaša, zato dodeljenih projektov ne potrebuje
    if (isAdmin) return;

    const controller = new AbortController();

    async function loadAssignedProjects() {
      try {
        const response = await fetch(`${apiUrl}/api/projects/assigned`, {
          headers: authorizationHeader(),
          signal: controller.signal,
        });

        if (response.status === 401) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }

        const result = (await response.json()) as {
          projects?: AssignedProject[];
          message?: string;
        };

        if (!response.ok || !result.projects) {
          setPageError(
            result.message ?? "Dodeljenih projektov ni mogoče pridobiti.",
          );
          return;
        }

        setProjects(result.projects);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setPageError("Povezava s strežnikom ni uspela.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadAssignedProjects();
    return () => controller.abort();
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;

    const controller = new AbortController();

    async function loadEmployees() {
      try {
        const response = await fetch(`${apiUrl}/api/employees`, {
          headers: authorizationHeader(),
          signal: controller.signal,
        });

        if (response.status === 401) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }

        const result = (await response.json()) as {
          employees?: Employee[];
          message?: string;
        };

        if (!response.ok || !result.employees) {
          setEmployeesError(
            result.message ?? "Seznama zaposlenih ni mogoče pridobiti.",
          );
          return;
        }

        setEmployees(result.employees);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setEmployeesError("Povezava s strežnikom ni uspela.");
        }
      }
    }

    void loadEmployees();
    return () => controller.abort();
  }, [isAdmin, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${hoursQuery}#${reloadKey}`;

    async function loadMonthlyHours() {
      try {
        const response = await fetch(`${apiUrl}/api/hours?${hoursQuery}`, {
          headers: authorizationHeader(),
          signal: controller.signal,
        });

        if (response.status === 401) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }

        const result = (await response.json()) as {
          hours?: HourEntry[];
          summary?: HoursSummary;
          message?: string;
        };

        if (!response.ok || !result.hours || !result.summary) {
          setMonthlyResult({
            key,
            hours: [],
            summary: emptySummary,
            error: result.message ?? "Evidentiranih ur ni mogoče pridobiti.",
          });
          return;
        }

        setMonthlyResult({
          key,
          hours: result.hours,
          summary: result.summary,
          error: "",
        });
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setMonthlyResult({
            key,
            hours: [],
            summary: emptySummary,
            error: "Povezava s strežnikom ni uspela.",
          });
        }
      }
    }

    void loadMonthlyHours();
    return () => controller.abort();
  }, [hoursQuery, reloadKey, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setMessage("");

    const parsedHours = Number(hours);
    if (!projectId) {
      setFormError("Izberite projekt, za katerega vpisujete ure.");
      return;
    }
    if (!date) {
      setFormError("Izberite datum opravljenega dela.");
      return;
    }
    if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
      setFormError("Število ur mora biti večje od 0 in največ 24.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${apiUrl}/api/hours`, {
        method: "POST",
        headers: {
          ...authorizationHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idProjekt: Number(projectId),
          datum: date,
          steviloUr: parsedHours,
        }),
      });

      if (response.status === 401) {
        clearSession();
        navigate("/login", { replace: true });
        return;
      }

      const result = (await response.json()) as {
        hour?: HourEntry;
        message?: string;
      };

      if (!response.ok || !result.hour) {
        setFormError(
          result.message ?? "Delovnih ur trenutno ni mogoče shraniti.",
        );
        return;
      }

      // Seznam in seštevke za izbrani mesec ponovno naloži backend
      if (result.hour.datum.startsWith(month)) {
        setReloadKey((key) => key + 1);
      }
      setHours("");
      setMessage("Delovne ure so bile uspešno shranjene.");
    } catch {
      setFormError("Povezava s strežnikom ni uspela.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentYear = Number(today().slice(0, 4));
  const years = Array.from({ length: 6 }, (_, index) => currentYear - 4 + index);
  const isMonthlyResultCurrent = monthlyResult?.key === requestKey;

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-2xl font-bold text-slate-900'>
          {isAdmin ? "Evidenca delovnih ur" : "Moje delovne ure"}
        </h1>
        <p className='mt-1 text-sm text-slate-600'>
          {isAdmin
            ? "Preglejte mesečne ure vseh zaposlenih ali izbranega zaposlenega."
            : "Vnesite opravljene ure za projekt, na katerega ste dodeljeni."}
        </p>
      </div>

      {!isAdmin && (
        <section className='rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6'>
          <div className='mb-6 flex items-center gap-3'>
            <div className='rounded-lg bg-slate-100 p-2 text-slate-700'>
              <Clock3 className='size-5' />
            </div>
            <div>
              <h2 className='font-semibold text-slate-900'>Nov vnos</h2>
              <p className='text-sm text-slate-500'>
                Izberite projekt, datum in število opravljenih ur.
              </p>
            </div>
          </div>

          {pageError ? (
            <p
              className='rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'
              role='alert'>
              {pageError}
            </p>
          ) : (
            <form className='space-y-5' onSubmit={handleSubmit}>
              <div className='grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]'>
                <div className='space-y-2'>
                  <Label htmlFor='project'>Projekt</Label>
                  <Select
                    value={projectId}
                    onValueChange={setProjectId}
                    disabled={
                      isLoading || isSubmitting || projects.length === 0
                    }>
                    <SelectTrigger id='project' className='w-full'>
                      <SelectValue
                        placeholder={
                          isLoading
                            ? "Nalaganje projektov ..."
                            : "Izberite projekt"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem
                          key={project.id_Projekt}
                          value={String(project.id_Projekt)}>
                          {project.naziv}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!isLoading && projects.length === 0 && (
                    <p className='text-xs text-amber-700'>
                      Trenutno niste dodeljeni nobenemu projektu.
                    </p>
                  )}
                </div>

                <div className='space-y-2'>
                  <Label htmlFor='date'>Datum</Label>
                  <Input
                    id='date'
                    type='date'
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className='space-y-2'>
                  <Label htmlFor='hours'>Število ur</Label>
                  <Input
                    id='hours'
                    type='number'
                    min='0.01'
                    max='24'
                    step='0.01'
                    placeholder='npr. 8'
                    value={hours}
                    onChange={(event) => setHours(event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
              </div>

              {formError && (
                <p
                  className='rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'
                  role='alert'>
                  {formError}
                </p>
              )}
              {message && (
                <p
                  className='rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700'
                  role='status'>
                  {message}
                </p>
              )}

              <div className='flex justify-end'>
                <Button
                  type='submit'
                  disabled={isLoading || isSubmitting || projects.length === 0}>
                  {isSubmitting ? "Shranjevanje ..." : "Shrani vnos"}
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      <section className='rounded-xl border border-slate-200 bg-white shadow-sm'>
        <div className='flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6'>
          <h2 className='font-semibold capitalize text-slate-900'>
            {monthNames[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
          </h2>

          <div className='flex flex-wrap items-end gap-3'>
            {isAdmin && (
              <div className='space-y-1'>
                <Label htmlFor='employee'>Zaposleni</Label>
                <select
                  id='employee'
                  className={selectClassName}
                  value={employeeId}
                  onChange={(event) => setEmployeeId(event.target.value)}>
                  <option value=''>Vsi zaposleni</option>
                  {employees.map((employee) => (
                    <option
                      key={employee.id_Zaposleni}
                      value={String(employee.id_Zaposleni)}>
                      {employee.priimek} {employee.ime}
                      {employee.aktiven ? "" : " (neaktiven)"}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className='space-y-1'>
              <Label htmlFor='month'>Mesec</Label>
              <select
                id='month'
                className={selectClassName}
                value={month.slice(5)}
                onChange={(event) =>
                  setMonth(`${month.slice(0, 4)}-${event.target.value}`)
                }>
                {monthNames.map((name, index) => (
                  <option key={name} value={String(index + 1).padStart(2, "0")}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className='space-y-1'>
              <Label htmlFor='year'>Leto</Label>
              <select
                id='year'
                className={selectClassName}
                value={month.slice(0, 4)}
                onChange={(event) =>
                  setMonth(`${event.target.value}-${month.slice(5)}`)
                }>
                {years.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {employeesError && (
          <p
            className='mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:mx-6'
            role='alert'>
            {employeesError}
          </p>
        )}

        <MonthlyOverview
          isLoading={!isMonthlyResultCurrent}
          result={isMonthlyResultCurrent ? monthlyResult : null}
          showEmployee={isAdmin}
        />
      </section>
    </div>
  );
}

function MonthlyOverview({
  isLoading,
  result,
  showEmployee,
}: {
  isLoading: boolean;
  result: MonthlyResult | null;
  showEmployee: boolean;
}) {
  const columnCount = showEmployee ? 4 : 3;

  if (result?.error) {
    return (
      <p
        className='m-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'
        role='alert'>
        {result.error}
      </p>
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Datum</TableHead>
            {showEmployee && <TableHead>Zaposleni</TableHead>}
            <TableHead>Projekt</TableHead>
            <TableHead className='text-right'>Ure</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading || !result ? (
            <TableRow>
              <TableCell
                colSpan={columnCount}
                className='text-center text-slate-500'>
                Nalaganje evidence ...
              </TableCell>
            </TableRow>
          ) : result.hours.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columnCount}
                className='text-center text-slate-500'>
                V izbranem mesecu ni evidentiranih ur.
              </TableCell>
            </TableRow>
          ) : (
            result.hours.map((entry) => (
              <TableRow key={entry.id_Ure}>
                <TableCell>
                  {new Intl.DateTimeFormat("sl-SI").format(
                    new Date(`${entry.datum}T00:00:00`),
                  )}
                </TableCell>
                {showEmployee && (
                  <TableCell>
                    {entry.zaposleni
                      ? `${entry.zaposleni.ime} ${entry.zaposleni.priimek}`
                      : ""}
                  </TableCell>
                )}
                <TableCell className='font-medium'>
                  {entry.projekt.naziv}
                </TableCell>
                <TableCell className='text-right'>
                  {formatHours(entry.steviloUr)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {!isLoading && result && (
        <div className='flex flex-col gap-2 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6'>
          <p className='text-sm text-slate-600'>
            {result.summary.projekti
              .map(
                (project) =>
                  `${project.naziv}: ${formatHoursLabel(project.steviloUr)}`,
              )
              .join(" · ")}
          </p>
          <p className='font-semibold text-slate-900'>
            Skupaj: {formatHoursLabel(result.summary.skupajUr)}
          </p>
        </div>
      )}
    </>
  );
}
