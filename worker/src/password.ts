// password_hash = hex(SHA-256(salt bytes || utf8(password))). scripts/account.mjs and the fixed
// check value in the tests follow the same rule (D-18).
function fromHex(hex: string) {
  return Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16))
}

export async function hashPassword(password: string, saltHex: string) {
  const data = new Uint8Array([...fromHex(saltHex), ...new TextEncoder().encode(password)])
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyPassword(password: string, saltHex: string, expectedHex: string) {
  const actual = fromHex(await hashPassword(password, saltHex))
  const expected = fromHex(expectedHex)
  return actual.length === expected.length && crypto.subtle.timingSafeEqual(actual, expected)
}
