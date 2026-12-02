# Data Vault

Data Vault is a secure web portal where people can view their own health records
without giving up who they are. Each account is tied to a Kit ID instead of a
name or email, people sign in with an authenticator app instead of a password,
and every record is encrypted before it reaches the database.

Capstone project for ENG4001/ENG4003 at Algonquin College.

## How it works

```text
 Administrator                         Participant
 ─────────────                         ───────────
 1. Creates Kit IDs  ───── kit card ──▶ 2. Signs up with Kit ID + setup code
                                            and links an authenticator app
 3. Uploads records as <KitID>.csv
                                        4. Signs in with Kit ID + 6-digit code
                                        5. Views charts, exports CSV or PDF
                                        6. Lost phone? Uses a recovery key
```

The browser only talks to the Go API. The API checks every session and code,
encrypts each record with its own key, and stores only ciphertext in PostgreSQL.
In production the keys are protected by AWS KMS.

## Using Data Vault

### For administrators

**1. Sign in**

Go to `/admin/login` and sign in with your email and password. Admin sessions
last 8 hours.

**2. Create Kit IDs**

Open **KIT IDs → Provision**, enter how many kits you need (1 to 1,000) and
click **Generate**. Each new kit gets:

- a 7-character **Kit ID**
- a one-time **setup code**, used once when the participant signs up
- **3 recovery keys**, used if the participant loses their phone

Copy the codes or click **Download CSV** right away. The keys are stored as
hashes, so they can't be shown again later.

**3. Print barcodes (optional)**

Open **KIT IDs → Barcodes** to download or print a barcode for one Kit ID or a
selection of them, for example to stick on kit cards or sample bags.

**4. Hand out the kits**

Give each participant their Kit ID, setup code and recovery keys. This is the
only thing that links a person to their account, so it never goes into the
system with a name.

**5. Upload records**

