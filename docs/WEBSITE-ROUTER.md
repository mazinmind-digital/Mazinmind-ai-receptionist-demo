# Website receptionist model router — separate from demo

A Cloudflare Worker deployed as mazinmind-receptionist-api, using worker/src/website.js and worker/src/website-router.js with wrangler.website.toml.

Endpoint: https://mazinmind-receptionist-api.randocommando1976.workers.dev/api/v1/classify

The only accepted production origin/Turnstile hostname is mazinmind.digital; action receptionist_chat. The managed challenge secret is held in Worker bindings, never in Git. Each opt-in request must pass server-side Siteverify. The AI sees the short public question only, and returns one allowlisted knowledge-topic identifier, not generated replies, instructions, CRM actions or appointment promises. Detectable email, phone, URL and credential-like input is rejected; filtering is not a guarantee of anonymization, so the UI prohibits private information. The application does not store prompts or model responses. Contact details are handled independently by the website's existing Zoho form with explicit consent. Cloudflare may process request/operational metadata under its own terms; see https://developers.cloudflare.com/workers-ai/platform/data-usage/.

The global SQLite Durable Object stores only daily and current minute counters; limits 100 calls/day and eight/minute, fail closed when unavailable, with no paid-plan upgrade or paid provider fallback. These bounds limit this Worker, not account-wide usage; billing scope was unavailable to confirm the current plan. No request-content logging configured. Model: @cf/meta/llama-3.2-3b-instruct.

Tests: npm run test:api. The website-router test covers origin, consent, private-pattern rejection, action/hostname, rejected verification, quota and output allowlisting using mocks. Actual Turnstile verification and model behavior must be verified against the deployed website before declaring end-to-end acceptance. Secret configuration is separate from the demo config. To disable AI instantly, disable the site's enhanced AI control and disable this Worker's workers.dev subdomain. The Zoho website intake remains operational without AI.

This is a single public business FAQ topic router, not a multi-tenant authenticated service; no user data storage, phone, SMS, calendar, or CRM privilege is exposed by the Worker. The earlier security review's production customer-data gates remain applicable to future multi-tenant/phone workflows.
