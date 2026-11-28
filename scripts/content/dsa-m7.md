## 1. Graph Representations & Enqueue-Time BFS Discovery Invariants

For sparse graphs (`V = 100,000, E = 200,000`), an `O(V^2)` Adjacency Matrix allocates 10 billion entries (~40–80 GB RAM!), whereas an **Adjacency List** stores strictly present edges in **`O(V + E)` memory**.

### Crucial BFS Invariant: Mark `seen` AT ENQUEUE TIME, Never on Pop!
Look what happens on a diamond or `500 x 500` grid if code defers `seen.add(nxt)` until AFTER `cur = q.popleft()`: multiple neighbors along level `d` push the **exact identical unvisited child onto `queue` repeatedly**, multiplying queue size exponentially (`O(2^d)`)!
Always maintain strictly:
1. Mark `seen.add(start)` BEFORE pushing `start`.
2. When inspecting neighbor `nxt`, **check `if nxt not in seen:` -> immediately execute `seen.add(nxt); parent[nxt] = cur; q.append(nxt)`** right there! Storing single scalar `parent[nxt]` rather than cloning `[path_copy]` lists inside the queue keeps path reconstruction **`O(V)`** instead of `O(V^2)`!

### High-Speed BFS Extensions
- **Multi-Source BFS ("Nearest Exit / Rotting Oranges")**: Push **ALL initial source cells simultaneously at `dist = 0`** into one queue before expanding level-by-level in linear **`O(V + E)`** total time!
- **0/1 BFS (`collections.deque`)**: When graph edge weights equal strictly `{0, 1}`, push weight-`0` edges to **`q.appendleft(v)`** and weight-`1` edges to **`q.append(v)`**, solving weighted shortest paths in linear **`O(V + E)`** without `O(log V)` heap pushes!
- **Bidirectional BFS**: Expand outward simultaneously from BOTH `start` and `target` — ALWAYS picking the **smaller** frontier queue next! Cuts `O(b^d)` exponential blowups straight down to **`O(b^(d/2))`**!

## 2. Cycles, Bipartite Check, Topological Ordering & Strongly Connected Components

1. **Undirected Bipartite (2-Coloring)**: A graph is 2-colorable **if and only if it contains ZERO odd-length cycles**. Color BFS/DFS levels `0` and `1`; hitting an already-colored neighbor carrying your **own identical color** proves an odd cycle in `O(V + E)`.
2. **Directed Cycle Detection (3-Color DFS)**: Distinguish **State `1` (Visiting / active recursion stack)** vs **State `2` (Fully Finished)**:
   - Encountering **State `1` confirms a directed Back-Edge Cycle**!
   - Encountering **State `2`** merely crosses safely into an already-finished acyclic branch (**cross/forward edge in a valid DAG** — NEVER flag State `2` as a cycle!).
3. **Kahn's Iterative Topological Sort (`O(V + E)`)**: Compute `indegree[v]`. Seed queue with all `indegree == 0` nodes. Repeatedly pop node, append to `topo_order`, decrement neighbor `indegree`s pushing newly zeroed vertices. **Cycle Verification**: Iff `len(topo_order) < V`, a cycle trapped the remaining dependencies!
4. **Tarjan SCCs (`low[v], disc[v]`), Bridges & 2-SAT**:
   - In **Directed Strongly Connected Components (Kosaraju Two-Pass or Tarjan Stack)**: Whenever recursion exits vertex `u` with **`low[u] == disc[u]`**, pop active stack down to `u` identifying one maximal mutually-reachable component (`O(V + E)`)! Grouping boolean implications `(~a -> b)` and `(~b -> a)` lets **2-SAT solve in polynomial linear `O(V + E)`** by verifying `scc[x] != scc[~x]` for all variables!
   - In **Undirected Bridges & Articulation Points**: Tree edge `(u -> v)` is a **Bridge** iff **`low[v] > disc[u]`** (`strict >`). Non-root vertex `u` is an **Articulation Point** iff some child satisfies `low[v] >= disc[u]`, while the DFS root is an articulation point iff it spawns **`>= 2` separate DFS children**!

