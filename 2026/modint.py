# Bare bones implementaiton of a ring of integers modulo n.
# Only enough to support the logic in solve.py.
class ModInt:
    def __init__(self, mod, val=0):
        self.mod = int(mod)
        self.val = int(val) % self.mod
    def __int__(self): return self.val
    def __str__(self): return str(self.val)
    def __repr__(self): return f'ModInt({self.mod}, {self.val})'
    def __hash__(self): return hash(self.val)
    def __eq__(self, other): return int(self) == int(other)
    def __ne__(self, other): return int(self) != int(other)
    def __lt__(self, other): return int(self) <  int(other)
    def __le__(self, other): return int(self) <= int(other)
    def __gt__(self, other): return int(self) >  int(other)
    def __ge__(self, other): return int(self) >= int(other)
    def __add__(self, arg): return type(self)(self.mod, self.val + int(arg))
    def __sub__(self, arg): return type(self)(self.mod, self.val - int(arg))
    def __mul__(self, arg): return type(self)(self.mod, self.val * int(arg))
