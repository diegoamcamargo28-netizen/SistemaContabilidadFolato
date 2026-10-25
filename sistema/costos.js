const API_URL = "http://localhost:8080/FolatokfeBackend/api/movimientos";
const TAMANOS = [5, 6, 7, 8];
const KEY = 'folatokfe_costos_v1';
const moneda = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const GRUPOS = [['masa','Masa'],['relleno','Relleno'],['cobertura','Cobertura'],['colorante','Colorante'],['decoracion','Decoración']];

const base = () => ({ porLote: 30, margen: 40, lotes: 8, gastos: 0, ing: [
    { n:'Harina de trigo', g:'masa', u:'g', q:600, p:4.5, e:'fija' },
    { n:'Mantequilla', g:'masa', u:'g', q:300, p:28, e:'fija' },
    { n:'Azúcar', g:'masa', u:'g', q:200, p:4, e:'fija' },
    { n:'Huevos', g:'masa', u:'u', q:3, p:600, e:'fija' },
    { n:'Esencia de vainilla', g:'masa', u:'ml', q:10, p:80, e:'fija' },
    { n:'Fondant / cobertura', g:'cobertura', u:'g', q:400, p:30, e:'area' },
    { n:'Colorante', g:'colorante', u:'ml', q:15, p:120, e:'area' },
    { n:'Empaque individual', g:'decoracion', u:'u', q:30, p:350, e:'fija' }] });

let est;
try { est = JSON.parse(localStorage.getItem(KEY)) || base(); } catch (e) { est = base(); }
const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(est)); } catch (e) {} };
// Migración: la masa, rellenos, coberturas y colorantes escalan con el área; solo la decoración/empaque queda fija
if (!est.v) { est.v = 2; est.base = est.base || 5; est.ing.forEach(i => { if (i.g !== 'decoracion') i.e = 'area'; }); guardar(); }
// v3: mano de obra, merma, costos variables adicionales y costos fijos mensuales
if (est.v < 3) {
    est.v = 3; est.horas = 3; est.hora = 8000; est.merma = 5;
    est.varios = [{ n: 'Gas / energía del horneado', v: 4000, e: 'fija' }];
    est.fijos = [{ n: 'Arriendo', v: 0 }, { n: 'Servicios (luz, agua, internet)', v: 0 },
                 { n: 'Marketing y publicidad', v: 0 }, { n: 'Otros gastos fijos', v: 0 }];
    if (est.gastos > 0) est.fijos.push({ n: 'Gastos registrados en el sistema', v: est.gastos });
    delete est.gastos; guardar();
}
// v4: costos exclusivos por tipo de galleta
if (est.v < 4) {
    est.v = 4;
    const x = (n, b) => ({ n, v: 0, b, e: 'fija' });
    const tipo = ex => ({ lotes: 2, margen: est.margen, ex });
    est.tipos = {
        didactica: tipo([x('Kit o material didáctico del taller', 'galleta'), x('Instructivo impreso', 'lote'), x('Moldes o cortadores especiales', 'mes')]),
        corporativa: tipo([x('Diseño del logo / arte', 'lote'), x('Etiqueta o empaque con la marca', 'galleta'), x('Gestión comercial y cotización', 'lote'), x('Entrega al cliente', 'lote')]),
        emocional: tipo([x('Impresión comestible / diseño personalizado', 'galleta'), x('Moldes personalizados', 'lote'), x('Tiempo extra de decoración', 'lote'), x('Tarjeta o mensaje', 'galleta')])
    };
    guardar();
}

