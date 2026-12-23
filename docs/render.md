# ClassFix on Render

Use one Docker web service for a small deployment. Next.js 16 serves the public
port and proxies relative /api requests to Spring on 127.0.0.1:18080. Next
also reads session cookies during server rendering. A static export would lose
this behavior. The JAR uses Java 21 and the Maven 3.9.16 wrapper. Node 24
includes Yarn Classic. Use npm ci for the checked-in package-lock.json.

## Before connecting a database

Use a persistent external MySQL 8.4 database reachable from the service region.
Allow the service's outbound IP ranges at the provider. Use a dedicated user
scoped to the ClassFix schema with the privileges needed for Flyway DDL,
migration history and application reads and writes. Require TLS and use the
provider's DNS hostname and trusted CA. A private CA needs a Java truststore
supplied securely at runtime. Never disable certificate verification.

First use a separate empty database or a restored snapshot. Spring runs pending
Flyway migrations on startup. Inspect backend/src/main/resources/db/migration
and compare flyway_schema_history before using an existing schema. Back up
first and verify the restore. Do not point a trial deploy at a live database.
The local H2 profile is ephemeral. Deploying does not copy local records.
MySQL stores ticket images too. Keep automated backups outside the container.

## Dashboard

Create a **Web Service** from NamanJain-NJ/ClassFix on main. For an existing
native Node service, create a Docker service and verify it before switching
traffic. Keep the original service and database intact.

| Setting | Value |
|---|---|
| Runtime | Docker |
| Root directory | Leave blank |
| Dockerfile path | ./Dockerfile |
| Docker build context | . |
| Docker command override | Leave blank |
| Build, start and pre-deploy commands | Leave blank |
| Health check path | /healthz |
| Region | Near the database |
| Instance | Free for evaluation, one instance |
| Auto-deploy | Off during initial database checks |

Add the following variables under Environment before building. Use the real
assigned hostname in place of the example and rebuild if it changes. Render
passes the public URL as a Docker build argument and runtime variable.
Only the public URL is declared as a Docker ARG.

| Variable | Value |
|---|---|
| CLASSFIX_FRONTEND_URL | https://your-service.onrender.com without trailing slash or path |
| CLASSFIX_DB_URL | jdbc:mysql://db.example.org:3306/classfix?sslMode=VERIFY_IDENTITY&connectionTimeZone=UTC |
| CLASSFIX_DB_USER | Dedicated MySQL username |
| CLASSFIX_DB_PASSWORD | MySQL password stored in Render |
| CLASSFIX_BOOTSTRAP_ADMIN_EMAIL | Only for a database with no administrator |
| CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD | Only for initial admin creation, random 20–64 ASCII characters |

Remove bootstrap variables after confirming first login. If using Twilio, copy
the applicable CLASSFIX_NOTIFICATIONS_WHATSAPP_* or CLASSFIX_NOTIFICATIONS_SMS_*
settings from the variable names in backend/src/main/resources/application.yml
into Render's environment. Use the public HTTPS portal URL. Keep credentials out
of Git, build arguments and NEXT_PUBLIC_* variables.

Leave PORT to Render. Remove inherited native service overrides for JAVA_HOME,
PATH, NODE_OPTIONS, CLASSFIX_API_ORIGIN, CLASSFIX_CORS_ORIGINS, SPRING_PROFILES_ACTIVE,
CLASSFIX_DEV_* and Spring datasource/server settings. The image selects the
render profile, secure cookies and the single allowed public origin. Keep
development on macOS with Node 24, JDK 21+, npm --prefix frontend ci and ./start.sh.

## Build and release

From the repository root, after setting the public URL in the terminal, test
with Docker Desktop if available. Use a private env file outside Git with the
above values for a disposable database. The URL must match the build argument.

```sh
docker build --build-arg CLASSFIX_FRONTEND_URL="$CLASSFIX_FRONTEND_URL" -t classfix:render .
docker run --rm --memory=512m --env-file "$HOME/.classfix-render-test.env" -p 127.0.0.1:10000:10000 classfix:render
```

In another terminal run `curl -fsS http://127.0.0.1:10000/healthz`.
For browser login test through the configured HTTPS origin. Plain HTTP does
not reproduce Render's forwarding headers or secure cookie handling.

Select **Deploy Web Service** or **Manual Deploy → Deploy latest commit**.
Check the build, Flyway and Spring startup logs. Verify /healthz returns
HTTP 200 with status UP. The endpoint checks Spring readiness and database
connectivity via Next. If either process exits, the container fails.
Check /api/health and /access, then sign in and reload a protected page.
Use a disposable database to exercise CR reporting, QR scanning, QuickFix,
assignment, worker resolution, photo retrieval, tracking and role restrictions.
Verify data survives redeploy. Sessions are in memory and require signing in
again after restart, redeploy or free-tier spin-down. Printed QR codes with an
old hostname need reprinting or a redirect from the old host.

The 112 MiB JVM heap and 80 MiB Node old-space limits exclude native memory,
buffers, image processing and thread stacks. Monitor Render memory under
concurrent logins and uploads. Use a larger instance if memory approaches the
limit or the service exits with code 137. Free services sleep when idle.
A code rollback does not undo database migrations.

See [Docker builds](https://render.com/docs/docker),
[web services](https://render.com/docs/web-services),
[health checks](https://render.com/docs/health-checks) and
[free service limits](https://render.com/docs/free).
