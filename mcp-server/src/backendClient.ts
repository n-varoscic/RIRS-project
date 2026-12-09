import type { Config } from "./config.js";

// Napaka, ki jo vrne backend ali ki nastane pri klicu backenda
export class BackendError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }

  describe() {
    return this.status
      ? `${this.status} ${this.code}: ${this.message}`
      : `${this.code}: ${this.message}`;
  }
}

// Manjkajoče nastavitve strežnika (poverilnice računa agenta)
export class ConfigError extends Error {
  describe() {
    return this.message;
  }
}

type Method = "GET" | "POST";

// Kliče backend BuildManager z računom agenta. Žeton hrani samo v pomnilniku.
export class BackendClient {
  private token: string | null = null;
  private expiresAt: number | null = null;
  private loggingIn: Promise<void> | null = null;

  constructor(private readonly config: Config) {}

  async request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    if (!this.token || this.isExpired()) await this.login();

    let response = await this.send(method, path, body, true);
    if (response.status === 401) {
      // Seja je potekla: ena ponovna prijava in ponovitev zahtevka
      this.token = null;
      await this.login();
      response = await this.send(method, path, body, true);
    }

    return this.parse<T>(response);
  }

  private isExpired() {
    // 30 sekund rezerve, da žeton ne poteče med zahtevkom
    return this.expiresAt !== null && Date.now() / 1000 >= this.expiresAt - 30;
  }

  private login() {
    // Sočasni zahtevki počakajo na isto prijavo
    this.loggingIn ??= this.doLogin().finally(() => {
      this.loggingIn = null;
    });
    return this.loggingIn;
  }

  private async doLogin() {
    const { email, password } = this.config;
    if (!email || !password) {
      throw new ConfigError(
        "Nastavite BUILDMANAGER_EMAIL in BUILDMANAGER_PASSWORD (glej mcp-server/README.md).",
      );
    }

    const response = await this.send(
      "POST",
      "/api/auth/login",
      { email, password },
      false,
    );
    const result = await this.parse<{
      accessToken?: string;
      expiresAt?: number | null;
    }>(response);

    if (!result.accessToken) {
      throw new BackendError(
        response.status,
        "LOGIN_FAILED",
        "Prijava računa agenta ni vrnila žetona.",
      );
    }

    this.token = result.accessToken;
    this.expiresAt = result.expiresAt ?? null;
  }

  private async send(
    method: Method,
    path: string,
    body: unknown,
    withToken: boolean,
  ) {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (withToken && this.token) headers.Authorization = `Bearer ${this.token}`;

    try {
      return await fetch(`${this.config.apiUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new BackendError(
        0,
        "BACKEND_UNAVAILABLE",
        `Backend BuildManager ni dosegljiv na ${this.config.apiUrl}.`,
      );
    }
  }

  private async parse<T>(response: Response): Promise<T> {
    const data = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };

    if (!response.ok) {
      throw new BackendError(
        response.status,
        data.code ?? "BACKEND_ERROR",
        data.message ?? "Backend je vrnil napako.",
      );
    }

    return data as T;
  }
}
