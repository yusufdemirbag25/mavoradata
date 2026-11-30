import { DatabaseSync } from "node:sqlite";
// Cloudflare D1'in küçük bir taklidi (node:sqlite üzerinde)
export function makeDB() {
  const db = new DatabaseSync(":memory:");
  class Stmt {
    constructor(sql) { this.sql = sql; this.args = []; }
    bind(...a) { const s = new Stmt(this.sql); s.args = a.map((x) => (x === undefined ? null : x)); return s; }
    async first() { const r = db.prepare(this.sql).get(...this.args); return r ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const r = db.prepare(this.sql).run(...this.args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
  }
  return {
    raw: db,
    prepare: (sql) => new Stmt(sql),
    async batch(stmts) {
      db.exec("BEGIN");
      try { const out = []; for (const s of stmts) out.push(await s.run()); db.exec("COMMIT"); return out; }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
}
