## 1. Python's Data Model (Dunder Protocols) & How Built-In Operators Work

Python classes aren't opaque boxes glued to ad-hoc `.getX()` getters — operators (`+`, `[]`, `==`, `<`, `in`, `len()`, `with`, `for`) wire seamlessly into class instances through standardized **dunder ("double underscore") methods** dispatched directly on the **class (`type(obj)`)**:

1. **`__repr__` vs `__str__`**:
   - `__repr__(self)` produces unambiguous developer diagnostics (shown inside lists `[obj]`, REPL prompts, and exception tracebacks: e.g., `"Vector(x=3, y=4)"`). Whenever defining custom non-dataclass types, implement at least `__repr__` cleanly!
   - `__str__(self)` formats friendly user display (`str(obj)`, `print(obj)`), falling back automatically to `__repr__` if `__str__` isn't defined.
2. **Equality Symmetries & Hashing Contract (`__eq__` + `__hash__`)**:
   - Inside `__eq__(self, other)`, check type compatibility and **`return NotImplemented` (NOT `False`!)** on foreign types so Python gets to try `other.__eq__(self)` cleanly!
   - **Invariant**: Whenever two keys are equal (`a == b`), **`hash(a) == hash(b)` MUST hold** AND keys must remain strictly immutable while living inside a `set`/`dict`! Note CPython deliberately disables hashing (`__hash__ = None`) automatically if a class overrides `__eq__` without explicitly defining matching `__hash__`.
3. **Allocation (`__new__`) vs Initialization (`__init__`)**:
   `__new__(cls, *args)` acts as a static allocator creating and returning the brand-new heap object (essential ONLY when subclassing immutable types `int`/`str`/`tuple` whose values freeze before `__init__` runs, or building cached singletons); `__init__(self, *args)` receives that constructed object, populates attributes, and MUST return `None`!

### Under the Hood: Descriptors & Why `obj.method(x)` Binds `self` Automatically
Why does accessing `u.greet` on an instance `u` attach `u` automatically as `self`, whereas accessing `User.greet` returns an unbound function?
Because every Python `function` object implements the **Non-Data Descriptor Protocol (`__get__(self, instance, owner)`)**!
- Lookup `type(obj).__mro__` separates **Data Descriptors** (classes defining BOTH `__get__` AND `__set__`/`__delete__`, such as `@property` validators) from **Non-Data Descriptors** (`__get__` only, such as regular methods):
  1. **Data Descriptors on `type(obj)` MRO run FIRST** (even overriding keys in `obj.__dict__`!).
  2. Next checks **`obj.__dict__`** instance attributes directly.
  3. Next checks **Non-Data Descriptors & class attributes** (`function.__get__(obj, cls)` builds the bound method dynamically!).

## 2. Cooperative Multiple Inheritance & C3 Method Resolution Order (MRO)

Naive depth-first traversal across **Diamond Inheritance** (`D(B, C)` where both `B(A)` and `C(A)` inherit `Base` and override `save()`) calls `Base.save()` **TWICE** — corrupting writes or double-locking resources!
- CPython solves method ordering deterministically via **C3 Linearization**, inspectable directly via `D.__mro__` -> `(D, B, C, Base, object)` (every subclass strictly precedes its bases, preserving left-to-right base precedence without ever repeating ancestors!).
- Writing **`super().save()`** does **NOT** mean "call my static parent"; `super()` looks up `type(self).__mro__` dynamically and calls the **next class strictly after the current class in the instance's linearized MRO** — guaranteeing `Base.save()` executes cleanly **EXACTLY ONCE**!
- **ABC vs Structural `typing.Protocol`**:
  - Inherit from **`abc.ABC`** (`@abstractmethod`) when enforcing **nominal runtime contracts** (trying to instantiate incomplete subclasses fails immediately at runtime with `TypeError`).
  - Inherit from **`typing.Protocol`** when accepting unrelated third-party ducks satisfying a structural signature (`def read(self, n: int) -> bytes:`) cleanly at static analysis time (`mypy`/`pyright`) with zero inheritance coupling!

