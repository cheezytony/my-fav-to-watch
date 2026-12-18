import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service.js';

/** An upstream call that failed: network error, timeout or a non-2xx answer. */
export class UpstreamError extends Error {
  constructor(
    readonly source: string,
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'UpstreamError';
  }
}

export type JsonRequest = { source: string; url: string; headers?: Record<string, string> };

export type FormRequest = JsonRequest & { form: Record<string, string> };

/** The one place outbound HTTP happens, so tests swap it for a fake and every call gets a timeout. */
@Injectable()
export class HttpClient {
  constructor(private readonly config: AppConfigService) {}

  getJson<T>({ source, url, headers }: JsonRequest): Promise<T> {
    return this.send<T>(source, url, { headers: { Accept: 'application/json', ...headers } });
  }

  /** A form POST that answers JSON, such as an OAuth token request. */
  postForm<T>({ source, url, headers, form }: FormRequest): Promise<T> {
    return this.send<T>(source, url, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
      body: new URLSearchParams(form).toString(),
    });
  }

  private async send<T>(source: string, url: string, init: RequestInit): Promise<T> {
    let response: Response;

    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(this.config.get('UPSTREAM_TIMEOUT_MS')) });
    } catch (error) {
      throw new UpstreamError(source, null, error instanceof Error ? error.message : 'request failed');
    }

    if (!response.ok) {
      throw new UpstreamError(source, response.status, `${source} answered ${response.status}`);
    }

    return (await response.json()) as T;
  }
}
