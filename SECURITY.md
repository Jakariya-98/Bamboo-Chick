# Security checklist

No setup can guarantee that an application will never be attacked. Before publishing:

- Keep `.env`, `.staff-key`, private keys, database exports, and real credentials out of Git. `.gitignore` blocks these paths; `.env.example` contains only local placeholders.
- Rotate MongoDB and email-provider credentials that were exposed or committed. Removing a file does not revoke a credential or erase it from previous commits.
- Give the MongoDB app user access only to the `bamboo_chick` database. In Atlas, allowlist the deployment host's outbound IPs rather than all IPs.
- Set a unique, random `JWT_SECRET` of at least 32 characters in the host's secret manager. Keep it private and consistent across API instances.
- Set production `CLIENT_URL` to exact HTTPS origins. Keep `RESEND_API_KEY`, `MONGO_URI`, and other credentials in host-managed secrets.
- In GitHub, enable secret scanning and push protection if available, and review the repository's Actions and Dependabot security alerts.
- Before releases, run `npm test`, `npm run build`, and `npm audit` from the project root; also run `npm audit --prefix server` and `npm audit --prefix client`. Review findings before changing locked dependency versions.
- If `.env` was previously committed, rotate its credentials and remove it from Git history before making the repository public.