## 3. Complete Shortest-Path Matrix & Why Dijkstra Fails Negative Edges

| Shortest Path Algorithm | Negative Edges OK? | Cycle Handling | Time Complexity | Ideal Problem Match |
| :--- | :--- | :--- | :--- | :--- |
| **BFS / 0-1 Deque** | Weight 1 or `{0,1}` | `seen` / distance check | **`O(V + E)`** | Unweighted hops, `{0,1}` grid costs |
| **DAG Topological Relax** | **YES (+ or - OK!)** | Acyclic DAG required | **`O(V + E)`** | Critical-path / shortest & longest DAG dependency paths |
| **Dijkstra (Lazy Min-Heap)** | **NO (`>= 0` ONLY!)** | Positive cycles safe | **`O((V + E) log V)`** | Road networks, latency weights `>= 0` |
| **Bellman-Ford (`V-1` passes)** | **YES** | **Flags Neg Cycles on pass `V`!** | `O(V * E)` | Small graphs (`V <= 1000`), arbitrage negative cycles, `K`-edge capped paths |
| **Floyd-Warshall** | **YES (no neg cycle)** | `dist[i][i] < 0` detects neg cycles! | `O(V^3)` | Dense graphs `V <= 400`, All-Pairs paths & transitive closure |
| **Johnson's Algorithm** | **YES (no neg cycle)** | Bellman-Ford reweights >= 0 | **`O(V E log V)`** | Sparse All-Pairs shortest paths with negative weights |

### Concrete Failure Trace of Dijkstra on a Negative Edge
Suppose directed edges `(S->A, w=4)`, `(S->B, w=6)`, and **`(B->A, w=-5)`** exist:
- Dijkstra pops minimum frontier `A (dist=4)` FIRST and assumes `dist[A]` can never decrease later because any remaining vertex sits `>= 4`!
- Next Dijkstra pops `B (dist=6)` -> discovers path `S -> B -> A = 6 + (-5) = 1 < 4`! Greedy finality violated! Use **Bellman-Ford** (which relaxes all edges `V - 1` times, confirming negative-weight loops on pass `V`) or **DAG Topological Relaxation** (`O(V + E)` when acyclic!).

## 4. Minimum Spanning Trees (MST) & Cut Property Proof

Given a connected weighted undirected graph, an **MST** selects **`V - 1` edges** connecting all `V` vertices at minimum total edge sum:
- **Cut Property Theorem**: Split vertices into ANY non-empty subset `S` and complement `V \ S`. The globally minimum-weight edge crossing `(S, V \ S)` belongs to at least one valid MST (proved by Swap Exchange: replacing any heavier cycle edge created inside `MST + {light_edge}` cannot increase total weight!). Furthermore, if **all edge weights are distinct, the MST is strictly unique** — AND notice **negative edge weights work seamlessly in Kruskal/Prim** because acyclic trees cannot loop negative cycles infinitely!
- **Kruskal (`O(E log E)`)**: Sort ALL edges ascending by weight; add edge `(w, u, v)` whenever `dsu.union(u, v)` connects disjoint components. Wins on sparse graphs & edge lists!
- **Prim (`O(E log V)`)**: Grow one spanning tree out from vertex `0` via lazy min-heap `(w, v)` checking `if in_mst[v]: continue` before settling. Wins on dense adjacency graphs!

