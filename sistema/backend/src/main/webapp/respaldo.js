// Respaldo de los datos que se guardan en el navegador (costos e inventario)
(function () {
    const claves = () => Object.keys(localStorage).filter(k => k.startsWith('folatokfe_'));
    const sec = document.createElement('section');
    sec.className = 'form-section';
    sec.innerHTML = '<h2>Respaldo de datos</h2><p class="nota">Los costos y el inventario se guardan en este navegador. Descarga un respaldo para no perderlos o para pasarlos a otro equipo o navegador.</p>' +
        '<div class="toolbar" style="margin:0"><button type="button" id="rs-bajar" class="btn-sec">Descargar respaldo</button>' +
        '<button type="button" id="rs-subir" class="btn-sec">Restaurar respaldo</button><input type="file" id="rs-file" accept=".json" hidden></div>';
    (document.querySelector('.container') || document.body).append(sec);

    document.getElementById('rs-bajar').addEventListener('click', () => {
        const datos = {};
        claves().forEach(k => { datos[k] = localStorage.getItem(k); });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }));
        a.download = `folatokfe-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
    });

    const f = document.getElementById('rs-file');
    document.getElementById('rs-subir').addEventListener('click', () => f.click());
    f.addEventListener('change', async () => {
        try {
            const datos = JSON.parse(await f.files[0].text());
            const ks = Object.keys(datos).filter(k => k.startsWith('folatokfe_') && typeof datos[k] === 'string');
            if (!ks.length) throw new Error('vacio');
            if (!confirm(`Se reemplazarán ${ks.length} grupo(s) de datos de esta página. ¿Continuar?`)) { f.value = ''; return; }
            ks.forEach(k => localStorage.setItem(k, datos[k]));
            location.reload();
        } catch (e) {
            alert('El archivo no es un respaldo válido de Folatokfe.');
            f.value = '';
        }
    });
})();
