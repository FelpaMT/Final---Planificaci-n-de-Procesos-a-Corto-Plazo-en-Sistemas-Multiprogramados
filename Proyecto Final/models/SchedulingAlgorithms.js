(function () {
    const NS = (window.ProcSim = window.ProcSim || {});

    const SCHEDULING_ALGORITHMS = Object.freeze({
        FCFS: 'FCFS',
        SJF: 'SJF',
        SRTF: 'SRTF',
        RR: 'RR',
    });

    const ALGORITHM_META = Object.freeze({
        [SCHEDULING_ALGORITHMS.FCFS]: {
            id: 'FCFS',
            name: 'FCFS (First Come, First Served)',
            shortName: 'FCFS',
            preemptive: false,
            description: 'Cola FIFO no apropiativa. Ejecuta los procesos según su orden de llegada a la cola de listos.',
        },
        [SCHEDULING_ALGORITHMS.SJF]: {
            id: 'SJF',
            name: 'SJF (Shortest Job First)',
            shortName: 'SJF',
            preemptive: false,
            description: 'No apropiativo. Selecciona de la cola de listos el proceso con menor duración total de ráfaga (t).',
        },
        [SCHEDULING_ALGORITHMS.SRTF]: {
            id: 'SRTF',
            name: 'SRTF (Shortest Remaining Time First)',
            shortName: 'SRTF',
            preemptive: true,
            description: 'Apropiativo. Si llega o se desbloquea un proceso con menor tiempo restante que el activo, lo desaloja.',
        },
        [SCHEDULING_ALGORITHMS.RR]: {
            id: 'RR',
            name: 'RR (Round Robin)',
            shortName: 'Round Robin',
            preemptive: true,
            description: 'Apropiativo por quantum. Reparte el turno justo de CPU en intervalos de Q unidades.',
        },
    });

    NS.SCHEDULING_ALGORITHMS = SCHEDULING_ALGORITHMS;
    NS.ALGORITHM_META = ALGORITHM_META;
})();
