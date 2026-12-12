// Lưu file này thành: generate_tests.js
// Chạy bằng lệnh: node generate_tests.js

const fs = require('fs');
const path = require('path');

const SEED = 20260707;
const SIZES = [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000];
const REPEATS = 5;
const OUT_DIR = path.join(__dirname, 'tests');

// Bộ sinh số giả ngẫu nhiên Mulberry32 đảm bảo tái tạo 100%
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

function generateArray(n, type, rng) {
  const arr = new Array(n);
  if (type === 'sorted') {
    for (let i = 0; i < n; i++) arr[i] = i + 1;
  } else {
    for (let i = 0; i < n; i++) {
      arr[i] = Math.floor(rng() * (n * 10)) + 1;
    }
  }
  return arr;
}

function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const rng = mulberry32(SEED);
  let fileCount = 0;

  // 1. Tệp 00: Kiểm thử biên (Edge cases: trùng lặp, số âm, tăng/giảm)
  const edgeCases = [10, 5, 15, 5, 10, 20, -3, 0, 15, 7, 12, 1, 25, -3, 8];
  fs.writeFileSync(
    path.join(OUT_DIR, 'test_00_edge_cases.txt'),
    `${edgeCases.length}\n${edgeCases.join(' ')}\n`,
    'utf8'
  );
  fileCount++;

  // 2. 45 tệp quy mô thực nghiệm (9 kích thước × 5 lần lặp = 45 tệp)
  // Mỗi tệp chứa cả mảng Random và mảng Sorted tương ứng
  for (const n of SIZES) {
    for (let rep = 1; rep <= REPEATS; rep++) {
      const randomArr = generateArray(n, 'random', rng);
      const sortedArr = generateArray(n, 'sorted', rng);

      const fileName = `test_${String(fileCount).padStart(2, '0')}_n${n}_r${rep}.txt`;
      const content = [
        `# SEED=${SEED} | N=${n} | REPEAT=${rep}`,
        `${n}`,
        `RANDOM: ${randomArr.join(' ')}`,
        `SORTED: ${sortedArr.join(' ')}`
      ].join('\n');

      fs.writeFileSync(path.join(OUT_DIR, fileName), content + '\n', 'utf8');
      fileCount++;
    }
  }

  console.log(`Đã sinh thành công ${fileCount} tệp dữ liệu chuẩn (Seed: ${SEED}) tại: ${OUT_DIR}`);
}

main();