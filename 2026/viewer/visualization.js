import { MOD_TURN, encodePoint } from './simulator.js';

const namespaceSVG = "http://www.w3.org/2000/svg";

const speedOfLight = 2 / 1000;  // grid cells per millisecond
const fadeOutTime = 250;  // milliseconds

// These are here to animate the fade-out (I'd rather define the colors in CSS
// but SVG animation doesn't support CSS variables).
const mirrorColor = '#3af';
const spinnerColor = '#a0f';
const fadedOutColor = '#ddd';

function createSvgElement(tag, attrs) {
    const elem = document.createElementNS(namespaceSVG, tag);
    for (const [key, value] of Object.entries(attrs)) {
        if (key === 'parent') {
            value.appendChild(elem);
        } else if (value !== undefined) {
            elem.setAttribute(key, value);
        }
    }
    return elem;
}

function createSvgLine(x1, y1, x2, y2, attrs) {
    return createSvgElement('line', {x1, y1, x2, y2, ...attrs});
}

function createSvgPolyline(points, attrs) {
    return createSvgElement('polyline', {
        points: points.map(coords => coords.join(',')).join(' '),
        ...attrs});
}

function renderRootElem(parent, grid, borderSize, cellSize) {
    const w = cellSize*grid.width + 2*borderSize;
    const h = cellSize*grid.height + 2*borderSize;
    const scale = Math.max(1, Math.min(4, 100/Math.max(grid.width, grid.height)));
    const svgElem = createSvgElement('svg', {
        parent: parent,
        class: 'drawing',
        viewBox: `0 0 ${w} ${h}`,
        width: w*scale,
        height: h*scale,
    });
    const g = createSvgElement('g', {
        parent: svgElem,
        transform: `translate(${borderSize} ${borderSize}) scale(${cellSize})`,
    });
    return [svgElem, g];
}

function renderGrid(parent, w, h) {
    for (let r = 1; r < h; ++r) {
        createSvgLine(0, 0 + r, w, r, {parent, class: 'line'});
    }
    for (let c = 1; c < w; ++c) {
        createSvgLine(c, 0, c, h, {parent, class: 'line'});
    }
    createSvgLine(w+0.1, 0, w+0.1, h, {parent, class: 'border open'});
    createSvgPolyline([[w+0.1, -0.1], [-0.1, -0.1], [-0.1, h+0.1], [w+0.1, h+0.1]], {parent, class: 'border closed'});
}

function renderObstacles(svg, grid) {
    const obstacles = new Map();
    for (let r = 0; r < grid.height; ++r) {
        for (let c = 0; c < grid.width; ++c) {
            function createObstacle(className, stroke) {
                // Put the transform on a separate outer <g> element so we can
                // rotate the spinner with animateTransform on the inner <g>.
                const outerG = createSvgElement('g', {
                    parent: svg,
                    transform: `translate(${c + 0.5} ${r + 0.5})`,
                });
                const innerG = createSvgElement('g', {
                    parent: outerG,
                    class: className,
                    stroke,
                });
                return innerG;
            }

            let g = null;
            switch (grid.rows[r][c]) {
                case '/':
                    g = createObstacle('mirror', mirrorColor);
                    createSvgLine(-0.2, +0.2, +0.2, -0.2, {parent: g});
                    break;
                case '\\':
                    g = createObstacle('mirror', mirrorColor);
                    createSvgLine(-0.2, -0.2, +0.2, +0.2, {parent: g});
                    break;
                case '+':
                    g = createObstacle('spinner', spinnerColor);
                    createSvgLine(0, -0.2, 0, 0.2, {parent: g});
                    createSvgLine(-0.2, 0, 0.2, 0, {parent: g});
                    break;
            }
            if (g != null) {
                obstacles.set(encodePoint(grid, c, r), g);
            }
        }
    }
    return obstacles;
}

