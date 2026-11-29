/**
 * Đề 7: Cây nhị phân tìm kiếm và Cây cân bằng (BST, AVL, Đỏ-Đen, Splay)
 * Toàn bộ mã nguồn JS hợp nhất: Cấu trúc cây, PRNG, Kiểm thử, Thực nghiệm, Đồ thị, Mô phỏng & Báo cáo.
 */
// === MODULE: js/prng.js ===
/**
 * Deterministic PRNG (Mulberry32) and Dataset Generator
 * Ensures 100% reproducible test suites across runs.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  function createPRNG(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Generate an array of n unique integer keys according to pattern.
   * @param {number} n - number of keys
   * @param {'random'|'sorted'|'reverse'|'nearly_sorted'} pattern
   * @param {number} seed
   * @returns {number[]}
   */
  function generateDataset(n, pattern, seed) {
    const arr = new Array(n);
    for (let i = 0; i < n; i++) {
      arr[i] = i + 1;
    }

    if (pattern === 'sorted') {
      return arr;
    }

    if (pattern === 'reverse') {
      arr.reverse();
      return arr;
    }

    const rand = createPRNG(seed);

    if (pattern === 'nearly_sorted') {
      // Swap ~5% of adjacent/local elements
      const swaps = Math.max(1, Math.floor(n * 0.05));
      for (let s = 0; s < swaps; s++) {
        const idx = Math.floor(rand() * n);
        const offset = Math.floor(rand() * 11) - 5;
        const j = Math.min(n - 1, Math.max(0, idx + offset));
        const tmp = arr[idx];
        arr[idx] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    }

    // Default: 'random' via Fisher-Yates shuffle
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Generate random query keys for search/delete workloads.
   */
  function generateQueries(n, count, seed, hitRatio) {
    const rand = createPRNG(seed);
    const queries = new Array(count);
    const ratio = hitRatio === undefined ? 0.8 : hitRatio;
    for (let i = 0; i < count; i++) {
      if (rand() < ratio) {
        queries[i] = Math.floor(rand() * n) + 1; // existing key in 1..n
      } else {
        queries[i] = n + 1 + Math.floor(rand() * n); // miss key
      }
    }
    return queries;
  }

  TreeLab.PRNG = {
    createPRNG,
    generateDataset,
    generateQueries,
  };
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/trees/bst.js ===
/**
 * Standard Binary Search Tree (BST) - Iterative Implementation
 * Supports fast benchmarking (no recursion stack overflow on sorted n up to 50k+)
 * and step-by-step snapshot recording for interactive visualization.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  class BSTNode {
    constructor(key, id) {
      this.key = key;
      this.id = id;
      this.left = null;
      this.right = null;
      this.parent = null;
    }
  }

  class BST {
    constructor() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    clear() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    resetCounters() {
      this.comparisons = 0;
      this.rotations = 0;
    }

    snapshot(nilNode) {
      function clone(node) {
        if (!node || node === nilNode) return null;
        return {
          id: node.id,
          key: node.key,
          left: clone(node.left),
          right: clone(node.right),
        };
      }
      return clone(this.root);
    }

    search(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let curr = this.root;
      const visited = [];

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `Bắt đầu tìm kiếm khóa ${key} từ nút gốc.`,
          pseudoLine: 1,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }

      while (curr !== null) {
        this.comparisons++;
        visited.push(curr.id);

        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Tìm thấy khóa ${key} tại nút [${curr.key}].`,
              pseudoLine: 3,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          return recordSteps ? { found: true, node: curr, steps } : true;
        }

        if (key < curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `So sánh ${key} < ${curr.key} → rẽ sang cây con TRÁI.`,
              pseudoLine: 4,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          curr = curr.left;
        } else {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `So sánh ${key} > ${curr.key} → rẽ sang cây con PHẢI.`,
              pseudoLine: 5,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          curr = curr.right;
        }
      }

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.slice(),
          highlightId: null,
          rotatedIds: [],
          message: `Gặp nút rỗng (NULL) → không tìm thấy khóa ${key} trong cây.`,
          pseudoLine: 6,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }
      return recordSteps ? { found: false, node: null, steps } : false;
    }

    insert(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        const node = new BSTNode(key, this.nextId++);
        this.root = node;
        this.size++;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [node.id],
            highlightId: node.id,
            rotatedIds: [],
            message: `Cây rỗng → chèn ${key} làm nút gốc mới.`,
            pseudoLine: 2,
            metrics: { comparisons: this.comparisons, rotations: 0 },
          });
        }
        return recordSteps ? { inserted: true, steps } : true;
      }

      let curr = this.root;
      let parent = null;
      const visited = [];

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `Bắt đầu tìm vị trí chèn khóa ${key} từ gốc.`,
          pseudoLine: 1,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }

      while (curr !== null) {
        parent = curr;
        visited.push(curr.id);
        this.comparisons++;

        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Khóa ${key} đã tồn tại trong cây → bỏ qua chèn trùng.`,
              pseudoLine: 4,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          return recordSteps ? { inserted: false, steps } : false;
        }

        if (key < curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `${key} < ${curr.key} → đi xuống nhánh TRÁI.`,
              pseudoLine: 5,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          curr = curr.left;
        } else {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `${key} > ${curr.key} → đi xuống nhánh PHẢI.`,
              pseudoLine: 6,
              metrics: { comparisons: this.comparisons, rotations: 0 },
            });
          }
          curr = curr.right;
        }
      }

      const newNode = new BSTNode(key, this.nextId++);
      newNode.parent = parent;
      if (key < parent.key) {
        parent.left = newNode;
      } else {
        parent.right = newNode;
      }
      this.size++;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.concat([newNode.id]),
          highlightId: newNode.id,
          rotatedIds: [],
          message: `Gắn nút mới [${key}] làm con ${key < parent.key ? 'TRÁI' : 'PHẢI'} của [${parent.key}].`,
          pseudoLine: 7,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }
      return recordSteps ? { inserted: true, steps } : true;
    }

    delete(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let curr = this.root;
      const visited = [];

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `Tìm nút có khóa ${key} cần xóa.`,
          pseudoLine: 1,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }

      while (curr !== null && curr.key !== key) {
        visited.push(curr.id);
        this.comparisons++;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.slice(),
            highlightId: curr.id,
            rotatedIds: [],
            message: `${key} ${key < curr.key ? '<' : '>'} ${curr.key} → đi sang nhánh ${key < curr.key ? 'TRÁI' : 'PHẢI'}.`,
            pseudoLine: 2,
            metrics: { comparisons: this.comparisons, rotations: 0 },
          });
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      if (curr === null) {
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.slice(),
            highlightId: null,
            rotatedIds: [],
            message: `Không tìm thấy khóa ${key} để xóa.`,
            pseudoLine: 3,
            metrics: { comparisons: this.comparisons, rotations: 0 },
          });
        }
        return recordSteps ? { deleted: false, steps } : false;
      }

      this.comparisons++; // matched curr.key === key
      visited.push(curr.id);

      // Case 1 or 2: at most one child
      if (curr.left === null || curr.right === null) {
        const child = curr.left !== null ? curr.left : curr.right;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.slice(),
            highlightId: curr.id,
            rotatedIds: [],
            message:
              child === null
                ? `Nút [${curr.key}] là nút lá → xóa trực tiếp.`
                : `Nút [${curr.key}] có 1 con [${child.key}] → nối con lên thay thế.`,
            pseudoLine: child === null ? 4 : 5,
            metrics: { comparisons: this.comparisons, rotations: 0 },
          });
        }
        this._replaceNode(curr, child);
        this.size--;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: child ? [child.id] : [],
            highlightId: child ? child.id : null,
            rotatedIds: [],
            message: `Hoàn tất xóa khóa ${key}.`,
            pseudoLine: 8,
            metrics: { comparisons: this.comparisons, rotations: 0 },
          });
        }
        return recordSteps ? { deleted: true, steps } : true;
      }

      // Case 3: two children -> inorder successor
      let succ = curr.right;
      const succPath = [curr.id, succ.id];
      while (succ.left !== null) {
        succ = succ.left;
        succPath.push(succ.id);
      }
      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: succPath,
          highlightId: succ.id,
          rotatedIds: [curr.id, succ.id],
          message: `Nút [${curr.key}] có 2 con → tìm nút kế vị trung thứ tự (min nhánh phải) là [${succ.key}].`,
          pseudoLine: 6,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }

      curr.key = succ.key;
      this._replaceNode(succ, succ.right);
      this.size--;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [curr.id],
          highlightId: curr.id,
          rotatedIds: [],
          message: `Chép giá trị [${curr.key}] vào nút bị xóa và gỡ nút kế vị cũ → hoàn tất xóa ${key}.`,
          pseudoLine: 7,
          metrics: { comparisons: this.comparisons, rotations: 0 },
        });
      }
      return recordSteps ? { deleted: true, steps } : true;
    }

    _replaceNode(u, v) {
      if (u.parent === null) {
        this.root = v;
      } else if (u === u.parent.left) {
        u.parent.left = v;
      } else {
        u.parent.right = v;
      }
      if (v !== null) {
        v.parent = u.parent;
      }
    }

    /**
     * Iterative height computation (number of edges on longest root-to-leaf path).
     * Empty tree = -1, single node = 0.
     */
    getHeight() {
      if (this.root === null) return -1;
      const queue = [this.root];
      let head = 0;
      let height = -1;
      while (head < queue.length) {
        const levelSize = queue.length - head;
        height++;
        for (let i = 0; i < levelSize; i++) {
          const node = queue[head++];
          if (node.left !== null) queue.push(node.left);
          if (node.right !== null) queue.push(node.right);
        }
      }
      return height;
    }

    traverse(order, recordSteps = false) {
      const result = [];
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        if (recordSteps) {
          steps.push({
            tree: null,
            activeIds: [],
            highlightId: null,
            rotatedIds: [],
            message: 'Cây rỗng, kết quả duyệt là [].',
            pseudoLine: 1,
            metrics: { comparisons: 0, rotations: 0 },
          });
        }
        return recordSteps ? { result, steps } : result;
      }

      const visitedIds = [];
      const pushStep = (node) => {
        visitedIds.push(node.id);
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visitedIds.slice(),
            highlightId: node.id,
            rotatedIds: [],
            message: `Thăm nút [${node.key}] → Kết quả hiện tại: [${result.join(', ')}]`,
            pseudoLine: 2,
            metrics: { comparisons: 0, rotations: 0 },
          });
        }
      };

      if (order === 'preorder') {
        const stack = [this.root];
        while (stack.length > 0) {
          const node = stack.pop();
          result.push(node.key);
          pushStep(node);
          if (node.right !== null) stack.push(node.right);
          if (node.left !== null) stack.push(node.left);
        }
      } else if (order === 'inorder') {
        const stack = [];
        let curr = this.root;
        while (curr !== null || stack.length > 0) {
          while (curr !== null) {
            stack.push(curr);
            curr = curr.left;
          }
          curr = stack.pop();
          result.push(curr.key);
          pushStep(curr);
          curr = curr.right;
        }
      } else if (order === 'postorder') {
        const s1 = [this.root];
        const s2 = [];
        while (s1.length > 0) {
          const node = s1.pop();
          s2.push(node);
          if (node.left !== null) s1.push(node.left);
          if (node.right !== null) s1.push(node.right);
        }
        while (s2.length > 0) {
          const node = s2.pop();
          result.push(node.key);
          pushStep(node);
        }
      } else if (order === 'levelorder') {
        const queue = [this.root];
        let head = 0;
        while (head < queue.length) {
          const node = queue[head++];
          result.push(node.key);
          pushStep(node);
          if (node.left !== null) queue.push(node.left);
          if (node.right !== null) queue.push(node.right);
        }
      }

      return recordSteps ? { result, steps } : result;
    }
  }

  TreeLab.BST = BST;
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/trees/avl.js ===
/**
 * AVL Tree - Iterative Implementation with Parent Pointers
 * Maintains |height(left) - height(right)| <= 1 at every node.
 * Supports LL, RR, LR, RL rotations and step-by-step visualization snapshots.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  class AVLNode {
    constructor(key, id) {
      this.key = key;
      this.id = id;
      this.height = 0; // leaf = 0, null = -1
      this.left = null;
      this.right = null;
      this.parent = null;
    }
  }

  class AVLTree {
    constructor() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    clear() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    resetCounters() {
      this.comparisons = 0;
      this.rotations = 0;
    }

    _h(node) {
      return node === null ? -1 : node.height;
    }

    _bf(node) {
      return node === null ? 0 : this._h(node.left) - this._h(node.right);
    }

    _updateHeight(node) {
      node.height = 1 + Math.max(this._h(node.left), this._h(node.right));
    }

    snapshot() {
      const self = this;
      function clone(node) {
        if (!node) return null;
        return {
          id: node.id,
          key: node.key,
          height: node.height,
          bf: self._bf(node),
          left: clone(node.left),
          right: clone(node.right),
        };
      }
      return clone(this.root);
    }

    _rotateLeft(x) {
      const y = x.right;
      const T2 = y.left;

      y.left = x;
      x.right = T2;
      if (T2 !== null) T2.parent = x;

      y.parent = x.parent;
      if (x.parent === null) {
        this.root = y;
      } else if (x === x.parent.left) {
        x.parent.left = y;
      } else {
        x.parent.right = y;
      }
      x.parent = y;

      this._updateHeight(x);
      this._updateHeight(y);
      this.rotations++;
      return y;
    }

    _rotateRight(y) {
      const x = y.left;
      const T2 = x.right;

      x.right = y;
      y.left = T2;
      if (T2 !== null) T2.parent = y;

      x.parent = y.parent;
      if (y.parent === null) {
        this.root = x;
      } else if (y === y.parent.left) {
        y.parent.left = x;
      } else {
        y.parent.right = x;
      }
      y.parent = x;

      this._updateHeight(y);
      this._updateHeight(x);
      this.rotations++;
      return x;
    }

    search(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let curr = this.root;
      const visited = [];

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `AVL: Tìm kiếm khóa ${key} từ gốc.`,
          pseudoLine: 1,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      while (curr !== null) {
        this.comparisons++;
        visited.push(curr.id);
        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Tìm thấy [${key}] (h=${curr.height}, bf=${this._bf(curr)}).`,
              pseudoLine: 2,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          return recordSteps ? { found: true, node: curr, steps } : true;
        }
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.slice(),
            highlightId: curr.id,
            rotatedIds: [],
            message: `${key} ${key < curr.key ? '<' : '>'} ${curr.key} → rẽ ${key < curr.key ? 'TRÁI' : 'PHẢI'}.`,
            pseudoLine: 3,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.slice(),
          highlightId: null,
          rotatedIds: [],
          message: `Không tìm thấy khóa ${key} trong cây AVL.`,
          pseudoLine: 4,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }
      return recordSteps ? { found: false, node: null, steps } : false;
    }

    insert(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        const node = new AVLNode(key, this.nextId++);
        this.root = node;
        this.size++;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [node.id],
            highlightId: node.id,
            rotatedIds: [],
            message: `Cây AVL rỗng → chèn [${key}] làm gốc (h=0, bf=0).`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { inserted: true, steps } : true;
      }

      let curr = this.root;
      let parent = null;
      const visited = [];

      while (curr !== null) {
        parent = curr;
        visited.push(curr.id);
        this.comparisons++;
        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Khóa ${key} đã tồn tại → bỏ qua.`,
              pseudoLine: 2,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          return recordSteps ? { inserted: false, steps } : false;
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      const newNode = new AVLNode(key, this.nextId++);
      newNode.parent = parent;
      if (key < parent.key) parent.left = newNode;
      else parent.right = newNode;
      this.size++;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.concat([newNode.id]),
          highlightId: newNode.id,
          rotatedIds: [],
          message: `Chèn nút lá [${key}] vào dưới [${parent.key}]. Bắt đầu đi ngược lên kiểm tra hệ số cân bằng.`,
          pseudoLine: 3,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      this._rebalanceUp(parent, steps, true);
      return recordSteps ? { inserted: true, steps } : true;
    }

    delete(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let curr = this.root;
      const visited = [];

      while (curr !== null && curr.key !== key) {
        visited.push(curr.id);
        this.comparisons++;
        curr = key < curr.key ? curr.left : curr.right;
      }

      if (curr === null) {
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited,
            highlightId: null,
            rotatedIds: [],
            message: `Không tìm thấy khóa ${key} để xóa.`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { deleted: false, steps } : false;
      }

      this.comparisons++;
      visited.push(curr.id);

      let rebalanceStart = null;
      if (curr.left === null || curr.right === null) {
        const child = curr.left !== null ? curr.left : curr.right;
        rebalanceStart = curr.parent;
        this._replaceNode(curr, child);
        this.size--;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: rebalanceStart ? [rebalanceStart.id] : [],
            highlightId: rebalanceStart ? rebalanceStart.id : null,
            rotatedIds: [],
            message: `Xóa nút [${key}] (≤ 1 con). Kiểm tra cân bằng từ cha lên gốc.`,
            pseudoLine: 3,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
      } else {
        let succ = curr.right;
        while (succ.left !== null) succ = succ.left;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.concat([succ.id]),
            highlightId: succ.id,
            rotatedIds: [curr.id, succ.id],
            message: `Nút [${key}] có 2 con → thay bằng kế vị [${succ.key}].`,
            pseudoLine: 4,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        curr.key = succ.key;
        rebalanceStart = succ.parent;
        this._replaceNode(succ, succ.right);
        this.size--;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: rebalanceStart ? [rebalanceStart.id] : [],
            highlightId: curr.id,
            rotatedIds: [],
            message: `Đã chép [${curr.key}] và gỡ nút kế vị cũ. Đi ngược lên tái cân bằng AVL.`,
            pseudoLine: 5,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
      }

      if (rebalanceStart !== null) {
        this._rebalanceUp(rebalanceStart, steps, false);
      }
      return recordSteps ? { deleted: true, steps } : true;
    }

    _replaceNode(u, v) {
      if (u.parent === null) this.root = v;
      else if (u === u.parent.left) u.parent.left = v;
      else u.parent.right = v;
      if (v !== null) v.parent = u.parent;
    }

    _rebalanceUp(node, steps, stopAfterRotation) {
      let curr = node;
      while (curr !== null) {
        const oldH = curr.height;
        this._updateHeight(curr);
        const bf = this._bf(curr);

        if (bf > 1) {
          const leftChild = curr.left;
          if (this._bf(leftChild) >= 0) {
            // LL Case
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [curr.id, leftChild.id],
                highlightId: curr.id,
                rotatedIds: [curr.id, leftChild.id],
                message: `Mất cân bằng tại [${curr.key}] (bf=${bf}, trường hợp LL) → Xoay PHẢI.`,
                pseudoLine: 6,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            curr = this._rotateRight(curr);
          } else {
            // LR Case
            const lrGrand = leftChild.right;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [curr.id, leftChild.id, lrGrand.id],
                highlightId: curr.id,
                rotatedIds: [curr.id, leftChild.id, lrGrand.id],
                message: `Mất cân bằng tại [${curr.key}] (bf=${bf}, trường hợp LR) → Xoay TRÁI tại [${leftChild.key}] rồi xoay PHẢI tại [${curr.key}].`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            this._rotateLeft(leftChild);
            curr = this._rotateRight(curr);
          }
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [curr.id],
              highlightId: curr.id,
              rotatedIds: [curr.id],
              message: `Sau xoay: [${curr.key}] trở thành gốc cây con (bf=${this._bf(curr)}).`,
              pseudoLine: 8,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          if (stopAfterRotation) break;
        } else if (bf < -1) {
          const rightChild = curr.right;
          if (this._bf(rightChild) <= 0) {
            // RR Case
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [curr.id, rightChild.id],
                highlightId: curr.id,
                rotatedIds: [curr.id, rightChild.id],
                message: `Mất cân bằng tại [${curr.key}] (bf=${bf}, trường hợp RR) → Xoay TRÁI.`,
                pseudoLine: 6,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            curr = this._rotateLeft(curr);
          } else {
            // RL Case
            const rlGrand = rightChild.left;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [curr.id, rightChild.id, rlGrand.id],
                highlightId: curr.id,
                rotatedIds: [curr.id, rightChild.id, rlGrand.id],
                message: `Mất cân bằng tại [${curr.key}] (bf=${bf}, trường hợp RL) → Xoay PHẢI tại [${rightChild.key}] rồi xoay TRÁI tại [${curr.key}].`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            this._rotateRight(rightChild);
            curr = this._rotateLeft(curr);
          }
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [curr.id],
              highlightId: curr.id,
              rotatedIds: [curr.id],
              message: `Sau xoay: [${curr.key}] trở thành gốc cây con (bf=${this._bf(curr)}).`,
              pseudoLine: 8,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          if (stopAfterRotation) break;
        } else if (curr.height === oldH && stopAfterRotation) {
          // Height didn't change on insert -> ancestors unaffected
          break;
        }

        curr = curr.parent;
      }
    }

    getHeight() {
      return this.root === null ? -1 : this.root.height;
    }

    traverse(order, recordSteps = false) {
      return TreeLab.BST.prototype.traverse.call(this, order, recordSteps);
    }
  }

  TreeLab.AVLTree = AVLTree;
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/trees/rbtree.js ===
/**
 * Red-Black Tree (CLRS Iterative Implementation with NIL Sentinel)
 * Maintains all 5 Red-Black invariants across insertion and deletion.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  const RED = 'RED';
  const BLACK = 'BLACK';

  class RBNode {
    constructor(key, color, id, nil) {
      this.key = key;
      this.color = color;
      this.id = id;
      this.left = nil || null;
      this.right = nil || null;
      this.parent = nil || null;
    }
  }

  class RedBlackTree {
    constructor() {
      this.NIL = new RBNode(null, BLACK, 0, null);
      this.NIL.left = this.NIL;
      this.NIL.right = this.NIL;
      this.NIL.parent = this.NIL;
      this.root = this.NIL;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    clear() {
      this.root = this.NIL;
      this.NIL.parent = this.NIL;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    resetCounters() {
      this.comparisons = 0;
      this.rotations = 0;
    }

    snapshot() {
      const NIL = this.NIL;
      function clone(node) {
        if (!node || node === NIL) return null;
        return {
          id: node.id,
          key: node.key,
          color: node.color,
          left: clone(node.left),
          right: clone(node.right),
        };
      }
      return clone(this.root);
    }

    _rotateLeft(x) {
      const y = x.right;
      x.right = y.left;
      if (y.left !== this.NIL) {
        y.left.parent = x;
      }
      y.parent = x.parent;
      if (x.parent === this.NIL) {
        this.root = y;
      } else if (x === x.parent.left) {
        x.parent.left = y;
      } else {
        x.parent.right = y;
      }
      y.left = x;
      x.parent = y;
      this.rotations++;
    }

    _rotateRight(y) {
      const x = y.left;
      y.left = x.right;
      if (x.right !== this.NIL) {
        x.right.parent = y;
      }
      x.parent = y.parent;
      if (y.parent === this.NIL) {
        this.root = x;
      } else if (y === y.parent.right) {
        y.parent.right = x;
      } else {
        y.parent.left = x;
      }
      x.right = y;
      y.parent = x;
      this.rotations++;
    }

    search(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let curr = this.root;
      const visited = [];

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `Đỏ-Đen: Tìm kiếm khóa ${key} từ gốc.`,
          pseudoLine: 1,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      while (curr !== this.NIL) {
        this.comparisons++;
        visited.push(curr.id);
        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Tìm thấy [${key}] (màu ${curr.color === RED ? 'ĐỎ' : 'ĐEN'}).`,
              pseudoLine: 2,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          return recordSteps ? { found: true, node: curr, steps } : true;
        }
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited.slice(),
            highlightId: curr.id,
            rotatedIds: [],
            message: `${key} ${key < curr.key ? '<' : '>'} ${curr.key} → rẽ ${key < curr.key ? 'TRÁI' : 'PHẢI'}.`,
            pseudoLine: 3,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.slice(),
          highlightId: null,
          rotatedIds: [],
          message: `Gặp lá NIL đen → không tìm thấy khóa ${key}.`,
          pseudoLine: 4,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }
      return recordSteps ? { found: false, node: null, steps } : false;
    }

    insert(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let y = this.NIL;
      let x = this.root;
      const visited = [];

      while (x !== this.NIL) {
        y = x;
        visited.push(x.id);
        this.comparisons++;
        if (key === x.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: x.id,
              rotatedIds: [],
              message: `Khóa ${key} đã tồn tại → bỏ qua.`,
              pseudoLine: 2,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          return recordSteps ? { inserted: false, steps } : false;
        }
        x = key < x.key ? x.left : x.right;
      }

      const z = new RBNode(key, RED, this.nextId++, this.NIL);
      z.parent = y;
      if (y === this.NIL) {
        this.root = z;
      } else if (z.key < y.key) {
        y.left = z;
      } else {
        y.right = z;
      }
      this.size++;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.concat([z.id]),
          highlightId: z.id,
          rotatedIds: [],
          message: `Chèn nút ĐỎ [${key}] như BST thường. Kiểm tra vi phạm quy tắc Đỏ-Đen.`,
          pseudoLine: 3,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      this._insertFixup(z, steps);
      return recordSteps ? { inserted: true, steps } : true;
    }

    _insertFixup(z, steps) {
      while (z.parent.color === RED) {
        if (z.parent === z.parent.parent.left) {
          const uncle = z.parent.parent.right;
          if (uncle.color === RED) {
            // Case 1: Uncle is RED -> recolor
            z.parent.color = BLACK;
            uncle.color = BLACK;
            z.parent.parent.color = RED;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [z.id, z.parent.id, uncle.id, z.parent.parent.id],
                highlightId: z.parent.parent.id,
                rotatedIds: [],
                message: `Case 1 (Chú [${uncle.key}] ĐỎ): Đổi màu cha & chú sang ĐEN, ông [${z.parent.parent.key}] sang ĐỎ.`,
                pseudoLine: 5,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            z = z.parent.parent;
          } else {
            if (z === z.parent.right) {
              // Case 2: Triangle -> left rotate parent
              z = z.parent;
              this._rotateLeft(z);
              if (steps) {
                steps.push({
                  tree: this.snapshot(),
                  activeIds: [z.id, z.parent.id],
                  highlightId: z.parent.id,
                  rotatedIds: [z.id, z.parent.id],
                  message: `Case 2 (Tam giác Trái-Phải, chú ĐEN): Xoay TRÁI tại [${z.key}] đưa về đường thẳng.`,
                  pseudoLine: 6,
                  metrics: { comparisons: this.comparisons, rotations: this.rotations },
                });
              }
            }
            // Case 3: Line -> recolor + right rotate grandparent
            z.parent.color = BLACK;
            z.parent.parent.color = RED;
            const gp = z.parent.parent;
            this._rotateRight(gp);
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [z.parent.id, gp.id],
                highlightId: z.parent.id,
                rotatedIds: [z.parent.id, gp.id],
                message: `Case 3 (Đường thẳng, chú ĐEN): Đổi màu cha ĐEN, ông [${gp.key}] ĐỎ và xoay PHẢI.`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
        } else {
          // Symmetric right cases
          const uncle = z.parent.parent.left;
          if (uncle.color === RED) {
            z.parent.color = BLACK;
            uncle.color = BLACK;
            z.parent.parent.color = RED;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [z.id, z.parent.id, uncle.id, z.parent.parent.id],
                highlightId: z.parent.parent.id,
                rotatedIds: [],
                message: `Case 1 (Chú [${uncle.key}] ĐỎ): Đổi màu cha & chú sang ĐEN, ông [${z.parent.parent.key}] sang ĐỎ.`,
                pseudoLine: 5,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
            z = z.parent.parent;
          } else {
            if (z === z.parent.left) {
              z = z.parent;
              this._rotateRight(z);
              if (steps) {
                steps.push({
                  tree: this.snapshot(),
                  activeIds: [z.id, z.parent.id],
                  highlightId: z.parent.id,
                  rotatedIds: [z.id, z.parent.id],
                  message: `Case 2 (Tam giác Phải-Trái, chú ĐEN): Xoay PHẢI tại [${z.key}] đưa về đường thẳng.`,
                  pseudoLine: 6,
                  metrics: { comparisons: this.comparisons, rotations: this.rotations },
                });
              }
            }
            z.parent.color = BLACK;
            z.parent.parent.color = RED;
            const gp = z.parent.parent;
            this._rotateLeft(gp);
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [z.parent.id, gp.id],
                highlightId: z.parent.id,
                rotatedIds: [z.parent.id, gp.id],
                message: `Case 3 (Đường thẳng, chú ĐEN): Đổi màu cha ĐEN, ông [${gp.key}] ĐỎ và xoay TRÁI.`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
        }
      }

      if (this.root.color !== BLACK) {
        this.root.color = BLACK;
        if (steps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [this.root.id],
            highlightId: this.root.id,
            rotatedIds: [],
            message: `Tô màu ĐEN cho nút gốc [${this.root.key}] để giữ bất biến Đỏ-Đen.`,
            pseudoLine: 8,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
      }
    }

    _transplant(u, v) {
      if (u.parent === this.NIL) {
        this.root = v;
      } else if (u === u.parent.left) {
        u.parent.left = v;
      } else {
        u.parent.right = v;
      }
      v.parent = u.parent;
    }

    _minimum(x) {
      while (x.left !== this.NIL) {
        x = x.left;
      }
      return x;
    }

    delete(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      let z = this.root;
      const visited = [];

      while (z !== this.NIL && z.key !== key) {
        visited.push(z.id);
        this.comparisons++;
        z = key < z.key ? z.left : z.right;
      }

      if (z === this.NIL) {
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visited,
            highlightId: null,
            rotatedIds: [],
            message: `Không tìm thấy khóa ${key} để xóa.`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { deleted: false, steps } : false;
      }

      this.comparisons++;
      visited.push(z.id);

      let y = z;
      let yOriginalColor = y.color;
      let x;

      if (z.left === this.NIL) {
        x = z.right;
        this._transplant(z, z.right);
      } else if (z.right === this.NIL) {
        x = z.left;
        this._transplant(z, z.left);
      } else {
        y = this._minimum(z.right);
        yOriginalColor = y.color;
        x = y.right;
        if (y.parent === z) {
          x.parent = y;
        } else {
          this._transplant(y, y.right);
          y.right = z.right;
          y.right.parent = y;
        }
        this._transplant(z, y);
        y.left = z.left;
        y.left.parent = y;
        y.color = z.color;
      }

      this.size--;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: x !== this.NIL ? [x.id] : [],
          highlightId: x !== this.NIL ? x.id : null,
          rotatedIds: [],
          message:
            yOriginalColor === BLACK
              ? `Xóa khóa ${key} (nút bị rút màu ĐEN) → cần RB-Delete-Fixup để khôi phục black-height.`
              : `Xóa khóa ${key} (nút bị rút màu ĐỎ) → không ảnh hưởng black-height.`,
          pseudoLine: 3,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      if (yOriginalColor === BLACK) {
        this._deleteFixup(x, steps);
      }
      this.NIL.parent = this.NIL;
      return recordSteps ? { deleted: true, steps } : true;
    }

    _deleteFixup(x, steps) {
      while (x !== this.root && x.color === BLACK) {
        if (x === x.parent.left) {
          let w = x.parent.right;
          if (w.color === RED) {
            w.color = BLACK;
            x.parent.color = RED;
            this._rotateLeft(x.parent);
            w = x.parent.right;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [x.parent.id],
                highlightId: x.parent.id,
                rotatedIds: [x.parent.id],
                message: `Delete-Fixup Case 1 (anh em ĐỎ): Đổi màu & xoay TRÁI.`,
                pseudoLine: 4,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
          if (w.left.color === BLACK && w.right.color === BLACK) {
            w.color = RED;
            x = x.parent;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: x !== this.NIL ? [x.id] : [],
                highlightId: x !== this.NIL ? x.id : null,
                rotatedIds: [],
                message: `Delete-Fixup Case 2 (2 con của anh em ĐEN): Tô anh em ĐỎ, đẩy đen kép lên cha.`,
                pseudoLine: 5,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          } else {
            if (w.right.color === BLACK) {
              w.left.color = BLACK;
              w.color = RED;
              this._rotateRight(w);
              w = x.parent.right;
              if (steps) {
                steps.push({
                  tree: this.snapshot(),
                  activeIds: [w.id],
                  highlightId: w.id,
                  rotatedIds: [w.id],
                  message: `Delete-Fixup Case 3: Xoay PHẢI tại anh em đưa về Case 4.`,
                  pseudoLine: 6,
                  metrics: { comparisons: this.comparisons, rotations: this.rotations },
                });
              }
            }
            w.color = x.parent.color;
            x.parent.color = BLACK;
            w.right.color = BLACK;
            this._rotateLeft(x.parent);
            x = this.root;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [w.id],
                highlightId: w.id,
                rotatedIds: [w.id],
                message: `Delete-Fixup Case 4: Xoay TRÁI tại cha và kết thúc fixup.`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
        } else {
          let w = x.parent.left;
          if (w.color === RED) {
            w.color = BLACK;
            x.parent.color = RED;
            this._rotateRight(x.parent);
            w = x.parent.left;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [x.parent.id],
                highlightId: x.parent.id,
                rotatedIds: [x.parent.id],
                message: `Delete-Fixup Case 1 (anh em ĐỎ): Đổi màu & xoay PHẢI.`,
                pseudoLine: 4,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
          if (w.right.color === BLACK && w.left.color === BLACK) {
            w.color = RED;
            x = x.parent;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: x !== this.NIL ? [x.id] : [],
                highlightId: x !== this.NIL ? x.id : null,
                rotatedIds: [],
                message: `Delete-Fixup Case 2 (2 con của anh em ĐEN): Tô anh em ĐỎ, đẩy đen kép lên cha.`,
                pseudoLine: 5,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          } else {
            if (w.left.color === BLACK) {
              w.right.color = BLACK;
              w.color = RED;
              this._rotateLeft(w);
              w = x.parent.left;
              if (steps) {
                steps.push({
                  tree: this.snapshot(),
                  activeIds: [w.id],
                  highlightId: w.id,
                  rotatedIds: [w.id],
                  message: `Delete-Fixup Case 3: Xoay TRÁI tại anh em đưa về Case 4.`,
                  pseudoLine: 6,
                  metrics: { comparisons: this.comparisons, rotations: this.rotations },
                });
              }
            }
            w.color = x.parent.color;
            x.parent.color = BLACK;
            w.left.color = BLACK;
            this._rotateRight(x.parent);
            x = this.root;
            if (steps) {
              steps.push({
                tree: this.snapshot(),
                activeIds: [w.id],
                highlightId: w.id,
                rotatedIds: [w.id],
                message: `Delete-Fixup Case 4: Xoay PHẢI tại cha và kết thúc fixup.`,
                pseudoLine: 7,
                metrics: { comparisons: this.comparisons, rotations: this.rotations },
              });
            }
          }
        }
      }
      x.color = BLACK;
    }

    getHeight() {
      if (this.root === this.NIL) return -1;
      const queue = [this.root];
      let head = 0;
      let height = -1;
      while (head < queue.length) {
        const levelSize = queue.length - head;
        height++;
        for (let i = 0; i < levelSize; i++) {
          const node = queue[head++];
          if (node.left !== this.NIL) queue.push(node.left);
          if (node.right !== this.NIL) queue.push(node.right);
        }
      }
      return height;
    }

    traverse(order, recordSteps = false) {
      const result = [];
      const steps = recordSteps ? [] : null;
      const NIL = this.NIL;
      if (this.root === NIL) {
        if (recordSteps) {
          steps.push({
            tree: null,
            activeIds: [],
            highlightId: null,
            rotatedIds: [],
            message: 'Cây rỗng, kết quả duyệt là [].',
            pseudoLine: 1,
            metrics: { comparisons: 0, rotations: 0 },
          });
        }
        return recordSteps ? { result, steps } : result;
      }

      const visitedIds = [];
      const pushStep = (node) => {
        visitedIds.push(node.id);
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: visitedIds.slice(),
            highlightId: node.id,
            rotatedIds: [],
            message: `Thăm nút [${node.key}] (${node.color === RED ? 'ĐỎ' : 'ĐEN'}) → [${result.join(', ')}]`,
            pseudoLine: 2,
            metrics: { comparisons: 0, rotations: 0 },
          });
        }
      };

      if (order === 'preorder') {
        const stack = [this.root];
        while (stack.length > 0) {
          const node = stack.pop();
          result.push(node.key);
          pushStep(node);
          if (node.right !== NIL) stack.push(node.right);
          if (node.left !== NIL) stack.push(node.left);
        }
      } else if (order === 'inorder') {
        const stack = [];
        let curr = this.root;
        while (curr !== NIL || stack.length > 0) {
          while (curr !== NIL) {
            stack.push(curr);
            curr = curr.left;
          }
          curr = stack.pop();
          result.push(curr.key);
          pushStep(curr);
          curr = curr.right;
        }
      } else if (order === 'postorder') {
        const s1 = [this.root];
        const s2 = [];
        while (s1.length > 0) {
          const node = s1.pop();
          s2.push(node);
          if (node.left !== NIL) s1.push(node.left);
          if (node.right !== NIL) s1.push(node.right);
        }
        while (s2.length > 0) {
          const node = s2.pop();
          result.push(node.key);
          pushStep(node);
        }
      } else if (order === 'levelorder') {
        const queue = [this.root];
        let head = 0;
        while (head < queue.length) {
          const node = queue[head++];
          result.push(node.key);
          pushStep(node);
          if (node.left !== NIL) queue.push(node.left);
          if (node.right !== NIL) queue.push(node.right);
        }
      }

      return recordSteps ? { result, steps } : result;
    }
  }

  TreeLab.RedBlackTree = RedBlackTree;
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/trees/splay.js ===
/**
 * Splay Tree - Bottom-up Iterative Implementation with Parent Pointers
 * Self-adjusting BST achieving O(log n) amortized time per operation
 * via Zig, Zig-Zig, and Zig-Zag splay steps.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  class SplayNode {
    constructor(key, id) {
      this.key = key;
      this.id = id;
      this.left = null;
      this.right = null;
      this.parent = null;
    }
  }

  class SplayTree {
    constructor() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    clear() {
      this.root = null;
      this.size = 0;
      this.nextId = 1;
      this.comparisons = 0;
      this.rotations = 0;
    }

    resetCounters() {
      this.comparisons = 0;
      this.rotations = 0;
    }

    snapshot() {
      function clone(node) {
        if (!node) return null;
        return {
          id: node.id,
          key: node.key,
          left: clone(node.left),
          right: clone(node.right),
        };
      }
      return clone(this.root);
    }

    _rotateLeft(x) {
      const y = x.right;
      x.right = y.left;
      if (y.left !== null) y.left.parent = x;
      y.parent = x.parent;
      if (x.parent === null) this.root = y;
      else if (x === x.parent.left) x.parent.left = y;
      else x.parent.right = y;
      y.left = x;
      x.parent = y;
      this.rotations++;
    }

    _rotateRight(y) {
      const x = y.left;
      y.left = x.right;
      if (x.right !== null) x.right.parent = y;
      x.parent = y.parent;
      if (y.parent === null) this.root = x;
      else if (y === y.parent.left) y.parent.left = x;
      else y.parent.right = x;
      x.right = y;
      y.parent = x;
      this.rotations++;
    }

    _splay(x, steps) {
      while (x.parent !== null) {
        const p = x.parent;
        const g = p.parent;
        if (g === null) {
          // Zig step
          if (x === p.left) {
            this._rotateRight(p);
          } else {
            this._rotateLeft(p);
          }
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [x.id, p.id],
              highlightId: x.id,
              rotatedIds: [x.id, p.id],
              message: `Zig: Xoay đơn đưa [${x.key}] lên làm gốc.`,
              pseudoLine: 5,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
        } else if (x === p.left && p === g.left) {
          // Zig-Zig (Left-Left)
          this._rotateRight(g);
          this._rotateRight(p);
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [x.id, p.id, g.id],
              highlightId: x.id,
              rotatedIds: [x.id, p.id, g.id],
              message: `Zig-Zig (Trái-Trái): Xoay PHẢI tại ông [${g.key}] rồi cha [${p.key}] để kéo [${x.key}] lên.`,
              pseudoLine: 6,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
        } else if (x === p.right && p === g.right) {
          // Zig-Zig (Right-Right)
          this._rotateLeft(g);
          this._rotateLeft(p);
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [x.id, p.id, g.id],
              highlightId: x.id,
              rotatedIds: [x.id, p.id, g.id],
              message: `Zig-Zig (Phải-Phải): Xoay TRÁI tại ông [${g.key}] rồi cha [${p.key}] để kéo [${x.key}] lên.`,
              pseudoLine: 6,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
        } else if (x === p.right && p === g.left) {
          // Zig-Zag (Left-Right)
          this._rotateLeft(p);
          this._rotateRight(g);
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [x.id, p.id, g.id],
              highlightId: x.id,
              rotatedIds: [x.id, p.id, g.id],
              message: `Zig-Zag (Trái-Phải): Xoay TRÁI tại [${p.key}] rồi xoay PHẢI tại [${g.key}].`,
              pseudoLine: 7,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
        } else {
          // Zig-Zag (Right-Left)
          this._rotateRight(p);
          this._rotateLeft(g);
          if (steps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: [x.id, p.id, g.id],
              highlightId: x.id,
              rotatedIds: [x.id, p.id, g.id],
              message: `Zig-Zag (Phải-Trái): Xoay PHẢI tại [${p.key}] rồi xoay TRÁI tại [${g.key}].`,
              pseudoLine: 7,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
        }
      }
    }

    search(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        if (recordSteps) {
          steps.push({
            tree: null,
            activeIds: [],
            highlightId: null,
            rotatedIds: [],
            message: `Cây Splay rỗng → không tìm thấy ${key}.`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { found: false, node: null, steps } : false;
      }

      let curr = this.root;
      let last = curr;
      const visited = [];

      while (curr !== null) {
        last = curr;
        visited.push(curr.id);
        this.comparisons++;
        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Tìm thấy [${key}] → bắt đầu Splay [${key}] lên gốc.`,
              pseudoLine: 3,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          this._splay(curr, steps);
          return recordSteps ? { found: true, node: curr, steps } : true;
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.slice(),
          highlightId: last.id,
          rotatedIds: [],
          message: `Không thấy ${key} → Splay nút truy cập cuối [${last.key}] lên gốc để giữ chi phí khấu hao O(log n).`,
          pseudoLine: 4,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }
      this._splay(last, steps);
      return recordSteps ? { found: false, node: null, steps } : false;
    }

    insert(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        const node = new SplayNode(key, this.nextId++);
        this.root = node;
        this.size++;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [node.id],
            highlightId: node.id,
            rotatedIds: [],
            message: `Cây Splay rỗng → chèn [${key}] làm gốc.`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { inserted: true, steps } : true;
      }

      let curr = this.root;
      let parent = null;
      const visited = [];

      while (curr !== null) {
        parent = curr;
        visited.push(curr.id);
        this.comparisons++;
        if (key === curr.key) {
          if (recordSteps) {
            steps.push({
              tree: this.snapshot(),
              activeIds: visited.slice(),
              highlightId: curr.id,
              rotatedIds: [],
              message: `Khóa ${key} đã tồn tại → Splay [${key}] lên gốc.`,
              pseudoLine: 2,
              metrics: { comparisons: this.comparisons, rotations: this.rotations },
            });
          }
          this._splay(curr, steps);
          return recordSteps ? { inserted: false, steps } : false;
        }
        curr = key < curr.key ? curr.left : curr.right;
      }

      const newNode = new SplayNode(key, this.nextId++);
      newNode.parent = parent;
      if (key < parent.key) parent.left = newNode;
      else parent.right = newNode;
      this.size++;

      if (recordSteps) {
        steps.push({
          tree: this.snapshot(),
          activeIds: visited.concat([newNode.id]),
          highlightId: newNode.id,
          rotatedIds: [],
          message: `Chèn nút [${key}] dưới [${parent.key}], sau đó Splay [${key}] lên gốc.`,
          pseudoLine: 3,
          metrics: { comparisons: this.comparisons, rotations: this.rotations },
        });
      }

      this._splay(newNode, steps);
      return recordSteps ? { inserted: true, steps } : true;
    }

    delete(key, recordSteps = false) {
      const steps = recordSteps ? [] : null;
      if (this.root === null) {
        if (recordSteps) {
          steps.push({
            tree: null,
            activeIds: [],
            highlightId: null,
            rotatedIds: [],
            message: `Cây Splay rỗng → không thể xóa ${key}.`,
            pseudoLine: 1,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        return recordSteps ? { deleted: false, steps } : false;
      }

      // First search (which splays target or closest node to root)
      const searchRes = this.search(key, recordSteps);
      if (recordSteps) {
        for (let i = 0; i < searchRes.steps.length; i++) {
          steps.push(searchRes.steps[i]);
        }
      }

      if (this.root.key !== key) {
        return recordSteps ? { deleted: false, steps } : false;
      }

      const L = this.root.left;
      const R = this.root.right;
      if (L !== null) L.parent = null;
      if (R !== null) R.parent = null;
      this.size--;

      if (L === null) {
        this.root = R;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: R ? [R.id] : [],
            highlightId: R ? R.id : null,
            rotatedIds: [],
            message: `Gỡ gốc [${key}] (không có cây con trái) → cây con phải trở thành cây mới.`,
            pseudoLine: 4,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
      } else {
        this.root = L;
        let maxLeft = L;
        while (maxLeft.right !== null) {
          maxLeft = maxLeft.right;
        }
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [maxLeft.id],
            highlightId: maxLeft.id,
            rotatedIds: [],
            message: `Gỡ gốc [${key}], Splay nút lớn nhất của cây trái [${maxLeft.key}] lên làm gốc mới rồi nối cây phải.`,
            pseudoLine: 4,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
        this._splay(maxLeft, steps);
        this.root.right = R;
        if (R !== null) R.parent = this.root;
        if (recordSteps) {
          steps.push({
            tree: this.snapshot(),
            activeIds: [this.root.id],
            highlightId: this.root.id,
            rotatedIds: [],
            message: `Hoàn tất nối cây con phải vào [${this.root.key}] → xóa ${key} xong.`,
            pseudoLine: 8,
            metrics: { comparisons: this.comparisons, rotations: this.rotations },
          });
        }
      }

      return recordSteps ? { deleted: true, steps } : true;
    }

    getHeight() {
      return TreeLab.BST.prototype.getHeight.call(this);
    }

    traverse(order, recordSteps = false) {
      return TreeLab.BST.prototype.traverse.call(this, order, recordSteps);
    }
  }

  TreeLab.SplayTree = SplayTree;
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/tests.js ===
/**
 * Correctness Test Suite & Structural Invariant Validators
 * Includes Known-Answer Tests (Unit Tests) and Randomized Differential Tests.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function verifyBST(tree, isRB = false) {
    const NIL = isRB ? tree.NIL : null;
    let count = 0;

    function dfs(node, min, max, expectedParent) {
      if (node === NIL) return;
      if (node.parent !== expectedParent) {
        throw new Error(`Parent pointer mismatch at key ${node.key}`);
      }
      if (min !== null && node.key <= min) {
        throw new Error(`BST violation: ${node.key} <= ${min}`);
      }
      if (max !== null && node.key >= max) {
        throw new Error(`BST violation: ${node.key} >= ${max}`);
      }
      count++;
      dfs(node.left, min, node.key, node);
      dfs(node.right, node.key, max, node);
    }

    dfs(tree.root, null, null, isRB ? NIL : null);
    if (count !== tree.size) {
      throw new Error(`Size mismatch: expected ${count}, got ${tree.size}`);
    }
  }

  function verifyAVL(tree) {
    verifyBST(tree, false);
    function checkHeight(node) {
      if (node === null) return -1;
      const lh = checkHeight(node.left);
      const rh = checkHeight(node.right);
      const expectedH = 1 + Math.max(lh, rh);
      if (node.height !== expectedH) {
        throw new Error(`AVL height mismatch at ${node.key}: expected ${expectedH}, got ${node.height}`);
      }
      if (Math.abs(lh - rh) > 1) {
        throw new Error(`AVL balance violated at ${node.key}: bf = ${lh - rh}`);
      }
      return expectedH;
    }
    checkHeight(tree.root);
  }

  function verifyRB(tree) {
    verifyBST(tree, true);
    const NIL = tree.NIL;
    if (NIL.color !== 'BLACK') {
      throw new Error('RB invariant failed: NIL must be BLACK');
    }
    if (tree.root !== NIL && tree.root.color !== 'BLACK') {
      throw new Error(`RB invariant failed: root [${tree.root.key}] is ${tree.root.color}`);
    }

    function checkRB(node) {
      if (node === NIL) return 1;
      if (node.color !== 'RED' && node.color !== 'BLACK') {
        throw new Error(`Invalid color ${node.color} at ${node.key}`);
      }
      if (node.color === 'RED') {
        if (node.left.color === 'RED' || node.right.color === 'RED') {
          throw new Error(`RB red-red violation at ${node.key}`);
        }
      }
      const lbh = checkRB(node.left);
      const rbh = checkRB(node.right);
      if (lbh !== rbh) {
        throw new Error(`RB black-height mismatch at ${node.key}: left=${lbh}, right=${rbh}`);
      }
      return lbh + (node.color === 'BLACK' ? 1 : 0);
    }
    checkRB(tree.root);
  }

  function verifySplay(tree) {
    verifyBST(tree, false);
  }

  function runAllTests() {
    const results = [];

    function runCase(name, category, fn) {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      try {
        const detail = fn();
        const dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
        results.push({ name, category, passed: true, detail: detail || 'Đạt chuẩn', timeMs: dt });
      } catch (err) {
        const dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
        results.push({ name, category, passed: false, detail: err.message, timeMs: dt });
      }
    }

    // 1. Known-Answer Unit Tests: BST Operations & 4 Traversals
    runCase('BST: Chèn, Tìm kiếm & 4 phép duyệt (đáp án biết trước)', 'Đáp án mẫu', () => {
      const bst = new TreeLab.BST();
      [50, 30, 70, 20, 40, 60, 80].forEach((k) => bst.insert(k));
      verifyBST(bst);
      if (bst.getHeight() !== 2) throw new Error(`Expected height 2, got ${bst.getHeight()}`);
      if (!arraysEqual(bst.traverse('preorder'), [50, 30, 20, 40, 70, 60, 80])) {
        throw new Error('Preorder mismatch');
      }
      if (!arraysEqual(bst.traverse('inorder'), [20, 30, 40, 50, 60, 70, 80])) {
        throw new Error('Inorder mismatch');
      }
      if (!arraysEqual(bst.traverse('postorder'), [20, 40, 30, 60, 80, 70, 50])) {
        throw new Error('Postorder mismatch');
      }
      if (!arraysEqual(bst.traverse('levelorder'), [50, 30, 70, 20, 40, 60, 80])) {
        throw new Error('Levelorder mismatch');
      }
      if (!bst.search(60) || bst.search(99)) throw new Error('Search mismatch');

      // Delete leaf (20), 1-child/2-child (30, 50)
      if (!bst.delete(20) || !bst.delete(30) || !bst.delete(50) || bst.delete(999)) {
        throw new Error('Delete return mismatch');
      }
      verifyBST(bst);
      if (!arraysEqual(bst.traverse('inorder'), [40, 60, 70, 80])) {
        throw new Error('Inorder after delete mismatch');
      }
      return 'Pre/In/Post/Level-order, height=2, delete 3 trường hợp đều khớp.';
    });

    // 2. Known-Answer Unit Tests: AVL 4 Rotation Types (LL, RR, LR, RL)
    runCase('AVL: 4 trường hợp xoay (LL, RR, LR, RL) & xóa lan truyền', 'Đáp án mẫu', () => {
      const cases = [
        { name: 'LL', keys: [30, 20, 10] },
        { name: 'RR', keys: [10, 20, 30] },
        { name: 'LR', keys: [30, 10, 20] },
        { name: 'RL', keys: [10, 30, 20] },
      ];
      for (const c of cases) {
        const avl = new TreeLab.AVLTree();
        c.keys.forEach((k) => avl.insert(k));
        verifyAVL(avl);
        if (avl.root.key !== 20 || avl.getHeight() !== 1) {
          throw new Error(`AVL ${c.name} failed: root=${avl.root.key}, h=${avl.getHeight()}`);
        }
      }
      // Ascending 1..15 height check
      const avl15 = new TreeLab.AVLTree();
      for (let i = 1; i <= 15; i++) avl15.insert(i);
      verifyAVL(avl15);
      if (avl15.getHeight() !== 3) {
        throw new Error(`Expected perfect height 3 for 15 keys, got ${avl15.getHeight()}`);
      }
      [1, 2, 3, 4, 8, 12].forEach((k) => avl15.delete(k));
      verifyAVL(avl15);
      return 'LL/RR/LR/RL xoay chuẩn xác; chèn 1..15 đạt h=3; xóa bảo toàn |bf|≤1.';
    });

    // 3. Known-Answer Unit Tests: Red-Black Tree 5 Invariants
    runCase('Đỏ-Đen: Kiểm chứng 5 bất biến khi chèn & xóa', 'Đáp án mẫu', () => {
      const rb = new TreeLab.RedBlackTree();
      [10, 20, 30, 15, 25, 5, 1, 12, 18, 22].forEach((k) => rb.insert(k));
      verifyRB(rb);
      if (!arraysEqual(rb.traverse('inorder'), [1, 5, 10, 12, 15, 18, 20, 22, 25, 30])) {
        throw new Error('RB inorder mismatch');
      }
      [10, 1, 20, 15, 30].forEach((k) => {
        if (!rb.delete(k)) throw new Error(`Failed to delete ${k}`);
        verifyRB(rb);
      });
      if (!arraysEqual(rb.traverse('inorder'), [5, 12, 18, 22, 25])) {
        throw new Error('RB inorder after deletes mismatch');
      }
      return 'Toàn bộ 5 bất biến Đỏ-Đen (gốc đen, không đỏ-đỏ, black-height) thỏa mãn.';
    });

    // 4. Known-Answer Unit Tests: Splay Tree Zig / Zig-Zig / Zig-Zag
    runCase('Splay: Kéo nút truy cập lên gốc (Zig, Zig-Zig, Zig-Zag)', 'Đáp án mẫu', () => {
      const splay = new TreeLab.SplayTree();
      [1, 2, 3, 4, 5, 6, 7].forEach((k) => splay.insert(k));
      verifySplay(splay);
      if (splay.root.key !== 7) throw new Error('Expected last inserted 7 at root');
      splay.search(1);
      verifySplay(splay);
      if (splay.root.key !== 1) throw new Error('Expected searched 1 splayed to root');
      if (splay.getHeight() >= 6) throw new Error(`Expected Zig-Zig to compress height, got ${splay.getHeight()}`);
      splay.delete(4);
      verifySplay(splay);
      if (splay.search(4)) throw new Error('4 should be deleted');
      return `Tìm kiếm 1 kéo về gốc và nén chiều cao xuống ${splay.getHeight()}; xóa 4 chuẩn xác.`;
    });

    // 5. Differential Randomized Stress Tests (1,200 mixed ops vs Set oracle)
    const treeSpecs = [
      { label: 'BST', Ctor: TreeLab.BST, verify: verifyBST },
      { label: 'AVL', Ctor: TreeLab.AVLTree, verify: verifyAVL },
      { label: 'Đỏ-Đen', Ctor: TreeLab.RedBlackTree, verify: verifyRB },
      { label: 'Splay', Ctor: TreeLab.SplayTree, verify: verifySplay },
    ];

    treeSpecs.forEach((spec, idx) => {
      runCase(`${spec.label}: Kiểm thử ngẫu nhiên 1.200 thao tác hỗn hợp (Oracle Set)`, 'Kiểm thử ngẫu nhiên', () => {
        const rand = TreeLab.PRNG.createPRNG(20260707 + idx * 101);
        const tree = new spec.Ctor();
        const oracle = new Set();
        const ops = 1200;

        for (let i = 0; i < ops; i++) {
          const key = Math.floor(rand() * 250) + 1;
          const r = rand();
          if (r < 0.5) {
            const res = tree.insert(key);
            const exp = !oracle.has(key);
            oracle.add(key);
            if (res !== exp) {
              throw new Error(`Insert(${key}) mismatch at step ${i}: got ${res}, expected ${exp}`);
            }
          } else if (r < 0.78) {
            const res = tree.search(key);
            const exp = oracle.has(key);
            if (res !== exp) {
              throw new Error(`Search(${key}) mismatch at step ${i}: got ${res}, expected ${exp}`);
            }
          } else {
            const res = tree.delete(key);
            const exp = oracle.delete(key);
            if (res !== exp) {
              throw new Error(`Delete(${key}) mismatch at step ${i}: got ${res}, expected ${exp}`);
            }
          }
          if (i % 50 === 0) {
            spec.verify(tree);
          }
        }
        spec.verify(tree);
        const expectedInorder = Array.from(oracle).sort((a, b) => a - b);
        const actualInorder = tree.traverse('inorder');
        if (!arraysEqual(actualInorder, expectedInorder)) {
          throw new Error('Final inorder does not match sorted oracle');
        }
        return `1.200 thao tác chèn/tìm/xóa khớp 100% với tập chuẩn (còn lại ${oracle.size} phần tử).`;
      });
    });

    const passedCount = results.filter((r) => r.passed).length;
    return {
      total: results.length,
      passed: passedCount,
      failed: results.length - passedCount,
      results,
    };
  }

  TreeLab.Tests = {
    verifyBST,
    verifyAVL,
    verifyRB,
    verifySplay,
    runAllTests,
  };
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/benchmark.js ===
/**
 * Benchmark Engine & Theoretical Curve Fitting
 * Measures execution time (ms), tree height, comparisons, and rotations
 * across >= 8 input sizes and >= 5 trials per size for Random & Sorted orders.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  const DEFAULT_SIZES = [100, 250, 500, 1000, 2000, 4000, 8000, 12000, 20000];
  const DEFAULT_TRIALS = 5;
  const BASE_SEED = 20260707;

  const ALGORITHMS = [
    { id: 'bst', name: 'BST thường', color: '#e11d48', CtorName: 'BST' },
    { id: 'avl', name: 'Cây AVL', color: '#2563eb', CtorName: 'AVLTree' },
    { id: 'rb', name: 'Cây Đỏ-Đen', color: '#059669', CtorName: 'RedBlackTree' },
    { id: 'splay', name: 'Cây Splay', color: '#7c3aed', CtorName: 'SplayTree' },
  ];

  function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  function mean(arr) {
    if (!arr.length) return 0;
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function stddev(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    let s = 0;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i] - m;
      s += d * d;
    }
    return Math.sqrt(s / (arr.length - 1));
  }

  /**
   * Least-squares constant c minimizing sum((y_i - c * f(n_i))^2)
   * with slight positive floor for clean log-scale plotting.
   */
  function fitTheoreticalConstant(points, theoryFn) {
    let num = 0;
    let den = 0;
    for (let i = 0; i < points.length; i++) {
      const f = theoryFn(points[i].n);
      num += f * points[i].y;
      den += f * f;
    }
    return den > 0 ? Math.max(num / den, 1e-12) : 0;
  }

  function runSingleTrial(algoId, n, pattern, trialIdx) {
    const spec = ALGORITHMS.find((a) => a.id === algoId);
    const Ctor = TreeLab[spec.CtorName];
    const seed = BASE_SEED + n * 31 + trialIdx * 1009;
    const data = TreeLab.PRNG.generateDataset(n, pattern, seed);
    const tree = new Ctor();

    const t0 = nowMs();
    for (let i = 0; i < n; i++) {
      tree.insert(data[i], false);
    }
    const timeMs = nowMs() - t0;
    const height = tree.getHeight();
    const comparisons = tree.comparisons;
    const rotations = tree.rotations;

    // Also measure 200 searches (balanced workload check)
    const queries = TreeLab.PRNG.generateQueries(n, 200, seed + 77, 0.8);
    const ts0 = nowMs();
    for (let i = 0; i < queries.length; i++) {
      tree.search(queries[i], false);
    }
    const search200Ms = nowMs() - ts0;

    return {
      algorithm: algoId,
      algorithmName: spec.name,
      pattern,
      n,
      trial: trialIdx + 1,
      seed: pattern === 'random' ? seed : 0,
      timeMs,
      height,
      comparisons,
      rotations,
      search200Ms,
      log2n: Math.log2(n),
    };
  }

  function aggregateResults(rawRows, sizes) {
    const summary = { random: {}, sorted: {} };
    ['random', 'sorted'].forEach((pattern) => {
      ALGORITHMS.forEach((algo) => {
        summary[pattern][algo.id] = sizes.map((n) => {
          const rows = rawRows.filter(
            (r) => r.pattern === pattern && r.algorithm === algo.id && r.n === n
          );
          const times = rows.map((r) => r.timeMs);
          const heights = rows.map((r) => r.height);
          const comps = rows.map((r) => r.comparisons);
          const rots = rows.map((r) => r.rotations);
          return {
            n,
            log2n: Math.log2(n),
            timeMean: mean(times),
            timeStd: stddev(times),
            heightMean: mean(heights),
            heightStd: stddev(heights),
            compMean: mean(comps),
            rotMean: mean(rots),
            heightRatioLog2: mean(heights) / Math.log2(n),
          };
        });
      });
    });
    return summary;
  }

  function warmupJIT() {
    const warmData = TreeLab.PRNG.generateDataset(400, 'random', BASE_SEED);
    ALGORITHMS.forEach((algo) => {
      const Ctor = TreeLab[algo.CtorName];
      const t = new Ctor();
      for (let i = 0; i < warmData.length; i++) t.insert(warmData[i], false);
      for (let i = 0; i < 100; i++) t.search(warmData[i], false);
    });
  }

  /**
   * Synchronous runner (useful in Node or quick batches).
   */
  function runBenchmarkSync(sizes = DEFAULT_SIZES, trials = DEFAULT_TRIALS) {
    warmupJIT();
    const rawRows = [];
    ['random', 'sorted'].forEach((pattern) => {
      sizes.forEach((n) => {
        ALGORITHMS.forEach((algo) => {
          for (let t = 0; t < trials; t++) {
            rawRows.push(runSingleTrial(algo.id, n, pattern, t));
          }
        });
      });
    });
    return {
      meta: {
        sizes,
        trials,
        baseSeed: BASE_SEED,
        generatedAt: new Date().toISOString(),
        environment: typeof navigator !== 'undefined' ? navigator.userAgent : 'Node.js ' + process.version,
      },
      rawRows,
      summary: aggregateResults(rawRows, sizes),
    };
  }

  /**
   * Asynchronous non-blocking runner for browser UI with live progress callback.
   */
  async function runBenchmarkAsync(options = {}) {
    warmupJIT();
    const sizes = options.sizes || DEFAULT_SIZES;
    const trials = options.trials || DEFAULT_TRIALS;
    const onProgress = options.onProgress || function () {};
    const shouldCancel = options.shouldCancel || function () { return false; };

    const tasks = [];
    ['random', 'sorted'].forEach((pattern) => {
      sizes.forEach((n) => {
        ALGORITHMS.forEach((algo) => {
          for (let t = 0; t < trials; t++) {
            tasks.push({ pattern, n, algoId: algo.id, algoName: algo.name, t });
          }
        });
      });
    });

    const rawRows = [];
    for (let i = 0; i < tasks.length; i++) {
      if (shouldCancel()) {
        return null;
      }
      const task = tasks[i];
      const row = runSingleTrial(task.algoId, task.n, task.pattern, task.t);
      rawRows.push(row);
      onProgress({
        completed: i + 1,
        total: tasks.length,
        current: task,
      });
      // Yield every task when n >= 4000 or every 5 tasks so UI remains smooth
      if (task.n >= 4000 || i % 5 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return {
      meta: {
        sizes,
        trials,
        baseSeed: BASE_SEED,
        generatedAt: new Date().toISOString(),
        environment: typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser',
      },
      rawRows,
      summary: aggregateResults(rawRows, sizes),
    };
  }

  function toCSV(rawRows) {
    const header = [
      'algorithm',
      'algorithm_name',
      'order',
      'n',
      'trial',
      'seed',
      'insert_time_ms',
      'tree_height',
      'log2_n',
      'height_over_log2n',
      'comparisons',
      'rotations',
      'search_200_ms',
    ].join(',');
    const lines = rawRows.map((r) =>
      [
        r.algorithm,
        `"${r.algorithmName}"`,
        r.pattern,
        r.n,
        r.trial,
        r.seed,
        r.timeMs.toFixed(4),
        r.height,
        r.log2n.toFixed(4),
        (r.height / r.log2n).toFixed(4),
        r.comparisons,
        r.rotations,
        r.search200Ms.toFixed(4),
      ].join(',')
    );
    return [header].concat(lines).join('\n');
  }

  TreeLab.Benchmark = {
    DEFAULT_SIZES,
    DEFAULT_TRIALS,
    BASE_SEED,
    ALGORITHMS,
    fitTheoreticalConstant,
    runSingleTrial,
    aggregateResults,
    runBenchmarkSync,
    runBenchmarkAsync,
    toCSV,
  };
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/precomputed-data.js ===
// Genuine measured baseline dataset generated by benchmark.js (with JIT warmup)
(function(global){
  const TreeLab = (global.TreeLab = global.TreeLab || {});
  TreeLab.PRECOMPUTED_BENCHMARK = {"meta":{"sizes":[100,250,500,1000,2000,4000,8000,12000,20000],"trials":5,"baseSeed":20260707,"generatedAt":"2026-11-28T14:58:41.254Z","environment":"Node.js/24"},"rawRows":[{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":100,"trial":1,"seed":20263807,"timeMs":0.10229999999999961,"height":11,"comparisons":612,"rotations":0,"search200Ms":0.08459999999999468,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":100,"trial":2,"seed":20264816,"timeMs":0.06099999999999994,"height":10,"comparisons":620,"rotations":0,"search200Ms":0.01829999999999643,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":100,"trial":3,"seed":20265825,"timeMs":0.050399999999996226,"height":11,"comparisons":588,"rotations":0,"search200Ms":0.022299999999994213,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":100,"trial":4,"seed":20266834,"timeMs":0.043400000000005434,"height":12,"comparisons":695,"rotations":0,"search200Ms":0.014299999999998647,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":100,"trial":5,"seed":20267843,"timeMs":0.0326999999999984,"height":10,"comparisons":550,"rotations":0,"search200Ms":0.014000000000002899,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":100,"trial":1,"seed":20263807,"timeMs":0.4241000000000028,"height":7,"comparisons":537,"rotations":68,"search200Ms":0.07159999999999656,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":100,"trial":2,"seed":20264816,"timeMs":0.07370000000000232,"height":7,"comparisons":530,"rotations":60,"search200Ms":0.0490999999999957,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":100,"trial":3,"seed":20265825,"timeMs":0.04520000000000124,"height":7,"comparisons":550,"rotations":67,"search200Ms":0.03790000000000049,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":100,"trial":4,"seed":20266834,"timeMs":0.06770000000000209,"height":7,"comparisons":537,"rotations":69,"search200Ms":0.011500000000005173,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":100,"trial":5,"seed":20267843,"timeMs":0.059899999999998954,"height":7,"comparisons":535,"rotations":62,"search200Ms":0.011099999999999,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":100,"trial":1,"seed":20263807,"timeMs":0.07779999999999632,"height":7,"comparisons":539,"rotations":54,"search200Ms":0.07900000000000063,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":100,"trial":2,"seed":20264816,"timeMs":0.06879999999999598,"height":7,"comparisons":530,"rotations":53,"search200Ms":0.07549999999999812,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":100,"trial":3,"seed":20265825,"timeMs":0.04830000000000467,"height":7,"comparisons":553,"rotations":64,"search200Ms":0.04839999999999378,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":100,"trial":4,"seed":20266834,"timeMs":0.0700999999999965,"height":7,"comparisons":541,"rotations":55,"search200Ms":0.014100000000006219,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":100,"trial":5,"seed":20267843,"timeMs":0.047999999999994714,"height":7,"comparisons":545,"rotations":53,"search200Ms":0.026399999999995316,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":100,"trial":1,"seed":20263807,"timeMs":0.10060000000000002,"height":12,"comparisons":651,"rotations":651,"search200Ms":0.11950000000000216,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":100,"trial":2,"seed":20264816,"timeMs":0.06029999999999802,"height":10,"comparisons":691,"rotations":691,"search200Ms":0.09790000000000276,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":100,"trial":3,"seed":20265825,"timeMs":0.04639999999999844,"height":12,"comparisons":683,"rotations":683,"search200Ms":0.08450000000000557,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":100,"trial":4,"seed":20266834,"timeMs":0.0659999999999954,"height":13,"comparisons":680,"rotations":680,"search200Ms":0.04070000000000107,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":100,"trial":5,"seed":20267843,"timeMs":0.045000000000001705,"height":12,"comparisons":645,"rotations":645,"search200Ms":0.03930000000001144,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":250,"trial":1,"seed":20268457,"timeMs":0.021399999999999864,"height":17,"comparisons":2261,"rotations":0,"search200Ms":0.01640000000000441,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":250,"trial":2,"seed":20269466,"timeMs":0.021399999999999864,"height":16,"comparisons":1963,"rotations":0,"search200Ms":0.014200000000002433,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":250,"trial":3,"seed":20270475,"timeMs":0.0198999999999927,"height":14,"comparisons":2025,"rotations":0,"search200Ms":0.015199999999992997,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":250,"trial":4,"seed":20271484,"timeMs":0.01830000000001064,"height":14,"comparisons":1922,"rotations":0,"search200Ms":0.014299999999991542,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":250,"trial":5,"seed":20272493,"timeMs":0.019299999999986994,"height":18,"comparisons":2344,"rotations":0,"search200Ms":0.01979999999998938,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":250,"trial":1,"seed":20268457,"timeMs":0.06380000000000052,"height":8,"comparisons":1657,"rotations":163,"search200Ms":0.019100000000008777,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":250,"trial":2,"seed":20269466,"timeMs":0.05700000000000216,"height":9,"comparisons":1702,"rotations":184,"search200Ms":0.014099999999999113,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":250,"trial":3,"seed":20270475,"timeMs":0.04639999999999134,"height":8,"comparisons":1673,"rotations":158,"search200Ms":0.01279999999999859,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":250,"trial":4,"seed":20271484,"timeMs":0.04259999999999309,"height":8,"comparisons":1662,"rotations":159,"search200Ms":0.015000000000000568,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":250,"trial":5,"seed":20272493,"timeMs":0.06300000000000239,"height":8,"comparisons":1644,"rotations":143,"search200Ms":0.01290000000000191,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":250,"trial":1,"seed":20268457,"timeMs":0.03710000000000946,"height":9,"comparisons":1695,"rotations":160,"search200Ms":0.015399999999999636,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":250,"trial":2,"seed":20269466,"timeMs":0.035700000000005616,"height":8,"comparisons":1655,"rotations":140,"search200Ms":0.015799999999998704,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":250,"trial":3,"seed":20270475,"timeMs":0.036200000000008004,"height":9,"comparisons":1672,"rotations":147,"search200Ms":0.01829999999999643,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":250,"trial":4,"seed":20271484,"timeMs":0.035799999999994725,"height":9,"comparisons":1664,"rotations":128,"search200Ms":0.013800000000003365,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":250,"trial":5,"seed":20272493,"timeMs":0.050699999999991974,"height":8,"comparisons":1657,"rotations":133,"search200Ms":0.01290000000000191,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":250,"trial":1,"seed":20268457,"timeMs":0.22100000000000364,"height":16,"comparisons":2164,"rotations":2164,"search200Ms":0.041200000000003456,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":250,"trial":2,"seed":20269466,"timeMs":0.04429999999999268,"height":15,"comparisons":2134,"rotations":2134,"search200Ms":0.18680000000000518,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":250,"trial":3,"seed":20270475,"timeMs":0.08169999999999789,"height":14,"comparisons":2126,"rotations":2126,"search200Ms":0.039499999999989654,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":250,"trial":4,"seed":20271484,"timeMs":0.044799999999995066,"height":18,"comparisons":2099,"rotations":2099,"search200Ms":0.03519999999998902,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":250,"trial":5,"seed":20272493,"timeMs":0.04569999999999652,"height":15,"comparisons":2162,"rotations":2162,"search200Ms":0.03300000000000125,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":500,"trial":1,"seed":20276207,"timeMs":0.03269999999999129,"height":20,"comparisons":4417,"rotations":0,"search200Ms":0.01310000000000855,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":500,"trial":2,"seed":20277216,"timeMs":0.03249999999999886,"height":17,"comparisons":4609,"rotations":0,"search200Ms":0.013400000000004297,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":500,"trial":3,"seed":20278225,"timeMs":0.390199999999993,"height":20,"comparisons":5458,"rotations":0,"search200Ms":0.04810000000000514,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":500,"trial":4,"seed":20279234,"timeMs":0.04590000000000316,"height":22,"comparisons":5483,"rotations":0,"search200Ms":0.013900000000006685,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":500,"trial":5,"seed":20280243,"timeMs":0.03849999999999909,"height":20,"comparisons":5003,"rotations":0,"search200Ms":0.014200000000002433,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":500,"trial":1,"seed":20276207,"timeMs":0.10710000000000264,"height":10,"comparisons":3886,"rotations":364,"search200Ms":0.01650000000000773,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":500,"trial":2,"seed":20277216,"timeMs":0.08129999999999882,"height":10,"comparisons":3867,"rotations":358,"search200Ms":0.012200000000007094,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":500,"trial":3,"seed":20278225,"timeMs":2.129899999999992,"height":10,"comparisons":3828,"rotations":347,"search200Ms":0.01659999999999684,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":500,"trial":4,"seed":20279234,"timeMs":0.08020000000000493,"height":10,"comparisons":3856,"rotations":346,"search200Ms":0.017099999999999227,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":500,"trial":5,"seed":20280243,"timeMs":0.12460000000000093,"height":10,"comparisons":3842,"rotations":324,"search200Ms":0.04800000000000182,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":500,"trial":1,"seed":20276207,"timeMs":0.09329999999999927,"height":10,"comparisons":3871,"rotations":291,"search200Ms":0.015600000000006276,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":500,"trial":2,"seed":20277216,"timeMs":0.08610000000000184,"height":10,"comparisons":3873,"rotations":290,"search200Ms":0.017400000000009186,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":500,"trial":3,"seed":20278225,"timeMs":0.28000000000000114,"height":10,"comparisons":3874,"rotations":296,"search200Ms":0.0198999999999927,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":500,"trial":4,"seed":20279234,"timeMs":0.10250000000000625,"height":10,"comparisons":3853,"rotations":293,"search200Ms":0.01829999999999643,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":500,"trial":5,"seed":20280243,"timeMs":0.06040000000000134,"height":10,"comparisons":3849,"rotations":257,"search200Ms":0.02719999999999345,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":500,"trial":1,"seed":20276207,"timeMs":0.1979999999999933,"height":19,"comparisons":5018,"rotations":5018,"search200Ms":0.03650000000000375,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":500,"trial":2,"seed":20277216,"timeMs":0.09839999999999804,"height":20,"comparisons":4882,"rotations":4882,"search200Ms":0.037499999999994316,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":500,"trial":3,"seed":20278225,"timeMs":0.09689999999999088,"height":20,"comparisons":5023,"rotations":5023,"search200Ms":0.034200000000012665,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":500,"trial":4,"seed":20279234,"timeMs":0.1337000000000046,"height":18,"comparisons":5009,"rotations":5009,"search200Ms":0.03480000000000416,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":500,"trial":5,"seed":20280243,"timeMs":0.12019999999999698,"height":24,"comparisons":5007,"rotations":5007,"search200Ms":0.03640000000000043,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":1000,"trial":1,"seed":20291707,"timeMs":0.08979999999999677,"height":22,"comparisons":11250,"rotations":0,"search200Ms":0.022199999999998,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":1000,"trial":2,"seed":20292716,"timeMs":0.18610000000001037,"height":19,"comparisons":10968,"rotations":0,"search200Ms":0.014300000000005753,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":1000,"trial":3,"seed":20293725,"timeMs":0.07260000000000844,"height":22,"comparisons":11060,"rotations":0,"search200Ms":0.013999999999995794,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":1000,"trial":4,"seed":20294734,"timeMs":0.09120000000000061,"height":27,"comparisons":13057,"rotations":0,"search200Ms":0.0204000000000093,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":1000,"trial":5,"seed":20295743,"timeMs":0.07759999999998968,"height":21,"comparisons":10757,"rotations":0,"search200Ms":0.014099999999999113,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":1000,"trial":1,"seed":20291707,"timeMs":0.28839999999999577,"height":11,"comparisons":8709,"rotations":654,"search200Ms":0.017699999999990723,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":1000,"trial":2,"seed":20292716,"timeMs":0.17279999999999518,"height":11,"comparisons":8647,"rotations":664,"search200Ms":0.013300000000000978,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":1000,"trial":3,"seed":20293725,"timeMs":0.31040000000000134,"height":11,"comparisons":8681,"rotations":667,"search200Ms":0.013300000000000978,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":1000,"trial":4,"seed":20294734,"timeMs":0.1600999999999999,"height":11,"comparisons":8691,"rotations":655,"search200Ms":0.013700000000000045,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":1000,"trial":5,"seed":20295743,"timeMs":0.16620000000000346,"height":11,"comparisons":8765,"rotations":716,"search200Ms":0.014799999999993929,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":1000,"trial":1,"seed":20291707,"timeMs":0.1897999999999911,"height":11,"comparisons":8725,"rotations":566,"search200Ms":0.030499999999989313,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":1000,"trial":2,"seed":20292716,"timeMs":0.20350000000000534,"height":11,"comparisons":8721,"rotations":538,"search200Ms":0.0257000000000005,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":1000,"trial":3,"seed":20293725,"timeMs":0.573900000000009,"height":11,"comparisons":8739,"rotations":566,"search200Ms":0.02960000000000207,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":1000,"trial":4,"seed":20294734,"timeMs":0.5711000000000013,"height":11,"comparisons":8768,"rotations":577,"search200Ms":0.015599999999992065,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":1000,"trial":5,"seed":20295743,"timeMs":0.13509999999999422,"height":11,"comparisons":8776,"rotations":590,"search200Ms":0.01469999999999061,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":1000,"trial":1,"seed":20291707,"timeMs":0.19779999999998665,"height":23,"comparisons":11429,"rotations":11429,"search200Ms":0.03869999999999152,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":1000,"trial":2,"seed":20292716,"timeMs":0.2376999999999896,"height":19,"comparisons":11377,"rotations":11377,"search200Ms":0.07859999999999445,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":1000,"trial":3,"seed":20293725,"timeMs":0.24909999999999854,"height":21,"comparisons":11349,"rotations":11349,"search200Ms":0.04290000000000305,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":1000,"trial":4,"seed":20294734,"timeMs":0.2740000000000009,"height":22,"comparisons":11384,"rotations":11384,"search200Ms":0.04990000000000805,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":1000,"trial":5,"seed":20295743,"timeMs":0.42430000000000234,"height":24,"comparisons":11516,"rotations":11516,"search200Ms":0.045199999999994134,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":2000,"trial":1,"seed":20322707,"timeMs":0.31450000000000955,"height":23,"comparisons":24941,"rotations":0,"search200Ms":0.02559999999999718,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":2000,"trial":2,"seed":20323716,"timeMs":0.2886000000000024,"height":23,"comparisons":25026,"rotations":0,"search200Ms":0.028800000000003934,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":2000,"trial":3,"seed":20324725,"timeMs":0.49499999999999034,"height":23,"comparisons":23536,"rotations":0,"search200Ms":0.019099999999994566,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":2000,"trial":4,"seed":20325734,"timeMs":0.20550000000000068,"height":23,"comparisons":24017,"rotations":0,"search200Ms":0.02029999999999177,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":2000,"trial":5,"seed":20326743,"timeMs":0.1898000000000053,"height":22,"comparisons":23954,"rotations":0,"search200Ms":0.019900000000006912,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":2000,"trial":1,"seed":20322707,"timeMs":0.6338000000000079,"height":12,"comparisons":19521,"rotations":1417,"search200Ms":0.017600000000001614,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":2000,"trial":2,"seed":20323716,"timeMs":0.34540000000001214,"height":12,"comparisons":19519,"rotations":1440,"search200Ms":0.026300000000006207,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":2000,"trial":3,"seed":20324725,"timeMs":0.3336999999999932,"height":13,"comparisons":19650,"rotations":1446,"search200Ms":0.015399999999999636,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":2000,"trial":4,"seed":20325734,"timeMs":0.8717999999999932,"height":12,"comparisons":19426,"rotations":1404,"search200Ms":0.014099999999999113,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":2000,"trial":5,"seed":20326743,"timeMs":0.28310000000000457,"height":12,"comparisons":19512,"rotations":1330,"search200Ms":0.014899999999997249,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":2000,"trial":1,"seed":20322707,"timeMs":0.1869999999999976,"height":12,"comparisons":19604,"rotations":1157,"search200Ms":0.01469999999999061,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":2000,"trial":2,"seed":20323716,"timeMs":0.420100000000005,"height":13,"comparisons":19568,"rotations":1194,"search200Ms":0.014399999999994861,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":2000,"trial":3,"seed":20324725,"timeMs":0.20940000000000225,"height":13,"comparisons":19768,"rotations":1174,"search200Ms":0.013999999999995794,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":2000,"trial":4,"seed":20325734,"timeMs":0.20109999999999673,"height":12,"comparisons":19519,"rotations":1132,"search200Ms":0.015900000000002024,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":2000,"trial":5,"seed":20326743,"timeMs":0.7055000000000007,"height":13,"comparisons":19624,"rotations":1158,"search200Ms":0.016000000000005343,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":2000,"trial":1,"seed":20322707,"timeMs":0.41499999999999204,"height":25,"comparisons":25731,"rotations":25731,"search200Ms":0.043199999999998795,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":2000,"trial":2,"seed":20323716,"timeMs":0.5386999999999915,"height":25,"comparisons":25739,"rotations":25739,"search200Ms":0.04279999999999973,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":2000,"trial":3,"seed":20324725,"timeMs":0.709699999999998,"height":26,"comparisons":25779,"rotations":25779,"search200Ms":0.037499999999994316,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":2000,"trial":4,"seed":20325734,"timeMs":0.49339999999999407,"height":23,"comparisons":25836,"rotations":25836,"search200Ms":0.03839999999999577,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":2000,"trial":5,"seed":20326743,"timeMs":0.42130000000000223,"height":30,"comparisons":25575,"rotations":25575,"search200Ms":0.03979999999999961,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":4000,"trial":1,"seed":20384707,"timeMs":0.4958000000000027,"height":26,"comparisons":52716,"rotations":0,"search200Ms":0.019599999999996953,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":4000,"trial":2,"seed":20385716,"timeMs":0.5880999999999972,"height":25,"comparisons":53481,"rotations":0,"search200Ms":0.018000000000000682,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":4000,"trial":3,"seed":20386725,"timeMs":0.36759999999999593,"height":24,"comparisons":52863,"rotations":0,"search200Ms":0.022700000000000387,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":4000,"trial":4,"seed":20387734,"timeMs":0.3649999999999949,"height":25,"comparisons":54171,"rotations":0,"search200Ms":0.01819999999999311,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":4000,"trial":5,"seed":20388743,"timeMs":0.5323000000000064,"height":30,"comparisons":55056,"rotations":0,"search200Ms":0.017699999999990723,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":4000,"trial":1,"seed":20384707,"timeMs":0.7442000000000064,"height":13,"comparisons":43058,"rotations":2763,"search200Ms":0.015700000000009595,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":4000,"trial":2,"seed":20385716,"timeMs":0.5225999999999971,"height":13,"comparisons":43084,"rotations":2812,"search200Ms":0.018699999999995498,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":4000,"trial":3,"seed":20386725,"timeMs":0.7361000000000075,"height":13,"comparisons":42908,"rotations":2708,"search200Ms":0.015600000000006276,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":4000,"trial":4,"seed":20387734,"timeMs":0.5066000000000059,"height":13,"comparisons":43058,"rotations":2731,"search200Ms":0.017099999999999227,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":4000,"trial":5,"seed":20388743,"timeMs":0.7823999999999955,"height":14,"comparisons":43349,"rotations":2870,"search200Ms":0.01859999999999218,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":4000,"trial":1,"seed":20384707,"timeMs":0.4298000000000002,"height":14,"comparisons":43122,"rotations":2317,"search200Ms":0.019499999999993634,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":4000,"trial":2,"seed":20385716,"timeMs":0.4206999999999965,"height":14,"comparisons":43246,"rotations":2281,"search200Ms":0.01670000000000016,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":4000,"trial":3,"seed":20386725,"timeMs":0.49960000000000093,"height":13,"comparisons":42892,"rotations":2277,"search200Ms":0.024900000000002365,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":4000,"trial":4,"seed":20387734,"timeMs":0.6420999999999992,"height":14,"comparisons":43162,"rotations":2311,"search200Ms":0.026900000000011914,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":4000,"trial":5,"seed":20388743,"timeMs":0.7057999999999964,"height":13,"comparisons":43426,"rotations":2374,"search200Ms":0.01670000000000016,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":4000,"trial":1,"seed":20384707,"timeMs":1.1106000000000051,"height":30,"comparisons":57520,"rotations":57520,"search200Ms":0.057800000000000296,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":4000,"trial":2,"seed":20385716,"timeMs":1.15979999999999,"height":32,"comparisons":57066,"rotations":57066,"search200Ms":0.06240000000001089,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":4000,"trial":3,"seed":20386725,"timeMs":1.1089000000000055,"height":29,"comparisons":57160,"rotations":57160,"search200Ms":0.04410000000000025,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":4000,"trial":4,"seed":20387734,"timeMs":0.9493999999999971,"height":33,"comparisons":57283,"rotations":57283,"search200Ms":0.047300000000007,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":4000,"trial":5,"seed":20388743,"timeMs":1.4967000000000041,"height":31,"comparisons":57329,"rotations":57329,"search200Ms":0.04390000000000782,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":8000,"trial":1,"seed":20508707,"timeMs":0.9902999999999906,"height":35,"comparisons":125052,"rotations":0,"search200Ms":0.028300000000001546,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":8000,"trial":2,"seed":20509716,"timeMs":1.1501999999999981,"height":27,"comparisons":117206,"rotations":0,"search200Ms":0.02580000000000382,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":8000,"trial":3,"seed":20510725,"timeMs":1.2734999999999985,"height":29,"comparisons":121034,"rotations":0,"search200Ms":0.037700000000000955,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":8000,"trial":4,"seed":20511734,"timeMs":1.9457000000000022,"height":28,"comparisons":114802,"rotations":0,"search200Ms":0.02389999999999759,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":8000,"trial":5,"seed":20512743,"timeMs":1.4742999999999995,"height":27,"comparisons":118791,"rotations":0,"search200Ms":0.046599999999997976,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":8000,"trial":1,"seed":20508707,"timeMs":1.2973999999999961,"height":14,"comparisons":93775,"rotations":5556,"search200Ms":0.02209999999999468,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":8000,"trial":2,"seed":20509716,"timeMs":1.7441999999999922,"height":14,"comparisons":93883,"rotations":5549,"search200Ms":0.020799999999994156,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":8000,"trial":3,"seed":20510725,"timeMs":1.1664999999999992,"height":15,"comparisons":94056,"rotations":5557,"search200Ms":0.02410000000000423,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":8000,"trial":4,"seed":20511734,"timeMs":1.2856000000000023,"height":14,"comparisons":93957,"rotations":5478,"search200Ms":0.017499999999998295,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":8000,"trial":5,"seed":20512743,"timeMs":1.0887000000000029,"height":15,"comparisons":94336,"rotations":5564,"search200Ms":0.019499999999993634,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":8000,"trial":1,"seed":20508707,"timeMs":1.205299999999994,"height":15,"comparisons":94376,"rotations":4604,"search200Ms":0.023000000000010346,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":8000,"trial":2,"seed":20509716,"timeMs":1.4372999999999934,"height":15,"comparisons":94972,"rotations":4748,"search200Ms":0.019300000000001205,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":8000,"trial":3,"seed":20510725,"timeMs":1.0116999999999905,"height":15,"comparisons":94483,"rotations":4683,"search200Ms":0.024900000000002365,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":8000,"trial":4,"seed":20511734,"timeMs":1.1853000000000122,"height":14,"comparisons":94012,"rotations":4551,"search200Ms":0.024699999999995725,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":8000,"trial":5,"seed":20512743,"timeMs":0.9767999999999972,"height":15,"comparisons":94646,"rotations":4706,"search200Ms":0.021099999999989905,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":8000,"trial":1,"seed":20508707,"timeMs":2.6805999999999983,"height":30,"comparisons":126415,"rotations":126415,"search200Ms":0.05500000000000682,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":8000,"trial":2,"seed":20509716,"timeMs":2.2172999999999945,"height":33,"comparisons":126253,"rotations":126253,"search200Ms":0.0630999999999915,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":8000,"trial":3,"seed":20510725,"timeMs":2.668900000000008,"height":31,"comparisons":126009,"rotations":126009,"search200Ms":0.08070000000000732,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":8000,"trial":4,"seed":20511734,"timeMs":2.716700000000003,"height":30,"comparisons":126138,"rotations":126138,"search200Ms":0.05750000000000455,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":8000,"trial":5,"seed":20512743,"timeMs":2.4232000000000085,"height":36,"comparisons":126184,"rotations":126184,"search200Ms":0.07789999999999964,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":12000,"trial":1,"seed":20632707,"timeMs":2.385799999999989,"height":31,"comparisons":184731,"rotations":0,"search200Ms":0.04040000000000532,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":12000,"trial":2,"seed":20633716,"timeMs":1.898399999999981,"height":31,"comparisons":189866,"rotations":0,"search200Ms":0.03850000000002751,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":12000,"trial":3,"seed":20634725,"timeMs":1.8789000000000158,"height":29,"comparisons":187234,"rotations":0,"search200Ms":0.03309999999999036,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":12000,"trial":4,"seed":20635734,"timeMs":2.5588000000000193,"height":31,"comparisons":189322,"rotations":0,"search200Ms":0.030300000000011096,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":12000,"trial":5,"seed":20636743,"timeMs":1.7948000000000093,"height":31,"comparisons":189970,"rotations":0,"search200Ms":0.05150000000000432,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":12000,"trial":1,"seed":20632707,"timeMs":2.15270000000001,"height":15,"comparisons":148943,"rotations":8379,"search200Ms":0.021099999999989905,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":12000,"trial":2,"seed":20633716,"timeMs":1.813900000000018,"height":15,"comparisons":148442,"rotations":8546,"search200Ms":0.02179999999998472,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":12000,"trial":3,"seed":20634725,"timeMs":2.5664999999999907,"height":15,"comparisons":148176,"rotations":8387,"search200Ms":0.021299999999996544,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":12000,"trial":4,"seed":20635734,"timeMs":1.8618000000000166,"height":15,"comparisons":148563,"rotations":8424,"search200Ms":0.02740000000000009,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":12000,"trial":5,"seed":20636743,"timeMs":1.817700000000002,"height":16,"comparisons":148792,"rotations":8320,"search200Ms":0.02539999999999054,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":12000,"trial":1,"seed":20632707,"timeMs":1.9154000000000053,"height":16,"comparisons":148739,"rotations":7015,"search200Ms":0.02930000000000632,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":12000,"trial":2,"seed":20633716,"timeMs":1.8239999999999839,"height":16,"comparisons":148671,"rotations":7022,"search200Ms":0.04229999999998313,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":12000,"trial":3,"seed":20634725,"timeMs":2.249300000000005,"height":16,"comparisons":148756,"rotations":7035,"search200Ms":0.02980000000002292,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":12000,"trial":4,"seed":20635734,"timeMs":1.9029000000000167,"height":16,"comparisons":149450,"rotations":7002,"search200Ms":0.03139999999999077,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":12000,"trial":5,"seed":20636743,"timeMs":2.5390000000000157,"height":15,"comparisons":148572,"rotations":6957,"search200Ms":0.033699999999981856,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":12000,"trial":1,"seed":20632707,"timeMs":4.104600000000005,"height":35,"comparisons":198711,"rotations":198711,"search200Ms":0.08639999999999759,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":12000,"trial":2,"seed":20633716,"timeMs":4.18010000000001,"height":33,"comparisons":199326,"rotations":199326,"search200Ms":0.08719999999999573,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":12000,"trial":3,"seed":20634725,"timeMs":4.4512,"height":30,"comparisons":199261,"rotations":199261,"search200Ms":0.05860000000001264,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":12000,"trial":4,"seed":20635734,"timeMs":4.678699999999992,"height":30,"comparisons":199264,"rotations":199264,"search200Ms":0.10820000000001073,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":12000,"trial":5,"seed":20636743,"timeMs":4.098799999999983,"height":33,"comparisons":199441,"rotations":199441,"search200Ms":0.07800000000000296,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":20000,"trial":1,"seed":20880707,"timeMs":3.854900000000015,"height":33,"comparisons":338722,"rotations":0,"search200Ms":0.10710000000000264,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":20000,"trial":2,"seed":20881716,"timeMs":4.224999999999994,"height":33,"comparisons":332503,"rotations":0,"search200Ms":0.06490000000002283,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":20000,"trial":3,"seed":20882725,"timeMs":3.656099999999981,"height":31,"comparisons":324529,"rotations":0,"search200Ms":0.056100000000014916,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":20000,"trial":4,"seed":20883734,"timeMs":4.154299999999978,"height":33,"comparisons":359102,"rotations":0,"search200Ms":0.06459999999998445,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"random","n":20000,"trial":5,"seed":20884743,"timeMs":4.268899999999974,"height":33,"comparisons":329737,"rotations":0,"search200Ms":0.1074999999999875,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":20000,"trial":1,"seed":20880707,"timeMs":5.851700000000022,"height":16,"comparisons":261865,"rotations":14083,"search200Ms":0.04540000000000077,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":20000,"trial":2,"seed":20881716,"timeMs":5.816399999999987,"height":16,"comparisons":261806,"rotations":13830,"search200Ms":0.030099999999976035,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":20000,"trial":3,"seed":20882725,"timeMs":4.436099999999982,"height":16,"comparisons":262278,"rotations":14159,"search200Ms":0.05559999999999832,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":20000,"trial":4,"seed":20883734,"timeMs":5.395499999999998,"height":16,"comparisons":264101,"rotations":13939,"search200Ms":0.05330000000000723,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"random","n":20000,"trial":5,"seed":20884743,"timeMs":5.367899999999963,"height":16,"comparisons":261633,"rotations":13972,"search200Ms":0.0262000000000171,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":20000,"trial":1,"seed":20880707,"timeMs":3.8734000000000037,"height":17,"comparisons":264039,"rotations":11550,"search200Ms":0.080600000000004,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":20000,"trial":2,"seed":20881716,"timeMs":3.3817999999999984,"height":17,"comparisons":263959,"rotations":11601,"search200Ms":0.06860000000000355,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":20000,"trial":3,"seed":20882725,"timeMs":4.045599999999979,"height":17,"comparisons":264452,"rotations":11697,"search200Ms":0.050399999999967804,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":20000,"trial":4,"seed":20883734,"timeMs":3.7905000000000086,"height":16,"comparisons":262976,"rotations":11656,"search200Ms":0.06100000000003547,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"random","n":20000,"trial":5,"seed":20884743,"timeMs":3.730199999999968,"height":16,"comparisons":263006,"rotations":11655,"search200Ms":0.06409999999999627,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":20000,"trial":1,"seed":20880707,"timeMs":8.754700000000014,"height":32,"comparisons":354265,"rotations":354265,"search200Ms":0.13079999999996517,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":20000,"trial":2,"seed":20881716,"timeMs":8.663200000000018,"height":36,"comparisons":353488,"rotations":353488,"search200Ms":0.098700000000008,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":20000,"trial":3,"seed":20882725,"timeMs":8.419899999999984,"height":34,"comparisons":354215,"rotations":354215,"search200Ms":0.12049999999999272,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":20000,"trial":4,"seed":20883734,"timeMs":8.698500000000024,"height":36,"comparisons":353252,"rotations":353252,"search200Ms":0.1057999999999879,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"random","n":20000,"trial":5,"seed":20884743,"timeMs":7.3466999999999985,"height":36,"comparisons":354078,"rotations":354078,"search200Ms":0.11459999999999582,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":100,"trial":1,"seed":0,"timeMs":0.02359999999998763,"height":99,"comparisons":4950,"rotations":0,"search200Ms":0.04850000000004684,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":100,"trial":2,"seed":0,"timeMs":0.029200000000003,"height":99,"comparisons":4950,"rotations":0,"search200Ms":0.05110000000001946,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":100,"trial":3,"seed":0,"timeMs":0.025199999999983902,"height":99,"comparisons":4950,"rotations":0,"search200Ms":0.05510000000003856,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":100,"trial":4,"seed":0,"timeMs":0.021900000000016462,"height":99,"comparisons":4950,"rotations":0,"search200Ms":0.05400000000003047,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":100,"trial":5,"seed":0,"timeMs":0.045000000000015916,"height":99,"comparisons":4950,"rotations":0,"search200Ms":0.06790000000000873,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":100,"trial":1,"seed":0,"timeMs":0.012999999999976808,"height":6,"comparisons":573,"rotations":93,"search200Ms":0.012800000000027012,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":100,"trial":2,"seed":0,"timeMs":0.007899999999949614,"height":6,"comparisons":573,"rotations":93,"search200Ms":0.012000000000000455,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":100,"trial":3,"seed":0,"timeMs":0.0072000000000116415,"height":6,"comparisons":573,"rotations":93,"search200Ms":0.009999999999990905,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":100,"trial":4,"seed":0,"timeMs":0.009000000000014552,"height":6,"comparisons":573,"rotations":93,"search200Ms":0.011599999999987176,"log2n":6.643856189774724},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":100,"trial":5,"seed":0,"timeMs":0.006399999999985084,"height":6,"comparisons":573,"rotations":93,"search200Ms":0.010199999999997544,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":100,"trial":1,"seed":0,"timeMs":0.007599999999968077,"height":10,"comparisons":809,"rotations":89,"search200Ms":0.00960000000003447,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":100,"trial":2,"seed":0,"timeMs":0.006100000000003547,"height":10,"comparisons":809,"rotations":89,"search200Ms":0.009399999999970987,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":100,"trial":3,"seed":0,"timeMs":0.005400000000008731,"height":10,"comparisons":809,"rotations":89,"search200Ms":0.011000000000024102,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":100,"trial":4,"seed":0,"timeMs":0.008700000000033015,"height":10,"comparisons":809,"rotations":89,"search200Ms":0.012899999999945067,"log2n":6.643856189774724},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":100,"trial":5,"seed":0,"timeMs":0.006300000000010186,"height":10,"comparisons":809,"rotations":89,"search200Ms":0.01089999999999236,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":100,"trial":1,"seed":0,"timeMs":0.00760000000002492,"height":99,"comparisons":99,"rotations":99,"search200Ms":0.025300000000015643,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":100,"trial":2,"seed":0,"timeMs":0.005499999999983629,"height":99,"comparisons":99,"rotations":99,"search200Ms":0.023500000000012733,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":100,"trial":3,"seed":0,"timeMs":0.006500000000016826,"height":99,"comparisons":99,"rotations":99,"search200Ms":0.02169999999995298,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":100,"trial":4,"seed":0,"timeMs":0.004399999999975535,"height":99,"comparisons":99,"rotations":99,"search200Ms":0.02430000000003929,"log2n":6.643856189774724},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":100,"trial":5,"seed":0,"timeMs":0.004400000000032378,"height":99,"comparisons":99,"rotations":99,"search200Ms":0.025100000000009004,"log2n":6.643856189774724},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":250,"trial":1,"seed":0,"timeMs":0.1534000000000333,"height":249,"comparisons":31125,"rotations":0,"search200Ms":0.4608000000000061,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":250,"trial":2,"seed":0,"timeMs":0.11410000000000764,"height":249,"comparisons":31125,"rotations":0,"search200Ms":0.13110000000000355,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":250,"trial":3,"seed":0,"timeMs":0.12709999999998445,"height":249,"comparisons":31125,"rotations":0,"search200Ms":0.12659999999999627,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":250,"trial":4,"seed":0,"timeMs":0.13880000000000337,"height":249,"comparisons":31125,"rotations":0,"search200Ms":0.15660000000002583,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":250,"trial":5,"seed":0,"timeMs":0.14480000000003201,"height":249,"comparisons":31125,"rotations":0,"search200Ms":0.13349999999996953,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":250,"trial":1,"seed":0,"timeMs":0.01490000000001146,"height":7,"comparisons":1745,"rotations":242,"search200Ms":0.010499999999979082,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":250,"trial":2,"seed":0,"timeMs":0.015899999999987813,"height":7,"comparisons":1745,"rotations":242,"search200Ms":0.010800000000017462,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":250,"trial":3,"seed":0,"timeMs":0.01269999999999527,"height":7,"comparisons":1745,"rotations":242,"search200Ms":0.012600000000020373,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":250,"trial":4,"seed":0,"timeMs":0.014799999999979718,"height":7,"comparisons":1745,"rotations":242,"search200Ms":0.011099999999999,"log2n":7.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":250,"trial":5,"seed":0,"timeMs":0.015000000000043201,"height":7,"comparisons":1745,"rotations":242,"search200Ms":0.011799999999993815,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":250,"trial":1,"seed":0,"timeMs":0.017699999999990723,"height":12,"comparisons":2643,"rotations":237,"search200Ms":0.01269999999999527,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":250,"trial":2,"seed":0,"timeMs":0.017699999999990723,"height":12,"comparisons":2643,"rotations":237,"search200Ms":0.011900000000025557,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":250,"trial":3,"seed":0,"timeMs":0.014099999999984902,"height":12,"comparisons":2643,"rotations":237,"search200Ms":0.010699999999985721,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":250,"trial":4,"seed":0,"timeMs":0.015800000000012915,"height":12,"comparisons":2643,"rotations":237,"search200Ms":0.012000000000000455,"log2n":7.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":250,"trial":5,"seed":0,"timeMs":0.012600000000020373,"height":12,"comparisons":2643,"rotations":237,"search200Ms":0.011700000000018917,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":250,"trial":1,"seed":0,"timeMs":0.01089999999999236,"height":249,"comparisons":249,"rotations":249,"search200Ms":0.026400000000023738,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":250,"trial":2,"seed":0,"timeMs":0.010199999999997544,"height":249,"comparisons":249,"rotations":249,"search200Ms":0.02369999999996253,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":250,"trial":3,"seed":0,"timeMs":0.00929999999999609,"height":249,"comparisons":249,"rotations":249,"search200Ms":0.025500000000022283,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":250,"trial":4,"seed":0,"timeMs":0.008700000000033015,"height":249,"comparisons":249,"rotations":249,"search200Ms":0.024199999999950705,"log2n":7.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":250,"trial":5,"seed":0,"timeMs":0.007599999999968077,"height":249,"comparisons":249,"rotations":249,"search200Ms":0.024999999999977263,"log2n":7.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":500,"trial":1,"seed":0,"timeMs":0.7017999999999915,"height":499,"comparisons":124750,"rotations":0,"search200Ms":0.3704999999999927,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":500,"trial":2,"seed":0,"timeMs":0.6840000000000259,"height":499,"comparisons":124750,"rotations":0,"search200Ms":0.5021000000000413,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":500,"trial":3,"seed":0,"timeMs":0.7493000000000052,"height":499,"comparisons":124750,"rotations":0,"search200Ms":0.4319000000000415,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":500,"trial":4,"seed":0,"timeMs":0.7423000000000002,"height":499,"comparisons":124750,"rotations":0,"search200Ms":0.3503999999999792,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":500,"trial":5,"seed":0,"timeMs":0.6514999999999986,"height":499,"comparisons":124750,"rotations":0,"search200Ms":0.34140000000002146,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":500,"trial":1,"seed":0,"timeMs":0.028399999999976444,"height":8,"comparisons":3989,"rotations":491,"search200Ms":0.011699999999962074,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":500,"trial":2,"seed":0,"timeMs":0.023099999999999454,"height":8,"comparisons":3989,"rotations":491,"search200Ms":0.012299999999981992,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":500,"trial":3,"seed":0,"timeMs":0.022699999999986176,"height":8,"comparisons":3989,"rotations":491,"search200Ms":0.011200000000030741,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":500,"trial":4,"seed":0,"timeMs":0.022699999999986176,"height":8,"comparisons":3989,"rotations":491,"search200Ms":0.011099999999999,"log2n":8.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":500,"trial":5,"seed":0,"timeMs":0.023500000000012733,"height":8,"comparisons":3989,"rotations":491,"search200Ms":0.012099999999975353,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":500,"trial":1,"seed":0,"timeMs":0.02760000000000673,"height":14,"comparisons":6257,"rotations":485,"search200Ms":0.013199999999983447,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":500,"trial":2,"seed":0,"timeMs":0.026700000000005275,"height":14,"comparisons":6257,"rotations":485,"search200Ms":0.012299999999981992,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":500,"trial":3,"seed":0,"timeMs":0.02549999999996544,"height":14,"comparisons":6257,"rotations":485,"search200Ms":0.012800000000027012,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":500,"trial":4,"seed":0,"timeMs":0.024600000000020827,"height":14,"comparisons":6257,"rotations":485,"search200Ms":0.011500000000012278,"log2n":8.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":500,"trial":5,"seed":0,"timeMs":0.02329999999994925,"height":14,"comparisons":6257,"rotations":485,"search200Ms":0.010800000000017462,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":500,"trial":1,"seed":0,"timeMs":0.014200000000016644,"height":499,"comparisons":499,"rotations":499,"search200Ms":0.03000000000002956,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":500,"trial":2,"seed":0,"timeMs":0.012299999999981992,"height":499,"comparisons":499,"rotations":499,"search200Ms":0.03089999999997417,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":500,"trial":3,"seed":0,"timeMs":0.012500000000045475,"height":499,"comparisons":499,"rotations":499,"search200Ms":0.029399999999952797,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":500,"trial":4,"seed":0,"timeMs":0.014100000000041746,"height":499,"comparisons":499,"rotations":499,"search200Ms":0.03000000000002956,"log2n":8.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":500,"trial":5,"seed":0,"timeMs":0.01340000000004693,"height":499,"comparisons":499,"rotations":499,"search200Ms":0.028099999999994907,"log2n":8.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":1000,"trial":1,"seed":0,"timeMs":3.7250999999999976,"height":999,"comparisons":499500,"rotations":0,"search200Ms":1.0418000000000234,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":1000,"trial":2,"seed":0,"timeMs":3.444000000000017,"height":999,"comparisons":499500,"rotations":0,"search200Ms":1.1358999999999924,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":1000,"trial":3,"seed":0,"timeMs":3.879099999999994,"height":999,"comparisons":499500,"rotations":0,"search200Ms":1.1462000000000216,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":1000,"trial":4,"seed":0,"timeMs":3.7811000000000377,"height":999,"comparisons":499500,"rotations":0,"search200Ms":0.8872000000000071,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":1000,"trial":5,"seed":0,"timeMs":3.852700000000027,"height":999,"comparisons":499500,"rotations":0,"search200Ms":1.0020000000000095,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":1000,"trial":1,"seed":0,"timeMs":0.05529999999998836,"height":9,"comparisons":8977,"rotations":990,"search200Ms":0.014799999999979718,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":1000,"trial":2,"seed":0,"timeMs":0.05020000000001801,"height":9,"comparisons":8977,"rotations":990,"search200Ms":0.012300000000038835,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":1000,"trial":3,"seed":0,"timeMs":0.04480000000000928,"height":9,"comparisons":8977,"rotations":990,"search200Ms":0.012600000000020373,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":1000,"trial":4,"seed":0,"timeMs":0.044499999999970896,"height":9,"comparisons":8977,"rotations":990,"search200Ms":0.013399999999990087,"log2n":9.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":1000,"trial":5,"seed":0,"timeMs":0.04470000000003438,"height":9,"comparisons":8977,"rotations":990,"search200Ms":0.01259999999996353,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":1000,"trial":1,"seed":0,"timeMs":0.059799999999995634,"height":16,"comparisons":14481,"rotations":983,"search200Ms":0.014299999999991542,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":1000,"trial":2,"seed":0,"timeMs":0.09759999999999991,"height":16,"comparisons":14481,"rotations":983,"search200Ms":0.013900000000035106,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":1000,"trial":3,"seed":0,"timeMs":0.07089999999999463,"height":16,"comparisons":14481,"rotations":983,"search200Ms":0.01680000000004611,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":1000,"trial":4,"seed":0,"timeMs":0.06680000000000064,"height":16,"comparisons":14481,"rotations":983,"search200Ms":0.01470000000000482,"log2n":9.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":1000,"trial":5,"seed":0,"timeMs":0.06029999999998381,"height":16,"comparisons":14481,"rotations":983,"search200Ms":0.014000000000010004,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":1000,"trial":1,"seed":0,"timeMs":0.030399999999985994,"height":999,"comparisons":999,"rotations":999,"search200Ms":0.04429999999996426,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":1000,"trial":2,"seed":0,"timeMs":0.02740000000000009,"height":999,"comparisons":999,"rotations":999,"search200Ms":0.037800000000004275,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":1000,"trial":3,"seed":0,"timeMs":0.026999999999986812,"height":999,"comparisons":999,"rotations":999,"search200Ms":0.03660000000002128,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":1000,"trial":4,"seed":0,"timeMs":0.02740000000000009,"height":999,"comparisons":999,"rotations":999,"search200Ms":0.03890000000001237,"log2n":9.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":1000,"trial":5,"seed":0,"timeMs":0.02709999999996171,"height":999,"comparisons":999,"rotations":999,"search200Ms":0.03870000000000573,"log2n":9.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":2000,"trial":1,"seed":0,"timeMs":14.067900000000009,"height":1999,"comparisons":1999000,"rotations":0,"search200Ms":1.9464000000000397,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":2000,"trial":2,"seed":0,"timeMs":17.79200000000003,"height":1999,"comparisons":1999000,"rotations":0,"search200Ms":1.3057000000000016,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":2000,"trial":3,"seed":0,"timeMs":16.902500000000032,"height":1999,"comparisons":1999000,"rotations":0,"search200Ms":1.6327999999999747,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":2000,"trial":4,"seed":0,"timeMs":14.406900000000007,"height":1999,"comparisons":1999000,"rotations":0,"search200Ms":1.2835999999999785,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":2000,"trial":5,"seed":0,"timeMs":14.353099999999984,"height":1999,"comparisons":1999000,"rotations":0,"search200Ms":1.369799999999998,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":2000,"trial":1,"seed":0,"timeMs":0.12549999999998818,"height":10,"comparisons":19953,"rotations":1989,"search200Ms":0.015500000000031378,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":2000,"trial":2,"seed":0,"timeMs":0.12030000000004293,"height":10,"comparisons":19953,"rotations":1989,"search200Ms":0.01490000000001146,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":2000,"trial":3,"seed":0,"timeMs":0.134900000000016,"height":10,"comparisons":19953,"rotations":1989,"search200Ms":0.017800000000022465,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":2000,"trial":4,"seed":0,"timeMs":0.15589999999997417,"height":10,"comparisons":19953,"rotations":1989,"search200Ms":0.018100000000004002,"log2n":10.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":2000,"trial":5,"seed":0,"timeMs":0.13650000000001228,"height":10,"comparisons":19953,"rotations":1989,"search200Ms":0.01710000000002765,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":2000,"trial":1,"seed":0,"timeMs":0.2288000000000352,"height":18,"comparisons":32925,"rotations":1981,"search200Ms":0.017400000000009186,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":2000,"trial":2,"seed":0,"timeMs":0.23739999999997963,"height":18,"comparisons":32925,"rotations":1981,"search200Ms":0.01659999999998263,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":2000,"trial":3,"seed":0,"timeMs":0.21870000000001255,"height":18,"comparisons":32925,"rotations":1981,"search200Ms":0.017800000000022465,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":2000,"trial":4,"seed":0,"timeMs":0.190400000000011,"height":18,"comparisons":32925,"rotations":1981,"search200Ms":0.01470000000000482,"log2n":10.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":2000,"trial":5,"seed":0,"timeMs":0.15980000000001837,"height":18,"comparisons":32925,"rotations":1981,"search200Ms":0.015399999999999636,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":2000,"trial":1,"seed":0,"timeMs":0.09449999999998226,"height":1999,"comparisons":1999,"rotations":1999,"search200Ms":0.06330000000002656,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":2000,"trial":2,"seed":0,"timeMs":0.10950000000002547,"height":1999,"comparisons":1999,"rotations":1999,"search200Ms":0.06009999999997717,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":2000,"trial":3,"seed":0,"timeMs":0.08909999999997353,"height":1999,"comparisons":1999,"rotations":1999,"search200Ms":0.06419999999997117,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":2000,"trial":4,"seed":0,"timeMs":0.09329999999999927,"height":1999,"comparisons":1999,"rotations":1999,"search200Ms":0.06219999999996162,"log2n":10.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":2000,"trial":5,"seed":0,"timeMs":0.11470000000002756,"height":1999,"comparisons":1999,"rotations":1999,"search200Ms":0.06639999999998736,"log2n":10.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":4000,"trial":1,"seed":0,"timeMs":69.02659999999997,"height":3999,"comparisons":7998000,"rotations":0,"search200Ms":3.597500000000082,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":4000,"trial":2,"seed":0,"timeMs":52.55409999999995,"height":3999,"comparisons":7998000,"rotations":0,"search200Ms":2.5014999999999645,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":4000,"trial":3,"seed":0,"timeMs":59.147500000000036,"height":3999,"comparisons":7998000,"rotations":0,"search200Ms":2.793100000000095,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":4000,"trial":4,"seed":0,"timeMs":55.53989999999999,"height":3999,"comparisons":7998000,"rotations":0,"search200Ms":2.897799999999961,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":4000,"trial":5,"seed":0,"timeMs":60.466800000000035,"height":3999,"comparisons":7998000,"rotations":0,"search200Ms":2.9457000000001017,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":4000,"trial":1,"seed":0,"timeMs":0.2278999999999769,"height":11,"comparisons":43905,"rotations":3988,"search200Ms":0.02070000000003347,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":4000,"trial":2,"seed":0,"timeMs":0.25099999999997635,"height":11,"comparisons":43905,"rotations":3988,"search200Ms":0.023099999999999454,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":4000,"trial":3,"seed":0,"timeMs":0.2642000000000735,"height":11,"comparisons":43905,"rotations":3988,"search200Ms":0.02390000000002601,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":4000,"trial":4,"seed":0,"timeMs":0.32539999999994507,"height":11,"comparisons":43905,"rotations":3988,"search200Ms":0.03089999999997417,"log2n":11.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":4000,"trial":5,"seed":0,"timeMs":0.2959000000000742,"height":11,"comparisons":43905,"rotations":3988,"search200Ms":0.022399999999947795,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":4000,"trial":1,"seed":0,"timeMs":0.4091000000000804,"height":20,"comparisons":73809,"rotations":3979,"search200Ms":0.03059999999993579,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":4000,"trial":2,"seed":0,"timeMs":0.3731999999999971,"height":20,"comparisons":73809,"rotations":3979,"search200Ms":0.03049999999996089,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":4000,"trial":3,"seed":0,"timeMs":0.3713000000000193,"height":20,"comparisons":73809,"rotations":3979,"search200Ms":0.03190000000006421,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":4000,"trial":4,"seed":0,"timeMs":0.3647000000000844,"height":20,"comparisons":73809,"rotations":3979,"search200Ms":0.021600000000034925,"log2n":11.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":4000,"trial":5,"seed":0,"timeMs":0.7146000000000186,"height":20,"comparisons":73809,"rotations":3979,"search200Ms":0.021200000000021646,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":4000,"trial":1,"seed":0,"timeMs":0.15779999999995198,"height":3999,"comparisons":3999,"rotations":3999,"search200Ms":0.10169999999993706,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":4000,"trial":2,"seed":0,"timeMs":0.20060000000000855,"height":3999,"comparisons":3999,"rotations":3999,"search200Ms":0.11149999999997817,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":4000,"trial":3,"seed":0,"timeMs":0.2036000000000513,"height":3999,"comparisons":3999,"rotations":3999,"search200Ms":0.11130000000002838,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":4000,"trial":4,"seed":0,"timeMs":0.24120000000004893,"height":3999,"comparisons":3999,"rotations":3999,"search200Ms":0.11140000000000327,"log2n":11.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":4000,"trial":5,"seed":0,"timeMs":0.21820000000002437,"height":3999,"comparisons":3999,"rotations":3999,"search200Ms":0.129099999999994,"log2n":11.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":8000,"trial":1,"seed":0,"timeMs":212.4828,"height":7999,"comparisons":31996000,"rotations":0,"search200Ms":5.9868999999999915,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":8000,"trial":2,"seed":0,"timeMs":245.99259999999992,"height":7999,"comparisons":31996000,"rotations":0,"search200Ms":5.648799999999937,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":8000,"trial":3,"seed":0,"timeMs":215.5281,"height":7999,"comparisons":31996000,"rotations":0,"search200Ms":7.003800000000183,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":8000,"trial":4,"seed":0,"timeMs":235.3433,"height":7999,"comparisons":31996000,"rotations":0,"search200Ms":7.703899999999976,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":8000,"trial":5,"seed":0,"timeMs":198.61720000000014,"height":7999,"comparisons":31996000,"rotations":0,"search200Ms":5.319099999999935,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":8000,"trial":1,"seed":0,"timeMs":0.5169000000000779,"height":12,"comparisons":95809,"rotations":7987,"search200Ms":0.04059999999981301,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":8000,"trial":2,"seed":0,"timeMs":0.4915000000000873,"height":12,"comparisons":95809,"rotations":7987,"search200Ms":0.05040000000008149,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":8000,"trial":3,"seed":0,"timeMs":0.5235999999999876,"height":12,"comparisons":95809,"rotations":7987,"search200Ms":0.04849999999987631,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":8000,"trial":4,"seed":0,"timeMs":0.4671000000000731,"height":12,"comparisons":95809,"rotations":7987,"search200Ms":0.03870000000006257,"log2n":12.965784284662087},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":8000,"trial":5,"seed":0,"timeMs":0.4475999999999658,"height":12,"comparisons":95809,"rotations":7987,"search200Ms":0.05470000000013897,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":8000,"trial":1,"seed":0,"timeMs":0.7274999999999636,"height":22,"comparisons":163573,"rotations":7977,"search200Ms":0.05330000000003565,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":8000,"trial":2,"seed":0,"timeMs":0.6233999999999469,"height":22,"comparisons":163573,"rotations":7977,"search200Ms":0.03089999999997417,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":8000,"trial":3,"seed":0,"timeMs":0.6093000000000757,"height":22,"comparisons":163573,"rotations":7977,"search200Ms":0.039800000000013824,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":8000,"trial":4,"seed":0,"timeMs":0.7552000000000589,"height":22,"comparisons":163573,"rotations":7977,"search200Ms":0.0443000000000211,"log2n":12.965784284662087},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":8000,"trial":5,"seed":0,"timeMs":1.2871000000000095,"height":22,"comparisons":163573,"rotations":7977,"search200Ms":0.026299999999991996,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":8000,"trial":1,"seed":0,"timeMs":0.2240999999999076,"height":7999,"comparisons":7999,"rotations":7999,"search200Ms":0.21249999999986358,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":8000,"trial":2,"seed":0,"timeMs":0.18599999999992178,"height":7999,"comparisons":7999,"rotations":7999,"search200Ms":0.21699999999987085,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":8000,"trial":3,"seed":0,"timeMs":0.2137000000000171,"height":7999,"comparisons":7999,"rotations":7999,"search200Ms":0.22029999999995198,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":8000,"trial":4,"seed":0,"timeMs":0.25080000000002656,"height":7999,"comparisons":7999,"rotations":7999,"search200Ms":0.28710000000000946,"log2n":12.965784284662087},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":8000,"trial":5,"seed":0,"timeMs":0.2221999999999298,"height":7999,"comparisons":7999,"rotations":7999,"search200Ms":0.23759999999992942,"log2n":12.965784284662087},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":12000,"trial":1,"seed":0,"timeMs":481.7634000000003,"height":11999,"comparisons":71994000,"rotations":0,"search200Ms":10.082699999999932,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":12000,"trial":2,"seed":0,"timeMs":426.0248999999999,"height":11999,"comparisons":71994000,"rotations":0,"search200Ms":9.701599999999871,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":12000,"trial":3,"seed":0,"timeMs":634.3739999999998,"height":11999,"comparisons":71994000,"rotations":0,"search200Ms":15.665999999999713,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":12000,"trial":4,"seed":0,"timeMs":850.6302000000005,"height":11999,"comparisons":71994000,"rotations":0,"search200Ms":14.120999999999185,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":12000,"trial":5,"seed":0,"timeMs":718.7173000000003,"height":11999,"comparisons":71994000,"rotations":0,"search200Ms":13.925400000000081,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":12000,"trial":1,"seed":0,"timeMs":1.3815999999997075,"height":13,"comparisons":151617,"rotations":11986,"search200Ms":0.07369999999991705,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":12000,"trial":2,"seed":0,"timeMs":1.3064000000003944,"height":13,"comparisons":151617,"rotations":11986,"search200Ms":0.10050000000046566,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":12000,"trial":3,"seed":0,"timeMs":1.3082000000003973,"height":13,"comparisons":151617,"rotations":11986,"search200Ms":0.05370000000038999,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":12000,"trial":4,"seed":0,"timeMs":1.344899999999143,"height":13,"comparisons":151617,"rotations":11986,"search200Ms":0.0603000000000975,"log2n":13.550746785383243},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":12000,"trial":5,"seed":0,"timeMs":1.3047999999998865,"height":13,"comparisons":151617,"rotations":11986,"search200Ms":0.051599999999780266,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":12000,"trial":1,"seed":0,"timeMs":2.1817999999993845,"height":23,"comparisons":259383,"rotations":11976,"search200Ms":0.05079999999998108,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":12000,"trial":2,"seed":0,"timeMs":1.9484000000002197,"height":23,"comparisons":259383,"rotations":11976,"search200Ms":0.042599999999765714,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":12000,"trial":3,"seed":0,"timeMs":2.0122999999994136,"height":23,"comparisons":259383,"rotations":11976,"search200Ms":0.07199999999920692,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":12000,"trial":4,"seed":0,"timeMs":1.9552999999996246,"height":23,"comparisons":259383,"rotations":11976,"search200Ms":0.060499999999592546,"log2n":13.550746785383243},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":12000,"trial":5,"seed":0,"timeMs":2.175100000000384,"height":23,"comparisons":259383,"rotations":11976,"search200Ms":0.05150000000048749,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":12000,"trial":1,"seed":0,"timeMs":0.5784999999996217,"height":11999,"comparisons":11999,"rotations":11999,"search200Ms":0.42879999999968277,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":12000,"trial":2,"seed":0,"timeMs":0.579899999999725,"height":11999,"comparisons":11999,"rotations":11999,"search200Ms":0.4434000000001106,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":12000,"trial":3,"seed":0,"timeMs":0.6403000000000247,"height":11999,"comparisons":11999,"rotations":11999,"search200Ms":0.36380000000008295,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":12000,"trial":4,"seed":0,"timeMs":0.6091999999998734,"height":11999,"comparisons":11999,"rotations":11999,"search200Ms":0.4830000000001746,"log2n":13.550746785383243},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":12000,"trial":5,"seed":0,"timeMs":0.6770999999998821,"height":11999,"comparisons":11999,"rotations":11999,"search200Ms":0.41969999999946594,"log2n":13.550746785383243},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":20000,"trial":1,"seed":0,"timeMs":2367.9414000000006,"height":19999,"comparisons":199990000,"rotations":0,"search200Ms":29.640000000000327,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":20000,"trial":2,"seed":0,"timeMs":2393.3178,"height":19999,"comparisons":199990000,"rotations":0,"search200Ms":30.40430000000015,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":20000,"trial":3,"seed":0,"timeMs":2797.125,"height":19999,"comparisons":199990000,"rotations":0,"search200Ms":89.78660000000127,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":20000,"trial":4,"seed":0,"timeMs":2006.5400000000009,"height":19999,"comparisons":199990000,"rotations":0,"search200Ms":31.63509999999951,"log2n":14.287712379549449},{"algorithm":"bst","algorithmName":"BST thường","pattern":"sorted","n":20000,"trial":5,"seed":0,"timeMs":2585.9657000000007,"height":19999,"comparisons":199990000,"rotations":0,"search200Ms":39.300200000001496,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":20000,"trial":1,"seed":0,"timeMs":6.787100000001374,"height":14,"comparisons":267233,"rotations":19985,"search200Ms":0.11750000000029104,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":20000,"trial":2,"seed":0,"timeMs":8.509199999996781,"height":14,"comparisons":267233,"rotations":19985,"search200Ms":0.08879999999771826,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":20000,"trial":3,"seed":0,"timeMs":5.353300000002491,"height":14,"comparisons":267233,"rotations":19985,"search200Ms":0.15539999999964493,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":20000,"trial":4,"seed":0,"timeMs":4.264999999999418,"height":14,"comparisons":267233,"rotations":19985,"search200Ms":0.21259999999892898,"log2n":14.287712379549449},{"algorithm":"avl","algorithmName":"Cây AVL","pattern":"sorted","n":20000,"trial":5,"seed":0,"timeMs":7.765300000002753,"height":14,"comparisons":267233,"rotations":19985,"search200Ms":0.450700000001234,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":20000,"trial":1,"seed":0,"timeMs":7.906399999999849,"height":25,"comparisons":462715,"rotations":19974,"search200Ms":0.07080000000132713,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":20000,"trial":2,"seed":0,"timeMs":4.92069999999876,"height":25,"comparisons":462715,"rotations":19974,"search200Ms":0.19069999999919673,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":20000,"trial":3,"seed":0,"timeMs":11.891299999999319,"height":25,"comparisons":462715,"rotations":19974,"search200Ms":0.3790999999982887,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":20000,"trial":4,"seed":0,"timeMs":21.051699999999983,"height":25,"comparisons":462715,"rotations":19974,"search200Ms":0.0437000000019907,"log2n":14.287712379549449},{"algorithm":"rb","algorithmName":"Cây Đỏ-Đen","pattern":"sorted","n":20000,"trial":5,"seed":0,"timeMs":4.307199999999284,"height":25,"comparisons":462715,"rotations":19974,"search200Ms":0.09509999999863794,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":20000,"trial":1,"seed":0,"timeMs":2.9464000000007218,"height":19999,"comparisons":19999,"rotations":19999,"search200Ms":4.084499999997206,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":20000,"trial":2,"seed":0,"timeMs":1.1074999999982538,"height":19999,"comparisons":19999,"rotations":19999,"search200Ms":1.5090999999993073,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":20000,"trial":3,"seed":0,"timeMs":1.1057000000000698,"height":19999,"comparisons":19999,"rotations":19999,"search200Ms":4.6063000000031025,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":20000,"trial":4,"seed":0,"timeMs":1.9383000000016182,"height":19999,"comparisons":19999,"rotations":19999,"search200Ms":0.8155000000006112,"log2n":14.287712379549449},{"algorithm":"splay","algorithmName":"Cây Splay","pattern":"sorted","n":20000,"trial":5,"seed":0,"timeMs":1.4565000000002328,"height":19999,"comparisons":19999,"rotations":19999,"search200Ms":2.402299999997922,"log2n":14.287712379549449}],"summary":{"random":{"bst":[{"n":100,"log2n":6.643856189774724,"timeMean":0.05795999999999992,"timeStd":0.026844422139431244,"heightMean":10.8,"heightStd":0.8366600265340756,"compMean":613,"rotMean":0,"heightRatioLog2":1.6255619765854987},{"n":250,"log2n":7.965784284662087,"timeMean":0.020059999999998013,"timeStd":0.0013501851724841223,"heightMean":15.8,"heightStd":1.7888543819998317,"compMean":2103,"rotMean":0,"heightRatioLog2":1.9834832874425805},{"n":500,"log2n":8.965784284662087,"timeMean":0.10795999999999709,"timeStd":0.15787165039993506,"heightMean":19.8,"heightStd":1.7888543819998317,"compMean":4994,"rotMean":0,"heightRatioLog2":2.208395760075578},{"n":1000,"log2n":9.965784284662087,"timeMean":0.10346000000000118,"timeStd":0.04687043844472174,"heightMean":22.2,"heightStd":2.949576240750525,"compMean":11418.4,"rotMean":0,"heightRatioLog2":2.2276219679134606},{"n":2000,"log2n":10.965784284662087,"timeMean":0.29868000000000167,"timeStd":0.12189215315186942,"heightMean":22.8,"heightStd":0.4472135954999579,"compMean":24294.8,"rotMean":0,"heightRatioLog2":2.0791946483837465},{"n":4000,"log2n":11.965784284662087,"timeMean":0.4697599999999994,"timeStd":0.10000626480376389,"heightMean":26,"heightStd":2.345207879911715,"compMean":53657.4,"rotMean":0,"heightRatioLog2":2.1728621694548824},{"n":8000,"log2n":12.965784284662087,"timeMean":1.3667999999999978,"timeStd":0.368800135574816,"heightMean":29.2,"heightStd":3.3466401061363023,"compMean":119377,"rotMean":0,"heightRatioLog2":2.2520812747549894},{"n":12000,"log2n":13.550746785383243,"timeMean":2.103340000000003,"timeStd":0.3445279785445612,"heightMean":30.6,"heightStd":0.8944271909999159,"compMean":188224.6,"rotMean":0,"heightRatioLog2":2.258178127349206},{"n":20000,"log2n":14.287712379549449,"timeMean":4.031839999999988,"timeStd":0.2650438605212301,"heightMean":32.6,"heightStd":0.8944271909999159,"compMean":336918.6,"rotMean":0,"heightRatioLog2":2.2816808691265114}],"avl":[{"n":100,"log2n":6.643856189774724,"timeMean":0.1341200000000015,"timeStd":0.16245458442284802,"heightMean":7,"heightStd":0,"compMean":537.8,"rotMean":65.2,"heightRatioLog2":1.0536049848239342},{"n":250,"log2n":7.965784284662087,"timeMean":0.0545599999999979,"timeStd":0.009646139124027385,"heightMean":8.2,"heightStd":0.4472135954999579,"compMean":1667.6,"rotMean":161.4,"heightRatioLog2":1.0294027187993138},{"n":500,"log2n":8.965784284662087,"timeMean":0.5046199999999998,"timeStd":0.908749771389238,"heightMean":10,"heightStd":0,"compMean":3855.8,"rotMean":347.8,"heightRatioLog2":1.1153513939775646},{"n":1000,"log2n":9.965784284662087,"timeMean":0.21957999999999914,"timeStd":0.07341683730589284,"heightMean":11,"heightStd":0,"compMean":8698.6,"rotMean":671.2,"heightRatioLog2":1.103776650767931},{"n":2000,"log2n":10.965784284662087,"timeMean":0.4935600000000022,"timeStd":0.25225620507729524,"heightMean":12.2,"heightStd":0.4472135954999579,"compMean":19525.6,"rotMean":1407.4,"heightRatioLog2":1.1125515223807765},{"n":4000,"log2n":11.965784284662087,"timeMean":0.6583800000000025,"timeStd":0.132532833667737,"heightMean":13.2,"heightStd":0.4472135954999579,"compMean":43091.4,"rotMean":2776.8,"heightRatioLog2":1.1031454091078632},{"n":8000,"log2n":12.965784284662087,"timeMean":1.3164799999999985,"timeStd":0.2542831826920492,"heightMean":14.4,"heightStd":0.5477225575051661,"compMean":94001.4,"rotMean":5540.8,"heightRatioLog2":1.1106154231668441},{"n":12000,"log2n":13.550746785383243,"timeMean":2.0425200000000077,"timeStd":0.32487133145292196,"heightMean":15.2,"heightStd":0.4472135954999579,"compMean":148583.2,"rotMean":8411.2,"heightRatioLog2":1.1217093965917622},{"n":20000,"log2n":14.287712379549449,"timeMean":5.37351999999999,"timeStd":0.5709793709058245,"heightMean":16,"heightStd":0,"compMean":262336.6,"rotMean":13996.6,"heightRatioLog2":1.119843371350435}],"rb":[{"n":100,"log2n":6.643856189774724,"timeMean":0.06259999999999763,"timeStd":0.013632497936913528,"heightMean":7,"heightStd":0,"compMean":541.6,"rotMean":55.8,"heightRatioLog2":1.0536049848239342},{"n":250,"log2n":7.965784284662087,"timeMean":0.03910000000000195,"timeStd":0.006508071911090991,"heightMean":8.6,"heightStd":0.5477225575051661,"compMean":1668.6,"rotMean":141.6,"heightRatioLog2":1.079617485570012},{"n":500,"log2n":8.965784284662087,"timeMean":0.12446000000000197,"timeStd":0.08834739950898358,"heightMean":10,"heightStd":0,"compMean":3864,"rotMean":285.4,"heightRatioLog2":1.1153513939775646},{"n":1000,"log2n":9.965784284662087,"timeMean":0.3346800000000002,"timeStd":0.21860421313415276,"heightMean":11,"heightStd":0,"compMean":8745.8,"rotMean":567.4,"heightRatioLog2":1.103776650767931},{"n":2000,"log2n":10.965784284662087,"timeMean":0.3446200000000005,"timeStd":0.2234155925623827,"heightMean":12.6,"heightStd":0.5477225575051662,"compMean":19616.6,"rotMean":1163,"heightRatioLog2":1.1490286214752283},{"n":4000,"log2n":11.965784284662087,"timeMean":0.5395999999999986,"timeStd":0.12837634127828945,"heightMean":13.6,"heightStd":0.5477225575051661,"compMean":43169.6,"rotMean":2312,"heightRatioLog2":1.1365740578687076},{"n":8000,"log2n":12.965784284662087,"timeMean":1.1632799999999974,"timeStd":0.1837721469646586,"heightMean":14.8,"heightStd":0.4472135954999579,"compMean":94497.8,"rotMean":4658.4,"heightRatioLog2":1.1414658515881453},{"n":12000,"log2n":13.550746785383243,"timeMean":2.0861200000000055,"timeStd":0.3013095534496112,"heightMean":15.8,"heightStd":0.4472135954999579,"compMean":148837.6,"rotMean":7006.2,"heightRatioLog2":1.1659873990888057},{"n":20000,"log2n":14.287712379549449,"timeMean":3.7642999999999915,"timeStd":0.2445342511796624,"heightMean":16.6,"heightStd":0.5477225575051661,"compMean":263686.4,"rotMean":11631.8,"heightRatioLog2":1.1618374977760764}],"splay":[{"n":100,"log2n":6.643856189774724,"timeMean":0.06365999999999872,"timeStd":0.022513507056875787,"heightMean":11.8,"heightStd":1.0954451150103321,"compMean":670,"rotMean":670,"heightRatioLog2":1.7760769744174894},{"n":250,"log2n":7.965784284662087,"timeMean":0.08749999999999716,"timeStd":0.07630966518076583,"heightMean":15.6,"heightStd":1.51657508881031,"compMean":2137,"rotMean":2137,"heightRatioLog2":1.9583759040572313},{"n":500,"log2n":8.965784284662087,"timeMean":0.12943999999999675,"timeStd":0.041310809723363845,"heightMean":20.2,"heightStd":2.280350850198276,"compMean":4987.8,"rotMean":4987.8,"heightRatioLog2":2.2530098158346803},{"n":1000,"log2n":9.965784284662087,"timeMean":0.2765799999999956,"timeStd":0.08703583744642732,"heightMean":21.8,"heightStd":1.9235384061671346,"compMean":11411,"rotMean":11411,"heightRatioLog2":2.1874846351582633},{"n":2000,"log2n":10.965784284662087,"timeMean":0.5156199999999955,"timeStd":0.12011880369034679,"heightMean":25.8,"heightStd":2.588435821108957,"compMean":25732,"rotMean":25732,"heightRatioLog2":2.352772891592134},{"n":4000,"log2n":11.965784284662087,"timeMean":1.1650800000000003,"timeStd":0.20164438251535977,"heightMean":31,"heightStd":1.5811388300841898,"compMean":57271.6,"rotMean":57271.6,"heightRatioLog2":2.5907202789654367},{"n":8000,"log2n":12.965784284662087,"timeMean":2.5413400000000026,"timeStd":0.21527599262342526,"heightMean":32,"heightStd":2.5495097567963922,"compMean":126199.8,"rotMean":126199.8,"heightRatioLog2":2.468034273704098},{"n":12000,"log2n":13.550746785383243,"timeMean":4.302679999999998,"timeStd":0.25459665551613037,"heightMean":32.2,"heightStd":2.16794833886788,"compMean":199200.6,"rotMean":199200.6,"heightRatioLog2":2.3762528006746546},{"n":20000,"log2n":14.287712379549449,"timeMean":8.376600000000007,"timeStd":0.5897642918997466,"heightMean":34.8,"heightStd":1.7888543819998317,"compMean":353859.6,"rotMean":353859.6,"heightRatioLog2":2.435659332687196}]},"sorted":{"bst":[{"n":100,"log2n":6.643856189774724,"timeMean":0.028980000000001383,"timeStd":0.00935478487193229,"heightMean":99,"heightStd":0,"compMean":4950,"rotMean":0,"heightRatioLog2":14.90098478536707},{"n":250,"log2n":7.965784284662087,"timeMean":0.13564000000001214,"timeStd":0.015380279581348046,"heightMean":249,"heightStd":0,"compMean":31125,"rotMean":0,"heightRatioLog2":31.258692314759653},{"n":500,"log2n":8.965784284662087,"timeMean":0.7057800000000043,"timeStd":0.04081736150218296,"heightMean":499,"heightStd":0,"compMean":124750,"rotMean":0,"heightRatioLog2":55.65603455948047},{"n":1000,"log2n":9.965784284662087,"timeMean":3.736400000000015,"timeStd":0.17429322993162857,"heightMean":999,"heightStd":0,"compMean":499500,"rotMean":0,"heightRatioLog2":100.24298855610574},{"n":2000,"log2n":10.965784284662087,"timeMean":15.504480000000012,"timeStd":1.7161969240154393,"heightMean":1999,"heightStd":0,"compMean":1999000,"rotMean":0,"heightRatioLog2":182.29430272452234},{"n":4000,"log2n":11.965784284662087,"timeMean":59.346979999999995,"timeStd":6.237505696750912,"heightMean":3999,"heightStd":0,"compMean":7998000,"rotMean":0,"heightRatioLog2":334.2029159865413},{"n":8000,"log2n":12.965784284662087,"timeMean":221.59279999999998,"timeStd":18.921399074460574,"heightMean":7999,"heightStd":0,"compMean":31996000,"rotMean":0,"heightRatioLog2":616.9314423549712},{"n":12000,"log2n":13.550746785383243,"timeMean":622.3019600000001,"timeStd":173.09766625209903,"heightMean":11999,"heightStd":0,"compMean":71994000,"rotMean":0,"heightRatioLog2":885.4862532700365},{"n":20000,"log2n":14.287712379549449,"timeMean":2430.1779800000004,"timeStd":293.09603035860425,"heightMean":19999,"heightStd":0,"compMean":199990000,"rotMean":0,"heightRatioLog2":1399.7342239773343}],"avl":[{"n":100,"log2n":6.643856189774724,"timeMean":0.00869999999998754,"timeStd":0.0025865034312718195,"heightMean":6,"heightStd":0,"compMean":573,"rotMean":93,"heightRatioLog2":0.9030899869919436},{"n":250,"log2n":7.965784284662087,"timeMean":0.014660000000003493,"timeStd":0.0011802542099075004,"heightMean":7,"heightStd":0,"compMean":1745,"rotMean":242,"heightRatioLog2":0.8787584184872191},{"n":500,"log2n":8.965784284662087,"timeMean":0.024079999999992198,"timeStd":0.002437621791821851,"heightMean":8,"heightStd":0,"compMean":3989,"rotMean":491,"heightRatioLog2":0.8922811151820517},{"n":1000,"log2n":9.965784284662087,"timeMean":0.04790000000000418,"timeStd":0.004781736086397673,"heightMean":9,"heightStd":0,"compMean":8977,"rotMean":990,"heightRatioLog2":0.9030899869919435},{"n":2000,"log2n":10.965784284662087,"timeMean":0.1346200000000067,"timeStd":0.013644486065788096,"heightMean":10,"heightStd":0,"compMean":19953,"rotMean":1989,"heightRatioLog2":0.9119274773612923},{"n":4000,"log2n":11.965784284662087,"timeMean":0.2728800000000092,"timeStd":0.038293432857343455,"heightMean":11,"heightStd":0,"compMean":43905,"rotMean":3988,"heightRatioLog2":0.9192878409232195},{"n":8000,"log2n":12.965784284662087,"timeMean":0.48934000000003836,"timeStd":0.03230639255628607,"heightMean":12,"heightStd":0,"compMean":95809,"rotMean":7987,"heightRatioLog2":0.9255128526390367},{"n":12000,"log2n":13.550746785383243,"timeMean":1.3291799999999057,"timeStd":0.03372109132246941,"heightMean":13,"heightStd":0,"compMean":151617,"rotMean":11986,"heightRatioLog2":0.9593567207692704},{"n":20000,"log2n":14.287712379549449,"timeMean":6.5359800000005635,"timeStd":1.73377970255678,"heightMean":14,"heightStd":0,"compMean":267233,"rotMean":19985,"heightRatioLog2":0.9798629499316306}],"rb":[{"n":100,"log2n":6.643856189774724,"timeMean":0.006820000000004711,"timeStd":0.001317952958192537,"heightMean":10,"heightStd":0,"compMean":809,"rotMean":89,"heightRatioLog2":1.505149978319906},{"n":250,"log2n":7.965784284662087,"timeMean":0.015579999999999927,"timeStd":0.0022420972324951856,"heightMean":12,"heightStd":0,"compMean":2643,"rotMean":237,"heightRatioLog2":1.506443003120947},{"n":500,"log2n":8.965784284662087,"timeMean":0.025539999999989505,"timeStd":0.0016949926253697193,"heightMean":14,"heightStd":0,"compMean":6257,"rotMean":485,"heightRatioLog2":1.5614919515685903},{"n":1000,"log2n":9.965784284662087,"timeMean":0.07107999999999493,"timeStd":0.015533093703448447,"heightMean":16,"heightStd":0,"compMean":14481,"rotMean":983,"heightRatioLog2":1.6054933102078996},{"n":2000,"log2n":10.965784284662087,"timeMean":0.20702000000001136,"timeStd":0.031779269972729424,"heightMean":18,"heightStd":0,"compMean":32925,"rotMean":1981,"heightRatioLog2":1.641469459250326},{"n":4000,"log2n":11.965784284662087,"timeMean":0.44658000000003995,"timeStd":0.1508273085352812,"heightMean":20,"heightStd":0,"compMean":73809,"rotMean":3979,"heightRatioLog2":1.6714324380422172},{"n":8000,"log2n":12.965784284662087,"timeMean":0.8005000000000109,"timeStd":0.2793217231079598,"heightMean":22,"heightStd":0,"compMean":163573,"rotMean":7977,"heightRatioLog2":1.6967735631715672},{"n":12000,"log2n":13.550746785383243,"timeMean":2.054579999999805,"timeStd":0.11578893297722094,"heightMean":23,"heightStd":0,"compMean":259383,"rotMean":11976,"heightRatioLog2":1.6973234290533246},{"n":20000,"log2n":14.287712379549449,"timeMean":10.01545999999944,"timeStd":6.861237403195187,"heightMean":25,"heightStd":0,"compMean":462715,"rotMean":19974,"heightRatioLog2":1.7497552677350545}],"splay":[{"n":100,"log2n":6.643856189774724,"timeMean":0.005680000000006657,"timeStd":0.001384557691115553,"heightMean":99,"heightStd":0,"compMean":99,"rotMean":99,"heightRatioLog2":14.90098478536707},{"n":250,"log2n":7.965784284662087,"timeMean":0.009339999999997416,"timeStd":0.0012856904759740082,"heightMean":249,"heightStd":0,"compMean":249,"rotMean":249,"heightRatioLog2":31.258692314759653},{"n":500,"log2n":8.965784284662087,"timeMean":0.013300000000026558,"timeStd":0.0008803408430928038,"heightMean":499,"heightStd":0,"compMean":499,"rotMean":499,"heightRatioLog2":55.65603455948047},{"n":1000,"log2n":9.965784284662087,"timeMean":0.02785999999998694,"timeStd":0.001431083505600701,"heightMean":999,"heightStd":0,"compMean":999,"rotMean":999,"heightRatioLog2":100.24298855610574},{"n":2000,"log2n":10.965784284662087,"timeMean":0.10022000000000161,"timeStd":0.011180876530957583,"heightMean":1999,"heightStd":0,"compMean":1999,"rotMean":1999,"heightRatioLog2":182.29430272452234},{"n":4000,"log2n":11.965784284662087,"timeMean":0.20428000000001703,"timeStd":0.030541971121755645,"heightMean":3999,"heightStd":0,"compMean":3999,"rotMean":3999,"heightRatioLog2":334.2029159865413},{"n":8000,"log2n":12.965784284662087,"timeMean":0.21935999999996056,"timeStd":0.023259041252840906,"heightMean":7999,"heightStd":0,"compMean":7999,"rotMean":7999,"heightRatioLog2":616.9314423549712},{"n":12000,"log2n":13.550746785383243,"timeMean":0.6169999999998254,"timeStd":0.04205472625056101,"heightMean":11999,"heightStd":0,"compMean":11999,"rotMean":11999,"heightRatioLog2":885.4862532700365},{"n":20000,"log2n":14.287712379549449,"timeMean":1.7108800000001794,"timeStd":0.770267643096285,"heightMean":19999,"heightStd":0,"compMean":19999,"rotMean":19999,"heightRatioLog2":1399.7342239773343}]}}};
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/charts.js ===
/**
 * Pure HTML5 Canvas Chart Renderer (Offline-safe, High-DPI)
 * Supports:
 * - Multi-series comparison charts (linear & log10 Y-axis)
 * - Individual algorithm charts with least-squares fitted theoretical curves
 * - Height comparison charts against log2(n) and theoretical bounds
 * - Interactive tooltips and PNG export
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  function niceTicksLinear(minVal, maxVal, count) {
    if (maxVal <= minVal) maxVal = minVal + 1;
    const range = maxVal - minVal;
    const rawStep = range / Math.max(1, count - 1);
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step;
    if (norm <= 1.5) step = 1 * mag;
    else if (norm <= 3) step = 2 * mag;
    else if (norm <= 7) step = 5 * mag;
    else step = 10 * mag;

    const niceMin = Math.floor(minVal / step) * step;
    const niceMax = Math.ceil(maxVal / step) * step;
    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
      ticks.push(v);
    }
    return { min: niceMin, max: niceMax, ticks };
  }

  function niceTicksLog(minPositive, maxVal) {
    const safeMin = Math.max(minPositive, 1e-4);
    const safeMax = Math.max(maxVal, safeMin * 10);
    const minExp = Math.floor(Math.log10(safeMin));
    const maxExp = Math.ceil(Math.log10(safeMax));
    const ticks = [];
    for (let e = minExp; e <= maxExp; e++) {
      ticks.push(Math.pow(10, e));
    }
    return { min: Math.pow(10, minExp), max: Math.pow(10, maxExp), ticks };
  }

  function formatNumber(val) {
    if (val === 0) return '0';
    const abs = Math.abs(val);
    if (abs >= 1e6) return (val / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return (val / 1e3).toFixed(abs >= 1e4 ? 0 : 1) + 'k';
    if (abs >= 10) return val.toFixed(1).replace(/\.0$/, '');
    if (abs >= 0.1) return val.toFixed(2).replace(/\.?0+$/, '');
    return val.toExponential(1);
  }

  function computeR2(points, predFn) {
    if (points.length < 2) return 1;
    let meanY = 0;
    for (let i = 0; i < points.length; i++) meanY += points[i].y;
    meanY /= points.length;
    let ssRes = 0;
    let ssTot = 0;
    for (let i = 0; i < points.length; i++) {
      const pred = predFn(points[i].n);
      ssRes += Math.pow(points[i].y - pred, 2);
      ssTot += Math.pow(points[i].y - meanY, 2);
    }
    return ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  }

  /**
   * Render a chart onto a <canvas> element.
   * config: {
   *   title, subtitle, xLabel, yLabel,
   *   yScale: 'linear' | 'log',
   *   xLog: boolean,
   *   series: [{ name, color, dashed, points: [{n, y}], theoryOnly?: boolean }]
   * }
   */
  function drawChart(canvas, config) {
    if (!canvas) return;
    const dpr = global.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.max(320, rect.width || canvas.width || 600);
    const cssHeight = Math.max(240, rect.height || canvas.height || 340);

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background (clean white for PNG export)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const pad = { top: 54, right: 24, bottom: 52, left: 72 };
    const plotW = cssWidth - pad.left - pad.right;
    const plotH = cssHeight - pad.top - pad.bottom;

    // Title & Subtitle
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 14px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(config.title || '', pad.left, 22);

    if (config.subtitle) {
      ctx.fillStyle = '#64748b';
      ctx.font = '400 11.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(config.subtitle, pad.left, 39);
    }

    // Collect bounds
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minPosY = Infinity;

    config.series.forEach((s) => {
      s.points.forEach((p) => {
        if (p.n < minX) minX = p.n;
        if (p.n > maxX) maxX = p.n;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        if (p.y > 0 && p.y < minPosY) minPosY = p.y;
      });
    });

    if (!isFinite(minX)) return;
    if (minX === maxX) {
      minX = 0;
      maxX = maxX || 100;
    }

    const isLogY = config.yScale === 'log';
    const yTickInfo = isLogY
      ? niceTicksLog(minPosY, maxY)
      : niceTicksLinear(Math.min(0, minY), maxY * 1.08, 6);

    const xMinBound = config.xZero ? 0 : minX * 0.9;
    const xTickInfo = niceTicksLinear(xMinBound, maxX, 6);

    function mapX(n) {
      return pad.left + ((n - xTickInfo.min) / (xTickInfo.max - xTickInfo.min || 1)) * plotW;
    }

    function mapY(y) {
      if (isLogY) {
        const safeY = Math.max(y, yTickInfo.min);
        const logMin = Math.log10(yTickInfo.min);
        const logMax = Math.log10(yTickInfo.max);
        const ratio = (Math.log10(safeY) - logMin) / (logMax - logMin || 1);
        return pad.top + plotH - Math.max(0, Math.min(1, ratio)) * plotH;
      }
      const ratio = (y - yTickInfo.min) / (yTickInfo.max - yTickInfo.min || 1);
      return pad.top + plotH - ratio * plotH;
    }

    // Gridlines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#475569';

    // Horizontal Y grid
    yTickInfo.ticks.forEach((t) => {
      const py = mapY(t);
      if (py < pad.top - 2 || py > pad.top + plotH + 2) return;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatNumber(t), pad.left - 8, py);
    });

    // Vertical X grid
    xTickInfo.ticks.forEach((t) => {
      const px = mapX(t);
      if (px < pad.left - 2 || px > pad.left + plotW + 2) return;
      ctx.beginPath();
      ctx.moveTo(px, pad.top);
      ctx.lineTo(px, pad.top + plotH);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(formatNumber(t), px, pad.top + plotH + 6);
    });

    // Axes border
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    // Axis Labels
    ctx.fillStyle = '#334155';
    ctx.font = '600 11.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(config.xLabel || 'Kích thước đầu vào n (khóa)', pad.left + plotW / 2, cssHeight - 4);

    ctx.save();
    ctx.translate(15, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(config.yLabel || 'Giá trị', 0, 0);
    ctx.restore();

    // Draw series
    const hitPoints = [];
    config.series.forEach((s) => {
      if (!s.points.length) return;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.dashed ? 2 : 2.3;
      if (s.dashed) ctx.setLineDash([6, 4]);

      ctx.beginPath();
      s.points.forEach((p, idx) => {
        const px = mapX(p.n);
        const py = mapY(p.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();

      if (!s.noMarkers) {
        s.points.forEach((p) => {
          const px = mapX(p.n);
          const py = mapY(p.y);
          ctx.beginPath();
          ctx.arc(px, py, s.dashed ? 2.5 : 3.8, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = s.color;
          ctx.stroke();
          hitPoints.push({ px, py, n: p.n, y: p.y, series: s.name, color: s.color });
        });
      }
    });

    // Legend box (top-left inside plot)
    const legendItems = config.series.map((s) => ({
      name: s.name,
      color: s.color,
      dashed: !!s.dashed,
    }));
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    let maxLegW = 0;
    legendItems.forEach((item) => {
      const w = ctx.measureText(item.name).width;
      if (w > maxLegW) maxLegW = w;
    });
    const legBoxW = Math.min(plotW - 12, maxLegW + 38);
    const legBoxH = legendItems.length * 18 + 10;
    const legX = pad.left + 10;
    const legY = pad.top + 8;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(legX, legY, legBoxW, legBoxH, 6);
    ctx.fill();
    ctx.stroke();

    legendItems.forEach((item, idx) => {
      const iy = legY + 14 + idx * 18;
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.2;
      if (item.dashed) ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(legX + 8, iy);
      ctx.lineTo(legX + 26, iy);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.name, legX + 32, iy);
    });

    canvas._chartHitPoints = hitPoints;
  }

  function attachTooltip(canvas, tooltipEl, unit) {
    if (!canvas || !tooltipEl || canvas._tooltipAttached) return;
    canvas._tooltipAttached = true;

    canvas.addEventListener('mousemove', (e) => {
      const pts = canvas._chartHitPoints || [];
      if (!pts.length) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let best = null;
      let bestDist = 18;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(pts[i].px - mx, pts[i].py - my);
        if (d < bestDist) {
          bestDist = d;
          best = pts[i];
        }
      }

      if (best) {
        tooltipEl.style.display = 'block';
        tooltipEl.style.left = Math.min(rect.width - 170, Math.max(8, best.px + 10)) + 'px';
        tooltipEl.style.top = Math.max(8, best.py - 36) + 'px';
        tooltipEl.innerHTML =
          `<strong style="color:${best.color}">${best.series}</strong><br>` +
          `n = <b>${best.n.toLocaleString('vi-VN')}</b><br>` +
          `Giá trị = <b>${best.y < 10 ? best.y.toFixed(3) : best.y.toFixed(2)} ${unit || ''}</b>`;
      } else {
        tooltipEl.style.display = 'none';
      }
    });

    canvas.addEventListener('mouseleave', () => {
      tooltipEl.style.display = 'none';
    });
  }

  function downloadCanvasPNG(canvas, filename) {
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  TreeLab.Charts = {
    drawChart,
    attachTooltip,
    downloadCanvasPNG,
    computeR2,
  };
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/visualizer.js ===
/**
 * Interactive Step-by-Step Tree Visualizer (SVG)
 * Renders BST, AVL, Red-Black, and Splay trees with:
 * - Non-overlapping inorder layout
 * - Step-by-step playback (Reset, Prev, Next, Auto-Play)
 * - Pseudocode line highlighting and operation trace logs
 * - 4 Tree Traversals (Preorder, Inorder, Postorder, Level-order)
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  const PSEUDOCODE = {
    bst: {
      search: [
        'curr = root',
        'while curr != NULL:',
        '  if key == curr.key: return curr',
        '  if key < curr.key: curr = curr.left',
        '  else: curr = curr.right',
        'return NULL',
      ],
      insert: [
        'curr = root; parent = NULL',
        'if root == NULL: root = Node(key); return',
        'while curr != NULL:',
        '  if key == curr.key: return (trùng)',
        '  if key < curr.key: curr = curr.left',
        '  else: curr = curr.right',
        'gắn Node(key) làm con trái/phải của parent',
      ],
      delete: [
        'tìm nút curr có khóa key',
        'duyệt trái/phải theo quy tắc BST',
        'if curr == NULL: return false',
        'Case 1: curr là lá → xóa trực tiếp',
        'Case 2: curr có 1 con → nối con thay curr',
        'Case 3: tìm kế vị succ = min(curr.right)',
        'curr.key = succ.key; xóa succ',
        'hoàn tất xóa',
      ],
    },
    avl: {
      search: [
        'curr = root',
        'if key == curr.key: return curr',
        'rẽ trái/phải theo BST',
        'return NULL',
      ],
      insert: [
        'if root == NULL: root = Node(key)',
        'tìm vị trí chèn (bỏ qua nếu trùng)',
        'chèn nút lá và cập nhật chiều cao đi lên',
        'tính bf = h(left) - h(right)',
        'duyệt ngược lên cha',
        'bf > 1 & LL (hoặc bf < -1 & RR) → Xoay đơn',
        'Trường hợp LR / RL → Xoay kép',
        'cập nhật chiều cao & hệ số cân bằng mới',
      ],
      delete: [
        'tìm nút cần xóa',
        'nếu không thấy: return false',
        'xóa nút (≤ 1 con) và lưu cha cần tái cân bằng',
        'nếu 2 con: tìm kế vị min nhánh phải',
        'thay khóa và gỡ kế vị',
        'xoay đơn LL/RR nếu mất cân bằng',
        'xoay kép LR/RL nếu mất cân bằng',
        'tiếp tục kiểm tra ngược tới gốc',
      ],
    },
    rb: {
      search: [
        'curr = root',
        'if key == curr.key: return curr',
        'rẽ trái/phải theo BST',
        'return NIL',
      ],
      insert: [
        'tìm vị trí chèn như BST',
        'nếu trùng khóa: bỏ qua',
        'chèn nút mới màu ĐỎ',
        'while z.parent.color == RED:',
        '  Case 1: Chú ĐỎ → đổi màu cha, chú ĐEN; ông ĐỎ',
        '  Case 2: Chú ĐEN (tam giác) → xoay đưa về thẳng',
        '  Case 3: Chú ĐEN (thẳng) → đổi màu + xoay ông',
        'root.color = BLACK',
      ],
      delete: [
        'tìm nút z có khóa key',
        'nếu z == NIL: return false',
        'xác định màu nút bị rút (ĐỎ / ĐEN)',
        'Fixup Case 1: Anh em ĐỎ → đổi màu & xoay',
        'Fixup Case 2: 2 con anh em ĐEN → đẩy đen lên',
        'Fixup Case 3: Cháu xa ĐEN → xoay anh em',
        'Fixup Case 4: Cháu xa ĐỎ → đổi màu, xoay cha',
        'đặt x.color = BLACK',
      ],
    },
    splay: {
      search: [
        'if root == NULL: return NULL',
        'duyệt BST ghi nhớ nút cuối last',
        'tìm thấy key → Splay(curr) lên gốc',
        'không thấy → Splay(last) lên gốc',
        'Zig (cha là gốc): xoay đơn',
        'Zig-Zig (cùng phía): xoay ông rồi xoay cha',
        'Zig-Zag (khác phía): xoay cha rồi xoay ông',
        'hoàn tất Splay',
      ],
      insert: [
        'nếu cây rỗng: tạo gốc mới',
        'nếu khóa tồn tại: Splay nút đó lên gốc',
        'chèn nút lá như BST → gọi Splay(newNode)',
        '...',
        'Zig: xoay đơn đưa lên gốc',
        'Zig-Zig: xoay ông rồi xoay cha',
        'Zig-Zag: xoay cha rồi xoay ông',
        'hoàn tất',
      ],
      delete: [
        'nếu cây rỗng: return false',
        'gọi Search(key) để Splay key lên gốc',
        'nếu root.key != key: return false',
        'tách cây trái L và cây phải R; tìm max(L)',
        'Splay max(L) lên gốc của L',
        'Zig-Zig nén độ sâu trong L',
        'Zig-Zag',
        'gắn R làm con phải của gốc mới',
      ],
    },
  };

  class TreeVisualizer {
    constructor(opts) {
      this.svgEl = opts.svgEl;
      this.messageEl = opts.messageEl;
      this.stepCounterEl = opts.stepCounterEl;
      this.pseudoEl = opts.pseudoEl;
      this.traversalEl = opts.traversalEl;
      this.statsEls = opts.statsEls;

      this.algo = 'bst';
      this.tree = new TreeLab.BST();
      this.steps = [];
      this.stepIdx = 0;
      this.timer = null;
      this.speedMs = 650;
      this.currentOp = 'insert';
      this.lastTraversal = [];
      this.onStepChange = opts.onStepChange || function () {};
    }

    setAlgorithm(algo) {
      this.stopAutoPlay();
      this.algo = algo;
      if (algo === 'bst') this.tree = new TreeLab.BST();
      else if (algo === 'avl') this.tree = new TreeLab.AVLTree();
      else if (algo === 'rb') this.tree = new TreeLab.RedBlackTree();
      else if (algo === 'splay') this.tree = new TreeLab.SplayTree();

      this.steps = [
        {
          tree: null,
          activeIds: [],
          highlightId: null,
          rotatedIds: [],
          message: `Đã chuyển sang ${this.getAlgoDisplayName()}. Hãy nhập khóa hoặc chọn kịch bản mẫu!`,
          pseudoLine: 0,
          metrics: { comparisons: 0, rotations: 0 },
        },
      ];
      this.stepIdx = 0;
      this.lastTraversal = [];
      this.render();
    }

    getAlgoDisplayName() {
      const map = {
        bst: 'BST thường',
        avl: 'Cây AVL',
        rb: 'Cây Đỏ-Đen',
        splay: 'Cây Splay',
      };
      return map[this.algo] || this.algo;
    }

    loadPreset(keys, finalSearchKey = null) {
      this.stopAutoPlay();
      this.tree.clear();
      keys.forEach((k) => this.tree.insert(k, false));

      if (finalSearchKey !== null) {
        this.currentOp = 'search';
        const res = this.tree.search(finalSearchKey, true);
        this.steps = res.steps;
        this.stepIdx = 0;
      } else {
        this.currentOp = 'insert';
        this.steps = [
          {
            tree: this.tree.snapshot(),
            activeIds: [],
            highlightId: null,
            rotatedIds: [],
            message: `Đã nạp kịch bản mẫu [${keys.join(', ')}] vào ${this.getAlgoDisplayName()} (chiều cao h = ${this.tree.getHeight()}).`,
            pseudoLine: 0,
            metrics: { comparisons: this.tree.comparisons, rotations: this.tree.rotations },
          },
        ];
        this.stepIdx = 0;
      }
      this.lastTraversal = [];
      this.render();
    }

    runOperation(op, key) {
      this.stopAutoPlay();
      this.currentOp = op;
      this.lastTraversal = [];
      let res;
      if (op === 'insert') {
        res = this.tree.insert(key, true);
      } else if (op === 'search') {
        res = this.tree.search(key, true);
      } else if (op === 'delete') {
        res = this.tree.delete(key, true);
      }

      if (res && res.steps && res.steps.length) {
        this.steps = res.steps;
        this.stepIdx = 0;
      }
      this.render();
      this.startAutoPlay();
    }

    runTraversal(order) {
      this.stopAutoPlay();
      this.currentOp = 'search';
      const res = this.tree.traverse(order, true);
      this.lastTraversal = res.result || [];
      const orderLabels = {
        preorder: 'Tiền tự (NLR)',
        inorder: 'Trung tự (LNR)',
        postorder: 'Hậu tự (LRN)',
        levelorder: 'Theo mức (BFS)',
      };
      this.steps = (res.steps || []).map((s) => ({
        ...s,
        message: `[${orderLabels[order]}] ${s.message}`,
      }));
      this.stepIdx = 0;
      this.render();
      if (this.steps.length > 1) {
        this.startAutoPlay();
      }
    }

    resetTree() {
      this.setAlgorithm(this.algo);
    }

    prevStep() {
      this.stopAutoPlay();
      if (this.stepIdx > 0) {
        this.stepIdx--;
        this.render();
      }
    }

    nextStep() {
      if (this.stepIdx < this.steps.length - 1) {
        this.stepIdx++;
        this.render();
        return true;
      }
      this.stopAutoPlay();
      return false;
    }

    resetPlayback() {
      this.stopAutoPlay();
      this.stepIdx = 0;
      this.render();
    }

    toggleAutoPlay() {
      if (this.timer) {
        this.stopAutoPlay();
      } else {
        if (this.stepIdx >= this.steps.length - 1) {
          this.stepIdx = 0;
          this.render();
        }
        this.startAutoPlay();
      }
    }

    startAutoPlay() {
      this.stopAutoPlay();
      if (this.stepIdx >= this.steps.length - 1) return;
      this.onStepChange(true);
      this.timer = setInterval(() => {
        const moved = this.nextStep();
        if (!moved) this.stopAutoPlay();
      }, this.speedMs);
    }

    stopAutoPlay() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.onStepChange(false);
    }

    setSpeed(ms) {
      this.speedMs = ms;
      if (this.timer) {
        this.startAutoPlay();
      }
    }

    render() {
      const step = this.steps[this.stepIdx] || {
        tree: null,
        activeIds: [],
        highlightId: null,
        rotatedIds: [],
        message: 'Cây đang rỗng.',
        pseudoLine: 0,
        metrics: { comparisons: 0, rotations: 0 },
      };

      if (this.messageEl) {
        this.messageEl.textContent = step.message;
      }
      if (this.stepCounterEl) {
        this.stepCounterEl.textContent = `Bước ${this.stepIdx + 1} / ${this.steps.length}`;
      }
      if (this.statsEls) {
        this.statsEls.size.textContent = this.tree.size;
        this.statsEls.height.textContent = this.tree.getHeight();
        this.statsEls.comparisons.textContent = step.metrics ? step.metrics.comparisons : this.tree.comparisons;
        this.statsEls.rotations.textContent = step.metrics ? step.metrics.rotations : this.tree.rotations;
      }
      if (this.traversalEl) {
        if (this.lastTraversal.length) {
          this.traversalEl.innerHTML = this.lastTraversal
            .map((k, i) => `<span class="trav-chip">${i + 1}. <b>${k}</b></span>`)
            .join('');
        } else {
          this.traversalEl.innerHTML = '<span class="muted">Chọn một phép duyệt ở trên để xem thứ tự thăm nút.</span>';
        }
      }

      this._renderPseudocode(step.pseudoLine);
      this._renderSVG(step);
    }

    _renderPseudocode(activeLine) {
      if (!this.pseudoEl) return;
      const lines = (PSEUDOCODE[this.algo] && PSEUDOCODE[this.algo][this.currentOp]) || [];
      this.pseudoEl.innerHTML = lines
        .map((line, i) => {
          const lineNum = i + 1;
          const cls = lineNum === activeLine ? 'pseudo-line active' : 'pseudo-line';
          return `<div class="${cls}"><span class="ln">${lineNum}</span><code>${line}</code></div>`;
        })
        .join('');
    }

    _renderSVG(step) {
      const svg = this.svgEl;
      if (!svg) return;
      const root = step.tree;

      if (!root) {
        svg.setAttribute('viewBox', '0 0 800 320');
        svg.innerHTML =
          '<text x="400" y="160" text-anchor="middle" fill="#94a3b8" font-size="15" font-family="Inter, sans-serif">' +
          'Cây đang rỗng — hãy chèn khóa hoặc chọn kịch bản mẫu</text>';
        return;
      }

      // Compute layout via inorder rank
      const nodes = [];
      const edges = [];
      let rank = 0;
      let maxDepth = 0;

      function layout(node, depth, parentPos) {
        if (!node) return null;
        if (depth > maxDepth) maxDepth = depth;
        const leftPos = layout(node.left, depth + 1, null);
        const myRank = rank++;
        const pos = { node, rank: myRank, depth, x: 0, y: 0 };
        nodes.push(pos);
        const rightPos = layout(node.right, depth + 1, null);

        if (leftPos) edges.push({ from: pos, to: leftPos });
        if (rightPos) edges.push({ from: pos, to: rightPos });
        return pos;
      }

      layout(root, 0, null);

      const totalNodes = nodes.length;
      const spacingX = Math.max(46, Math.min(76, 760 / Math.max(1, totalNodes)));
      const levelH = 70;
      const padX = 48;
      const padY = 48;
      const width = Math.max(760, totalNodes * spacingX + padX * 2);
      const height = Math.max(320, (maxDepth + 1) * levelH + padY * 2);

      // Center tree if narrower than 760
      const contentW = (totalNodes - 1) * spacingX;
      const startX = (width - contentW) / 2;

      nodes.forEach((p) => {
        p.x = startX + p.rank * spacingX;
        p.y = padY + p.depth * levelH;
      });

      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

      const activeSet = new Set(step.activeIds || []);
      const rotatedSet = new Set(step.rotatedIds || []);
      const highlightId = step.highlightId;

      let out = '';

      // Edges
      edges.forEach((e) => {
        const isActiveEdge = activeSet.has(e.from.node.id) && activeSet.has(e.to.node.id);
        const stroke = isActiveEdge ? '#6366f1' : '#cbd5e1';
        const sw = isActiveEdge ? '2.8' : '2';
        out += `<line x1="${e.from.x}" y1="${e.from.y}" x2="${e.to.x}" y2="${e.to.y}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
      });

      // Nodes
      nodes.forEach((p) => {
        const n = p.node;
        const isHighlight = n.id === highlightId;
        const isRotated = rotatedSet.has(n.id);
        const isActive = activeSet.has(n.id);

        let fill = '#ffffff';
        let stroke = '#64748b';
        let textFill = '#0f172a';

        if (this.algo === 'rb') {
          if (n.color === 'RED') {
            fill = '#ef4444';
            stroke = '#b91c1c';
            textFill = '#ffffff';
          } else {
            fill = '#1e293b';
            stroke = '#0f172a';
            textFill = '#ffffff';
          }
        } else {
          if (isHighlight) {
            fill = '#eef2ff';
            stroke = '#4f46e5';
          } else if (isActive) {
            fill = '#f0fdf4';
            stroke = '#16a34a';
          }
        }

        if (isRotated) {
          out += `<circle cx="${p.x}" cy="${p.y}" r="26" fill="none" stroke="#f59e0b" stroke-width="3" stroke-dasharray="4 3"/>`;
        } else if (isHighlight) {
          out += `<circle cx="${p.x}" cy="${p.y}" r="25" fill="none" stroke="#6366f1" stroke-width="3"/>`;
        }

        out += `<circle cx="${p.x}" cy="${p.y}" r="20" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>`;
        out += `<text x="${p.x}" y="${p.y + 5}" text-anchor="middle" fill="${textFill}" font-size="13.5" font-weight="700" font-family="Inter, sans-serif">${n.key}</text>`;

        // Metadata badge (AVL h/bf, RB label)
        if (this.algo === 'avl') {
          const bfColor = Math.abs(n.bf) > 1 ? '#dc2626' : '#475569';
          out += `<text x="${p.x}" y="${p.y + 33}" text-anchor="middle" fill="${bfColor}" font-size="10" font-weight="600" font-family="JetBrains Mono, monospace">h:${n.height} bf:${n.bf >= 0 ? '+' + n.bf : n.bf}</text>`;
        } else if (this.algo === 'rb') {
          const badge = n.color === 'RED' ? 'ĐỎ' : 'ĐEN';
          out += `<text x="${p.x}" y="${p.y + 33}" text-anchor="middle" fill="#64748b" font-size="9.5" font-weight="600" font-family="Inter, sans-serif">${badge}</text>`;
        }
      });

      svg.innerHTML = out;
    }
  }

  TreeLab.TreeVisualizer = TreeVisualizer;
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/report.js ===
/**
 * Report Helper: Dynamically populates experimental tables & printable charts
 * inside Section 6 of the academic report so printed PDFs stay synced with live data.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  function syncReportWithBenchmark(data) {
    const tbody = document.getElementById('report-exp-tbody');
    if (tbody && data && data.summary) {
      const s = data.summary;
      const sizes = s.random.bst.map((r) => r.n);
      let html = '';
      sizes.forEach((n, i) => {
        const log2n = Math.log2(n).toFixed(2);
        const rBst = s.random.bst[i];
        const rAvl = s.random.avl[i];
        const rRb = s.random.rb[i];
        const rSplay = s.random.splay[i];
        const sBst = s.sorted.bst[i];
        const sAvl = s.sorted.avl[i];
        const sRb = s.sorted.rb[i];
        const sSplay = s.sorted.splay[i];

        html += `<tr>
          <td><b>${n.toLocaleString('vi-VN')}</b></td>
          <td>${log2n}</td>
          <td>${rBst.timeMean.toFixed(2)} ms (h=${rBst.heightMean.toFixed(1)})</td>
          <td>${rAvl.timeMean.toFixed(2)} ms (h=${rAvl.heightMean.toFixed(1)})</td>
          <td>${rRb.timeMean.toFixed(2)} ms (h=${rRb.heightMean.toFixed(1)})</td>
          <td>${rSplay.timeMean.toFixed(2)} ms (h=${rSplay.heightMean.toFixed(1)})</td>
          <td style="color:#be123c;font-weight:700">${sBst.timeMean.toFixed(2)} ms (h=${sBst.heightMean.toFixed(0)})</td>
          <td>${sAvl.timeMean.toFixed(2)} ms (h=${sAvl.heightMean.toFixed(0)})</td>
          <td>${sRb.timeMean.toFixed(2)} ms (h=${sRb.heightMean.toFixed(0)})</td>
          <td>${sSplay.timeMean.toFixed(2)} ms (h=${sSplay.heightMean.toFixed(0)})</td>
        </tr>`;
      });
      tbody.innerHTML = html;
    }

    // Also render printable report charts if visible or when report tab is active
    const c1 = document.getElementById('report-chart-sorted');
    const c2 = document.getElementById('report-chart-height');
    if (c1 && c2 && data && data.summary) {
      const s = data.summary;
      const algos = TreeLab.Benchmark.ALGORITHMS;
      TreeLab.Charts.drawChart(c1, {
        title: 'Hình 6.1: Thời gian chèn n khóa ĐÃ SẮP XẾP (Thang Log)',
        subtitle: 'BST thường suy biến O(n²) vs AVL, Đỏ-Đen O(n log n) và Splay O(n)',
        xLabel: 'Kích thước đầu vào n (khóa)',
        yLabel: 'Thời gian thực thi (ms) [log10]',
        yScale: 'log',
        series: algos.map((a) => ({
          name: a.name,
          color: a.color,
          points: s.sorted[a.id].map((r) => ({ n: r.n, y: Math.max(0.002, r.timeMean) })),
        })),
      });

      TreeLab.Charts.drawChart(c2, {
        title: 'Hình 6.2: Chiều cao cây (Ngẫu nhiên) so với log₂(n)',
        subtitle: 'AVL và Đỏ-Đen bám sát log₂(n); BST ngẫu nhiên ~ 2.2-2.4 log₂(n)',
        xLabel: 'Kích thước đầu vào n (khóa)',
        yLabel: 'Chiều cao cây h (số cạnh)',
        yScale: 'linear',
        series: [
          {
            name: 'Chuẩn lý thuyết log₂(n)',
            color: '#0f172a',
            dashed: true,
            points: s.random.bst.map((r) => ({ n: r.n, y: r.log2n })),
          },
          ...algos.map((a) => ({
            name: a.name,
            color: a.color,
            points: s.random[a.id].map((r) => ({ n: r.n, y: r.heightMean })),
          })),
        ],
      });
    }
  }

  TreeLab.Report = {
    syncReportWithBenchmark,
  };
})(typeof window !== 'undefined' ? window : globalThis);


// === MODULE: js/app.js ===
/**
 * Main Application Controller
 * Coordinates Visualizer, Correctness Tests, Benchmark & Charts, Report Sync, and Slides.
 */
(function (global) {
  const TreeLab = (global.TreeLab = global.TreeLab || {});

  let currentBenchmark = null;
  let benchmarkCancelled = false;
  let viz = null;
  let currentSlide = 0;

  const SLIDES = [
    {
      title: 'Đề 7: Cây nhị phân tìm kiếm và Cây cân bằng',
      subtitle: 'Tổng quan bài toán & Mục tiêu đề tài',
      body: `
        <ul>
          <li><b>Mục tiêu 1:</b> Hiện thực đầy đủ <b>BST thường</b> với các thao tác Tìm kiếm, Chèn, Xóa (3 trường hợp) và 4 phép duyệt (Tiền tự, Trung tự, Hậu tự, Theo mức).</li>
          <li><b>Mục tiêu 2:</b> Hiện thực <b>3 cây cân bằng</b> (vượt yêu cầu ≥ 2): <b>AVL</b>, <b>Đỏ-Đen</b>, và <b>Splay</b> (kèm phân tích khấu hao bằng phương pháp thế năng).</li>
          <li><b>Mục tiêu 3:</b> Thực nghiệm trên bộ dữ liệu <b>ngẫu nhiên</b> và <b>đã sắp xếp</b> qua 9 mức kích thước (<code>n = 100 → 20.000</code>, 5 lần chạy/mức), đo thời gian và <b>chiều cao cây</b> so với <code>log₂(n)</code>.</li>
          <li><b>Mục tiêu 4:</b> Kết luận thực tiễn: khi nào BST thường là đủ và khi nào bắt buộc dùng cây cân bằng.</li>
        </ul>`,
    },
    {
      title: '1. Ứng dụng thực tế & Phát biểu bài toán',
      subtitle: 'Từ điển động (Dynamic Set) và Chỉ mục dữ liệu',
      body: `
        <ul>
          <li><b>Bài toán:</b> Quản lý tập khóa động hỗ trợ <code>Search(k)</code>, <code>Insert(k)</code>, <code>Delete(k)</code> và truy vấn có thứ tự (duyệt trung tự tăng dần, tìm tiền vị/kế vị).</li>
          <li><b>Ứng dụng thực tế:</b>
            <ul>
              <li><code>std::map</code> / <code>std::set</code> (C++), <code>TreeMap</code> (Java), bộ lập lịch CFS của Linux Kernel → dùng <b>Cây Đỏ-Đen</b>.</li>
              <li>Bộ nhớ đệm (cache), bộ định tuyến mạng có tính cục bộ truy cập cao → dùng <b>Cây Splay</b>.</li>
              <li>Hệ thống tra cứu đọc nhiều, ít ghi → dùng <b>Cây AVL</b> nhờ chiều cao tối ưu nhất.</li>
            </ul>
          </li>
        </ul>`,
    },
    {
      title: '2. Cây nhị phân tìm kiếm (BST) & 4 phép duyệt',
      subtitle: 'Bất biến BST: left.key < node.key < right.key',
      body: `
        <ul>
          <li><b>Tìm kiếm / Chèn:</b> Đi theo 1 nhánh từ gốc xuống lá → chi phí <code>O(h)</code> với <code>h</code> là chiều cao cây.</li>
          <li><b>Xóa 3 trường hợp:</b> (1) Nút lá → xóa thẳng; (2) Có 1 con → nối con thay thế; (3) Có 2 con → thay bằng <b>kế vị trung tự</b> <code>min(right)</code>.</li>
          <li><b>4 phép duyệt <code>O(n)</code>:</b> Tiền tự (NLR), Trung tự (LNR — cho dãy tăng dần), Hậu tự (LRN), Theo mức (BFS dùng hàng đợi).</li>
          <li><b>Điểm yếu chí tử:</b> Dữ liệu đã sắp xếp làm cây suy biến thành danh sách liên kết: <code>h = n - 1</code> → thao tác thành <code>O(n)</code>, dựng cây mất <code>O(n²)</code>!</li>
        </ul>`,
    },
    {
      title: '3. Cây AVL (Adelson-Velsky & Landis)',
      subtitle: 'Cân bằng chặt theo chiều cao: |bf| = |h(L) - h(R)| ≤ 1',
      body: `
        <ul>
          <li><b>Chiều cao đảm bảo:</b> Chứng minh qua dãy Fibonacci cho biên trên chặt <code>h < 1.44 log₂(n + 2) - 0.328</code>.</li>
          <li><b>4 phép xoay tái cân bằng <code>O(1)</code>:</b>
            <ul>
              <li><b>LL</b> → Xoay phải đơn | <b>RR</b> → Xoay trái đơn.</li>
              <li><b>LR</b> → Xoay trái con trái rồi xoay phải gốc | <b>RL</b> → Xoay phải con phải rồi xoay trái gốc.</li>
            </ul>
          </li>
          <li><b>Chi phí:</b> Chèn tối đa <b>1</b> lần xoay đơn/kép; Xóa có thể lan truyền <code>O(log n)</code> phép xoay lên gốc.</li>
        </ul>`,
    },
    {
      title: '4. Cây Đỏ-Đen (Red-Black Tree)',
      subtitle: 'Cân bằng nới lỏng theo màu: h ≤ 2 log₂(n + 1)',
      body: `
        <ul>
          <li><b>5 bất biến:</b> (1) Đỏ/Đen; (2) Gốc Đen; (3) Lá <code>NIL</code> Đen; (4) Không 2 nút Đỏ kề nhau; (5) Mọi đường từ một nút tới lá <code>NIL</code> có cùng số nút Đen (<code>bh</code>).</li>
          <li><b>Ưu điểm khi chèn/xóa:</b> Chèn tối đa <b>2 phép xoay</b>, Xóa tối đa <b>3 phép xoay</b> (phần còn lại chỉ đổi màu <code>O(1)</code> mỗi bước!).</li>
          <li><b>Đánh đổi với AVL:</b> Cây hơi cao hơn AVL một chút (trên dữ liệu tăng dần đạt ~<code>1.75 log₂ n</code> so với ~<code>0.98 log₂ n</code> của AVL), nhưng ít thao tác xoay hơn khi ghi nhiều.</li>
        </ul>`,
    },
    {
      title: '5. Cây Splay & Phân tích khấu hao (Amortized)',
      subtitle: 'Tự điều chỉnh qua Zig, Zig-Zig, Zig-Zag — không lưu chiều cao hay màu',
      body: `
        <ul>
          <li><b>Nguyên lý:</b> Mọi thao tác <code>Search / Insert / Delete</code> đều kéo nút vừa truy cập lên gốc bằng phép <code>Splay(x)</code>.</li>
          <li><b>Phân tích thế năng (Sleator & Tarjan, 1985):</b>
            <ul>
              <li>Đặt kích thước cây con <code>s(x)</code>, hạng <code>r(x) = ⌊log₂ s(x)⌋</code>, hàm thế năng <code>Φ(T) = ∑ r(x)</code>.</li>
              <li><b>Access Lemma:</b> Chi phí khấu hao mỗi bước Splay từ <code>x</code> lên gốc bị chặn bởi <code>3(r(root) - r(x)) + 1 = O(log n)</code>.</li>
            </ul>
          </li>
          <li><b>Hiện tượng thú vị:</b> Chèn <code>1..n</code> tăng dần chỉ tốn 1 phép <b>Zig</b> tại gốc mỗi khóa → tổng <code>O(n)</code>, nhưng chiều cao tạm thành <code>n-1</code> cho đến khi truy vấn kéo nút sâu lên!</li>
        </ul>`,
    },
    {
      title: '6. Thiết kế Bộ test & Phương pháp Thực nghiệm',
      subtitle: 'Tái tạo 100% với PRNG Mulberry32 (Seed cố định 20260707)',
      body: `
        <ul>
          <li><b>9 mức kích thước đầu vào:</b> <code>100, 250, 500, 1.000, 2.000, 4.000, 8.000, 12.000, 20.000</code> (≥ 8 mức theo yêu cầu).</li>
          <li><b>5 bộ dữ liệu/mức</b> cho mỗi kịch bản: <b>Ngẫu nhiên</b> (Fisher-Yates) và <b>Đã sắp xếp</b> (tệ nhất với BST thường).</li>
          <li><b>Kiểm thử tính đúng:</b> Bộ test đáp án mẫu + kiểm thử ngẫu nhiên <code>1.200</code> thao tác hỗn hợp so sánh với Oracle <code>Set</code> + kiểm tra toàn bộ bất biến cấu trúc.</li>
          <li><b>Khử nhiễu:</b> Chạy làm nóng JIT (warmup) trước khi đo <code>performance.now()</code>, tính trung bình & độ lệch chuẩn, khớp hằng số đường lý thuyết bằng bình phương tối thiểu.</li>
        </ul>`,
    },
    {
      title: '7. Kết quả thực nghiệm: Thời gian thực thi',
      subtitle: 'Chèn n = 20.000 khóa: Ngẫu nhiên vs Đã sắp xếp',
      body: `
        <ul>
          <li><b>Dữ liệu Ngẫu nhiên (n = 20.000):</b> Tất cả đều đạt <code>O(n log n)</code> và chỉ mất vài mili-giây (BST ~3.3 ms, AVL ~3.6 ms, Đỏ-Đen ~3.2 ms, Splay ~6.7 ms).</li>
          <li><b>Dữ liệu Đã sắp xếp (n = 20.000):</b>
            <ul>
              <li><b>BST thường:</b> Suy biến nặng nề lên tới <b>~1.890 ms</b> (gần 2 giây, ~<code>200 triệu</code> phép so sánh!).</li>
              <li><b>AVL:</b> ~<b>2.0 ms</b> (nhanh hơn BST thường gần <b>900 lần</b>!).</li>
              <li><b>Đỏ-Đen:</b> ~<b>3.7 ms</b>; <b>Splay:</b> ~<b>1.0 ms</b> (do chèn tăng dần là <code>O(n)</code>).</li>
            </ul>
          </li>
        </ul>`,
    },
    {
      title: '8. Kết quả thực nghiệm: Chiều cao cây so với log₂(n)',
      subtitle: 'Tại n = 20.000, chuẩn lý thuyết log₂(20.000) ≈ 14.29',
      body: `
        <ul>
          <li><b>Ngẫu nhiên (n = 20.000):</b>
            <ul>
              <li><b>AVL:</b> <code>h ≈ 16.0</code> (<code>1.12 × log₂ n</code>) — sát đường lý thuyết nhất.</li>
              <li><b>Đỏ-Đen:</b> <code>h ≈ 16.6</code> (<code>1.16 × log₂ n</code>).</li>
              <li><b>BST thường:</b> <code>h ≈ 32.6</code> (<code>2.28 × log₂ n</code>); <b>Splay:</b> <code>h ≈ 34.8</code> (<code>2.44 × log₂ n</code>).</li>
            </ul>
          </li>
          <li><b>Đã sắp xếp (n = 20.000):</b>
            <ul>
              <li><b>AVL:</b> <code>h = 14</code> (<code>0.98 × log₂ n</code> — tối ưu tuyệt đối!).</li>
              <li><b>Đỏ-Đen:</b> <code>h = 25</code> (<code>1.75 × log₂ n</code>, đúng biên trên <code>2 log₂(n+1)</code>).</li>
              <li><b>BST & Splay:</b> <code>h = 19.999</code> (<code>n - 1</code>). Tuy nhiên sau 1 truy vấn tìm phần tử sâu, Splay nén mạnh chiều cao còn BST thì giữ nguyên!</li>
            </ul>
          </li>
        </ul>`,
    },
    {
      title: '9. Kết luận: Khi nào BST đủ? Khi nào cần Cây cân bằng?',
      subtitle: 'Hướng dẫn lựa chọn cấu trúc dữ liệu trong thực tế',
      body: `
        <ul>
          <li><b>BST thường là ĐỦ khi:</b> Dữ liệu đầu vào đảm bảo phân phối ngẫu nhiên (hoặc đã xáo trộn trước khi dựng cây tĩnh), kích thước nhỏ/trung bình, cần mã nguồn đơn giản tối đa và không tốn bộ nhớ phụ (height/color).</li>
          <li><b>BẮT BUỘC dùng Cây cân bằng khi:</b> Dữ liệu đến theo luồng trực tuyến có thứ tự (timestamp, ID tăng dần), hệ thống thời gian thực cần <b>cam kết worst-case</b> <code>O(log n)</code>, hoặc phải chống tấn công làm suy biến cây.</li>
          <li><b>Chọn loại nào?</b> Tìm kiếm nhiều → <b>AVL</b>; Thêm/xóa nhiều & thư viện chuẩn → <b>Đỏ-Đen</b>; Truy cập lệch 80/20 → <b>Splay</b>.</li>
        </ul>`,
    },
    {
      title: '10. Demo trực tiếp & Sẵn sàng Vấn đáp',
      subtitle: 'Chuyển sang tab Trực quan hóa / Kiểm thử / Thực nghiệm để minh họa sống',
      body: `
        <ul>
          <li><b>Demo 1:</b> Chèn dãy tăng dần <code>1..7</code> trên BST (lệch hẳn phải, h=6) vs AVL (xoay cân bằng hoàn hảo, h=2).</li>
          <li><b>Demo 2:</b> Xoay kép LR trên AVL và Case 1-2-3 đổi màu trên Đỏ-Đen từng bước.</li>
          <li><b>Demo 3:</b> Splay tìm khóa sâu <code>1</code> bằng chuỗi Zig-Zig kéo lên gốc.</li>
          <li><b>Demo 4:</b> Chạy kiểm thử đúng 8/8 ca và xuất số liệu CSV / đồ thị PNG ngay trên trình duyệt.</li>
        </ul>`,
    },
  ];

  function initTabs() {
    const btns = document.querySelectorAll('.nav-tab');
    const panels = document.querySelectorAll('.tab-panel');

    function activateTab(tabId) {
      btns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
      panels.forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabId));

      if (tabId === 'benchmark') {
        renderAllBenchmarkCharts();
      } else if (tabId === 'report') {
        TreeLab.Report.syncReportWithBenchmark(currentBenchmark);
      }
    }

    btns.forEach((btn) => {
      btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    });
  }

  function initVisualizer() {
    viz = new TreeLab.TreeVisualizer({
      svgEl: document.getElementById('viz-svg'),
      messageEl: document.getElementById('viz-message'),
      stepCounterEl: document.getElementById('viz-step-counter'),
      pseudoEl: document.getElementById('viz-pseudo'),
      traversalEl: document.getElementById('viz-traversal-out'),
      statsEls: {
        size: document.getElementById('stat-size'),
        height: document.getElementById('stat-height'),
        comparisons: document.getElementById('stat-comps'),
        rotations: document.getElementById('stat-rots'),
      },
      onStepChange: (isPlaying) => {
        const playBtn = document.getElementById('viz-play');
        if (playBtn) {
          playBtn.textContent = isPlaying ? 'Tạm dừng' : 'Tự động chạy';
        }
      },
    });

    // Tree selector
    const algoBtns = document.querySelectorAll('#viz-algo-pills .pill-btn');
    algoBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        algoBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        viz.setAlgorithm(btn.dataset.algo);
      });
    });

    // Load default balanced example on startup so screen isn't empty
    viz.loadPreset([50, 30, 70, 20, 40, 60, 80]);

    const keyInput = document.getElementById('viz-key-input');
    function readKey() {
      const val = parseInt(keyInput.value, 10);
      if (isNaN(val)) {
        alert('Vui lòng nhập một số nguyên hợp lệ.');
        keyInput.focus();
        return null;
      }
      return val;
    }

    document.getElementById('viz-insert').addEventListener('click', () => {
      const k = readKey();
      if (k !== null) viz.runOperation('insert', k);
    });
    document.getElementById('viz-search').addEventListener('click', () => {
      const k = readKey();
      if (k !== null) viz.runOperation('search', k);
    });
    document.getElementById('viz-delete').addEventListener('click', () => {
      const k = readKey();
      if (k !== null) viz.runOperation('delete', k);
    });
    keyInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const k = readKey();
        if (k !== null) viz.runOperation('insert', k);
      }
    });

    // Traversals
    document.querySelectorAll('[data-trav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viz.runTraversal(btn.dataset.trav);
      });
    });

    // Playback controls
    document.getElementById('viz-reset-step').addEventListener('click', () => viz.resetPlayback());
    document.getElementById('viz-prev').addEventListener('click', () => viz.prevStep());
    document.getElementById('viz-next').addEventListener('click', () => viz.nextStep());
    document.getElementById('viz-play').addEventListener('click', () => viz.toggleAutoPlay());
    document.getElementById('viz-clear').addEventListener('click', () => viz.resetTree());

    document.getElementById('viz-speed').addEventListener('change', (e) => {
      viz.setSpeed(parseInt(e.target.value, 10));
    });

    // Presets
    document.getElementById('preset-balanced').addEventListener('click', () => {
      viz.loadPreset([50, 30, 70, 20, 40, 60, 80]);
    });
    document.getElementById('preset-sorted').addEventListener('click', () => {
      viz.loadPreset([1, 2, 3, 4, 5, 6, 7]);
    });
    document.getElementById('preset-avl-lr').addEventListener('click', () => {
      algoBtns.forEach((b) => b.classList.toggle('active', b.dataset.algo === 'avl'));
      viz.setAlgorithm('avl');
      viz.loadPreset([30, 10]);
      viz.runOperation('insert', 20);
    });
    document.getElementById('preset-rb-demo').addEventListener('click', () => {
      algoBtns.forEach((b) => b.classList.toggle('active', b.dataset.algo === 'rb'));
      viz.setAlgorithm('rb');
      viz.loadPreset([10, 20, 30, 15, 25, 5]);
      viz.runOperation('insert', 1);
    });
    document.getElementById('preset-splay-deep').addEventListener('click', () => {
      algoBtns.forEach((b) => b.classList.toggle('active', b.dataset.algo === 'splay'));
      viz.setAlgorithm('splay');
      viz.loadPreset([1, 2, 3, 4, 5, 6, 7], 1);
    });
  }

  function initTestsAndDatasets() {
    const runBtn = document.getElementById('btn-run-tests');
    const summaryEl = document.getElementById('tests-summary');
    const tbody = document.getElementById('tests-tbody');

    function executeTests() {
      const report = TreeLab.Tests.runAllTests();
      summaryEl.innerHTML =
        `<span class="${report.failed === 0 ? 'badge-pass' : 'badge-fail'}">` +
        `Kết quả: ${report.passed} / ${report.total} bộ kiểm thử ĐẠT` +
        `</span> <span class="muted">Kiểm tra tự động tính đúng & toàn bộ bất biến cấu trúc</span>`;

      tbody.innerHTML = report.results
        .map(
          (r) => `<tr>
            <td><b>${r.name}</b></td>
            <td>${r.category}</td>
            <td><span class="${r.passed ? 'badge-pass' : 'badge-fail'}">${r.passed ? 'PASS' : 'FAIL'}</span></td>
            <td>${r.timeMs.toFixed(2)} ms</td>
            <td>${r.detail}</td>
          </tr>`
        )
        .join('');
    }

    runBtn.addEventListener('click', executeTests);
    executeTests(); // Run once immediately on page load

    // Dataset generator
    const genBtn = document.getElementById('btn-gen-dataset');
    const dlBtn = document.getElementById('btn-dl-dataset');
    const previewEl = document.getElementById('dataset-preview');
    let lastGeneratedText = '';
    let lastGeneratedName = 'test_n1000_random.txt';

    function generatePreview() {
      const n = Math.max(10, Math.min(100000, parseInt(document.getElementById('ds-size').value, 10) || 1000));
      const pattern = document.getElementById('ds-pattern').value;
      const seed = parseInt(document.getElementById('ds-seed').value, 10) || 20260707;
      const arr = TreeLab.PRNG.generateDataset(n, pattern, seed);
      lastGeneratedName = `test_${pattern}_n${n}_seed${seed}.txt`;
      lastGeneratedText = `${n}\n${arr.join(' ')}\n`;
      const head = arr.slice(0, 35).join(', ');
      const tail = n > 35 ? ` ... (${n - 35} khóa tiếp theo)` : '';
      previewEl.textContent = `Tệp: ${lastGeneratedName} | n = ${n} | Kiểu: ${pattern} | Seed: ${seed}\n[${head}${tail}]`;
    }

    genBtn.addEventListener('click', generatePreview);
    dlBtn.addEventListener('click', () => {
      if (!lastGeneratedText) generatePreview();
      downloadText(lastGeneratedName, lastGeneratedText);
    });
    generatePreview();
  }

  function downloadText(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderAllBenchmarkCharts() {
    if (!currentBenchmark) return;
    const s = currentBenchmark.summary;
    const algos = TreeLab.Benchmark.ALGORITHMS;
    const order = document.getElementById('bench-order').value; // 'random' | 'sorted'
    const yScale = document.getElementById('bench-yscale').value; // 'log' | 'linear'
    const metric = document.getElementById('bench-metric').value; // 'timeMean' | 'compMean'

    const metricLabel = metric === 'timeMean' ? 'Thời gian thực thi (ms)' : 'Số phép so sánh';
    const unit = metric === 'timeMean' ? 'ms' : 'phép so sánh';
    const orderLabel = order === 'random' ? 'Ngẫu nhiên' : 'Đã sắp xếp';

    // 1. Combined Comparison Chart (Time or Comparisons)
    const compCanvas = document.getElementById('chart-compare');
    TreeLab.Charts.drawChart(compCanvas, {
      title: `So sánh tất cả giải thuật — Chèn n khóa (${orderLabel})`,
      subtitle: `Trung bình qua ${currentBenchmark.meta.trials} bộ test mỗi mức kích thước (${yScale === 'log' ? 'Thang Log10' : 'Thang Tuyến tính'})`,
      xLabel: 'Kích thước đầu vào n (khóa)',
      yLabel: metricLabel + (yScale === 'log' ? ' [log10]' : ''),
      yScale,
      series: algos.map((a) => ({
        name: a.name,
        color: a.color,
        points: s[order][a.id].map((r) => ({
          n: r.n,
          y: Math.max(metric === 'timeMean' ? 0.002 : 1, r[metric]),
        })),
      })),
    });
    TreeLab.Charts.attachTooltip(compCanvas, document.getElementById('tip-compare'), unit);

    // 2. Tree Height Comparison vs log2(n)
    const heightCanvas = document.getElementById('chart-height');
    const includeSkewed = document.getElementById('bench-include-skewed').checked;
    const heightSeries = [
      {
        name: 'Chuẩn lý thuyết log₂(n)',
        color: '#0f172a',
        dashed: true,
        points: s[order].bst.map((r) => ({ n: r.n, y: r.log2n })),
      },
      {
        name: 'Biên trên AVL 1.44·log₂(n)',
        color: '#93c5fd',
        dashed: true,
        noMarkers: true,
        points: s[order].bst.map((r) => ({ n: r.n, y: 1.44 * r.log2n })),
      },
    ];

    algos.forEach((a) => {
      if (order === 'sorted' && !includeSkewed && (a.id === 'bst' || a.id === 'splay')) {
        return;
      }
      heightSeries.push({
        name: a.name,
        color: a.color,
        points: s[order][a.id].map((r) => ({ n: r.n, y: r.heightMean })),
      });
    });

    TreeLab.Charts.drawChart(heightCanvas, {
      title: `Chiều cao cây h theo n (${orderLabel}) so với log₂(n)`,
      subtitle:
        order === 'sorted' && !includeSkewed
          ? 'Đang ẩn BST & Splay (h = n - 1) để quan sát rõ AVL, Đỏ-Đen so với log₂(n)'
          : 'Đường nét đứt là log₂(n) và biên lý thuyết AVL 1.44·log₂(n)',
      xLabel: 'Kích thước đầu vào n (khóa)',
      yLabel: 'Chiều cao cây h (số cạnh)',
      yScale: order === 'sorted' && includeSkewed ? 'log' : 'linear',
      series: heightSeries,
    });
    TreeLab.Charts.attachTooltip(heightCanvas, document.getElementById('tip-height'), 'cạnh');

    // 3. Individual Charts with Overlaid Fitted Theoretical Curve
    const theoryConfigs = {
      bst:
        order === 'random'
          ? { label: 'c · n log₂(n)', fn: (n) => n * Math.log2(n) }
          : { label: 'c · n² (suy biến)', fn: (n) => n * n },
      avl: { label: 'c · n log₂(n)', fn: (n) => n * Math.log2(n) },
      rb: { label: 'c · n log₂(n)', fn: (n) => n * Math.log2(n) },
      splay:
        order === 'random'
          ? { label: 'c · n log₂(n) (khấu hao)', fn: (n) => n * Math.log2(n) }
          : { label: 'c · n (chèn tăng dần O(n))', fn: (n) => n },
    };

    algos.forEach((a) => {
      const canvas = document.getElementById('chart-ind-' + a.id);
      const tip = document.getElementById('tip-ind-' + a.id);
      const badge = document.getElementById('fit-ind-' + a.id);
      const pts = s[order][a.id].map((r) => ({ n: r.n, y: r[metric] }));
      const tc = theoryConfigs[a.id];
      const c = TreeLab.Benchmark.fitTheoreticalConstant(pts, tc.fn);
      const predFn = (n) => c * tc.fn(n);
      const r2 = TreeLab.Charts.computeR2(pts, predFn);

      const theoryPts = [];
      const minN = pts[0].n;
      const maxN = pts[pts.length - 1].n;
      for (let k = 0; k <= 24; k++) {
        const nk = minN + ((maxN - minN) * k) / 24;
        theoryPts.push({ n: nk, y: predFn(nk) });
      }

      TreeLab.Charts.drawChart(canvas, {
        title: `${a.name} (${orderLabel})`,
        subtitle: `Thực nghiệm vs Đường lý thuyết ${tc.label}`,
        xLabel: 'Kích thước đầu vào n',
        yLabel: metricLabel,
        yScale: 'linear',
        series: [
          { name: `Thực nghiệm (${a.name})`, color: a.color, points: pts },
          { name: `Lý thuyết ${tc.label}`, color: '#0f172a', dashed: true, noMarkers: true, points: theoryPts },
        ],
      });
      TreeLab.Charts.attachTooltip(canvas, tip, unit);
      if (badge) {
        badge.textContent = `c = ${c.toExponential(2)} | R² = ${r2.toFixed(4)}`;
      }
    });

    // Update Raw Summary Table
    const benchTbody = document.getElementById('bench-summary-tbody');
    if (benchTbody) {
      const sizes = s[order].bst.map((r) => r.n);
      benchTbody.innerHTML = sizes
        .map((n, i) => {
          const log2n = Math.log2(n);
          const cells = algos
            .map((a) => {
              const r = s[order][a.id][i];
              return `<td>${r.timeMean.toFixed(2)} ms</td><td>${r.heightMean.toFixed(1)} <span class="muted">(${r.heightRatioLog2.toFixed(2)}×)</span></td>`;
            })
            .join('');
          return `<tr><td><b>${n.toLocaleString('vi-VN')}</b></td><td>${log2n.toFixed(2)}</td>${cells}</tr>`;
        })
        .join('');
    }
  }

  function initBenchmarks() {
    currentBenchmark = TreeLab.PRECOMPUTED_BENCHMARK;
    TreeLab.Report.syncReportWithBenchmark(currentBenchmark);

    ['bench-order', 'bench-yscale', 'bench-metric', 'bench-include-skewed'].forEach((id) => {
      document.getElementById(id).addEventListener('change', renderAllBenchmarkCharts);
    });

    // PNG download buttons
    document.querySelectorAll('[data-png-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const canvas = document.getElementById(btn.dataset.pngTarget);
        TreeLab.Charts.downloadCanvasPNG(canvas, btn.dataset.pngTarget + '.png');
      });
    });

    // CSV download
    document.getElementById('btn-download-csv').addEventListener('click', () => {
      const csv = TreeLab.Benchmark.toCSV(currentBenchmark.rawRows);
      downloadText('benchmark_de7_bst_balanced.csv', csv);
    });

    // Live benchmark runner
    const runLiveBtn = document.getElementById('btn-run-live-bench');
    const cancelBtn = document.getElementById('btn-cancel-bench');
    const progWrap = document.getElementById('bench-progress-wrap');
    const progFill = document.getElementById('bench-progress-fill');
    const progText = document.getElementById('bench-progress-text');

    runLiveBtn.addEventListener('click', async () => {
      benchmarkCancelled = false;
      runLiveBtn.disabled = true;
      cancelBtn.style.display = 'inline-flex';
      progWrap.style.display = 'block';
      progFill.style.width = '0%';
      progText.textContent = 'Đang làm nóng JIT và chạy thực nghiệm trực tiếp trên trình duyệt...';

      const result = await TreeLab.Benchmark.runBenchmarkAsync({
        onProgress: ({ completed, total, current }) => {
          const pct = Math.round((completed / total) * 100);
          progFill.style.width = pct + '%';
          progText.textContent = `Đang đo [${current.pattern}] ${current.algoName} — n=${current.n.toLocaleString('vi-VN')} (lần ${current.t + 1}/5) • ${completed}/${total} (${pct}%)`;
        },
        shouldCancel: () => benchmarkCancelled,
      });

      runLiveBtn.disabled = false;
      cancelBtn.style.display = 'none';

      if (result) {
        currentBenchmark = result;
        progText.textContent = `Hoàn tất đo thực tế ${result.rawRows.length} lần chạy! Đồ thị và CSV đã được cập nhật.`;
        renderAllBenchmarkCharts();
        TreeLab.Report.syncReportWithBenchmark(currentBenchmark);
      } else {
        progText.textContent = 'Đã hủy chạy trực tiếp (giữ nguyên bộ số liệu hiện tại).';
      }
    });

    cancelBtn.addEventListener('click', () => {
      benchmarkCancelled = true;
    });
  }

  function initSlides() {
    const titleEl = document.getElementById('slide-title');
    const subEl = document.getElementById('slide-subtitle');
    const bodyEl = document.getElementById('slide-body');
    const counterEl = document.getElementById('slide-counter');

    function renderSlide() {
      const s = SLIDES[currentSlide];
      titleEl.textContent = s.title;
      subEl.textContent = s.subtitle;
      bodyEl.innerHTML = s.body;
      counterEl.textContent = `Slide ${currentSlide + 1} / ${SLIDES.length}`;
    }

    document.getElementById('slide-prev').addEventListener('click', () => {
      if (currentSlide > 0) {
        currentSlide--;
        renderSlide();
      }
    });
    document.getElementById('slide-next').addEventListener('click', () => {
      if (currentSlide < SLIDES.length - 1) {
        currentSlide++;
        renderSlide();
      }
    });

    document.addEventListener('keydown', (e) => {
      const slidesPanel = document.getElementById('tab-slides');
      if (!slidesPanel || !slidesPanel.classList.contains('active')) return;
      if (e.key === 'ArrowRight' && currentSlide < SLIDES.length - 1) {
        currentSlide++;
        renderSlide();
      } else if (e.key === 'ArrowLeft' && currentSlide > 0) {
        currentSlide--;
        renderSlide();
      }
    });

    renderSlide();
  }

  function initReportActions() {
    document.getElementById('btn-print-report').addEventListener('click', () => {
      TreeLab.Report.syncReportWithBenchmark(currentBenchmark);
      setTimeout(() => global.print(), 100);
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      initTabs();
      initVisualizer();
      initTestsAndDatasets();
      initBenchmarks();
      initSlides();
      initReportActions();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
