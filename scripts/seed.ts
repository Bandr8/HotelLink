// Creates the schema and loads the labelled demo data: DEMO_MODE=1 npm run seed
import { db } from "../src/server/db";
process.env.DEMO_MODE = "1";
const d = await db();
const { n } = await d.one("select count(*) n from hotels");
console.log(`Database ready (${d.kind}): ${n} hotels`);
await d.close();
