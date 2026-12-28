# Rental Store — working rules

Before making changes, read `docs/structure.md`, `docs/feature.md`, and `docs/setup.md`. These are the three current project documents. Old phase reports remain in the earlier versioned source checkpoint. The user may authorize a new scope that supersedes historical phase limits.

- Keep the approved business: customer scope is browsing products, checking dates/availability, and sending a rental request; staff review and update orders. No product variants; size is advice; dates follow Asia/Ho_Chi_Minh; same-day/next-day return is valid; pending order does not reserve inventory; confirmed and renting orders do for their dates, and an overdue renting order or a `cleaning` order does with no end date until staff act; an order handed over before its pickup date holds from the handover day; `returned` does not. Payment is external and out of scope; do not build a payment ledger or imply online payment. Do not invent prices, deposits, shipping fees, contact details, or shop claims.
- Customer and admin have separate routes, menus, auth cookies, sessions, CSRF and task permissions. Never expose admin navigation/data through customer UI or infer staff rights from user-provided credentials or profile data.
- Default to Server Components; client components only for interaction. Preserve the current sakura UI, balanced layout, accessibility, Vietnamese default, reduced-motion behavior and scoped action feedback. Search/filter/sort remain local without `/search` or unnecessary navigation.
- Keep route composition in `src/app`, reusable UI in `src/components`, pure rules/contracts in `src/lib`, server-only auth/HTTP/business/DB in `src/server`. `admin-read-service.ts` owns admin list queries. Follow installed Next.js docs for framework APIs.
- Before implementation, write a bounded rule and UAT scenario in the relevant one of the three docs. Preserve business logic and migration history. Use database transactions, ownership, CSRF/origin, runtime validation, version, idempotency and audit where applicable.
- After code, format, lint, test, build, smoke, security source review and desktop/mobile browser QA for affected flows. `npm run check` additionally includes dependency audit. Report PASS/FAIL/BLOCKED accurately; historical results are not current evidence. Do not touch a production/shop DB for source-only work.
- Update the three docs and versioned source checkpoint after implementation. Deliver only changed files relative to the last baseline, state the role of each, list deletions/renames, give reproduction steps and limitations. Full source is retained for continuation; do not attach full source unless requested.
- For customer UI changes, prioritize the browse → availability → request journey and retain the sakura identity. Verify responsive, keyboard, Vietnamese and reduced-motion behavior for customer and Admin UI. Use faocamera.vn only as an interaction/layout reference; do not copy its branding or camera-rental claims.
- For security-sensitive changes or a requested security review, use defensive source review and authorized verification on isolated local fixtures.
- The app has separate customer/admin routes, auth scopes, permissions, API contracts, and rental business services. For cross-layer changes, map the route → contract → handler/service → persistence path and define invariants before editing.

## Local Git checkpoints

- Create a local commit after a requested feature, fix, or refactor reaches a verified, coherent milestone. Check the diff and applicable verification results first. Keep incomplete work and unrelated changes out of the commit. Confirm a change is in scope before staging its file or hunk.
- Stage explicit paths or hunks and review the staged file list and diff. Use `git add --chmod=+x -- .githooks/pre-commit` when staging the hook itself.
- Run `node scripts/check-staged-secrets.mjs` against the exact staged changes. Use `git -c core.hooksPath=.githooks commit -m "<checkpoint>"` so the hook runs even without local setup. If the guard or Git write fails, leave the checkpoint uncommitted and report the blocker. Keep commits local unless the user authorizes a push.

**Current Admin decision:** retain the admin UI and API. Milestone 1 covers dashboard, orders, product cover, and inventory availability. Milestone 2 covers product albums, customer lookup, feedback moderation, and staff permissions. The app uses email/password authentication, and StaffProfile owns the staff role (Admin or Staff). Authentication changes require separate scope. Prisma and PostgreSQL remain the persistence layer.

## Five-agent delivery loop

- Feature work runs through `.claude/skills/phat-trien/SKILL.md` with the roles in `.claude/agents/`: Business Analyst, Developer, QA, code reviewer and CI/CD. The shared state is `.claude/workflow/backlog.md`.
- The owner does not review pull requests. Send a Vietnamese summary of the changed features, changed files, checks and limits, then wait. Merge only the summarised commit (or its clean update from `main`, as defined in `.claude/agents/cicd.md`), and only after the owner approves it. Plugin workflows and skills may help inside a role but do not replace this loop. The loop authorizes pushing the working branch, never `main`.

## Agent plugins

- Claude Code loads two plugins declared in `.claude/settings.json`: ECC (`ecc@ecc`) and pstack (`pstack@pstack-claude`). The rules in this file and the user's request take precedence over any plugin skill, hook, or routing instruction.
- Use the five-agent loop above for feature work. Use pstack (`/pstack:poteto-mode`) for work outside that loop. Use an ECC skill (`/ecc:<name>`) when it covers a specific gap, such as accessibility, end-to-end tests, or security review. Do not run two workflows for the same task.
- ECC hooks run with the `minimal` profile. Do not copy ECC or pstack files into the repository, and do not install either one a second time by another method.

## Environment
- Windows + PowerShell: use `npm.cmd` and `node node_modules/<tool>/...`; do not assume `sed`/`grep` or a working Git shell inside the sandbox.
- Read the relevant installed Next.js guide in `node_modules/next/dist/docs/` before changing framework code. Check deprecation notices for the project's installed version.

## Store UI conventions
- Tokens come from `src/app/globals.css`; classes use the `store-` prefix; reuse `home-cta` and existing store components.
- Every visible `<T>{"English"}</T>` phrase needs an entry in `src/lib/translations/vi.json`. Run `node scripts/check-translations.mjs` on changed `.tsx/.jsx` files before handoff.
