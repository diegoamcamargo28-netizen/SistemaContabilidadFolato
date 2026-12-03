const API_URL = "http://localhost:8080/FolatokfeBackend/api/movimientos";

const moneda = new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP', maximumFractionDigits: 0
});
const ETIQUETAS_TIPO = {
    ingreso: 'Ingreso', gasto: 'Gasto', inversion: 'Inversión', compra_credito: 'Compra a crédito'
};
const ETIQUETAS_CATEGORIA = {
    materia_prima: 'Materia prima', empaque: 'Empaque', transporte: 'Transporte', otro: 'Otro'
};


// ---------- Modo demostración (GitHub Pages / archivo local) ----------
// Si la página no se abre desde el servidor local (localhost o 127.0.0.1), no hay API:
// los movimientos se simulan y se guardan solo en este navegador, con datos de ejemplo.
const DEMO = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const CLAVE_DEMO = 'folatokfe_demo_movimientos';
const TIPOS_OK = ['ingreso', 'gasto', 'inversion', 'compra_credito'];
const CATS_OK = ['materia_prima', 'empaque', 'transporte', 'otro'];

function demoLeer() {
    try {
        const g = JSON.parse(localStorage.getItem(CLAVE_DEMO));
        if (Array.isArray(g)) return g;
    } catch (e) {}
    const base = [
        [1, 'ingreso', 210000, 'Pedido corporativo', null, '2026-10-03', 'pagado'],
        [2, 'inversion', 350000, 'Horno nuevo', null, '2026-10-05', 'pagado'],
        [3, 'compra_credito', 120000, 'Insumos de decoración', 'materia_prima', '2026-10-09', 'pendiente'],
        [4, 'gasto', 28000, 'Transporte de pedidos', 'transporte', '2026-10-11', 'pagado'],
        [5, 'gasto', 42000, 'Cajas y empaques', 'empaque', '2026-10-12', 'pagado'],
        [6, 'gasto', 85000, 'Harina y azúcar', 'materia_prima', '2026-10-14', 'pagado'],
        [7, 'ingreso', 96000, 'Pedido de cumpleaños', null, '2026-10-15', 'pagado'],
        [8, 'ingreso', 135000, 'Taller didáctico escolar', null, '2026-10-18', 'pagado'],
        [9, 'ingreso', 480000, 'Pedido corporativo', null, '2026-10-20', 'pagado']
    ].map(([id, tipo, monto, concepto, categoria, fecha, estado]) => ({ id, tipo, monto, concepto, categoria, fecha, estado }));
    demoGuardar(base);
    return base;
}
function demoGuardar(lista) { try { localStorage.setItem(CLAVE_DEMO, JSON.stringify(lista)); } catch (e) {} }
function demoRespuesta(cuerpo, status) {
    return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
}
function demoServidor(url, opciones = {}) {
    const metodo = (opciones.method || 'GET').toUpperCase();
    const lista = demoLeer();
    const id = Number(new URL(url, location.href).searchParams.get('id'));
    if (metodo === 'GET') {
        const orden = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
        return demoRespuesta(orden, 200);
    }
    if (metodo === 'POST') {
        let d; try { d = JSON.parse(opciones.body); } catch (e) { return demoRespuesta({ error: 'Datos no válidos.' }, 400); }
        const monto = Number(d.monto), concepto = String(d.concepto || '').trim();
        if (!TIPOS_OK.includes(d.tipo)) return demoRespuesta({ error: 'Tipo de movimiento no válido.' }, 400);
        if (!(monto > 0) || monto > 99999999.99 || Math.round(monto * 100) !== monto * 100 && Math.abs(Math.round(monto * 100) - monto * 100) > 1e-6)
            return demoRespuesta({ error: 'El monto debe ser mayor que cero, con máximo dos decimales.' }, 400);
        if (!concepto || concepto.length > 255) return demoRespuesta({ error: 'El concepto es obligatorio (máximo 255 caracteres).' }, 400);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '')) return demoRespuesta({ error: 'La fecha no es válida.' }, 400);
        const lleva = ['gasto', 'compra_credito'].includes(d.tipo);
        if (lleva && !CATS_OK.includes(d.categoria)) return demoRespuesta({ error: 'Seleccione una categoría.' }, 400);
        const nuevo = { id: Math.max(0, ...lista.map(m => m.id)) + 1, tipo: d.tipo, monto, concepto, fecha: d.fecha,
            categoria: lleva ? d.categoria : null,
            estado: d.tipo === 'compra_credito' ? (d.estado === 'pendiente' ? 'pendiente' : 'pagado') : 'pagado' };
        if (['ingreso', 'gasto', 'compra_credito'].includes(d.tipo) && d.finalidad) nuevo.finalidad = d.finalidad;
        lista.push(nuevo); demoGuardar(lista);
        return demoRespuesta({ mensaje: 'Registrado correctamente' }, 201);
    }
    if (metodo === 'PUT') {
        const m = lista.find(x => x.id === id && x.tipo === 'compra_credito');
        if (!m) return demoRespuesta({ error: 'No existe una compra a crédito con ese id.' }, 404);
        m.estado = 'pagado'; demoGuardar(lista);
        return demoRespuesta({ mensaje: 'Compra marcada como pagada' }, 200);
    }
    if (metodo === 'DELETE') {
        if (!lista.some(x => x.id === id)) return demoRespuesta({ error: 'El movimiento no existe.' }, 404);
        demoGuardar(lista.filter(x => x.id !== id));
        return demoRespuesta({ mensaje: 'Movimiento eliminado' }, 200);
    }
    return demoRespuesta({ error: 'Método no permitido.' }, 405);
}
async function llamarServidor(url, opciones) {
    return DEMO ? demoServidor(url, opciones) : fetch(url, opciones);
}
function avisoDemo() {
    if (!DEMO) return;
    const a = document.createElement('div');
    a.className = 'alerta aviso';
    a.textContent = 'Modo demostración: los datos son de ejemplo y se guardan solo en este navegador. La versión completa corre con servidor y base de datos en el computador del negocio.';
    const ref = document.querySelector('.dashboard');
    if (ref) ref.before(a);
}

