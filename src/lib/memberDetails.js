const MAX_ENTRIES = 40;
const MAX_AGE_MS = 30_000;

// Owned by one authenticated app instance. A data change replaces the cache,
// so responses from requests started before the change cannot refill it.
export function createMemberDetailsCache(fetchMember) {
  const entries = new Map();
  const pending = new Map();

  function get(id) {
    const entry = entries.get(id);
    return entry && Date.now() < entry.expiresAt ? entry.member : null;
  }

  function save(id, member) {
    entries.delete(id);
    entries.set(id, { member, expiresAt: Date.now() + MAX_AGE_MS });
    if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
    return member;
  }

  return {
    get,
    load(id) {
      const member = get(id);
      if (member) return Promise.resolve(member);
      if (!pending.has(id)) {
        pending.set(id, fetchMember(id).then((detail) => save(id, detail)).finally(() => pending.delete(id)));
      }
      return pending.get(id);
    },
    save,
  };
}
