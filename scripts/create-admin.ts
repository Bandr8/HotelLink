// Creates the first platform administrator: npm run create-admin -- you@example.com "Full name"
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/server/auth";
import { db } from "../src/server/db";
const [email, name] = process.argv.slice(2);
if (!email?.includes("@") || !name) { console.error('Usage: npm run create-admin -- you@example.com "Full name"'); process.exit(1); }
const d = await db(), password = randomBytes(12).toString("base64url");
await d.query("insert into users(name,email,password_hash,platform_role,must_change_password) values ($1,$2,$3,'platform_admin',true)", [name, email.toLowerCase(), await hashPassword(password)]);
console.log(`Temporary password (shown once): ${password}`);
await d.close();
