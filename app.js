/* =========================================================
   TreeLab — 8-bit retro BST & AVL Visualizer
   Optimized:
   1. Full-Tree High-Performance Canvas Renderer (LOD + Culling)
      for 100,000+ nodes (no depth cap!)
   2. Large-Data Lazy Step-by-Step Engine with 10-Step Sliding Window
      (when > 10 steps, oldest step is dropped & next step is generated)
   Pure Vanilla JS (No external dependencies)
   ========================================================= */

(() => {
  'use strict';

  const LARGE_THRESHOLD = 150;
  const LARGE_STEP_WINDOW = 10;     // Max steps kept in sliding window
  const LARGE_FASTFWD_CAP = 500;    // Safety cap when clicking "Last Step" on huge traversals
  const TRAVERSAL_CHIP_LIMIT = 24;  // Max chips shown in traversal bar in large mode

  // Nút cây là ô vuông cắt góc bậc thang (1 "pixel" = 4 đơn vị), dùng chung cho SVG và Canvas.
  const BOX_PATH = 'M-16-20H16V-16H20V16H16V20H-16V16H-20V-16H-16Z';

  function traceBox(ctx, x, y, r) {
    const n = Math.max(2, r * 0.2);
    ctx.beginPath();
    ctx.moveTo(x - r + n, y - r);
    ctx.lineTo(x + r - n, y - r);
    ctx.lineTo(x + r - n, y - r + n);
    ctx.lineTo(x + r, y - r + n);
    ctx.lineTo(x + r, y + r - n);
    ctx.lineTo(x + r - n, y + r - n);
    ctx.lineTo(x + r - n, y + r);
    ctx.lineTo(x - r + n, y + r);
    ctx.lineTo(x - r + n, y + r - n);
    ctx.lineTo(x - r, y + r - n);
    ctx.lineTo(x - r, y - r + n);
    ctx.lineTo(x - r + n, y - r + n);
    ctx.closePath();
  }

  // Dùng VT323 cho số trong nút cây để nét dày, cao và dễ đọc ở mọi độ dài.
  function nodeFont(len, r) {
    const inner = r * 1.65;
    if (len <= 2) return { family: 'VT323, monospace', size: Math.max(12, Math.round(r * 1.38)) };
    if (len === 3) return { family: 'VT323, monospace', size: Math.max(11, Math.round(r * 1.15)) };
    return { family: 'VT323, monospace', size: Math.max(10, Math.min(24, Math.floor(inner / (len * 0.42)))) };
  }

  // -------------------- I18N DICTIONARY --------------------
  const I18N = {
    vi: {
      tabViz: 'Trực quan hóa',
      tabTest: 'Kiểm thử & Bộ test',
      tabBench: 'Thực nghiệm & Đồ thị',
      resetView: 'Đặt lại góc nhìn',
      emptyHint: 'Cây đang rỗng. Chọn "Tạo cây" hoặc "Chèn" ở góc dưới trái.',
      actCreate: 'Tạo cây',
      actSearch: 'Tìm kiếm',
      actInsert: 'Chèn',
      actRemove: 'Xóa',
      actPredSucc: 'Tiền / Hậu',
      actTraverse: 'Duyệt cây',
      subEmpty: 'Rỗng',
      subRandom: 'Ngẫu nhiên',
      subBalanced: 'Cân bằng',
      subSkewed: 'Lệch',
      subImportFile: 'Nạp file .txt',
      subMin: 'Tìm Min',
      subMax: 'Tìm Max',
      subPred: 'Tiền nhiệm',
      subSucc: 'Hậu nhiệm',
      go: 'Chạy',
      speed: 'Tốc độ',
      largeModeBadge: 'CHẾ ĐỘ DỮ LIỆU LỚN',
      stepWindowLabel: 'Cửa sổ 10 bước:',
      loadingFile: 'Đang đọc file và dựng cây...',
      loadingRebuild: 'Đang dựng lại cây...',
      readyStatus: 'Sẵn sàng. Chọn một thao tác ở menu bên trái hoặc nạp file .txt.',
      modeSwitched: (m) => `Đã chuyển sang chế độ ${m.toUpperCase()} và dựng lại cây hiện tại.`,
      invalidInput: 'Vui lòng nhập số nguyên hợp lệ.',
      emptyFileErr: 'File không chứa số nguyên hợp lệ nào!'
    },
    en: {
      tabViz: 'Visualizer',
      tabTest: 'Testing & Suite',
      tabBench: 'Benchmark & Charts',
      resetView: 'Reset View',
      emptyHint: 'Tree is empty. Use "Create" or "Insert" in the bottom-left menu.',
      actCreate: 'Create',
      actSearch: 'Search',
      actInsert: 'Insert',
      actRemove: 'Remove',
      actPredSucc: 'Pred / Succ',
      actTraverse: 'Traverse',
      subEmpty: 'Empty',
      subRandom: 'Random',
      subBalanced: 'Balanced',
      subSkewed: 'Skewed',
      subImportFile: 'Import .txt',
      subMin: 'Find Min',
      subMax: 'Find Max',
      subPred: 'Predecessor',
      subSucc: 'Successor',
      go: 'Go',
      speed: 'Speed',
      largeModeBadge: 'LARGE DATA MODE',
      stepWindowLabel: '10-Step Window:',
      loadingFile: 'Reading file & building tree...',
      loadingRebuild: 'Rebuilding tree...',
      readyStatus: 'Ready. Pick an operation from the left menu or import a .txt file.',
      modeSwitched: (m) => `Switched to ${m.toUpperCase()} mode and rebuilt the current tree.`,
      invalidInput: 'Please enter a valid integer.',
      emptyFileErr: 'No valid integers found in this file!'
    }
  };

  // -------------------- PSEUDOCODE TEMPLATES --------------------
  const CODE = {
    search: [
      'if this == null: return null',
      'else if this.key == v: return this',
      'else if this.key < v: search right',
      'else: search left'
    ],
    minmax: [
      'curr = root',
      'while curr.child != null:',
      '  curr = curr.child',
      'return curr'
    ],
    insert: [
      'if root == null: insert new Node(v)',
      'if v == curr.key: duplicate, skip',
      'if v < curr.key: go left',
      'else: go right',
      'update height & check balance (AVL)',
      'if |bf| > 1: perform rotation (LL/RR/LR/RL)'
    ],
    remove: [
      'search for node with key v',
      'if leaf: remove directly',
      'if 1 child: bypass node with child',
      'if 2 children: replace with Inorder Successor',
      'update height & rebalance if AVL'
    ],
    pred: [
      'curr = root, pred = null',
      'while curr != null:',
      '  if v > curr.key: pred = curr; go right',
      '  else: go left',
      'return pred'
    ],
    succ: [
      'curr = root, succ = null',
      'while curr != null:',
      '  if v < curr.key: succ = curr; go left',
      '  else: go right',
      'return succ'
    ],
    inorder: [
      'inorder(node):',
      '  if node == null: return',
      '  inorder(node.left)',
      '  visit(node)',
      '  inorder(node.right)'
    ],
    preorder: [
      'preorder(node):',
      '  if node == null: return',
      '  visit(node)',
      '  preorder(node.left)',
      '  preorder(node.right)'
    ],
    postorder: [
      'postorder(node):',
      '  if node == null: return',
      '  postorder(node.left)',
      '  postorder(node.right)',
      '  visit(node)'
    ],
    levelorder: [
      'queue = [root]',
      'while queue not empty:',
      '  node = queue.shift()',
      '  visit(node)',
      '  enqueue node.left, node.right'
    ]
  };

  // -------------------- STATE --------------------
  let lang = 'vi';
  let mode = 'bst'; // 'bst' | 'avl'
  let nextNodeId = 1;
  let root = null;
  let totalNodes = 0;

  let lastImportMeta = null; // { name, rawCount, uniqueCount, elapsedMs }

  // Small/Medium Mode Snapshots
  let snapshots = [];
  let currentStep = 0;

  // Large Mode Lazy Sliding-Window Stream (max 10 steps)
  let stream = null; // { gen, window: [], cursor: 0, totalGenerated: 0, done: false }

  // Large Mode Full-Tree Flat Layout Cache (TypedArrays for 100k+ nodes)
  let largeLayout = {
    count: 0,
    maxDepth: 0,
    minX: 0,
    maxX: 0,
    maxY: 0,
    xs: null,        // Float32Array
    ys: null,        // Float32Array
    depths: null,    // Int32Array
    parentIdx: null, // Int32Array (-1 for root)
    nodes: null,     // Array<Node>
    idToIdx: null    // Map<nodeId, idx>
  };

  let isPlaying = false;
  let playTimer = null;
  let speed = 1.0;
  let canvasRafId = null;

  // Viewport Pan & Zoom
  const view = {
    x: 0,
    y: 70,
    scale: 1,
    fitScaleX: 1,
    fitScaleY: 1,
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0
  };

  // -------------------- DOM REFERENCES --------------------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    svg: $('#viz-svg'),
    canvas: $('#viz-canvas'),
    ctx: $('#viz-canvas').getContext('2d'),
    viewport: $('#viewport-group'),
    edgesLayer: $('#edges-layer'),
    nodesLayer: $('#nodes-layer'),
    emptyHint: $('#empty-hint'),
    zoomIndicator: $('#zoom-indicator'),
    statsBanner: $('#stats-banner'),
    statsText: $('#stats-text'),
    hudBars: $('#viz-hud-bars'),
    stepWindowBar: $('#step-window-bar'),
    stepWindowChips: $('#step-window-chips'),
    loadingOverlay: $('#loading-overlay'),
    loadingText: $('#loading-text'),
    rawFileInput: $('#raw-file-input'),
    traversalBar: $('#traversal-bar'),
    traversalLabel: $('#traversal-label'),
    traversalValues: $('#traversal-values'),
    statusText: $('#status-text'),
    codeLines: $('#codetrace-lines'),
    speedSlider: $('#speed-slider'),
    speedVal: $('#speed-val'),
    timelineSlider: $('#timeline-slider'),
    stepCounter: $('#step-counter'),
    pbPlay: $('#pb-play'),
    btnLang: $('#btn-lang')
  };

  // -------------------- FAST RAW TEXT PARSER --------------------
  function parseRawNumbers(text) {
    const result = [];
    let num = 0;
    let hasNum = false;
    let isNegative = false;

    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code >= 48 && code <= 57) {
        num = num * 10 + (code - 48);
        hasNum = true;
      } else if (code === 45 && !hasNum) {
        isNegative = true;
      } else {
        if (hasNum) {
          result.push(isNegative ? -num : num);
          num = 0;
          hasNum = false;
          isNegative = false;
        } else {
          isNegative = false;
        }
      }
    }
    if (hasNum) {
      result.push(isNegative ? -num : num);
    }
    return result;
  }

  // -------------------- TREE HELPERS (ITERATIVE SAFE) --------------------
  function createNode(val) {
    return {
      id: nextNodeId++,
      val,
      left: null,
      right: null,
      height: 1
    };
  }

  function getHeight(n) {
    return n ? n.height : 0;
  }

  function updateHeight(n) {
    if (!n) return 0;
    const lh = n.left ? n.left.height : 0;
    const rh = n.right ? n.right.height : 0;
    n.height = 1 + (lh > rh ? lh : rh);
    return n.height;
  }

  function getBF(n) {
    if (!n) return 0;
    return (n.left ? n.left.height : 0) - (n.right ? n.right.height : 0);
  }

  function rotateRight(y) {
    const x = y.left;
    const T2 = x.right;
    x.right = y;
    y.left = T2;
    updateHeight(y);
    updateHeight(x);
    return x;
  }

  function rotateLeft(x) {
    const y = x.right;
    const T2 = y.left;
    y.left = x;
    x.right = T2;
    updateHeight(x);
    updateHeight(y);
    return y;
  }

  function attachSubtree(parent, isLeftChild, newSub) {
    if (!parent) {
      root = newSub;
    } else if (isLeftChild) {
      parent.left = newSub;
    } else {
      parent.right = newSub;
    }
  }

  // Iterative insert for both BST & AVL — safe for 1,000,000+ nodes!
  function silentInsertIterative(val) {
    if (!root) {
      root = createNode(val);
      totalNodes = 1;
      return true;
    }

    const path = [];
    let curr = root;
    while (curr) {
      if (val === curr.val) return false; // duplicate
      path.push(curr);
      if (val < curr.val) {
        if (!curr.left) {
          curr.left = createNode(val);
          totalNodes++;
          break;
        }
        curr = curr.left;
      } else {
        if (!curr.right) {
          curr.right = createNode(val);
          totalNodes++;
          break;
        }
        curr = curr.right;
      }
    }

    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      const oldH = node.height;
      updateHeight(node);

      if (mode === 'avl') {
        const bf = getBF(node);
        if (bf > 1 || bf < -1) {
          const parent = i > 0 ? path[i - 1] : null;
          const isLeft = parent ? parent.left === node : false;
          let newSub;
          if (bf > 1) {
            if (getBF(node.left) < 0) node.left = rotateLeft(node.left);
            newSub = rotateRight(node);
          } else {
            if (getBF(node.right) > 0) node.right = rotateRight(node.right);
            newSub = rotateLeft(node);
          }
          attachSubtree(parent, isLeft, newSub);
          break;
        }
      }
      if (node.height === oldH) break;
    }
    return true;
  }

  function collectKeysPreorderIterative(startNode) {
    const out = [];
    if (!startNode) return out;
    const stack = [startNode];
    while (stack.length) {
      const n = stack.pop();
      out.push(n.val);
      if (n.right) stack.push(n.right);
      if (n.left) stack.push(n.left);
    }
    return out;
  }

  function cloneTreeFull(startNode) {
    if (!startNode) return null;
    return {
      id: startNode.id,
      val: startNode.val,
      height: startNode.height,
      bf: getBF(startNode),
      left: cloneTreeFull(startNode.left),
      right: cloneTreeFull(startNode.right)
    };
  }

  function isLargeTree() {
    return totalNodes > LARGE_THRESHOLD;
  }

  // -------------------- FULL-TREE LAYOUT FOR LARGE DATA (ITERATIVE) --------------------
  const LARGE_X_STEP = 56;
  const LARGE_Y_STEP = 74;

  function rebuildLargeLayout() {
    if (!root || totalNodes === 0) {
      largeLayout.count = 0;
      largeLayout.maxDepth = 0;
      largeLayout.idToIdx = new Map();
      return;
    }

    const N = totalNodes;
    const xs = new Float32Array(N);
    const ys = new Float32Array(N);
    const depths = new Int32Array(N);
    const parentIdx = new Int32Array(N);
    const nodes = new Array(N);
    const idToIdx = new Map();

    // Iterative Inorder Traversal with explicit stack (no recursion limit!)
    const stackNode = [];
    const stackDepth = [];
    const stackParent = [];

    let curr = root;
    let currDepth = 0;
    let currParent = null;
    let idx = 0;
    let maxDepth = 0;
    let rootIdx = 0;

    // First assign parent links temporarily via Map or parent reference during push
    const parentRef = new Array(N);

    while (curr || stackNode.length > 0) {
      while (curr) {
        stackNode.push(curr);
        stackDepth.push(currDepth);
        stackParent.push(currParent);
        currParent = curr;
        curr = curr.left;
        currDepth++;
      }
      const node = stackNode.pop();
      const d = stackDepth.pop();
      const p = stackParent.pop();

      xs[idx] = idx * LARGE_X_STEP;
      ys[idx] = d * LARGE_Y_STEP;
      depths[idx] = d;
      nodes[idx] = node;
      parentRef[idx] = p;
      idToIdx.set(node.id, idx);

      if (d > maxDepth) maxDepth = d;
      if (node === root) rootIdx = idx;

      idx++;
      currParent = node;
      curr = node.right;
      currDepth = d + 1;
    }

    const actualCount = idx;
    const rootX = xs[rootIdx];
    let minX = Infinity;
    let maxX = -Infinity;

    for (let i = 0; i < actualCount; i++) {
      const shiftedX = xs[i] - rootX;
      xs[i] = shiftedX;
      if (shiftedX < minX) minX = shiftedX;
      if (shiftedX > maxX) maxX = shiftedX;
      const p = parentRef[i];
      parentIdx[i] = p ? (idToIdx.get(p.id) ?? -1) : -1;
    }

    largeLayout = {
      count: actualCount,
      maxDepth,
      minX,
      maxX,
      maxY: maxDepth * LARGE_Y_STEP,
      xs,
      ys,
      depths,
      parentIdx,
      nodes,
      idToIdx
    };
  }

  function syncRendererMode() {
    const large = isLargeTree();
    dom.svg.classList.toggle('hidden', large);
    dom.canvas.classList.toggle('hidden', !large);
    if (!large) {
      dom.stepWindowBar.classList.add('hidden');
    }
    updateStatsBanner();
  }

  function updateStatsBanner() {
    if (!isLargeTree()) {
      dom.statsBanner.classList.add('hidden');
      return;
    }
    dom.statsBanner.classList.remove('hidden');
    const h = getHeight(root);
    const meta = lastImportMeta;
    const srcPart = meta && meta.name ? `${meta.name} | ` : '';
    const timePart = meta && meta.elapsedMs != null ? ` | ${meta.elapsedMs} ms` : '';
    if (lang === 'vi') {
      dom.statsText.textContent = `${srcPart}${totalNodes.toLocaleString('vi-VN')} nút | Chiều cao: ${h}${timePart} | Toàn cảnh Canvas (Cuộn chuột để phóng to từng nút)`;
    } else {
      dom.statsText.textContent = `${srcPart}${totalNodes.toLocaleString('en-US')} nodes | Height: ${h}${timePart} | Full-Tree Canvas (Scroll to zoom into nodes)`;
    }
  }

  function setLoading(show, msg) {
    if (show) {
      dom.loadingText.textContent = msg || I18N[lang].loadingFile;
      dom.loadingOverlay.classList.remove('hidden');
    } else {
      dom.loadingOverlay.classList.add('hidden');
    }
  }

  // -------------------- ANISOTROPIC VIEWPORT SCALING FOR FULL-TREE CANVAS --------------------
  function getCanvasScales() {
    const sx = view.scale;
    // Keep full tree height comfortably visible when zoomed out; converge to 1:1 when zoomed in
    const sy = sx >= view.fitScaleY ? sx : view.fitScaleY;
    return { sx, sy };
  }

  function resizeCanvasIfNeeded() {
    const dpr = window.devicePixelRatio || 1;
    const rect = dom.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (dom.canvas.width !== w || dom.canvas.height !== h) {
      dom.canvas.width = w;
      dom.canvas.height = h;
    }
    return { width: rect.width, height: rect.height, dpr };
  }

  function requestCanvasRender() {
    if (!isLargeTree()) return;
    if (canvasRafId) return;
    canvasRafId = requestAnimationFrame(() => {
      canvasRafId = null;
      renderLargeCanvas();
    });
  }

  function getThemeColors() {
    const cs = getComputedStyle(document.body);
    const v = (name) => cs.getPropertyValue(name).trim();
    return {
      ink: v('--ink'),
      edge: v('--edge'),
      edgeActive: v('--edge-active'),
      node: v('--c-node'),
      active: v('--c-active'),
      found: v('--c-found'),
      danger: v('--c-danger'),
      visited: v('--c-visited'),
      visitedText: v('--c-visited-text')
    };
  }

  function getActiveLargeStep() {
    if (stream && stream.window.length > 0) {
      return stream.window[stream.cursor];
    }
    return null;
  }

  function drawPixelBox(ctx, x, y, r, fill, stroke, lineWidth) {
    const off = Math.max(2, r * 0.14); // bóng đổ cứng, cùng hướng với bóng của nút SVG
    traceBox(ctx, x + off, y + off, r);
    ctx.fillStyle = stroke;
    ctx.fill();
    traceBox(ctx, x, y, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  // -------------------- HIGH-PERFORMANCE FULL-TREE CANVAS RENDERER --------------------
  function renderLargeCanvas() {
    const { width, height, dpr } = resizeCanvasIfNeeded();
    const ctx = dom.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const N = largeLayout.count;
    dom.emptyHint.classList.toggle('hidden', N > 0);
    if (N === 0) return;

    const { sx, sy } = getCanvasScales();
    const { xs, ys, depths, parentIdx, nodes, idToIdx } = largeLayout;
    const colors = getThemeColors();

    // Visible world bounds (with padding)
    const padX = 60 / sx;
    const padY = 60 / sy;
    const minWx = (0 - view.x) / sx - padX;
    const maxWx = (width - view.x) / sx + padX;
    const minWy = (0 - view.y) / sy - padY;
    const maxWy = (height - view.y) / sy + padY;

    // Binary search X range since inorder xs[] is strictly sorted!
    let lo = 0, hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (xs[mid] < minWx) lo = mid + 1;
      else hi = mid;
    }
    const startIdx = Math.max(0, lo - 1);

    lo = startIdx; hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >>> 1;
      if (xs[mid] > maxWx) hi = mid - 1;
      else lo = mid;
    }
    const endIdx = Math.min(N - 1, lo + 1);
    const visibleRange = endIdx - startIdx + 1;

    // Level of Detail (LOD) thresholds
    const detailedNodes = sx >= 0.36; // Full circles + text
    const mediumDots = sx >= 0.06 && !detailedNodes;

    // 1. Draw Background Edges (Viewport Culled, Stride-Optimized for 60fps on 100k+ nodes)
    const edgeBudget = view.dragging ? 18000 : 45000;
    const edgeStride = visibleRange > edgeBudget ? Math.ceil(visibleRange / edgeBudget) : 1;

    ctx.beginPath();
    ctx.strokeStyle = colors.edge;
    ctx.globalAlpha = detailedNodes ? 1 : 0.35;
    ctx.lineWidth = detailedNodes ? Math.max(2, 4 * sx) : 1;

    // Always draw top 8 levels so tree crown is crystal clear even when strided
    for (let i = startIdx; i <= endIdx; i++) {
      const pIdx = parentIdx[i];
      if (pIdx < 0) continue;
      if (edgeStride > 1 && depths[i] > 8 && (i % edgeStride !== 0)) continue;

      const x1 = xs[pIdx];
      const y1 = ys[pIdx];
      const x2 = xs[i];
      const y2 = ys[i];
      if ((y1 < minWy && y2 < minWy) || (y1 > maxWy && y2 > maxWy)) continue;

      ctx.moveTo(x1 * sx + view.x, y1 * sy + view.y);
      ctx.lineTo(x2 * sx + view.x, y2 * sy + view.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2. Draw Background Nodes (LOD)
    const activeStep = getActiveLargeStep();
    const nodeStates = activeStep ? activeStep.nodeStates : null;
    const edgeStates = activeStep ? activeStep.edgeStates : null;

    if (!detailedNodes) {
      // Overview / Medium LOD: Ultra-fast batched rectangles
      const dotSize = mediumDots ? 3.5 : 2.2;
      const half = dotSize * 0.5;
      const nodeBudget = view.dragging ? 35000 : 120000;
      const nodeStride = visibleRange > nodeBudget ? Math.ceil(visibleRange / nodeBudget) : 1;

      ctx.fillStyle = colors.edge;
      for (let i = startIdx; i <= endIdx; i += nodeStride) {
        const y = ys[i];
        if (y < minWy || y > maxWy) continue;
        const px = xs[i] * sx + view.x;
        const py = y * sy + view.y;
        ctx.fillRect(px - half, py - half, dotSize, dotSize);
      }
    } else {
      // Detailed LOD: Full VisuAlgo-style circles + values + AVL meta
      const r = Math.min(24, Math.max(10, 21 * sx));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = startIdx; i <= endIdx; i++) {
        const y = ys[i];
        if (y < minWy || y > maxWy) continue;
        const n = nodes[i];
        if (nodeStates && nodeStates[n.id]) continue; // Drawn on highlight overlay

        const px = xs[i] * sx + view.x;
        const py = y * sy + view.y;

        drawPixelBox(ctx, px, py, r, colors.node, colors.ink, Math.max(2, 3 * sx));

        if (r >= 11) {
          const valStr = String(n.val);
          const f = nodeFont(valStr.length, r);
          ctx.font = `${f.size}px ${f.family}`;
          ctx.fillStyle = colors.ink;
          ctx.fillText(valStr, px, py);
        }

        if (mode === 'avl' && r >= 15) {
          const bf = getBF(n);
          const bfStr = bf > 0 ? `+${bf}` : `${bf}`;
          ctx.font = `${Math.max(10, 18 * Math.min(1.1, sx))}px VT323, monospace`;
          ctx.fillStyle = colors.ink;
          ctx.fillText(`h:${n.height} bf:${bfStr}`, px, py + r + 11);
        }
      }
    }

    // 3. Draw Highlighted Edges (Active Step Path — ALWAYS visible at full clarity!)
    if (edgeStates) {
      for (const key in edgeStates) {
        const dash = key.indexOf('-');
        if (dash < 0) continue;
        const id1 = Number(key.slice(0, dash));
        const id2 = Number(key.slice(dash + 1));
        const i1 = idToIdx.get(id1);
        const i2 = idToIdx.get(id2);
        if (i1 === undefined || i2 === undefined) continue;

        const cls = edgeStates[key];
        ctx.beginPath();
        ctx.strokeStyle = cls === 'edge-found' ? colors.found : colors.edgeActive;
        ctx.lineWidth = detailedNodes ? Math.max(4, 6 * sx) : 4;
        ctx.moveTo(xs[i1] * sx + view.x, ys[i1] * sy + view.y);
        ctx.lineTo(xs[i2] * sx + view.x, ys[i2] * sy + view.y);
        ctx.stroke();
      }
    }

    // 4. Draw Highlighted Nodes (ALWAYS visible even in 100k overview!)
    if (nodeStates) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const idStr in nodeStates) {
        const id = Number(idStr);
        const idx = idToIdx.get(id);
        if (idx === undefined) continue;
        const n = nodes[idx];
        const st = nodeStates[idStr];

        const px = xs[idx] * sx + view.x;
        const py = ys[idx] * sy + view.y;

        let fill = colors.active;
        let textCol = colors.ink;
        if (st === 'found') fill = colors.found;
        else if (st === 'danger') fill = colors.danger;
        else if (st === 'visited') { fill = colors.visited; textCol = colors.visitedText; }

        const r = detailedNodes
          ? Math.min(24, Math.max(12, 21 * sx))
          : (st === 'active' || st === 'found' || st === 'danger' ? 8 : 5);

        drawPixelBox(ctx, px, py, r, fill, colors.ink, detailedNodes ? Math.max(2, 3 * sx) : 2);

        if (detailedNodes) {
          const valStr = String(n.val);
          const f = nodeFont(valStr.length, r);
          ctx.font = `${f.size}px ${f.family}`;
          ctx.fillStyle = textCol;
          ctx.fillText(valStr, px, py);
        } else if (st === 'active' || st === 'found' || st === 'danger') {
          // Nhãn giá trị nổi phía trên nút đang xét khi xem toàn cảnh
          const label = String(n.val);
          ctx.font = '18px VT323, monospace';
          const tw = ctx.measureText(label).width;
          const bx = Math.round(px - tw / 2 - 6);
          const by = Math.round(py - r - 26);
          ctx.fillStyle = colors.ink;
          ctx.fillRect(bx + 3, by + 3, tw + 12, 20);
          ctx.fillStyle = colors.node;
          ctx.fillRect(bx, by, tw + 12, 20);
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, by, tw + 12, 20);
          ctx.fillStyle = colors.ink;
          ctx.fillText(label, px, by + 10);
        }
      }
    }
  }

  // -------------------- SLIDING-WINDOW STREAM CONTROLLER (LARGE MODE) --------------------
  function startLargeStream(generator, autoPlay = true) {
    stopPlayback();
    syncRendererMode();
    stream = {
      gen: generator,
      window: [],
      cursor: -1,
      totalGenerated: 0,
      done: false
    };

    // Pull step 1 immediately
    const hasFirst = advanceLargeStream();
    if (!hasFirst) {
      stream.done = true;
      renderLargeStepUI();
      requestCanvasRender();
      return;
    }

    if (autoPlay && !stream.done) {
      startPlayback();
    }
  }

  function advanceLargeStream() {
    if (!stream) return false;

    // If cursor is behind the latest buffered step in the 10-step window, just move forward
    if (stream.cursor < stream.window.length - 1) {
      stream.cursor++;
      renderLargeStepUI();
      requestCanvasRender();
      return true;
    }

    if (stream.done || !stream.gen) return false;

    const { value, done } = stream.gen.next();
    if (done || !value) {
      stream.done = true;
      renderLargeStepUI();
      return false;
    }

    stream.totalGenerated++;
    const stepObj = {
      stepNum: stream.totalGenerated,
      ...value
    };

    // SLIDING WINDOW RULE: If > 10 steps, drop the oldest step and append the new one!
    if (stream.window.length >= LARGE_STEP_WINDOW) {
      stream.window.shift();
    }
    stream.window.push(stepObj);
    stream.cursor = stream.window.length - 1;

    if (stepObj.layoutDirty) {
      rebuildLargeLayout();
      updateStatsBanner();
    }

    renderLargeStepUI();
    requestCanvasRender();
    return true;
  }

  function stepBackwardLargeStream() {
    if (!stream || stream.cursor <= 0) return false;
    stream.cursor--;
    renderLargeStepUI();
    requestCanvasRender();
    return true;
  }

  function fastForwardLargeStream() {
    if (!stream) return;
    let pulled = 0;
    let layoutChanged = false;
    while (!stream.done && pulled < LARGE_FASTFWD_CAP) {
      const { value, done } = stream.gen.next();
      if (done || !value) {
        stream.done = true;
        break;
      }
      stream.totalGenerated++;
      if (stream.window.length >= LARGE_STEP_WINDOW) {
        stream.window.shift();
      }
      stream.window.push({ stepNum: stream.totalGenerated, ...value });
      if (value.layoutDirty) layoutChanged = true;
      pulled++;
    }
    if (layoutChanged) {
      rebuildLargeLayout();
      updateStatsBanner();
    }
    stream.cursor = Math.max(0, stream.window.length - 1);
    renderLargeStepUI();
    requestCanvasRender();
  }

  function renderLargeStepUI() {
    const step = getActiveLargeStep();
    if (!step) {
      dom.stepWindowBar.classList.add('hidden');
      dom.timelineSlider.max = 0;
      dom.timelineSlider.value = 0;
      dom.stepCounter.textContent = '0 / 0';
      return;
    }

    // Update timeline slider to reflect current sliding window (max 10 steps)
    dom.timelineSlider.max = Math.max(0, stream.window.length - 1);
    dom.timelineSlider.value = stream.cursor;

    const firstNum = stream.window[0].stepNum;
    const lastNum = stream.window[stream.window.length - 1].stepNum;
    const plusMark = stream.done ? '' : '+';
    dom.stepCounter.textContent = `#${step.stepNum} [${firstNum}..${lastNum}${plusMark}]`;

    // Show sliding window pill bar when there is an active multi-step or streamable session
    if (stream.window.length > 1 || !stream.done) {
      dom.stepWindowBar.classList.remove('hidden');
      const chipsHtml = stream.window.map((s, idx) => {
        const cls = idx === stream.cursor ? 'sw-chip active' : 'sw-chip';
        return `<button class="${cls}" data-win-idx="${idx}" title="Bước #${s.stepNum}">#${s.stepNum}</button>`;
      }).join('') + (!stream.done ? `<span class="sw-chip more-indicator">» #${lastNum + 1}</span>` : '');
      dom.stepWindowChips.innerHTML = chipsHtml;
    } else {
      dom.stepWindowBar.classList.add('hidden');
    }

    // Status text
    dom.statusText.textContent = step.status ? (step.status[lang] || step.status.vi || '') : '';
    SFX.step(step.nodeStates, step.status && step.status.vi);

    // Pseudocode trace
    if (step.code && step.code.length) {
      dom.codeLines.innerHTML = step.code
        .map((line, i) => `<span class="code-line ${i === step.activeLine ? 'active-line' : ''}">${escapeHtml(line)}</span>`)
        .join('');
    } else {
      dom.codeLines.innerHTML = `<span class="code-line" style="color:#888">// ${lang === 'vi' ? 'Mã giả sẽ hiển thị khi chạy thuật toán' : 'Pseudocode appears during execution'}</span>`;
    }

    // Traversal bar
    if (step.traversal && step.traversal.values.length) {
      dom.traversalBar.classList.remove('hidden');
      dom.traversalLabel.textContent = step.traversal.label + ':';
      dom.traversalValues.innerHTML = step.traversal.values
        .map((v) => `<span class="trav-chip">${v}</span>`)
        .join('');
    } else {
      dom.traversalBar.classList.add('hidden');
    }
  }

  // -------------------- SMALL/MEDIUM SNAPSHOT RECORDING --------------------
  function makeSnap({
    nodeStates = {},
    edgeStates = {},
    status = { vi: '', en: '' },
    code = [],
    activeLine = -1,
    traversal = null
  } = {}) {
    return {
      tree: cloneTreeFull(root),
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      status,
      code,
      activeLine,
      traversal: traversal
        ? { label: traversal.label, values: [...traversal.values] }
        : null
    };
  }

  function loadSnapshots(list, autoPlay = true) {
    stopPlayback();
    stream = null;
    syncRendererMode();
    snapshots = list.length
      ? list
      : [makeSnap({ status: { vi: I18N.vi.readyStatus, en: I18N.en.readyStatus } })];
    currentStep = 0;
    dom.timelineSlider.max = Math.max(0, snapshots.length - 1);
    renderSnapshot(0);
    if (autoPlay && snapshots.length > 1) {
      startPlayback();
    }
  }

  // -------------------- LARGE MODE LAZY STEP GENERATORS --------------------
  function* largeSearchGenerator(val) {
    const t0 = performance.now();
    const nodeStates = {};
    const edgeStates = {};
    let curr = root;
    let comparisons = 0;

    if (!root) {
      yield {
        nodeStates: {},
        edgeStates: {},
        code: CODE.search,
        activeLine: 0,
        status: { vi: `Cây rỗng, không tìm thấy ${val}.`, en: `Tree is empty, ${val} not found.` }
      };
      return;
    }

    while (curr) {
      comparisons++;
      nodeStates[curr.id] = 'active';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: CODE.search,
        activeLine: 1,
        status: {
          vi: `Bước ${comparisons}: So sánh nút ${curr.val} với ${val}.`,
          en: `Step ${comparisons}: Comparing node ${curr.val} with ${val}.`
        }
      };

      if (val === curr.val) {
        nodeStates[curr.id] = 'found';
        const ms = (performance.now() - t0).toFixed(2);
        yield {
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          code: CODE.search,
          activeLine: 1,
          status: {
            vi: `Tìm thấy ${val} sau ${comparisons} phép so sánh trên ${totalNodes.toLocaleString('vi-VN')} nút!`,
            en: `Found ${val} in ${comparisons} comparisons across ${totalNodes.toLocaleString('en-US')} nodes!`
          }
        };
        return;
      }

      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        yield {
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          code: CODE.search,
          activeLine: 3,
          status: {
            vi: `${val} < ${curr.val} → rẽ sang nhánh trái.`,
            en: `${val} < ${curr.val} → going left.`
          }
        };
        curr = curr.left;
      } else {
        if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        yield {
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          code: CODE.search,
          activeLine: 2,
          status: {
            vi: `${val} > ${curr.val} → rẽ sang nhánh phải.`,
            en: `${val} > ${curr.val} → going right.`
          }
        };
        curr = curr.right;
      }
    }

    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: CODE.search,
      activeLine: 0,
      status: {
        vi: `Đến nút rỗng (null). Không tìm thấy ${val} sau ${comparisons} phép so sánh.`,
        en: `Reached null. ${val} not found after ${comparisons} comparisons.`
      }
    };
  }

  function* largeMinMaxGenerator(isMin) {
    if (!root) {
      yield {
        nodeStates: {},
        edgeStates: {},
        code: CODE.minmax,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      };
      return;
    }

    const nodeStates = {};
    const edgeStates = {};
    let curr = root;
    let hops = 1;

    nodeStates[curr.id] = 'active';
    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: CODE.minmax,
      activeLine: 0,
      status: {
        vi: `Bắt đầu từ gốc ${curr.val} để tìm ${isMin ? 'Min' : 'Max'}.`,
        en: `Start at root ${curr.val} to find ${isMin ? 'Min' : 'Max'}.`
      }
    };

    while (isMin ? curr.left : curr.right) {
      const next = isMin ? curr.left : curr.right;
      nodeStates[curr.id] = 'visited';
      edgeStates[`${curr.id}-${next.id}`] = 'edge-active';
      curr = next;
      hops++;
      nodeStates[curr.id] = 'active';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: CODE.minmax,
        activeLine: 2,
        status: {
          vi: `Bước ${hops}: Đi sang nhánh ${isMin ? 'trái' : 'phải'} tới ${curr.val}.`,
          en: `Step ${hops}: Move ${isMin ? 'left' : 'right'} to ${curr.val}.`
        }
      };
    }

    nodeStates[curr.id] = 'found';
    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: CODE.minmax,
      activeLine: 3,
      status: {
        vi: `Giá trị ${isMin ? 'nhỏ nhất (Min)' : 'lớn nhất (Max)'} là ${curr.val} (qua ${hops} nút).`,
        en: `${isMin ? 'Minimum' : 'Maximum'} value is ${curr.val} (${hops} hops).`
      }
    };
  }

  function* largeSingleInsertGenerator(val) {
    const nodeStates = {};
    const edgeStates = {};

    if (!root) {
      root = createNode(val);
      totalNodes = 1;
      nodeStates[root.id] = 'found';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: {},
        code: CODE.insert,
        activeLine: 0,
        layoutDirty: true,
        status: { vi: `Chèn ${val} làm nút gốc.`, en: `Inserted ${val} as root.` }
      };
      return;
    }

    const path = [];
    let curr = root;
    while (curr) {
      path.push(curr);
      nodeStates[curr.id] = 'active';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: CODE.insert,
        activeLine: val < curr.val ? 2 : val > curr.val ? 3 : 1,
        status: {
          vi: `Chèn ${val}: so sánh với nút ${curr.val}.`,
          en: `Insert ${val}: comparing with node ${curr.val}.`
        }
      };

      if (val === curr.val) {
        nodeStates[curr.id] = 'danger';
        yield {
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          code: CODE.insert,
          activeLine: 1,
          status: {
            vi: `Giá trị ${val} đã tồn tại trong cây, bỏ qua.`,
            en: `Value ${val} already exists, skipped.`
          }
        };
        return;
      }

      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        if (!curr.left) {
          const added = createNode(val);
          curr.left = added;
          totalNodes++;
          edgeStates[`${curr.id}-${added.id}`] = 'edge-found';
          nodeStates[added.id] = 'found';
          path.push(added);
          break;
        }
        edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        if (!curr.right) {
          const added = createNode(val);
          curr.right = added;
          totalNodes++;
          edgeStates[`${curr.id}-${added.id}`] = 'edge-found';
          nodeStates[added.id] = 'found';
          path.push(added);
          break;
        }
        edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    for (let i = path.length - 1; i >= 0; i--) {
      updateHeight(path[i]);
    }

    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: CODE.insert,
      activeLine: 0,
      layoutDirty: true,
      status: {
        vi: `Đã chèn nút mới ${val} (tổng ${totalNodes.toLocaleString('vi-VN')} nút).`,
        en: `Inserted new leaf node ${val} (total ${totalNodes.toLocaleString('en-US')}).`
      }
    };

    if (mode === 'avl') {
      yield* largeRebalanceGenerator(path, CODE.insert, 4, 5);
    }
  }

  function* largeRebalanceGenerator(path, codeArr, checkLine, rotLine) {
    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      updateHeight(node);
      const bf = getBF(node);

      if (Math.abs(bf) > 1) {
        const parent = i > 0 ? path[i - 1] : null;
        const isLeftChild = parent ? parent.left === node : false;

        let rotType = '';
        if (bf > 1 && getBF(node.left) >= 0) rotType = 'LL';
        else if (bf > 1 && getBF(node.left) < 0) rotType = 'LR';
        else if (bf < -1 && getBF(node.right) <= 0) rotType = 'RR';
        else rotType = 'RL';

        yield {
          nodeStates: { [node.id]: 'danger' },
          edgeStates: {},
          code: codeArr,
          activeLine: checkLine,
          status: {
            vi: `Nút ${node.val} mất cân bằng (bf = ${bf > 0 ? '+' + bf : bf}). Thực hiện xoay ${rotType}!`,
            en: `Node ${node.val} imbalanced (bf = ${bf > 0 ? '+' + bf : bf}). Performing ${rotType} rotation!`
          }
        };

        let newSub;
        if (rotType === 'LL') {
          newSub = rotateRight(node);
          attachSubtree(parent, isLeftChild, newSub);
        } else if (rotType === 'RR') {
          newSub = rotateLeft(node);
          attachSubtree(parent, isLeftChild, newSub);
        } else if (rotType === 'LR') {
          node.left = rotateLeft(node.left);
          newSub = rotateRight(node);
          attachSubtree(parent, isLeftChild, newSub);
        } else {
          node.right = rotateRight(node.right);
          newSub = rotateLeft(node);
          attachSubtree(parent, isLeftChild, newSub);
        }

        path[i] = newSub;
        yield {
          nodeStates: { [newSub.id]: 'found' },
          edgeStates: {},
          code: codeArr,
          activeLine: rotLine,
          layoutDirty: true,
          status: {
            vi: `Hoàn tất xoay ${rotType} tại ${node.val}. Gốc nhánh mới là ${newSub.val}.`,
            en: `Completed ${rotType} rotation at ${node.val}. New subtree root: ${newSub.val}.`
          }
        };
      }
    }
  }

  function* largeRemoveGenerator(val) {
    if (!root) {
      yield {
        nodeStates: {},
        edgeStates: {},
        code: CODE.remove,
        activeLine: 0,
        status: { vi: `Cây rỗng, không thể xóa ${val}.`, en: `Tree is empty, cannot remove ${val}.` }
      };
      return;
    }

    const nodeStates = {};
    const edgeStates = {};
    const path = [];
    let curr = root;

    while (curr && curr.val !== val) {
      path.push(curr);
      nodeStates[curr.id] = 'active';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: CODE.remove,
        activeLine: 0,
        status: {
          vi: `Tìm nút ${val} để xóa: so sánh với ${curr.val}.`,
          en: `Searching ${val} to remove: comparing with ${curr.val}.`
        }
      };
      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    if (!curr) {
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: CODE.remove,
        activeLine: 0,
        status: { vi: `Không tìm thấy ${val} trong cây để xóa.`, en: `Value ${val} not found in the tree.` }
      };
      return;
    }

    nodeStates[curr.id] = 'danger';
    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: CODE.remove,
      activeLine: 0,
      status: { vi: `Tìm thấy nút ${val} cần xóa.`, en: `Found node ${val} to remove.` }
    };

    const parent = path.length ? path[path.length - 1] : null;
    const isLeft = parent ? parent.left === curr : false;

    if (!curr.left && !curr.right) {
      attachSubtree(parent, isLeft, null);
      totalNodes--;
      yield {
        nodeStates: {},
        edgeStates: {},
        code: CODE.remove,
        activeLine: 1,
        layoutDirty: true,
        status: {
          vi: `Nút ${val} là lá, đã xóa trực tiếp (còn ${totalNodes.toLocaleString('vi-VN')} nút).`,
          en: `Node ${val} is a leaf, removed directly (${totalNodes.toLocaleString('en-US')} remaining).`
        }
      };
    } else if (!curr.left || !curr.right) {
      const child = curr.left || curr.right;
      attachSubtree(parent, isLeft, child);
      totalNodes--;
      yield {
        nodeStates: { [child.id]: 'found' },
        edgeStates: {},
        code: CODE.remove,
        activeLine: 2,
        layoutDirty: true,
        status: {
          vi: `Nút ${val} có 1 con (${child.val}), đã nối thẳng cha tới con.`,
          en: `Node ${val} has 1 child (${child.val}), bypassed directly.`
        }
      };
    } else {
      path.push(curr);
      let succParent = curr;
      let succ = curr.right;
      while (succ.left) {
        path.push(succ);
        succParent = succ;
        succ = succ.left;
      }
      yield {
        nodeStates: { [curr.id]: 'danger', [succ.id]: 'found' },
        edgeStates: {},
        code: CODE.remove,
        activeLine: 3,
        status: {
          vi: `Nút ${val} có 2 con. Nút hậu nhiệm (Inorder Successor) là ${succ.val}.`,
          en: `Node ${val} has 2 children. Inorder Successor is ${succ.val}.`
        }
      };

      curr.val = succ.val;
      if (succParent === curr) curr.right = succ.right;
      else succParent.left = succ.right;
      totalNodes--;

      yield {
        nodeStates: { [curr.id]: 'found' },
        edgeStates: {},
        code: CODE.remove,
        activeLine: 3,
        layoutDirty: true,
        status: {
          vi: `Đã thay thế bằng ${curr.val} và xóa nút hậu nhiệm cũ (còn ${totalNodes.toLocaleString('vi-VN')} nút).`,
          en: `Replaced with ${curr.val} and removed old successor (${totalNodes.toLocaleString('en-US')} remaining).`
        }
      };
    }

    for (let i = path.length - 1; i >= 0; i--) {
      updateHeight(path[i]);
    }
    if (mode === 'avl' && path.length) {
      yield* largeRebalanceGenerator(path, CODE.remove, 4, 4);
    }
  }

  function* largePredSuccGenerator(val, isPred) {
    const codeArr = isPred ? CODE.pred : CODE.succ;
    if (!root) {
      yield {
        nodeStates: {},
        edgeStates: {},
        code: codeArr,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      };
      return;
    }

    const nodeStates = {};
    const edgeStates = {};
    let curr = root;
    let best = null;

    while (curr) {
      nodeStates[curr.id] = 'active';
      yield {
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        code: codeArr,
        activeLine: 1,
        status: {
          vi: `Xét nút ${curr.val} (ứng viên hiện tại: ${best ? best.val : 'null'}).`,
          en: `Checking node ${curr.val} (current candidate: ${best ? best.val : 'null'}).`
        }
      };

      if (isPred) {
        if (val > curr.val) {
          if (best) nodeStates[best.id] = 'visited';
          best = curr;
          nodeStates[best.id] = 'found';
          if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
          yield {
            nodeStates: { ...nodeStates },
            edgeStates: { ...edgeStates },
            code: codeArr,
            activeLine: 2,
            status: {
              vi: `${curr.val} < ${val}, cập nhật tiền nhiệm = ${curr.val} và rẽ phải.`,
              en: `${curr.val} < ${val}, update predecessor = ${curr.val} and go right.`
            }
          };
          curr = curr.right;
        } else {
          nodeStates[curr.id] = 'visited';
          if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
          curr = curr.left;
        }
      } else {
        if (val < curr.val) {
          if (best) nodeStates[best.id] = 'visited';
          best = curr;
          nodeStates[best.id] = 'found';
          if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
          yield {
            nodeStates: { ...nodeStates },
            edgeStates: { ...edgeStates },
            code: codeArr,
            activeLine: 2,
            status: {
              vi: `${curr.val} > ${val}, cập nhật hậu nhiệm = ${curr.val} và rẽ trái.`,
              en: `${curr.val} > ${val}, update successor = ${curr.val} and go left.`
            }
          };
          curr = curr.left;
        } else {
          nodeStates[curr.id] = 'visited';
          if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
          curr = curr.right;
        }
      }
    }

    yield {
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      code: codeArr,
      activeLine: 4,
      status: best
        ? {
            vi: `${isPred ? 'Tiền nhiệm' : 'Hậu nhiệm'} của ${val} là ${best.val}.`,
            en: `${isPred ? 'Predecessor' : 'Successor'} of ${val} is ${best.val}.`
          }
        : {
            vi: `Không tồn tại ${isPred ? 'tiền nhiệm' : 'hậu nhiệm'} của ${val}.`,
            en: `No ${isPred ? 'predecessor' : 'successor'} exists for ${val}.`
          }
    };
  }

  function* largeTraverseGenerator(type) {
    const labels = {
      inorder: 'Inorder (LNR)',
      preorder: 'Preorder (NLR)',
      postorder: 'Postorder (LRN)',
      levelorder: 'Level-order (BFS)'
    };
    const label = labels[type];
    const codeArr = CODE[type];
    const visitLine = type === 'preorder' ? 2 : type === 'postorder' ? 4 : 3;

    if (!root) {
      yield {
        nodeStates: {},
        edgeStates: {},
        code: codeArr,
        activeLine: 0,
        status: { vi: 'Cây rỗng, không có nút để duyệt.', en: 'Tree is empty, nothing to traverse.' }
      };
      return;
    }

    // Keep only recent node highlights matching the 10-step sliding window!
    const recentIds = [];
    const recentVals = [];
    let count = 0;

    function buildStep(node) {
      count++;
      recentIds.push(node.id);
      if (recentIds.length > LARGE_STEP_WINDOW) recentIds.shift();

      recentVals.push(node.val);
      if (recentVals.length > TRAVERSAL_CHIP_LIMIT) recentVals.shift();

      const nodeStates = {};
      for (let i = 0; i < recentIds.length - 1; i++) {
        nodeStates[recentIds[i]] = 'visited';
      }
      nodeStates[node.id] = 'active';

      const displayVals = count > TRAVERSAL_CHIP_LIMIT ? ['...', ...recentVals] : [...recentVals];
      return {
        nodeStates,
        edgeStates: {},
        code: codeArr,
        activeLine: visitLine,
        traversal: { label: `${label} (#${count}/${totalNodes.toLocaleString('vi-VN')})`, values: displayVals },
        status: {
          vi: `Duyệt ${label} — Bước #${count}: Thăm nút ${node.val} (cửa sổ trượt 10 bước).`,
          en: `${label} — Step #${count}: Visiting node ${node.val} (10-step sliding window).`
        }
      };
    }

    if (type === 'inorder') {
      const st = [];
      let c = root;
      while (c || st.length) {
        while (c) { st.push(c); c = c.left; }
        c = st.pop();
        yield buildStep(c);
        c = c.right;
      }
    } else if (type === 'preorder') {
      const st = [root];
      while (st.length) {
        const n = st.pop();
        yield buildStep(n);
        if (n.right) st.push(n.right);
        if (n.left) st.push(n.left);
      }
    } else if (type === 'postorder') {
      const st = [];
      let c = root;
      let lastVisited = null;
      while (c || st.length) {
        if (c) {
          st.push(c);
          c = c.left;
        } else {
          const peek = st[st.length - 1];
          if (peek.right && lastVisited !== peek.right) {
            c = peek.right;
          } else {
            yield buildStep(peek);
            lastVisited = st.pop();
          }
        }
      }
    } else {
      const q = [root];
      let head = 0;
      while (head < q.length) {
        const n = q[head++];
        yield buildStep(n);
        if (n.left) q.push(n.left);
        if (n.right) q.push(n.right);
      }
    }
  }

  // -------------------- ALGORITHMS DISPATCHER (SMALL SVG & LARGE SLIDING-WINDOW) --------------------
  function runSearch(val) {
    if (isLargeTree()) {
      startLargeStream(largeSearchGenerator(val), true);
      return;
    }

    const steps = [];
    const nodeStates = {};
    const edgeStates = {};

    if (!root) {
      steps.push(makeSnap({
        code: CODE.search,
        activeLine: 0,
        status: { vi: `Cây rỗng, không tìm thấy ${val}.`, en: `Tree is empty, ${val} not found.` }
      }));
      loadSnapshots(steps);
      return;
    }

    let curr = root;
    while (curr) {
      nodeStates[curr.id] = 'active';
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.search,
        activeLine: 1,
        status: {
          vi: `Đang kiểm tra nút ${curr.val} với giá trị cần tìm ${val}.`,
          en: `Comparing node ${curr.val} with target ${val}.`
        }
      }));

      if (val === curr.val) {
        nodeStates[curr.id] = 'found';
        steps.push(makeSnap({
          nodeStates,
          edgeStates,
          code: CODE.search,
          activeLine: 1,
          status: {
            vi: `Tìm thấy giá trị ${val} tại nút này!`,
            en: `Found ${val} at this node!`
          }
        }));
        loadSnapshots(steps);
        return;
      }

      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        steps.push(makeSnap({
          nodeStates,
          edgeStates,
          code: CODE.search,
          activeLine: 3,
          status: {
            vi: `${val} < ${curr.val}, rẽ sang nhánh trái.`,
            en: `${val} < ${curr.val}, going left.`
          }
        }));
        if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        steps.push(makeSnap({
          nodeStates,
          edgeStates,
          code: CODE.search,
          activeLine: 2,
          status: {
            vi: `${val} > ${curr.val}, rẽ sang nhánh phải.`,
            en: `${val} > ${curr.val}, going right.`
          }
        }));
        if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: CODE.search,
      activeLine: 0,
      status: {
        vi: `Đến nút rỗng (null). Không tìm thấy ${val} trong cây.`,
        en: `Reached null. Value ${val} is not in the tree.`
      }
    }));
    loadSnapshots(steps);
  }

  function runMinMax(isMin) {
    if (isLargeTree()) {
      startLargeStream(largeMinMaxGenerator(isMin), true);
      return;
    }

    if (!root) {
      loadSnapshots([makeSnap({
        code: CODE.minmax,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      })], false);
      return;
    }

    const steps = [];
    const nodeStates = {};
    const edgeStates = {};

    let curr = root;
    nodeStates[curr.id] = 'active';
    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: CODE.minmax,
      activeLine: 0,
      status: {
        vi: `Bắt đầu từ gốc ${curr.val} để tìm ${isMin ? 'Min' : 'Max'}.`,
        en: `Start at root ${curr.val} to find ${isMin ? 'Min' : 'Max'}.`
      }
    }));

    while (isMin ? curr.left : curr.right) {
      const next = isMin ? curr.left : curr.right;
      nodeStates[curr.id] = 'visited';
      edgeStates[`${curr.id}-${next.id}`] = 'edge-active';
      curr = next;
      nodeStates[curr.id] = 'active';
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.minmax,
        activeLine: 2,
        status: {
          vi: `Đi tiếp sang nhánh ${isMin ? 'trái' : 'phải'} tới nút ${curr.val}.`,
          en: `Move ${isMin ? 'left' : 'right'} to node ${curr.val}.`
        }
      }));
    }

    nodeStates[curr.id] = 'found';
    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: CODE.minmax,
      activeLine: 3,
      status: {
        vi: `Giá trị ${isMin ? 'nhỏ nhất (Min)' : 'lớn nhất (Max)'} là ${curr.val}.`,
        en: `${isMin ? 'Minimum' : 'Maximum'} value is ${curr.val}.`
      }
    }));
    loadSnapshots(steps);
  }

  function runInsertValues(values) {
    if (isLargeTree()) {
      if (values.length === 1) {
        startLargeStream(largeSingleInsertGenerator(values[0]), true);
        return;
      }
      // Batch insert in large mode
      const t0 = performance.now();
      let inserted = 0;
      for (let i = 0; i < values.length; i++) {
        if (silentInsertIterative(values[i])) inserted++;
      }
      const ms = (performance.now() - t0).toFixed(2);
      rebuildLargeLayout();
      startLargeStream((function* () {
        yield {
          nodeStates: {},
          edgeStates: {},
          code: CODE.insert,
          activeLine: 0,
          status: {
            vi: `Đã chèn nhanh ${inserted.toLocaleString('vi-VN')} nút mới (tổng ${totalNodes.toLocaleString('vi-VN')} nút, ${ms} ms).`,
            en: `Fast-inserted ${inserted.toLocaleString('en-US')} new nodes (total ${totalNodes.toLocaleString('en-US')}, ${ms} ms).`
          }
        };
      })(), false);
      return;
    }

    if (values.length > 20) {
      const t0 = performance.now();
      let inserted = 0;
      for (let i = 0; i < values.length; i++) {
        if (silentInsertIterative(values[i])) inserted++;
      }
      const ms = (performance.now() - t0).toFixed(2);
      if (isLargeTree()) {
        rebuildLargeLayout();
        resetView();
        startLargeStream((function* () {
          yield {
            nodeStates: {},
            edgeStates: {},
            code: CODE.insert,
            activeLine: 0,
            status: {
              vi: `Đã chèn nhanh ${inserted.toLocaleString('vi-VN')} nút (tổng ${totalNodes.toLocaleString('vi-VN')} nút, ${ms} ms).`,
              en: `Fast-inserted ${inserted.toLocaleString('en-US')} nodes (total ${totalNodes.toLocaleString('en-US')}, ${ms} ms).`
            }
          };
        })(), false);
      } else {
        loadSnapshots([makeSnap({
          code: CODE.insert,
          activeLine: 0,
          status: {
            vi: `Đã chèn nhanh ${inserted} nút mới (tổng ${totalNodes} nút, ${ms} ms).`,
            en: `Fast-inserted ${inserted} new nodes (total ${totalNodes}, ${ms} ms).`
          }
        })], false);
      }
      return;
    }

    const steps = [];
    for (const val of values) {
      recordSingleInsert(val, steps);
    }
    loadSnapshots(steps);
  }

  function recordSingleInsert(val, steps) {
    const nodeStates = {};
    const edgeStates = {};

    if (!root) {
      root = createNode(val);
      totalNodes = 1;
      nodeStates[root.id] = 'found';
      steps.push(makeSnap({
        nodeStates,
        code: CODE.insert,
        activeLine: 0,
        status: {
          vi: `Cây rỗng. Chèn ${val} làm nút gốc.`,
          en: `Tree is empty. Inserted ${val} as root.`
        }
      }));
      return;
    }

    const path = [];
    let curr = root;
    while (curr) {
      path.push(curr);
      nodeStates[curr.id] = 'active';
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.insert,
        activeLine: val < curr.val ? 2 : val > curr.val ? 3 : 1,
        status: {
          vi: `So sánh ${val} với nút ${curr.val}.`,
          en: `Comparing ${val} with node ${curr.val}.`
        }
      }));

      if (val === curr.val) {
        nodeStates[curr.id] = 'danger';
        steps.push(makeSnap({
          nodeStates,
          edgeStates,
          code: CODE.insert,
          activeLine: 1,
          status: {
            vi: `Giá trị ${val} đã tồn tại trong cây, bỏ qua.`,
            en: `Value ${val} already exists in the tree, skipped.`
          }
        }));
        return;
      }

      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        if (!curr.left) {
          const added = createNode(val);
          curr.left = added;
          totalNodes++;
          edgeStates[`${curr.id}-${added.id}`] = 'edge-found';
          nodeStates[added.id] = 'found';
          path.push(added);
          break;
        }
        edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        if (!curr.right) {
          const added = createNode(val);
          curr.right = added;
          totalNodes++;
          edgeStates[`${curr.id}-${added.id}`] = 'edge-found';
          nodeStates[added.id] = 'found';
          path.push(added);
          break;
        }
        edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    for (let i = path.length - 1; i >= 0; i--) {
      updateHeight(path[i]);
    }

    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: CODE.insert,
      activeLine: 0,
      status: {
        vi: `Đã chèn nút mới ${val} vào vị trí lá.`,
        en: `Inserted new leaf node ${val}.`
      }
    }));

    if (mode === 'avl') {
      rebalancePath(path, steps, CODE.insert, 4, 5);
    }
  }

  function rebalancePath(path, steps, codeArr, checkLine, rotLine) {
    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      updateHeight(node);
      const bf = getBF(node);

      if (Math.abs(bf) > 1) {
        const parent = i > 0 ? path[i - 1] : null;
        const isLeftChild = parent ? parent.left === node : false;

        let rotType = '';
        if (bf > 1 && getBF(node.left) >= 0) rotType = 'LL';
        else if (bf > 1 && getBF(node.left) < 0) rotType = 'LR';
        else if (bf < -1 && getBF(node.right) <= 0) rotType = 'RR';
        else rotType = 'RL';

        if (steps) {
          steps.push(makeSnap({
            nodeStates: { [node.id]: 'danger' },
            code: codeArr,
            activeLine: checkLine,
            status: {
              vi: `Nút ${node.val} mất cân bằng (bf = ${bf > 0 ? '+' + bf : bf}). Cần xoay ${rotType}!`,
              en: `Node ${node.val} is imbalanced (bf = ${bf > 0 ? '+' + bf : bf}). Needs ${rotType} rotation!`
            }
          }));
        }

        let newSub;
        if (rotType === 'LL') {
          newSub = rotateRight(node);
          attachSubtree(parent, isLeftChild, newSub);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [newSub.id]: 'found' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Hoàn tất xoay phải (LL) tại nút ${node.val}. Gốc nhánh mới là ${newSub.val}.`,
                en: `Completed Right Rotation (LL) at ${node.val}. New subtree root is ${newSub.val}.`
              }
            }));
          }
        } else if (rotType === 'RR') {
          newSub = rotateLeft(node);
          attachSubtree(parent, isLeftChild, newSub);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [newSub.id]: 'found' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Hoàn tất xoay trái (RR) tại nút ${node.val}. Gốc nhánh mới là ${newSub.val}.`,
                en: `Completed Left Rotation (RR) at ${node.val}. New subtree root is ${newSub.val}.`
              }
            }));
          }
        } else if (rotType === 'LR') {
          node.left = rotateLeft(node.left);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [node.id]: 'danger', [node.left.id]: 'active' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Xoay kép LR (Bước 1/2): Xoay trái con trái của ${node.val}.`,
                en: `Double LR Rotation (Step 1/2): Left-rotate left child of ${node.val}.`
              }
            }));
          }
          newSub = rotateRight(node);
          attachSubtree(parent, isLeftChild, newSub);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [newSub.id]: 'found' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Xoay kép LR (Bước 2/2): Xoay phải tại ${node.val}. Nhánh đã cân bằng!`,
                en: `Double LR Rotation (Step 2/2): Right-rotate at ${node.val}. Subtree balanced!`
              }
            }));
          }
        } else if (rotType === 'RL') {
          node.right = rotateRight(node.right);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [node.id]: 'danger', [node.right.id]: 'active' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Xoay kép RL (Bước 1/2): Xoay phải con phải của ${node.val}.`,
                en: `Double RL Rotation (Step 1/2): Right-rotate right child of ${node.val}.`
              }
            }));
          }
          newSub = rotateLeft(node);
          attachSubtree(parent, isLeftChild, newSub);
          if (steps) {
            steps.push(makeSnap({
              nodeStates: { [newSub.id]: 'found' },
              code: codeArr,
              activeLine: rotLine,
              status: {
                vi: `Xoay kép RL (Bước 2/2): Xoay trái tại ${node.val}. Nhánh đã cân bằng!`,
                en: `Double RL Rotation (Step 2/2): Left-rotate at ${node.val}. Subtree balanced!`
              }
            }));
          }
        }

        path[i] = newSub;
      }
    }
  }

  function runRemove(val) {
    if (isLargeTree()) {
      startLargeStream(largeRemoveGenerator(val), true);
      return;
    }

    if (!root) {
      loadSnapshots([makeSnap({
        code: CODE.remove,
        activeLine: 0,
        status: { vi: `Cây rỗng, không thể xóa ${val}.`, en: `Tree is empty, cannot remove ${val}.` }
      })], false);
      return;
    }

    const steps = [];
    const nodeStates = {};
    const edgeStates = {};

    const path = [];
    let curr = root;
    while (curr && curr.val !== val) {
      path.push(curr);
      nodeStates[curr.id] = 'active';
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.remove,
        activeLine: 0,
        status: {
          vi: `Tìm nút ${val}: so sánh với ${curr.val}.`,
          en: `Searching for ${val}: comparing with ${curr.val}.`
        }
      }));
      nodeStates[curr.id] = 'visited';
      if (val < curr.val) {
        if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    if (!curr) {
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.remove,
        activeLine: 0,
        status: {
          vi: `Không tìm thấy giá trị ${val} để xóa.`,
          en: `Value ${val} not found in the tree.`
        }
      }));
      loadSnapshots(steps);
      return;
    }

    nodeStates[curr.id] = 'danger';
    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: CODE.remove,
      activeLine: 0,
      status: {
        vi: `Tìm thấy nút ${val} cần xóa.`,
        en: `Found node ${val} to remove.`
      }
    }));

    const parent = path.length ? path[path.length - 1] : null;
    const isLeft = parent ? parent.left === curr : false;

    if (!curr.left && !curr.right) {
      attachSubtree(parent, isLeft, null);
      totalNodes--;
      steps.push(makeSnap({
        code: CODE.remove,
        activeLine: 1,
        status: {
          vi: `Nút ${val} là nút lá, xóa trực tiếp khỏi cây.`,
          en: `Node ${val} is a leaf, removed directly.`
        }
      }));
    } else if (!curr.left || !curr.right) {
      const child = curr.left || curr.right;
      attachSubtree(parent, isLeft, child);
      totalNodes--;
      steps.push(makeSnap({
        nodeStates: { [child.id]: 'found' },
        code: CODE.remove,
        activeLine: 2,
        status: {
          vi: `Nút ${val} có 1 con (${child.val}), nối thẳng cha tới nút con này.`,
          en: `Node ${val} has 1 child (${child.val}), bypassing directly to child.`
        }
      }));
    } else {
      path.push(curr);
      let succParent = curr;
      let succ = curr.right;
      while (succ.left) {
        path.push(succ);
        succParent = succ;
        succ = succ.left;
      }
      steps.push(makeSnap({
        nodeStates: { [curr.id]: 'danger', [succ.id]: 'found' },
        code: CODE.remove,
        activeLine: 3,
        status: {
          vi: `Nút ${val} có 2 con. Nút hậu nhiệm (Inorder Successor) là ${succ.val}.`,
          en: `Node ${val} has 2 children. Inorder Successor is ${succ.val}.`
        }
      }));

      curr.val = succ.val;
      if (succParent === curr) curr.right = succ.right;
      else succParent.left = succ.right;
      totalNodes--;

      steps.push(makeSnap({
        nodeStates: { [curr.id]: 'found' },
        code: CODE.remove,
        activeLine: 3,
        status: {
          vi: `Thay thế giá trị bằng ${curr.val} và xóa nút hậu nhiệm cũ.`,
          en: `Replaced value with ${curr.val} and removed the old successor node.`
        }
      }));
    }

    for (let i = path.length - 1; i >= 0; i--) {
      updateHeight(path[i]);
    }
    if (mode === 'avl' && path.length) {
      rebalancePath(path, steps, CODE.remove, 4, 4);
    }

    loadSnapshots(steps);
  }

  function runPredSucc(val, isPred) {
    if (isLargeTree()) {
      startLargeStream(largePredSuccGenerator(val, isPred), true);
      return;
    }

    const codeArr = isPred ? CODE.pred : CODE.succ;

    if (!root) {
      loadSnapshots([makeSnap({
        code: codeArr,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      })], false);
      return;
    }

    const steps = [];
    const nodeStates = {};
    const edgeStates = {};
    let curr = root;
    let best = null;
    while (curr) {
      nodeStates[curr.id] = 'active';
      steps.push(makeSnap({
        nodeStates,
        edgeStates,
        code: codeArr,
        activeLine: 1,
        status: {
          vi: `Đang xét nút ${curr.val} (ứng viên hiện tại: ${best ? best.val : 'null'}).`,
          en: `Checking node ${curr.val} (current candidate: ${best ? best.val : 'null'}).`
        }
      }));

      if (isPred) {
        if (val > curr.val) {
          if (best) nodeStates[best.id] = 'visited';
          best = curr;
          nodeStates[best.id] = 'found';
          steps.push(makeSnap({
            nodeStates,
            edgeStates,
            code: codeArr,
            activeLine: 2,
            status: {
              vi: `${curr.val} < ${val}, cập nhật tiền nhiệm = ${curr.val} và rẽ phải.`,
              en: `${curr.val} < ${val}, update predecessor = ${curr.val} and go right.`
            }
          }));
          if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
          curr = curr.right;
        } else {
          nodeStates[curr.id] = 'visited';
          steps.push(makeSnap({
            nodeStates,
            edgeStates,
            code: codeArr,
            activeLine: 3,
            status: {
              vi: `${curr.val} >= ${val}, rẽ sang nhánh trái.`,
              en: `${curr.val} >= ${val}, going left.`
            }
          }));
          if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
          curr = curr.left;
        }
      } else {
        if (val < curr.val) {
          if (best) nodeStates[best.id] = 'visited';
          best = curr;
          nodeStates[best.id] = 'found';
          steps.push(makeSnap({
            nodeStates,
            edgeStates,
            code: codeArr,
            activeLine: 2,
            status: {
              vi: `${curr.val} > ${val}, cập nhật hậu nhiệm = ${curr.val} và rẽ trái.`,
              en: `${curr.val} > ${val}, update successor = ${curr.val} and go left.`
            }
          }));
          if (curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
          curr = curr.left;
        } else {
          nodeStates[curr.id] = 'visited';
          steps.push(makeSnap({
            nodeStates,
            edgeStates,
            code: codeArr,
            activeLine: 3,
            status: {
              vi: `${curr.val} <= ${val}, rẽ sang nhánh phải.`,
              en: `${curr.val} <= ${val}, going right.`
            }
          }));
          if (curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
          curr = curr.right;
        }
      }
    }

    steps.push(makeSnap({
      nodeStates,
      edgeStates,
      code: codeArr,
      activeLine: 4,
      status: best
        ? {
            vi: `${isPred ? 'Tiền nhiệm' : 'Hậu nhiệm'} của ${val} là ${best.val}.`,
            en: `${isPred ? 'Predecessor' : 'Successor'} of ${val} is ${best.val}.`
          }
        : {
            vi: `Không tồn tại ${isPred ? 'tiền nhiệm' : 'hậu nhiệm'} của ${val} trong cây.`,
            en: `No ${isPred ? 'predecessor' : 'successor'} exists for ${val}.`
          }
    }));
    loadSnapshots(steps);
  }

  function runTraverse(type) {
    if (isLargeTree()) {
      startLargeStream(largeTraverseGenerator(type), true);
      return;
    }

    const labels = {
      inorder: 'Inorder (LNR)',
      preorder: 'Preorder (NLR)',
      postorder: 'Postorder (LRN)',
      levelorder: 'Level-order (BFS)'
    };
    const label = labels[type];
    const codeArr = CODE[type];

    if (!root) {
      loadSnapshots([makeSnap({
        code: codeArr,
        activeLine: 0,
        status: { vi: 'Cây rỗng, không có nút để duyệt.', en: 'Tree is empty, nothing to traverse.' }
      })], false);
      return;
    }

    const steps = [];
    const nodeStates = {};
    const visited = [];

    function visit(node, visitLine) {
      nodeStates[node.id] = 'active';
      visited.push(node.val);
      steps.push(makeSnap({
        nodeStates,
        code: codeArr,
        activeLine: visitLine,
        traversal: { label, values: visited },
        status: {
          vi: `Thăm nút ${node.val}. Kết quả: [${visited.join(', ')}]`,
          en: `Visiting node ${node.val}. Output: [${visited.join(', ')}]`
        }
      }));
      nodeStates[node.id] = 'visited';
    }

    if (type === 'inorder') {
      (function dfs(n) {
        if (!n) return;
        dfs(n.left);
        visit(n, 3);
        dfs(n.right);
      })(root);
    } else if (type === 'preorder') {
      (function dfs(n) {
        if (!n) return;
        visit(n, 2);
        dfs(n.left);
        dfs(n.right);
      })(root);
    } else if (type === 'postorder') {
      (function dfs(n) {
        if (!n) return;
        dfs(n.left);
        dfs(n.right);
        visit(n, 4);
      })(root);
    } else if (type === 'levelorder') {
      const q = [root];
      while (q.length) {
        const n = q.shift();
        visit(n, 3);
        if (n.left) q.push(n.left);
        if (n.right) q.push(n.right);
      }
    }

    steps.push(makeSnap({
      nodeStates,
      code: codeArr,
      activeLine: -1,
      traversal: { label, values: visited },
      status: {
        vi: `Hoàn tất duyệt ${label}: [${visited.join(', ')}]`,
        en: `Finished ${label} traversal: [${visited.join(', ')}]`
      }
    }));
    loadSnapshots(steps);
  }

  // -------------------- SVG LAYOUT & RENDERER (SMALL/MEDIUM TREES) --------------------
  function computeLayout(treeRoot) {
    const positions = new Map();
    if (!treeRoot) return positions;

    const X_STEP = 56;
    const Y_STEP = 74;
    let index = 0;

    function assign(n, depth) {
      if (!n) return;
      assign(n.left, depth + 1);
      positions.set(n.id, { x: index * X_STEP, y: depth * Y_STEP, node: n });
      index++;
      assign(n.right, depth + 1);
    }
    assign(treeRoot, 0);

    const rootPos = positions.get(treeRoot.id);
    const offsetX = rootPos ? rootPos.x : 0;
    for (const pos of positions.values()) {
      pos.x -= offsetX;
    }
    return positions;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function renderSnapshot(idx) {
    const snap = snapshots[idx];
    if (!snap) return;

    currentStep = idx;
    dom.timelineSlider.value = idx;
    dom.stepCounter.textContent = `${snapshots.length > 1 ? idx + 1 : 0} / ${snapshots.length > 1 ? snapshots.length : 0}`;

    dom.statusText.textContent = snap.status[lang] || snap.status.vi || '';
    SFX.step(snap.nodeStates, snap.status.vi);

    if (snap.code && snap.code.length) {
      dom.codeLines.innerHTML = snap.code
        .map((line, i) => `<span class="code-line ${i === snap.activeLine ? 'active-line' : ''}">${escapeHtml(line)}</span>`)
        .join('');
    } else {
      dom.codeLines.innerHTML = `<span class="code-line" style="color:#888">// ${lang === 'vi' ? 'Mã giả sẽ hiển thị khi chạy thuật toán' : 'Pseudocode appears during execution'}</span>`;
    }

    if (snap.traversal && snap.traversal.values.length) {
      dom.traversalBar.classList.remove('hidden');
      dom.traversalLabel.textContent = snap.traversal.label + ':';
      dom.traversalValues.innerHTML = snap.traversal.values
        .map((v) => `<span class="trav-chip">${v}</span>`)
        .join('');
    } else {
      dom.traversalBar.classList.add('hidden');
    }

    dom.emptyHint.classList.toggle('hidden', !!snap.tree);

    const posMap = computeLayout(snap.tree);
    const activeNodeIds = new Set();
    const activeEdgeKeys = new Set();

    function syncEdges(n) {
      if (!n) return;
      const p1 = posMap.get(n.id);
      for (const child of [n.left, n.right]) {
        if (!child) continue;
        const p2 = posMap.get(child.id);
        const key = `${n.id}-${child.id}`;
        activeEdgeKeys.add(key);

        let line = dom.edgesLayer.querySelector(`line[data-edge="${key}"]`);
        if (!line) {
          line = document.createElementNS(SVG_NS, 'line');
          line.setAttribute('data-edge', key);
          dom.edgesLayer.appendChild(line);
        }
        line.setAttribute('x1', p1.x);
        line.setAttribute('y1', p1.y);
        line.setAttribute('x2', p2.x);
        line.setAttribute('y2', p2.y);

        const edgeCls = snap.edgeStates[key] || '';
        line.setAttribute('class', `tree-edge ${edgeCls}`);
        syncEdges(child);
      }
    }
    syncEdges(snap.tree);

    Array.from(dom.edgesLayer.children).forEach((el) => {
      if (!activeEdgeKeys.has(el.getAttribute('data-edge'))) {
        el.remove();
      }
    });

    for (const [id, info] of posMap.entries()) {
      const idStr = String(id);
      activeNodeIds.add(idStr);

      let g = dom.nodesLayer.querySelector(`g[data-id="${idStr}"]`);
      if (!g) {
        g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('data-id', idStr);
        g.style.transform = `translate(${info.x}px, ${info.y}px)`;

        const box = document.createElementNS(SVG_NS, 'path');
        box.setAttribute('d', BOX_PATH);

        const valText = document.createElementNS(SVG_NS, 'text');
        valText.setAttribute('class', 'node-val');

        const metaText = document.createElementNS(SVG_NS, 'text');
        metaText.setAttribute('class', 'node-meta');
        metaText.setAttribute('y', '38');

        g.appendChild(box);
        g.appendChild(valText);
        g.appendChild(metaText);

        g.addEventListener('click', (e) => {
          e.stopPropagation();
          const v = g.getAttribute('data-val');
          $('#input-search').value = v;
          $('#input-remove').value = v;
          $('#input-predsucc').value = v;
        });

        dom.nodesLayer.appendChild(g);
      } else {
        g.style.transform = `translate(${info.x}px, ${info.y}px)`;
      }

      const valStr = String(info.node.val);
      g.setAttribute('data-val', valStr);
      const stateCls = snap.nodeStates[id] ? `state-${snap.nodeStates[id]}` : '';
      g.setAttribute('class', `tree-node ${stateCls}`);

      const valEl = g.querySelector('.node-val');
      valEl.textContent = valStr;
      const f = nodeFont(valStr.length, 20);
      valEl.style.fontFamily = f.family;
      valEl.style.fontSize = `${f.size}px`;

      const meta = g.querySelector('.node-meta');
      if (mode === 'avl') {
        const bf = info.node.bf;
        const bfStr = bf > 0 ? `+${bf}` : `${bf}`;
        meta.textContent = `h:${info.node.height} bf:${bfStr}`;
        meta.classList.toggle('imbalanced', Math.abs(bf) > 1);
      } else {
        meta.textContent = '';
      }
    }

    Array.from(dom.nodesLayer.children).forEach((el) => {
      if (!activeNodeIds.has(el.getAttribute('data-id'))) {
        el.remove();
      }
    });
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // -------------------- PLAYBACK ENGINE --------------------
  function updatePlayIcon() {
    dom.pbPlay.dataset.state = isPlaying ? 'pause' : 'play';
  }

  function startPlayback() {
    if (isLargeTree()) {
      if (!stream) return;
      if (stream.done && stream.cursor >= stream.window.length - 1) {
        stream.cursor = 0;
        renderLargeStepUI();
        requestCanvasRender();
      }
      isPlaying = true;
      updatePlayIcon();
      scheduleNext();
      return;
    }

    if (snapshots.length <= 1) return;
    if (currentStep >= snapshots.length - 1) {
      currentStep = 0;
      renderSnapshot(0);
    }
    isPlaying = true;
    updatePlayIcon();
    scheduleNext();
  }

  function scheduleNext() {
    clearTimeout(playTimer);
    if (!isPlaying) return;
    const delay = Math.max(120, Math.round(750 / speed));
    playTimer = setTimeout(() => {
      if (isLargeTree()) {
        if (advanceLargeStream()) {
          scheduleNext();
        } else {
          stopPlayback();
          SFX.play('done');
        }
      } else {
        if (currentStep < snapshots.length - 1) {
          renderSnapshot(currentStep + 1);
          scheduleNext();
        } else {
          stopPlayback();
          SFX.play('done');
        }
      }
    }, delay);
  }

  function stopPlayback() {
    isPlaying = false;
    clearTimeout(playTimer);
    updatePlayIcon();
  }

  // -------------------- PAN & ZOOM (BOTH SVG & FULL-TREE CANVAS) --------------------
  function updateZoomBadge() {
    if (isLargeTree()) {
      const pct = view.scale * 100;
      dom.zoomIndicator.textContent = pct < 1 ? `${pct.toFixed(3)}%` : `${Math.round(pct)}%`;
    } else {
      dom.zoomIndicator.textContent = `${Math.round(view.scale * 100)}%`;
    }
  }

  function applyViewport() {
    if (isLargeTree()) {
      requestCanvasRender();
    } else {
      dom.viewport.setAttribute('transform', `translate(${view.x}, ${view.y}) scale(${view.scale})`);
    }
    updateZoomBadge();
  }

  function resetView() {
    const hudH = dom.hudBars ? dom.hudBars.getBoundingClientRect().height : 0;
    if (isLargeTree()) {
      const rect = dom.canvas.getBoundingClientRect();
      const w = Math.max(300, rect.width);
      const h = Math.max(200, rect.height);
      const treeW = Math.max(1, largeLayout.maxX - largeLayout.minX);
      const treeH = Math.max(1, largeLayout.maxY);

      view.fitScaleX = Math.min(1, (w * 0.92) / treeW);
      view.fitScaleY = Math.min(1, (h * 0.68) / treeH);
      view.scale = view.fitScaleX;

      const centerWorldX = (largeLayout.minX + largeLayout.maxX) * 0.5;
      view.x = w * 0.5 - centerWorldX * view.scale;
      view.y = Math.max(105, Math.min(h * 0.38, hudH + 36));
      applyViewport();
      return;
    }

    const rect = dom.svg.getBoundingClientRect();
    view.x = rect.width / 2;
    view.y = Math.max(75, Math.min(rect.height * 0.35, hudH + 34));
    view.scale = 1;
    applyViewport();
  }
  window.TreeLabResetView = resetView;

  function bindPanZoomSurface(el, isCanvas) {
    el.addEventListener('pointerdown', (e) => {
      if (!isCanvas && e.target.closest('.tree-node')) return;
      view.dragging = true;
      view.startX = e.clientX;
      view.startY = e.clientY;
      view.origX = view.x;
      view.origY = view.y;
      el.classList.add('dragging');
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!view.dragging) return;
      view.x = view.origX + (e.clientX - view.startX);
      view.y = view.origY + (e.clientY - view.startY);
      applyViewport();
    });

    el.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - view.startX, e.clientY - view.startY);
      view.dragging = false;
      el.classList.remove('dragging');
      if (isCanvas) {
        requestCanvasRender(); // Full-fidelity redraw after drag ends
        if (moved < 5) pickCanvasNode(e);
      }
    });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (isCanvas) {
        const { sx: oldSx, sy: oldSy } = getCanvasScales();
        const factor = e.deltaY < 0 ? 1.28 : 1 / 1.28;
        const minScale = Math.min(0.00005, view.fitScaleX * 0.5);
        const newScale = Math.min(2.6, Math.max(minScale, view.scale * factor));

        const wx = (mx - view.x) / oldSx;
        const wy = (my - view.y) / oldSy;

        view.scale = newScale;
        const { sx: newSx, sy: newSy } = getCanvasScales();
        view.x = mx - wx * newSx;
        view.y = my - wy * newSy;
        applyViewport();
      } else {
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const newScale = Math.min(2.6, Math.max(0.35, view.scale * factor));
        const ratio = newScale / view.scale;

        view.x = mx - (mx - view.x) * ratio;
        view.y = my - (my - view.y) * ratio;
        view.scale = newScale;
        applyViewport();
      }
    }, { passive: false });
  }

  function pickCanvasNode(e) {
    if (!isLargeTree() || largeLayout.count === 0) return;
    const rect = dom.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { sx, sy } = getCanvasScales();
    const wx = (mx - view.x) / sx;
    const wy = (my - view.y) / sy;

    // Binary search nearest X in sorted xs[]
    const { xs, ys, nodes, count } = largeLayout;
    let lo = 0, hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (xs[mid] < wx) lo = mid + 1;
      else hi = mid;
    }

    const searchSpan = 30;
    const from = Math.max(0, lo - searchSpan);
    const to = Math.min(count - 1, lo + searchSpan);
    let bestIdx = -1;
    let bestDist2 = 22 * 22; // 22px screen radius

    for (let i = from; i <= to; i++) {
      const dx = (xs[i] - wx) * sx;
      const dy = (ys[i] - wy) * sy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      const v = String(nodes[bestIdx].val);
      $('#input-search').value = v;
      $('#input-remove').value = v;
      $('#input-predsucc').value = v;
    }
  }

  function initPanZoom() {
    bindPanZoomSurface(dom.svg, false);
    bindPanZoomSurface(dom.canvas, true);
    window.addEventListener('resize', resetView);
  }

  // -------------------- BUILD & RAW FILE IMPORT --------------------
  function buildFromArray(arr, msgVi, msgEn, importMeta = null) {
    root = null;
    totalNodes = 0;
    nextNodeId = 1;
    for (let i = 0; i < arr.length; i++) {
      silentInsertIterative(arr[i]);
    }
    lastImportMeta = importMeta;
    SFX.play('start');

    if (isLargeTree()) {
      rebuildLargeLayout();
      syncRendererMode();
      resetView();
      startLargeStream((function* () {
        yield {
          nodeStates: {},
          edgeStates: {},
          code: [],
          activeLine: -1,
          status: { vi: msgVi, en: msgEn }
        };
      })(), false);
    } else {
      loadSnapshots([makeSnap({ status: { vi: msgVi, en: msgEn } })], false);
      resetView();
    }
  }

  async function handleRawFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    setLoading(true, `${I18N[lang].loadingFile} (${file.name})`);

    setTimeout(async () => {
      try {
        const t0 = performance.now();
        const rawText = await file.text();
        const numbers = parseRawNumbers(rawText);

        if (numbers.length === 0) {
          setLoading(false);
          toast(I18N[lang].emptyFileErr);
          return;
        }

        root = null;
        totalNodes = 0;
        nextNodeId = 1;
        for (let i = 0; i < numbers.length; i++) {
          silentInsertIterative(numbers[i]);
        }

        if (isLargeTree()) {
          rebuildLargeLayout();
        }

        const elapsedMs = (performance.now() - t0).toFixed(1);
        lastImportMeta = {
          name: file.name,
          rawCount: numbers.length,
          uniqueCount: totalNodes,
          elapsedMs
        };

        const msgVi = `Đã nạp file "${file.name}": ${numbers.length.toLocaleString('vi-VN')} số thô → ${totalNodes.toLocaleString('vi-VN')} nút duy nhất (chiều cao ${getHeight(root)}) trong ${elapsedMs} ms.`;
        const msgEn = `Imported "${file.name}": ${numbers.length.toLocaleString('en-US')} raw numbers → ${totalNodes.toLocaleString('en-US')} unique nodes (height ${getHeight(root)}) in ${elapsedMs} ms.`;

        if (isLargeTree()) {
          syncRendererMode();
          resetView();
          startLargeStream((function* () {
            yield {
              nodeStates: {},
              edgeStates: {},
              code: [],
              activeLine: -1,
              status: { vi: msgVi, en: msgEn }
            };
          })(), false);
        } else {
          loadSnapshots([makeSnap({ status: { vi: msgVi, en: msgEn } })], false);
          resetView();
        }
      } catch (err) {
        toast('Error: ' + err.message);
      } finally {
        setLoading(false);
        event.target.value = '';
      }
    }, 30);
  }

  function parseNumberList(raw) {
    return parseRawNumbers(raw);
  }

  // -------------------- TOAST (thay cho alert) --------------------
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    SFX.play('error');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // -------------------- UI & EVENTS --------------------
  function applyLanguage() {
    const dict = I18N[lang];
    $$('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (typeof dict[key] === 'string') {
        el.textContent = dict[key];
      }
    });
    dom.btnLang.textContent = lang.toUpperCase();
    SFX.hush(200);
    updateStatsBanner();
    if (isLargeTree()) {
      renderLargeStepUI();
    } else if (snapshots.length) {
      renderSnapshot(currentStep);
    }
  }

  function bindEvents() {
    // Mode switcher (BST / AVL)
    $$('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === mode) return;
        mode = nextMode;
        $$('.mode-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.mode === mode);
          b.setAttribute('aria-selected', b.dataset.mode === mode);
        });

        const rebuild = () => {
          const t0 = performance.now();
          const keys = collectKeysPreorderIterative(root);
          const meta = lastImportMeta ? { ...lastImportMeta } : null;
          buildFromArray(keys, I18N.vi.modeSwitched(mode), I18N.en.modeSwitched(mode), meta);
          if (meta) {
            meta.elapsedMs = (performance.now() - t0).toFixed(1);
            updateStatsBanner();
          }
          setLoading(false);
        };

        if (totalNodes > 20000) {
          setLoading(true, I18N[lang].loadingRebuild);
          setTimeout(rebuild, 30);
        } else {
          rebuild();
        }
      });
    });

    // Theme swatches
    $$('.swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        document.body.setAttribute('data-theme', sw.dataset.theme);
        $$('.swatch').forEach((s) => s.classList.toggle('active', s === sw));
        if (isLargeTree()) requestCanvasRender();
      });
    });

    // Language toggle
    dom.btnLang.addEventListener('click', () => {
      lang = lang === 'vi' ? 'en' : 'vi';
      applyLanguage();
    });

    // Reset view
    $('#btn-reset-view').addEventListener('click', resetView);

    // Clicking a chip in the 10-step sliding window jumps directly to that step
    dom.stepWindowChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.sw-chip[data-win-idx]');
      if (!chip || !stream) return;
      stopPlayback();
      const idx = Number(chip.getAttribute('data-win-idx'));
      if (idx >= 0 && idx < stream.window.length) {
        stream.cursor = idx;
        renderLargeStepUI();
        requestCanvasRender();
      }
    });

    // Drawer & Panel toggles (auto-collapse opposite side on narrow mobile viewports to prevent overlap)
    const isNarrowMobile = () => window.innerWidth <= 768;
    $('#actions-toggle').addEventListener('click', () => {
      const drawer = $('#actions-drawer');
      const willOpen = !drawer.classList.contains('open');
      drawer.classList.toggle('open');
      if (willOpen && isNarrowMobile()) {
        $('#status-wrapper').classList.remove('open');
        $('#codetrace-wrapper').classList.remove('open');
      }
    });
    $('#status-toggle').addEventListener('click', () => {
      const wrap = $('#status-wrapper');
      const willOpen = !wrap.classList.contains('open');
      wrap.classList.toggle('open');
      if (willOpen && isNarrowMobile()) {
        $('#actions-drawer').classList.remove('open');
      }
    });
    $('#codetrace-toggle').addEventListener('click', () => {
      const wrap = $('#codetrace-wrapper');
      const willOpen = !wrap.classList.contains('open');
      wrap.classList.toggle('open');
      if (willOpen && isNarrowMobile()) {
        $('#actions-drawer').classList.remove('open');
      }
    });
    const syncMobilePanels = () => {
      if (!isNarrowMobile()) return;
      if ($('#actions-drawer').classList.contains('open')) {
        $('#status-wrapper').classList.remove('open');
        $('#codetrace-wrapper').classList.remove('open');
      }
    };
    syncMobilePanels();
    window.addEventListener('resize', syncMobilePanels);

    // Action sub-bars (exclusive accordion)
    $$('.action-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.action-item');
        const wasOpen = item.classList.contains('expanded');
        $$('.action-item').forEach((it) => it.classList.remove('expanded'));
        if (!wasOpen) {
          item.classList.add('expanded');
          const inp = item.querySelector('input');
          if (inp) inp.focus();
        }
      });
    });

    // Raw File Import (.txt / .csv)
    $('#btn-import-file').addEventListener('click', () => {
      dom.rawFileInput.click();
    });
    dom.rawFileInput.addEventListener('change', handleRawFileImport);

    // Create presets
    $('#btn-create-empty').addEventListener('click', () => {
      buildFromArray([], 'Đã xóa toàn bộ cây (cây rỗng).', 'Cleared the tree (empty).');
    });
    $('#btn-create-random').addEventListener('click', () => {
      const count = 8 + Math.floor(Math.random() * 5);
      const set = new Set();
      while (set.size < count) {
        set.add(1 + Math.floor(Math.random() * 99));
      }
      const arr = Array.from(set);
      buildFromArray(arr, `Đã tạo cây ngẫu nhiên (${arr.length} nút).`, `Created random tree (${arr.length} nodes).`);
    });
    $('#btn-create-balanced').addEventListener('click', () => {
      const arr = [50, 25, 75, 12, 37, 62, 87, 6, 18, 31, 43];
      buildFromArray(arr, 'Đã tạo cây mẫu cân bằng.', 'Created balanced sample tree.');
    });
    $('#btn-create-skewed').addEventListener('click', () => {
      const arr = [10, 20, 30, 40, 50, 60];
      buildFromArray(
        arr,
        mode === 'avl'
          ? 'Đã chèn dãy tăng dần [10..60] (AVL tự cân bằng).'
          : 'Đã tạo cây lệch phải [10..60].',
        mode === 'avl'
          ? 'Inserted sorted [10..60] (auto-balanced by AVL).'
          : 'Created right-skewed tree [10..60].'
      );
    });
    const doCreateCustom = () => {
      const arr = parseNumberList($('#input-create-custom').value);
      if (!arr.length) return toast(I18N[lang].invalidInput);
      buildFromArray(arr, `Đã tạo cây từ danh sách (${arr.length} số).`, `Created tree from list (${arr.length} numbers).`);
    };
    $('#btn-create-custom').addEventListener('click', doCreateCustom);
    $('#input-create-custom').addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreateCustom(); });

    // Search
    const doSearch = () => {
      const v = Number($('#input-search').value);
      if ($('#input-search').value === '' || !Number.isInteger(v)) return toast(I18N[lang].invalidInput);
      runSearch(v);
    };
    $('#btn-search-go').addEventListener('click', doSearch);
    $('#input-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
    $('#btn-search-min').addEventListener('click', () => runMinMax(true));
    $('#btn-search-max').addEventListener('click', () => runMinMax(false));

    // Insert
    const doInsert = () => {
      const arr = parseNumberList($('#input-insert').value);
      if (!arr.length) return toast(I18N[lang].invalidInput);
      runInsertValues(arr);
      $('#input-insert').value = '';
    };
    $('#btn-insert-go').addEventListener('click', doInsert);
    $('#input-insert').addEventListener('keydown', (e) => { if (e.key === 'Enter') doInsert(); });

    // Remove
    const doRemove = () => {
      const v = Number($('#input-remove').value);
      if ($('#input-remove').value === '' || !Number.isInteger(v)) return toast(I18N[lang].invalidInput);
      runRemove(v);
      $('#input-remove').value = '';
    };
    $('#btn-remove-go').addEventListener('click', doRemove);
    $('#input-remove').addEventListener('keydown', (e) => { if (e.key === 'Enter') doRemove(); });

    // Pred / Succ
    const doPredSucc = (isPred) => {
      const v = Number($('#input-predsucc').value);
      if ($('#input-predsucc').value === '' || !Number.isInteger(v)) return toast(I18N[lang].invalidInput);
      runPredSucc(v, isPred);
    };
    $('#btn-pred-go').addEventListener('click', () => doPredSucc(true));
    $('#btn-succ-go').addEventListener('click', () => doPredSucc(false));

    // Traverse
    $('#btn-trav-in').addEventListener('click', () => runTraverse('inorder'));
    $('#btn-trav-pre').addEventListener('click', () => runTraverse('preorder'));
    $('#btn-trav-post').addEventListener('click', () => runTraverse('postorder'));
    $('#btn-trav-level').addEventListener('click', () => runTraverse('levelorder'));

    // Playback controls
    dom.speedSlider.addEventListener('input', () => {
      speed = Number(dom.speedSlider.value);
      dom.speedVal.textContent = `${speed.toFixed(2).replace(/\.00$/, '.0')}x`;
    });

    dom.pbPlay.addEventListener('click', () => {
      if (isPlaying) stopPlayback();
      else startPlayback();
    });
    $('#pb-first').addEventListener('click', () => {
      stopPlayback();
      if (isLargeTree()) {
        if (stream && stream.window.length) {
          stream.cursor = 0;
          renderLargeStepUI();
          requestCanvasRender();
        }
      } else {
        renderSnapshot(0);
      }
    });
    $('#pb-prev').addEventListener('click', () => {
      stopPlayback();
      if (isLargeTree()) {
        stepBackwardLargeStream();
      } else if (currentStep > 0) {
        renderSnapshot(currentStep - 1);
      }
    });
    $('#pb-next').addEventListener('click', () => {
      stopPlayback();
      if (isLargeTree()) {
        advanceLargeStream();
      } else if (currentStep < snapshots.length - 1) {
        renderSnapshot(currentStep + 1);
      }
    });
    $('#pb-last').addEventListener('click', () => {
      stopPlayback();
      if (isLargeTree()) {
        fastForwardLargeStream();
      } else {
        renderSnapshot(snapshots.length - 1);
      }
    });

    dom.timelineSlider.addEventListener('input', () => {
      stopPlayback();
      const idx = Number(dom.timelineSlider.value);
      if (isLargeTree()) {
        if (stream && idx >= 0 && idx < stream.window.length) {
          stream.cursor = idx;
          renderLargeStepUI();
          requestCanvasRender();
        }
      } else {
        renderSnapshot(idx);
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (isPlaying) stopPlayback();
        else startPlayback();
      } else if (e.code === 'ArrowLeft') {
        stopPlayback();
        if (isLargeTree()) stepBackwardLargeStream();
        else if (currentStep > 0) renderSnapshot(currentStep - 1);
      } else if (e.code === 'ArrowRight') {
        stopPlayback();
        if (isLargeTree()) advanceLargeStream();
        else if (currentStep < snapshots.length - 1) renderSnapshot(currentStep + 1);
      }
    });
  }

  // -------------------- INIT --------------------
  function init() {
    // Canvas cần font pixel đã tải xong mới vẽ đúng chữ
    if (document.fonts) document.fonts.ready.then(() => { if (isLargeTree()) requestCanvasRender(); });
    // Màn hình hẹp: bắt đầu với menu và mã giả đóng để không che cây
    if (window.innerWidth <= 768) {
      $('#actions-drawer').classList.remove('open');
      $('#codetrace-wrapper').classList.remove('open');
    }
    initPanZoom();
    bindEvents();
    applyLanguage();
    buildFromArray(
      [15, 6, 23, 4, 7, 71, 5, 50],
      'Sẵn sàng. Đã tải cây BST mẫu [15, 6, 23, 4, 7, 71, 5, 50].',
      'Ready. Loaded sample BST [15, 6, 23, 4, 7, 71, 5, 50].'
    );
  }

  document.addEventListener('DOMContentLoaded', init);
})();