function animateObstacles(obstacles, animationCues) {
    const animations = [];
    for (const [point, cues] of animationCues) {
        const g = obstacles.get(point);
        if (g == null) {
            console.warn('Missing obstacle to animate! Point:', point);
            continue;
        }
        if (cues.fadeOut != null) {
            // The `begin` attribute doesn't work correctly in Chrome for some
            // reason? So I use keyTimes instead.
            const {begin, end} = cues.fadeOut;
            const stroke = g.getAttribute('stroke');
            animations.push(createSvgElement('animate', {
                parent: g,
                attributeName: 'stroke',
                keyTimes: `0;${begin/end};1`,
                values: `${stroke};${stroke};${fadedOutColor}`,
                dur: `${end}ms`,
                fill: 'freeze',
            }));
        }
        if (cues.spin != null) {
            // Bit of a hack: make the spinner rotate before diverting the
            // particle (actually it is the particle that has spin, but that is
            // harder to visualize.
            const {where, begin, end} = cues.spin;
            animations.push(createSvgElement('animateTransform', {
                parent: g,
                attributeName: 'transform',
                type: 'rotate',
                keyTimes: `0;${begin/end};1`,
                values: `0;0;${where == 'left' ? 90 : where === 'right' ? -90 : 0}`,
                dur: `${end}ms`,
                fill: 'freeze',
                repeatCount: 1,
            }));
        }
    }
    return animations;
}

// Length of a 90 degrees circle arc. This should be Math.PI/2 but is
// slightly lower because of how browsers approximate length calculations.
const arcLength = createSvgElement('path', {'d': 'M 0 0 A 1 1 0 0 0 1 1'}).getTotalLength();

export function calculateLightPath(grid, startState, turnsByStep, animationSpeed) {
    // Time the beam takes to cross one cell:
    const lightDelay = 1 / speedOfLight / animationSpeed;

    // This is kind of complex. I will construct the light beam as an SVG path
    // with a known length so I can animate the head of the beam moving along
    // the path and turn off mirrors/spinners that have been interacted with.

    // (x, y) are the integer coordinates of the current grid cell
    let x = 0, y = startState.y;
    let dx = 1, dy = 0;

    // (px, py) are the path coordinates, with the topleft cell from (0,0) to (1,1)
    // since we enter from the left, we start at (0, y+0.5).
    // length is the length of the path drawn
    let px = 0, py = y + 0.5;
    let pathLength = 0;

    const animationCues = new Map();

    function getCues() {
        const key = encodePoint(grid, x, y);
        if (!animationCues.has(key)) {
            animationCues.set(key, {});
        }
        return animationCues.get(key);
    }
    function fadeOut(dist) {
        if (grid.rows[y][x] === '.') return;
        const cues = getCues();
        if (cues.fadeOut != null) return;  // keep only first
        const begin = dist * lightDelay;
        const duration = fadeOutTime / animationSpeed;
        const end = begin + duration;
        cues.fadeOut = { begin, duration, end };
    }
    function spin(where, dist) {
        const cues = getCues();
        if (cues.spin != null) return;
        const begin = dist * lightDelay;
        const duration = arcLength/2 * lightDelay;
        const end = begin + duration;
        cues.spin = {where, begin, duration, end};
    }

    const parts = [];
    function lineTo(px, py) {
        parts.push('L', px, py);
    }
    function arcTo(px, py, sweep=0) {
        // A rx ry x-axis-rotation large-arc-flag sweep-flag x y
        parts.push('A', 0.5, 0.5, 0, 0, sweep, px, py);
    }
    function moveBy(dist) {
        pathLength += dist;
        px += dist*dx;
        py += dist*dy;
        lineTo(px, py);
    }
    function turnLeft()  { [dx, dy] = [ dy, -dx]; }
    function turnRight() { [dx, dy] = [-dy,  dx]; }
    function reverse()   { [dx, dy] = [-dx, -dy]; }

    function arcLeft() {
        pathLength += arcLength/2;
        [px, py] = [px + dx/2 + dy/2, py + dy/2 - dx/2];
        arcTo(px, py, 0);
        turnLeft();
    }

    function arcRight() {
        pathLength += arcLength/2;
        [px, py] = [px + dx/2 - dy/2, py + dy/2 + dx/2];
        arcTo(px, py, 1);
        turnRight();
    }

    parts.push('M', px, py);

    for (let turns of turnsByStep) {
        if (turns.length === 0) {
            fadeOut(pathLength + 0.5);
            moveBy(1);
        } else {
            let i = 0;
            let [where, what] = turns[i];  // `where` is "left" or "right"; `what` is "mirror", "spinner" or "edge"
            if (what === 'mirror') {
                moveBy(0.5);
                fadeOut(pathLength);
                if (where === 'left') turnLeft(); else turnRight();
                moveBy(0.5);
                ++i;
            } else if (what === 'spinner') {
                spin(where, pathLength);
                fadeOut(pathLength + arcLength / 4);
                if (where === 'left') arcLeft(); else arcRight();
                ++i;
            } else {
                // Hit the edge
                fadeOut(pathLength + 0.5);
                moveBy(1);
            }
            for ( ; i < turns.length; ++i) {
                [where, what] = turns[i];  // `what` can only be "edge" here
                reverse();
                if (where === 'left' ) arcRight(); else arcLeft();
            }
        }
        x += dx;
        y += dy;
    }
    // Finish a little outside the right side of the box
    moveBy(0.5);

    const pathDef = parts.join(' ');

    return { pathDef, pathLength, animationCues, endTime: pathLength * lightDelay };
}

