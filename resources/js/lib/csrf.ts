export function getXsrfToken(): string {
    const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
}

export function csrfHeaders(): Record<string, string> {
    const token = getXsrfToken();
    return token ? { 'X-XSRF-TOKEN': token } : {};
}
