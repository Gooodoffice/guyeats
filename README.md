# Guy Fieri partnership concept

A restaurant and hospitality partnership concept. The Vercel deployment runs native Next.js with a Turso libSQL database. The existing Sites preview runs Vinext with Cloudflare D1.

## GitHub and Vercel handoff

1. Start in `partnership-site`, which has its own Git history. On your chosen GitHub account, create an empty repository. Commit the workspace changes, add the new repository as `origin`, and push `main` from this directory.

   ```sh
   git add -A
   git commit -m "Prepare the partnership site for Vercel"
   git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
   git push -u origin main
   ```

2. Create a Turso **libSQL** database and make a write-capable database token. Run `npm ci` with Node.js 24, copy `.env.example` to `.env.local`, and fill in `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for that database. Run `npm run db:migrate` to apply the schema. Use a separate database if you also configure a Vercel preview environment. [Turso setup guide](https://orm.drizzle.team/docs/tutorials/drizzle-with-turso)
3. Import the GitHub repository from your Vercel account. Use the repository root (`.`) and Node.js 24. `vercel.json` selects the Next.js preset and runs `npm run build:vercel`. Add the variables below in Vercel before deploying. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)
4. Open the deployment URL and verify the waitlist, application and support flow. Open `/admin` directly to verify staff access. For example, use `https://YOUR-PROJECT.vercel.app/admin`. You can point a staff subdomain at the deployment later and use `https://staff.YOUR-DOMAIN/admin`.

| Vercel variable | Value |
| --- | --- |
| `TURSO_DATABASE_URL` | The production database's `libsql://` URL. |
| `TURSO_AUTH_TOKEN` | The database write token. |
| `STAFF_IDENTITIES` | JSON mapping lowercase email addresses to `Administrator`, `Stacey`, `Zuri`, or `Sloane`. Start with at least one administrator. Support roles can also be assigned in the staff desk’s Settings tab. |
| `STAFF_PASSWORDS` | JSON mapping each permitted lowercase email address to its salted password hash. Generate each entry with the local setup command below. |
| `STAFF_SESSION_SECRET` | A separate 64-character hexadecimal secret. Generate it with `openssl rand -hex 32`. |
| `ACH_DETAILS` | Optional server-side JSON for invoicing. Use the fields `bank_name`, `account_holder_name`, `ach_routing_number`, `account_number`, and `account_type`. Set `account_holder_name` to `GUY EATS` and quote the routing and account numbers as JSON strings. |

Generate the administrator’s production sign-in from a private terminal. Enter the administrator email and a new password. The script hides the password as you type and saves the hash to the ignored `.env.staff.production` file.

```sh
npm run staff:setup -- Administrator --production
```

