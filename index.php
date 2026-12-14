<?php
session_start();

// Generate CSRF token if it doesn't exist
if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

$page = [
    'title'         => 'PFX to PEM Converter: Extract Private Key & Certificate',
    'description'   => 'Convert PFX or P12 to PEM in your browser. Get the private key, certificate, fullchain and CA chain. Your file and password are not uploaded.',
    'keywords'      => 'PFX to PEM, convert PFX to PEM, P12 to PEM, extract private key from PFX, extract certificate from PFX, PFX converter, PKCS#12 to PEM',
    'canonical'     => 'https://pfx-to-pem-converter.shakiltech.com/',
    'ogTitle'       => 'Convert PFX to PEM in your browser',
    'ogDescription' => 'Get the private key, certificate and CA chain from a .pfx or .p12 file. Free, and nothing is uploaded.',
    'isHome'        => true,
    'jsonld'        => <<<'JSONLD'
{
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "PFX to PEM Converter",
    "description": "Convert PFX and P12 files to PEM in your browser. Extracts the private key, certificate, fullchain and CA chain.",
    "url": "https://pfx-to-pem-converter.shakiltech.com/",
    "applicationCategory": "SecurityApplication",
    "operatingSystem": "Any",
    "browserRequirements": "Requires JavaScript",
    "featureList": [
        "Converts in the browser without uploading the file",
        "Reads .pfx and .p12 files",
        "Supports AES, RC2 and 3DES encryption",
        "Supports RSA and EC keys",
        "Exports private.pem, cert.pem, fullchain.pem and ca-chain.pem",
        "Works offline and installs as an app"
    ],
    "author": {
        "@type": "Person",
        "name": "Shakil Alam",
        "url": "https://shakiltech.com"
    },
    "offers": {
        "@type": "Offer",
        "price": 0,
        "priceCurrency": "USD"
    }
}
JSONLD,
];

// The service worker keeps a copy of this page for offline use; not this one.
if (!empty($_SESSION['error'])) {
    header('X-No-Offline-Copy: 1');
}

require $_SERVER['DOCUMENT_ROOT'] . '/partials/head.php';
require $_SERVER['DOCUMENT_ROOT'] . '/partials/header.php';

$faqs = [
    'What happens to my file?' => 'It stays on your device. JavaScript in your browser reads the .pfx file and writes the PEM files, so the file, password and private key are never uploaded. If your browser cannot read a file, you can choose to convert it on our server instead. It is then sent over HTTPS, processed in a temporary folder outside the website and deleted in the same request.',
    'What is a .pfx or .p12 file?' => 'Both are PKCS#12 archives: one password-protected file holding a private key, its certificate and usually the intermediate certificates. Windows and IIS tend to use .pfx, other tools .p12. The format is the same.',
    'Why convert PFX to PEM?' => 'Apache, Nginx, HAProxy and many other tools expect the certificate and private key as separate PEM text files rather than a single PFX bundle.',
    'Which PEM files will I get?' => '<code>private.pem</code> is the unencrypted private key and <code>cert.pem</code> is your certificate. If the file includes a chain you also get <code>ca-chain.pem</code>, plus <code>fullchain.pem</code> when there are intermediate certificates.',
    'How do I convert PFX to PEM with OpenSSL?' => 'To do it on the command line, run these two commands. On OpenSSL 3, add <code>-legacy</code> for older files.<pre>openssl pkcs12 -in file.pfx -nocerts -nodes -out private.pem
openssl pkcs12 -in file.pfx -clcerts -nokeys -out cert.pem</pre><a href="/blogs/extract-ssl-certificate-from-pfx/">Read the full OpenSSL guide</a>.',
];

