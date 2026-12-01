# SplitCheck

A local browser app for splitting restaurant and group-purchase bills. Assign items, enter tax and tip, record what each person paid, and see who should reimburse whom.

## Setup

Node.js 22.12 or later and npm. No credentials, services, or environment variables are required.

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the localhost URL Vite prints. Use a fresh browser profile or click **Load demo bill** and confirm. The app saves one editable bill per browser origin.

## Demo and expected results

1. The three meals and shared appetizer should show shares of $19.50, $27.31, and $35.12.
2. Open C’s items to see the $24 meal and $3 appetizer share.
3. Remove C from the appetizer, observe the new totals, then add C back.
4. Set A’s paid amount to 50.00 and B’s to 31.93. C should pay A $30.50 and B $4.62.
5. Record a $10.00 reimbursement from C to A. C should still owe A $20.50 and B $4.62.
6. Reload and check that the reimbursement and both outstanding amounts are still visible.
7. Run `npm test`. The arithmetic in [test/expected.md](test/expected.md) was committed before the engine.

## Rules and scope

Split each item evenly among its assigned participants. Allocate tax and tip separately using the resulting subtotals as weights. For each allocation, floor the exact ratios and distribute leftover cents by descending fractional remainder, breaking ties in bill order. Invalid inputs suspend calculation. Once recorded payments match the bill total, match debtors to creditors in bill order using their remaining balances.

The app supports one USD bill per browser origin. It records manual reimbursements against the settlement plan and reduces the outstanding amount for the matching pair. The app pauses bill edits while reimbursements are recorded. Clearing the records unlocks editing. The app does not send money.

## Starting point and contributions

`start` tags the minimal hand-written scaffold. Run `git diff --stat start..main` to see the additions. The project uses [React](https://react.dev/) for rendering, [Vite](https://vite.dev/) for development and packaging, [TypeScript](https://www.typescriptlang.org/) for static type checks, [Vitest](https://vitest.dev/) for unit tests, and browser localStorage for persistence. The lockfile pins dependencies. No course homework material was reused.

Leena Joshi supplied the original project proposal, scope, and whole-cent example. Codex drafted the multi-payer extension and remainder fixture arithmetic, implemented the application, reimbursement tracking, and tests, and prepared this demo package. The student’s review and live rehearsal should be described based on work actually completed.

The first UI commit (`e5161c9`) failed the TypeScript check on the participant lookups inside the transfer callback. Commit `1899d27` explicitly typed the outer result variable. The build and unit tests then passed.

## Verification run

A clean clone on Node.js 24.22.3 passed `npm ci`, all six Vitest tests, and the production build. A Chromium session at 390 px verified removing and restoring C on the appetizer, entering both payments, both transfer amounts, and persistence after reload.

After the reimbursement extension, the production build and all eight Vitest tests passed. Chromium confirmed that an overpayment is rejected, a partial reimbursement survives reload, the second transfer stays unchanged, and clearing records unlocks bill editing.
