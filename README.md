# TreeLab — BST, AVL, Red-Black & Splay Tree Visualizer

> Interactive binary search tree visualizer and benchmark in pure HTML, CSS and JavaScript (Vietnamese UI).

**Tác giả:** Quang Đạt,Minh Đạt,Minh Hiếu

Ứng dụng web tương tác thuần **HTML + CSS + JavaScript** phục vụ trình bày, trực quan hóa, kiểm thử tính đúng, đo đạc thực nghiệm và báo cáo học thuật cho **Đề 7: Cây nhị phân tìm kiếm và cây cân bằng**.

## 1. Cách chạy (Không cần cài đặt hay máy chủ)
1. Mở trực tiếp tệp `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox, Safari) qua giao thức `file://` hoặc Live Server.
2. Toàn bộ thuật toán, kiểm thử, vẽ đồ thị Canvas, xuất CSV/PNG và in báo cáo PDF đều chạy **100% offline trên trình duyệt**.

## 2. Cấu trúc sản phẩm (Gồm đúng 4 tệp)
- `index.html` — Giao diện chính gồm 5 phân hệ: **Trực quan hóa**, **Kiểm thử & Bộ test**, **Thực nghiệm & Đồ thị**, **Báo cáo chi tiết (8 mục)**, và **Slide trình bày**.
- `style.css` — Giao diện học thuật sáng rõ, hỗ trợ `@media print` để xuất báo cáo PDF.
- `app.js` — Toàn bộ mã nguồn JavaScript hợp nhất:
  - Cài đặt lặp (iterative) 4 cấu trúc cây: **BST thường**, **Cây AVL** (xoay `LL`, `RR`, `LR`, `RL`), **Cây Đỏ-Đen** (chuẩn CLRS với lính canh `NIL`), và **Cây Splay** (`Zig`, `Zig-Zig`, `Zig-Zag`).
  - Bộ sinh số giả ngẫu nhiên tất định **Mulberry32** (`seed = 20260707`) sinh dữ liệu `random`, `sorted`, `reverse`, `nearly_sorted`.
  - Bộ kiểm thử tính đúng (4 ca đáp án mẫu + 4 ca ngẫu nhiên 1.200 thao tác đối chiếu Oracle `Set` và kiểm tra toàn bộ bất biến).
  - Bộ đo thực nghiệm qua **9 mức kích thước** (`100` → `20.000`, 5 bộ dữ liệu/mức), kèm số liệu đo sẵn (360 lần chạy), vẽ đồ thị Canvas (thang tuyến tính/`log10`, đường lý thuyết `c·f(n)`, xuất PNG/CSV) và mô phỏng SVG từng bước.
- `README.md` — Tài liệu hướng dẫn chạy và mô tả cấu trúc tệp.

## 3. Định dạng tệp bộ test tải xuống
Mỗi tệp `.txt` xuất từ tab **Kiểm thử & Bộ test** có định dạng:
- Dòng 1: Số nguyên `n` (kích thước bộ test).
- Dòng 2: `n` số nguyên cách nhau bởi dấu cách.