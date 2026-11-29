// Razorpay Standard Checkout — NexaSocial
// KEY_ID (public) is read from the page's <meta name="razorpay-key-id"> tag.
// KEY_SECRET never reaches the frontend — it lives only in Netlify functions.

const API_PREFIX = ''; // netlify.toml rewrites /api/* to /.netlify/functions/*

function getRazorpayKeyId() {
  const meta = document.querySelector('meta[name="razorpay-key-id"]');
  return meta ? (meta.content || '').trim() : '';
}

function showPaymentMessage(text, type) {
  // Remove any existing message
  const existing = document.getElementById('nex-payment-message');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.id = 'nex-payment-message';
  el.style.position = 'fixed';
  el.style.top = '110px';
  el.style.left = '50%';
  el.style.transform = 'translateX(-50%)';
  el.style.padding = '14px 24px';
  el.style.borderRadius = '10px';
  el.style.fontSize = '0.95rem';
  el.style.fontWeight = '600';
  el.style.zIndex = '9999';
  el.style.boxShadow = '0 8px 24px rgba(0,0,0,0.4)';
  el.style.maxWidth = '90%';
  el.style.textAlign = 'center';

  if (type === 'success') {
    el.style.background = 'rgba(34, 197, 94, 0.95)';
    el.style.color = 'white';
  } else if (type === 'warn') {
    el.style.background = 'rgba(245, 158, 11, 0.95)';
    el.style.color = 'white';
  } else {
    el.style.background = 'rgba(239, 68, 68, 0.95)';
    el.style.color = 'white';
  }
  el.textContent = text;
  document.body.appendChild(el);

  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 300);
  }, type === 'success' ? 5000 : 4000);
}

// ---- Client details dialog (shown before Razorpay) ----

