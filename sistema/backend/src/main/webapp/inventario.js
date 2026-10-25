const KEY = 'folatokfe_inventario_v1';
const UNIDADES = [['g', 'Gramos (g)'], ['kg', 'Kilos (kg)'], ['ml', 'Mililitros (ml)'], ['l', 'Litros (l)'], ['u', 'Unidades']];
const FAC = { g: ['m', 1], kg: ['m', 1000], ml: ['v', 1], l: ['v', 1000], u: ['u', 1] };
const ETQ_U = { g: 'g', kg: 'kg', ml: 'ml', l: 'l', u: 'unid.' };
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function porDefecto() {
    const [h, m, a, e, v] = [1, 2, 3, 4, 5].map(nuevoId);
    return { umbral: 2,
        inv: [{ id: h, n: 'Harina de trigo', q: 0, u: 'g' }, { id: m, n: 'Mantequilla', q: 0, u: 'g' }, { id: a, n: 'Azúcar', q: 0, u: 'g' },
              { id: e, n: 'Huevos', q: 0, u: 'u' }, { id: v, n: 'Esencia de vainilla', q: 0, u: 'ml' }],
        rec: [{ i: h, q: 600, u: 'g' }, { i: m, q: 250, u: 'g' }, { i: a, q: 200, u: 'g' }, { i: e, q: 2, u: 'u' }, { i: v, q: 10, u: 'ml' }] };
}
let est;
try { est = JSON.parse(localStorage.getItem(KEY)) || porDefecto(); } catch (e) { est = porDefecto(); }
const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(est)); } catch (e) {} };

