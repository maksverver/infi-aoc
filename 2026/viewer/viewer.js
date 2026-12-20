import { Visualization, calculateLightPath } from './visualization.js';
import { parseGrid } from './parser.js';
import { sampleInput } from './sample-input.js';
import { CycleFinder, initialState, traceLight } from './simulator.js';

function isSolutionRun(n) {
    n = BigInt(n);
    return n === 10n || n === 10n**15n;
}

class Viewer {
    constructor() {
        this.runLogElem = document.getElementById('run-log');
        this.svgContainerElem = document.getElementById('svg-container');
        this.visualization = new Visualization(this.svgContainerElem);
        this.solutionDiv = document.getElementById('solution-div');
        this.solvedRunsElem = document.getElementById('solved-runs');
        this.animationSpeed = 1;
        this.animationLength = 0;
        this.timeOut = 0;
        this.grid = null;
        this.solved = false;
        this.lastState = initialState;
        this.cycleFinder = new CycleFinder();
    }

    loadInput(text) {
        try {
            this.grid = parseGrid(text);
        } catch (e) {
            console.error('Failed to parse input grid', e);
            alert(`Failed to parse input grid: ${e.message}`);
            return;
        }
        this.restartVisualization();
    }

    setAnimationSpeed(value) {
        if (!Number.isInteger(value) || value < 1) {
            throw new Error('Invalid animation speed');
        }
        this.animationSpeed = value;
        // Restart current animation (if any):
        if (this.timeOut != 0) {
            this._animateNextRun();
        }
    }

    _resetRuns() {
        this.solved = false;
        this.lastState = initialState;
        this.cycleFinder = new CycleFinder();
        this.runLogElem.replaceChildren();
        this.solutionDiv.style.display = 'none';
        this.solvedRunsElem.replaceChildren();
    }

    _revealSolution(cycle) {
        if (this.solved) return;
        this.solved = true;
        this.solutionDiv.style.display = 'block';
        for (let run of [10, 1000, 10**9, 10n**15n]) {
            const {y, l, r, e} = this.cycleFinder.calculateState(cycle, run);
            const tr = document.createElement('tr');
            for (const value of [run, y, l, r, e]) {
                const td = document.createElement('td');
                tr.appendChild(td);
                td.textContent = value;
            }
            if (isSolutionRun(run)) tr.classList.add('solution');
            this.solvedRunsElem.appendChild(tr);
        }
        document.getElementById('solution-prev-run').textContent = cycle.start;
        document.getElementById('solution-next-run').textContent = cycle.start + cycle.length;
        document.getElementById('solution-cycle-length').textContent = cycle.length;
        document.getElementById('solution-cycle-energy').textContent = cycle.energy;
    }

    _addRun(finishState) {
        const run = this.cycleFinder.runCount;
        const cycle = this.cycleFinder.addState(finishState);
        this.lastState = finishState;

        // Append row to run log table.
        const {y, l, r, e} = finishState;
        const values = [run, y, l, r, e];
        if (cycle != null) {
            values.push(run - cycle.length);
        }
        const tr = document.createElement('tr');
        for (const value of values) {
            const td = document.createElement('td');
            tr.appendChild(td);
            td.textContent = value;
        }
        if (isSolutionRun(run)) {
            tr.classList.add('solution');
        }
        this.runLogElem.appendChild(tr);

        // Also reveal solution if cycle was found:
        if (cycle != null) {
            this._revealSolution(cycle);
        }
    }

    _replaceTimeout(callback, millis) {
        if (this.timeOut != 0) {
            clearTimeout(this.timeOut);
        }
        this.timeOut = callback == null ? 0 : setTimeout(callback, millis);
    }

    // (Re)starts the animation based on the last state.
    //
    // `startPos` is a number between 0 and 1 that indicates where to start
    // animating (e.g. startPos=0.9 would show only the last 10% of the
    // animation). By default, it preserves the current position.
    _animateNextRun(startPos=undefined) {
        if (startPos == null) {
            startPos = this.animationLength > 0 ?
                this.visualization.getCurrentTimeMillis() / this.animationLength : 0;
        }
        if (startPos < 0) startPos = 0;
        if (startPos > 1) startPos = 1;

        const {finishState, turnsByStep} = traceLight(this.grid, this.lastState);
        const lightPath = calculateLightPath(this.grid, this.lastState, turnsByStep, this.animationSpeed);

        this.visualization.renderLight(lightPath);
        this.visualization.setCurrentTimeMillis(lightPath.endTime * startPos);

        this.animationLength = lightPath.endTime;
        this._replaceTimeout(() => {
            this._addRun(finishState);
            this._animateNextRun(0);
        }, lightPath.endTime * (1 - startPos));
    }

    restartVisualization() {
        if (this.grid == null) {
            throw new Error('Cannot start visualization when input is not loaded yet!');
        }
        this.visualization.setGrid(this.grid);
        this._resetRuns();
        this._addRun(initialState);
        this._animateNextRun(0);
    }
};

function createViewer() {
    const viewer = new Viewer();

    // Connect animation speed radio buttons
    function handleAnimationSpeedChanged(event) {
        if (event.target.checked) {
            viewer.setAnimationSpeed(parseInt(event.target.value));
        }
    }
    for (const node of document.querySelectorAll('input[name="animation-speed"]')) {
        node.addEventListener('change', handleAnimationSpeedChanged);
        if (node.checked) {
            viewer.setAnimationSpeed(parseInt(node.value));
        }
    }

    // Connect restart button
    document.getElementById('restart-button').addEventListener('click', () => {
        viewer.restartVisualization();
    });

    // Connect file input
    document.getElementById('file-input').addEventListener('change', (event) => {
        const reader = new FileReader();
        reader.addEventListener('load', (event) => {
            viewer.loadInput(event.target.result);
        });
        reader.readAsText(event.target.files[0]);
    });

    return viewer;
}

const viewer = createViewer();
viewer.loadInput(sampleInput);
