// Tiny in-memory cache for the per-request user lookup in authenticate.
// Stores the fresh DB claims (active flag, role, department) so role or
// department changes take effect without waiting for the 12h JWT to expire.
// Entries live TTL_MS; toggleUser/deleteUser invalidate explicitly so a
// disabled account stops working on its very next request.
const TTL_MS = 60_000;

const cache = new Map(); // String(user_id) -> { active, role_name, department_id, exp }
const key = (userId) => String(userId);

// Returns { active, role_name, department_id } or undefined on miss/expiry.
const get = (userId) => {
    const entry = cache.get(key(userId));
    if (!entry) return undefined;
    if (Date.now() > entry.exp) {
        cache.delete(key(userId));
        return undefined;
    }
    const { active, role_name, department_id } = entry;
    return { active, role_name, department_id };
};

const set = (userId, claims) => {
    cache.set(key(userId), { ...claims, exp: Date.now() + TTL_MS });
};

const invalidate = (userId) => cache.delete(key(userId));

module.exports = { get, set, invalidate };
