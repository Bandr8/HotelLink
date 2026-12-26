// Starts the built app. Works from the source tree (after `npm run build`) and from the packaged folder.
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 12)) {
  console.error(`\nتحتاج المنصة إلى Node.js 20.12 أو أحدث، والمثبت لديك ${process.versions.node}. حمّله من https://nodejs.org\nNode.js 20.12 or newer is required.\n`);
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.basename(here) === "scripts" ? path.dirname(here) : here;
const packaged = existsSync(path.join(root, "app", "server.js"));
const app = packaged ? path.join(root, "app") : path.join(root, ".next", "standalone");
if (!existsSync(path.join(app, "server.js"))) {
  console.error("\nلم تُبنَ المنصة بعد. شغّل: npm run build\n");
  process.exit(1);
}
if (!packaged) {
  cpSync(path.join(root, ".next", "static"), path.join(app, ".next", "static"), { recursive: true });
  cpSync(path.join(root, "public"), path.join(app, "public"), { recursive: true });
}
const envFile = path.join(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);
// The packaged copy is a local demonstration. A real deployment sets its own environment.
if (packaged) process.env.DEMO_MODE ??= "1";

// Only this computer can open the app unless --phone (or HOST) opens it to the local network.
const phone = process.argv.includes("--phone");
const host = process.env.HOST || (phone ? "0.0.0.0" : "127.0.0.1");
const lan = Object.values(os.networkInterfaces()).flat().find((n) => n.family === "IPv4" && !n.internal)?.address;
const free = (port) => new Promise((ok) => {
  const s = net.createServer().once("error", () => ok(false)).once("listening", () => s.close(() => ok(true)));
  s.listen(port, host);
});
let port = Number(process.env.PORT) || 3000;
if (!process.env.PORT) while (!(await free(port))) port++;

const data = process.env.DATA_DIR || path.join(root, "data");
mkdirSync(data, { recursive: true });
const url = `http://${phone && lan ? lan : "localhost"}:${port}`;
const child = spawn(process.execPath, ["server.js"], {
  cwd: app,
  stdio: ["ignore", "pipe", "inherit"],
  env: { ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: host, DATA_DIR: path.resolve(data) },
});
child.stdout.on("data", (b) => process.env.VERBOSE && process.stdout.write(b));
child.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));

console.log("\nHotelLink: starting...  يجري التشغيل");
const until = Date.now() + 90_000;
for (;;) {
  try {
    if ((await fetch(`http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${port}/api/health`)).ok) break;
  } catch {}
  if (Date.now() > until) {
    console.error("تعذر التشغيل خلال 90 ثانية.");
    child.kill();
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 300));
}
console.log(`\n  HotelLink is running:  ${url}\n  المنصة تعمل الآن. افتح الرابط أعلاه إن لم يفتح المتصفح وحده.\n\n  Keep this window open. Press Control + C to stop.\n  اترك هذه النافذة مفتوحة أثناء الاستخدام.\n${phone ? "  لفتحها من الجوال: يجب أن يكون على شبكة الواي فاي نفسها.\n" : ""}`);
if (packaged && !process.env.NO_OPEN) {
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
