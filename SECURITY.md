# Security Policy

At **EchoTime**, we take the security and privacy of digital memories, time capsules, and user data extremely seriously. We appreciate the security community's efforts in identifying vulnerabilities and disclosing them responsibly.

---

## Supported Versions

Only the latest major release of EchoTime receives security updates.

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues.**

If you discover a vulnerability or potential security risk in EchoTime, please report it privately:

1. **Email**: Send an encrypted report to `security@echotime.app` or contact the core maintainer team.
2. **Details to Include**:
   - Description of the vulnerability and potential impact.
   - Proof of concept (PoC) or step-by-step instructions to reproduce.
   - Affected endpoints or components (e.g. SQLite database queries, file uploads, SSE endpoints).
   - Suggestions for remediation (if available).

---

## Response Timeline & SLAs

- **Acknowledgement**: Within 24-48 hours of receipt.
- **Initial Assessment**: Within 5 business days.
- **Fix & Patch Release**: Critical vulnerabilities are patched within 14 days; non-critical within 30 days.

---

## Security Best Practices for Self-Hosting & Deployment

When deploying EchoTime in production:
1. **Secrets Management**: Never check `.env` files into source control. Always generate strong random secrets for management tokens and passwords.
2. **Reverse Proxy & HTTPS**: Always run EchoTime behind an HTTPS-enabled reverse proxy (Nginx, Traefik, Caddy, Cloudflare) with TLS 1.3.
3. **Volume Permissions**: Restrict permissions on the SQLite data directory (`db/`) and user upload folder (`uploads/`) so only the `node` process user can read/write.
4. **File Upload Restrictions**: Ensure file upload limits (`100MB` default) and extension validation are configured according to your organization's compliance policy.
