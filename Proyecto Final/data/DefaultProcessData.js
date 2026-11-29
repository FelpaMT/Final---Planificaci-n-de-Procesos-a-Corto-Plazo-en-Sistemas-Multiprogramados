(function () {
    const NS = (window.ProcSim = window.ProcSim || {});
    const {ProcessSpec, SystemProcess} = NS;

    const PRESET_DATASETS = Object.freeze({
        'taller-excel': {
            id: 'taller-excel',
            label: 'Taller de clase (A–G, Planificación.xlsx)',
            description: '7 aplicaciones reales con múltiples bloqueos de E/S tomadas de Planificación.xlsx.',
            processes: [
                {id: 'A', name: 'Chrome', arrival: 6, burst: 15, blocks: [{atExecuted: 3, duration: 3}, {atExecuted: 10, duration: 2}]},
                {id: 'B', name: 'Calendario', arrival: 7, burst: 5, blocks: [{atExecuted: 1, duration: 6}, {atExecuted: 3, duration: 1}]},
                {id: 'C', name: 'Discord', arrival: 4, burst: 17, blocks: [{atExecuted: 1, duration: 5}, {atExecuted: 10, duration: 10}, {atExecuted: 15, duration: 3}]},
                {id: 'D', name: 'Photoshop', arrival: 5, burst: 8, blocks: [{atExecuted: 3, duration: 7}, {atExecuted: 5, duration: 4}]},
                {id: 'E', name: 'VS Code', arrival: 2, burst: 11, blocks: [{atExecuted: 4, duration: 5}, {atExecuted: 10, duration: 1}]},
                {id: 'F', name: 'Kaspersky', arrival: 1, burst: 20, blocks: [{atExecuted: 5, duration: 10}, {atExecuted: 10, duration: 7}, {atExecuted: 15, duration: 3}]},
                {id: 'G', name: 'Word', arrival: 3, burst: 9, blocks: [{atExecuted: 5, duration: 15}]},
            ],
        },
        'diapositivas-2-4': {
            id: 'diapositivas-2-4',
            label: 'Ejemplo diapositivas (A–F, PDF 2.4)',
            description: '6 procesos de las diapositivas de algoritmos de planificación (FCFS, SJF, SRTF, RR).',
            processes: [
                {id: 'A', name: 'Proceso A', arrival: 0, burst: 6, blocks: [{atExecuted: 3, duration: 2}]},
                {id: 'B', name: 'Proceso B', arrival: 1, burst: 8, blocks: [{atExecuted: 1, duration: 3}]},
                {id: 'C', name: 'Proceso C', arrival: 2, burst: 7, blocks: [{atExecuted: 5, duration: 1}]},
                {id: 'D', name: 'Proceso D', arrival: 4, burst: 3, blocks: []},
                {id: 'E', name: 'Proceso E', arrival: 6, burst: 9, blocks: [{atExecuted: 2, duration: 4}]},
                {id: 'F', name: 'Proceso F', arrival: 6, burst: 2, blocks: []},
            ],
        },
        'sin-bloqueos': {
            id: 'sin-bloqueos',
            label: 'Clásico sin bloqueos (P1–P5)',
            description: 'Carga mixta sin E/S para observar efecto convoy (FCFS) vs. turno justo (RR).',
            processes: [
                {id: 'P1', name: 'Compilador', arrival: 0, burst: 10, blocks: []},
                {id: 'P2', name: 'Editor', arrival: 1, burst: 3, blocks: []},
                {id: 'P3', name: 'Terminal', arrival: 2, burst: 2, blocks: []},
                {id: 'P4', name: 'Analizador', arrival: 3, burst: 7, blocks: []},
                {id: 'P5', name: 'Monitor', arrival: 4, burst: 4, blocks: []},
            ],
        },
    });

    function createPresetProcesses(presetId = 'taller-excel') {
        const preset = PRESET_DATASETS[presetId] || PRESET_DATASETS['taller-excel'];
        return preset.processes.map((def) => new ProcessSpec(def));
    }

    function createSystemProcess() {
        return new SystemProcess();
    }

    NS.PRESET_DATASETS = PRESET_DATASETS;
    NS.createPresetProcesses = createPresetProcesses;
    NS.createSystemProcess = createSystemProcess;
})();
