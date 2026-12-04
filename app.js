/* =========================================================
   TreeLab — VisuAlgo Style BST & AVL Visualizer
   Supports Raw File Import (.txt / .csv) up to 1,000,000+ nodes
   Pure Vanilla JS (No external dependencies)
   ========================================================= */

(() => {
  'use strict';

  const LARGE_THRESHOLD = 150;
  const PREVIEW_MAX_DEPTH = 5;
  const TRAVERSAL_PREVIEW_LIMIT = 40;

  // -------------------- I18N DICTIONARY --------------------
  const I18N = {
    vi: {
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
      loadingFile: 'Đang đọc file và dựng cây...',
      loadingRebuild: 'Đang dựng lại cây...',
      readyStatus: 'Sẵn sàng. Chọn một thao tác ở menu bên trái hoặc nạp file .txt.',
      modeSwitched: (m) => `Đã chuyển sang chế độ ${m.toUpperCase()} và dựng lại cây hiện tại.`,
      invalidInput: 'Vui lòng nhập số nguyên hợp lệ.',
      emptyFileErr: 'File không chứa số nguyên hợp lệ nào!'
    },
    en: {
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
  let snapshots = [];
  let currentStep = 0;
  let isPlaying = false;
  let playTimer = null;
  let speed = 1.0;

  // Viewport Pan & Zoom
  const view = {
    x: 0,
    y: 70,
    scale: 1,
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
    viewport: $('#viewport-group'),
    edgesLayer: $('#edges-layer'),
    nodesLayer: $('#nodes-layer'),
    emptyHint: $('#empty-hint'),
    zoomIndicator: $('#zoom-indicator'),
    statsBanner: $('#stats-banner'),
    statsText: $('#stats-text'),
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

    // Backtrack heights & rebalance if AVL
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
          // After a single AVL insert rotation, subtree height is restored
          break;
        }
      }
      if (node.height === oldH) break;
    }
    return true;
  }

  // Iterative preorder key collection (no stack overflow on 1M nodes)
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

  // Clone tree for snapshot — automatically capped at PREVIEW_MAX_DEPTH in Large Mode
  function cloneTreeForSnapshot(startNode, maxDepth) {
    if (!startNode) return null;
    function cloneRec(n, depth) {
      if (!n) return null;
      const copy = {
        id: n.id,
        val: n.val,
        height: n.height,
        bf: getBF(n),
        left: null,
        right: null
      };
      if (depth < maxDepth) {
        copy.left = cloneRec(n.left, depth + 1);
        copy.right = cloneRec(n.right, depth + 1);
      }
      return copy;
    }
    return cloneRec(startNode, 1);
  }

  function isLargeTree() {
    return totalNodes > LARGE_THRESHOLD;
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
      dom.statsText.textContent = `${srcPart}${totalNodes.toLocaleString('vi-VN')} nút | Chiều cao: ${h}${timePart} | Đang xem trước ${PREVIEW_MAX_DEPTH} tầng đầu`;
    } else {
      dom.statsText.textContent = `${srcPart}${totalNodes.toLocaleString('en-US')} nodes | Height: ${h}${timePart} | Previewing top ${PREVIEW_MAX_DEPTH} levels`;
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

  // -------------------- SNAPSHOT RECORDING --------------------
  function makeSnap({
    nodeStates = {},
    edgeStates = {},
    status = { vi: '', en: '' },
    code = [],
    activeLine = -1,
    traversal = null
  } = {}) {
    const depthLimit = isLargeTree() ? PREVIEW_MAX_DEPTH : Infinity;
    return {
      tree: cloneTreeForSnapshot(root, depthLimit),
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
    snapshots = list.length
      ? list
      : [makeSnap({ status: { vi: I18N.vi.readyStatus, en: I18N.en.readyStatus } })];
    currentStep = 0;
    dom.timelineSlider.max = Math.max(0, snapshots.length - 1);
    updateStatsBanner();
    renderSnapshot(0);
    if (autoPlay && snapshots.length > 1) {
      startPlayback();
    }
  }

  // -------------------- ALGORITHMS (FULL & LARGE-DATA SAFE) --------------------
  function runSearch(val) {
    const t0 = performance.now();
    if (isLargeTree()) {
      const nodeStates = {};
      const edgeStates = {};
      let curr = root;
      let stepsCount = 0;
      let foundNode = null;
      while (curr) {
        stepsCount++;
        if (val === curr.val) {
          foundNode = curr;
          nodeStates[curr.id] = 'found';
          break;
        }
        nodeStates[curr.id] = 'visited';
        const next = val < curr.val ? curr.left : curr.right;
        if (next) edgeStates[`${curr.id}-${next.id}`] = 'edge-active';
        curr = next;
      }
      const ms = (performance.now() - t0).toFixed(3);
      loadSnapshots([
        makeSnap({
          nodeStates,
          edgeStates,
          code: CODE.search,
          activeLine: foundNode ? 1 : 0,
          status: foundNode
            ? {
                vi: `Tìm thấy ${val} sau ${stepsCount} bước so sánh (${ms} ms) trên cây ${totalNodes.toLocaleString('vi-VN')} nút!`,
                en: `Found ${val} in ${stepsCount} comparisons (${ms} ms) across ${totalNodes.toLocaleString('en-US')} nodes!`
              }
            : {
                vi: `Không tìm thấy ${val} sau ${stepsCount} bước so sánh (${ms} ms) trên cây ${totalNodes.toLocaleString('vi-VN')} nút.`,
                en: `${val} not found after ${stepsCount} comparisons (${ms} ms) across ${totalNodes.toLocaleString('en-US')} nodes.`
              }
        })
      ], false);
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
    if (!root) {
      loadSnapshots([makeSnap({
        code: CODE.minmax,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      })], false);
      return;
    }

    if (isLargeTree()) {
      const t0 = performance.now();
      const nodeStates = {};
      const edgeStates = {};
      let curr = root;
      let hops = 1;
      while (isMin ? curr.left : curr.right) {
        const next = isMin ? curr.left : curr.right;
        nodeStates[curr.id] = 'visited';
        edgeStates[`${curr.id}-${next.id}`] = 'edge-active';
        curr = next;
        hops++;
      }
      nodeStates[curr.id] = 'found';
      const ms = (performance.now() - t0).toFixed(3);
      loadSnapshots([makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.minmax,
        activeLine: 3,
        status: {
          vi: `${isMin ? 'Min' : 'Max'} = ${curr.val} (đi qua ${hops} nút, mất ${ms} ms).`,
          en: `${isMin ? 'Min' : 'Max'} = ${curr.val} (${hops} hops, ${ms} ms).`
        }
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
    if (isLargeTree() || values.length > 20) {
      const t0 = performance.now();
      let inserted = 0;
      for (let i = 0; i < values.length; i++) {
        if (silentInsertIterative(values[i])) inserted++;
      }
      const ms = (performance.now() - t0).toFixed(2);
      loadSnapshots([makeSnap({
        code: CODE.insert,
        activeLine: 0,
        status: {
          vi: `Đã chèn nhanh ${inserted.toLocaleString('vi-VN')} nút mới (tổng ${totalNodes.toLocaleString('vi-VN')} nút, ${ms} ms).`,
          en: `Fast-inserted ${inserted.toLocaleString('en-US')} new nodes (total ${totalNodes.toLocaleString('en-US')}, ${ms} ms).`
        }
      })], false);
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
    if (!root) {
      loadSnapshots([makeSnap({
        code: CODE.remove,
        activeLine: 0,
        status: { vi: `Cây rỗng, không thể xóa ${val}.`, en: `Tree is empty, cannot remove ${val}.` }
      })], false);
      return;
    }

    const large = isLargeTree();
    const t0 = performance.now();
    const steps = large ? null : [];
    const nodeStates = {};
    const edgeStates = {};

    const path = [];
    let curr = root;
    while (curr && curr.val !== val) {
      path.push(curr);
      if (steps) {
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
      }
      if (val < curr.val) {
        if (steps && curr.left) edgeStates[`${curr.id}-${curr.left.id}`] = 'edge-active';
        curr = curr.left;
      } else {
        if (steps && curr.right) edgeStates[`${curr.id}-${curr.right.id}`] = 'edge-active';
        curr = curr.right;
      }
    }

    if (!curr) {
      const ms = (performance.now() - t0).toFixed(3);
      const snap = makeSnap({
        nodeStates,
        edgeStates,
        code: CODE.remove,
        activeLine: 0,
        status: {
          vi: `Không tìm thấy giá trị ${val} để xóa${large ? ` (${ms} ms)` : ''}.`,
          en: `Value ${val} not found in the tree${large ? ` (${ms} ms)` : ''}.`
        }
      });
      if (steps) {
        steps.push(snap);
        loadSnapshots(steps);
      } else {
        loadSnapshots([snap], false);
      }
      return;
    }

    if (steps) {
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
    }

    const parent = path.length ? path[path.length - 1] : null;
    const isLeft = parent ? parent.left === curr : false;

    if (!curr.left && !curr.right) {
      attachSubtree(parent, isLeft, null);
      totalNodes--;
      if (steps) {
        steps.push(makeSnap({
          code: CODE.remove,
          activeLine: 1,
          status: {
            vi: `Nút ${val} là nút lá, xóa trực tiếp khỏi cây.`,
            en: `Node ${val} is a leaf, removed directly.`
          }
        }));
      }
    } else if (!curr.left || !curr.right) {
      const child = curr.left || curr.right;
      attachSubtree(parent, isLeft, child);
      totalNodes--;
      if (steps) {
        steps.push(makeSnap({
          nodeStates: { [child.id]: 'found' },
          code: CODE.remove,
          activeLine: 2,
          status: {
            vi: `Nút ${val} có 1 con (${child.val}), nối thẳng cha tới nút con này.`,
            en: `Node ${val} has 1 child (${child.val}), bypassing directly to child.`
          }
        }));
      }
    } else {
      path.push(curr);
      let succParent = curr;
      let succ = curr.right;
      while (succ.left) {
        path.push(succ);
        succParent = succ;
        succ = succ.left;
      }
      if (steps) {
        steps.push(makeSnap({
          nodeStates: { [curr.id]: 'danger', [succ.id]: 'found' },
          code: CODE.remove,
          activeLine: 3,
          status: {
            vi: `Nút ${val} có 2 con. Nút hậu nhiệm (Inorder Successor) là ${succ.val}.`,
            en: `Node ${val} has 2 children. Inorder Successor is ${succ.val}.`
          }
        }));
      }

      curr.val = succ.val;
      if (succParent === curr) curr.right = succ.right;
      else succParent.left = succ.right;
      totalNodes--;

      if (steps) {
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
    }

    for (let i = path.length - 1; i >= 0; i--) {
      updateHeight(path[i]);
    }
    if (mode === 'avl' && path.length) {
      rebalancePath(path, steps, CODE.remove, 4, 4);
    }

    if (large) {
      const ms = (performance.now() - t0).toFixed(3);
      loadSnapshots([makeSnap({
        code: CODE.remove,
        activeLine: 4,
        status: {
          vi: `Đã xóa nút ${val} khỏi cây (${ms} ms). Còn lại ${totalNodes.toLocaleString('vi-VN')} nút.`,
          en: `Removed node ${val} (${ms} ms). ${totalNodes.toLocaleString('en-US')} nodes remaining.`
        }
      })], false);
    } else {
      loadSnapshots(steps);
    }
  }

  function runPredSucc(val, isPred) {
    const codeArr = isPred ? CODE.pred : CODE.succ;

    if (!root) {
      loadSnapshots([makeSnap({
        code: codeArr,
        activeLine: 0,
        status: { vi: 'Cây đang rỗng.', en: 'Tree is empty.' }
      })], false);
      return;
    }

    if (isLargeTree()) {
      const t0 = performance.now();
      const nodeStates = {};
      let curr = root;
      let best = null;
      while (curr) {
        if (isPred) {
          if (val > curr.val) {
            best = curr;
            curr = curr.right;
          } else {
            curr = curr.left;
          }
        } else {
          if (val < curr.val) {
            best = curr;
            curr = curr.left;
          } else {
            curr = curr.right;
          }
        }
      }
      if (best) nodeStates[best.id] = 'found';
      const ms = (performance.now() - t0).toFixed(3);
      loadSnapshots([makeSnap({
        nodeStates,
        code: codeArr,
        activeLine: 4,
        status: best
          ? {
              vi: `${isPred ? 'Tiền nhiệm' : 'Hậu nhiệm'} của ${val} là ${best.val} (${ms} ms).`,
              en: `${isPred ? 'Predecessor' : 'Successor'} of ${val} is ${best.val} (${ms} ms).`
            }
          : {
              vi: `Không tồn tại ${isPred ? 'tiền nhiệm' : 'hậu nhiệm'} của ${val} (${ms} ms).`,
              en: `No ${isPred ? 'predecessor' : 'successor'} exists for ${val} (${ms} ms).`
            }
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

    // Iterative preview traversal for Large Mode (prevents stack overflow & DOM freeze)
    if (isLargeTree()) {
      const t0 = performance.now();
      const preview = [];
      if (type === 'inorder') {
        const st = [];
        let c = root;
        while ((c || st.length) && preview.length < TRAVERSAL_PREVIEW_LIMIT) {
          while (c) { st.push(c); c = c.left; }
          c = st.pop();
          preview.push(c.val);
          c = c.right;
        }
      } else if (type === 'preorder') {
        const st = [root];
        while (st.length && preview.length < TRAVERSAL_PREVIEW_LIMIT) {
          const n = st.pop();
          preview.push(n.val);
          if (n.right) st.push(n.right);
          if (n.left) st.push(n.left);
        }
      } else if (type === 'postorder') {
        const st = [];
        let c = root;
        let lastVisited = null;
        while ((c || st.length) && preview.length < TRAVERSAL_PREVIEW_LIMIT) {
          if (c) {
            st.push(c);
            c = c.left;
          } else {
            const peek = st[st.length - 1];
            if (peek.right && lastVisited !== peek.right) {
              c = peek.right;
            } else {
              preview.push(peek.val);
              lastVisited = st.pop();
            }
          }
        }
      } else {
        const q = [root];
        let head = 0;
        while (head < q.length && preview.length < TRAVERSAL_PREVIEW_LIMIT) {
          const n = q[head++];
          preview.push(n.val);
          if (n.left) q.push(n.left);
          if (n.right) q.push(n.right);
        }
      }
      preview.push('...');
      const ms = (performance.now() - t0).toFixed(2);
      loadSnapshots([makeSnap({
        code: codeArr,
        activeLine: -1,
        traversal: { label: `${label} (${TRAVERSAL_PREVIEW_LIMIT} đầu)`, values: preview },
        status: {
          vi: `Duyệt ${label} (trích ${TRAVERSAL_PREVIEW_LIMIT} phần tử đầu trên ${totalNodes.toLocaleString('vi-VN')} nút, ${ms} ms).`,
          en: `${label} preview (first ${TRAVERSAL_PREVIEW_LIMIT} of ${totalNodes.toLocaleString('en-US')} nodes, ${ms} ms).`
        }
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

  // -------------------- LAYOUT ENGINE (NON-OVERLAPPING) --------------------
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

  // -------------------- SVG RENDERER (SMOOTH TRANSITIONS) --------------------
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function renderSnapshot(idx) {
    const snap = snapshots[idx];
    if (!snap) return;

    currentStep = idx;
    dom.timelineSlider.value = idx;
    dom.stepCounter.textContent = `${snapshots.length > 1 ? idx + 1 : 0} / ${snapshots.length > 1 ? snapshots.length : 0}`;

    dom.statusText.textContent = snap.status[lang] || snap.status.vi || '';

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

        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('r', '21');

        const valText = document.createElementNS(SVG_NS, 'text');
        valText.setAttribute('class', 'node-val');

        const metaText = document.createElementNS(SVG_NS, 'text');
        metaText.setAttribute('class', 'node-meta');
        metaText.setAttribute('y', '34');

        g.appendChild(circle);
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
      // Auto-fit font size for large numbers (e.g., 1000000)
      if (valStr.length >= 7) valEl.style.fontSize = '9px';
      else if (valStr.length >= 5) valEl.style.fontSize = '11px';
      else valEl.style.fontSize = '13px';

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
    dom.pbPlay.innerHTML = isPlaying ? '&#10074;&#10074;' : '&#9654;';
  }

  function startPlayback() {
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
    const delay = Math.max(140, Math.round(750 / speed));
    playTimer = setTimeout(() => {
      if (currentStep < snapshots.length - 1) {
        renderSnapshot(currentStep + 1);
        scheduleNext();
      } else {
        stopPlayback();
      }
    }, delay);
  }

  function stopPlayback() {
    isPlaying = false;
    clearTimeout(playTimer);
    updatePlayIcon();
  }

  // -------------------- PAN & ZOOM --------------------
  function applyViewport() {
    dom.viewport.setAttribute('transform', `translate(${view.x}, ${view.y}) scale(${view.scale})`);
    dom.zoomIndicator.textContent = `${Math.round(view.scale * 100)}%`;
  }

  function resetView() {
    const rect = dom.svg.getBoundingClientRect();
    view.x = rect.width / 2;
    view.y = isLargeTree() ? 95 : 75;
    view.scale = 1;
    applyViewport();
  }

  function initPanZoom() {
    dom.svg.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.tree-node')) return;
      view.dragging = true;
      view.startX = e.clientX;
      view.startY = e.clientY;
      view.origX = view.x;
      view.origY = view.y;
      dom.svg.classList.add('dragging');
      dom.svg.setPointerCapture(e.pointerId);
    });

    dom.svg.addEventListener('pointermove', (e) => {
      if (!view.dragging) return;
      view.x = view.origX + (e.clientX - view.startX);
      view.y = view.origY + (e.clientY - view.startY);
      applyViewport();
    });

    dom.svg.addEventListener('pointerup', () => {
      view.dragging = false;
      dom.svg.classList.remove('dragging');
    });

    dom.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = dom.svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const newScale = Math.min(2.6, Math.max(0.35, view.scale * factor));
      const ratio = newScale / view.scale;

      view.x = mx - (mx - view.x) * ratio;
      view.y = my - (my - view.y) * ratio;
      view.scale = newScale;
      applyViewport();
    }, { passive: false });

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
    loadSnapshots([
      makeSnap({
        status: { vi: msgVi, en: msgEn }
      })
    ], false);
    resetView();
  }

  async function handleRawFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    setLoading(true, `${I18N[lang].loadingFile} (${file.name})`);

    // Yield a frame so loading overlay paints before heavy parsing/inserting
    setTimeout(async () => {
      try {
        const t0 = performance.now();
        const rawText = await file.text();
        const numbers = parseRawNumbers(rawText);

        if (numbers.length === 0) {
          setLoading(false);
          alert(I18N[lang].emptyFileErr);
          return;
        }

        root = null;
        totalNodes = 0;
        nextNodeId = 1;
        for (let i = 0; i < numbers.length; i++) {
          silentInsertIterative(numbers[i]);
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

        loadSnapshots([makeSnap({ status: { vi: msgVi, en: msgEn } })], false);
        resetView();
      } catch (err) {
        alert('Error: ' + err.message);
      } finally {
        setLoading(false);
        event.target.value = '';
      }
    }, 30);
  }

  function parseNumberList(raw) {
    return parseRawNumbers(raw);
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
    updateStatsBanner();
    if (snapshots.length) {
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
      });
    });

    // Language toggle
    dom.btnLang.addEventListener('click', () => {
      lang = lang === 'vi' ? 'en' : 'vi';
      applyLanguage();
    });

    // Reset view
    $('#btn-reset-view').addEventListener('click', resetView);

    // Drawer & Panel toggles
    $('#actions-toggle').addEventListener('click', () => {
      $('#actions-drawer').classList.toggle('open');
    });
    $('#status-toggle').addEventListener('click', () => {
      $('#status-wrapper').classList.toggle('open');
    });
    $('#codetrace-toggle').addEventListener('click', () => {
      $('#codetrace-wrapper').classList.toggle('open');
    });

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
      if (!arr.length) return alert(I18N[lang].invalidInput);
      buildFromArray(arr, `Đã tạo cây từ danh sách (${arr.length} số).`, `Created tree from list (${arr.length} numbers).`);
    };
    $('#btn-create-custom').addEventListener('click', doCreateCustom);
    $('#input-create-custom').addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreateCustom(); });

    // Search
    const doSearch = () => {
      const v = Number($('#input-search').value);
      if ($('#input-search').value === '' || !Number.isInteger(v)) return alert(I18N[lang].invalidInput);
      runSearch(v);
    };
    $('#btn-search-go').addEventListener('click', doSearch);
    $('#input-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
    $('#btn-search-min').addEventListener('click', () => runMinMax(true));
    $('#btn-search-max').addEventListener('click', () => runMinMax(false));

    // Insert
    const doInsert = () => {
      const arr = parseNumberList($('#input-insert').value);
      if (!arr.length) return alert(I18N[lang].invalidInput);
      runInsertValues(arr);
      $('#input-insert').value = '';
    };
    $('#btn-insert-go').addEventListener('click', doInsert);
    $('#input-insert').addEventListener('keydown', (e) => { if (e.key === 'Enter') doInsert(); });

    // Remove
    const doRemove = () => {
      const v = Number($('#input-remove').value);
      if ($('#input-remove').value === '' || !Number.isInteger(v)) return alert(I18N[lang].invalidInput);
      runRemove(v);
      $('#input-remove').value = '';
    };
    $('#btn-remove-go').addEventListener('click', doRemove);
    $('#input-remove').addEventListener('keydown', (e) => { if (e.key === 'Enter') doRemove(); });

    // Pred / Succ
    const doPredSucc = (isPred) => {
      const v = Number($('#input-predsucc').value);
      if ($('#input-predsucc').value === '' || !Number.isInteger(v)) return alert(I18N[lang].invalidInput);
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
      renderSnapshot(0);
    });
    $('#pb-prev').addEventListener('click', () => {
      stopPlayback();
      if (currentStep > 0) renderSnapshot(currentStep - 1);
    });
    $('#pb-next').addEventListener('click', () => {
      stopPlayback();
      if (currentStep < snapshots.length - 1) renderSnapshot(currentStep + 1);
    });
    $('#pb-last').addEventListener('click', () => {
      stopPlayback();
      renderSnapshot(snapshots.length - 1);
    });

    dom.timelineSlider.addEventListener('input', () => {
      stopPlayback();
      renderSnapshot(Number(dom.timelineSlider.value));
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
        if (currentStep > 0) renderSnapshot(currentStep - 1);
      } else if (e.code === 'ArrowRight') {
        stopPlayback();
        if (currentStep < snapshots.length - 1) renderSnapshot(currentStep + 1);
      }
    });
  }

  // -------------------- INIT --------------------
  function init() {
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