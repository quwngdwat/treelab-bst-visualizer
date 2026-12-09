# TreeLab — BST, AVL, Red-Black & Splay Tree Visualizer

> Interactive binary search tree visualizer and benchmark in pure HTML, CSS and JavaScript (Vietnamese UI).


Ứng dụng web tương tác thuần **HTML + CSS + JavaScript** phục vụ trình bày, trực quan hóa, kiểm thử tính đúng, đo đạc thực nghiệm 

## 1. Cách chạy (Không cần cài đặt hay máy chủ)
1. Mở trực tiếp tệp `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox, Safari) qua giao thức `file://` hoặc Live Server.
2. Toàn bộ thuật toán, kiểm thử, vẽ đồ thị Canvas, xuất CSV/PNG và in báo cáo PDF đều chạy **100% offline trên trình duyệt**.

## 2. Cấu trúc sản phẩm
- `index.html` — Giao diện chính gồm 5 phân hệ: **Trực quan hóa**, **Kiểm thử & Bộ test**, **Thực nghiệm & Đồ thị**, **Báo cáo chi tiết (8 mục)**, và **Slide trình bày**.
- `style.css` — Giao diện **8-bit retro** (cam / vàng / tím than / cyan, viền dày, bóng đổ cứng, cửa sổ có thanh tiêu đề). Đổi màu chủ đạo ở khối `:root` và `body[data-theme=...]`.
- `sfx.js` — Hiệu ứng âm thanh 8-bit tự tổng hợp bằng WebAudio (không dùng file âm thanh). Bật/tắt bằng nút `SFX` hoặc phím `M`, lựa chọn được nhớ trong `localStorage`.
- `fonts/` — Font pixel **Tiny5** (tiêu đề, nút, số trong nút cây) và **VT323** (chữ nội dung, mã giả), đều hỗ trợ tiếng Việt, giấy phép SIL OFL. Nhúng sẵn nên vẫn chạy offline.
- `app.js` — Toàn bộ mã nguồn JavaScript hợp nhất:
  - Cài đặt lặp (iterative) 4 cấu trúc cây: **BST thường**, **Cây AVL** (xoay `LL`, `RR`, `LR`, `RL`), **Cây Đỏ-Đen** (chuẩn CLRS với lính canh `NIL`), và **Cây Splay** (`Zig`, `Zig-Zig`, `Zig-Zag`).
  - Bộ sinh số giả ngẫu nhiên tất định **Mulberry32** (`seed = 20260707`) sinh dữ liệu `random`, `sorted`, `reverse`, `nearly_sorted`.
  - Bộ kiểm thử tính đúng (4 ca đáp án mẫu + 4 ca ngẫu nhiên 1.200 thao tác đối chiếu Oracle `Set` và kiểm tra toàn bộ bất biến).
  - Bộ đo thực nghiệm qua **9 mức kích thước** (`100` → `20.000`, 5 bộ dữ liệu/mức), kèm số liệu đo sẵn (360 lần chạy), vẽ đồ thị Canvas (thang tuyến tính/`log10`, đường lý thuyết `c·f(n)`, xuất PNG/CSV) và mô phỏng SVG từng bước.
- `README.md` — Tài liệu hướng dẫn chạy và mô tả cấu trúc tệp.

Giữ nguyên thư mục `fonts/` cạnh `index.html` khi nộp hoặc chép đi nơi khác.

## Âm thanh (SFX)
| Sự kiện | Tiếng |
|---|---|
| Bấm nút | tick ngắn |
| Duyệt qua nút | nốt thang âm ngũ cung, càng đi sâu càng cao |
| Tìm thấy | 2 nốt "coin" |
| Chèn nút mới | 3 nốt đi lên |
| Mất cân bằng / nút bị xóa | sóng răng cưa tụt xuống |
| Xoay cây | tiếng "vèo" (nhiễu quét tần) |
| Chạy xong | 4 nốt kết thúc màn |
| Nhập sai | 2 nốt trầm |

## 3. Định dạng tệp bộ test tải xuống
Mỗi tệp `.txt` xuất từ tab **Kiểm thử & Bộ test** có định dạng:
- Dòng 1: Số nguyên `n` (kích thước bộ test).
- Dòng 2: `n` số nguyên cách nhau bởi dấu cách.