## 3. Laziness, Generators, `yield from` & Single-Pass Exhaustion Bugs

Calling a function containing **`yield`** returns a lightweight **Generator Iterator object** without running line 1 of its body until `next()` advances it! Suspending and resuming local stack frames yields items one at a time in **`O(1)` memory** across gigabyte log files or infinite counters:

- **Single-Pass Exhaustion Trap (`list(gen)` -> `sum(gen) == 0`)**:
  Generators remember strictly forward progress once — once exhausted, re-iterating yields **zero items cleanly without error**! Computing `count = len(list(stream)); total = sum(stream)` consumes the whole generator on `list(stream)` and makes `sum(stream)` falsely return `0`! Always accumulate `(count, total)` simultaneously in ONE loop over `stream`, OR encapsulate fresh regeneration inside a custom class implementing `__iter__` returning a fresh iterator per loop!
- **Recursive Delegation With `yield from sub_iter`**: Eliminates manual `for item in sub_iter: yield item` loops cleanly and transparently bridges two-way `.send()`/`.throw()` channels directly into nested sub-generators!

## 4. Dataclasses In-Depth (`frozen`, `slots`, `__post_init__`, Class Attributes)

Never place mutable defaults (`list`, `dict`) either directly on class bodies (`class Bag: items = []` — shared across ALL instances!) OR as default `@dataclass` values! Modern Python `@dataclass` ergonomics handle clean value objects effortlessly:

| Modifier / Hook | What It Generates or Enforces | Subtle Production Trap & Best Practice |
| :--- | :--- | :--- |
| `field(default_factory=list)` | Allocates fresh `list()` per instance inside `__init__` | Mutable bare `= []` raises immediate `ValueError` protecting against shared state! |
| `@dataclass(frozen=True)` | Raises `FrozenInstanceError` on attr rebinding + **generates `__hash__`** | Wait: nested `list` attributes remain internally mutable (`a.xs.append`); use **`tuple`** fields for true immutability! |
| `@dataclass(slots=True)` (3.10+) | Replaces per-object `__dict__` with fixed C offset slots | Cuts per-instance RAM dramatically across millions of lightweight structs! |
| `def __post_init__(self):` | Runs immediately after generated `__init__` checks/normalizations | Use `object.__setattr__(self, ...)` when setting computed normalized fields inside `frozen=True` classes! |
| `repr=False, compare=False` | Hides sensitive/transient cache fields from `__repr__` & `==` | Ideal for passwords/tokens (avoid accidental log dumps!) or internal precomputed caches! |

```python
from dataclasses import dataclass, field
from typing import Iterator

@dataclass(frozen=True, slots=True)
class OrderLine:
    sku: str
    qty: int
    unit_cents: int
    subtotal_cents: int = field(init=False, compare=True)

    def __post_init__(self) -> None:
        if self.qty <= 0 or self.unit_cents < 0:
            raise ValueError("qty must be > 0 and unit_cents >= 0")
        object.__setattr__(self, "subtotal_cents", self.qty * self.unit_cents)

# Cooperative MRO Diamond Demonstration
class LoggerBase:
    def tags(self) -> list[str]:
        return ["base"]

class AuthMixin(LoggerBase):
    def tags(self) -> list[str]:
        return ["auth"] + super().tags()

class AuditMixin(LoggerBase):
    def tags(self) -> list[str]:
        return ["audit"] + super().tags()

class Service(AuthMixin, AuditMixin):
    def tags(self) -> list[str]:
        return ["svc"] + super().tags()

def stream_even_squares(limit: int) -> Iterator[int]:
    yield from (x * x for x in range(limit) if x % 2 == 0)

line = OrderLine("USB-C-01", 3, 1999)
print("Order:", line, "Hashable set len:", len({line, OrderLine("USB-C-01", 3, 1999)}))
print("MRO chain:", [c.__name__ for c in Service.__mro__], "| Tags:", Service().tags())
print("Even squares < 8:", list(stream_even_squares(8)))
```


## 5. Custom Properties (`@property`), `@classmethod` Constructors & Class Variables

