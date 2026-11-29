(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {colorForIndex, ProcessSpec} = NS;

    class ProcessList extends HTMLElement {
        ensureDOM() {
            if (this.querySelector('[data-role="list"]')) return;

            this.innerHTML = `
                <section class="panel">
                    <h2>Procesos en cola</h2>
                    <div data-role="list"></div>

                    <div class="add-form">
                        <h3>+ Agregar proceso</h3>
                        <div class="form-grid-2">
                            <div>
                                <label for="procId">ID</label>
                                <input type="text" id="procId" placeholder="Ej. H" maxlength="6">
                            </div>
                            <div>
                                <label for="procName">Nombre</label>
                                <input type="text" id="procName" placeholder="Ej. Navegador" maxlength="24">
                            </div>
                        </div>
                        <div class="form-grid-2">
                            <div>
                                <label for="procArrival">Llegada (Ii)</label>
                                <input type="number" id="procArrival" min="0" value="0">
                            </div>
                            <div>
                                <label for="procBurst">Ejecución (t)</label>
                                <input type="number" id="procBurst" min="1" value="6">
                            </div>
                        </div>
                        <div>
                            <label for="procBlocks">Bloqueos E/S opcionales (inicio:duración, separados por coma)</label>
                            <input type="text" id="procBlocks" placeholder="Ej. 2:3, 4:2">
                        </div>
                        <p class="form-error" data-role="form-error" hidden></p>
                        <div class="btnrow">
                            <button type="button" class="primary" data-action="add-proc" style="width:100%;">Agregar proceso</button>
                        </div>
                    </div>
                </section>
            `;

            this.bindForm();
        }

        connectedCallback() {
            this.ensureDOM();
            if (this._items) this.render();
        }

        parseBlocks(raw) {
            const trimmed = raw.trim();
            if (!trimmed) return [];
            return trimmed.split(',').map((token) => {
                const parts = token.trim().split(':');
                if (parts.length !== 2) {
                    throw new Error(`Formato de bloqueo inválido "${token.trim()}". Usa inicio:duración (ej. 3:2).`);
                }
                const atExecuted = Number(parts[0].trim());
                const duration = Number(parts[1].trim());
                if (!Number.isInteger(atExecuted) || !Number.isInteger(duration)) {
                    throw new Error(`Los valores de bloqueo "${token.trim()}" deben ser enteros.`);
                }
                return {atExecuted, duration};
            });
        }

        bindForm() {
            this.querySelector('[data-action="add-proc"]').addEventListener('click', () => {
                const errEl = this.querySelector('[data-role="form-error"]');
                errEl.hidden = true;

                try {
                    const idInput = this.querySelector('#procId');
                    const nameInput = this.querySelector('#procName');
                    const arrivalInput = this.querySelector('#procArrival');
                    const burstInput = this.querySelector('#procBurst');
                    const blocksInput = this.querySelector('#procBlocks');

                    const existingIds = new Set((this._items || []).map((item) => item.spec.id));
                    let id = idInput.value.trim();
                    if (!id) {
                        let idx = (this._items ? this._items.length : 0) + 1;
                        while (existingIds.has(`P${idx}`)) idx += 1;
                        id = `P${idx}`;
                    } else if (id.toUpperCase() === 'SO') {
                        throw new Error('El identificador "SO" está reservado para el Sistema Operativo.');
                    } else if (existingIds.has(id)) {
                        throw new Error(`Ya existe un proceso con ID "${id}".`);
                    }

                    const arrivalRaw = arrivalInput.value.trim();
                    const burstRaw = burstInput.value.trim();
                    const arrival = arrivalRaw === '' ? NaN : Number(arrivalRaw);
                    const burst = burstRaw === '' ? NaN : Number(burstRaw);
                    const blocks = this.parseBlocks(blocksInput.value);
                    const spec = new ProcessSpec({
                        id,
                        name: nameInput.value.trim() || `Proceso ${id}`,
                        arrival,
                        burst,
                        blocks,
                    });

                    this.dispatchEvent(new CustomEvent('process-add', {
                        detail: {spec},
                        bubbles: true,
                    }));

                    idInput.value = '';
                    nameInput.value = '';
                    blocksInput.value = '';
                } catch (err) {
                    errEl.textContent = err.message;
                    errEl.hidden = false;
                }
            });
        }

        set data(payload) {
            if (Array.isArray(payload)) {
                this._systemProcess = null;
                this._items = payload;
            } else {
                this._systemProcess = payload?.systemProcess || null;
                this._items = payload?.items || [];
            }
            this.ensureDOM();
            this.render();
        }

        render() {
            const container = this.querySelector('[data-role="list"]');
            if (!container || !this._items) return;
            container.innerHTML = '';

            if (this._systemProcess) {
                const sysCard = document.createElement('process-card');
                sysCard.data = {spec: this._systemProcess, runtime: null, color: 'var(--dispatcher)', index: -1};
                container.appendChild(sysCard);
            }

            this._items.forEach(({spec, runtime}, i) => {
                const card = document.createElement('process-card');
                card.data = {spec, runtime, color: colorForIndex(i), index: i};
                container.appendChild(card);
            });
        }
    }

    customElements.define('process-list', ProcessList);
})();
