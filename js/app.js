'use strict';

document.addEventListener('DOMContentLoaded', function () {
    const shareButton = document.getElementById('shareButton');
    if (!shareButton) return;

    // Check if Web Share API is supported
    if (navigator.share) {
        shareButton.addEventListener('click', async () => {
            try {
                await navigator.share({
                    title: '🔒 PFX to PEM Converter - Free Secure Tool',
                    text: 'A handy tool that converts PFX files to PEM format right in your browser, so your file and password never leave your device. Perfect for setting up SSL on Apache, Nginx, or any web server.',
                    url: window.location.href
                });
            } catch (error) {
                console.error('Error sharing:', error);
            }
        });
    } else {
        // Fallback for browsers that don't support the Web Share API
        shareButton.addEventListener('click', () => {
            // Create a temporary input to copy the URL
            const input = document.createElement('input');
            input.value = window.location.href;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);

            // Change button text temporarily to show feedback
            const originalText = shareButton.innerHTML;
            shareButton.innerHTML = '<svg class="icon mr-2" aria-hidden="true"><use href="#i-check"/></svg> URL Copied!';

            setTimeout(() => {
                shareButton.innerHTML = originalText;
            }, 2000);
        });
    }
});

// Mobile menu toggle
const mobileMenuButton = document.getElementById('mobile-menu-button');
if (mobileMenuButton) {
    mobileMenuButton.addEventListener('click', function () {
        const mobileMenu = document.getElementById('mobile-menu');
        const isHidden = mobileMenu.classList.toggle('hidden');
        this.setAttribute('aria-expanded', String(!isHidden));
    });
}

// Install button, shown only when the browser says the app can be installed.
(function () {
    const button = document.getElementById('installButton');
    if (!button) return;

    let installPrompt = null;
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        installPrompt = event;
        button.hidden = false;
    });
    button.addEventListener('click', () => {
        installPrompt.prompt();
        button.hidden = true; // a prompt can only be used once
    });
    window.addEventListener('appinstalled', () => { button.hidden = true; });
})();

// Sends a message to the service worker and resolves with its answer.
const askWorker = async (message) => {
    const { active } = await navigator.serviceWorker.ready;
    const { port1, port2 } = new MessageChannel();
    return new Promise((resolve) => {
        port1.onmessage = (event) => resolve(event.data);
        active.postMessage(message, [port2]);
    });
};

// The installed app reuses an open window, which may be showing a guide. Carry an
// opened file over to the converter.
if ('launchQueue' in window && !document.getElementById('dropzone')) {
    window.launchQueue.setConsumer(async ({ files, targetURL }) => {
        if (!files || !files.length) {
            // The app shortcut: the reused window is only focused, so go there.
            if (targetURL && new URL(targetURL).hash === '#converter') window.location.assign(targetURL);
            return;
        }
        try {
            await askWorker({ type: 'keep-file', file: await files[0].getFile() });
        } catch (error) {
            console.error('Could not open the launched file:', error);
        }
        // Without the file, the converter page asks for it.
        window.location.assign('/?shared=1');
    });
}

// Password visibility toggle
const togglePassword = document.getElementById('toggle-password');
if (togglePassword) {
    togglePassword.addEventListener('click', function () {
        const passwordInput = document.getElementById('password');
        const use = this.querySelector('use');

        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            if (use) use.setAttribute('href', '#i-eye-slash');
            this.setAttribute('aria-pressed', 'true');
            this.setAttribute('aria-label', 'Hide password');
        } else {
            passwordInput.type = 'password';
            if (use) use.setAttribute('href', '#i-eye');
            this.setAttribute('aria-pressed', 'false');
            this.setAttribute('aria-label', 'Show password');
        }
    });
}

