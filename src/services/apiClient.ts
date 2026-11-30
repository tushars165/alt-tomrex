import axios, { AxiosHeaders } from "axios";

/** True when a real TOMREX server address is configured; otherwise the app runs on demo data. */
export const IS_LIVE = !!import.meta.env['VITE_API_BASE_URL'];

export const apiClient = axios.create({ baseURL: import.meta.env['VITE_API_BASE_URL'] || "/api" });

apiClient.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers);
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("AuthToken");
    if (token) headers.set("Authorization", `Basic ${token}`);
    headers.set("source", window.location.hostname);
    const group = localStorage.getItem("MessageGroupId");
    if (group) headers.set("MessageGroupId", group);
  }
  if (config.method?.toLowerCase() === "post" && !(config.data instanceof FormData)) headers.set("Content-Type", "application/json");
  config.headers = headers;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const msg = error?.response?.data?.Message ?? error?.message ?? "Server error";
    return Promise.reject(new Error(msg));
  },
);

/** POST helper: resolves the unwrapped body and rejects when the server reports Success === false. */
export async function post<T = Record<string, unknown>>(url: string, body?: unknown): Promise<T> {
  const data = (await apiClient.post(url, body ?? {})) as unknown as T & { Success?: boolean; Message?: string };
  if (data && data.Success === false) throw new Error(data.Message || "Request failed");
  return data;
}
