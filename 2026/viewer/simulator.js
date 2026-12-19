// State of a particle at the beginning of the simulation.

export const MOD_TURN   = 23;
export const MOD_ENERGY = 94905947;

// Initial state object, which contains only the y-coordinate (`y`),
// left-spin (`l`), right-spin (`r`) and energy (`e`) at the start of a run.
// The x-coordinate and direction are the same for all runs.
export const initialState = Object.freeze({y: 0, l: 1, r: 1, e: 0});

// Encodes a point on the grid as an integer.
export function encodePoint(grid, x, y) {
    return x + grid.width*y;
}

// Decodes an integer into a pair of grid coordinates, [x, y].
// This is the inverse of encodePoint() defined above.
export function decodePoint(grid, p) {
    return [p % grid.width, Math.floor(p / grid.width)];
}

// Traces the path of the light beam through the grid, starting from the given
// `startState` and returns an object with keys `finishState` and `turnsByStep`.
//
// `finishState` is the new state after the particle has exited the box on the
// right.
//
// 'turnsByStep' is an array where each element contains an array of turns taken
// before moving forward during that step. Each turn consists of a direction
// ('left' or 'right') and the object that was hit ('mirror', 'spinner', or
// 'edge'). For example, the array might contain entries like:
//
//  [], [['left', 'mirror'], [['right', 'edge'], ['right', 'edge']], ...
//
// ...indicating that on the first step the light beam moved through an empty
// cell, on the second step it hit a mirror and turned left, and on the third
// step it hit the edge of the box and turned right twice (which happens when
// the beam hits the top left corner).
//
// These turn descriptions can be used to reconstruct the path of the light beam
// and are used for visualization.
export function traceLight(grid, startState=initialState) {
    const {width, height, rows} = grid;
    let {y, l, r, e} = startState;
    let x = 0, dx = 1, dy = 0;
    const turnsByStep = [];
    let visited = new Set();
    while (x < width) {
        let turns = [];
        function turnLeft(what) {
            l = (l % MOD_TURN) + 1;
            [dx, dy] = [dy, -dx];
            turns.push(['left', what]);
        }
        function turnRight(what) {
            r = (r % MOD_TURN) + 1;
            [dx, dy] = [-dy, dx];
            turns.push(['right', what]);
        }

        // Check if we hit an object (only if this grid cell was not visited before):
        const oldSize = visited.size;
        visited.add(encodePoint(grid, x, y));
        if (oldSize < visited.size) {
            switch (rows[y][x]) {
                case '/':
                    // Hit mirror
                    if (dx) {
                        turnLeft('mirror');
                    } else {
                        turnRight('mirror');
                    }
                    break;
                case '\\':
                    // Hit mirror
                    if (dx) {
                        turnRight('mirror');
                    } else {
                        turnLeft('mirror');
                    }
                    break;
                case '+':
                    // Hit spinner
                    if (l < r) {
                        turnLeft('spinner');
                    } else if (l > r) {
                        turnRight('spinner');
                    }
                    break;
            }
        }

        // Check colision against the side of the box
        if (x + dx < 0) {
            // Hit left side of the box.
            if (y < height/2) {
                turnRight('edge');  // top half
            } else {
                turnLeft('edge');  // bottom half
            }
        }

        if (y + dy < 0) {
            // Hit top side of the box
            turnRight('edge');
        }
        if (y + dy >= height) {
            // Hit bottom side of the box
            turnLeft('edge');
        }
        x += dx;
        y += dy;
        turnsByStep.push(turns);
    }
    return {turnsByStep, finishState: {y, l, r, e: (e + l*r) % MOD_ENERGY}};
}

export class CycleFinder {
    constructor() {
        this.runs = [];
        this.seen = new Map();
    }

    get runCount() {
        return this.runs.length;
    }

    addState(state) {
        const nextRun = this.runs.length;
        this.runs.push(state);
        const {y, l, r} = state;
        const key = (y*MOD_TURN + l)*MOD_TURN + r;
        const prevRun = this.seen.get(key);
        this.seen.set(key, nextRun);
        if (prevRun == null) {
            // No cycle detected yet.
            return undefined;
        }
        // Cycle detected!
        const prevState = this.runs[prevRun];
        return {
            start: prevRun,
            length: nextRun - prevRun,
            energy: (state.e - prevState.e + MOD_ENERGY) % MOD_ENERGY,
        };
    }

    // Calculates the final state after `run` runs using the given cycle.
    calculateState(cycle, run) {
        let {start, length, energy} = cycle;
        start = BigInt(start);
        length = BigInt(length);
        energy = BigInt(energy);
        run = BigInt(run);
        const cycleCount = run < start ? 0n : (run - start) / length;
        const endState = this.runs[run - cycleCount * length];
        const e = Number((BigInt(endState.e) + cycleCount * energy) % BigInt(MOD_ENERGY));
        return {...endState, e};
    }
};


// Solves the Infi Advent of Code challenge by calculating the particle's energy
// after a given number of steps. This was used to validate the corectness of
// traceLight() defined above, and is not used directly by the viewer.
function solve(grid, runs) {
    const cycleFinder = new CycleFinder();
    let state = initialState;
    for (let run = 0; run < runs; ++run) {
        const cycle = cycleFinder.addState(state);
        if (cycle != null) {
            return cycleFinder.calculateState(cycle, runs).e;
        }
        state = traceLight(grid, state).finishState
    }
    return state.e;
}
/*
import { sampleInput } from "./sample-input.js";
import { parseGrid } from './parser.js';
console.log(solve(parseGrid(sampleInput), 10n**15n));
*/