Open **KIT IDs → Upload documents**, type the Kit ID or click **Scan barcode** to
read it with the camera, and upload the participant's CSV file. The file must be
named exactly `<KitID>.csv` (for example `Q7M4XKD.csv`). An upload with a
mismatched name is refused, which stops records going to the wrong person. Each
row in the file becomes one record. See [CSV format](#csv-format) below.

**6. Track kits**

Open **KIT IDs → List** to see every Kit ID, search for one, and filter by
**Registered** (the participant has signed up) or **Pending setup** (not yet).

**7. Manage admins**

Open **Admins**. A **super admin** can invite a new admin by email. The invite
link is valid for 72 hours; the new admin opens it, enters their name and a
password, and gets the regular **admin** role. Regular admins can create kits and
upload records but can't invite or remove admins. Anyone can change their own
display name with **Edit your name**.

### For participants

**1. Sign up**

Go to `/register` and enter your Kit ID and setup code. The page shows a QR
code: scan it with an authenticator app such as Google Authenticator or
Microsoft Authenticator, then type the 6-digit code the app shows and click
**Finish setup**. The setup code only works once.

**2. Sign in**

Go to `/login` and enter your Kit ID and the current 6-digit code from your
authenticator app. There's no password, name or email. Sessions last 12 hours.

**3. View your results**

The dashboard shows your latest lab panel and how it has changed over time:

- a gauge for each marker (LDL, HDL, fasting glucose, HbA1c) with its status and
  clinical target
- a chart of each marker as a percentage of its clinical target
- your latest panel next to reference averages for your age group
- a trend chart across all your uploads

**4. Export your data**

Click **CSV** or **PDF** at the top of the dashboard. Exports contain only your
own records.

**5. Lost your phone?**

On the sign-in page, click **Lost your phone? Use a recovery key**. Enter your
Kit ID and one recovery key, then link your new phone the same way as at sign
up. Each recovery key works once, and your old authenticator stops working.

**6. Display and language settings**

Use the **Settings** menu to switch between English and French, change the theme
(light, dark or device), make text larger, or turn on high contrast. Settings
are saved on that device only.

## CSV format

Each row is one lab panel. Column names are matched loosely (case, spaces and
units are ignored), so `LDL`, `ldl` and `LDL Cholesterol (mg/dL)` all work.

```csv
Date,LDL,HDL,Triglycerides,Glucose,HbA1c,Sex,AgeCategory
2026-06-10,148,37,196,106,6.1,Male,Age 45 to 49
2026-09-02,129,43,168,99,5.8,Male,Age 45 to 49
```

| Column | Also accepted as | Unit |
| --- | --- | --- |
| `Date` | `TestDate`, `LabDate`, `CollectedAt` | date of the panel (upload time if left out) |
| `LDL` | `LDLCholesterol`, `LDLC` | mg/dL |
| `HDL` | `HDLCholesterol`, `HDLC` | mg/dL |
| `Triglycerides` | `Trig` | mg/dL |
| `Glucose` | `FastingGlucose`, `BloodGlucose` | mg/dL |
| `HbA1c` | `A1c`, `GlycatedHemoglobin` | % |
| `Sex` | `Gender` | used for the comparison chart |
| `AgeCategory` | `Age` | for example `Age 45 to 49`, used for the comparison chart |

Other columns are still stored and included in exports; they just aren't
charted. A single upload can be up to 25 MB.

## Features

**Participants**
- Sign in without a password, name or email address
- Recover access with single-use recovery keys
- Bloodwork dashboard with gauges, target, comparison and trend charts
- Export records as CSV or PDF
- English and French, dark mode, larger text and high contrast

**Administrators**
- Sign in with an email address and password
- Create Kit IDs in batches and download their codes
- Generate, print and scan Kit ID barcodes
- Upload CSV records for a Kit ID
- See which kits are registered or still pending
- Invite and manage other administrators

**Security**
- AES-256-GCM encryption for records and authenticator secrets
- AWS KMS envelope encryption in production, with a separate data key for each
  encrypted item
- Hashed recovery keys, invite tokens and admin passwords
- Rate limiting on routes that check a secret
- Audit logs for credential checks, admin actions and record views
- A startup check that blocks the development encryption key in production

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui, ApexCharts |
| Backend | Go 1.25 with the standard `net/http` router |
| Database | PostgreSQL |
| Infrastructure | AWS EC2, RDS, KMS, and Systems Manager Parameter Store, plus nginx |

## Project structure

```text
.
├── src/
│   ├── app/              # Pages
│   ├── components/       # Auth, admin, health, site, and UI components
│   ├── hooks/
│   └── lib/              # API clients, health calculations, and exports
└── vaultfinal/           # Go backend
    ├── cmd/              # server, migrate, and bootstrap-admin
    ├── internal/         # Auth, crypto, handlers, ingestion, and storage
    ├── migrations/       # SQL migrations
    ├── deploy/           # AWS deployment files and scripts
    └── docs/             # Backend features, CORS notes, and change log
```

## Running locally

You'll need Node.js 20+, Go 1.25+, PostgreSQL, and Git Bash on Windows. Run the
commands below from Git Bash.

### 1. Create the database

```bash
psql -U postgres -c "CREATE DATABASE vaultfinal;"
cd vaultfinal
DATABASE_URL="postgres://postgres:YOUR_PASSWORD@localhost:5432/vaultfinal" go run ./cmd/migrate up
psql -U postgres -c "ALTER ROLE vaultapp WITH PASSWORD 'changeme';"
```

Migrations must run as the database owner. The server connects as `vaultapp`,
which has fewer permissions.

### 2. Configure the backend

```bash
cp .env.example .env
openssl rand -base64 32
openssl rand -base64 32
```

Use the two generated values for `SESSION_KEY` and `LOCAL_ENCRYPTION_KEY` in
`.env`. The local encryption key is only for development and test data.

### 3. Create the first administrator and start the backend

The server doesn't load `.env` by itself, so load it into your shell first:

```bash
set -a; source .env; set +a
go run ./cmd/bootstrap-admin --email you@example.com --name "Your Name"
go run ./cmd/server
```

The first admin is a super admin. The API runs on `http://localhost:8080`.

### 4. Start the frontend

In a second terminal, from the repo root:

```bash
npm install
cp .env.example .env.local
```

Set the backend address in `.env.local`:

```text
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

Then start the frontend:

```bash
npm run dev
```

Open <http://localhost:9002>. Use `localhost` rather than `127.0.0.1` so sign-in
isn't blocked by CORS.

### 5. Try the full flow

1. Sign in at <http://localhost:9002/admin/login> with the admin you created.
2. Provision one Kit ID and keep its setup code and recovery keys.
3. Save the sample from [CSV format](#csv-format) as `<KitID>.csv` and upload it.
4. In a private window, open <http://localhost:9002/register> and sign up with
   the Kit ID and setup code.
5. Check the charts on the dashboard and try both exports.

## Testing

**Frontend**

```bash
npm run lint
npm run typecheck
npm run build
```

**Backend**

```bash
cd vaultfinal
go test ./...
```

Database tests are skipped unless `VAULT_TEST_DATABASE_URL` is set. Point it at a
throwaway PostgreSQL server where the role can create databases and roles, never
at a real deployment.

## Deployment

The backend is designed to run on one EC2 instance behind nginx, using RDS and
AWS KMS. Secrets are loaded from Parameter Store when the service starts. See
[`vaultfinal/deploy/deploy.md`](vaultfinal/deploy/deploy.md) for the deployment
steps.

Never commit a real `.env` file.

## Further documentation

- [`vaultfinal/docs/FEATURES.md`](vaultfinal/docs/FEATURES.md): backend behaviour
  and API details
- [`vaultfinal/deploy/deploy.md`](vaultfinal/deploy/deploy.md): deployment guide
- [`vaultfinal/docs/CORS.md`](vaultfinal/docs/CORS.md) and
  [`vaultfinal/docs/CORS2.0.md`](vaultfinal/docs/CORS2.0.md): how the frontend
  and API are connected
- [`vaultfinal/docs/modif.md`](vaultfinal/docs/modif.md): log of backend changes

## Team

- Shane O'Connell (team lead)
- Joshua Macpherson
- Phinees Abel-Letshu
- Khusmitkumar Patel
- Vishva Gajera