// v5: margen de 60 % para todos los tipos
if (est.v < 5) { est.v = 5; est.margen = 60; est.modo = 'precio'; Object.values(est.tipos).forEach(t => { t.margen = 60; }); guardar(); }
// v6: los costos se reparten por galletas vendidas al mes (ya no por lotes)
if (est.v < 6) {
    est.v = 6;
    est.ventas = Math.round(est.lotes * est.porLote) || 240;
    Object.values(est.tipos).forEach(t => {
        t.ventas = Math.round(t.lotes * est.porLote) || 60;
        t.ex.forEach(c => { if (c.b === 'lote') { c.v = est.porLote > 0 ? Math.round(c.v / est.porLote * 100) / 100 : c.v; c.b = 'galleta'; } });
    });
    guardar();
}
// v7: diseño (tiempo de decoración por tamaño y factor de materiales)
if (est.v < 7) {
    est.v = 7;
    est.disenos = [{ n: 'Sencillo', min: [3, 4, 5, 6], mat: 1 }, { n: 'Medio', min: [8, 10, 12, 15], mat: 1.5 }, { n: 'Elaborado', min: [15, 20, 25, 30], mat: 2.5 }];
    est.tipos.didactica.dis = 0; est.tipos.corporativa.dis = 1; est.tipos.emocional.dis = 2;
    guardar();
}
// v8: galletas por tanda y horas de producción por tamaño; la masa pasa a ser "por tanda"
if (est.v < 8) {
    est.v = 8;
    const b = est.base || 5, n0 = est.porLote || 30;
    est.tam = {};
    TAMANOS.forEach(d => { est.tam[d] = { rinde: Math.max(1, Math.round(n0 * b * b / (d * d))), horas: est.horas || 0 }; });
    est.ing.forEach(i => { if (i.g === 'masa') i.e = 'fija'; if (i.g === 'decoracion') i.e = 'galleta'; });
    guardar();
}
// v9: una sola regla para repartir costos fijos, merma solo donde hay desperdicio y tiempos por actividad
if (est.v < 9) {
    est.v = 9;
    const ts = Object.values(est.tipos), tot = ts.reduce((s, t) => s + t.ventas, 0);
    if (tot > 0 && est.ventas > 0) ts.forEach(t => { t.ventas = Math.round(t.ventas * est.ventas / tot); });
    est.ing.forEach(i => { i.m = i.g !== 'decoracion'; });
    TAMANOS.forEach(d => { const t = est.tam[d]; t.hm = t.horas || 0; t.hh = 0; t.hl = 0; t.em = 0; delete t.horas; });
    guardar();
}
const ventasTotal = () => Object.values(est.tipos).reduce((s, t) => s + (t.ventas || 0), 0);
function mf(i) { return i.m === false ? 1 : 1 + est.merma / 100; }
function chk(val, fn) { const c = el('input', { type: 'checkbox', checked: !!val }); c.addEventListener('change', () => fn(c.checked)); return c; }
function pintarAviso() {
    document.getElementById('aviso-datos').className = 'alerta ' + (est.confirmado ? 'ok' : 'aviso');
    document.getElementById('aviso-txt').textContent = est.confirmado ? 'Datos confirmados por ti.' : 'Mientras no lo marques, los precios sugeridos son solo una referencia: los valores iniciales son ejemplos.';
}
function precioDe(c, m) { return est.modo === 'costo' ? c * (1 + m) : c / (1 - m); }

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
const cambio = () => { guardar(); renderRes(); };

