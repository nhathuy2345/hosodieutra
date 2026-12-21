async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function createAdminSessionToken(username: string, secret: string) {
  return sha256(`${username}:${secret}`);
}

export async function isAdminSessionValid(token: string | undefined) {
  const username = process.env.ADMIN_USERNAME;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!token || !username || !secret) return false;
  return token === (await createAdminSessionToken(username, secret));
}
