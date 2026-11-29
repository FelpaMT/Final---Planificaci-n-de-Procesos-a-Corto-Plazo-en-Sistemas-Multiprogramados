(function () {
    const isNode = typeof window === 'undefined';
    if (isNode) {
        global.window = global;
        require('../utils/colors.js');
        require('../utils/format.js');
        require('../models/Transitions.js');
        require('../models/ProcessTransitions.js');
        require('../models/SchedulingAlgorithms.js');
        require('../models/ProcessSpec.js');
        require('../models/SchedulerEngine.js');
        require('../data/DefaultProcessData.js');
    }

    const NS = window.ProcSim;
    const {SCHEDULING_ALGORITHMS, ProcessSpec, SystemProcess, SchedulerEngine, createPresetProcesses, createSystemProcess} = NS;

    function assert(condition, message) {
        if (!condition) throw new Error(`FALLO: ${message}`);
    }

    function assertClose(actual, expected, message, eps = 1e-6) {
        if (Math.abs(actual - expected) > eps) {
            throw new Error(`FALLO: ${message} (esperado ${expected}, recibido ${actual})`);
        }
    }

    function assertInvariants(report) {
        assert(report.finished, `la simulación ${report.algorithm} debe terminar`);
        assert(
            report.processCpuTicks + report.dispatcherTicks + report.idleTicks === report.totalTicks,
            `${report.algorithm}: CPU + despachador + inactiva debe igualar tiempo encendido`
        );
        for (const row of report.rows) {
            assert(row.executed === row.burst, `${row.id}: ejecutado (${row.executed}) == t (${row.burst})`);
            assert(row.turnaround === row.finishTick - row.arrival, `${row.id}: T = If - Ii`);
            assert(row.lostTime === row.turnaround - row.burst, `${row.id}: T. Perdido = T - t`);
            assert(row.waitTime + row.blockedTime === row.lostTime, `${row.id}: Espera + Bloqueo == T. Perdido`);
            assertClose(row.penalty, row.turnaround / row.burst, `${row.id}: Ip = T / t`);
            assert(row.responseTime >= 0, `${row.id}: Tr >= 0`);
        }
    }

    function runSchedulerTests() {
        // 1. Caso clásico sin bloqueos: verificar valores exactos en FCFS, SJF, SRTF, RR
        const classic = [
            new ProcessSpec({id: 'P1', name: 'P1', arrival: 0, burst: 8}),
            new ProcessSpec({id: 'P2', name: 'P2', arrival: 1, burst: 4}),
            new ProcessSpec({id: 'P3', name: 'P3', arrival: 2, burst: 9}),
            new ProcessSpec({id: 'P4', name: 'P4', arrival: 3, burst: 5}),
        ];

        // FCFS: P1(0..8), P2(8..12), P3(12..21), P4(21..26)
        const fcfs = new SchedulerEngine({processes: classic, algorithm: SCHEDULING_ALGORITHMS.FCFS}).runToCompletion();
        assertInvariants(fcfs);
        assert(fcfs.totalTicks === 26, 'FCFS clásico debe terminar en 26');
        assert(fcfs.rows[0].finishTick === 8 && fcfs.rows[0].turnaround === 8 && fcfs.rows[0].waitTime === 0, 'FCFS P1');
        assert(fcfs.rows[1].finishTick === 12 && fcfs.rows[1].turnaround === 11 && fcfs.rows[1].waitTime === 7, 'FCFS P2');
        assert(fcfs.rows[2].finishTick === 21 && fcfs.rows[2].turnaround === 19 && fcfs.rows[2].waitTime === 10, 'FCFS P3');
        assert(fcfs.rows[3].finishTick === 26 && fcfs.rows[3].turnaround === 23 && fcfs.rows[3].waitTime === 18, 'FCFS P4');
        assert(fcfs.rows[1].responseTime === 7, 'FCFS P2 Tr = 7');

        // SJF: P1(0..8), P2(8..12), P4(12..17), P3(17..26)
        const sjf = new SchedulerEngine({processes: classic, algorithm: SCHEDULING_ALGORITHMS.SJF}).runToCompletion();
        assertInvariants(sjf);
        assert(sjf.rows[3].finishTick === 17 && sjf.rows[3].waitTime === 9, 'SJF P4');
        assert(sjf.rows[2].finishTick === 26 && sjf.rows[2].waitTime === 15, 'SJF P3');

        // SRTF: P1[0,1), P2[1,5) termina en 5, P4[5,10) termina en 10, P1[10,17) termina en 17, P3[17,26) termina en 26
        const srtf = new SchedulerEngine({processes: classic, algorithm: SCHEDULING_ALGORITHMS.SRTF}).runToCompletion();
        assertInvariants(srtf);
        assert(srtf.rows[1].finishTick === 5 && srtf.rows[1].waitTime === 0 && srtf.rows[1].responseTime === 0, 'SRTF P2');
        assert(srtf.rows[3].finishTick === 10 && srtf.rows[3].waitTime === 2, 'SRTF P4');
        assert(srtf.rows[0].finishTick === 17 && srtf.rows[0].waitTime === 9, 'SRTF P1');
        assert(srtf.rows[2].finishTick === 26 && srtf.rows[2].waitTime === 15, 'SRTF P3');

        // RR (Q=2) sin despachador
        const rr2 = new SchedulerEngine({processes: classic, algorithm: SCHEDULING_ALGORITHMS.RR, quantum: 2}).runToCompletion();
        assertInvariants(rr2);
        assert(rr2.totalTicks === 26, 'RR Q=2 sin despachador debe terminar en 26');
        assert(rr2.averages.responseTime < fcfs.averages.responseTime, 'RR debe mejorar el tiempo de respuesta promedio frente a FCFS');

        // 2. Taller con múltiples bloqueos (Planificación.xlsx) en los 4 algoritmos + con despachador
        const taller = createPresetProcesses('taller-excel');
        for (const algo of Object.values(SCHEDULING_ALGORITHMS)) {
            const r0 = new SchedulerEngine({processes: taller, algorithm: algo, quantum: 3, dispatcherCost: 0}).runToCompletion();
            assertInvariants(r0);
            const r1 = new SchedulerEngine({processes: taller, algorithm: algo, quantum: 3, dispatcherCost: 1}).runToCompletion();
            assertInvariants(r1);
            assert(r1.dispatcherTicks > 0, `${algo} con costo de despachador debe registrar ticks de PL`);
        }

        // 3. Validaciones de entrada en ProcessSpec
        let invalidBlock = false;
        try {
            new ProcessSpec({id: 'X', name: 'Bad', arrival: 0, burst: 5, blocks: [{atExecuted: 5, duration: 2}]});
        } catch (_err) {
            invalidBlock = true;
        }
        assert(invalidBlock, 'un bloqueo igual o mayor al burst debe rechazarse');

        let invalidFloat = false;
        try {
            new ProcessSpec({id: 'Y', name: 'Float', arrival: 1.5, burst: 4});
        } catch (_err) {
            invalidFloat = true;
        }
        assert(invalidFloat, 'una llegada decimal debe rechazarse');

        // 4. Verificación contra SJF de Planificación.xlsx (taller-excel) y diapositivas 2.4
        const sjfTaller = new SchedulerEngine({processes: taller, algorithm: SCHEDULING_ALGORITHMS.SJF}).runToCompletion();
        assertInvariants(sjfTaller);
        assert(sjfTaller.totalTicks === 86 && sjfTaller.idleTicks === 1, 'SJF taller-excel debe coincidir con Planificación.xlsx (86 ticks, 1 idle)');
        assertClose(sjfTaller.averages.turnaround, 49.57142857, 'SJF taller-excel promedio retorno', 1e-4);
        assertClose(sjfTaller.averages.waitTime, 25.71428571, 'SJF taller-excel promedio espera', 1e-4);
        assertClose(sjfTaller.averages.lostTime, 37.42857143, 'SJF taller-excel promedio tiempo perdido', 1e-4);

        const sjfSlides = new SchedulerEngine({
            processes: createPresetProcesses('diapositivas-2-4'),
            algorithm: SCHEDULING_ALGORITHMS.SJF,
        }).runToCompletion();
        assertInvariants(sjfSlides);
        assert(sjfSlides.totalTicks === 36 && sjfSlides.idleTicks === 1, 'SJF diapositivas 2.4 debe durar 36 ticks con 1 idle');
        assertClose(sjfSlides.averages.turnaround, 17.1666667, 'SJF diapositivas promedio retorno', 1e-4);

        // 5. Hueco inactivo + despachador (cuando el primer proceso llega en t > 0)
        const delayed = [
            new ProcessSpec({id: 'D1', name: 'Tardío', arrival: 2, burst: 3}),
        ];
        const rrDelayed = new SchedulerEngine({processes: delayed, algorithm: SCHEDULING_ALGORITHMS.RR, quantum: 2, dispatcherCost: 1}).runToCompletion();
        assertInvariants(rrDelayed);
        assert(rrDelayed.idleTicks === 2 && rrDelayed.dispatcherTicks === 1 && rrDelayed.totalTicks === 6, 'proceso que llega en t=2 con disp=1 debe tener 2 idle + 1 disp + 3 exec = 6');

        // 6. Comparativa automática
        const comparisons = SchedulerEngine.compareAll({processes: taller, quantum: 4, dispatcherCost: 0});
        assert(comparisons.length === 4, 'compareAll debe devolver 4 algoritmos');
        comparisons.forEach(assertInvariants);

        // 7. Múltiples instancias de un mismo proceso
        const base = new ProcessSpec({
            id: 'A',
            name: 'Chrome',
            arrival: 1,
            burst: 5,
            blocks: [{atExecuted: 2, duration: 2}],
        });
        const list = [base];
        const inst2 = ProcessSpec.createInstance(base, list);
        list.push(inst2);
        const inst3 = ProcessSpec.createInstance(inst2, list);
        list.push(inst3);
        assert(inst2.id === 'A-2' && inst2.baseId === 'A', 'primera clonación debe generar A-2 con baseId A');
        assert(inst3.id === 'A-3' && inst3.baseId === 'A', 'clonar desde A-2 debe generar A-3 conservando baseId A');
        assert(inst2.name === base.name && inst2.arrival === base.arrival && inst2.burst === base.burst, 'instancia debe heredar datos del proceso origen');

        // Si se elimina A-2, la siguiente instancia no debe colisionar con A-3
        const filtered = [base, inst3];
        const inst4 = ProcessSpec.createInstance(base, filtered);
        assert(inst4.id === 'A-4', 'si A-2 fue eliminada y existe A-3, la nueva instancia debe ser A-4');

        // Simular todas las políticas con múltiples instancias activas
        for (const algo of Object.values(SCHEDULING_ALGORITHMS)) {
            const multiReport = new SchedulerEngine({processes: list, algorithm: algo, quantum: 2}).runToCompletion();
            assertInvariants(multiReport);
            assert(multiReport.rows.length === 3, `${algo}: debe planificar las 3 instancias`);
        }

        // 8. Sistema Operativo (permanente desde t = 0, no se clona ni compite como proceso de usuario)
        const so = createSystemProcess();
        assert(so instanceof SystemProcess && so.id === 'SO' && so.isSystem() && !so.isApplication(), 'createSystemProcess debe devolver SystemProcess');
        assert(so.arrival === 0, 'el Sistema Operativo está presente desde t=0');

        let soCloneFailed = false;
        try {
            ProcessSpec.createInstance(so, [so, ...list]);
        } catch (_err) {
            soCloneFailed = true;
        }
        assert(soCloneFailed, 'no debe permitirse clonar el Sistema Operativo');

        const withSoReport = new SchedulerEngine({
            processes: [so, ...classic],
            algorithm: SCHEDULING_ALGORITHMS.FCFS,
        }).runToCompletion();
        assertInvariants(withSoReport);
        assert(withSoReport.rows.length === 4 && withSoReport.totalTicks === 26, 'el SO no debe distorsionar la cola ni las métricas de los procesos de usuario');

        console.log('OK: todas las pruebas del simulador de planificación pasaron');
    }

    NS.runSchedulerTests = runSchedulerTests;

    if (isNode && require.main === module) {
        runSchedulerTests();
    }
})();
