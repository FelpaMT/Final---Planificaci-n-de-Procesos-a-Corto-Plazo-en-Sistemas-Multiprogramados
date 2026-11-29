(function () {
    const NS = (window.ProcSim = window.ProcSim || {});

    class ProcessSpec {
        /**
         * @param {Object} params
         * @param {string} params.id
         * @param {string} params.name
         * @param {number} params.arrival - Instante de llegada Ii (>= 0)
         * @param {number} params.burst - Tiempo total de CPU t (> 0)
         * @param {Array<{atExecuted: number, duration: number}>} [params.blocks]
         */
        constructor({id, name, arrival, burst, blocks = []}) {
            if (!id || typeof id !== 'string') {
                throw new Error('El proceso requiere un ID válido');
            }
            if (!Number.isInteger(arrival) || arrival < 0) {
                throw new Error(`Instante de llegada inválido para ${id}: ${arrival}`);
            }
            if (!Number.isInteger(burst) || burst <= 0) {
                throw new Error(`Tiempo de ejecución inválido para ${id}: ${burst}`);
            }

            const normalizedBlocks = blocks
                .map((b) => ({
                    atExecuted: Number(b.atExecuted),
                    duration: Number(b.duration),
                }))
                .filter((b) => Number.isFinite(b.atExecuted) && Number.isFinite(b.duration) && b.duration > 0)
                .sort((a, b) => a.atExecuted - b.atExecuted);

            for (const block of normalizedBlocks) {
                if (!Number.isInteger(block.atExecuted) || block.atExecuted <= 0 || block.atExecuted >= burst) {
                    throw new Error(
                        `Bloqueo inválido en ${id}: el instante de ejecución (${block.atExecuted}) debe estar entre 1 y ${burst - 1}`
                    );
                }
                if (!Number.isInteger(block.duration) || block.duration <= 0) {
                    throw new Error(`Duración de bloqueo inválida en ${id}: ${block.duration}`);
                }
            }

            const seenAt = new Set();
            for (const block of normalizedBlocks) {
                if (seenAt.has(block.atExecuted)) {
                    throw new Error(`Bloqueo duplicado en ${id} al completar ${block.atExecuted} unidades`);
                }
                seenAt.add(block.atExecuted);
            }

            this.id = id.trim();
            this.name = (name || id).trim();
            this.arrival = arrival;
            this.burst = burst;
            this.blocks = normalizedBlocks;
        }

        totalBlockDuration() {
            return this.blocks.reduce((sum, b) => sum + b.duration, 0);
        }

        clone(overrides = {}) {
            return new ProcessSpec({
                id: overrides.id ?? this.id,
                name: overrides.name ?? this.name,
                arrival: overrides.arrival ?? this.arrival,
                burst: overrides.burst ?? this.burst,
                blocks: overrides.blocks ?? this.blocks.map((b) => ({...b})),
            });
        }
    }

    NS.ProcessSpec = ProcessSpec;
})();
