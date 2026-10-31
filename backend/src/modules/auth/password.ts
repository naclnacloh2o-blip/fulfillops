import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}
export const SCRYPT_PARAMETERS = Object.freeze({
  N: 32_768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
  keyLength: 32,
  saltLength: 16,
});
const HASH_PATTERN =
  /^scrypt\$v=1\$N=(\d+)\$r=(\d+)\$p=(\d+)\$maxmem=(\d+)\$salt=([A-Za-z0-9_-]+)\$hash=([A-Za-z0-9_-]+)$/;
export const DUMMY_PASSWORD_HASH =
  "scrypt$v=1$N=32768$r=8$p=3$maxmem=67108864$salt=ZnVsZmlsbG9wcy1kdW1teQ$hash=uZDsllpclqAHoETZpAkfhCpHQ6dfwORJTnf0V9KYWmI";

interface ParsedHash {
  N: number;
  r: number;
  p: number;
  maxmem: number;
  salt: Buffer;
  expected: Buffer;
}

function decodeCanonicalBase64Url(value: string): Buffer | null {
  try {
    const decoded = Buffer.from(value, "base64url");
    return decoded.toString("base64url") === value ? decoded : null;
  } catch {
    return null;
  }
}

function parsePasswordHash(encodedHash: string): ParsedHash | null {
  const match = HASH_PATTERN.exec(encodedHash);
  if (!match) return null;
  const [, n, r, p, maxmem, saltText, hashText] = match;
  const salt = decodeCanonicalBase64Url(saltText);
  const expected = decodeCanonicalBase64Url(hashText);
  const parsed = {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: Number(maxmem),
    salt,
    expected,
  };
  if (
    !salt ||
    salt.length !== SCRYPT_PARAMETERS.saltLength ||
    !expected ||
    expected.length !== SCRYPT_PARAMETERS.keyLength ||
    !Number.isSafeInteger(parsed.N) ||
    !Number.isSafeInteger(parsed.r) ||
    !Number.isSafeInteger(parsed.p) ||
    !Number.isSafeInteger(parsed.maxmem) ||
    parsed.N !== SCRYPT_PARAMETERS.N ||
    parsed.r !== SCRYPT_PARAMETERS.r ||
    parsed.p !== SCRYPT_PARAMETERS.p ||
    parsed.maxmem !== SCRYPT_PARAMETERS.maxmem
  )
    return null;
  return parsed as ParsedHash;
}

export async function hashPassword(password: string): Promise<string> {
  const { N, r, p, maxmem, keyLength, saltLength } = SCRYPT_PARAMETERS;
  const salt = randomBytes(saltLength);
  const derived = await scryptAsync(password, salt, keyLength, {
    N,
    r,
    p,
    maxmem,
  });
  return [
    "scrypt",
    "v=1",
    `N=${N}`,
    `r=${r}`,
    `p=${p}`,
    `maxmem=${maxmem}`,
    `salt=${salt.toString("base64url")}`,
    `hash=${derived.toString("base64url")}`,
  ].join("$");
}

export async function verifyPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  const parsed = parsePasswordHash(encodedHash);
  if (!parsed) return false;
  try {
    const actual = await scryptAsync(
      password,
      parsed.salt,
      parsed.expected.length,
      { N: parsed.N, r: parsed.r, p: parsed.p, maxmem: parsed.maxmem },
    );
    return timingSafeEqual(actual, parsed.expected);
  } catch {
    return false;
  }
}