### 1. Smoothly Evolving Public Fields Using `@property`
Python avoids verbose Java-style `.getBalance()` / `.setBalance()` boilerplate on day 1 cleanly because Python attributes can start as crisp public fields (`acct.balance`) and later add transparent validation or lazy computation behind **`@property`** without changing a single caller line!
- **`@property def celsius(self): ...`** runs transparently upon reading `obj.celsius`.
- **`@celsius.setter def celsius(self, val): ...`** runs upon assigning `obj.celsius = val`, enforcing domain bounds (`if val < -273.15: raise ValueError(...)`).
- **`@property` Without a Setter** creates a **read-only derived attribute** cleanly (e.g., `order.subtotal_cents`). *(Wait: remember inside `__init__`, assigning `self._celsius` avoids hitting read-only properties, OR assigning `self.celsius = raw` runs your setter's validation immediately at construction!)*

### 2. `@classmethod` Alternative Constructors vs `@staticmethod` vs Instance Methods
Understand exact bound parameter differences across all three method decorators:
- **Regular Instance Method (`def save(self):`)**: Receives bound object **`self`**, accessing/updating instance state cleanly.
- **`@classmethod def from_json(cls, payload: str):`**: Receives the **class itself (`cls`)** as first argument! Why prefer `@classmethod` over `@staticmethod` when implementing factory constructors like `User.from_csv(...)` or `Event.from_json(...)`? Because calling `AdminUser.from_json(...)` on a **subclass passes `cls = AdminUser` dynamically**, constructing an `AdminUser` instance instead of hardcoding `User(...)`!
- **`@staticmethod def validate_port(port: int):`**: Receives **neither `self` nor `cls`** — effectively a plain helper function grouped inside the class namespace strictly for organization.

### 3. The Class Attribute Shared Mutable Bug (`class User: roles = []`)
Never initialize mutable values (`list`, `dict`, `set`) directly in the `class` body unless ALL instances intentionally share ONE global shared table!
```python
class Team:
    members = []  # BUG: ONE shared list shared across ALL Team() instances!
```
Look how subtle read vs write attribute lookup behaves:
- Reading `team_a.members` finds nothing in `team_a.__dict__` and falls back to `Team.members`!
- Executing **`team_a.members.append("Ada")`** mutates `Team.members` **across EVERY team object globally**!
- Always bind mutable per-object collections exclusively inside **`def __init__(self): self.members = []`** (or `@dataclass field(default_factory=list)`)!

### 4. Built-In Sequence & Mapping Special Methods Summary
- Implement **`__len__`** + **`__iter__`** + **`__contains__`** cleanly to support `len(obj)`, `for x in obj:`, and fast `x in obj` checks natively without exposing internal private lists directly!
- Implement **`__call__(self, ...)`** to build stateful configurable callables (counters, rate limiters, pluggable scorers) interchangeable seamlessly with ordinary functions!


### Slot Inheritance & `__weakref__` Subtle Edge Cases With `slots=True`
Adding `@dataclass(slots=True)` eliminates dynamic `__dict__` hash maps cleanly — YET remember two edge cases if subclassing or holding weak references:
1. **Subclass Adding New Fields Must Declare `slots=True` Too**: If `Parent` sets `slots=True` and `Child(Parent)` forgets `slots=True`, `Child` re-creates a dynamic `__dict__` losing slot compactness!
2. **Omitting `__dict__` Blocks Unlisted Dynamic Attributes**: Setting `obj.typo_field = 1` raises immediate `AttributeError` (a bonus typo catcher!), AND putting `weakref.ref(obj)` onto slotted instances requires adding **`weakref_slot=True`** (`3.11+`) cleanly inside `@dataclass(slots=True, weakref_slot=True)`!
3. **Never Confuse `__iter__` Container With Single-Pass Iterator**: Having a custom collection implement **`__iter__` returning `yield ...` (generator iterator) or fresh `Iterator` instance** guarantees callers can safely loop twice over the same object (`for x in coll: ...; for y in coll: ...`), whereas defining `def __iter__(self): return self` turns the collection itself into a fragile one-shot stream!
