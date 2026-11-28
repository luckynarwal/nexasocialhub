// Cloudflare Pages Function: POST /api/send-notify
// Forwards crypto payment notification details to the site owner via email.
// Env var RESEND_API_KEY must be set in Cloudflare Pages dashboard.
// Sign up at resend.com, verify your sender domain (or use onboarding@resend.dev for testing),
// then add RESEND_API_KEY to CF Pages Production environment variables.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

// Update this if you add a verified sender domain on Resend.
const FROM_EMAIL = 'onboarding@resend.dev';
const TO_EMAIL = 'nexasocialhubofficial@gmail.com';

export async function onRequestPost(context) {
  const { request, env } = context;

  // CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    if (!env.RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: 'Email service not configured on server' }), {
        status: 500,
        headers: corsHeaders,
      });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const { txid, contact, service } = payload;

    if (!txid || !contact || !service) {
      return new Response(JSON.stringify({ error: 'Missing required fields: txid, contact, service' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const subject = `Crypto Payment Notification - ${String(txid).slice(0, 12)}...`;
    const textBody = `New crypto payment notification:\n\nTransaction ID: ${txid}\nContact: ${contact}\nService Desired: ${service}\n\nPlease confirm payment and start work.`;
    const htmlBody = `
      <h2>New Crypto Payment Notification</h2>
      <p><strong>Transaction ID:</strong> ${escapeHtml(txid)}</p>
      <p><strong>Contact:</strong> ${escapeHtml(contact)}</p>
      <p><strong>Service Desired:</strong> ${escapeHtml(service)}</p>
      <p>Please confirm payment and start work.</p>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [TO_EMAIL],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error('Resend error:', res.status, data);
      return new Response(JSON.stringify({ error: 'Failed to send notification email' }), {
        status: res.status || 500,
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ ok: true, id: data.id }), {
      status: 200,
      headers: corsHeaders,
    });
  } catch (err) {
    console.error('Send notify error:', err.message);
    return new Response(JSON.stringify({ error: 'Failed to send notification' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}

function escapeHtml(unsafe) {
  if (typeof unsafe !== 'string') return String(unsafe);
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
