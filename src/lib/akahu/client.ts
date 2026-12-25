/**
 * Minimal read-only Akahu API client (Personal App).
 * Tokens come from server env only — never expose them to the browser or logs.
 * Docs: https://developers.akahu.nz/
 */

const AKAHU_API_URL = "https://api.akahu.io/v1";
const MAX_RETRIES = 4;

export interface AkahuAccount {
  _id: string;
  _connection?: string;
  name: string;
  status: string;
  formatted_account?: string;
  type?: string;
  balance?: { current?: number; available?: number; currency?: string };
  refreshed?: { balance?: string; transactions?: string };
}

export interface AkahuTransaction {
  _id: string;
  _account: string;
  _connection?: string;
  date: string;
  description: string;
  amount: number;
  balance?: number;
  type?: string;
  merchant?: { _id?: string; name?: string };
  category?: { _id?: string; name?: string };
  meta?: {
    particulars?: string;
    code?: string;
    reference?: string;
    other_account?: string;
  };
}

export class AkahuError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly kind: "auth" | "rate_limit" | "not_found" | "other"
  ) {
    super(message);
    this.name = "AkahuError";
  }
}

export function isAkahuConfigured(): boolean {
  return Boolean(
    process.env.AKAHU_APP_TOKEN?.trim() && process.env.AKAHU_USER_TOKEN?.trim()
  );
}

function headers(): HeadersInit {
  const appToken = process.env.AKAHU_APP_TOKEN?.trim();
  const userToken = process.env.AKAHU_USER_TOKEN?.trim();
  if (!appToken || !userToken) {
    throw new AkahuError("Akahu is not configured", 0, "auth");
  }
  return {
    Authorization: `Bearer ${userToken}`,
    "X-Akahu-Id": appToken,
    Accept: "application/json",
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(
  path: string,
  init: { method?: "GET" | "POST"; query?: Record<string, string | undefined> } = {}
): Promise<T> {
  const url = new URL(`${AKAHU_API_URL}${path}`);
  for (const [key, value] of Object.entries(init.query ?? {})) {
    if (value) url.searchParams.set(key, value);
  }

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: init.method ?? "GET",
      headers: headers(),
      cache: "no-store",
    });

    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const waitMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 60_000)
          : 2 ** attempt * 2000;
      await sleep(waitMs);
      continue;
    }

    if (res.status >= 500 && attempt < 2) {
      await sleep(2 ** attempt * 1000);
      continue;
    }

    const body = (await res.json().catch(() => null)) as
      | { success?: boolean; message?: string }
      | null;

    if (!res.ok || body?.success === false) {
      // Akahu error messages never contain tokens; keep them short anyway.
      const message = (body?.message ?? `Akahu request failed (${res.status})`).slice(0, 200);
      const kind =
        res.status === 401 || res.status === 403
          ? "auth"
          : res.status === 429
            ? "rate_limit"
            : res.status === 404
              ? "not_found"
              : "other";
      throw new AkahuError(message, res.status, kind);
    }

    return body as T;
  }
}

export async function listAccounts(): Promise<AkahuAccount[]> {
  const body = await request<{ items: AkahuAccount[] }>("/accounts");
  return body.items ?? [];
}

/** Settled transactions for one account in [start, end], following cursor pagination. */
export async function listAccountTransactions(
  accountId: string,
  start: Date,
  end: Date
): Promise<AkahuTransaction[]> {
  const items: AkahuTransaction[] = [];
  let cursor: string | undefined;

  do {
    const body = await request<{
      items: AkahuTransaction[];
      cursor?: { next?: string | null };
    }>(`/accounts/${encodeURIComponent(accountId)}/transactions`, {
      query: { start: start.toISOString(), end: end.toISOString(), cursor },
    });
    items.push(...(body.items ?? []));
    cursor = body.cursor?.next ?? undefined;
  } while (cursor);

  return items;
}

/** Ask Akahu to refresh data from the bank. Rate-limited by Akahu — failures are non-fatal. */
export async function requestRefresh(): Promise<boolean> {
  try {
    await request("/refresh", { method: "POST" });
    return true;
  } catch {
    return false;
  }
}
