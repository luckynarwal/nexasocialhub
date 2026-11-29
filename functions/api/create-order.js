// Cloudflare Pages Function: POST /api/create-order
// Creates a Razorpay Order, Payment Link, or Subscription. KEY_SECRET never leaves this file.
// Env vars RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET set in Cloudflare Pages dashboard.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

function razorpayAuth(env) {
  return 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      return new Response(JSON.stringify({ error: 'Razorpay not configured on server' }), {
        status: 401,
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

    const { amount, currency = 'INR', receipt, type = 'order', plan_id, description, customer, start_at, total_count, callback_url, callback_method } = payload;

    if (!currency || currency.length !== 3) {
      return new Response(JSON.stringify({ error: 'currency must be a 3-letter ISO code (e.g. USD, EUR, INR)' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const auth = razorpayAuth(env);

    // ---------- ORDER ----------
    if (type === 'order') {
      if (!amount || Number(amount) < 100) {
        return new Response(JSON.stringify({ error: 'Amount must be at least 100 subunits (e.g. \u20B91.00 / $1.00)' }), {
          status: 400,
          headers: corsHeaders,
        });
      }

      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Math.round(Number(amount)),
          currency,
          receipt: receipt || `nexa_${Date.now()}`,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          return new Response(JSON.stringify({ error: 'Razorpay authentication failed' }), {
            status: 401,
            headers: corsHeaders,
          });
        }
        return new Response(JSON.stringify({ error: data.error || 'Failed to create Razorpay order' }), {
          status: res.status || 500,
          headers: corsHeaders,
        });
      }

      return new Response(JSON.stringify({
        order_id: data.id,
        amount: data.amount,
        currency: data.currency,
      }), {
        status: 200,
        headers: corsHeaders,
      });
    }

    // ---------- PAYMENT LINK ----------
    if (type === 'payment_link') {
      if (!amount || Number(amount) < 100) {
        return new Response(JSON.stringify({ error: 'Amount must be at least 100 subunits' }), {
          status: 400,
          headers: corsHeaders,
        });
      }

      const res = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Math.round(Number(amount)),
          currency,
          description: description || 'NexaSocial Payment',
          receipt: receipt || `nexa_${Date.now()}`,
          customer: customer || {},
          callback_url,
          callback_method: callback_method || 'get',
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          return new Response(JSON.stringify({ error: 'Razorpay authentication failed' }), {
            status: 401,
            headers: corsHeaders,
          });
        }
        return new Response(JSON.stringify({ error: data.error || 'Failed to create Razorpay payment link' }), {
          status: res.status || 500,
          headers: corsHeaders,
        });
      }

      return new Response(JSON.stringify({
        payment_link_id: data.id,
        short_url: data.short_url,
        amount: data.amount,
        currency: data.currency,
        status: data.status,
      }), {
        status: 200,
        headers: corsHeaders,
      });
    }

    // ---------- SUBSCRIPTION ----------
    if (type === 'subscription') {
      if (!plan_id) {
        return new Response(JSON.stringify({ error: 'plan_id is required for subscription creation' }), {
          status: 400,
          headers: corsHeaders,
        });
      }
      if (!customer) {
        return new Response(JSON.stringify({ error: 'customer details (name, email, contact) are required for subscription' }), {
          status: 400,
          headers: corsHeaders,
        });
      }

      const res = await fetch('https://api.razorpay.com/v1/subscriptions', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_id,
          customer_fallback: customer,
          total_count: total_count || 0,
          start_at: start_at || Math.floor(Date.now() / 1000) + 60,
          receipt: receipt || `nexa_sub_${Date.now()}`,
          notes: { service: 'NexaSocial', type: 'monthly-recurring' },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          return new Response(JSON.stringify({ error: 'Razorpay authentication failed' }), {
            status: 401,
            headers: corsHeaders,
          });
        }
        return new Response(JSON.stringify({ error: data.error || 'Failed to create Razorpay subscription' }), {
          status: res.status || 500,
          headers: corsHeaders,
        });
      }

      return new Response(JSON.stringify({
        subscription_id: data.id,
        plan_id: data.plan_id,
        status: data.status,
        current_start: data.current_start,
        current_end: data.current_end,
        amount: data.amount,
        currency: data.currency,
      }), {
        status: 200,
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown type. Use order, payment_link, or subscription' }), {
      status: 400,
      headers: corsHeaders,
    });
  } catch (err) {
    console.error('Razorpay create error:', err.message);
    return new Response(JSON.stringify({ error: 'Failed to create Razorpay resource' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}