```python
from collections import defaultdict, deque
import heapq

def shortest_path_kahn_dag(n: int, edges: list[tuple[int, int, int]], src: int) -> list[float]:
    """Computes shortest paths in a Weighted DAG EVEN WITH NEGATIVE WEIGHTS in O(V + E)!"""
    adj = defaultdict(list)
    indeg = [0] * n
    for u, v, w in edges:
        adj[u].append((v, w))
        indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    dist = [float("inf")] * n
    dist[src] = 0
    while q:
        u = q.popleft()
        for v, w in adj[u]:
            if dist[u] != float("inf") and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return dist

def tarjan_bridges(n: int, edges: list[tuple[int, int]]) -> list[tuple[int, int]]:
    adj = defaultdict(list)
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    disc = [-1] * n
    low = [0] * n
    timer = 0
    bridges: list[tuple[int, int]] = []

    def dfs(u: int, parent: int) -> None:
        nonlocal timer
        disc[u] = low[u] = timer
        timer += 1
        for v in adj[u]:
            if v == parent:
                continue
            if disc[v] == -1:
                dfs(v, u)
                low[u] = min(low[u], low[v])
                if low[v] > disc[u]:
                    bridges.append((u, v))
            else:
                low[u] = min(low[u], disc[v])

    for i in range(n):
        if disc[i] == -1:
            dfs(i, -1)
    return bridges

print("DAG neg-weight shortest:", shortest_path_kahn_dag(4, [(0,1,5),(0,2,2),(2,1,-4),(1,3,1)], 0))
print("Bridges:", tarjan_bridges(5, [(0,1),(1,2),(2,0),(1,3),(3,4)]))  # [(3,4), (1,3)]
```


## 5. Worked Shortest-Path Traces, Eulerian vs Hamiltonian & Network Flow Primer

### Complete Trace Comparison: Weighted Edges vs Unweighted Graphs
Consider why choosing the right graph traversal eliminates subtle silent bugs across exam variations:
- Suppose road segments assign **`0` cost to smooth highways** and **`1` cost to toll booths**: running standard Dijkstra pays `O(E log V)`, whereas **0-1 BFS (`collections.deque`)** maintains two adjacent distance buckets (`d` at left, `d + 1` at right) inside ONE linear **`O(V + E)`** sweep!
- Suppose a directed graph holds **arbitrary negative edge weights AND guaranteed acyclicity (DAG)** (e.g., critical-path task delays / earliest completion times / weighted longest path): topological ordering guarantees EVERY incoming dependency finishes BEFORE any outgoing edge relaxes -> one linear **`O(V + E)` pass** computes exact shortest AND longest paths seamlessly!
- Conversely, finding the **Longest Simple Path inside a general cyclic graph** is **NP-Hard** (even negating edge weights creates negative cycles defeating Bellman-Ford and shortest-path algorithms cleanly!).

### Eulerian Circuits (`O(V+E)`) vs Hamiltonian Cycles (NP-Complete)
Two classic named exam problems sound almost identical yet live on opposite sides of `P` vs `NP`:
1. **Eulerian Path / Circuit ("Visit Every EDGE Once") — Linear `O(V + E)` via Hierholzer's Algorithm**:
   - Undirected graph possesses an Eulerian Circuit iff all non-isolated vertices connect cleanly AND **every vertex has even degree** (Eulerian Path iff **0 or 2 vertices have odd degree**).
   - Directed graph possesses an Eulerian Circuit iff all non-isolated nodes form one single Strongly Connected Component AND **`in_degree[v] == out_degree[v]` cleanly everywhere**!
2. **Hamiltonian Path / Cycle ("Visit Every VERTEX Once") — NP-Complete**:
   No known polynomial condition characterizes Hamiltonian graphs; tiny constraints (`N <= 18`) solve cleanly via **Bitmask DP `dp[mask][last]`** in `O(N^2 * 2^N)` time!

### Johnson's Sparse All-Pairs Shortest Path Concept
Need shortest paths between **ALL pairs `(u, v)`** on a sparse road network (`V = 2,000, E = 4,000`) containing **some negative edges** (zero negative cycles)? Floyd-Warshall burns `2000^3 = 8 * 10^9` steps (timeout!). **Johnson's Algorithm** attaches one dummy source `Q` connected via weight-`0` edges to all vertices, executes **Bellman-Ford ONCE (`O(V E)`)** to extract vertex potentials `h(v)`, reweights every edge cleanly to non-negative `w'(u, v) = w(u, v) + h(u) - h(v) >= 0`, and executes **`V` fast binary-heap Dijkstras** (`O(V E log V)`) recovering original true path distances cleanly via `+ h(v) - h(u)`!
