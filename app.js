(function(){
  const D = window.DADOS;
  const KEY = 'revisao-prova:' + (D.id || D.titulo);
  const $ = id => document.getElementById(id);
  const view = $('view'), next = $('next'), back = $('back');
  const L = 'ABCDEFGHIJ';

  // Sequência: conteúdo, perguntas, conteúdo, perguntas...
  const steps = [];
  D.modulos.forEach((m, mi) => {
    steps.push({ t: 'c', mi });
    (m.questoes || []).forEach((q, qi) => steps.push({ t: 'q', mi, qi, id: mi + '.' + qi }));
  });
  steps.push({ t: 'fim' });
  const totalQ = steps.filter(s => s.t === 'q').length;

  let st = load();
  function load(){
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s.i === 'number') return s; } catch(e){}
    return { i: 0, r: {}, modo: null };
  }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){} }

  // Modo "refazer erradas": percorre só as questões erradas
  function seq(){ return st.modo ? st.modo : steps.map((_, i) => i); }

  function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  function render(){
    const order = seq();
    if (st.i >= order.length) st.i = order.length - 1;
    const s = steps[order[st.i]];
    const feitas = Object.keys(st.r).length;
    $('prog').style.width = (st.modo ? (st.i / Math.max(1, order.length - 1)) : (feitas / Math.max(1, totalQ))) * 100 + '%';
    back.disabled = st.i === 0;
    $('foot').style.display = '';
    window.scrollTo(0, 0);

    if (s.t === 'c') {
      const m = D.modulos[s.mi];
      $('hdr').textContent = `Tópico ${s.mi + 1} de ${D.modulos.length}`;
      view.innerHTML = `<div class="card"><div class="tag">Revisão · Tópico ${s.mi + 1}</div><h2>${esc(m.titulo)}</h2>${m.conteudo}</div>`;
      const nq = (m.questoes || []).length;
      next.textContent = nq ? `Ir para ${nq} ${nq > 1 ? 'questões' : 'questão'} ›` : 'Próximo tópico ›';
      next.disabled = false;
    } else if (s.t === 'q') {
      const m = D.modulos[s.mi], q = m.questoes[s.qi];
      $('hdr').textContent = `${m.titulo} · Questão ${s.qi + 1}/${m.questoes.length}`;
      const resp = st.r[s.id];
      let h = `<div class="card"><div class="tag">Questão ${q.num ? q.num : s.qi + 1}</div><div class="q-text">${q.q}</div>`;
      if (q.opcoes) {
        q.opcoes.forEach((o, oi) => {
          let cls = '';
          if (resp) { if (oi === q.correta) cls = 'ok'; else if (oi === resp.e) cls = 'bad'; }
          h += `<button class="opt ${cls}" data-o="${oi}" ${resp ? 'disabled' : ''}><span class="l">${L[oi]})</span>${o}</button>`;
        });
      } else if (!resp || resp.v === undefined) {
        h += resp && resp.ver ? '' : `<button class="opt" id="ver"><b>Pensei na resposta. Mostrar ›</b></button>`;
      }
      if (resp && (q.opcoes || resp.ver)) {
        const ok = q.opcoes ? resp.e === q.correta : resp.v;
        if (q.opcoes) {
          h += `<div class="fb ${ok ? 'ok' : 'bad'}"><b>${ok ? 'Acertou!' : 'Errou. Resposta: ' + L[q.correta] + ')'}</b>`;
        } else {
          h += `<div class="fb ${resp.v === undefined ? '' : ok ? 'ok' : 'bad'}" style="${resp.v === undefined ? 'background:var(--line)' : ''}"><b>Resposta:</b>`;
          h += `<div class="ex">${q.resposta}</div>`;
        }
        if (q.explicacao) h += `<div class="ex">${q.explicacao}</div>`;
        h += `</div>`;
        if (!q.opcoes && resp.v === undefined) {
          h += `<div style="display:flex;gap:8px;margin-top:10px"><button class="opt" data-v="1" style="text-align:center">✔ Acertei</button><button class="opt" data-v="0" style="text-align:center">✘ Errei</button></div>`;
        }
        if (q.fonte === 'documento') h += `<div class="note">Resposta tirada do documento (o arquivo de questões não trazia gabarito).</div>`;
      }
      h += `</div>`;
      view.innerHTML = h;
      view.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { st.r[s.id] = { e: +b.dataset.o }; save(); render(); });
      view.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { st.r[s.id].v = b.dataset.v === '1'; save(); render(); });
      const ver = $('ver'); if (ver) ver.onclick = () => { st.r[s.id] = { ver: true }; save(); render(); };
      const respondida = resp && (q.opcoes || resp.v !== undefined);
      next.disabled = !respondida;
      next.textContent = 'Continuar ›';
    } else {
      renderFim();
    }
  }

  function acertou(s){
    const q = D.modulos[s.mi].questoes[s.qi], r = st.r[s.id];
    if (!r) return null;
    return q.opcoes ? r.e === q.correta : (r.v === undefined ? null : r.v);
  }

  function renderFim(){
    $('hdr').textContent = 'Resultado';
    const qs = steps.map((s, i) => ({ s, i })).filter(x => x.s.t === 'q');
    const ok = qs.filter(x => acertou(x.s) === true).length;
    const erradas = qs.filter(x => acertou(x.s) !== true);
    let h = `<div class="card"><div class="tag">Fim da revisão</div><div class="score">${ok}/${qs.length}</div><p>acertos</p>`;
    if (erradas.length) {
      h += `<h3>Para revisar antes da prova</h3><ul>`;
      erradas.forEach(x => { const q = D.modulos[x.s.mi].questoes[x.s.qi]; h += `<li><b>${esc(D.modulos[x.s.mi].titulo)}:</b> ${q.q.replace(/<[^>]+>/g, '').slice(0, 140)}…</li>`; });
      h += `</ul><button class="btn" id="redo" style="width:100%">Refazer só as ${erradas.length} erradas</button>`;
    } else {
      h += `<p>Acertou tudo! 🎉</p>`;
    }
    h += `<button class="btn sec" id="reset" style="width:100%;margin-top:10px">Recomeçar do zero</button></div>`;
    view.innerHTML = h;
    $('foot').style.display = 'none';
    const redo = $('redo');
    if (redo) redo.onclick = () => {
      const order = [];
      erradas.forEach(x => { delete st.r[x.s.id]; order.push(x.i); });
      order.push(steps.length - 1);
      st.modo = order; st.i = 0; save(); render();
    };
    $('reset').onclick = () => { if (confirm('Apagar o progresso e recomeçar?')) { st = { i: 0, r: {}, modo: null }; save(); render(); } };
  }

  next.onclick = () => { st.i++; save(); render(); };
  back.onclick = () => { if (st.i > 0) { st.i--; save(); render(); } };

  $('menuBtn').onclick = () => {
    $('hdr').textContent = 'Tópicos';
    let h = `<div class="card mods"><div class="tag">Ir para</div>`;
    D.modulos.forEach((m, mi) => {
      const ids = (m.questoes || []).map((_, qi) => ({ mi, qi, id: mi + '.' + qi }));
      const ok = ids.filter(s => acertou(s) === true).length;
      h += `<button data-m="${mi}"><span>${mi + 1}. ${esc(m.titulo)}</span><small>${ok}/${ids.length}</small></button>`;
    });
    h += `<button data-fim="1"><span>Ver resultado</span><small>›</small></button></div>`;
    view.innerHTML = h;
    $('foot').style.display = 'none';
    view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      st.modo = null; st.i = steps.findIndex(s => s.t === 'c' && s.mi === +b.dataset.m); save(); render();
    });
    view.querySelector('[data-fim]').onclick = () => { st.modo = null; st.i = steps.length - 1; save(); render(); };
  };

  document.title = D.titulo;
  render();
})();
