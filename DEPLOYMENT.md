# CampusKart — AWS Deployment Runbook (50,000-user spec)

This is the click-by-click plan for Phase 10. Region: **ap-south-1 (Mumbai)** — closest to S-VYASA. Everything here is covered by AWS credits (~$400–700/mo at scale).

## What you'll create (and what I need from you)
For each service you create in the AWS Console, you send me the endpoint/ID it gives you. I put them in the ECS task's environment (never in git). **Never share your AWS root password or account-wide access keys** — we use a scoped IAM role.

| # | Service | You do | You send me |
|---|---|---|---|
| 1 | **IAM** | Create a deploy user + an ECS task role (I give exact policies) | Confirm created |
| 2 | **RDS PostgreSQL** | Launch `db.m5.large`, Multi-AZ, 200GB gp3, private subnet | Endpoint + password |
| 3 | **ElastiCache Redis** | `cache.t3.medium`, same VPC | Primary endpoint |
| 4 | **S3** | Bucket `campuskart-uploads-*`, block public access (CloudFront reads it) | Bucket name |
| 5 | **CloudFront** | Distribution in front of the S3 bucket | Distribution domain |
| 6 | **SES** | Verify sender domain/email, request production access (leaves sandbox) | Verified from-address |
| 7 | **ACM + Route 53** | SSL cert for your domain, hosted zone | Domain name |
| 8 | **ECR** | Repo to hold the Docker image | Repo URI |
| 9 | **ECS Fargate + ALB** | Cluster, service (4–12 tasks autoscaling), ALB | — (I configure) |
| 10 | **Twilio** (not AWS) | WhatsApp sender (sandbox first, then approved) | SID + token + from-number |

## Order of operations
1. **Networking first**: a VPC with public subnets (ALB) + private subnets (ECS, RDS, Redis). RDS and Redis must NOT be publicly reachable — only the ECS security group can talk to them (this is the doc's "database only accessible from app" rule).
2. **Data stores**: RDS + Redis + S3 + CloudFront.
3. **Run the DB migration**: from a one-off task or bastion, `npx prisma migrate deploy` against RDS. (NOT `migrate dev`, NOT the seed — production starts empty, or we seed categories only.)
4. **Build + push image**: `docker build` → tag → push to ECR.
5. **ECS service**: task definition wired with all env vars (from `.env.production.example`), IAM task role granting S3 + SES access, behind the ALB with HTTPS from ACM.
6. **DNS**: Route 53 points your domain at the ALB.
7. **SES + Twilio**: verify sender, request SES production access (24h approval), configure Twilio WhatsApp sender.
8. **Smoke test** the live URL end-to-end, then invite beta students.

## Autoscaling (handles the fresher-season spike)
- ECS target-tracking: scale out when CPU > 65%, min 4 tasks, max 12.
- RDS: storage autoscaling to 1TB; upgrade instance only if Performance Insights shows pressure (it won't at 50K — queries are 1–2ms).
- S3/CloudFront: effectively infinite; no capacity to manage.

## Cost guardrails
- Set an **AWS Budgets alarm** at your monthly credit burn so you get warned early.
- Fargate + RDS Multi-AZ are the big line items; S3/CloudFront/SES are cents.

## Rollback
- ECS keeps the previous task-definition revision — one click to roll back.
- RDS automated backups (7-day) + a manual snapshot before each migration.

## Health check
- ALB target group health check path: **`/api/health`** (returns 200 when the app can reach the DB, 503 otherwise). Interval 30s, healthy threshold 2.

## Creating your admin account (do this once, after first deploy)
1. Open the live site and **sign up normally** with `2102508740@svyasa-sas.edu.in`, choosing S-VYASA and setting a STRONG CampusKart password (not your email password).
2. Complete the email OTP.
3. Promote that account to admin — run against the production DB (one-off ECS task or bastion):
   ```
   npx tsx scripts/make-admin.ts 2102508740@svyasa-sas.edu.in
   ```
4. Ensure `ADMIN_EMAILS="2102508740@svyasa-sas.edu.in"` is set in the ECS task env (it is, per `.env.production.example`). Admin access needs BOTH — role + allowlist.
5. Visit `/admin` — you (and only you) see it; everyone else gets a 404.

## IAM — ECS task role policy (least privilege)
Attach this to the **task role** (not the execution role) so the app can use S3 + SES. No access keys in code — the SDK reads the role automatically.
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3Uploads",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::campuskart-uploads-<suffix>/*"
    },
    {
      "Sid": "SESSend",
      "Effect": "Allow",
      "Action": ["ses:SendEmail"],
      "Resource": "*"
    }
  ]
}
```
(The execution role just needs the AWS-managed `AmazonECSTaskExecutionRolePolicy` for pulling the image + writing logs.)

## Migrations in production
- Run `npx prisma migrate deploy` (NOT `migrate dev`, NOT `db seed`) against RDS from a one-off task before the first traffic. Production starts with **no demo data** — real students create the content. The only thing you bootstrap is the first campus (S-VYASA) + your admin account.
- Create the first campus either via the admin UI after promoting yourself, or a tiny insert. (We can add a `scripts/seed-first-campus.ts` at deploy if you prefer.)

---
**Verified locally:** the production Docker image builds and the container boots + serves (health, landing, browse all 200) against a real Postgres — this is the exact artifact that runs on Fargate.

**When you're ready to deploy, tell me and we do it together, one numbered step at a time.**
