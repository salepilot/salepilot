import { defineRailway, image, project, service } from "railway/iac";

/**
 * Cron de staging: un servicio por trabajo que llama a POST /internal/jobs/:name del API.
 * Las variables NO se gestionan aquí (`managed: false`): JOBS_SECRET y API_PUBLIC_URL se fijan como referencias
 * `${{api.…}}` con `railway variables`, así el secreto nunca entra al repositorio. Frecuencias en UTC.
 */
const JOBS = [
  { name: "queue", cron: "*/5 * * * *" },
  { name: "bot-recover-unanswered", cron: "*/5 * * * *" },
  { name: "payments-expire-attempts", cron: "*/15 * * * *" },
  { name: "orders-cancel-unpaid", cron: "0 * * * *" },
  { name: "billing-expire-charges", cron: "*/15 * * * *" },
  { name: "billing-renewal-notices", cron: "0 13 * * *" },
  { name: "payments-verify-providers", cron: "0 6 * * *" },
  { name: "conversations-expire-media", cron: "15 6 * * *" },
  { name: "catalog-orphan-images", cron: "30 6 * * *" },
] as const;

export default defineRailway(() => {
  const api = service("api", {
    build: { buildEnvironment: "V3", builder: "RAILPACK" },
    replicas: { "us-east4-eqdc4a": 1 },
  });
  const crons = JOBS.map((job) =>
    service(`cron-${job.name}`, {
      source: image("curlimages/curl:8.10.1"),
      build: { buildEnvironment: "V3", builder: "RAILPACK" },
      replicas: { "us-east4-eqdc4a": 1 },
      deploy: {
        // Railway no usa shell para este comando: `sh -c` es lo que expande JOBS_SECRET y API_PUBLIC_URL.
        startCommand: `sh -c 'curl -fsS -X POST -H "Authorization: Bearer $JOBS_SECRET" "$API_PUBLIC_URL/internal/jobs/${job.name}"'`,
        cronSchedule: job.cron,
        restartPolicyType: "NEVER",
      },
    }),
  );

  return project("salepilot_api", {
    variables: { managed: false },
    resources: [api, ...crons],
  });
});
