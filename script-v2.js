// Mobile menu toggle
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');

function setMobileMenu(open) {
  if (!navLinks || !navToggle) return;
  if (open) {
    navLinks.classList.add('open');
    navLinks.style.setProperty('display', 'flex', 'important');
    navToggle.setAttribute('aria-expanded', 'true');
  } else {
    navLinks.classList.remove('open');
    navLinks.style.removeProperty('display');
    navToggle.setAttribute('aria-expanded', 'false');
  }
}

if (navToggle && navLinks) {
  navToggle.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isOpen = navLinks.classList.contains('open');
    setMobileMenu(!isOpen);
  });
}

// Dropdown toggle on click
document.querySelectorAll('.dropdown-toggle').forEach(toggle => {
  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    const menu = toggle.nextElementSibling;
    const isOpen = menu && menu.style.display === 'block';

    document.querySelectorAll('.dropdown-menu').forEach(m => m.style.display = 'none');

    if (!isOpen && menu) {
      menu.style.display = 'block';
    }
  });
});

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown')) {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.style.display = 'none');
  }
  // Close mobile menu when clicking outside the nav
  if (navLinks && navLinks.classList.contains('open') &&
      !e.target.closest('.nav-container')) {
    setMobileMenu(false);
  }
});

// Close mobile menu when clicking a link
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => {
    setMobileMenu(false);
    document.querySelectorAll('.dropdown-menu').forEach(m => m.style.display = 'none');
  });
});

// Contact form handling (Netlify Forms)
const contactForm = document.getElementById('contactForm');
const submitBtn = document.getElementById('submitBtn');
const formSuccess = document.getElementById('formSuccess');

if (contactForm) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitBtn) {
      submitBtn.textContent = 'Sending...';
      submitBtn.disabled = true;
    }

    const formData = new FormData(contactForm);

    try {
      const formObj = Object.fromEntries(formData.entries());
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formObj)
      });

      if (response.ok) {
        contactForm.style.display = 'none';
        if (formSuccess) formSuccess.style.display = 'block';
      } else {
        throw new Error('Form submission failed');
      }
    } catch (err) {
      if (submitBtn) {
        submitBtn.textContent = 'Try Again';
        submitBtn.disabled = false;
      }
      alert('Something went wrong. Please email us directly instead.');
    }
  });
}

// Copy address helper
if (typeof window.copyAddress !== 'function') {
  window.copyAddress = function(id) {
    const el = document.getElementById(id);
    if (!el) return;
    navigator.clipboard.writeText(el.textContent.trim()).then(() => {
      const btn = el.parentElement.querySelector('button');
      if (btn) {
        const oldText = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => btn.textContent = oldText, 1500);
      }
    });
  };
}

// Crypto payment notification form -> posts to Cloudflare Pages function
const cryptoNotifyForm = document.getElementById('cryptoNotifyForm');
const cryptoNotifySuccess = document.getElementById('cryptoNotifySuccess');

if (cryptoNotifyForm) {
  cryptoNotifyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = cryptoNotifyForm.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.textContent = 'Sending...';
      submitBtn.disabled = true;
    }

    const formData = new FormData(cryptoNotifyForm);
    const payload = {
      txid: formData.get('txid'),
      contact: formData.get('contact'),
      service: formData.get('service'),
    };

    try {
      const response = await fetch('/api/send-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        cryptoNotifyForm.style.display = 'none';
        if (cryptoNotifySuccess) cryptoNotifySuccess.style.display = 'block';
      } else {
        throw new Error(data.error || 'Failed to send notification');
      }
    } catch (err) {
      if (submitBtn) {
        submitBtn.textContent = 'Try Again';
        submitBtn.disabled = false;
      }
      alert(err.message || 'Something went wrong. Please email us directly instead.');
    }
  });
}

// ══════════════════════════════════════════════════════════════════
// i18n — Language & Currency Switching
// ══════════════════════════════════════════════════════════════════

