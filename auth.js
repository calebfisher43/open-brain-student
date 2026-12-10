// Sign-in gate shared by index.html, dashboard.html and agents.html.
// The thoughts table only returns rows owned by the signed-in user, and
// call-llm refuses the public anon key, so every page waits here first.

async function requireLogin(db) {
  const { data: { session } } = await db.auth.getSession();
  if (session) { addSignOut(db); return session; }

  return new Promise(resolve => {
    const gate = document.createElement('div');
    gate.id = 'login-gate';
    gate.innerHTML = `
      <style>
        #login-gate { position: fixed; inset: 0; z-index: 9999; background: #0f0f0f;
          display: flex; align-items: center; justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
        #login-gate form { width: 300px; display: flex; flex-direction: column; gap: 12px; }
        #login-gate h2 { color: #e5e5e5; font-size: 1.25rem; margin: 0 0 8px; }
        #login-gate input { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px;
          padding: 12px; color: #e5e5e5; font-size: 0.95rem; }
        #login-gate button { background: #6366f1; color: #fff; border: 0; border-radius: 8px;
          padding: 12px; font-size: 0.95rem; cursor: pointer; }
        #login-gate .err { color: #f87171; font-size: 0.85rem; min-height: 1em; }
      </style>
      <form>
        <h2>🧠 Sign in to your brain</h2>
        <input type="email" name="email" placeholder="Email" autocomplete="username" required>
        <input type="password" name="password" placeholder="Password" autocomplete="current-password" required>
        <button type="submit">Sign in</button>
        <div class="err"></div>
      </form>`;
    document.body.appendChild(gate);

    const form = gate.querySelector('form');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const err = gate.querySelector('.err');
      err.textContent = '';
      const { data, error } = await db.auth.signInWithPassword({
        email: form.email.value.trim(),
        password: form.password.value,
      });
      if (error) { err.textContent = error.message; return; }
      gate.remove();
      addSignOut(db);
      resolve(data.session);
    });
  });
}

// Header for calling edge functions (call-llm) as the signed-in user.
async function authHeader(db) {
  const { data: { session } } = await db.auth.getSession();
  return `Bearer ${session ? session.access_token : ''}`;
}

function addSignOut(db) {
  if (document.getElementById('sign-out')) return;
  const b = document.createElement('button');
  b.id = 'sign-out';
  b.textContent = 'Sign out';
  b.style.cssText = 'position:fixed;top:12px;right:12px;z-index:9998;background:none;' +
    'border:1px solid #2a2a2a;border-radius:6px;color:#666;font-size:0.75rem;padding:4px 10px;cursor:pointer;';
  b.onclick = async () => { await db.auth.signOut(); location.reload(); };
  document.body.appendChild(b);
}