function renderIng() {
    const filas = est.ing.map((it, idx) => {
        const del = el('button', { type: 'button', className: 'btn-eliminar', title: 'Quitar',
            innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>' });
        del.addEventListener('click', () => { est.ing.splice(idx, 1); guardar(); renderIng(); renderRes(); });
        const tr = el('tr');
        tr.append(
            celda(inp('text', it.n, v => { it.n = v; guardar(); }, { maxLength: 80 })),
            celda(sel(GRUPOS, it.g, v => { it.g = v; guardar(); })),
            celda(sel([['g','g'],['ml','ml'],['u','unidad']], it.u, v => { it.u = v; guardar(); })),
            celda(inp('number', it.q, v => { it.q = v; cambio(); }, { min: 0, step: 'any' })),
            celda(inp('number', it.p, v => { it.p = v; cambio(); }, { min: 0, step: 'any' })),
            celda(sel([['fija','Por tanda'],['galleta','Por galleta'],['area','Por área']], it.e, v => { it.e = v; cambio(); })),
            celda(chk(it.m !== false, v => { it.m = v; cambio(); })),
            celda(del));
        return tr;
    });
    document.getElementById('tbody-ing').replaceChildren(...filas);
}

// Costo del lote = suma(cantidad x costo x factor), con factor = (d/5)^2 si la escala es por área.
// Costo total = directo + (gastos operativos / lotes). Precio = costo unitario / (1 - margen).
function calcular() {
    const fijoMes = est.fijos.reduce((s, x) => s + x.v, 0);
    const vt = ventasTotal();
    const fijoGalleta = vt > 0 ? fijoMes / vt : 0;
    const m = Math.min(Math.max(est.margen, 0), 95) / 100;
    const nb = (est.tam[est.base || 5] || {}).rinde || 1;
    return TAMANOS.map(d => {
        const n = est.tam[d].rinde || 1, f = (d * d) / ((est.base || 5) ** 2);
        const ka = f * n / nb, kg = n / nb;   // por área: crece con el tamaño; por galleta: crece con las galletas de la tanda
        const esc = i => (i.e === 'area' ? ka : i.e === 'galleta' ? kg : 1);
        const ingredientes = est.ing.reduce((s, i) => s + i.q * i.p * esc(i) * mf(i), 0);
        const otros = est.varios.reduce((s, i) => s + i.v * esc(i), 0);
        const dec = est.ing.filter(i => ['relleno', 'cobertura', 'colorante'].includes(i.g)).reduce((s, i) => s + i.q * i.p * esc(i) * mf(i), 0);
        const tm = est.tam[d];
        const manoObra = ((tm.hm || 0) + (tm.hh || 0) + (tm.hl || 0) + (tm.em || 0) / 60 * n) * est.hora;
        const directo = ingredientes + manoObra + otros;          // costo variable de la tanda
        const fijoLote = fijoGalleta * n;                         // costos fijos que le tocan a la tanda
        const total = directo + fijoLote;
        const unit = total / n;
        const precio = precioDe(unit, m);
        return { d, f, n, ka, kg, directo, overhead: fijoLote, total, unit, precio, util: precio - unit, ing: ingredientes, mo: manoObra, otros, dec };
    });
}

function renderLista(id, lista, conEscala) {
    const filas = lista.map((it, idx) => {
        const del = el('button', { type: 'button', className: 'btn-eliminar', title: 'Quitar',
            innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>' });
        del.addEventListener('click', () => { lista.splice(idx, 1); guardar(); renderLista(id, lista, conEscala); renderRes(); });
        const tr = el('tr');
        tr.append(celda(inp('text', it.n, v => { it.n = v; guardar(); }, { maxLength: 80 })),
                  celda(inp('number', it.v, v => { it.v = v; cambio(); }, { min: 0, step: 'any' })));
        if (conEscala) tr.append(celda(sel([['fija', 'Fija'], ['area', 'Por área']], it.e, v => { it.e = v; cambio(); })));
        tr.append(celda(del));
        return tr;
    });
    document.getElementById(id).replaceChildren(...filas);
}

const TIPOS = [['didactica', 'Didácticas'], ['corporativa', 'Corporativas'], ['emocional', 'Personalizadas']];
const BASES = [['galleta', 'Por galleta'], ['mes', 'Por mes']];
let tipoActivo = 'didactica';

// Costo exclusivo por galleta: galleta = directo; lote = valor / galletas del lote; mes = valor / lotes del tipo / galletas del lote
function costoExclusivo(t, f, sinMes) {
    return t.ex.reduce((s, c) => {
        const e = c.e === 'area' ? f : 1;
        if (c.b === 'galleta') return s + c.v * e;
        if (c.b === 'lote') return s + (est.porLote > 0 ? c.v * e / est.porLote : 0);
        return sinMes ? s : s + (t.ventas > 0 ? c.v / t.ventas : 0);
    }, 0);
}

function renderTipos() {
    const filas = [];
    TIPOS.forEach(([k, nombre]) => {
        const t = est.tipos[k];
        const m = Math.min(Math.max(t.margen, 0), 95) / 100;
        calcular().forEach((r, ix) => {
            const de = disenoExtra(t, ix, r), ex = costoExclusivo(t, r.f) + de.mo + de.mat, total = r.unit + ex, precio = precioDe(total, m);
            const tr = el('tr');
            [`${nombre} (${est.disenos[t.dis].n})`, `${r.d} cm`, moneda.format(r.unit), moneda.format(ex), moneda.format(total),
                moneda.format(precio), moneda.format(precio - total), moneda.format(total * r.n)]
                .forEach((v, i) => tr.append(el('td', { textContent: v, className: i < 2 ? '' : (i === 5 ? 'num destacado' : 'num') })));
            filas.push(tr);
        });
    });
    document.getElementById('tbody-tipos').replaceChildren(...filas);
}

function renderEx() {
    const t = est.tipos[tipoActivo];
    const filas = t.ex.map((c, idx) => {
        const del = el('button', { type: 'button', className: 'btn-eliminar', title: 'Quitar',
            innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>' });
        del.addEventListener('click', () => { t.ex.splice(idx, 1); guardar(); renderEx(); renderRes(); });
        const tr = el('tr');
        tr.append(celda(inp('text', c.n, v => { c.n = v; guardar(); }, { maxLength: 80 })),
            celda(inp('number', c.v, v => { c.v = v; cambio(); }, { min: 0, step: 'any' })),
            celda(sel(BASES, c.b, v => { c.b = v; cambio(); })),
            celda(sel([['fija', 'Fija'], ['area', 'Por área']], c.e, v => { c.e = v; cambio(); })),
            celda(del));
        return tr;
    });
    document.getElementById('tbody-ex').replaceChildren(...filas);
}

function renderTabs() {
    document.getElementById('tabs-tipo').replaceChildren(...TIPOS.map(([k, n]) => {
        const b = el('button', { type: 'button', textContent: n, className: 'tab' + (k === tipoActivo ? ' activo' : '') });
        b.addEventListener('click', () => { tipoActivo = k; renderTabs(); });
        return b;
    }));
    const t = est.tipos[tipoActivo];
    document.getElementById('t-ventas').value = t.ventas;
    document.getElementById('t-margen').value = t.margen;
    poblarDis();
    renderEx();
}

function fmtCant(q, u) {
    const n = x => x.toLocaleString('es-CO', { maximumFractionDigits: 2 });
    if (u === 'g') return q >= 1000 ? `${n(q / 1000)} kg` : `${n(q)} g`;
    if (u === 'ml') return q >= 1000 ? `${n(q / 1000)} l` : `${n(q)} ml`;
    return `${n(q)} unid.`;
}

function renderCantidades() {
    const res = calcular();
    const filas = est.ing.map(i => {
        const tr = el('tr');
        tr.append(el('td', { textContent: i.n || '-' }));
        res.forEach(r => tr.append(el('td', { className: 'num', textContent: fmtCant(i.q * (i.e === 'area' ? r.ka : i.e === 'galleta' ? r.kg : 1) * mf(i), i.u) })));
        return tr;
    });
    const tot = el('tr');
    tot.append(el('td', { textContent: 'Inversión en ingredientes', className: 'destacado' }));
    res.forEach(r => tot.append(el('td', { className: 'num destacado', textContent: moneda.format(r.ing) })));
    filas.push(tot);
    document.getElementById('tbody-cant').replaceChildren(...filas);
}

// Equilibrio: fijos del tipo = (fijos compartidos x su parte de los lotes) + sus costos exclusivos por mes
function renderEquilibrio() {
    const fijoMes = est.fijos.reduce((s, x) => s + x.v, 0);
    const totLotes = TIPOS.reduce((s, [k]) => s + est.tipos[k].ventas, 0);
    const filas = [];
    TIPOS.forEach(([k, nombre]) => {
        const t = est.tipos[k];
        const m = Math.min(Math.max(t.margen, 0), 95) / 100;
        const exMes = t.ex.filter(c => c.b === 'mes').reduce((s, c) => s + c.v, 0);
        const fijoTipo = (ventasTotal() > 0 ? fijoMes * t.ventas / ventasTotal() : 0) + exMes;
        calcular().forEach((r, ix) => {
            const de = disenoExtra(t, ix, r);
            const cv = r.directo / r.n + costoExclusivo(t, r.f, true) + de.mo + de.mat;
            const precio = precioDe(r.unit + costoExclusivo(t, r.f) + de.mo + de.mat, m);
            const contrib = precio - cv;
            const uds = contrib > 0 ? Math.ceil(fijoTipo / contrib) : null;
            const tr = el('tr');
            [`${nombre} (${est.disenos[t.dis].n})`, `${r.d} cm`, moneda.format(precio), moneda.format(cv), moneda.format(contrib),
                moneda.format(fijoTipo), uds != null ? uds.toLocaleString('es-CO') : '—']
                .forEach((v, i) => tr.append(el('td', { textContent: v, className: i < 2 ? '' : (i === 6 ? 'num destacado' : 'num') })));
            filas.push(tr);
        });
    });
    document.getElementById('tbody-eq').replaceChildren(...filas);
}

// Por galleta: mano de obra de decoración (minutos según tamaño y diseño) + mayor uso de relleno/cobertura/colorante
function disenoExtra(t, idx, r, dis) {
    const nivel = est.disenos[dis != null ? dis : t.dis] || est.disenos[0];
    return { mo: (nivel.min[idx] || 0) / 60 * est.hora, mat: r.dec / r.n * (nivel.mat - 1) };
}

function poblarDis() {
    const mk = (id, conVacio) => {
        const s = document.getElementById(id), v = s.value;
        s.replaceChildren(...(conVacio ? [el('option', { value: '', textContent: 'El habitual del tipo' })] : []),
            ...est.disenos.map((x, i) => el('option', { value: String(i), textContent: x.n || 'Diseño ' + (i + 1) })));
        s.value = v;
    };
    mk('d-dis', true); mk('t-dis', false);
    document.getElementById('t-dis').value = String(est.tipos[tipoActivo].dis);
}

function renderTam() {
    const campos = [['rinde', 1], ['hm', 0], ['hh', 0], ['hl', 0], ['em', 0]];
    document.getElementById('tbody-tam').replaceChildren(...TAMANOS.map(d => {
        const t = est.tam[d], tr = el('tr');
        tr.append(el('td', { textContent: `${d} cm` }),
            ...campos.map(([k, mn]) => celda(inp('number', t[k] || 0, v => { t[k] = v; cambio(); }, { min: mn, step: 'any' }))));
        return tr;
    }));
}

function renderDis() {
    document.getElementById('tbody-dis').replaceChildren(...est.disenos.map(x => {
        const tr = el('tr');
        tr.append(celda(inp('text', x.n, v => { x.n = v; guardar(); poblarDis(); renderRes(); }, { maxLength: 30 })),
            ...[0, 1, 2, 3].map(i => celda(inp('number', x.min[i], v => { x.min[i] = v; cambio(); }, { min: 0, step: 'any' }))),
            celda(inp('number', x.mat, v => { x.mat = v; cambio(); }, { min: 1, step: 'any' })));
        return tr;
    }));
}

function exDe(t, f, b) {
    return t.ex.filter(c => c.b === b).reduce((s, c) => {
        const e = c.e === 'area' ? f : 1;
        if (b === 'galleta') return s + c.v * e;
        if (b === 'lote') return s + (est.porLote > 0 ? c.v * e / est.porLote : 0);
        return s + (t.ventas > 0 ? c.v / t.ventas : 0);
    }, 0);
}

function renderDesglose() {
    const t = est.tipos[document.getElementById('d-tipo').value];
    const d = parseInt(document.getElementById('d-tam').value, 10);
    const r = calcular().find(x => x.d === d), n = r.n || 1;
    const dv = document.getElementById('d-dis').value;
    const de = disenoExtra(t, TAMANOS.indexOf(d), r, dv === '' ? null : parseInt(dv, 10));
    const m = Math.min(Math.max(t.margen, 0), 95) / 100;
    const partes = [['Ingredientes y empaque (con merma)', r.ing / n], ['Mano de obra de producción (masa, horneado, limpieza, empaque)', r.mo / n], ['Mano de obra de decoración (tamaño y diseño)', de.mo], ['Materiales extra por diseño', de.mat], ['Otros costos variables', r.otros / n],
        ['Costos fijos compartidos', r.overhead / n], ['Exclusivos del tipo: por galleta', exDe(t, r.f, 'galleta')],
        ['Exclusivos del tipo: por mes', exDe(t, r.f, 'mes')]];
    const total = partes.reduce((s, p) => s + p[1], 0), precio = precioDe(total, m);
    const fila = (a, v, pct, cls) => {
        const tr = el('tr');
        [a, moneda.format(v), pct].forEach((x, i) => tr.append(el('td', { textContent: x, className: (i ? 'num ' : '') + (cls || '') })));
        return tr;
    };
    const filas = partes.map(p => fila(p[0], p[1], total > 0 ? Math.round(p[1] / total * 100) + ' %' : '—'));
    filas.push(fila('Costo total por galleta', total, '100 %', 'destacado'));
    filas.push(fila('Ganancia (margen)', precio - total, ''));
    filas.push(fila('Precio sugerido', precio, '', 'destacado'));
    document.getElementById('tbody-desglose').replaceChildren(...filas);
    // Sensibilidad: el precio queda fijo (calculado con lo planeado) y cambia el volumen del mes
    const fijoMes = est.fijos.reduce((s, x) => s + x.v, 0), totV = TIPOS.reduce((s, [k]) => s + est.tipos[k].ventas, 0);
    const exMes = t.ex.filter(c => c.b === 'mes').reduce((s, c) => s + c.v, 0);
    const fijoTipo = (ventasTotal() > 0 ? fijoMes * t.ventas / ventasTotal() : 0) + exMes;
    const cv = r.directo / n + costoExclusivo(t, r.f, true) + de.mo + de.mat;
    document.getElementById('tbody-sens').replaceChildren(...[0.5, 0.75, 1, 1.25, 1.5].map(x => {
        const u = Math.round(t.ventas * x), gan = u * (precio - cv) - fijoTipo, tr = el('tr');
        [`${u.toLocaleString('es-CO')} galletas${x === 1 ? ' (lo planeado)' : ''}`, moneda.format(u * precio), moneda.format(u * cv), moneda.format(fijoTipo), moneda.format(gan)]
            .forEach((v, i) => tr.append(el('td', { textContent: v, className: i === 4 ? 'num ' + (gan < 0 ? 'perdida' : 'ganancia') : (i ? 'num' : '') })));
        return tr;
    }));
}

function importarGastos() {
    if (!movs.length) { alert('Aún no hay movimientos cargados del servidor.'); return; }
    const mes = document.getElementById('mes-rep').value;
    const lista = movs.filter(m => m.tipo === 'gasto' && !m.finalidad && ['otro', 'transporte'].includes(m.categoria) && String(m.fecha).startsWith(mes));
    const suma = lista.reduce((s, m) => s + Number(m.monto), 0);
    if (!confirm(`Se importarán ${lista.length} gasto(s) de ${mes} (categorías Otro y Transporte, sin finalidad) por ${moneda.format(suma)}.\n\nNo se incluyen materia prima ni empaque, porque ya están en la receta. Si ya escribiste estos gastos arriba, se contarían dos veces.\n\n¿Continuar?`)) return;
    const nombre = 'Gastos registrados en el sistema';
    const fila = est.fijos.find(x => x.n === nombre);
    if (fila) fila.v = suma; else est.fijos.push({ n: nombre, v: suma });
    guardar(); renderLista('tbody-fijo', est.fijos, false); renderRes();
}

function renderRes() {
    document.getElementById('p-ventas').value = ventasTotal();
    const fm = est.fijos.reduce((s, x) => s + x.v, 0);
    document.getElementById('total-fijo').textContent =
        `Total costos fijos del mes: ${moneda.format(fm)} · Asignado a cada lote: ${moneda.format(est.lotes > 0 ? fm / est.lotes : 0)}`;
    const filas = calcular().map(r => {
        const tr = el('tr');
        const vals = [`${r.d} cm (rinde ${r.n} galletas)`, moneda.format(r.ing), moneda.format(r.mo), moneda.format(r.otros),
            moneda.format(r.overhead), moneda.format(r.total), moneda.format(r.unit)];
        vals.forEach((v, i) => tr.append(el('td', { textContent: v, className: i === 5 ? 'num destacado' : (i ? 'num' : '') })));
        return tr;
    });
    document.getElementById('tbody-res').replaceChildren(...filas);
    renderTipos(); renderEquilibrio(); renderCantidades(); renderDesglose();
}

function ligarParam(id, campo) {
    const i = document.getElementById(id);
    i.value = est[campo];
    i.addEventListener('input', () => { est[campo] = parseFloat(i.value) || 0; cambio(); });
    return i;
}

const ETQ = { corporativa: 'Corporativa', didactica: 'Didáctica', emocional: 'Personalizada', null: 'Sin asignar' };
let movs = [];

function renderRep() {
    const mes = document.getElementById('mes-rep').value;
    const g = {};
    Object.keys(ETQ).forEach(k => g[k] = { ing: 0, cos: 0 });
    movs.filter(m => !mes || String(m.fecha).startsWith(mes)).forEach(m => {
        const k = ETQ[m.finalidad] ? String(m.finalidad) : 'null';
        const v = Number(m.monto);
        if (m.tipo === 'ingreso') g[k].ing += v;
        if (m.tipo === 'gasto' || m.tipo === 'compra_credito') g[k].cos += v;
    });
    const filas = Object.keys(ETQ).map(k => {
        const tr = el('tr');
        [ETQ[k], moneda.format(g[k].ing), moneda.format(g[k].cos), moneda.format(g[k].ing - g[k].cos)]
            .forEach((v, i) => tr.append(el('td', { textContent: v, className: i ? 'num' : '' })));
        return tr;
    });
    document.getElementById('tbody-rep').replaceChildren(...filas);
}

async function cargarMovs() {
    const nota = document.getElementById('nota-rep');
    try {
        const r = await fetch(API_URL);
        if (!r.ok) throw new Error(r.status);
        movs = await r.json();
        if (!Array.isArray(movs)) throw new Error('Formato inesperado');
        nota.textContent = "Resultado de caja = ingresos − gastos − compras a crédito de cada finalidad, según lo registrado. No es el costo exacto de las galletas vendidas ni descuenta cambios de inventario: las compras de ingredientes cuentan cuando se compran, no cuando se usan.";
        renderRep();
    } catch (e) {
        nota.textContent = "No se pudo cargar el reporte desde " + API_URL + ". Verifica que el servidor esté encendido y que la ruta sea correcta."; movs = [];
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const modo = document.getElementById('p-modo'); modo.value = est.modo;
    modo.addEventListener('change', () => { est.modo = modo.value; cambio(); });
     ligarParam('p-margen', 'margen');
     ligarParam('p-base', 'base');  ligarParam('p-hora', 'hora'); ligarParam('p-merma', 'merma');
    document.getElementById('btn-add').addEventListener('click', () => {
        est.ing.push({ n: '', g: 'relleno', u: 'g', q: 0, p: 0, e: 'fija' }); guardar(); renderIng();
    });
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    const mes = document.getElementById('mes-rep');
    mes.value = d.toISOString().slice(0, 7);
    mes.addEventListener('change', renderRep);
    document.getElementById('btn-add-var').addEventListener('click', () => {
        est.varios.push({ n: '', v: 0, e: 'fija' }); guardar(); renderLista('tbody-var', est.varios, true);
    });
    document.getElementById('btn-add-fijo').addEventListener('click', () => {
        est.fijos.push({ n: '', v: 0 }); guardar(); renderLista('tbody-fijo', est.fijos, false);
    });
    document.getElementById('btn-importar').addEventListener('click', importarGastos);
    renderIng(); renderLista('tbody-var', est.varios, true); renderLista('tbody-fijo', est.fijos, false);
    document.getElementById('t-ventas').addEventListener('input', e => { est.tipos[tipoActivo].ventas = parseFloat(e.target.value) || 0; cambio(); });
    document.getElementById('t-margen').addEventListener('input', e => { est.tipos[tipoActivo].margen = parseFloat(e.target.value) || 0; cambio(); });
    document.getElementById('btn-add-ex').addEventListener('click', () => {
        est.tipos[tipoActivo].ex.push({ n: '', v: 0, b: 'galleta', e: 'fija' }); guardar(); renderEx();
    });
    document.getElementById('d-tipo').addEventListener('change', renderDesglose);
    document.getElementById('d-tam').addEventListener('change', renderDesglose);
    document.getElementById('d-dis').addEventListener('change', renderDesglose);
    document.getElementById('t-dis').addEventListener('change', e => { est.tipos[tipoActivo].dis = parseInt(e.target.value, 10) || 0; cambio(); });
    renderDis(); renderTam();
    const chkR = document.getElementById('chk-reales'); chkR.checked = !!est.confirmado; pintarAviso();
    chkR.addEventListener('change', () => { est.confirmado = chkR.checked; guardar(); pintarAviso(); });
    renderTabs(); renderRes(); cargarMovs();
});
