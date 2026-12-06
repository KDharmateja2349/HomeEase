# What was checked and fixed in this version

## Integration check (frontend <-> backend <-> MongoDB)
* Frontend calls `/api/...` (axios `baseURL: '/api'`). In development Vite forwards it to the backend (`vite.config.js`), in Docker/Kubernetes Nginx forwards it to the `backend` service (`nginx.conf`). Every API call made by the screens (login, register, services, providers, bookings, payments, reviews, AI, admin, health, info) has a matching route in `backend/routes/index.js`. Nothing was missing.
* Roles checked: customer (browse, AI assistant, book, pay, review), provider (accept/reject, start, complete), admin (stats, users, services, bookings, Build Inspector).

## Bugs fixed
| Problem | Fix |
|---|---|
| `localhost` can resolve to IPv6 `::1` on Windows, so Node could not reach MongoDB / the proxy | Defaults now use `127.0.0.1` (backend, seed script, Vite proxy) |
| If MongoDB never started, the API kept running half-broken | `server.js` now exits with a clear message after 30 failed tries |
| Two backend pods seeding at once (Kubernetes) could crash on a duplicate key | Seeding errors are caught; Kubernetes backend starts with 1 replica |
| Any error (bad id, bad JSON, bad role) returned a confusing HTTP 500 | Central error handler returns 400/404/409/413 with a clear message |
| Expired login token left the dashboards blank | Frontend clears the token and returns to the login page on HTTP 401 |
| Failed actions (pay, cancel, accept...) were silent | Dashboards now show the server error message |
| Maven plugin versions were not pinned (older Maven picks a compiler plugin that cannot build Java 17) | Plugin versions pinned in `maven-demo/pom.xml` |
| Setup script used an old Jenkins key and Java 17 (Jenkins needs Java 21 - see report 4.5) | `devops/setup-jenkins-host.sh` updated; `devops/docker-commands.sh` (named in the report) was missing and is now included |

## Security fixes (vulnerabilities)
| Vulnerability | Fix |
|---|---|
| NoSQL injection (`{"email":{"$ne":null}}` in login, `?category[$ne]=x` in providers) | `middleware/sanitize.js` strips `$`/`.` keys, plus string type checks |
| Any provider could change the status of ANY booking, skip steps (pending -> completed) or take jobs of another category | Providers can only act on their own / open jobs of their category, with allowed transitions only |
| Customers could cancel completed jobs, pay for cancelled bookings, review twice, give rating 999 | Server-side rules added |
| Mass assignment when the admin adds a service (`Service.create(req.body)`) | Only whitelisted, validated fields are stored |
| Role could be any string at registration; weak/short passwords; no email check | Role whitelist (customer/provider), email check, password 6-72 chars |
| Unlimited password guessing | In-memory rate limit on login/register (30 per 15 min per IP) |
| No security headers / `X-Powered-By` leak | `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `no-store` (API) and the same in Nginx |
| JWT accepted any algorithm, silent insecure default secret | HS256 only; a warning is printed when `JWT_SECRET` is not set |
| Stack/internal messages returned for 500 errors | Hidden when `NODE_ENV=production` |
| CORS open to every site | Can be restricted with `CORS_ORIGIN` (default stays open for the lab) |

## Still true (lab limits, same as the original README)
MongoDB has no password and payments/AI are simulated. Change the demo passwords and `JWT_SECRET` before any real use.

## New files for experiments 9 and 10
`k8s/*.yaml`, `ansible/*`, `devops/Jenkinsfile.maven`, `devops/docker-commands.sh`, `docker-compose.dev.yml`, `.gitattributes`.
