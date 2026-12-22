/** Email address helpers shared by the server and the sign-in form. */

// Printable ASCII with one "@" and a dotted domain. Loose on purpose: the code
// we send proves the address is real, this only catches typos.
const EMAIL_RE = /^(?=[\x21-\x7E]+$)[^@]+@[^@[\]]+\.[^@.]+$/;

/** Trimmed and lower-cased: the form accounts are looked up by. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value);
}
