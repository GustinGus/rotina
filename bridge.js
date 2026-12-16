/* Rotina fora do Claude: faz o app conversar com o Supabase do mesmo jeito que conversava com o Claude.
   Login (e-mail e senha), dados (db), fotos (assets), backup (downloads) e importar backup. */
(() => {
  const C = window.ROTINA_CONFIG || {};
  const ok = C.url && C.key && !/COLE_AQUI/.test(C.url + C.key) && window.supabase;
  window.__waitLogin = true;
  const css = `
  #loginM .in{text-align:left}#loginM form{display:grid;gap:10px}#loginM input{width:100%}
  #loginM .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  #loginM .err{color:#B3261E;font-weight:700;min-height:1.2em;margin:0}
  #loginM .lk{background:none;border:0;color:var(--deep,#0D3539);text-decoration:underline;cursor:pointer;font:inherit;padding:6px 0;min-height:44px}
  #welcomeM .in{text-align:left}#welcomeM .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
  .bridgebar{display:inline-flex;gap:6px;margin-left:auto;margin-right:6px}
  .bridgebar .btn{min-height:38px;padding:0 10px}.bridgebar~.clock{margin-left:0}
  @media (min-width:621px){.bridgebar{display:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function modal(id, title, html) {
    let m = document.getElementById(id);
    if (!m) { m = document.createElement('div'); m.id = id; m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.style.zIndex = '70'; document.body.appendChild(m) }
    m.innerHTML = `<div class="win"><div class="bar"><b>${esc(title)}</b><div class="dots" aria-hidden="true"><span>x</span></div></div><div class="in">${html}</div></div>`;
    m.classList.remove('hide'); return m;
  }

  /* ---------- sem configuração: avisa e deixa o app no modo local ---------- */
  if (!ok) {
    window.__waitLogin = false;
    document.addEventListener('DOMContentLoaded', () => modal('loginM', 'configuração.exe',
      `<h1>Falta configurar</h1><p class="note">Abra o arquivo <b>config.js</b> e cole a URL e a chave do Supabase. Até lá o app funciona só neste aparelho.</p><button class="btn pink" onclick="this.closest('.modal').classList.add('hide')">ok</button>`));
    return;
  }

  const sb = supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rotina.auth' } });
  let uid = null, resolveSession;
  const sessionP = new Promise(r => resolveSession = r);

  /* ---------- login ---------- */
  function showLogin(mode = 'entrar', msg = '') {
    const novo = mode === 'criar';
    const m = modal('loginM', 'entrar.exe', `
      <h1>${novo ? 'Criar conta' : 'Entrar'}</h1>
      <p class="note" style="margin-top:0">${novo ? 'Uma conta pra cada um: você e a Bea criam a de vocês.' : 'Entre com seu e-mail e senha pra suas coisas ficarem salvas em qualquer aparelho.'}</p>
      <form id="loginF">
        <label class="note" for="lgE">e-mail</label><input id="lgE" type="email" autocomplete="email" required>
        <label class="note" for="lgP">senha ${novo ? '(mínimo 6 letras ou números)' : ''}</label><input id="lgP" type="password" autocomplete="${novo ? 'new-password' : 'current-password'}" minlength="6" required>
        <p class="err" id="lgErr" role="alert">${esc(msg)}</p>
        <div class="row"><button class="btn pink" id="lgGo">${novo ? 'criar conta' : 'entrar'}</button>
        <button type="button" class="lk" id="lgSw">${novo ? 'já tenho conta' : 'criar conta'}</button>
        ${novo ? '' : '<button type="button" class="lk" id="lgFg">esqueci a senha</button>'}</div>
      </form>`);
    $('#lgE').focus();
    $('#lgSw').onclick = () => showLogin(novo ? 'entrar' : 'criar');
    const fg = $('#lgFg'); if (fg) fg.onclick = async () => {
      const e = $('#lgE').value.trim(); if (!e) { $('#lgErr').textContent = 'Escreve seu e-mail primeiro.'; return }
      const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: location.href.split('#')[0] });
      $('#lgErr').textContent = error ? 'Não consegui mandar o e-mail: ' + error.message : 'Te mandei um e-mail pra trocar a senha.';
    };
    $('#loginF').onsubmit = async ev => {
      ev.preventDefault(); const b = $('#lgGo'); b.disabled = true; $('#lgErr').textContent = '';
      const email = $('#lgE').value.trim(), password = $('#lgP').value;
      try {
        const r = novo ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
        if (r.error) throw r.error;
        if (!r.data.session) { showLogin('entrar', 'Conta criada! Confirme pelo link que chegou no seu e-mail e depois entre aqui.'); return }
        m.classList.add('hide'); start(r.data.session);
      } catch (e) {
        const t = String(e.message || e);
        $('#lgErr').textContent = /Invalid login/i.test(t) ? 'E-mail ou senha errados.' : /already registered/i.test(t) ? 'Esse e-mail já tem conta. Toque em "já tenho conta".' : /not confirmed/i.test(t) ? 'Falta confirmar o e-mail (veja sua caixa de entrada).' : /Signups not allowed/i.test(t) ? 'Cadastro fechado. Só o Gu e a Bea podem entrar.' : 'Não deu: ' + t;
      } finally { b.disabled = false }
    };
  }
  function start(session) {
    if (uid) return; uid = session.user.id; window.__waitLogin = false;
    /* outra pessoa entrou neste aparelho: limpa o que era da anterior e recomeça */
    try { const was = localStorage.getItem('rotina.uid'); if (was && was !== uid && localStorage.getItem('rotina.v1')) { ['rotina.v1', 'rotina.pending', 'rotina.at'].forEach(k => localStorage.removeItem(k)); localStorage.setItem('rotina.uid', uid); location.reload(); return } } catch (e) { }
    resolveSession(session); listen(); setTimeout(firstTime, 1500);
  }
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') { const p = prompt('Escolha a nova senha (mínimo 6):'); if (p) sb.auth.updateUser({ password: p }).then(r => alert(r.error ? 'Não deu: ' + r.error.message : 'Senha trocada!')) }
  });
  sb.auth.getSession().then(({ data }) => data.session ? start(data.session) : document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', () => showLogin()) : showLogin());

  /* ---------- db: mesmo formato que o app já usa ---------- */
  const collOf = p => p.startsWith('data/') ? 'private' : p.split('/')[0];
  const snapOf = row => ({ exists: !!row, data: () => row ? row.data : undefined, metadata: { fromCache: false } });
  const watchers = new Set();
  async function getDoc(path) {
    const { data, error } = await sb.from('docs').select('data').eq('path', path).maybeSingle();
    if (error) throw error; return snapOf(data);
  }
  async function getColl(coll) {
    const { data, error } = await sb.from('docs').select('path,data').eq('coll', coll).order('updated_at', { ascending: true }).limit(2000);
    if (error) throw error;
    return { docs: (data || []).map(r => ({ id: r.path.split('/').slice(1).join('/'), data: () => r.data })) };
  }
  async function refresh(w) { try { w.cb(w.kind === 'doc' ? await getDoc(w.key) : await getColl(w.key)) } catch (e) { w.err && w.err(e) } }
  const pending = new Map();
  function bump(coll, path) {
    for (const w of watchers) if ((w.kind === 'coll' && w.key === coll) || (w.kind === 'doc' && w.key === path)) {
      clearTimeout(pending.get(w)); pending.set(w, setTimeout(() => refresh(w), 120));
    }
  }
  let chan = null;
  function listen() {
    if (chan) return;
    chan = sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
      const path = (p.new && p.new.path) || (p.old && p.old.path); if (!path) { watchers.forEach(refresh); return }
      bump(collOf(path), path);
    }).subscribe(s => { if (s === 'SUBSCRIBED') watchers.forEach(refresh) });
    /* voltou pro app (celular dormindo): busca tudo de novo */
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') watchers.forEach(refresh) });
  }
  const db = {
    doc: path => ({
      get: () => getDoc(path),
      set: async v => { const { error } = await sb.from('docs').upsert({ path, coll: collOf(path), data: v, updated_at: new Date().toISOString() }); if (error) throw error },
      delete: async () => { const { error } = await sb.from('docs').delete().eq('path', path); if (error) throw error },
      onSnapshot: (cb, err) => { const w = { kind: 'doc', key: path, cb, err }; watchers.add(w); refresh(w); return () => watchers.delete(w) }
    }),
    collection: coll => ({
      onSnapshot: (cb, err) => { const w = { kind: 'coll', key: coll, cb, err }; watchers.add(w); refresh(w); return () => watchers.delete(w) }
    })
  };

  /* ---------- fotos ---------- */
  async function upload(blob) {
    const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await sb.storage.from('fotos').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    if (error) throw error;
    return { url: sb.storage.from('fotos').getPublicUrl(path).data.publicUrl, id: path };
  }
  /* ---------- backup ---------- */
  const downloads = {
    save: async ({ filename, data }) => {
      const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      return { status: 'saved' };
    }
  };

  window.claude = {
    use: async name => {
      if (name === 'downloads') return downloads;
      if (!['db', 'user', 'assets'].includes(name)) return null;
      await sessionP;
      if (name === 'db') return db;
      if (name === 'user') return { id: async () => uid };
      return { upload };
    }
  };

  /* ---------- importar backup do Claude ---------- */
  async function dataUrlToUrl(u) {
    if (typeof u !== 'string' || !/^data:image\//.test(u)) return u;
    try { const b = await (await fetch(u)).blob(); return (await upload(b)).url } catch (e) { return u }
  }
  async function fixImgs(x) {
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) x[i] = await fixImgs(x[i]); return x }
    if (x && typeof x === 'object') { for (const k of Object.keys(x)) x[k] = await fixImgs(x[k]); return x }
    return dataUrlToUrl(x);
  }
  async function importFile(file, msgEl) {
    const say = t => { if (msgEl) msgEl.textContent = t };
    let b; try { b = JSON.parse(await file.text()) } catch (e) { say('Esse arquivo não é um backup do Rotina.'); return }
    if (!b || b.app !== 'Rotina' || !b.dados) { say('Esse arquivo não é um backup do Rotina.'); return }
    const old = b.meuId || ((b.meusPosts || [])[0] || {}).uid;
    let txt = JSON.stringify(b); if (old && old !== 'me') txt = txt.split(old).join(uid); b = JSON.parse(txt);
    say('Levando as fotos…'); b = await fixImgs(b);
    say('Salvando na nuvem…');
    const S = b.dados, pub = { ...S }; delete pub.money; delete pub.diary;
    const at = Date.now();
    try {
      await db.doc('people/' + uid).set({ uid, s: JSON.stringify(pub), at });
      await db.doc('data/users/' + uid + '/private').set({ s: JSON.stringify({ money: S.money || [], diary: S.diary || {} }), at });
      for (const p of b.meusPosts || []) if (p && p.id) await db.doc('posts/' + p.id).set(p);
      for (const t of b.fazerJuntos || []) if (t && t.id) await db.doc('together/' + t.id).set(t);
      for (const d of b.missoesEmDupla || []) if (d && d.id) await db.doc('duo/' + d.id).set(d);
    } catch (e) { say('Não consegui salvar: ' + (e.message || e)); return }
    try { localStorage.setItem('rotina.v1', JSON.stringify(S)); localStorage.setItem('rotina.at', String(at)); localStorage.setItem('rotina.uid', uid); localStorage.removeItem('rotina.pending') } catch (e) { }
    say('Pronto! Abrindo…'); setTimeout(() => location.reload(), 700);
  }
  function pickImport(msgEl) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
    i.onchange = () => i.files[0] && importFile(i.files[0], msgEl); i.click();
  }
  async function firstTime() {
    let has = true; try { has = (await getDoc('people/' + uid)).exists } catch (e) { }
    if (has) return;
    const m = modal('welcomeM', 'mudança.exe', `<h1>Já usava no Claude?</h1>
      <p class="note">Se você baixou o backup lá (Arquivo → baixar backup), dá pra trazer tudo pra cá: missões, hábitos, livros, filmes, dinheiro, diário e fotos.</p>
      <p class="note" id="wcMsg" role="status"></p>
      <div class="row"><button class="btn pink" id="wcImp">importar backup</button><button class="btn" id="wcNo">começar do zero</button></div>`);
    $('#wcImp').onclick = () => pickImport($('#wcMsg'));
    $('#wcNo').onclick = () => m.classList.add('hide');
  }

  /* ---------- menu Arquivo + botões no celular ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const drop = $('#fileDrop');
    if (drop) {
      drop.insertAdjacentHTML('beforeend', `<button type="button" id="importBtn"><span aria-hidden="true">📂</span> importar backup</button><button type="button" id="logoutBtn"><span aria-hidden="true">🚪</span> sair da conta</button>`);
    }
    const bar = document.createElement('span'); bar.className = 'bridgebar';
    bar.innerHTML = `<button type="button" class="btn sm" id="mBackup" aria-label="baixar backup">💾</button><button type="button" class="btn sm" id="mMenu" aria-label="mais opções">⋯</button>`;
    const clock = $('#clock'); clock ? clock.before(bar) : document.body.appendChild(bar);
    document.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'importBtn') pickImport(null);
      if (t.id === 'logoutBtn') sb.auth.signOut().then(() => { try { ['rotina.v1', 'rotina.at', 'rotina.uid', 'rotina.pending'].forEach(k => localStorage.removeItem(k)) } catch (e) { } location.reload() });
      if (t.id === 'mBackup') { const b = $('#backupBtn'); b && b.click() }
      if (t.id === 'mMenu') {
        const m = modal('moreM', 'opções.exe', `<div class="row" style="display:grid;gap:8px">
          <button class="btn" id="mImp">📂 importar backup</button><button class="btn" id="mOut">🚪 sair da conta</button><button class="btn" id="mX">fechar</button></div><p class="note" id="mMsg" role="status"></p>`);
        $('#mImp').onclick = () => pickImport($('#mMsg'));
        $('#mOut').onclick = () => $('#logoutBtn') ? $('#logoutBtn').click() : sb.auth.signOut().then(() => location.reload());
        $('#mX').onclick = () => m.classList.add('hide');
      }
    });
  });

  /* ---------- instalar na tela do celular ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