let movimientos = [];
const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const ICONO_PAPELERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';

document.addEventListener('DOMContentLoaded', () => {
    avisoDemo();
    configurarFormulario();
    document.getElementById('filtro-mes').addEventListener('change', renderizar);
    document.getElementById('btn-todo').addEventListener('click', () => {
        document.getElementById('filtro-mes').value = '';
        renderizar();
    });
    document.getElementById('btn-exportar').addEventListener('click', exportarCSV);
    cargarDashboard();
});

function mostrarMensaje(texto, tipo) {
    const el = document.getElementById('mensaje');
    el.textContent = texto;
    el.className = `mensaje ${tipo}`;
    el.hidden = false;
    clearTimeout(mostrarMensaje.timer);
    mostrarMensaje.timer = setTimeout(() => { el.hidden = true; }, 5000);
}

function hoy() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
}

async function cargarDashboard() {
    try {
        const response = await llamarServidor(API_URL);
        if (!response.ok) throw new Error(`Estado ${response.status}`);
        movimientos = await response.json();
        renderizar();
    } catch (error) {
        console.error("Error al cargar los movimientos:", error);
        mostrarMensaje("No se pudieron cargar los movimientos. Verifica que el servidor esté activo.", 'error');
    }
}

function filtrados() {
    const mes = document.getElementById('filtro-mes').value;
    return mes ? movimientos.filter(m => String(m.fecha).startsWith(mes)) : movimientos;
}

function renderizar() {
    const lista = filtrados();
    let ingresos = 0, gastos = 0, inversiones = 0, comprasCredito = 0;
    const filas = document.createDocumentFragment();

    lista.forEach(m => {
        const monto = Number(m.monto);
        if (m.tipo === 'ingreso') ingresos += monto;
        if (m.tipo === 'gasto') gastos += monto;
        if (m.tipo === 'inversion') inversiones += monto;
        if (m.tipo === 'compra_credito') comprasCredito += monto;

        const fila = document.createElement('tr');
        agregarCelda(fila, m.fecha);

        const tipoBadge = document.createElement('span');
        tipoBadge.classList.add('badge');
        if (ETIQUETAS_TIPO[m.tipo]) tipoBadge.classList.add(`badge-${m.tipo}`);
        tipoBadge.textContent = ETIQUETAS_TIPO[m.tipo] || m.tipo || '-';
        agregarCelda(fila, '').replaceChildren(tipoBadge);

        agregarCelda(fila, m.concepto);
        agregarCelda(fila, ETIQUETAS_CATEGORIA[m.categoria] || m.categoria);
        agregarCelda(fila, moneda.format(monto));

        const estado = m.estado || '-';
        const estadoBadge = document.createElement('span');
        estadoBadge.classList.add('badge');
        if (estado === 'pagado' || estado === 'pendiente') estadoBadge.classList.add(`badge-${estado}`);
        estadoBadge.textContent = cap(estado);
        agregarCelda(fila, '').replaceChildren(estadoBadge);

        const acciones = agregarCelda(fila, '');
        acciones.textContent = '';
        if (m.tipo === 'compra_credito' && m.estado === 'pendiente') {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-pagar';
            btn.textContent = 'Marcar pagado';
            btn.addEventListener('click', () => marcarPagado(m.id, btn));
            acciones.append(btn);
        }
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn-eliminar';
        del.innerHTML = ICONO_PAPELERA;
        del.title = 'Eliminar';
        del.setAttribute('aria-label', 'Eliminar movimiento');
        del.addEventListener('click', () => eliminar(m, del));
        acciones.append(del);

        filas.append(fila);
    });

    if (!lista.length) {
        const fila = document.createElement('tr');
        const celda = document.createElement('td');
        celda.colSpan = 7;
        celda.className = 'vacio';
        celda.textContent = 'No hay movimientos para mostrar.';
        fila.append(celda);
        filas.append(fila);
    }

    // La deuda es un saldo: siempre se calcula sobre todos los movimientos
    const deuda = movimientos
        .filter(m => m.tipo === 'compra_credito' && m.estado === 'pendiente')
        .reduce((s, m) => s + Number(m.monto), 0);

    document.getElementById('tbody-movimientos').replaceChildren(filas);
    document.getElementById('total-ingresos').textContent = moneda.format(ingresos);
    document.getElementById('total-gastos').textContent = moneda.format(gastos);
    document.getElementById('total-inversiones').textContent = moneda.format(inversiones);
    document.getElementById('total-creditos').textContent = moneda.format(deuda);
    document.getElementById('total-utilidad').textContent =
        moneda.format(ingresos - gastos - comprasCredito);
}

