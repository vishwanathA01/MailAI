# Security baseline

- Encrypt provider tokens; never store credentials in plaintext.
- Validate OAuth state and provider notifications.
- Enforce organization-level tenant isolation and RBAC.
- Treat email content as untrusted input and defend against prompt injection.
- Require approval by default for outbound email.
- Keep secrets out of source control and logs.
