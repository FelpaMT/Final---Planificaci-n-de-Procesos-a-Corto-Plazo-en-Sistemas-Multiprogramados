(function () {
    class SchedulerPanel extends HTMLElement {
        connectedCallback() {
            this.render();
            this.bindEvents();
        }

        render() {
            this.innerHTML = `
                <section class="panel">
                    <h2>Configuración del planificador</h2>

                    <label for="presetSelect">Conjunto de procesos</label>
                    <select id="presetSelect">
                        <option value="taller-excel">Taller de clase (A–G, Planificación.xlsx)</option>
                        <option value="diapositivas-2-4">Ejemplo diapositivas (A–F, PDF 2.4)</option>
                        <option value="sin-bloqueos">Clásico sin bloqueos (P1–P5)</option>
                    </select>

                    <label>Algoritmo de planificación (corto plazo)</label>
                    <div class="radiogroup" data-role="algo-radios">
                        <label><input type="radio" name="algorithm" value="FCFS" checked> FCFS — First Come, First Served</label>
                        <label><input type="radio" name="algorithm" value="SJF"> SJF — Shortest Job First</label>
                        <label><input type="radio" name="algorithm" value="SRTF"> SRTF — Shortest Remaining Time First</label>
                        <label><input type="radio" name="algorithm" value="RR"> RR — Round Robin (turno justo)</label>
                    </div>

                    <div data-role="rr-controls" hidden>
                        <label for="quantumInput">Quantum (Q en unidades de tiempo)</label>
                        <div class="quantum-row">
                            <input type="number" id="quantumInput" value="3" min="1" max="50">
                            <button type="button" class="q-chip" data-q="2">Q=2</button>
                            <button type="button" class="q-chip" data-q="3">Q=3</button>
                            <button type="button" class="q-chip" data-q="4">Q=4</button>
                        </div>
                        <p class="note">En Round Robin, cada proceso recibe como máximo <strong>Q</strong> unidades continuas de CPU antes de volver al final de la cola de listos.</p>
                    </div>

                    <div class="checkrow">
                        <input type="checkbox" id="dispatcherToggle">
                        <label for="dispatcherToggle" style="margin:0;">Simular costo del despachador (1 u.t. por cambio)</label>
                    </div>
                    <p class="note" data-role="algo-desc">Cola FIFO no apropiativa. Ejecuta los procesos según su orden de llegada a la cola de listos.</p>

                    <div class="btnrow">
                        <button type="button" class="primary" data-action="run-all">Ejecutar completo</button>
                        <button type="button" data-action="step">Paso (+1)</button>
                    </div>
                    <div class="btnrow">
                        <button type="button" data-action="play-pause">Reproducir</button>
                        <button type="button" data-action="reset">Reiniciar</button>
                    </div>
                </section>
            `;
        }

        bindEvents() {
            this.querySelector('#presetSelect').addEventListener('change', (e) => {
                this.emit('preset-change', {presetId: e.target.value});
            });

            this.querySelectorAll('input[name="algorithm"]').forEach((radio) => {
                radio.addEventListener('change', (e) => {
                    this.updateAlgorithmControls(e.target.value);
                    this.emit('algorithm-change', {algorithm: e.target.value});
                });
            });

            const qInput = this.querySelector('#quantumInput');
            qInput.addEventListener('input', () => {
                const raw = qInput.value.trim();
                if (!raw) return;
                const q = Number(raw);
                if (Number.isInteger(q) && q >= 1 && q <= 50) {
                    this.emit('quantum-change', {quantum: q});
                }
            });
            qInput.addEventListener('change', () => {
                const q = Math.max(1, Math.min(50, Math.floor(Number(qInput.value)) || 3));
                qInput.value = q;
                this.emit('quantum-change', {quantum: q});
            });

            this.querySelectorAll('[data-q]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const q = parseInt(btn.dataset.q, 10);
                    qInput.value = q;
                    this.emit('quantum-change', {quantum: q});
                });
            });

            this.querySelector('#dispatcherToggle').addEventListener('change', (e) => {
                this.emit('dispatcher-change', {dispatcherCost: e.target.checked ? 1 : 0});
            });

            this.querySelector('[data-action="run-all"]').addEventListener('click', () => this.emit('sim-run-all'));
            this.querySelector('[data-action="step"]').addEventListener('click', () => this.emit('sim-step'));
            this.querySelector('[data-action="play-pause"]').addEventListener('click', () => this.emit('sim-toggle-play'));
            this.querySelector('[data-action="reset"]').addEventListener('click', () => this.emit('sim-reset'));
        }

        updateAlgorithmControls(algorithm) {
            const meta = window.ProcSim.ALGORITHM_META[algorithm];
            this.querySelector('[data-role="rr-controls"]').hidden = algorithm !== 'RR';
            if (meta) {
                this.querySelector('[data-role="algo-desc"]').textContent = meta.description;
            }
        }

        setState({algorithm, quantum, dispatcherCost, playing, finished}) {
            const radio = this.querySelector(`input[name="algorithm"][value="${algorithm}"]`);
            if (radio) radio.checked = true;
            this.updateAlgorithmControls(algorithm);

            const qInput = this.querySelector('#quantumInput');
            if (qInput && Number(qInput.value) !== quantum) qInput.value = quantum;

            const disp = this.querySelector('#dispatcherToggle');
            if (disp) disp.checked = dispatcherCost > 0;

            const playBtn = this.querySelector('[data-action="play-pause"]');
            const stepBtn = this.querySelector('[data-action="step"]');
            const runBtn = this.querySelector('[data-action="run-all"]');
            if (playBtn) {
                playBtn.textContent = playing ? 'Pausar' : 'Reproducir';
                playBtn.disabled = finished;
            }
            if (stepBtn) stepBtn.disabled = finished || playing;
            if (runBtn) runBtn.disabled = finished;
        }

        emit(name, detail = {}) {
            this.dispatchEvent(new CustomEvent(name, {detail, bubbles: true}));
        }
    }

    customElements.define('scheduler-panel', SchedulerPanel);
})();
