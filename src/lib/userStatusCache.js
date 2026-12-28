// Tiny in-memory cache for the per-request "is this user still active" check
// in authenticate. Entries live TTL_MS; toggleUser/deleteUser invalidate
// explicitly so a disabled account stops working on its very next request.
const TTL_MS = 60_000;

const cache = new Map(); // String(user_id) -> { active: boolean, exp: number }
const key = (userId) => String(userId);

const get = (userId) => {
    const entry = cache.get(key(userId));
    if (!entry) return undefined;
    if (Date.now() > entry.exp) {
        cache.delete(key(userId));
        return undefined;
    }
    return entry.active;
};

const set = (userId, active) => {
    cache.set(key(userId), { active, exp: Date.now() + TTL_MS });
};

const invalidate = (userId) => cache.delete(key(userId));

module.exports = { get, set, invalidate };
