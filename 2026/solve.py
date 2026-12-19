# Infi Advent of Code 2026
# https://aoc.infi.nl/2026

import sys
from modint import ModInt

if len(sys.argv) != 2:
    print(f'Usage: {sys.argv[0]} <input.txt>')
    sys.exit(1)

# Read input grid
with open(sys.argv[1]) as f:
    grid = [line.strip() for line in f]

# Calculate height and width of the grid
H = len(grid)
W = len(grid[0])

# Check some assumptions about the shape of the grid:
assert all(len(row) == W for row in grid) # all rows have the same length (W)
assert all(ch in '.+\\/' for row in grid for ch in row) # only expected characters
assert H % 2 == 0 # height is even so "top half" and "bottom half" are well-defined

class Particle:
    '''Models a single particle'''

    def __init__(self):
        self.x = 0
        self.y = 0
        self.dx = 1
        self.dy = 0
        self.l_spin = ModInt(23)
        self.r_spin = ModInt(23)
        self.energy = ModInt(94905947)
        self.visited = set()

    def turn_left(self):
        self.l_spin += 1
        self.dx, self.dy = self.dy, -self.dx

    def turn_right(self):
        self.r_spin += 1
        self.dx, self.dy = -self.dy, self.dx

    def reset(self):
        self.energy += (int(self.l_spin) + 1) * (int(self.r_spin) + 1)
        self.x = 0
        self.visited.clear()

    def step(self):
        '''Moves the particle a single step, after turning if necessary.

        Returns True if the particle is still in the box, or False if it exited
        the box on the right side, in which case reset() must be called before
        step() can be called again.'''

        # Check if I've hit a mirror or spinner
        pos = self.x, self.y
        if pos not in self.visited:
            self.visited.add(pos)
            match grid[self.y][self.x]:
                case '/':
                    if self.dx:
                        self.turn_left()
                    else:
                        self.turn_right()
                case '\\':
                    if self.dx:
                        self.turn_right()
                    else:
                        self.turn_left()
                case '+':
                    if self.l_spin < self.r_spin:
                        self.turn_left()
                    elif self.l_spin > self.r_spin:
                        self.turn_right()

        # Check if I've hit the left side (note this must come before the other
        # checks because it's possible to turn twice when hitting the corner!)
        if self.x + self.dx < 0:
            if self.y < H//2:
                self.turn_right()
            else:
                self.turn_left()

        # Check if I've hit the top side
        if self.y + self.dy < 0:
            self.turn_right()

        # Check if I've hit the bottom side
        if self.y + self.dy >= H:
            self.turn_left()

        # Now update my location
        self.x += self.dx
        self.y += self.dy
        return self.x < W

    def run(self):
        '''Simulates a single run of the particle until it exits the box on the right.'''
        while self.step():
            pass
        self.reset()


def solve_part1(runs=10):
    '''Solves part 1 of the problem by straightforwardly simulating all runs.'''
    p = Particle()
    for _ in range(runs):
        p.run()
    return p.energy

def solve_part2(runs=10**15):
    '''Solves part 2 of the problem by detecting a cycle in the simulation.

    Cycles are guaranteed to occur because the particle's path through the box
    is determined entirely by its initial state consisting only of L-spin,
    R-spin and Y-coordinate. The number of such states is finite (at most
    H*23*23) so eventually a state must repeat.

    The code below tracks all states seen before, and efficiently calculates the
    final energy level as soon as a state repeats.

    It's also possible to detect cycles without using additional memory, though
    at the cost of running more simulations, by using an algorithm like Floyd's
    tortoise-and-hare cycle finding algorithm:
    https://www.geeksforgeeks.org/dsa/floyds-cycle-finding-algorithm/

    Since simulation is relatively slow and the number of states is not very
    large I decided against using this here.
    '''
    energy = []  # energy[i] = energy level after i runs
    seen = {}    # seen[state] = index of run when state was last seen
    p = Particle()
    for run in range(runs):
        energy.append(p.energy)
        last_run = seen.setdefault((p.y, p.l_spin, p.r_spin), run)
        if last_run < run:
            # State was previously seen!
            cycle_length = run - last_run
            cycle_count = (runs - last_run) // cycle_length  # rounds down
            cycle_energy = p.energy - energy[last_run]
            return energy[runs - cycle_length*cycle_count] + cycle_energy*cycle_count
        p.run()
    return p.energy

print(solve_part1())
print(solve_part2())
