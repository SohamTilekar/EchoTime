# Release Guide for Maintainers

This document details the step-by-step process for creating official versioned releases for **EchoTime**.

---

## Release Process Overview

EchoTime adheres to [Semantic Versioning (SemVer)](https://semver.org/):
- **MAJOR** (`vX.0.0`): Incompatible API or database schema breaking changes.
- **MINOR** (`v0.X.0`): Backwards-compatible new features.
- **PATCH** (`v0.0.X`): Backwards-compatible bug fixes and performance improvements.

Releases are triggered automatically via GitHub Actions whenever a git tag matching `v*` (e.g. `v1.0.0`) is pushed to the GitHub repository.

---

## Step-by-Step Release Checklist

### 1. Verification & Testing
Ensure the `master` branch is clean, up-to-date, and passes all tests:
```bash
git checkout master
git pull origin master
npm test
npm run lint
```

### 2. Update Documentation & Changelog
1. Edit `package.json` to update the `"version"` field:
   ```json
   "version": "1.0.1"
   ```
2. Update `CHANGELOG.md` under the `## [Unreleased]` section by moving items into a new version header:
   ```markdown
   ## [1.0.1] - 2026-08-11
   ### Fixed
   - Fixed SSE reconnection edge case on low bandwidth.
   ```
3. Commit release prep changes:
   ```bash
   git commit -am "chore(release): prepare release v1.0.1"
   ```

### 3. Create and Push Version Tag
Create a signed git tag and push it to GitHub:
```bash
git tag -a v1.0.1 -m "Release v1.0.1"
git push origin master --tags
```

### 4. Automated CI/CD Execution
Once pushed, the following workflows run automatically:
1. **CI Pipeline** (`ci.yml`): Runs linter, syntax checks, and test suite.
2. **Release Workflow** (`release.yml`): Builds release ZIP bundle, generates SHA256 checksums, creates GitHub Release notes.
3. **Docker Publish Workflow** (`docker-publish.yml`): Builds multi-arch Docker image and pushes to GitHub Container Registry (`ghcr.io/echotime/echotime:1.0.1` and `latest`).

---

## Post-Release Verification

- Check the [GitHub Releases Page](https://github.com/echotime/EchoTime/releases) to confirm the release draft was published with assets attached.
- Verify Docker pull:
  ```bash
  docker pull ghcr.io/echotime/echotime:1.0.1
  ```
