const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
}
export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
}
interface ApiEnvelope<T> { data: T }

export async function apiRequest<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers, credentials: 'include' });
  if (response.status === 204) return undefined as T;
  const payload = await response.json() as ApiEnvelope<T> & { error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message ?? 'The request could not be completed');
  return payload.data;
}
