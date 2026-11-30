export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    throw Error(
      typeof value?.detail === "string"
        ? value.detail
        : value?.detail?.message ||
            value?.message ||
            `Request failed (${response.status})`,
    );
  }
  return response.json();
}
