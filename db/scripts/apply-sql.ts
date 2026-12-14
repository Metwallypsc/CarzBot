import { neon } from "@neondatabase/serverless";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Splits a SQL file into individual statements on top-level semicolons,
// while treating anything between a pair of `$$` markers (dollar-quoted
// function bodies) as opaque so semicolons inside them aren't split on.
// Neon's HTTP driver only executes one statement per call, so files with
// multiple statements (e.g. CREATE FUNCTION + CREATE TRIGGER) need this.
function splitStatements(sqlText: string): string[] {
  // Strip full-line comments first. Filtering them out *after* splitting is
  // wrong: a leading comment line followed by real SQL (no blank line/semicolon
  // between them) is still one statement, and checking only the start of that
  // combined block would (and did) drop the real SQL along with the comment.
  const withoutComments = sqlText
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  const statements: string[] = [];
  let current = "";
  let inDollarQuote = false;

  for (let i = 0; i < withoutComments.length; i++) {
    const twoChars = withoutComments.slice(i, i + 2);
    if (twoChars === "$$") {
      inDollarQuote = !inDollarQuote;
      current += twoChars;
      i++;
      continue;
    }
    const char = withoutComments[i];
    if (char === ";" && !inDollarQuote) {
      statements.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) statements.push(current.trim());

  return statements.filter((s) => s.length > 0);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  const stage = process.argv[2];
  if (stage !== "pre" && stage !== "post") {
    throw new Error('Usage: tsx apply-sql.ts <pre|post>. "pre" runs before drizzle-kit migrate (extensions), "post" runs after (triggers that depend on migrated tables).');
  }

  const sql = neon(process.env.DATABASE_URL);
  const dir = path.join(__dirname, "..", "sql", stage);
  // Optional 3rd argument restricts the run to files whose name contains it (e.g. `post 0010`), so a single additive migration can be applied alone.
  const only = process.argv[3];
  if (only && !/^\d{4}$/.test(only)) throw new Error("Expected four-digit patch number");
  const files = readdirSync(dir).filter(f => f.endsWith(".sql") && (!only || f.startsWith(only+"_"))).sort();
  if (!files.length || (only && files.length !== 1)) throw new Error("Patch not found or ambiguous");

  for (const file of files) {
    const contents = readFileSync(path.join(dir, file), "utf8");
    const statements = splitStatements(contents);
    console.log(`Applying ${file} (${statements.length} statement(s))...`);
    await sql.transaction(statements.map(statement => sql.query(statement)));
  }
  console.log("Done.");
}

main().catch((err) => {
  console.error("Database migration failed", err?.code || err?.name);
  process.exit(1);
});
