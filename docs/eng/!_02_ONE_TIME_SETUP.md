# One-time ARGOS setup

Run this document only during the initial infrastructure setup.

## 1. Network standard

```text
CHR:            10.3.3.1
ARGOS server:   10.3.3.254
Devices:        10.3.3.2 through 10.3.3.253
```

Each CHR peer must have a unique `/32`.

## 2. Create the CA on the CHR

Check the clock:

```routeros
/system clock print
/system ntp client print
```

Create and sign the CA:

```routeros
/certificate add \
    name=argos-ca \
    common-name="ARGOS Root CA" \
    organization="BIONIC" \
    key-size=2048 \
    digest-algorithm=sha256 \
    days-valid=3650 \
    key-usage=key-cert-sign,crl-sign

/certificate sign argos-ca
/certificate set [find where name="argos-ca"] trusted=yes
```

Verify it:

```routeros
/certificate print detail where name="argos-ca"
```

This CA will be reused for every device.

## 3. Export the public CA

```routeros
/certificate export-certificate \
    argos-ca \
    type=pem \
    file-name=argos-ca
```

Download:

```text
argos-ca.crt
```

The CA private key must remain on the CHR.

## 4. Configure the backend

Copy the public CA and rename it to the default backend path:

```text
backend/certs/routeros-ca.pem
```

In `backend/.env`:

```env
MANAGEMENT_NETWORKS=10.3.3.0/24
ALLOWED_ROUTER_API_PORTS=8729
ROUTEROS_CA_FILE=certs/routeros-ca.pem
POLLING_ENABLED=true
```

Preserve:

```env
CREDENTIAL_ENCRYPTION_KEY=...
```

Do not replace this key after credentials have been stored.

## 5. Backups

With Docker Compose running, create an online backup from the repository root:

```powershell
.\scripts\backup-database.ps1
```

For local development, stop the API and poller before copying SQLite:

```powershell
New-Item .\backups -ItemType Directory -Force
Copy-Item .\backend\argos.db `
  ".\backups\argos-$(Get-Date -Format 'yyyyMMdd-HHmmss').db"
```

The existing `.gitignore` excludes databases, `.env`, local certificates and
`backups/`. Store a copy of `backend/.env` in separate secure storage; the
database and encryption key are both required to recover stored credentials.

Start the API and the standalone poller from the `backend` directory. Use the
[daily execution guide](./!_01_LOCAL_EXECUTION.md) after this initial setup.
