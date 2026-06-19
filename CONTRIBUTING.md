# Contributing to EchoTime

Thank you for your interest in contributing to **EchoTime**! We welcome contributions from developers of all skill levels, whether you are fixing bugs, improving documentation, submitting feature proposals, or refining design assets.

---

## Table of Contents
1. [Code of Conduct](#code-of-conduct)
2. [Getting Started](#getting-started)
3. [Development Environment Setup](#development-environment-setup)
4. [Branching Strategy](#branching-strategy)
5. [Pull Request Process](#pull-request-process)
6. [Coding Guidelines & Standards](#coding-guidelines--standards)
7. [Testing Instructions](#testing-instructions)
8. [Reporting Bugs](#reporting-bugs)
9. [Feature Requests](#feature-requests)

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md). Please read it before contributing.

---

## Getting Started

1. **Fork the Repository**: Click the **Fork** button on GitHub.
2. **Clone your Fork**:
   ```bash
   git clone https://github.com/YOUR-USERNAME/EchoTime.git
   cd EchoTime
   ```
3. **Set Up Upstream Remote**:
   ```bash
   git remote add upstream https://github.com/echotime/EchoTime.git
   ```

---

## Development Environment Setup

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Docker & Docker Compose** (Optional, for container testing)
- **Redis** (Optional, for BullMQ background workers)

### Installation
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   The application will run with live-reloading at `http://localhost:3000`.

---

## Branching Strategy

We follow a feature-branch workflow:
- `main` or `master`: Production-ready releases.
- Feature branches: `feature/short-description` (e.g. `feature/jwt-auth`)
- Bug fix branches: `fix/issue-description` (e.g. `fix/sse-reconnect`)
- Documentation branches: `docs/topic` (e.g. `docs/api-guide`)

---

## Pull Request Process

1. **Sync with Upstream**:
   ```bash
   git checkout master
   git pull upstream master
   ```
2. **Create a Topic Branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Commit your Changes**: Write clear, imperative commit messages:
   ```bash
   git commit -m "feat(api): add health check telemetry metrics"
   ```
4. **Run Tests & Linter**: Ensure all tests pass:
   ```bash
   npm test
   ```
5. **Push to Your Fork**:
   ```bash
   git push origin feature/your-feature-name
   ```
6. **Open a Pull Request**: Submit your PR targeting the `master` branch of `echotime/EchoTime`. Fill out the provided Pull Request Template completely.

---

## Coding Guidelines & Standards

- **JavaScript**: Follow ES6+ conventions. Use clean, self-documenting variable and function names.
- **Node.js**: Keep async code structured with `async/await` and handle errors gracefully.
- **API Endpoints**: Return standard JSON payloads with consistent HTTP status codes (`200`, `201`, `400`, `404`, `500`).
- **Database Access**: Perform SQLite mutations strictly via prepared statements in `db/database.js`.
- **CSS**: Use CSS Custom Properties defined in `public/css/style.css` for consistent dark/cosmic branding.

---

## Testing Instructions

Run the built-in automated test suite:
```bash
npm test
```
When creating new features or fixing bugs, add corresponding unit or integration tests inside the `test/` directory.

---

## Reporting Bugs

Before creating a bug report:
1. Search existing [GitHub Issues](https://github.com/echotime/EchoTime/issues) to avoid duplicates.
2. If unresolved, open a new issue using our **Bug Report Template**.
3. Include clear steps to reproduce, expected behavior, actual behavior, and environment specs.

---

## Feature Requests

We encourage feature suggestions! Please submit feature requests using our **Feature Request Template** with details on the problem it solves and proposed implementation options.