function renderLightBeam(parent, pathInfo) {
    const {endTime, pathDef, pathLength} = pathInfo;
    const dur = `${endTime}ms`;

    function renderPath(className, trailLength=pathLength) {
        const path = createSvgElement('path', {parent, class: className, d:pathDef,
            'stroke-dasharray': `${trailLength} ${pathLength}`,
            'stroke-dashoffset': trailLength});
        createSvgElement('animate', {parent: path, attributeName: 'stroke-dashoffset',
            from: trailLength, to: trailLength - pathLength,
            dur, repeatCount: 1, calcMode: 'linear', fill: 'freeze'});
    }
    renderPath('stroke-1');
    renderPath('stroke-2', 10);
    renderPath('stroke-3', 3);

    // I want to render the tip of the light beam as a circle. Annoyingly, the
    // circle goes slightly out of sync with the head of the lines drawn above
    // on large input files, and that happens regardless of `calcMode`.
    // I worked around it by rendering the circle as a thick line with
    // negligible length.
/*
    const circle = createSvgElement('circle', {parent, r: 0.15});
    createSvgElement('animateMotion', {parent: circle, path: pathDef,
        dur, repeatCount: 1, calcMode: 'paced', fill: 'freeze'});
*/
    renderPath('stroke-4', 0.01);
}

export class Visualization {
    constructor(hostElem) {
        this.hostElem = hostElem;
    }

    setGrid(grid) {
        this.grid = grid;
        this.hostElem.replaceChildren();
        const [svgElem, rootElem] = renderRootElem(this.hostElem, grid, 25, 15);
        this.svgElem = svgElem;
        this.gridElem = createSvgElement('g', {parent: rootElem, class: 'grid'});
        this.obstaclesElem = createSvgElement('g', {parent: rootElem, class: 'obstacles'});
        this.lightbeamElem = createSvgElement('g', {parent: rootElem, class: 'lightbeam'});
        renderGrid(this.gridElem, grid.width, grid.height);
        this.obstacles = renderObstacles(this.obstaclesElem, grid);
        this.obstacleAnimations = [];
    }

    getCurrentTimeMillis() {
        return this.svgElem.getCurrentTime() * 1000;
    }

    setCurrentTimeMillis(t) {
        this.svgElem.setCurrentTime(t / 1000);
    }

    renderLight(lightPath) {
        this.obstacleAnimations.forEach(elem => elem.remove());
        this.obstacleAnimations = animateObstacles(this.obstacles, lightPath.animationCues);
        this.lightbeamElem.replaceChildren();
        renderLightBeam(this.lightbeamElem, lightPath);
    }
}
