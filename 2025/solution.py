#!/usr/bin/env python3

# Simulation parameters
MATURE_HEIGHT = 2       # height at which a tree is mature
MIN_MATURE    = 2       # number of mature neighbors needed to sprout a seed
MAX_HEIGHT    = 5       # height at which trees are harvested
NUM_DAYS      = 256     # number of days to simulate

# Special values for tree heights
EMPTY    = -2           # plot is empty
SPROUTED = -1           # tree has sprouted (becomes height 0 at end of day)

# 8 directions, of which 6 are neighbors of hexagonal tiles (all except east/west):
#
#                north
#                  0
#   north-west  7 ___ 1 north-east
#                /\|/\
#      west  6 < --+-->  2 east
#                \/_\/
#   south-west  5     3 south-east
#                  4
#                south
#
NORTH       = 0
NORTH_EAST  = 1
EAST        = 2
SOUTH_EAST  = 3
SOUTH       = 4
SOUTH_WEST  = 5
WEST        = 6
NORTH_WEST  = 7

# Directions for the hexagonal neighbors of a tile
HEX_DIRS = (NORTH, NORTH_EAST, SOUTH_EAST, SOUTH, SOUTH_WEST, NORTH_WEST)


def ParseInput(lines):
    '''Parses the text input into adjacency lists and initial heights of trees.

    `lines` must be a list of strings with newline characters removed.

    Returns a pair of:

        - `adjacent`: a list that contains for each plot the indices of the
            adjacent plots in each of the 8 directions, or None if a plot has no
            neighbor in that direction (which occurs at the edges of the grid).

        - `heights`: a list of initial tree heights, one per vertex. Each value
            is a nonnegative integer or the special value EMPTY.

    Both lists have the same length: the number of plots defined in the input.
    '''
    adjacent = []
    heights = []
    index = {}
    for r, line in enumerate(lines[1:-1], 1):
        for c, ch in enumerate(line[1:-1], 1):
            if lines[r][c - 1] == '/' and lines[r - 1][c] == '_':
                # Create a new vertex v
                v = len(index)
                index[r, c] = v
                adjacent.append([None]*8)
                heights.append(int(ch) if ch.isdigit() else EMPTY)
                # Connect neighbors
                if (u := index.get((r - 2, c))) is not None:
                    adjacent[v][NORTH] = u
                    adjacent[u][SOUTH] = v
                if (u := index.get((r, c - 6))) is not None:
                    adjacent[v][WEST] = u
                    adjacent[u][EAST] = v
                if (u := index.get((r - 1, c - 3))) is not None:
                    adjacent[v][NORTH_WEST] = u
                    adjacent[u][SOUTH_EAST] = v
                if (u := index.get((r - 1, c + 3))) is not None:
                    adjacent[v][NORTH_EAST] = u
                    adjacent[u][SOUTH_WEST] = v
    return adjacent, heights


def DebugPrint(day, heights, lit=None):
    '''Prints an intermediate state. Used for debugging.'''
    print(f'After {day + 1} days:')
    print(lines[0])
    i = 0
    for r, line in enumerate(lines[1:-1], 1):
        line = list(line)
        for c, ch in enumerate(line[1:-1], 1):
            if lines[r][c - 1] == '/' and lines[r - 1][c] == '_':
                h = heights[i]
                line[c] = ' ' if h == EMPTY else str(heights[i])
                if lit is not None and lit[i]:
                    line[c + 1] = '*'
                i += 1
        print(''.join(line))
    print(lines[-1])


def Solve(adjacent, heights, part2):

    def HexNeighbors(v):
        '''Returns the hexagonal neighbors of a vertex.'''
        return (w for d, w in enumerate(adjacent[v]) if d in HEX_DIRS and w is not None)

    def MatureNeighbors(v):
        '''Returns the number of hexagonal neighbors with a mature tree.'''
        return sum(heights[w] >= MATURE_HEIGHT for w in HexNeighbors(v))

    def SimulateDay(day):
        '''Simulates a single day, and returns the number of trees felled.'''

        light_source = (NORTH, EAST, SOUTH, WEST)[day % 4]
        lit = [False]*len(adjacent)

        def CastLightBeam(v, h2, dir, fluoresce=False):
            '''Casts a light beam from vertex v, into the given direction.
                The light has height between 0 and max_h.'''
            h1 = 0
            while v is not None and h1 < h2:
                h = heights[v]
                if h > h1:
                    h1 = h
                    lit[v] = True
                    if fluoresce:
                        CastLightBeam(adjacent[v][(dir - 1) % 8], h, (dir - 1) % 8)
                        CastLightBeam(adjacent[v][(dir + 1) % 8], h, (dir + 1) % 8)
                elif h1 == 0:
                    lit[v] = True
                v = adjacent[v][dir]

        # Step 0: calculate lighting
        for v, adj in enumerate(adjacent):
            if adj[light_source] is None:
                CastLightBeam(v, MAX_HEIGHT, (light_source + 4) % 8, part2)

        # Step 1: sprout
        for v, h in enumerate(heights):
            if h == EMPTY and lit[v] and MatureNeighbors(v) >= MIN_MATURE:
                heights[v] = SPROUTED

        # Step 2: grow
        for v, h in enumerate(heights):
            if h != EMPTY and lit[v]:
                heights[v] += 1

        #DebugPrint(day, heights, lit)

        # Step 3: fell mature trees
        felled = 0
        for v, h in enumerate(heights):
            if h >= MAX_HEIGHT:
                heights[v] = EMPTY
                felled += 1
        return felled

    return sum(SimulateDay(day) for day in range(NUM_DAYS))


def Main(input_filename):
    global lines  # for DebugPrint()
    with open(input_filename, 'rt') as file:
        lines = file.read().splitlines()
    adjacent, initial_heights = ParseInput(lines)
    print('Part 1:', Solve(adjacent, list(initial_heights), part2=False))
    print('Part 2:', Solve(adjacent, list(initial_heights), part2=True))


if __name__ == '__main__':
    import sys
    if len(sys.argv) != 2:
        print(f'Usage: {sys.argv[0]} <input.txt>')
        sys.exit(1)
    Main(sys.argv[1])