function el(tag, props = {}) { return Object.assign(document.createElement(tag), props); }
function celda(...hijos) { const td = el('td'); td.append(...hijos); return td; }
function sel(opts, val, fn) {
    const s = el('select');
    opts.forEach(([v, t]) => s.append(el('option', { value: v, textContent: t, selected: v === val })));
    s.addEventListener('change', () => fn(s.value));
    return s;
}
function inp(tipo, val, fn, extra = {}) {
    const i = el('input', { type: tipo, value: val, ...extra });
    i.addEventListener('input', () => fn(tipo === 'number' ? (parseFloat(i.value) || 0) : i.value));
    return i;
}
function btnBorrar(fn) {
    const b = el('button', { type: 'button', className: 'btn-eliminar', title: 'Quitar',
        innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>' });
    b.addEventListener('click', fn);
    return b;
}
const fmt = (q, u) => `${q.toLocaleString('es-CO', { maximumFractionDigits: 2 })} ${ETQ_U[u]}`;
const buscar = id => est.inv.find(x => x.id === id);

// Para cada ingrediente de la receta: cuánto se necesita y para cuántas masas alcanza el stock
function calcular() {
    const need = {}; let error = null;
    est.rec.forEach(r => {
        const it = buscar(r.i);
        if (!it || !(r.q > 0)) return;
        if (FAC[it.u][0] !== FAC[r.u][0]) { error = `La unidad de "${it.n}" en la receta no coincide con la de tu inventario (no se puede pasar de peso a volumen o unidades).`; return; }
        need[it.id] = (need[it.id] || 0) + r.q * FAC[r.u][1];
    });
    const filas = {}; let min = Infinity;
    Object.keys(need).forEach(id => {
        const it = buscar(id), stock = it.q * FAC[it.u][1];
        const masas = Math.floor(stock / need[id] + 1e-9);
        filas[id] = { need: need[id] / FAC[it.u][1], masas, falta: Math.max(0, need[id] - stock) / FAC[it.u][1] };
        min = Math.min(min, masas);
    });
    return { filas, min, error };
}

let refs = {};
function actualizar() {
    const c = calcular(), umbral = est.umbral || 1;
    Object.entries(refs).forEach(([id, r]) => {
        const f = c.filas[id], it = buscar(id);
        if (!f) { r.nec.textContent = '—'; r.mas.textContent = '—'; r.est.className = 'badge'; r.est.textContent = 'No se usa en la masa'; return; }
        r.nec.textContent = fmt(f.need, it.u); r.mas.textContent = f.masas;
        r.est.className = 'badge ' + (f.masas < 1 ? 'badge-gasto' : f.masas < umbral ? 'badge-pendiente' : 'badge-pagado');
        r.est.textContent = f.masas < 1 ? 'Sin stock suficiente' : f.masas < umbral ? 'Poco' : 'Suficiente';
    });
    const a = document.getElementById('alerta');
    const nombres = cond => Object.keys(c.filas).filter(id => cond(c.filas[id])).map(id => {
        const it = buscar(id), f = c.filas[id];
        return f.masas < 1 ? `${it.n} (faltan ${fmt(f.falta, it.u)})` : it.n;
    }).join(', ');
    if (c.error) { a.className = 'alerta peligro'; a.textContent = c.error; }
    else if (c.min === Infinity) { a.className = 'alerta aviso'; a.textContent = 'Agrega a la receta los ingredientes de tu masa para calcular el inventario.'; }
    else if (c.min < 1) { a.className = 'alerta peligro'; a.textContent = `No alcanza para una masa de 600 g. Falta: ${nombres(f => f.masas < 1)}.`; }
    else if (c.min < umbral) { a.className = 'alerta aviso'; a.textContent = `Quedan pocos ingredientes: solo alcanzan para ${c.min} masa(s). Reabastece: ${nombres(f => f.masas < umbral)}.`; }
    else { a.className = 'alerta ok'; a.textContent = `Tienes ingredientes para ${c.min} masa(s) de 600 g.`; }
}

function renderInv() {
    refs = {};
    const filas = est.inv.map((it, idx) => {
        const nec = el('td', { className: 'num' }), mas = el('td', { className: 'num' }), es = el('span', { className: 'badge' });
        refs[it.id] = { nec, mas, est: es };
        const tr = el('tr');
        tr.append(celda(inp('text', it.n, v => { it.n = v; guardar(); renderRec(); actualizar(); }, { maxLength: 60 })),
            celda(inp('number', it.q, v => { it.q = v; guardar(); actualizar(); }, { min: 0, step: 'any' })),
            celda(sel(UNIDADES, it.u, v => { it.u = v; guardar(); actualizar(); })),
            nec, mas, celda(es),
            celda(btnBorrar(() => {
                if (!confirm(`¿Quitar "${it.n}" del inventario y de la receta?`)) return;
                est.inv.splice(idx, 1); est.rec = est.rec.filter(r => r.i !== it.id);
                guardar(); renderInv(); renderRec();
            })));
        return tr;
    });
    document.getElementById('tbody-inv').replaceChildren(...filas);
    actualizar();
}

function renderRec() {
    const opts = est.inv.map(x => [x.id, x.n || '(sin nombre)']);
    const filas = est.rec.map((r, idx) => {
        const tr = el('tr');
        tr.append(celda(sel(opts, r.i, v => { r.i = v; guardar(); actualizar(); })),
            celda(inp('number', r.q, v => { r.q = v; guardar(); actualizar(); }, { min: 0, step: 'any' })),
            celda(sel(UNIDADES, r.u, v => { r.u = v; guardar(); actualizar(); })),
            celda(btnBorrar(() => { est.rec.splice(idx, 1); guardar(); renderRec(); actualizar(); })));
        return tr;
    });
    document.getElementById('tbody-rec').replaceChildren(...filas);
}

function usarMasa() {
    const c = calcular();
    if (c.error) { alert(c.error); return; }
    if (!est.rec.length) { alert('Primero agrega los ingredientes de la receta.'); return; }
    if (!confirm('¿Descontar del inventario los ingredientes de una masa de 600 g?')) return;
    est.rec.forEach(r => {
        const it = buscar(r.i);
        if (it && r.q > 0) it.q = Math.max(0, Math.round((it.q - r.q * FAC[r.u][1] / FAC[it.u][1]) * 100) / 100);
    });
    guardar(); renderInv();
}

document.addEventListener('DOMContentLoaded', () => {
    const u = document.getElementById('umbral');
    u.value = est.umbral;
    u.addEventListener('input', () => { est.umbral = parseInt(u.value, 10) || 1; guardar(); actualizar(); });
    document.getElementById('btn-agregar').addEventListener('click', () => {
        const n = document.getElementById('i-nombre').value.trim();
        const q = parseFloat(document.getElementById('i-cant').value);
        if (!n) { alert('Escribe el nombre del ingrediente.'); return; }
        if (!(q >= 0)) { alert('Escribe la cantidad que tienes (puede ser 0).'); return; }
        est.inv.push({ id: nuevoId(), n, q, u: document.getElementById('i-unidad').value });
        guardar(); renderInv(); renderRec();
        document.getElementById('i-nombre').value = ''; document.getElementById('i-cant').value = '';
    });
    document.getElementById('btn-add-rec').addEventListener('click', () => {
        if (!est.inv.length) { alert('Primero agrega ingredientes al inventario.'); return; }
        est.rec.push({ i: est.inv[0].id, q: 0, u: est.inv[0].u }); guardar(); renderRec(); actualizar();
    });
    document.getElementById('btn-usar').addEventListener('click', usarMasa);
    renderInv(); renderRec();
});