In the Vercel project, open **Settings → Environment Variables**. Import `.env.staff.production` into **Production** to add `STAFF_IDENTITIES`, `STAFF_PASSWORDS`, and `STAFF_SESSION_SECRET`. For keys already in Vercel, update their values from your saved production file. If you enter them individually, use only the value inside each line’s surrounding quotes. Keep the existing database variables in Vercel and redeploy the current production deployment to load the staff credentials. [Vercel environment variables](https://vercel.com/docs/environment-variables)

Repeat the command with `Stacey`, `Zuri`, and `Sloane` as their accounts are provisioned. Keep the production file privately so the script can preserve existing staff entries and reuse the session secret when updating a password. For the local Next.js preview, use `--next` to write `.env.local`. For the local Sites preview, omit the option to write `.dev.vars`.

The Vercel deployment starts with the records in the configured Turso database. If you want to carry over existing Sites records, export the data from D1 and import it into the migrated Turso database. Treat exports as private because they may contain contact and application details.

### Waitlist and invoice emails

1. Sign in to Zoho as `info@guyfieryeats.com` or the Zoho Mail account authorized to send from that address. Create a Self Client and use its authorization-code flow to get a refresh token for `ZohoMail.messages.CREATE,ZohoMail.accounts.READ`. Use the same regional Zoho Accounts endpoint when exchanging and refreshing credentials. [Zoho Self Client setup](https://www.zoho.com/developer/oauth/self-client/authorization-code-flow.html)
2. Retrieve the mailbox’s numeric `accountId` using Zoho Mail’s accounts endpoint with that access token. Select the account whose sending address matches `info@guyfieryeats.com`. [Zoho Mail API setup](https://www.zoho.com/mail/help/api/getting-started-with-api.html)
3. Set `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, and `ZOHO_MAIL_ACCOUNT_ID` in Vercel’s **Production** environment. Set `ZOHO_DATA_CENTER` to the mailbox region if it uses a data center outside the US. Set `CRON_SECRET` to a separate random secret for the daily delivery retry. The existing `STAFF_SESSION_SECRET` also signs the 30-day, read-only invoice links using a separate signature context. [Vercel cron authorization](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs#securing-cron-jobs)
4. Run `npm run db:migrate` against the deployment database before deploying, then redeploy to load the variables. For a local D1 database, apply `drizzle/0004_transactional_email.sql` along with any earlier missing migrations.

The site queues a confirmation for each new waitlist signup and an email for each invoice issue or reissue. It attempts delivery immediately and Vercel retries pending mail once a day. The mail design is in `lib/zoho-email-template.html`. The invoice button opens the latest invoice for that application.

### Local Next.js preview

```sh
npm ci
cp .env.example .env.local
npm run db:migrate
npm run dev:vercel
```

The example configuration uses an ignored local SQLite file. Run `npm run staff:setup -- Administrator --next` to add a local sign-in. To check the production build, run `npm run build:vercel`, then `npm run start:vercel`.

## Site map and buyer journey

| Path | Purpose |
| --- | --- |
| `/` | Introduce the offering, show the four engagement options and selected work, and direct visitors to apply. |
| `/partnerships` | Compare Independent Editorial Review, Restaurant Campaigns, Hospitality Collaborations, and Events & Agency Projects. |
| `/editorial-review` | Explain what a review covers, show the original motion film, and illustrate how a restaurant could measure its next steps. |
| `/work` | Browse selected public career examples and play the three supplied videos. |
| `/apply` | Review a scope, submit a business brief, and receive a reference. Resume a previous application in the same browser. |
| `/support` | Start or resume a browser-linked staff conversation. |
| `/admin` | Staff email and password sign-in. |
| `/admin/dashboard` | The standalone support queue or administrator desk. |

Applicants review value first and then submit their organization, role, contact, location, goals, timing, and budget. The brief enters the administrator’s Applications inbox. A configured amount issues an invoice automatically. An administrator can also quote an application individually. Administrators and support staff assigned through an application’s chat can reissue existing invoices in Applications. The confirmation, staff desk, and ACH payment instructions use the same `GFP-` application reference. Reporting a transfer opens the assigned chat and records the invoice amount at that time. The applicant can reopen payment details from the confirmation or chat. The administrator records verification after matching the transfer.

A new chat is randomly assigned to Stacey, Zuri, or Sloane. The same browser can resume its conversation. Staff see their assigned chats, and the administrator can see all chats, manage applications, and assign support roles. Application-linked chats show the application reference, and other chats show their chat reference. Visitors and staff can send one image, video, audio file, or PDF up to 4 MB per message. Attachments are stored in the chat database and use the conversation’s access permissions.

## Content and assets

Engagement copy, FAQs, and selected work are in `lib/partnerships.ts`. The shared navigation, cards, film dialog, forms, and chat UI are under `app/`. Layout, colors, and typography are maintained in `app/globals.css`.

| Asset | Use in the preview | For public use |
| --- | --- | --- |
| Five supplied Guy Fieri photos | Homepage collage, work cards, and motion film | Confirm permission for the photos, likeness, and any visible Food Network or venue marks. |
| Three supplied video files | Selected Work gallery videos, with “In the kitchen” ending at 4:21 | Confirm video and audio rights and supply captions for any videos retained. |
| Original editorial film | 23-second motion explainer, poster, captions, and supplied backing audio | Review the copy and included photo rights. |
| Partnership identity | Custom flame mark and wordmark for the concept | Approve or provide the official partnership mark. |
| Selected work | Publicly sourced examples from Food Network and Guy’s site | Supply approved partnership results, testimonials, and any partner logos to add. |

The supplied design and motion references are in the parent workspace. The three gallery videos and the original editorial film are in `public/media/`. With FFmpeg available, run `node scripts/render-editorial.mjs` to regenerate the explainer or set `FFMPEG_PATH` to the binary. Set `EDITORIAL_AUDIO_PATH` to a local file licensed for website use to replace the backing track.

## Existing Sites preview

Install the locked dependencies with `npm ci`, build the preview with `npm run build`, and apply the existing migrations in order to the local D1 binding. Run `npm run dev` for the Sites preview.

```sh
for migration in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration"
done
```

For an existing local D1 database, apply only new migrations. `drizzle/0002_chat_media.sql` adds attachments and `drizzle/0003_invoice_reissue.sql` adds invoice issue times and preserves the invoice amounts on existing transfer reports. For an existing Turso database, run `npm run db:migrate` before deploying this update.

The staff portal uses its own email and password sign-in. The Sites audience still controls who can visit a hosted Sites deployment. To enable local invoicing, set `ACH_DETAILS` in the ignored `.dev.vars` file using the fields listed above. Use test payment details in shared test environments.

Open `/admin` and go to Settings to update the tour start time, configure automatic invoice amounts, and assign staff emails. The countdown uses the configured date. The public activity notices show sample counts that change at midnight UTC. The Waitlist tab provides the saved subscriber list.
