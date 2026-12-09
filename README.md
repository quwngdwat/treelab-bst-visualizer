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