function injectClientDialog() {
  if (document.getElementById('nex-client-dialog')) return;

  const style = document.createElement('style');
  style.textContent = `
    #nex-client-dialog {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(0,0,0,0.55);
      backdrop-filter: blur(4px);
      font-family: inherit;
    }
    #nex-client-dialog .dialog-card {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: var(--surface, #fff);
      border: 1px solid var(--border, #ddd);
      border-radius: 16px;
      width: min(460px, 92vw);
      max-height: 90vh;
      overflow-y: auto;
      padding: 28px;
      box-sizing: border-box;
      box-shadow: 0 20px 40px rgba(0,0,0,0.35);
    }
    #nex-client-dialog h3 { margin: 0 0 8px 0; font-size: 1.25rem; }
    #nex-client-dialog .dialog-hint { color: var(--text-muted, #666); font-size: 0.9rem; margin-bottom: 20px; }
    #nex-client-dialog .form-row { margin-bottom: 14px; }
    #nex-client-dialog label { display: block; font-size: 0.85rem; margin-bottom: 6px; color: var(--text, #111); }
    #nex-client-dialog input,
    #nex-client-dialog textarea {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border, #ddd);
      border-radius: 8px;
      box-sizing: border-box;
      font-size: 0.95rem;
      font-family: inherit;
    }
    #nex-client-dialog textarea { min-height: 100px; resize: vertical; }
    #nex-client-dialog .dialog-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 4px; }
    #nex-client-dialog button { padding: 10px 20px; border-radius: 8px; font-size: 0.95rem; font-weight: 600; font-family: inherit; cursor: pointer; }
    #nex-client-dialog button[type="button"] { border: 1px solid var(--border, #ddd); background: #fff; }
    #nex-client-dialog button[type="submit"] { border: none; background: #6366f1; color: #fff; padding: 10px 24px; }
    #nex-client-dialog .dialog-error { color: #e11d48; font-size: 0.85rem; margin-top: 10px; display: none; }
  `;
  document.head.appendChild(style);

  const dialog = document.createElement('div');
  dialog.id = 'nex-client-dialog';
  dialog.innerHTML = `
    <div class="dialog-card">
      <h3>Tell us what you need</h3>
      <p class="dialog-hint">Enter your contact details and what you'd like. We will confirm your order after payment.</p>
      <form id="nex-client-form">
        <div class="form-row">
          <label>Your name</label>
          <input id="nex-client-name" type="text" required placeholder="e.g. Arjun Sharma">
        </div>
        <div class="form-row">
          <label>WhatsApp / contact number</label>
          <input id="nex-client-contact" type="tel" required placeholder="e.g. +91 98765 43210">
        </div>
        <div class="form-row">
          <label>Email</label>
          <input id="nex-client-email" type="email" required placeholder="you@example.com">
        </div>
        <div class="form-row">
          <label>What do you need? (service, goals, timeline)</label>
          <textarea id="nex-client-requirements" required placeholder="Describe what you want…"></textarea>
        </div>
        <div class="dialog-error" id="nex-client-error">Please fill in all fields.</div>
        <div class="dialog-actions">
          <button type="button" id="nex-client-cancel">Cancel</button>
          <button type="submit" id="nex-client-continue">Continue to Pay</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(dialog);
}

async function showClientDetailsDialog() {
  injectClientDialog();
  const dialog = document.getElementById('nex-client-dialog');
  const form = document.getElementById('nex-client-form');
  const error = document.getElementById('nex-client-error');
  form.reset();
  error.style.display = 'none';
  dialog.style.display = 'block';

  return new Promise((resolve, reject) => {
    const onSubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('nex-client-name').value.trim();
      const contact = document.getElementById('nex-client-contact').value.trim();
      const email = document.getElementById('nex-client-email').value.trim();
      const requirements = document.getElementById('nex-client-requirements').value.trim();
      if (!name || !contact || !email || !requirements) {
        error.textContent = 'Please fill in all fields.';
        error.style.display = 'block';
        return;
      }
      dialog.style.display = 'none';
      resolve({ name, contact, email, requirements });
    };
    const onCancel = () => {
      dialog.style.display = 'none';
      reject(new Error('client cancelled dialog'));
    };
    form.addEventListener('submit', onSubmit, { once: true });
    document.getElementById('nex-client-cancel').addEventListener('click', onCancel, { once: true });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) onCancel(); }, { once: true });
  });
}

async function startPayment(amount, packageName) {
  const keyId = getRazorpayKeyId();
  if (!keyId || keyId === 'YOUR_RAZORPAY_KEY_ID') {
    showPaymentMessage(
      'Razorpay is not configured yet. Use the contact form to request an invoice.',
      'error'
    );
    return;
  }

  // Step 0: Collect client details via dialog (no payment UI shown yet)
  let clientDetails;
  try {
    clientDetails = await showClientDetailsDialog();
  } catch (err) {
    // User closed the dialog — do nothing, no payment initiated
    return;
  }

  // Step 1: Create order via backend — pass ISO currency code + subunit amount
  let order;
  try {
    const res = await fetch(`${API_PREFIX}/api/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: getAmountInSubunits(amount / 100, currentCurrency),
        currency: currentCurrency,
        receipt: `nexa_${Date.now()}`,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Order creation failed');
    order = data;
  } catch (err) {
    showPaymentMessage(err.message, 'error');
    return;
  }

  // Step 2: Open Razorpay modal with the order_id
  const options = {
    key: keyId,
    amount: order.amount,
    currency: order.currency,
    order_id: order.order_id,
    name: 'NexaSocial',
    description: packageName + ' — NexaSocial',
    image: 'https://nexasocialhub.pages.dev/',
    prefill: {
      name: clientDetails.name,
      email: clientDetails.email,
      contact: clientDetails.contact,
    },
    notes: {
      package: packageName,
      service: 'NexaSocial',
      client_name: clientDetails.name,
      client_contact: clientDetails.contact,
      client_email: clientDetails.email,
      requirements: clientDetails.requirements,
    },
    theme: {
      color: '#6366f1',
    },
    // Step 3: on success, verify signature with backend + send order email
    handler: async (response) => {
      try {
        const res = await fetch(`${API_PREFIX}/api/verify-payment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Payment verification failed');

        // Send order notification email after successful verification
        try {
          await fetch(`${API_PREFIX}/api/send-notify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              txid: response.razorpay_payment_id,
              contact: clientDetails.name + ' | ' + clientDetails.contact + ' | ' + clientDetails.email,
              service: packageName + ' — ' + (CURRENCY_SYMBOL[currentCurrency] || '$') + ' ' + (amount / 100) + ' ' + currentCurrency + ' — Order: ' + response.razorpay_order_id + '\nRequirements: ' + clientDetails.requirements,
            }),
          });
        } catch (notifyErr) {
          console.error('Order notification email failed:', notifyErr.message);
          // Don't fail the payment flow if email fails
        }

        showPaymentMessage(
          'Payment verified! ID: ' + response.razorpay_payment_id + ' — we will activate your service shortly.',
          'success'
        );
      } catch (err) {
        showPaymentMessage(err.message, 'error');
      }
    },
    modal: {
      ondismiss: () => {
        showPaymentMessage('Payment cancelled — no charge was made.', 'warn');
      },
    },
  };

  const rzp = new Razorpay(options);
  rzp.open();

  // Handle payment.failed (e.g. bank decline)
  rzp.on('payment.failed', (response) => {
    const desc = response.error && response.error.description ? response.error.description : 'Payment failed';
    showPaymentMessage('Payment failed: ' + desc, 'error');
  });
}

async function verifyPayment(response) {
  try {
    const res = await fetch(`${API_PREFIX}/api/verify-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_order_id: response.razorpay_order_id,
        razorpay_signature: response.razorpay_signature,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Payment verification failed');

    showPaymentMessage(
      'Payment verified! ID: ' + response.razorpay_payment_id + ' — we will activate your service shortly.',
      'success'
    );
  } catch (err) {
    showPaymentMessage(err.message, 'error');
  }
}

// Expose globally so existing inline onclick="startPayment(...)" keeps working
window.startPayment = startPayment;
