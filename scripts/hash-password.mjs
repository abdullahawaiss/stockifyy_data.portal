// Usage: npm run hash-password -- "my password"
// Paste the output after "email:" in PORTAL_USERS, e.g. me@site.com:scrypt$...
import { randomBytes, scryptSync } from "crypto";

const pw = process.argv[2];
if (!pw) { console.error('Usage: npm run hash-password -- "password"'); process.exit(1); }
const salt = randomBytes(16).toString("hex");
console.log(`scrypt$${salt}$${scryptSync(pw, salt, 32).toString("hex")}`);
