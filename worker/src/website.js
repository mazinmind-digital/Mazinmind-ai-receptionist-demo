import { DurableObject } from "cloudflare:workers";
import { handleWebsiteRequest } from "./website-router.js";

// Only validated inference reservations reach this global daily budget object, never messages or leads.
const DAILY_CAP = 100;
const MINUTE_CAP = 8;
export class InferenceBudget extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => { this.sql.exec("CREATE TABLE IF NOT EXISTS budget (id INTEGER PRIMARY KEY, day TEXT NOT NULL, minute INTEGER NOT NULL, daily INTEGER NOT NULL, per_minute INTEGER NOT NULL)"); });
  }
  async reserve() {
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const minute = Math.floor(now / 60000);
    const row = [...this.sql.exec("SELECT day, minute, daily, per_minute FROM budget WHERE id = 1")][0];
    const daily = row?.day === day ? row.daily : 0;
    const perMinute = row?.minute === minute ? row.per_minute : 0;
    if (daily >= DAILY_CAP || perMinute >= MINUTE_CAP) return false;
    // Synchronous SQLite access in one globally named object: no async gap between read and increment.
    this.sql.exec("INSERT OR REPLACE INTO budget (id, day, minute, daily, per_minute) VALUES (1, ?, ?, ?, ?)", day, minute, daily + 1, perMinute + 1);
    return true;
  }
}


export default { fetch(request, env) { return handleWebsiteRequest(request, env); } };
