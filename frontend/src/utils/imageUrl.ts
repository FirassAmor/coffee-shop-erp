/**
 * Resolves image URLs that may be relative paths from the upload endpoint.
 * Uploaded images are stored at /uploads/images/... on the backend,
 * so they need the API host prepended when the frontend runs on a different port.
 */
export function resolveImageUrl(url: string | undefined | null): string | undefined {
  if (!url) {
    return undefined;
  }
  if (url.startsWith('/uploads/')) {
    const apiUrl = import.meta.env.VITE_API_URL || '/api/v1';
    const baseUrl = apiUrl.replace(/\/api\/v1$/, '');
    return baseUrl + url;
  }
  return url;
}