function agregarCelda(fila, valor) {
    const celda = document.createElement('td');
    celda.textContent = valor == null || valor === '' ? '-' : String(valor);
    fila.append(celda);
    return celda;
}

async function llamarApi(url, opciones, okMsg, btn) {
    btn.disabled = true;
    try {
        const response = await llamarServidor(url, opciones);
        if (response.ok) {
            mostrarMensaje(okMsg, 'ok');
            await cargarDashboard();
        } else {
            const err = await response.json().catch(() => ({}));
            mostrarMensaje(err.error || "No se pudo completar la operación.", 'error');
            btn.disabled = false;
        }
    } catch (error) {
        mostrarMensaje("Error de conexión con el servidor.", 'error');
        btn.disabled = false;
    }
}

function marcarPagado(id, btn) {
    llamarApi(`${API_URL}?id=${encodeURIComponent(id)}`, { method: 'PUT' },
        "Compra marcada como pagada.", btn);
}

function eliminar(m, btn) {
    if (!confirm(`¿Eliminar "${m.concepto}" por ${moneda.format(Number(m.monto))}? Esta acción no se puede deshacer.`)) return;
    llamarApi(`${API_URL}?id=${encodeURIComponent(m.id)}`, { method: 'DELETE' },
        "Movimiento eliminado.", btn);
}

function exportarCSV() {
    const lista = filtrados();
    if (!lista.length) {
        mostrarMensaje("No hay movimientos para exportar.", 'error');
        return;
    }
    // Evita que Excel interprete texto como fórmula
    const celda = v => {
        let t = v == null ? '' : String(v);
        if (/^[=+\-@]/.test(t)) t = "'" + t;
        return `"${t.replace(/"/g, '""')}"`;
    };
    const filas = [['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Monto', 'Estado']];
    lista.forEach(m => filas.push([
        m.fecha, ETIQUETAS_TIPO[m.tipo] || m.tipo, m.concepto,
        ETIQUETAS_CATEGORIA[m.categoria] || m.categoria || '', m.monto, m.estado
    ]));
    const csv = '\uFEFF' + filas.map(f => f.map(celda).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    const mes = document.getElementById('filtro-mes').value;
    a.href = url;
    a.download = `movimientos-${mes || 'todos'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function configurarFormulario() {
    const form = document.getElementById('form-movimiento');
    const tipoSelect = document.getElementById('tipo');
    const catSelect = document.getElementById('grupo-categoria');
    const estadoSelect = document.getElementById('grupo-estado');
    const catLabel = document.getElementById('label-categoria');
    const estadoLabel = document.getElementById('label-estado');
    const finLabel = document.getElementById('label-finalidad');
    const finSelect = document.getElementById('grupo-finalidad');
    const fechaInput = document.getElementById('fecha');
    const btnGuardar = document.getElementById('btn-guardar');

    fechaInput.value = hoy();

    const actualizarCampos = () => {
        const llevaCategoria = ['gasto', 'compra_credito'].includes(tipoSelect.value);
        const esCompraCredito = tipoSelect.value === 'compra_credito';
        catLabel.style.display = llevaCategoria ? 'flex' : 'none';
        catSelect.disabled = !llevaCategoria;
        catSelect.required = llevaCategoria;
        estadoLabel.style.display = esCompraCredito ? 'flex' : 'none';
        estadoSelect.disabled = !esCompraCredito;
        const llevaFin = ['ingreso', 'gasto', 'compra_credito'].includes(tipoSelect.value);
        finLabel.style.display = llevaFin ? 'flex' : 'none';
        finSelect.disabled = !llevaFin;
    };
    tipoSelect.addEventListener('change', actualizarCampos);
    actualizarCampos();

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        data.monto = parseFloat(data.monto);
        btnGuardar.disabled = true;
        try {
            const response = await llamarServidor(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (response.ok) {
                mostrarMensaje("Movimiento registrado correctamente.", 'ok');
                form.reset();
                fechaInput.value = hoy();
                actualizarCampos();
                cargarDashboard();
            } else {
                const err = await response.json().catch(() => ({}));
                mostrarMensaje(err.error || "No se pudo registrar el movimiento.", 'error');
            }
        } catch (error) {
            mostrarMensaje("Error de conexión con el servidor.", 'error');
        } finally {
            btnGuardar.disabled = false;
        }
    });
}
