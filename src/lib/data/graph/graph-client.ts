import { AuthRequiredError, DataSourceError, NotFoundError } from "../errors";

const GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0";
const RETRYABLE = new Set([429, 503, 504]);
const MAX_RETRIES = 3;

export class GraphError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "GraphError";
  }
}

type RequestOptions = {
  /** JSON request body. */
  json?: unknown;
  /** Raw request body (e.g. file upload) and its content type. */
  body?: BodyInit;
  contentType?: string;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Minimal Microsoft Graph client: bearer auth, JSON or binary bodies, retries with `Retry-After`, readable errors. */
export class GraphClient {
  constructor(private readonly accessToken: string) {}

  async get<T>(path: string): Promise<T> {
    return parseJson<T>(await this.send("GET", path));
  }
  async post<T>(path: string, json?: unknown): Promise<T> {
    return parseJson<T>(await this.send("POST", path, { json }));
  }
  async patch<T>(path: string, json: unknown): Promise<T> {
    return parseJson<T>(await this.send("PATCH", path, { json }));
  }
  async delete(path: string): Promise<void> {
    await this.send("DELETE", path);
  }
  /** Uploads a file's content (simple upload, up to 250 MB). */
  async put<T>(path: string, body: BodyInit, contentType: string): Promise<T> {
    return parseJson<T>(await this.send("PUT", path, { body, contentType }));
  }
  /** Downloads a file's content (Graph redirects to a pre-authenticated URL, which fetch follows). */
  async download(path: string): Promise<ArrayBuffer> {
    return (await this.send("GET", path)).arrayBuffer();
  }

  private async send(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.accessToken}` };
    let body: BodyInit | undefined;
    if (options.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    } else if (options.body !== undefined) {
      headers["Content-Type"] = options.contentType ?? "application/octet-stream";
      body = options.body;
    }

    for (let attempt = 0; ; attempt++) {
      const response = await fetch(`${GRAPH_BASE_URL}${path}`, { method, headers, body, cache: "no-store" });

      if (RETRYABLE.has(response.status) && attempt < MAX_RETRIES) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2 ** attempt * 1000);
        continue;
      }
      if (!response.ok) throw await toGraphError(response);
      return response;
    }
  }
}

async function parseJson<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function toGraphError(response: Response): Promise<GraphError> {
  let code = "unknown";
  let message = response.statusText;
  try {
    const payload = (await response.json()) as { error?: { code?: string; message?: string } };
    code = payload.error?.code ?? code;
    message = payload.error?.message ?? message;
  } catch {
    // Body was not JSON; keep the status text.
  }
  return new GraphError(response.status, code, message);
}

/** Converts Graph failures into the app's error types with messages that are safe to show. */
export function toDataSourceError(error: unknown): Error {
  if (!(error instanceof GraphError)) return error as Error;
  switch (error.status) {
    case 401:
      return new AuthRequiredError();
    case 403:
      return new DataSourceError(
        "You don't have access to this workbook. Ask its owner to share it with you.",
        { cause: error },
      );
    case 404:
      return new NotFoundError("The workbook or entry could not be found. It may have been moved, deleted or unshared.");
    case 409:
    case 423:
      return new DataSourceError(
        "The workbook is busy or locked by another editor. Please try again in a moment.",
        { cause: error },
      );
    default:
      return new DataSourceError(`Microsoft Graph error (${error.status}): ${error.message}`, {
        cause: error,
      });
  }
}
