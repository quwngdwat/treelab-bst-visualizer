# TreeLab — Trực quan hóa Cấu trúc dữ liệu Cây

Ứng dụng web trực quan hóa cấu trúc dữ liệu cây nhị phân tìm kiếm theo phong cách **8-bit Retro OS**, chạy hoàn toàn **100% offline** trên trình duyệt.

---

## Công nghệ sử dụng

- **HTML5 & CSS3:** Bố cục Flexbox responsive, hệ thống Design Tokens (`CSS Variables`), nền lưới retro và hỗ trợ đa giao diện màu.
- **Vanilla JavaScript (ES6+):** Thuần không dùng framework hay thư viện ngoài; cài đặt thuật toán theo hướng lặp (iterative) tránh tràn stack.
- **SVG & HTML5 Canvas (2D):**
  - **SVG** cho cây nhỏ/vừa với hiệu ứng chuyển trạng thái từng bước.
  - **Canvas** hiệu năng cao (LOD + Viewport Culling) cho dữ liệu lớn (hàng chục nghìn đến hàng triệu nút).
- **Web Audio API (`sfx.js`):** Tổng hợp âm thanh 8-bit trực tiếp bằng sóng vuông, tam giác và nhiễu (không cần tệp âm thanh rời).
- **Font cục bộ (`.woff2`):** **Tiny5** (tiêu đề, nút, nhãn điều khiển) và **VT323** (nội dung, mã giả, bảng số liệu), hỗ trợ đầy đủ tiếng Việt.

---

## Tính năng chính

### 1. Trực quan hóa cây (BST & AVL)
- Chuyển đổi trực tiếp giữa **BST** và **AVL** (tự động cân bằng với các phép xoay `LL`, `RR`, `LR`, `RL`).
- Các thao tác: **Tạo cây** (Rỗng, Ngẫu nhiên, Cân bằng, Lệch, nhập danh sách tùy chỉnh, nạp tệp `.txt`/`.csv`), **Tìm kiếm** (theo giá trị, Min, Max), **Chèn**, **Xóa**, **Tiền nhiệm / Hậu nhiệm**, và **Duyệt cây** (`Inorder`, `Preorder`, `Postorder`, `Level-order`).
- Điều khiển phát lại từng bước (Đầu, Lùi, Phát/Tạm dừng, Tiến, Cuối, thanh tốc độ `0.25x–3x`, thanh timeline).
- Theo dõi **Trạng thái thực thi** và **Mã giả (Pseudocode)** nổi bật dòng đang chạy.
- Hỗ trợ **Chế độ dữ liệu lớn** với thanh trượt **Cửa sổ 10 bước**, phóng to/thu nhỏ và kéo thả góc nhìn.

### 2. Kiểm thử & Bộ test
- **Bộ sinh dữ liệu tất định (Mulberry32):** Tạo và xuất tệp `.txt` theo seed, kích thước (`20` → `20.000`) và phân phối (`random`, `sorted`, `reverse`, `nearly_sorted`), hoặc nạp thẳng sang tab Trực quan hóa.
- **Kiểm thử tự động (8 ca test):** Đối chiếu kết quả duyệt, tìm kiếm, xóa và kiểm tra bất biến cấu trúc của cả 4 cây (**BST**, **AVL**, **Đỏ-Đen**, **Splay**) với `Set` chuẩn.

### 3. Thực nghiệm & Đồ thị
- Đo hiệu năng (**Chiều cao cây**, **Thời gian thực thi**, **Số phép toán cơ bản**) qua 9 mức kích thước trên dữ liệu Ngẫu nhiên và Đã sắp xếp.
- Vẽ đồ thị Canvas hỗ trợ thang tuyến tính / `log₁₀`, vẽ chồng đường lý thuyết và xuất bảng số liệu `.CSV`.

### 4. Giao diện & Tiện ích
- 5 giao diện màu 8-bit: **Cam**, **Tím nhạt**, **Xanh dương**, **Cyan**, **Trắng**.
- Chuyển đổi ngôn ngữ **Tiếng Việt (VI)** / **English (EN)** và bật/tắt **SFX** (phím tắt `M`).

---

## Hướng dẫn tái tạo bộ test & đồ thị (Phục vụ chấm bài)

### 1. Sinh bộ test (`tests/`)
Bộ dữ liệu kiểm thử được sinh tất định bằng thuật toán **Mulberry32** với seed cố định `20260707` qua script `generate_tests.js`:
```bash
node generate_tests.js
```
- **Kích thước (`n`):** 9 mức gồm `100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000`.
- **Số lượng:** Mỗi mức gồm 5 tệp (`random_1`, `random_2`, `random_3`, `sorted_asc_4`, `sorted_desc_5`), tổng cộng 45 tệp trong thư mục `tests/`.
- **Định dạng mỗi tệp `.txt`:**
  - Dòng 1: số nguyên `n` (số lượng khóa).
  - Dòng 2: `n` số nguyên dương cách nhau bởi dấu cách (` `).

### 2. Xuất đồ thị từ số liệu thô (`treelab_so_lieu_thuc_nghiem.csv`)
1. Mở tệp `export_charts.html` bằng trình duyệt.
2. Chọn tệp `treelab_so_lieu_thuc_nghiem.csv` (xuất từ tab Thực nghiệm của `index.html`).
3. Nhấn **Tải toàn bộ 14 ảnh PNG** để xuất lại toàn bộ đồ thị riêng cho từng cây (`BST`, `AVL`, `RBT`, `Splay`), đồ thị so sánh chung (thời gian, số phép toán) và đồ thị chiều cao.

### 3. Môi trường & Cấu hình thực nghiệm
- **Hệ điều hành:** Windows
- **Ngôn ngữ / Runtime:** Vanilla JavaScript (ES6+), chạy trực tiếp trên trình duyệt (hoặc Node.js cho `generate_tests.js`).
- **Trình duyệt & Phần cứng đo CSV:** *(Điền thông tin máy/trình duyệt thực tế khi đo, ví dụ: Chrome/Edge phiên bản ..., CPU ..., RAM ...)*
