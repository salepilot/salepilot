#!/usr/bin/env node
/**
 * Trabajos programados del API (cron de Railway). Nunca imprime JOBS_SECRET.
 *
 *   node scripts/jobs.mjs list                 tabla de trabajos, frecuencia y comando de cada servicio de cron
 *   node scripts/jobs.mjs run <nombre|all>     llama POST /internal/jobs/:name (all = los siete, en orden)
 *
 * Entorno: API_URL (por ejemplo https://api-staging-1409e9bb.up.railway.app) y JOBS_SECRET.
 * Con Railway CLI: `railway run --service api --environment staging node scripts/jobs.mjs run queue`
 * (usa las variables del servicio `api`; API_PUBLIC_URL sirve como API_URL).
 */
const JOBS = [
  { name: 'queue', cron: '*/5 * * * *', what: 'Atiende la cola de reintentos' },
  { name: 'bot-recover-unanswered', cron: '*/5 * * * *', what: 'Retoma mensajes que el bot no respondió' },
  { name: 'payments-expire-attempts', cron: '*/15 * * * *', what: 'Cierra cobros de Wompi vencidos' },
  { name: 'orders-cancel-unpaid', cron: '0 * * * *', what: 'Cancela pedidos sin pago vencidos' },
  { name: 'payments-verify-providers', cron: '0 6 * * *', what: 'Revisa las llaves de Wompi de cada negocio' },
  { name: 'conversations-expire-media', cron: '15 6 * * *', what: 'Borra adjuntos con más de 90 días' },
  { name: 'catalog-orphan-images', cron: '30 6 * * *', what: 'Borra imágenes sin referencias' },
];

const out = (text) => process.stdout.write(`${text}\n`);
const fail = (text) => {
  process.stderr.write(`${text}\n`);
  process.exit(1);
};

const list = () => {
  out('Un servicio de cron de Railway por trabajo (imagen curlimages/curl, variables JOBS_SECRET y API_PUBLIC_URL por referencia al servicio api):');
  for (const job of JOBS) {
    out(`\n# ${job.name}: ${job.what}\nCron Schedule: ${job.cron}  (UTC)`);
    out(`Start Command: sh -c 'curl -fsS -X POST -H "Authorization: Bearer $JOBS_SECRET" "$API_PUBLIC_URL/internal/jobs/${job.name}"'`);
  }
};

const call = async (base, secret, name) => {
  const response = await fetch(`${base.replace(/\/+$/, '')}/internal/jobs/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${secret}` } });
  const text = await response.text();
  out(`${name}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return response.ok;
};

const [command, target] = process.argv.slice(2);
if (command === 'list') {
  list();
} else if (command === 'run' && target) {
  const base = process.env.API_URL ?? process.env.API_PUBLIC_URL;
  const secret = process.env.JOBS_SECRET;
  if (!base || !secret) fail('Faltan API_URL (o API_PUBLIC_URL) y JOBS_SECRET en el entorno.');
  const names = target === 'all' ? JOBS.map((job) => job.name) : [target];
  if (!names.every((name) => /^[a-z0-9-]{1,64}$/.test(name))) fail('Nombre de trabajo no válido.');
  let ok = true;
  for (const name of names) ok = (await call(base, secret, name)) && ok;
  process.exit(ok ? 0 : 1);
} else {
  fail('Uso: node scripts/jobs.mjs list | run <nombre|all>');
}