const SUPPORTED_LANGS = ['en', 'ru', 'es', 'hi', 'ar', 'zh', 'fr', 'de'];
const LANG_LABELS = {
  en: 'English', ru: 'Русский', es: 'Español', hi: 'हिन्दी',
  ar: 'العربية', zh: '中文', fr: 'Français', de: 'Deutsch'
};
const LANG_DIR = { ar: 'rtl' };
const CURRENCY_BY_LANG = { en: 'USD', ru: 'RUB', es: 'EUR', hi: 'INR', ar: 'USD', zh: 'CNY', fr: 'EUR', de: 'EUR' };
const CURRENCY_SYMBOL = { USD: '$', EUR: '€', INR: '₹', RUB: '₽', CNY: '¥', PHP: '₱' };
const CURRENCY_LABEL = { USD: 'USD ($)', EUR: 'EUR (€)', INR: 'INR (₹)', RUB: 'RUB (₽)', CNY: 'CNY (¥)', PHP: 'PHP (₱)' };
const PAYMENT_BY_CURRENCY = {
  INR: ['Razorpay (UPI, Cards, Net Banking)', 'Cryptocurrency (BTC, ETH, USDT, BNB)'],
  RUB: ['Cryptocurrency (BTC, ETH, USDT, BNB)', 'Bank transfer (RUB)'],
  USD: ['Cryptocurrency (BTC, ETH, USDT, BNB)', 'Bank transfer (USD)'],
  EUR: ['Cryptocurrency (BTC, ETH, USDT, BNB)', 'Bank transfer (EUR)'],
  CNY: ['Cryptocurrency (BTC, ETH, USDT, BNB)', 'Bank transfer (CNY)'],
  PHP: ['Cryptocurrency (BTC, ETH, USDT, BNB)', 'Bank transfer (PHP)']
};

currentLang = localStorage.getItem('ns_lang') || null;
let currentCurrency = localStorage.getItem('ns_currency') || null;

function detectLang() {
  const navLang = (navigator.language || navigator.userLanguage || 'en').slice(0, 2).toLowerCase();
  return SUPPORTED_LANGS.includes(navLang) ? navLang : 'en';
}

function initI18n() {
  if (!currentLang) {
    currentLang = detectLang();
    localStorage.setItem('ns_lang', currentLang);
  }
  if (!currentCurrency) {
    currentCurrency = CURRENCY_BY_LANG[currentLang] || 'USD';
    localStorage.setItem('ns_currency', currentCurrency);
  }
  document.documentElement.lang = currentLang;
  document.documentElement.dir = LANG_DIR[currentLang] || 'ltr';
  injectSwitcher();
  applyTranslations();
  fetchExchangeRates('INR').then(() => updateCurrencyPrices());
  setupSwitcherEvents();
}

function t(key) {
  const lt = translations && translations[currentLang];
  if (lt && lt[key]) return lt[key];
  const en = translations && translations.en;
  if (en && en[key]) return en[key];
  return key;
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const val = t(el.getAttribute('data-i18n'));
    if (val) el.innerHTML = val;
  });
  document.querySelectorAll('[data-i18n-attr]').forEach(el => {
    const parts = el.getAttribute('data-i18n-attr').split(':');
    if (parts.length === 2) {
      const val = t(parts[1]);
      if (val) el.setAttribute(parts[0], val);
    }
  });
}

function injectSwitcher() {
  window.__injectDebug = window.__injectDebug || { called: false, error: null, done: false };
  window.__injectDebug.called = true;
  try {
    if (document.getElementById('ns-switcher')) return;
    const navLinks = document.getElementById('navLinks');
    if (!navLinks) return;

    const switcher = document.createElement('div');
    switcher.id = 'ns-switcher';
    switcher.style.cssText = 'display:flex; gap:8px; align-items:center; margin-left:16px; padding:8px 12px; border:1px solid var(--border, #ccc); border-radius:10px; background:var(--surface, #fff);';
    switcher.innerHTML = `
      <select id="langSwitcher" aria-label="Language" style="padding:6px 10px; border-radius:6px; border:1px solid var(--border, #ccc); background:var(--surface, #fff); color:var(--text, #000); font-size:0.85rem;">
        ${SUPPORTED_LANGS.map(l => `<option value="${l}" ${l === currentLang ? 'selected' : ''}>${LANG_LABELS[l]}</option>`).join('')}
      </select>
      <select id="currencySwitcher" aria-label="Currency" style="padding:6px 10px; border-radius:6px; border:1px solid var(--border, #ccc); background:var(--surface, #fff); color:var(--text, #000); font-size:0.85rem;">
        ${Object.entries(CURRENCY_LABEL).map(([c, lab]) => `<option value="${c}" ${c === currentCurrency ? 'selected' : ''}>${lab}</option>`).join('')}
      </select>
    `;
    navLinks.parentNode.insertBefore(switcher, navLinks.nextSibling);
    window.__injectDebug.done = true;
  } catch (e) {
    window.__injectDebug.error = String(e);
  }
}