$guides = [
    'extract-ssl-certificate-from-pfx' => 'Extract a certificate from a PFX file',
    'install-ssl-apache'               => 'Install an SSL certificate on Apache',
    'ssl-certificate-chain'            => 'How certificate chains work',
    'renew-ssl-certificate'            => 'Renew an SSL certificate',
    'ssl-tls-key-difference'           => 'SSL and TLS, compared',
    'ssl-importance'                   => 'Why SSL matters',
];
?>
    <main class="grow">
        <section id="converter" class="hero scroll-mt-16">
            <h1 class="hero-title">Convert PFX to PEM.</h1>
            <p class="hero-sub"><span class="block">Free, and done on your device.</span> <span class="block">Your file and password are not uploaded.</span></p>

            <div class="converter">
                <?php if (!empty($_SESSION['error'])): ?>
                    <div class="form-alert" role="alert">
                        <svg class="icon" aria-hidden="true"><use href="#i-circle-exclamation"/></svg>
                        <span><?= htmlspecialchars($_SESSION['error']) ?></span>
                    </div>
                <?php endif; ?>

                <noscript>
                    <p class="form-alert">JavaScript is off, so converting will upload your file and password to our server. They are deleted as soon as the conversion finishes.</p>
                </noscript>

                <form id="convert-form" action="process.php" method="post" enctype="multipart/form-data">
                    <input type="hidden" name="csrf_token" value="<?= htmlspecialchars($_SESSION['csrf_token']) ?>">

                    <div id="dropzone">
                        <label class="custom-file-input">
                            <svg class="icon dropzone-icon" aria-hidden="true"><use href="#i-file-arrow-up"/></svg>
                            <span class="dropzone-title">Drop or paste your .pfx or .p12 file</span>
                            <span class="dropzone-hint">or <span class="dropzone-link">choose a file</span>, up to 10 MB</span>
                            <input id="file" type="file" name="file" required accept=".pfx,.p12,application/x-pkcs12" aria-describedby="file-error">
                        </label>
                        <div id="file-name"></div>
                        <p id="file-error" class="hidden" role="alert"></p>
                    </div>

                    <div class="field">
                        <label class="sr-only" for="password">File password</label>
                        <input id="password" type="password" name="password" autocomplete="off" placeholder="File password" class="field-input">
                        <button type="button" id="toggle-password" class="field-toggle" aria-label="Show password" aria-pressed="false">
                            <svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>
                        </button>
                    </div>
                    <p id="caps-hint" class="caps-hint" role="status" hidden>Caps Lock is on.</p>
                        <div id="convert-error" class="convert-error" role="alert" hidden>
                            <p class="flex items-start gap-2 text-body">
                                <svg class="icon mt-0.5 shrink-0 text-danger" aria-hidden="true"><use href="#i-circle-exclamation"/></svg>
                                <span id="convert-error-text"></span>
                            </p>
                            <div id="server-fallback" hidden>
                                <button type="button" id="server-fallback-button"
                                        class="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg btn-secondary font-medium">
                                    <svg class="icon" aria-hidden="true"><use href="#i-server"/></svg>Convert on our server instead
                                </button>
                                <p class="mt-2 text-faint">This uploads the file and password over HTTPS. They are deleted as soon as the conversion finishes.</p>
                            </div>
                        </div>

                        <button type="submit" class="btn-gradient submit-button">Convert to PEM</button>
                    </form>
                    <p class="hero-note">Private key, certificate and CA chain. No sign-up.</p>
                </div>
        </section>

        <?php
        // js/convert.js fills this in, and names the ZIP, after converting in the browser.
        $result = ['key' => '', 'cert' => '', 'fullchain' => '', 'chain' => ''];
        $resultIntro = 'Converted in your browser. Your file and password never left this device.';
        require $_SERVER['DOCUMENT_ROOT'] . '/partials/result.php';
        ?>

        <section id="how-it-works" class="band band-alt scroll-mt-16" aria-labelledby="how-heading">
            <div class="band-inner">
                <h2 id="how-heading" class="band-title">Three steps.</h2>
                <ol class="steps">
                    <li><h3>Choose your file</h3><p>Drop in a .pfx or .p12. It stays on your computer.</p></li>
                    <li><h3>Enter its password</h3><p>Your browser uses it to unlock the file.</p></li>
                    <li><h3>Save the PEM files</h3><p>Copy, download, zip them, or save them to a folder.</p></li>
                </ol>
            </div>
        </section>

        <section id="supported" class="band scroll-mt-16" aria-labelledby="supported-heading">
            <div class="band-inner">
                <h2 id="supported-heading" class="band-title">All in your browser.</h2>
                <p class="band-sub">Your browser does the work, so here is what it can handle.</p>
                <dl class="specs">
                    <div><dt>Adding a file</dt><dd>Choose it, drop it anywhere on the page, or paste it</dd></div>
                    <div><dt>Offline</dt><dd>Works with no connection after your first visit</dd></div>
                    <div><dt>Installed app</dt><dd>Open .pfx and .p12 files with it on desktop, or share them to it on Android</dd></div>
                    <div><dt>Shortcuts</dt><dd><kbd>⌘</kbd> or <kbd>Ctrl</kbd> with <kbd>O</kbd> to choose, <kbd>V</kbd> to paste, then <kbd>Enter</kbd></dd></div>
                    <div><dt>File types</dt><dd>.pfx and .p12 (PKCS#12)</dd></div>
                    <div><dt>Encryption</dt><dd>AES, and legacy RC2 and 3DES</dd></div>
                    <div><dt>Keys</dt><dd>RSA and EC</dd></div>
                    <div><dt>Passwords</dt><dd>Including non-English characters</dd></div>
                    <div><dt>Output</dt><dd><span class="whitespace-nowrap">private.pem</span>, <span class="whitespace-nowrap">cert.pem</span>, <span class="whitespace-nowrap">fullchain.pem</span>, <span class="whitespace-nowrap">ca-chain.pem</span>, ZIP</dd></div>
                    <div><dt>Certificate check</dt><dd>Expiry date, domains, and whether the key matches</dd></div>
                </dl>
            </div>
        </section>

        <section id="faq" class="band band-alt scroll-mt-16" aria-labelledby="faq-heading">
            <div class="band-inner">
                <h2 id="faq-heading" class="band-title">Questions.</h2>
                <div class="faq">
                    <?php foreach ($faqs as $question => $answer): ?>
                    <details>
                        <summary><?= htmlspecialchars($question) ?><svg class="icon" aria-hidden="true"><use href="#i-chevron-down"/></svg></summary>
                        <div class="faq-answer"><?= $answer ?></div>
                    </details>
                    <?php endforeach; ?>
                </div>
            </div>
        </section>

        <section class="band" aria-labelledby="guides-heading">
            <div class="band-inner">
                <h2 id="guides-heading" class="band-title">Guides.</h2>
                <ul class="guides">
                    <?php foreach ($guides as $slug => $title): ?>
                    <li><a href="/blogs/<?= $slug ?>/"><?= htmlspecialchars($title) ?><svg class="icon" aria-hidden="true"><use href="#i-arrow-right"/></svg></a></li>
                    <?php endforeach; ?>
                </ul>
            </div>
        </section>
    </main>
    <script src="<?= $asset('/js/pfx-convert.js') ?>" defer></script>
    <script src="<?= $asset('/js/cert-details.js') ?>" defer></script>
    <script src="<?= $asset('/js/result.js') ?>" defer></script>
    <script src="<?= $asset('/js/convert.js') ?>" defer></script>
<?php
require $_SERVER['DOCUMENT_ROOT'] . '/partials/footer.php';

unset($_SESSION['error']);
