import { scrypt } from "node:crypto";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);

/** @param {string} password @param {Buffer} salt */
export function deriveStaffPassword(password, salt) {
  return deriveKey(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 });
}
