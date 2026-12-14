import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Build workers can import routes without database credentials. At runtime
// a missing configuration must fail closed on the first query.
const connect = (url: string) => neon(url);
const unavailable = () => { throw new Error("DATABASE_URL is not set"); };
export const sqlClient = process.env.DATABASE_URL
  ? connect(process.env.DATABASE_URL)
  : new Proxy(unavailable, { get: unavailable }) as unknown as ReturnType<typeof connect>;

const initialize = () => drizzle(sqlClient, { schema });
export const db = process.env.DATABASE_URL
  ? initialize()
  : new Proxy({} as ReturnType<typeof initialize>, { get: unavailable });
