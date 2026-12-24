import { readKey, readWallet } from './core.js';
const endpoint = 'https://api.deepseek.com/user/balance';
export async function keyBalance(auth, send = fetch, signal) {
  const grant = await auth.authorize({
    consumer: 'weizhang-codex',
    accepts: ['api-key'],
    billing: 'api-key',
    destination: { url: endpoint },
    apiKeyHeaders: ['authorization'],
  });
  if (grant?.kind !== 'api-key' || grant.endpoint !== endpoint) return null;
  const abort = AbortSignal.any([signal, grant.revoked, AbortSignal.timeout(12000)].filter(Boolean));
  const res = await send(endpoint, {
    method: 'GET',
    headers: grant.headers,
    redirect: 'error',
    signal: abort,
    cache: 'no-store',
  });
  return res.ok && !abort.aborted ? readKey(await res.json()) : null;
}
// The host's exact Connection routes are owner-only. Never accept a URL or key from a client.
export function mountWallets(ctx) {
  const register = (c, kind, query) => {
    let task,
      epoch = 0,
      last = null,
      stamp = 0;
    const controller = new AbortController();
    const clear = () => {
      epoch++;
      task = null;
      last = null;
      stamp = 0;
    };
    c.effect(
      () => () => {
        clear();
        controller.abort();
      },
      'weizhang: wallet lifetime',
    );
    c.on('credentials/reference-updated', clear);
    c.on('credentials/record-updated', clear);
    c.on('deepseek-account/session-expired', clear);
    c.on('settings/document-updated', clear);
    c.connection.fetch.register({
      path: '/api/weizhang-codex/' + kind,
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        const id = epoch;
        try {
          const req = await request.json();
          if (id !== epoch || req?.read !== true) throw Error();
          if (!task && Date.now() - stamp > 2500) {
            task = Promise.resolve()
              .then(() => query(req.client, controller.signal))
              .catch(() => null)
              .then((v) => {
                if (id === epoch) {
                  last = v;
                  stamp = Date.now();
                  task = null;
                }
              });
          }
          await task;
          return Response.json(id === epoch ? last : null, { headers: { 'Cache-Control': 'no-store' } });
        } catch {
          return Response.json(null, { status: 400 });
        }
      },
    });
  };
  ctx.inject(['deepseekAuth'], (c) =>
    register(c, 'key', (_, signal) => keyBalance(c.deepseekAuth, fetch, signal)),
  );
  ctx.inject(['deepseekAccount'], (c) =>
    register(c, 'account', async (m) => {
      if (
        !/^[\w.+-]{1,80}$/.test(m?.version) ||
        typeof m?.version !== 'string' ||
        typeof m.locale !== 'string' ||
        !/^[-\w]{1,32}$/.test(m.locale) ||
        !Number.isInteger(m.timezoneOffsetSeconds) ||
        Math.abs(m.timezoneOffsetSeconds) > 50400
      )
        return null;
      return readWallet(
        await c.deepseekAccount.getBalance({
          version: m.version,
          locale: m.locale,
          timezoneOffsetSeconds: m.timezoneOffsetSeconds,
        }),
      );
    }),
  );
}