function setupSwitcherEvents() {
  const langSel = document.getElementById('langSwitcher');
  const currSel = document.getElementById('currencySwitcher');
  if (langSel) langSel.addEventListener('change', (e) => {
    currentLang = e.target.value;
    localStorage.setItem('ns_lang', currentLang);
    currentCurrency = CURRENCY_BY_LANG[currentLang] || currentCurrency;
    localStorage.setItem('ns_currency', currentCurrency);
    document.documentElement.lang = currentLang;
    document.documentElement.dir = LANG_DIR[currentLang] || 'ltr';
    currSel.value = currentCurrency;
    syncFooterCurrency(currentCurrency);
    applyTranslations();
    updateCurrencyPrices();
    updatePaymentMethods();
  });
  if (currSel) currSel.addEventListener('change', (e) => {
    currentCurrency = e.target.value;
    localStorage.setItem('ns_currency', currentCurrency);
    syncFooterCurrency(currentCurrency);
    updateCurrencyPrices();
    updatePaymentMethods();
  });
  // Footer currency switcher (secondary manual override)
  const footerSel = document.getElementById('footerCurrencySwitcher');
  if (footerSel) {
    // Ensure footer options match supported currencies
    const existingValues = Array.from(footerSel.options).map(o => o.value);
    Object.entries(CURRENCY_LABEL).forEach(([c, lab]) => {
      if (!existingValues.includes(c)) {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = lab;
        footerSel.appendChild(opt);
      }
    });
    footerSel.value = currentCurrency;
    footerSel.addEventListener('change', (e) => {
      currentCurrency = e.target.value;
      localStorage.setItem('ns_currency', currentCurrency);
      syncFooterCurrency(currentCurrency);
      const navSel = document.getElementById('currencySwitcher');
      if (navSel) navSel.value = currentCurrency;
      updateCurrencyPrices();
      updatePaymentMethods();
    });
  }
}

function syncFooterCurrency(currency) {
  const footerSel = document.getElementById('footerCurrencySwitcher');
  if (footerSel) footerSel.value = currency;
}

// Exchange rates base INR, cached with TTL; fetch once per session/day
const RATE_BUFFER = 0.02; // 2% buffer on top of live rate
let exchangeRates = {}; // {targetCurrency: ratePerINR}
let ratesLoaded = false;

async function fetchExchangeRates(base = 'INR') {
  const symbols = Object.keys(CURRENCY_SYMBOL).filter(c => c !== base).join(',');
  const url = `https://api.exchangerate.host/latest?base=${base}&symbols=${symbols}`;
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    const data = await res.json();
    if (data && data.rates) {
      exchangeRates = data.rates;
      ratesLoaded = true;
      return exchangeRates;
    }
  } catch (e) {
    console.warn('Exchange rate fetch failed, using fallback rates', e);
  }
  // Fallback hardcoded rates (1 INR = X target) if API unavailable
  exchangeRates = { USD: 0.012, EUR: 0.011, RUB: 1.1, CNY: 0.088, PHP: 0.067 };
  ratesLoaded = true;
  return exchangeRates;
}

function rateTo(targetCurrency) {
  if (targetCurrency === 'INR') return 1;
  return exchangeRates[targetCurrency] || 1;
}

// Convert an INR amount (e.g. 2999) to the minor subunit of targetCurrency
// (paise for INR, cents for USD/EUR, etc.) for Razorpay order creation.
function getAmountInSubunits(inrAmount, currency) {
  if (currency === 'INR') return Math.round(inrAmount * 100);
  const converted = inrAmount * rateTo(currency) * (1 + RATE_BUFFER);
  return Math.round(converted * 100);
}

function updateCurrencyPrices() {
  const sym = CURRENCY_SYMBOL[currentCurrency] || '$';
  const rate = rateTo(currentCurrency);
  const bufferedRate = rate * (1 + RATE_BUFFER);
  document.querySelectorAll('[data-price-inr]').forEach(el => {
    const inr = parseInt(el.getAttribute('data-price-inr'), 10);
    if (!isNaN(inr)) {
      const converted = Math.round(inr * bufferedRate * 100) / 100;
      el.textContent = sym + converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (el.getAttribute('data-price-suffix') || '');
    }
  });
  document.querySelectorAll('[data-i18n="priceNote"]').forEach(el => {
    el.innerHTML = t('priceNote');
  });
}

function updatePaymentMethods() {
  const methods = PAYMENT_BY_CURRENCY[currentCurrency] || PAYMENT_BY_CURRENCY.USD;
  const container = document.getElementById('ns-payment-methods');
  if (!container) return;
  container.innerHTML = methods.map(m => `<li><i class="fas fa-check" style="color:var(--success,#2ecc71);"></i> ${m}</li>`).join('');
}

// Auto-detect currency from IP is not available client-side; currency follows language by default.
// User can override with the currency switcher.

// Expose globally so inline handlers and console can access them
window.injectSwitcher = injectSwitcher;
window.setMobileMenu = setMobileMenu;

initI18n();