// File upload: drag-and-drop, client-side validation, and a removable file chip
(function () {
    const MAX_BYTES = 10 * 1024 * 1024; // keep in sync with process.php
    const fileInput = document.getElementById('file');
    const dropzone = document.getElementById('dropzone');
    const chip = document.getElementById('file-name');
    const errorEl = document.getElementById('file-error');

    // Only the converter page has the upload UI; bail out everywhere else.
    if (!fileInput || !dropzone || !chip || !errorEl) return;

    const formatSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const showError = (msg) => {
        errorEl.textContent = msg;
        errorEl.classList.remove('hidden');
    };
    const clearError = () => {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
    };

    const clearFile = () => {
        fileInput.value = '';
        chip.innerHTML = '';
    };

    const renderChip = (file) => {
        chip.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'file-chip';
        const label = document.createElement('span');
        label.className = 'flex items-center min-w-0';
        label.innerHTML = '<svg class="icon mr-2" aria-hidden="true"><use href="#i-file-alt"/></svg>';
        const name = document.createElement('span');
        name.className = 'truncate';
        name.textContent = `${file.name} (${formatSize(file.size)})`;
        label.appendChild(name);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'shrink-0 text-faint';
        remove.setAttribute('aria-label', 'Remove selected file');
        remove.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-times"/></svg>';
        remove.addEventListener('click', () => { clearFile(); clearError(); });
        wrap.appendChild(label);
        wrap.appendChild(remove);
        chip.appendChild(wrap);
    };

    const validate = (file) => {
        if (!/\.(pfx|p12)$/i.test(file.name)) {
            return 'Choose a .pfx or .p12 file.';
        }
        if (file.size > MAX_BYTES) {
            return `That file is ${formatSize(file.size)}. The maximum size is 10MB.`;
        }
        return null;
    };

    const handleFile = (file) => {
        if (!file) return;
        const problem = validate(file);
        if (problem) {
            showError(problem);
            clearFile();
            return;
        }
        clearError();
        renderChip(file);
    };

    const password = document.getElementById('password');

    fileInput.addEventListener('change', function () {
        handleFile(this.files[0]);
        // The password is the only thing left to do.
        if (this.files.length) password.focus({ preventScroll: true });
    });

    // Dropped and pasted files go through the input, so they submit with the form
    // and fire the same "change" as a file picked from the dialog.
    const takeFiles = (files) => {
        const all = Array.from(files);
        const file = all.find((f) => /\.(pfx|p12)$/i.test(f.name)) || all[0];
        const dt = new DataTransfer();
        dt.items.add(file);
        fileInput.files = dt.files;
        document.getElementById('converter').scrollIntoView({ block: 'start' });
        fileInput.dispatchEvent(new Event('change'));
    };

    // The whole page accepts a drop: missing the box would otherwise make the
    // browser open the file and leave the page.
    const hasFiles = (e) => Boolean(e.dataTransfer) && e.dataTransfer.types.includes('Files');
    const setDragging = (on) => dropzone.classList.toggle('is-dragover', on);

    ['dragenter', 'dragover'].forEach(evt =>
        document.addEventListener(evt, (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            setDragging(true);
        })
    );
    document.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget) setDragging(false);
    });
    document.addEventListener('dragend', () => setDragging(false));
    document.addEventListener('drop', (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) takeFiles(e.dataTransfer.files);
    });

    // Pasting text, such as a password, carries no files and is left alone.
    document.addEventListener('paste', (e) => {
        if (!e.clipboardData || !e.clipboardData.files.length) return;
        e.preventDefault();
        takeFiles(e.clipboardData.files);
    });

    // A .pfx or .p12 opened with the installed app arrives here.
    if ('launchQueue' in window) {
        window.launchQueue.setConsumer(async ({ files, targetURL }) => {
            if (!files || !files.length) {
                if (targetURL && new URL(targetURL).hash === '#converter') {
                    document.getElementById('converter').scrollIntoView({ block: 'start' });
                    fileInput.focus({ preventScroll: true });
                }
                return;
            }
            try {
                takeFiles([await files[0].getFile()]);
            } catch (error) {
                console.error('Could not open the launched file:', error);
                showError('That file could not be opened. Choose it here instead.');
            }
        });
    }

    // A file shared to the app, or opened from another page, waits in the service worker.
    if (new URLSearchParams(window.location.search).has('shared') && 'serviceWorker' in navigator) {
        window.history.replaceState(null, '', window.location.pathname);
        askWorker({ type: 'take-file' }).then((file) => {
            if (!file) {
                showError('The file did not arrive. Share it again or choose it here.');
                return;
            }
            // Some Android apps share a PKCS#12 file under a name with no extension.
            const unnamed = file.type === 'application/x-pkcs12' && !/\.(pfx|p12)$/i.test(file.name);
            takeFiles([unnamed ? new File([file], `${file.name}.pfx`, { type: file.type }) : file]);
        });
    }

    // Cmd/Ctrl+O opens the file chooser.
    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() !== 'o' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
        e.preventDefault();
        fileInput.click();
    });

    const capsHint = document.getElementById('caps-hint');
    ['keydown', 'keyup'].forEach(evt =>
        password.addEventListener(evt, (e) => {
            if (e.getModifierState) capsHint.hidden = !e.getModifierState('CapsLock');
        })
    );
    password.addEventListener('blur', () => { capsHint.hidden = true; });
})();

// Service Worker Registration
window.addEventListener('load', () => {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js');
    }
});