/* =========================================================
   TreeLab Extension Module
   - 4 cấu trúc cây: BST, AVL, Đỏ-Đen (RBT), Splay
   - Sinh dữ liệu tất định Mulberry32 (.txt)
   - Bộ kiểm thử tự động 8 ca (so khớp với Oracle Set)
   - Thực nghiệm 9 mức n x 5 lần chạy (không treo UI) + Đồ thị & CSV
   ========================================================= */

(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // Hàm tạm nghỉ 0ms để trình duyệt kịp cập nhật giao diện, tránh bị đơ khi chạy n = 20000
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // -------------------- 1. BỘ SINH SỐ NGẪU NHIÊN MULBERRY32 --------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateDataset(n, dist, seed = 20260707) {
    const rng = mulberry32(seed);
    const arr = new Array(n);
    for (let i = 0; i < n; i++) arr[i] = i + 1;

    if (dist === 'sorted') return arr;
    if (dist === 'reverse') return arr.reverse();
    if (dist === 'nearly_sorted') {
      const swaps = Math.max(1, Math.floor(n * 0.05));
      for (let s = 0; s < swaps; s++) {
        const i = Math.floor(rng() * n);
        const j = Math.floor(rng() * n);
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    }

    // Trộn ngẫu nhiên Fisher-Yates
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // -------------------- 2. CÀI ĐẶT 4 LOẠI CÂY & ĐO PHÉP TOÁN --------------------
  class InstrumentedTree {
    constructor(type) {
      this.type = type; // 'bst' | 'avl' | 'rbt' | 'splay'
      this.root = null;
      this.size = 0;
      this.metrics = { comparisons: 0, assignments: 0, rotations: 0 };
    }

    createNode(val, color = 'RED') {
      return { val, left: null, right: null, parent: null, height: 1, color };
    }

    updateHeight(n) {
      const lh = n.left ? n.left.height : 0;
      const rh = n.right ? n.right.height : 0;
      n.height = 1 + (lh > rh ? lh : rh);
    }

    getBalance(n) {
      return (n.left ? n.left.height : 0) - (n.right ? n.right.height : 0);
    }

    rotateRight(y) {
      this.metrics.rotations++;
      const x = y.left;
      const T2 = x.right;
      const p = y.parent;

      x.right = y;
      y.parent = x;
      y.left = T2;
      if (T2) T2.parent = y;
      x.parent = p;

      if (!p) this.root = x;
      else if (p.left === y) p.left = x;
      else p.right = x;

      this.metrics.assignments += 4;
      if (this.type === 'avl') {
        this.updateHeight(y);
        this.updateHeight(x);
      }
      return x;
    }

    rotateLeft(x) {
      this.metrics.rotations++;
      const y = x.right;
      const T2 = y.left;
      const p = x.parent;

      y.left = x;
      x.parent = y;
      x.right = T2;
      if (T2) T2.parent = x;
      y.parent = p;

      if (!p) this.root = y;
      else if (p.left === x) p.left = y;
      else p.right = y;

      this.metrics.assignments += 4;
      if (this.type === 'avl') {
        this.updateHeight(x);
        this.updateHeight(y);
      }
      return y;
    }

    transplant(u, v) {
      if (!u.parent) this.root = v;
      else if (u === u.parent.left) u.parent.left = v;
      else u.parent.right = v;
      if (v) v.parent = u.parent;
      this.metrics.assignments += 2;
    }

    // Đưa nút x lên làm gốc (Splay: Zig, Zig-Zig, Zig-Zag)
    splay(x) {
      while (x && x.parent) {
        const p = x.parent;
        const g = p.parent;
        if (!g) {
          if (x === p.left) this.rotateRight(p);
          else this.rotateLeft(p);
        } else if (x === p.left && p === g.left) {
          this.rotateRight(g);
          this.rotateRight(p);
        } else if (x === p.right && p === g.right) {
          this.rotateLeft(g);
          this.rotateLeft(p);
        } else if (x === p.right && p === g.left) {
          this.rotateLeft(p);
          this.rotateRight(g);
        } else {
          this.rotateRight(p);
          this.rotateLeft(g);
        }
      }
      this.root = x;
    }

    // Cân bằng lại màu Đỏ-Đen sau khi chèn
    rbtInsertFixup(z) {
      while (z.parent && z.parent.color === 'RED') {
        const p = z.parent;
        const gp = p.parent;
        if (!gp) break;

        if (p === gp.left) {
          const y = gp.right;
          if (y && y.color === 'RED') {
            p.color = 'BLACK';
            y.color = 'BLACK';
            gp.color = 'RED';
            this.metrics.assignments += 3;
            z = gp;
          } else {
            if (z === p.right) {
              z = p;
              this.rotateLeft(z);
            }
            z.parent.color = 'BLACK';
            z.parent.parent.color = 'RED';
            this.metrics.assignments += 2;
            this.rotateRight(z.parent.parent);
          }
        } else {
          const y = gp.left;
          if (y && y.color === 'RED') {
            p.color = 'BLACK';
            y.color = 'BLACK';
            gp.color = 'RED';
            this.metrics.assignments += 3;
            z = gp;
          } else {
            if (z === p.left) {
              z = p;
              this.rotateRight(z);
            }
            z.parent.color = 'BLACK';
            z.parent.parent.color = 'RED';
            this.metrics.assignments += 2;
            this.rotateLeft(z.parent.parent);
          }
        }
      }
      if (this.root) this.root.color = 'BLACK';
    }

    // Cân bằng lại màu Đỏ-Đen sau khi xóa
    rbtDeleteFixup(x, xParent) {
      while (x !== this.root && (!x || x.color === 'BLACK')) {
        if (!xParent) break;
        if (x === xParent.left) {
          let w = xParent.right;
          if (!w) break;
          if (w.color === 'RED') {
            w.color = 'BLACK';
            xParent.color = 'RED';
            this.rotateLeft(xParent);
            w = xParent.right;
            if (!w) break;
          }
          const leftBlack = !w.left || w.left.color === 'BLACK';
          const rightBlack = !w.right || w.right.color === 'BLACK';
          if (leftBlack && rightBlack) {
            w.color = 'RED';
            x = xParent;
            xParent = x.parent;
          } else {
            if (rightBlack) {
              if (w.left) w.left.color = 'BLACK';
              w.color = 'RED';
              this.rotateRight(w);
              w = xParent.right;
            }
            if (w) {
              w.color = xParent.color;
              xParent.color = 'BLACK';
              if (w.right) w.right.color = 'BLACK';
              this.rotateLeft(xParent);
            }
            x = this.root;
            xParent = null;
          }
        } else {
          let w = xParent.left;
          if (!w) break;
          if (w.color === 'RED') {
            w.color = 'BLACK';
            xParent.color = 'RED';
            this.rotateRight(xParent);
            w = xParent.left;
            if (!w) break;
          }
          const leftBlack = !w.left || w.left.color === 'BLACK';
          const rightBlack = !w.right || w.right.color === 'BLACK';
          if (leftBlack && rightBlack) {
            w.color = 'RED';
            x = xParent;
            xParent = x.parent;
          } else {
            if (leftBlack) {
              if (w.right) w.right.color = 'BLACK';
              w.color = 'RED';
              this.rotateLeft(w);
              w = xParent.left;
            }
            if (w) {
              w.color = xParent.color;
              xParent.color = 'BLACK';
              if (w.left) w.left.color = 'BLACK';
              this.rotateRight(xParent);
            }
            x = this.root;
            xParent = null;
          }
        }
      }
      if (x) x.color = 'BLACK';
    }

    insert(val) {
      if (!this.root) {
        this.root = this.createNode(val, 'BLACK');
        this.size = 1;
        this.metrics.assignments++;
        return true;
      }

      let curr = this.root;
      let added = null;
      while (curr) {
        this.metrics.comparisons++;
        if (val === curr.val) {
          if (this.type === 'splay') this.splay(curr);
          return false;
        }
        if (val < curr.val) {
          if (!curr.left) {
            added = this.createNode(val, 'RED');
            added.parent = curr;
            curr.left = added;
            this.metrics.assignments += 2;
            this.size++;
            break;
          }
          curr = curr.left;
        } else {
          if (!curr.right) {
            added = this.createNode(val, 'RED');
            added.parent = curr;
            curr.right = added;
            this.metrics.assignments += 2;
            this.size++;
            break;
          }
          curr = curr.right;
        }
      }

      if (this.type === 'rbt') {
        this.rbtInsertFixup(added);
        return true;
      }
      if (this.type === 'splay') {
        this.splay(added);
        return true;
      }

      // Cập nhật chiều cao và cân bằng AVL (nếu chọn AVL)
      let anc = added.parent;
      while (anc) {
        const oldH = anc.height;
        this.updateHeight(anc);
        this.metrics.assignments++;
        if (this.type === 'avl') {
          const bf = this.getBalance(anc);
          if (bf > 1) {
            if (this.getBalance(anc.left) < 0) this.rotateLeft(anc.left);
            this.rotateRight(anc);
            break;
          } else if (bf < -1) {
            if (this.getBalance(anc.right) > 0) this.rotateRight(anc.right);
            this.rotateLeft(anc);
            break;
          }
        }
        if (anc.height === oldH) break;
        anc = anc.parent;
      }
      return true;
    }

    search(val) {
      let curr = this.root;
      let last = null;
      while (curr) {
        last = curr;
        this.metrics.comparisons++;
        if (val === curr.val) {
          if (this.type === 'splay') this.splay(curr);
          return true;
        }
        curr = val < curr.val ? curr.left : curr.right;
      }
      if (this.type === 'splay' && last) this.splay(last);
      return false;
    }

    remove(val) {
      if (!this.root) return false;

      if (this.type === 'splay') {
        let curr = this.root;
        let last = null;
        while (curr) {
          last = curr;
          this.metrics.comparisons++;
          if (val === curr.val) break;
          curr = val < curr.val ? curr.left : curr.right;
        }
        if (last) this.splay(last);
        if (!this.root || this.root.val !== val) return false;

        const leftSub = this.root.left;
        const rightSub = this.root.right;
        this.size--;
        if (!leftSub) {
          this.root = rightSub;
          if (rightSub) rightSub.parent = null;
        } else {
          leftSub.parent = null;
          this.root = leftSub;
          let maxLeft = leftSub;
          while (maxLeft.right) maxLeft = maxLeft.right;
          this.splay(maxLeft);
          maxLeft.right = rightSub;
          if (rightSub) rightSub.parent = maxLeft;
          this.root = maxLeft;
        }
        return true;
      }

      let curr = this.root;
      while (curr && curr.val !== val) {
        this.metrics.comparisons++;
        curr = val < curr.val ? curr.left : curr.right;
      }
      if (!curr) return false;

      let y = curr;
      let yOrigColor = y.color;
      let x = null;
      let xParent = null;
      let heightStart = curr.parent;

      if (!curr.left) {
        x = curr.right;
        xParent = curr.parent;
        this.transplant(curr, curr.right);
      } else if (!curr.right) {
        x = curr.left;
        xParent = curr.parent;
        this.transplant(curr, curr.left);
      } else {
        y = curr.right;
        while (y.left) y = y.left;
        yOrigColor = y.color;
        x = y.right;
        if (y.parent === curr) {
          xParent = y;
          heightStart = y;
        } else {
          xParent = y.parent;
          heightStart = y.parent;
          this.transplant(y, y.right);
          y.right = curr.right;
          if (y.right) y.right.parent = y;
        }
        this.transplant(curr, y);
        y.left = curr.left;
        if (y.left) y.left.parent = y;
        y.color = curr.color;
      }
      this.size--;

      if (this.type === 'avl') {
        let anc = heightStart;
        while (anc) {
          this.updateHeight(anc);
          const bf = this.getBalance(anc);
          if (bf > 1) {
            if (this.getBalance(anc.left) < 0) this.rotateLeft(anc.left);
            anc = this.rotateRight(anc);
          } else if (bf < -1) {
            if (this.getBalance(anc.right) > 0) this.rotateRight(anc.right);
            anc = this.rotateLeft(anc);
          }
          anc = anc.parent;
        }
      } else if (this.type === 'rbt' && yOrigColor === 'BLACK') {
        this.rbtDeleteFixup(x, xParent);
      }
      return true;
    }

    // Duyệt Inorder không đệ quy (tránh tràn stack khi cây cao 20.000)
    inorder() {
      const res = [];
      const stack = [];
      let c = this.root;
      while (c || stack.length) {
        while (c) {
          stack.push(c);
          c = c.left;
        }
        c = stack.pop();
        res.push(c.val);
        c = c.right;
      }
      return res;
    }

    // Tính chiều cao cây không đệ quy
    height() {
      if (!this.root) return 0;
      let maxH = 0;
      const stack = [[this.root, 1]];
      while (stack.length) {
        const [node, h] = stack.pop();
        if (h > maxH) maxH = h;
        if (node.left) stack.push([node.left, h + 1]);
        if (node.right) stack.push([node.right, h + 1]);
      }
      return maxH;
    }

    // Kiểm tra bất biến cấu trúc của từng loại cây
    verifyInvariants() {
      const arr = this.inorder();
      if (arr.length !== this.size) return false;
      for (let i = 1; i < arr.length; i++) {
        if (arr[i - 1] >= arr[i]) return false;
      }
      if (!this.root) return true;

      if (this.type === 'avl') {
        let ok = true;
        const checkH = (n) => {
          if (!n) return 0;
          const lh = checkH(n.left);
          const rh = checkH(n.right);
          if (Math.abs(lh - rh) > 1 || n.height !== 1 + Math.max(lh, rh)) ok = false;
          return 1 + Math.max(lh, rh);
        };
        checkH(this.root);
        return ok;
      }

      if (this.type === 'rbt') {
        if (this.root.color !== 'BLACK') return false;
        let ok = true;
        const checkRB = (n) => {
          if (!n) return 1;
          if (n.color === 'RED') {
            if ((n.left && n.left.color === 'RED') || (n.right && n.right.color === 'RED')) {
              ok = false;
            }
          }
          const lbh = checkRB(n.left);
          const rbh = checkRB(n.right);
          if (lbh !== rbh) ok = false;
          return lbh + (n.color === 'BLACK' ? 1 : 0);
        };
        checkRB(this.root);
        return ok;
      }

      return true;
    }
  }

  // -------------------- 3. CHUYỂN TAB GIAO DIỆN --------------------
  let lastBenchData = null;

  function switchExtView(target) {
    $$('.ext-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.extView === target);
    });

    const vizContainer = $('#viz-container');
    const panelTest = $('#ext-panel-test');
    const panelBench = $('#ext-panel-bench');
    const modeSwitcher = $('.mode-switcher');
    const btnReset = $('#btn-reset-view');

    const isViz = target === 'viz';
    if (vizContainer) vizContainer.classList.toggle('hidden', !isViz);
    panelTest.classList.toggle('hidden', target !== 'test');
    panelBench.classList.toggle('hidden', target !== 'bench');

    if (modeSwitcher) modeSwitcher.classList.toggle('hidden', !isViz);
    if (btnReset) btnReset.classList.toggle('hidden', !isViz);

    if (isViz && typeof window.TreeLabResetView === 'function') {
      window.TreeLabResetView();
    }
    if (target === 'bench' && lastBenchData) {
      renderBenchmarkChart();
    }
  }

  // -------------------- 4. SINH BỘ TEST & KIỂM THỬ TỰ ĐỘNG --------------------
  function initTestAndGenerator() {
    const genNSelect = $('#ext-gen-n');
    const genNCustom = $('#ext-gen-n-custom');

    function resolveGeneratorSize() {
      if (genNSelect.value === 'custom') {
        const raw = Math.floor(Number(genNCustom.value));
        if (!Number.isFinite(raw) || raw < 1) {
          $('#ext-gen-preview').textContent = 'Vui lòng nhập kích thước n là số nguyên dương (>= 1).';
          genNCustom.focus();
          return null;
        }
        return raw;
      }
      return Number(genNSelect.value) || 1000;
    }

    genNSelect.addEventListener('change', () => {
      const isCustom = genNSelect.value === 'custom';
      genNCustom.classList.toggle('hidden', !isCustom);
      if (isCustom) genNCustom.focus();
    });

    $('#ext-btn-download-txt').addEventListener('click', () => {
      const seed = Number($('#ext-gen-seed').value) || 20260707;
      const n = resolveGeneratorSize();
      if (n === null) return;
      const dist = $('#ext-gen-dist').value;
      const data = generateDataset(n, dist, seed);

      const content = `${n}\n${data.join(' ')}\n`;
      const preview = data.slice(0, 30).join(' ') + (n > 30 ? ' ...' : '');
      $('#ext-gen-preview').textContent = `Dòng 1: ${n}\nDòng 2: ${preview}`;

      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `test_n${n}_${dist}_seed${seed}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    });

    $('#ext-btn-load-viz').addEventListener('click', () => {
      const seed = Number($('#ext-gen-seed').value) || 20260707;
      const rawN = resolveGeneratorSize();
      if (rawN === null) return;
      const n = Math.min(200, rawN);
      const dist = $('#ext-gen-dist').value;
      const data = generateDataset(n, dist, seed);

      switchExtView('viz');
      const customInp = $('#input-create-custom');
      const customBtn = $('#btn-create-custom');
      if (customInp && customBtn) {
        customInp.value = data.join(', ');
        customBtn.click();
      }
    });

    $('#ext-btn-run-tests').addEventListener('click', () => {
      const testCases = [
        { name: 'TC1: Cây rỗng & Xóa trên cây rỗng', ops: [['search', 10], ['remove', 10]] },
        { name: 'TC2: Một nút gốc duy nhất', ops: [['insert', 42], ['search', 42], ['remove', 42], ['search', 42]] },
        { name: 'TC3: Dãy tăng dần [1..50] (Xoay liên tiếp)', ops: Array.from({ length: 50 }, (_, i) => ['insert', i + 1]) },
        {
          name: 'TC4: Khóa trùng lặp & Xóa nút 2 con',
          ops: [
            ['insert', 50], ['insert', 30], ['insert', 70], ['insert', 30], ['insert', 20],
            ['insert', 40], ['insert', 60], ['insert', 80], ['remove', 50], ['remove', 30]
          ]
        }
      ];

      [101, 202, 303, 404].forEach((s, idx) => {
        const rng = mulberry32(20260707 + s);
        const ops = [];
        for (let step = 0; step < 1200; step++) {
          const r = rng();
          const val = 1 + Math.floor(rng() * 350);
          if (r < 0.50) ops.push(['insert', val]);
          else if (r < 0.78) ops.push(['search', val]);
          else ops.push(['remove', val]);
        }
        testCases.push({ name: `TC${idx + 5}: Ngẫu nhiên 1.200 thao tác (Oracle Set #${idx + 1})`, ops });
      });

      const types = ['bst', 'avl', 'rbt', 'splay'];
      const rows = [];
      let allPass = true;

      testCases.forEach((tc, idx) => {
        const oracle = new Set();
        const trees = {
          bst: new InstrumentedTree('bst'),
          avl: new InstrumentedTree('avl'),
          rbt: new InstrumentedTree('rbt'),
          splay: new InstrumentedTree('splay')
        };
        const okMap = { bst: true, avl: true, rbt: true, splay: true };

        for (const [op, val] of tc.ops) {
          if (op === 'insert') {
            oracle.add(val);
            for (const t of types) trees[t].insert(val);
          } else if (op === 'remove') {
            oracle.delete(val);
            for (const t of types) trees[t].remove(val);
          } else if (op === 'search') {
            const exp = oracle.has(val);
            for (const t of types) {
              if (trees[t].search(val) !== exp) okMap[t] = false;
            }
          }
        }

        const expectedSorted = Array.from(oracle).sort((a, b) => a - b);
        for (const t of types) {
          if (!trees[t].verifyInvariants()) okMap[t] = false;
          const actual = trees[t].inorder();
          if (actual.length !== expectedSorted.length) {
            okMap[t] = false;
          } else {
            for (let i = 0; i < actual.length; i++) {
              if (actual[i] !== expectedSorted[i]) {
                okMap[t] = false;
                break;
              }
            }
          }
        }

        const rowPass = types.every((t) => okMap[t]);
        if (!rowPass) allPass = false;

        const badge = (ok) =>
          ok ? '<span class="ext-badge-pass">PASS</span>' : '<span class="ext-badge-fail">FAIL</span>';

        rows.push(`
          <tr>
            <td>${idx + 1}</td>
            <td class="ext-cell-strong">${tc.name}</td>
            <td>${tc.ops.length}</td>
            <td>${badge(okMap.bst)}</td>
            <td>${badge(okMap.avl)}</td>
            <td>${badge(okMap.rbt)}</td>
            <td>${badge(okMap.splay)}</td>
            <td>${badge(rowPass)}</td>
          </tr>
        `);
      });

      $('#ext-test-body').innerHTML = rows.join('');
      const sumEl = $('#ext-test-summary');
      sumEl.className = `ext-summary ${allPass ? 'pass' : 'fail'}`;
      sumEl.textContent = allPass
        ? 'ĐẠT 100% (8/8 ca kiểm thử): Cả 4 cấu trúc BST, AVL, Đỏ-Đen và Splay đều khớp hoàn toàn với Oracle Set!'
        : 'CÓ LỖI: Một số ca kiểm thử chưa đạt.';
    });
  }

  // -------------------- 5. THỰC NGHIỆM & VẼ ĐỒ THỊ --------------------
  function meanAndStd(arr) {
    const n = arr.length;
    const mean = arr.reduce((s, v) => s + v, 0) / n;
    const variance = n > 1 ? arr.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
    return { mean, std: Math.sqrt(variance) };
  }

  function initBenchmark() {
    $('#ext-btn-run-bench').addEventListener('click', async () => {
      const trials = Number($('#ext-bench-trials').value) || 5;
      const sizes = [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000];
      const datasets = ['random', 'sorted'];
      const types = ['bst', 'avl', 'rbt', 'splay'];

      const btnRun = $('#ext-btn-run-bench');
      const btnCsv = $('#ext-btn-export-csv');
      const progText = $('#ext-bench-status');

      btnRun.disabled = true;
      btnCsv.disabled = true;

      const rawRows = [];
      const summary = { random: [], sorted: [] };
      const totalSteps = datasets.length * sizes.length * trials;
      let done = 0;

      for (const dist of datasets) {
        for (const n of sizes) {
          const bag = {
            bst: { h: [], t: [], ops: [] },
            avl: { h: [], t: [], ops: [] },
            rbt: { h: [], t: [], ops: [] },
            splay: { h: [], t: [], ops: [] }
          };

          for (let tr = 1; tr <= trials; tr++) {
            const keys = generateDataset(n, dist, 20260707 + tr * 97);
            const queries = generateDataset(n, 'random', 99991 + tr * 31);

            for (const tType of types) {
              const tree = new InstrumentedTree(tType);
              const t0 = performance.now();
              for (let i = 0; i < n; i++) tree.insert(keys[i]);
              for (let i = 0; i < n; i++) tree.search(queries[i]);
              const elapsed = performance.now() - t0;

              const h = tree.height();
              const totalOps = tree.metrics.comparisons + tree.metrics.assignments + tree.metrics.rotations;

              bag[tType].h.push(h);
              bag[tType].t.push(elapsed);
              bag[tType].ops.push(totalOps);

              rawRows.push({
                trial: tr,
                dataset: dist,
                n,
                tree: tType.toUpperCase(),
                height: h,
                time_ms: elapsed.toFixed(4),
                comparisons: tree.metrics.comparisons,
                assignments: tree.metrics.assignments,
                rotations: tree.metrics.rotations,
                total_ops: totalOps
              });

              // Nhường trình duyệt nghỉ 0ms sau mỗi cây lớn để tuyệt đối không bị treo UI
              if (n >= 5000) await sleep(0);
            }

            done++;
            progText.textContent = `Đang đo: ${Math.round((done / totalSteps) * 100)}% (${dist}, n=${n.toLocaleString('vi-VN')}, lần ${tr}/${trials})`;
            await sleep(0);
          }

          const row = { n };
          for (const tType of types) {
            row[tType] = {
              height: meanAndStd(bag[tType].h),
              time: meanAndStd(bag[tType].t),
              ops: meanAndStd(bag[tType].ops)
            };
          }
          summary[dist].push(row);
        }
      }

      lastBenchData = { rawRows, summary };
      renderBenchmarkTable();
      renderBenchmarkChart();

      btnRun.disabled = false;
      btnCsv.disabled = false;
      progText.textContent = `Hoàn tất 100% (${rawRows.length} lượt đo đạc). Có thể bấm "Xuất số liệu thô (.CSV)" để vẽ đồ thị PNG.`;
    });

    $('#ext-btn-export-csv').addEventListener('click', () => {
      if (!lastBenchData) return;
      const header = 'trial,dataset,n,tree,height,time_ms,comparisons,assignments,rotations,total_ops\n';
      const body = lastBenchData.rawRows
        .map((r) => `${r.trial},${r.dataset},${r.n},${r.tree},${r.height},${r.time_ms},${r.comparisons},${r.assignments},${r.rotations},${r.total_ops}`)
        .join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'treelab_so_lieu_thuc_nghiem.csv';
      a.click();
      URL.revokeObjectURL(url);
    });

    ['#ext-chart-metric', '#ext-chart-dataset', '#ext-chart-scale', '#ext-chart-theory'].forEach((sel) => {
      $(sel).addEventListener('change', () => {
        if (lastBenchData) renderBenchmarkChart();
      });
    });

    window.addEventListener('resize', () => {
      if (!$('#ext-panel-bench').classList.contains('hidden') && lastBenchData) {
        renderBenchmarkChart();
      }
    });
  }

  function renderBenchmarkTable() {
    if (!lastBenchData) return;
    const fmt = (o) =>
      `h=${o.height.mean.toFixed(1)} | ${o.time.mean.toFixed(2)}±${o.time.std.toFixed(2)}ms | ${Math.round(o.ops.mean).toLocaleString('vi-VN')}`;

    const rows = [];
    for (const dist of ['random', 'sorted']) {
      const label = dist === 'random' ? 'Ngẫu nhiên' : 'Đã sắp xếp';
      for (const r of lastBenchData.summary[dist]) {
        rows.push(`
          <tr>
            <td class="ext-cell-strong">${label}</td>
            <td>${r.n.toLocaleString('vi-VN')}</td>
            <td>${fmt(r.bst)}</td>
            <td>${fmt(r.avl)}</td>
            <td>${fmt(r.rbt)}</td>
            <td>${fmt(r.splay)}</td>
            <td>${Math.floor(Math.log2(r.n))}</td>
          </tr>
        `);
      }
    }
    $('#ext-bench-body').innerHTML = rows.join('');
  }

  function renderBenchmarkChart() {
    if (!lastBenchData) return;
    const canvas = $('#ext-bench-canvas');
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(300, Math.round(rect.width * dpr));
    canvas.height = Math.max(240, Math.round(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width;
    const H = rect.height;
    ctx.clearRect(0, 0, W, H);

    const metric = $('#ext-chart-metric').value;
    const dist = $('#ext-chart-dataset').value;
    const scale = $('#ext-chart-scale').value;
    const showTheory = $('#ext-chart-theory').checked;

    const data = lastBenchData.summary[dist];
    if (!data || !data.length) return;

    const isCompactChart = W < 540;
    const pad = { top: isCompactChart ? 58 : 46, right: isCompactChart ? 16 : 30, bottom: 48, left: isCompactChart ? 56 : 74 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const seriesMeta = [
      { key: 'bst', label: 'BST thường', color: '#ff5f2e' },
      { key: 'avl', label: 'Cây AVL', color: '#00b5b1' },
      { key: 'rbt', label: 'Cây Đỏ-Đen (RBT)', color: '#2b1494' },
      { key: 'splay', label: 'Cây Splay', color: '#2036d6' }
    ];

    const transformY = (v) => (scale === 'log10' ? Math.log10(Math.max(0.01, v)) : v);

    const maxN = data[data.length - 1].n;
    const avlMax = data[data.length - 1].avl[metric].mean;
    const fBase = (n) => (metric === 'height' ? Math.log2(n) : n * Math.log2(n));
    const cFactor = avlMax / Math.max(1e-6, fBase(maxN));
    const theoryPts = data.map((d) => ({
      n: d.n,
      val: metric === 'height' ? Math.log2(d.n) : cFactor * fBase(d.n)
    }));

    let maxVal = 0;
    let minVal = scale === 'log10' ? Infinity : 0;

    for (const d of data) {
      for (const s of seriesMeta) {
        const ty = transformY(d[s.key][metric].mean);
        if (ty > maxVal) maxVal = ty;
        if (ty < minVal) minVal = ty;
      }
    }
    if (showTheory) {
      for (const tp of theoryPts) {
        const ty = transformY(tp.val);
        if (ty > maxVal) maxVal = ty;
        if (ty < minVal) minVal = ty;
      }
    }

    if (scale === 'linear') {
      minVal = 0;
      maxVal = maxVal * 1.12 || 10;
    } else {
      minVal = Math.floor(minVal * 10) / 10;
      maxVal = Math.ceil(maxVal * 10) / 10 + 0.2;
    }

    const xOf = (idx) => pad.left + (idx / Math.max(1, data.length - 1)) * plotW;
    const yOf = (val) => {
      const ty = transformY(val);
      return pad.top + plotH - ((ty - minVal) / Math.max(1e-6, maxVal - minVal)) * plotH;
    };

    ctx.strokeStyle = 'rgba(43, 20, 148, 0.22)';
    ctx.lineWidth = 1;
    ctx.font = '18px VT323, monospace';
    ctx.fillStyle = '#2b1494';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let t = 0; t <= 5; t++) {
      const ratio = t / 5;
      const yPos = pad.top + plotH - ratio * plotH;
      const tVal = minVal + ratio * (maxVal - minVal);
      ctx.beginPath();
      ctx.moveTo(pad.left, yPos);
      ctx.lineTo(pad.left + plotW, yPos);
      ctx.stroke();

      const lbl = scale === 'log10'
        ? `10^${tVal.toFixed(1)}`
        : (tVal >= 1000 ? Math.round(tVal).toLocaleString('vi-VN') : tVal.toFixed(1));
      ctx.fillText(lbl, pad.left - 8, yPos);
    }

    ctx.strokeStyle = '#2b1494';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    data.forEach((d, idx) => {
      ctx.fillText(d.n.toLocaleString('vi-VN'), xOf(idx), pad.top + plotH + 8);
    });
    ctx.font = '16px Tiny5, monospace';
    ctx.fillText('Kích thước đầu vào (n)', pad.left + plotW / 2, pad.top + plotH + 26);

    if (showTheory) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = '#f27ce8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      theoryPts.forEach((tp, idx) => {
        const x = xOf(idx);
        const y = yOf(tp.val);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    for (const s of seriesMeta) {
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      data.forEach((d, idx) => {
        const x = xOf(idx);
        const y = yOf(d[s.key][metric].mean);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      data.forEach((d, idx) => {
        const x = Math.round(xOf(idx)) - 5;
        const y = Math.round(yOf(d[s.key][metric].mean)) - 5;
        ctx.fillStyle = s.color;
        ctx.fillRect(x, y, 10, 10);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#2b1494';
        ctx.strokeRect(x, y, 10, 10);
      });
    }

    let legX = pad.left;
    let legY = 14;
    const maxLegX = W - pad.right;
    ctx.font = '18px VT323, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (const s of seriesMeta) {
      const itemW = ctx.measureText(s.label).width + 34;
      if (legX > pad.left && legX + itemW > maxLegX) {
        legX = pad.left;
        legY += 20;
      }
      ctx.fillStyle = s.color;
      ctx.fillRect(legX, legY - 6, 14, 12);
      ctx.strokeStyle = '#2b1494';
      ctx.lineWidth = 2;
      ctx.strokeRect(legX, legY - 6, 14, 12);
      ctx.fillStyle = '#2b1494';
      ctx.fillText(s.label, legX + 20, legY);
      legX += itemW;
    }

    if (showTheory) {
      const tLabel = metric === 'height' ? 'Lý thuyết log₂(n)' : 'Lý thuyết c·n·log₂(n)';
      const tW = ctx.measureText(tLabel).width + 28;
      if (legX > pad.left && legX + tW > maxLegX) {
        legX = pad.left;
        legY += 20;
      }
      ctx.strokeStyle = '#f27ce8';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(legX, legY);
      ctx.lineTo(legX + 18, legY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#2b1494';
      ctx.fillText(tLabel, legX + 23, legY);
    }
  }

  // -------------------- KHỞI TẠO --------------------
  document.addEventListener('DOMContentLoaded', () => {
    $$('.ext-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchExtView(btn.dataset.extView));
    });
    initTestAndGenerator();
    initBenchmark();
  });
})();