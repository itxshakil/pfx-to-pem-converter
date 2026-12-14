<div align="center">

<img src="images/logo.webp" alt="PFX to PEM Converter logo" width="96" height="96">

# PFX to PEM Converter

**Convert PFX (PKCS#12) certificates to PEM, private key, and certificate files — securely, in your browser.**

[![Live Demo](https://img.shields.io/badge/Live-Demo-007bff?style=flat-square)](https://pfx-to-pem-converter.shakiltech.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)
[![PHP](https://img.shields.io/badge/PHP-8.2%2B-777BB4?style=flat-square&logo=php&logoColor=white)](https://www.php.net/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.x-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?style=flat-square)](manifest.json)
[![CI](https://github.com/itxshakil/pfx-to-pem-converter/actions/workflows/ci.yml/badge.svg)](https://github.com/itxshakil/pfx-to-pem-converter/actions/workflows/ci.yml)

[**Try it live →**](https://pfx-to-pem-converter.shakiltech.com)

</div>

---

A fast, privacy-first web tool for extracting SSL/TLS certificates from a `.pfx` / `.p12` (PKCS#12) bundle. Choose a PFX file, enter its password, and download the private key, certificate and CA chain as PEM files. The conversion runs in your browser, so the file and password never leave your device.

## Screenshots

| Home | How it works | FAQ |
| --- | --- | --- |
| ![Home page](images/screenshots/HOME_PAGE.png) | ![How it works](images/screenshots/HOW_WORKS.png) | ![FAQ](images/screenshots/FAQ.png) |

## Features

- **PFX → PEM conversion** — extracts the private key and certificate from a PKCS#12 bundle into standard PEM format.
- **Password-protected files** — decrypts encrypted `.pfx` / `.p12` files using the password you supply.
- **One-click ZIP download**: packages the key, certificate and CA chain into a single archive, built in the browser.
- **Converted in your browser**: the PKCS#12 file is decrypted by [node-forge](https://github.com/digitalbazaar/forge) on your device. Nothing is uploaded unless the browser cannot read a file and you choose the server fallback.
- **Hardened by default** — per-request Content-Security-Policy with nonces, CSRF protection using timing-safe comparison, and strict file validation.
- **Installable PWA**: converts with no connection after the first visit, the installed desktop app (Chrome, Edge) opens `.pfx` / `.p12` files, and on Android you can share them to it.
- **Power-user touches**: drop or paste a file anywhere on the page, Cmd/Ctrl+O to choose, and save the PEM files straight to a folder.
- **Built-in SSL guides** — a small library of articles on extracting certificates, certificate chains, SSL vs TLS, renewal, and Apache installation.

## How It Works

1. **Choose** your `.pfx` / `.p12` file.
2. **Enter the password** that protects the bundle.
3. **Copy or download** the private key, certificate and CA chain in PEM format, one by one or as a ZIP.

The conversion runs in the browser (`js/pfx-convert.js`). It covers modern AES and legacy RC2/3DES files, with RSA or EC keys. `process.php` stays as a fallback for browsers without JavaScript and for files the browser cannot read. It uses PHP's `openssl_pkcs12_read` (or `openssl -legacy`) in a temp directory outside the web root that is removed when the request ends.

`npm test` checks the browser converter against OpenSSL, byte for byte, on freshly generated files.

## Tech Stack

- **PHP 8.2+** — server-rendered, no framework. Uses the `openssl` extension.
- **Tailwind CSS 3** — token-driven design system with light/dark support.
- **Vanilla JavaScript** — progressive enhancement, no client framework.
- **Service Worker + Web App Manifest** — offline support and installability.

There are **no Composer dependencies** — the only build tooling is npm + Tailwind for compiling CSS.

## Getting Started

### Prerequisites

- [PHP](https://www.php.net/) **8.2 or later** with the `openssl` extension enabled
- [Node.js](https://nodejs.org/) **18+** and npm (only needed to rebuild the CSS)

### Run locally

```bash
# 1. Clone
git clone https://github.com/itxshakil/pfx-to-pem-converter.git
cd pfx-to-pem-converter

# 2. Install front-end tooling and build the CSS
npm install
npm run build        # or: npm run watch  (rebuild on change)

# 3. Serve with PHP's built-in server
php -S 127.0.0.1:8000
```

Then open <http://127.0.0.1:8000> in your browser. Any PHP-capable web server (Apache, Nginx, or [Laravel Herd](https://herd.laravel.com/)) works too — just point the document root at the project directory.

## Project Structure

```
.
├── index.php            # Converter UI (home page)
├── process.php          # Server fallback: upload and conversion with OpenSSL
├── partials/            # Shared head, header, footer, icon sprite
├── blogs/               # SSL/TLS guide articles
├── resources/css/       # Tailwind source
├── css/                 # Compiled CSS output
├── js/app.js            # Front-end interactions
├── js/pfx-convert.js    # In-browser PFX to PEM conversion
├── js/convert.js        # Hooks the converter into the form
├── js/result.js         # Copy, download and ZIP for the result
├── js/vendor/           # Pinned node-forge build (npm run vendor:forge)
├── sw.js, manifest.json # PWA service worker + manifest
└── images/              # Logo, icons, screenshots
```

## Security

Security is the whole point of this project, so it ships hardened:

- **No upload by default**: conversion runs in the browser. The server fallback writes to a `0700` temp directory outside the web root that is deleted on shutdown.
- **CSRF protection** — tokens validated with `hash_equals` (timing-safe).
- **Content-Security-Policy** — strict, per-request nonce on inline scripts; no inline event handlers.
- **Input validation** — only `.pfx` / `.p12` uploads are accepted.

Found a vulnerability? Please see [SECURITY.md](SECURITY.md) for responsible disclosure.

## Contributing

Contributions are welcome! Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, code style, and the pull-request process. For bugs and feature ideas, open an [issue](https://github.com/itxshakil/pfx-to-pem-converter/issues).

## License

Released under the [MIT License](LICENSE).

## Author

Built by **Shakil Alam** — [shakiltech.com](https://shakiltech.com) · [@itxshakil](https://github.com/itxshakil)

If this tool saved you time, a ⭐ on the repo is appreciated.
