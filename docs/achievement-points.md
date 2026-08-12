# Achievement points

VISION uses non-monetary achievement points. No bank account, payment method, automatic debit, or cash penalty is involved.

## Exam awards

Points are awarded once per completed attempt. The ledger's unique source key prevents retries or duplicate submissions from awarding points twice.

| Score | Points |
|---:|---:|
| Below 50% | 0 |
| 50–59% | 10 |
| 60–69% | 20 |
| 70–79% | 35 |
| 80–89% | 55 |
| 90–94% | 80 |
| 95–100% | 120 |

## Focus awards

For completed focus sessions:

- Focus points: `floor(focused minutes × 1.2)`
- Clean-session bonus: `25` points when there are no pauses, interruptions, or more than five seconds of non-focus time
- Adjustment: `4 × interruptions + 2 × non-focus minutes + 2 × manual pauses`
- Net points: focus points + clean bonus − adjustment

A large adjustment can reduce an existing balance, but the balance is clamped at zero. Cancelled sessions earn zero and deduct zero.

Changing tabs/windows, exiting fullscreen, manual pauses, reloads, and time away are recorded. Minimizing focus mode automatically pauses it and exposes **Resume focus** in navigation.

## Rewards

Current rewards are first-party VISION coupons:

- 500 points: 10% VISION Plus coupon
- 1,000 points: 20% VISION Plus coupon

Coupons are unique per account and expire after 180 days. External marketplace vouchers must not be enabled until a verified commercial partnership can fulfill them.

## Auditability

Every adjustment is stored in `AchievementTransaction` with a source, reason, description, resulting balance, and optional calculation metadata. `AchievementAccount` stores current and lifetime totals. `AchievementClaim` stores issued coupon claims.

Historical completed attempts and focus events can be processed safely with:

`npm run achievements:backfill`

The command is repeat-safe.
