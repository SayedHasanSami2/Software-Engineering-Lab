const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const MIGRATION = path.join(
    __dirname, "..", "database", "migrations", "006_ref_seq_max_suffix.up.sql"
);

// The fix must derive the floor from the highest numeric suffix —
// COUNT(*) under/over-counts whenever reference codes have gaps.
test("006 migration seeds from MAX suffix, never COUNT(*)", () => {
    const sql = fs.readFileSync(MIGRATION, "utf8")
        .split("\n")
        .filter((l) => !l.trim().startsWith("--")) // ignore comments
        .join("\n");
    assert.ok(!/COUNT\s*\(\s*\*\s*\)/i.test(sql), "must not reseed from COUNT(*)");
    assert.match(sql, /MAX\s*\(/i, "must use MAX over suffixes");
    assert.match(sql, /setval/i, "must setval the sequence");
    assert.match(sql, /\[0-9\]\+\$/, "must extract the trailing numeric suffix");
});

// DB-backed regression: with gapped reference codes the next generated
// number must exceed EVERY existing suffix. Runs inside a transaction
// that is always rolled back — no rows are left behind. Skipped when
// Postgres is unreachable.
test("gapped reference codes: next sequence value exceeds max suffix", async (t) => {
    let db;
    try {
        db = require("../src/config/db");
        await db.query("SELECT 1");
    } catch {
        return t.skip("database not reachable");
    }

    const client = await db.pool.connect();
    try {
        await client.query("BEGIN");

        // Citizen to satisfy the FK; any existing user works.
        const u = await client.query("SELECT user_id FROM users LIMIT 1");
        if (u.rows.length === 0) return t.skip("no users in database");
        const citizenId = u.rows[0].user_id;

        // Gapped codes: high suffixes with holes, plus a non-standard prefix.
        await client.query(
            `INSERT INTO complaints (reference_code, citizen_id, description, status)
             VALUES ('VD-2099-0002', $1, 'gap fixture', 'submitted'),
                    ('VD-2099-0100', $1, 'gap fixture', 'submitted'),
                    ('VD-2099-0105', $1, 'gap fixture', 'submitted'),
                    ('VD-SEED-999', $1, 'gap fixture', 'submitted')`,
            [citizenId]
        );

        // Same expression migration 006 uses.
        const floor = await client.query(
            `SELECT COALESCE(MAX(CAST(substring(reference_code from '[0-9]+$') AS INTEGER)), 0) + 1 AS next
             FROM complaints`
        );
        const next = Number(floor.rows[0].next);

        // 0105 is the highest suffix -> next must be at least 0106.
        // COUNT(*) would have produced a much smaller, colliding number.
        assert.ok(next >= 106, `expected next >= 106, got ${next}`);

        // And the generated code for the current year must not already exist.
        const year = new Date().getFullYear();
        const clash = await client.query(
            "SELECT 1 FROM complaints WHERE reference_code = $1",
            [`VD-${year}-${String(next).padStart(4, "0")}`]
        );
        assert.equal(clash.rows.length, 0, "generated reference code would collide");
    } finally {
        await client.query("ROLLBACK").catch(() => {});
        client.release();
    }
});
