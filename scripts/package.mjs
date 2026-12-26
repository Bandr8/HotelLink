// Builds dist/HotelLink: the compiled app plus its source. It runs with Node.js alone, with no npm install.
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), out = path.join(root, "dist", "HotelLink"), app = path.join(out, "app"), built = path.join(root, ".next", "standalone");
if (!existsSync(path.join(built, "server.js"))) throw new Error("Run `npm run build` first.");
rmSync(path.join(root, "dist"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(built, app, { recursive: true });
cpSync(path.join(root, ".next", "static"), path.join(app, ".next", "static"), { recursive: true });
cpSync(path.join(root, "public"), path.join(app, "public"), { recursive: true });
// Native image binaries are built for this machine and are not used by the app.
for (const x of ["node_modules/sharp", "node_modules/@img", "data", ".env"]) rmSync(path.join(app, x), { recursive: true, force: true });
cpSync(path.join(root, "scripts", "start.mjs"), path.join(out, "start.mjs"));
const sh = (args) => `#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Node.js is not installed. Install it from https://nodejs.org and try again."
  echo "ثبّت Node.js من https://nodejs.org ثم أعد المحاولة."
  exit 1
fi
exec node start.mjs${args}
`;
for (const [f, a] of [["start.command", ""], ["start-phone.command", " --phone"]]) { writeFileSync(path.join(out, f), sh(a)); chmodSync(path.join(out, f), 0o755); }
writeFileSync(path.join(out, "start-windows.bat"), "@echo off\r\ncd /d \"%~dp0\"\r\nnode start.mjs\r\npause\r\n");
const src = path.join(out, "source");
for (const f of ["src", "tests", "e2e", "scripts", "brand", "public", "package.json", "package-lock.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "vitest.config.ts", "playwright.config.ts", ".env.example", ".gitignore", "README.md", "Dockerfile"]) cpSync(path.join(root, f), path.join(src, f), { recursive: true });
cpSync(path.join(root, "guide.html"), path.join(out, "guide.html"));
for (const f of ["logo", "HotelLink-brand-guide.pdf"]) cpSync(path.join(root, "brand", f), path.join(out, "brand", f), { recursive: true });
execFileSync("zip", ["-qr", "HotelLink.zip", "HotelLink"], { cwd: path.join(root, "dist") });
console.log("dist/HotelLink.zip");
