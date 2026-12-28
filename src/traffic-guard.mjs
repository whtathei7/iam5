// One ledger per Worker isolate. No bearer values, destinations or request bodies in stats.
export function v4Yes(value) {
  return /^(yes|1|true|on)$/i.test(String(value ?? '').trim());
}

export function emergencyEnabled(value) {
  // Fail closed on misspelled stop settings.
  return value !== undefined && !/^(no|0|false|off)$/i.test(String(value).trim());
}

export function guardLimits(env) {
  function integer(name, fallback, max) {
    const raw = String(env[name] ?? fallback);
    if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max) throw Error('Invalid limit');
    return Number(raw);
  }
  return {
    concurrent: integer('MAX_CONNECTIONS', 64, 512),
    idle: integer('IDLE_SECONDS', 300, 3600) * 1000,
    bytes: integer('MAX_BYTES_PER_MINUTE', 268435456, 2 ** 40),
    failures: integer('FAILURE_THRESHOLD', 5, 100),
    cooldown: integer('CIRCUIT_SECONDS', 60, 3600) * 1000
  };
}

export function createTrafficGuard(clock = Date.now) {
  const active = new Set();
  const badAuth = new Map();
  const stats = { accepted: 0, rejected: 0, authFailures: 0, dialFailures: 0,
    trips: 0, uploadBytes: 0, downloadBytes: 0, expired: 0 };
  let minute, used = 0, failures = 0, lastFailure = 0, until = 0, cause = '';
  function refresh() {
    const now = clock();
    if (minute !== Math.floor(now / 60000)) {
      minute = Math.floor(now / 60000);
      used = 0;
    }
    if (now >= until) { cause = ''; until = 0; }
    if (now - lastFailure >= 60000) failures = 0;
  }
  function stop() {
    // workerd forbids closing another request's sockets or timers. Revoke
    // access now and leave resource cleanup to each owning request's tick.
    for (const lease of active) lease.revoke();
  }
  function trip(reason, deadline) {
    stats.trips++;
    until = Math.max(deadline, until);
    cause = reason;
    failures = 0;
    if (reason === 'bytes') stop();
  }
  function blocked(client) {
    const row = badAuth.get(client);
    if (row && row.end <= clock()) badAuth.delete(client);
    return (badAuth.get(client)?.count || 0) >= 10;
  }
  function rejectAuth(client) {
    stats.authFailures++;
    blocked(client);
    if (!badAuth.has(client)) {
      if (badAuth.size >= 512) badAuth.delete(badAuth.keys().next().value);
      badAuth.set(client, { count: 0, end: clock() + 60000 });
    }
    badAuth.get(client).count++;
  }
  function acquire(limits, client, checkStop) {
    refresh();
    if (blocked(client) || until || active.size >= limits.concurrent) {
      stats.rejected++;
      return null;
    }
    let touched = clock(), checked = touched, verified = false, timer, closed = false, revoked = false;
    const cleanup = [];
    const lease = {
      get closed() { return closed || revoked; },
      revoke() { revoked = true; },
      onClose(fn) {
        if (!closed) cleanup.push(fn);
        else { try { fn(); } catch {} }
      },
      close() {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        active.delete(lease);
        for (const fn of cleanup) { try { fn(); } catch {} }
        cleanup.length = 0;
      },
      verified() { verified = true; touched = clock(); },
      invalid() { if (!closed && !verified) rejectAuth(client); lease.close(); },
      connected() { if (!lease.closed) failures = 0; },
      failed() {
        if (lease.closed || !verified) return;
        refresh();
        stats.dialFailures++;
        lastFailure = clock();
        if (++failures >= limits.failures) trip('connect', clock() + limits.cooldown);
        lease.close();
      },
      count(direction, size) {
        refresh();
        if (lease.closed) throw Error('Session closed');
        if (used + size > limits.bytes) {
          trip('bytes', Math.max((minute + 1) * 60000, clock() + limits.cooldown));
          throw Error('Traffic cap');
        }
        touched = clock();
        used += size;
        stats[direction === 'up' ? 'uploadBytes' : 'downloadBytes'] += size;
      }
    };
    async function tick() {
      if (closed) return;
      if (revoked) { lease.close(); return; }
      const remaining = touched + (verified ? limits.idle : Math.min(10000, limits.idle)) - clock();
      if (remaining <= 0) {
        stats.expired++;
        lease.close();
        return;
      }
      if (checkStop && clock() - checked >= 60000) {
        checked = clock();
        try { if (await checkStop()) stop(); }
        catch { stop(); }
        if (revoked) { lease.close(); return; }
      }
      if (!closed) {
        // This local check does not read KV. Bound the delay after a peer
        // observes an emergency flag or a traffic trip.
        timer = setTimeout(tick, Math.min(remaining, checkStop ? 1000 : 5000));
        timer.unref?.();
      }
    }
    stats.accepted++;
    active.add(lease);
    tick();
    return lease;
  }
  function status() {
    refresh();
    return { scope: 'isolate', ...stats, active: active.size, minuteBytes: used,
      consecutiveFailures: failures, circuit: cause || 'closed', retryAfter: Math.max(0, Math.ceil((until - clock()) / 1000)) };
  }
  return { acquire, status, stop, blocked, rejectAuth };
}
