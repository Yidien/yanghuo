import { Capacitor } from '@capacitor/core';
import { CapacitorHttp, type HttpOptions } from '@capacitor/core';

const isNative = Capacitor.isNativePlatform();

export interface HttpRequestOptions {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  headers: Record<string, string>;
}

export async function httpRequest<T = unknown>(options: HttpRequestOptions): Promise<HttpResponse<T>> {
  if (isNative) {
    // Capacitor HTTP: bypasses CORS on native
    const capOptions: HttpOptions = {
      url: options.url,
      method: options.method || 'GET',
      headers: options.headers || {},
      data: options.body,
    };
    const response = await CapacitorHttp.request(capOptions);
    return {
      data: response.data as T,
      status: response.status,
      headers: response.headers || {},
    };
  } else {
    // Web: standard fetch
    const fetchOptions: RequestInit = {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    };
    if (options.body) {
      fetchOptions.body = JSON.stringify(options.body);
    }
    const response = await fetch(options.url, fetchOptions);
    const data = await response.json() as T;
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return { data, status: response.status, headers };
  }
}