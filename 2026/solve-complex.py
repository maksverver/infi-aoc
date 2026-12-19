import sys

grid = {c + 1j*r: ch for r, ln in enumerate(open(sys.argv[1])) for c, ch in enumerate(ln.strip())}
W = max(x.real for x in grid) + 1
H = max(x.imag for x in grid) + 1

def solve(runs, e=0):
    x, v = 0, 1
    l = r = 0

    def turn(t):
        nonlocal v, l, r
        v *= 1j**t
        l = (l + (t < 0)) % 23
        r = (r + (t > 0)) % 23

    seen = {}
    for run in range(runs):
        start, start_e = seen.setdefault((x, l, r), (run, e))
        if start < run:
            quot, rem = divmod(runs - start, run - start)
            return solve(start + rem, (e - start_e)*quot)

        g = dict(grid)
        while x.real < W:
            match g.pop(x, '.'):
                case '/'  : turn(abs(v.imag) - abs(v.real))
                case '\\' : turn(abs(v.real) - abs(v.imag))
                case '+'  : turn((l > r) - (l < r))
            turn(((x + v).real < 0) * (-1)**(x.imag >= H//2))
            turn(((x + v).imag < 0) - ((x + v).imag >= H))
            x += v

        e += (l + 1) * (r + 1)
        x -= W

    return e % 94905947

print(solve(10))
print(solve(10**15))
