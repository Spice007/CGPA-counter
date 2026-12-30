/**
 * SpiceCGPA Pro — Progressive Web App (PWA) Registration & Direct Install Manager
 */
(function initSpicePwa() {
    'use strict';

    const DISMISS_KEY = 'spicecgpa_pwa_dismissed_at';
    const INSTALLED_KEY = 'spicecgpa_pwa_installed';
    const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

    let deferredPrompt = null;
    let swRegistration = null;

    function isStandaloneMode() {
        return (
            window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true ||
            document.referrer.startsWith('android-app://')
        );
    }

    function getPlatformInfo() {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isAndroid = /Android/i.test(ua);
        const isEdge = /Edg\//i.test(ua);
        const isChrome = /Chrome|CriOS/i.test(ua) && !isEdge && !/OPR|Opera/i.test(ua);
        const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/i.test(ua);
        const isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
        return { isIOS, isAndroid, isEdge, isChrome, isSafari, isMobile };
    }

    function wasBannerDismissedRecently() {
        try {
            const raw = localStorage.getItem(DISMISS_KEY);
            if (!raw) return false;
            const ts = Number(raw);
            return Number.isFinite(ts) && (Date.now() - ts) < DISMISS_TTL_MS;
        } catch (e) {
            return false;
        }
    }

    function markBannerDismissed() {
        try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch (e) {}
    }

    function notifyUser(message, title, type) {
        if (typeof window.showToast === 'function') {
            window.showToast(message, title || 'SpiceCGPA App', type || 'success');
        } else if (typeof window.showMobileToast === 'function') {
            window.showMobileToast(message, title || 'SpiceCGPA App', type || 'success');
        }
    }

    function injectPwaStyles() {
        if (document.getElementById('spice-pwa-styles')) return;
        const style = document.createElement('style');
        style.id = 'spice-pwa-styles';
        style.textContent = `
            .spice-pwa-btn-pill {
                display: inline-flex;
                align-items: center;
                gap: 0.45rem;
                padding: 0.58rem 0.95rem;
                border-radius: 0.75rem;
                border: 1px solid rgba(16, 185, 129, 0.35);
                background: rgba(16, 185, 129, 0.12);
                color: #34d399;
                font-family: 'Inter', sans-serif;
                font-size: 0.85rem;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s ease;
                text-decoration: none;
            }
            .spice-pwa-btn-pill:hover {
                background: rgba(16, 185, 129, 0.2);
                border-color: rgba(16, 185, 129, 0.6);
                transform: translateY(-1px);
                box-shadow: 0 6px 18px rgba(16, 185, 129, 0.2);
            }
            [data-theme="light"] .spice-pwa-btn-pill {
                color: #059669;
                background: rgba(16, 185, 129, 0.1);
                border-color: rgba(16, 185, 129, 0.35);
            }
            .spice-pwa-auth-download {
                width: 100%;
                margin-top: 1rem;
                padding: 0.82rem 1rem;
                border-radius: 0.85rem;
                border: 1px solid rgba(16, 185, 129, 0.28);
                background: linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(14, 165, 233, 0.08));
                color: #e2e8f0;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.75rem;
                cursor: pointer;
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
            }
            .spice-pwa-auth-download:hover {
                border-color: rgba(16, 185, 129, 0.55);
                background: linear-gradient(135deg, rgba(16, 185, 129, 0.18), rgba(14, 165, 233, 0.12));
                transform: translateY(-1px);
            }
            .spice-pwa-auth-download-left {
                display: flex;
                align-items: center;
                gap: 0.7rem;
                text-align: left;
            }
            .spice-pwa-auth-download-icon {
                width: 34px;
                height: 34px;
                border-radius: 0.6rem;
                background: rgba(16, 185, 129, 0.18);
                color: #34d399;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .spice-pwa-auth-download-title {
                font-size: 0.86rem;
                font-weight: 700;
                color: #f8fafc;
                line-height: 1.25;
            }
            .spice-pwa-auth-download-sub {
                font-size: 0.74rem;
                color: #94a3b8;
                line-height: 1.3;
            }
            .spice-pwa-auth-download-cta {
                font-size: 0.76rem;
                font-weight: 700;
                color: #10b981;
                background: rgba(16, 185, 129, 0.14);
                border: 1px solid rgba(16, 185, 129, 0.3);
                padding: 0.35rem 0.7rem;
                border-radius: 999px;
                white-space: nowrap;
            }

            /* Smart Floating Banner */
            .spice-pwa-banner {
                position: fixed;
                right: 20px;
                bottom: 20px;
                z-index: 950;
                max-width: 380px;
                width: calc(100vw - 32px);
                background: rgba(11, 18, 34, 0.94);
                backdrop-filter: blur(18px);
                -webkit-backdrop-filter: blur(18px);
                border: 1px solid rgba(16, 185, 129, 0.35);
                border-radius: 1rem;
                padding: 0.9rem 1rem;
                box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55);
                display: none;
                align-items: center;
                gap: 0.85rem;
                animation: spicePwaSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            }
            .spice-pwa-banner.visible {
                display: flex;
            }
            [data-theme="light"] .spice-pwa-banner {
                background: rgba(255, 255, 255, 0.96);
                box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16);
                border-color: rgba(16, 185, 129, 0.4);
            }
            @media (max-width: 767px) {
                .spice-pwa-banner {
                    left: 16px;
                    right: 16px;
                    bottom: 96px;
                    max-width: none;
                    width: auto;
                }
            }
            @keyframes spicePwaSlideUp {
                from { opacity: 0; transform: translateY(16px); }
                to { opacity: 1; transform: translateY(0); }
            }
            .spice-pwa-banner-icon {
                width: 44px;
                height: 44px;
                border-radius: 0.75rem;
                flex-shrink: 0;
                object-fit: cover;
                border: 1px solid rgba(255, 255, 255, 0.1);
            }
            .spice-pwa-banner-text {
                flex: 1;
                min-width: 0;
            }
            .spice-pwa-banner-title {
                font-family: 'Outfit', 'Inter', sans-serif;
                font-size: 0.92rem;
                font-weight: 700;
                color: #f8fafc;
                margin-bottom: 0.15rem;
            }
            [data-theme="light"] .spice-pwa-banner-title { color: #0f172a; }
            .spice-pwa-banner-desc {
                font-size: 0.77rem;
                color: #94a3b8;
                line-height: 1.35;
            }
            [data-theme="light"] .spice-pwa-banner-desc { color: #475569; }
            .spice-pwa-banner-actions {
                display: flex;
                align-items: center;
                gap: 0.4rem;
                flex-shrink: 0;
            }
            .spice-pwa-banner-install {
                background: linear-gradient(135deg, #10b981, #059669);
                color: #ffffff;
                border: none;
                border-radius: 0.65rem;
                padding: 0.5rem 0.85rem;
                font-size: 0.8rem;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }
            .spice-pwa-banner-install:hover { filter: brightness(1.06); }
            .spice-pwa-banner-close {
                background: transparent;
                border: none;
                color: #94a3b8;
                width: 28px;
                height: 28px;
                border-radius: 0.5rem;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.1rem;
                line-height: 1;
            }
            .spice-pwa-banner-close:hover {
                background: rgba(148, 163, 184, 0.15);
                color: #f8fafc;
            }

            /* Install Guide Modal */
            .spice-pwa-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 1200;
                background: rgba(2, 6, 23, 0.75);
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
            }
            .spice-pwa-modal-backdrop.open {
                display: flex;
            }
            .spice-pwa-modal {
                width: 100%;
                max-width: 460px;
                background: #0f172a;
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 1.35rem;
                padding: 1.5rem;
                color: #f8fafc;
                box-shadow: 0 28px 65px rgba(0, 0, 0, 0.65);
                font-family: 'Inter', sans-serif;
            }
            [data-theme="light"] .spice-pwa-modal {
                background: #ffffff;
                color: #0f172a;
                border-color: rgba(15, 23, 42, 0.12);
            }
            .spice-pwa-modal-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.85rem;
                margin-bottom: 1rem;
            }
            .spice-pwa-modal-brand {
                display: flex;
                align-items: center;
                gap: 0.85rem;
            }
            .spice-pwa-modal-brand img {
                width: 48px;
                height: 48px;
                border-radius: 0.85rem;
            }
            .spice-pwa-modal-brand h3 {
                font-family: 'Outfit', 'Inter', sans-serif;
                font-size: 1.15rem;
                font-weight: 800;
                margin: 0 0 0.15rem;
            }
            .spice-pwa-modal-brand p {
                font-size: 0.8rem;
                color: #94a3b8;
                margin: 0;
            }
            .spice-pwa-modal-close {
                background: rgba(148, 163, 184, 0.12);
                border: none;
                color: #94a3b8;
                width: 32px;
                height: 32px;
                border-radius: 0.6rem;
                cursor: pointer;
                font-size: 1.15rem;
            }
            .spice-pwa-modal-close:hover {
                background: rgba(148, 163, 184, 0.22);
                color: #f8fafc;
            }
            .spice-pwa-status-row {
                display: flex;
                flex-wrap: wrap;
                gap: 0.45rem;
                margin-bottom: 1rem;
            }
            .spice-pwa-chip {
                font-size: 0.74rem;
                font-weight: 600;
                padding: 0.28rem 0.6rem;
                border-radius: 999px;
                background: rgba(16, 185, 129, 0.12);
                border: 1px solid rgba(16, 185, 129, 0.28);
                color: #34d399;
            }
            .spice-pwa-steps {
                background: rgba(2, 6, 23, 0.45);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 0.95rem;
                padding: 1rem 1.1rem;
                margin-bottom: 1.15rem;
            }
            [data-theme="light"] .spice-pwa-steps {
                background: #f8fafc;
                border-color: rgba(15, 23, 42, 0.08);
            }
            .spice-pwa-steps h4 {
                font-size: 0.88rem;
                font-weight: 700;
                margin: 0 0 0.65rem;
                color: #34d399;
            }
            [data-theme="light"] .spice-pwa-steps h4 { color: #059669; }
            .spice-pwa-steps ol {
                margin: 0;
                padding-left: 1.2rem;
                display: flex;
                flex-direction: column;
                gap: 0.5rem;
                font-size: 0.85rem;
                line-height: 1.45;
                color: #cbd5e1;
            }
            [data-theme="light"] .spice-pwa-steps ol { color: #334155; }
            .spice-pwa-modal-footer {
                display: flex;
                gap: 0.65rem;
                justify-content: flex-end;
            }
            .spice-pwa-modal-btn-primary {
                flex: 1;
                padding: 0.78rem 1rem;
                border-radius: 0.75rem;
                border: none;
                background: linear-gradient(135deg, #10b981, #059669);
                color: #ffffff;
                font-weight: 700;
                font-size: 0.88rem;
                cursor: pointer;
            }
            .spice-pwa-modal-btn-secondary {
                padding: 0.78rem 1.1rem;
                border-radius: 0.75rem;
                border: 1px solid rgba(148, 163, 184, 0.25);
                background: transparent;
                color: inherit;
                font-weight: 600;
                font-size: 0.88rem;
                cursor: pointer;
            }
        `;
        document.head.appendChild(style);
    }

    function ensureInstallModal() {
        let backdrop = document.getElementById('spice-pwa-modal-backdrop');
        if (backdrop) return backdrop;

        backdrop = document.createElement('div');
        backdrop.id = 'spice-pwa-modal-backdrop';
        backdrop.className = 'spice-pwa-modal-backdrop';
        backdrop.innerHTML = `
            <div class="spice-pwa-modal" role="dialog" aria-modal="true" aria-labelledby="spice-pwa-modal-title">
                <div class="spice-pwa-modal-head">
                    <div class="spice-pwa-modal-brand">
                        <img src="/src/icons/icon-192.png" alt="SpiceCGPA App Icon">
                        <div>
                            <h3 id="spice-pwa-modal-title">Download SpiceCGPA App</h3>
                            <p>Install directly from the website — no app store needed</p>
                        </div>
                    </div>
                    <button type="button" class="spice-pwa-modal-close" id="spice-pwa-modal-close" aria-label="Close">&times;</button>
                </div>
                <div class="spice-pwa-status-row" id="spice-pwa-status-row"></div>
                <div class="spice-pwa-steps" id="spice-pwa-steps"></div>
                <div class="spice-pwa-modal-footer">
                    <button type="button" class="spice-pwa-modal-btn-primary" id="spice-pwa-modal-install" style="display:none;">Install Now</button>
                    <button type="button" class="spice-pwa-modal-btn-secondary" id="spice-pwa-modal-done">Got it</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        const closeModal = () => backdrop.classList.remove('open');
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closeModal();
        });
        document.getElementById('spice-pwa-modal-close').addEventListener('click', closeModal);
        document.getElementById('spice-pwa-modal-done').addEventListener('click', closeModal);
        document.getElementById('spice-pwa-modal-install').addEventListener('click', async () => {
            closeModal();
            await promptNativeInstall();
        });

        return backdrop;
    }

    function openInstallGuideModal(preferredPlatform) {
        const backdrop = ensureInstallModal();
        const detected = getPlatformInfo();
        const targetPlatform = preferredPlatform || (detected.isIOS ? 'ios' : detected.isAndroid ? 'android' : 'desktop');

        const statusRow = document.getElementById('spice-pwa-status-row');
        const swReady = Boolean(swRegistration || (navigator.serviceWorker && navigator.serviceWorker.controller));
        statusRow.innerHTML = `
            <span class="spice-pwa-chip">Web App Manifest ✓</span>
            <span class="spice-pwa-chip">${swReady ? 'Offline Ready ✓' : 'PWA Enabled ✓'}</span>
            <span class="spice-pwa-chip">Fast &amp; Lightweight</span>
        `;

        const stepsEl = document.getElementById('spice-pwa-steps');
        const directBtn = document.getElementById('spice-pwa-modal-install');

        if (deferredPrompt && (!preferredPlatform || preferredPlatform === (detected.isAndroid ? 'android' : 'desktop'))) {
            directBtn.style.display = 'block';
            stepsEl.innerHTML = `
                <h4>Ready for One-Click Download</h4>
                <ol>
                    <li>Click <strong>Install Now</strong> below.</li>
                    <li>Confirm <strong>Install</strong> in your browser prompt.</li>
                    <li>Launch <strong>SpiceCGPA</strong> directly from your home screen, Start menu, or app launcher.</li>
                </ol>
            `;
        } else if (targetPlatform === 'ios') {
            directBtn.style.display = 'none';
            stepsEl.innerHTML = `
                <h4>Install on iPhone / iPad (Safari)</h4>
                <ol>
                    <li>Open this site in <strong>Safari</strong> and tap the <strong>Share</strong> button (square with upward arrow).</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> in the top-right corner to install SpiceCGPA onto your home screen.</li>
                </ol>
            `;
        } else if (targetPlatform === 'android') {
            directBtn.style.display = 'none';
            stepsEl.innerHTML = `
                <h4>Install on Android</h4>
                <ol>
                    <li>Open this site in <strong>Chrome</strong> or <strong>Samsung Internet</strong> and tap the menu button (<strong>⋮</strong> or <strong>≡</strong>).</li>
                    <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>Confirm <strong>Install</strong> to add SpiceCGPA to your app drawer.</li>
                </ol>
            `;
        } else {
            directBtn.style.display = 'none';
            const browserHint = detected.isEdge ? 'Microsoft Edge' : 'Chrome / Desktop Browser';
            stepsEl.innerHTML = `
                <h4>Install on Desktop (${browserHint})</h4>
                <ol>
                    <li>Look for the <strong>Install</strong> icon on the right side of your address bar.</li>
                    <li>Or open the browser menu (<strong>⋮</strong> / <strong>⋯</strong>) → <strong>Apps</strong> (or <strong>Cast, save, and share</strong>) → <strong>Install SpiceCGPA</strong>.</li>
                    <li>Confirm <strong>Install</strong> to open SpiceCGPA as a standalone desktop app.</li>
                </ol>
            `;
        }

        backdrop.classList.add('open');
    }

    function ensureInstallBanner() {
        let banner = document.getElementById('spice-pwa-banner');
        if (banner) return banner;

        banner = document.createElement('aside');
        banner.id = 'spice-pwa-banner';
        banner.className = 'spice-pwa-banner';
        banner.setAttribute('aria-label', 'Download SpiceCGPA App');
        banner.innerHTML = `
            <img src="/src/icons/icon-192.png" alt="SpiceCGPA" class="spice-pwa-banner-icon">
            <div class="spice-pwa-banner-text">
                <div class="spice-pwa-banner-title">Install SpiceCGPA App</div>
                <div class="spice-pwa-banner-desc">Fast access from your home screen &amp; offline support.</div>
            </div>
            <div class="spice-pwa-banner-actions">
                <button type="button" class="spice-pwa-banner-install" id="spice-pwa-banner-install">Download</button>
                <button type="button" class="spice-pwa-banner-close" id="spice-pwa-banner-close" aria-label="Dismiss">&times;</button>
            </div>
        `;
        document.body.appendChild(banner);

        document.getElementById('spice-pwa-banner-install').addEventListener('click', () => {
            window.triggerPwaInstall();
        });
        document.getElementById('spice-pwa-banner-close').addEventListener('click', () => {
            banner.classList.remove('visible');
            markBannerDismissed();
        });

        return banner;
    }

    function updateBannerVisibility() {
        if ((document.body && document.body.dataset.pwaNoBanner === 'true') || isStandaloneMode() || wasBannerDismissedRecently()) {
            const existing = document.getElementById('spice-pwa-banner');
            if (existing) existing.classList.remove('visible');
            return;
        }

        const { isIOS, isMobile } = getPlatformInfo();
        if (deferredPrompt || isIOS || isMobile) {
            const banner = ensureInstallBanner();
            banner.classList.add('visible');
        }
    }

    function syncInstallElements() {
        const standalone = isStandaloneMode();
        document.querySelectorAll('[data-pwa-install]').forEach((el) => {
            if (standalone) {
                if (el.getAttribute('data-pwa-hide-installed') === 'true') {
                    el.style.display = 'none';
                } else {
                    el.setAttribute('data-pwa-installed', 'true');
                    const labelEl = el.querySelector('[data-pwa-label]');
                    if (labelEl) {
                        labelEl.textContent = 'App Installed';
                    }
                }
            } else {
                if (el.getAttribute('data-pwa-hide-installed') === 'true') {
                    el.style.display = '';
                }
                const labelEl = el.querySelector('[data-pwa-label]');
                if (labelEl && deferredPrompt) {
                    const readyText = el.getAttribute('data-pwa-ready-text');
                    if (readyText) labelEl.textContent = readyText;
                }
            }
        });
        updateBannerVisibility();
    }

    async function promptNativeInstall() {
        if (!deferredPrompt) {
            openInstallGuideModal();
            return false;
        }

        const promptEvent = deferredPrompt;
        deferredPrompt = null;

        try {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice && choice.outcome === 'accepted') {
                const banner = document.getElementById('spice-pwa-banner');
                if (banner) banner.classList.remove('visible');
                notifyUser('Installing SpiceCGPA App...', 'Downloading App', 'success');
                return true;
            }
        } catch (err) {
            console.warn('[PWA] Install prompt failed:', err);
            openInstallGuideModal();
        }
        syncInstallElements();
        return false;
    }

    window.openPwaGuide = openInstallGuideModal;

    window.triggerPwaInstall = async function triggerPwaInstall(preferredPlatform) {
        if (isStandaloneMode() && !preferredPlatform) {
            notifyUser('You are already using the installed SpiceCGPA App!', 'App Installed', 'success');
            return;
        }
        const detected = getPlatformInfo();
        const currentPlatform = detected.isIOS ? 'ios' : detected.isAndroid ? 'android' : 'desktop';
        if (deferredPrompt && (!preferredPlatform || preferredPlatform === currentPlatform)) {
            await promptNativeInstall();
        } else {
            openInstallGuideModal(preferredPlatform);
        }
    };

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        syncInstallElements();
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        try {
            localStorage.setItem(INSTALLED_KEY, '1');
        } catch (e) {}
        const banner = document.getElementById('spice-pwa-banner');
        if (banner) banner.classList.remove('visible');
        syncInstallElements();
        notifyUser('SpiceCGPA has been installed! Launch it anytime from your home screen or desktop.', 'App Installed', 'success');
    });

    document.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-pwa-install]');
        if (!trigger) return;
        e.preventDefault();
        const platform = trigger.getAttribute('data-pwa-platform') || undefined;
        window.triggerPwaInstall(platform);
    });

    async function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

        try {
            swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
            swRegistration.addEventListener('updatefound', () => {
                const newWorker = swRegistration.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        newWorker.postMessage({ type: 'SKIP_WAITING' });
                    }
                });
            });
        } catch (err) {
            console.warn('[PWA] Service Worker registration failed:', err);
        }
    }

    function boot() {
        injectPwaStyles();
        syncInstallElements();
        registerServiceWorker();

        // Delay mobile/fallback banner slightly so initial UI settles cleanly
        setTimeout(() => {
            syncInstallElements();
        }, 1200);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
