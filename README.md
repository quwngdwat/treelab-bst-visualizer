# TreeLab — Trực quan hóa và thực nghiệm cây tìm kiếm

Đây là đồ án môn Cấu trúc dữ liệu & Giải thuật của nhóm tụi mình: một trang web chạy thẳng trên trình duyệt (không cần mạng, không cần cài thư viện ngoài) để mô phỏng trực quan cây nhị phân tìm kiếm (BST, AVL), đồng thời chạy kiểm thử và đo hiệu năng thực tế giữa **BST**, **AVL**, **cây Đỏ-Đen (Red-Black)** và **cây Splay**.

Giao diện được làm theo kiểu hệ điều hành 8-bit cũ, dùng hai font cục bộ là `Tiny5` và `VT323` (trong thư mục `fonts/`) nên có hỗ trợ tiếng Việt đầy đủ.

---

## Ảnh chụp màn hình

**Trực quan hóa cây BST (chế độ SVG)**
![Trực quan hóa SVG](screenshots/01-visualizer-svg.png)

**Chế độ dữ liệu lớn 1.000 nút (Canvas 2D)**
![Chế độ dữ liệu lớn Canvas 2D](screenshots/02-visualizer-large-canvas.png)

**Bộ sinh dữ liệu Mulberry32 & Kiểm thử tự động (8/8 PASS)**
![Kiểm thử tự động 8/8](screenshots/03-test-suite.png)

**Thực nghiệm hiệu năng & Đồ thị so sánh**
![Thực nghiệm và đồ thị](screenshots/04-benchmark-chart.png)

---

## Cách chạy

Vì toàn bộ dự án chỉ dùng HTML, CSS và JavaScript thuần nên bạn chỉ cần mở thẳng tệp `index.html` bằng Chrome, Edge hoặc Firefox là dùng được ngay.

Ở thanh trên cùng có 3 tab chính:
1. **Trực quan hóa**: xem từng bước chạy thuật toán trên cây BST và AVL.
2. **Kiểm thử & Bộ test**: tạo tệp dữ liệu `.txt` theo seed và chạy 8 ca kiểm thử tự động.
3. **Thực nghiệm & Đồ thị**: đo thời gian chạy, chiều cao cây, số phép toán cơ bản của 4 loại cây và xuất file `.csv`.

---

## Chi tiết các phần trong ứng dụng

### 1. Trực quan hóa (BST và AVL)

Phần này tập trung vào hai cây hay học nhất là BST thường và cây cân bằng AVL (có đủ 4 trường hợp xoay `LL`, `RR`, `LR`, `RL`). Toàn bộ code cài đặt cây đều viết bằng vòng lặp (iterative) thay vì đệ quy để khi nạp dữ liệu lớn không bị lỗi tràn stack (`Maximum call stack size exceeded`).

Các thao tác hỗ trợ gồm:
- **Tạo cây**: cây rỗng, ngẫu nhiên, cân bằng, lệch một bên, nhập tay một dãy số, hoặc nạp từ tệp `.txt` / `.csv`.
- **Tìm kiếm**: tìm theo giá trị nhập vào, tìm `Min`, tìm `Max`.
- **Cập nhật & truy vấn**: chèn nút, xóa nút, tìm tiền nhiệm (predecessor), hậu nhiệm (successor).
- **Duyệt cây**: `Inorder`, `Preorder`, `Postorder` và `Level-order`.

Khi chạy một thao tác, bạn có thể tua từng bước bằng các nút Đầu / Lùi / Phát / Tiến / Cuối, kéo thanh timeline hoặc chỉnh tốc độ từ `0.25x` đến `3x`. Bên cạnh hình vẽ là bảng trạng thái hiện tại và đoạn mã giả (pseudocode) bôi sáng đúng dòng đang thực thi.

Về phần vẽ cây, tụi mình tách làm 2 chế độ:
- Cây nhỏ và vừa được vẽ bằng **SVG** để dễ nhìn hiệu ứng di chuyển của từng nút.
- Khi bật **Chế độ dữ liệu lớn**, ứng dụng chuyển sang **Canvas 2D** (có LOD và viewport culling để chỉ vẽ phần đang nằm trong khung nhìn), kèm thanh trượt **Cửa sổ 10 bước**, hỗ trợ cuộn chuột để phóng to/thu nhỏ và kéo thả để xem các nhánh.

### 2. Kiểm thử và bộ sinh dữ liệu

Tab này có hai chức năng chính để kiểm tra tính đúng của code trước khi đem đi đo hiệu năng:

- **Bộ sinh dữ liệu tất định (Mulberry32)**: dùng thuật toán PRNG Mulberry32 với `seed` mặc định là `20260707` để ai chạy lại cũng ra đúng cùng một bộ số. Bạn có thể chọn kích thước `n` có sẵn (`20`, `100`, `500`, `1.000`, `5.000`, `10.000`, `20.000`) hoặc chọn **Tự nhập...** ở cuối danh sách để gõ một số nguyên dương bất kỳ. Có 4 kiểu phân phối: `random`, `sorted`, `reverse` và `nearly_sorted`. Sau khi chọn xong, bạn có thể tải về tệp `.txt` (dòng 1 ghi `n`, dòng 2 ghi `n` số cách nhau bởi dấu cách) hoặc bấm **Nạp sang Trực quan hóa** để vẽ trực tiếp (cây lớn sẽ tự động chuyển sang chế độ Canvas 2D).
- **8 ca kiểm thử tự động**: chạy lần lượt cả 4 cây (`BST`, `AVL`, `Red-Black`, `Splay`) và đối chiếu kết quả với `Set` chuẩn của JavaScript (làm oracle), đồng thời gọi `verifyInvariants()` để kiểm tra lại tính chất cân bằng/màu sắc và kiểm tra mảng duyệt `inorder()`. 4 ca đầu kiểm tra các trường hợp biên (cây rỗng, cây 1 nút, chèn tăng dần `1..50` để ép xoay liên tiếp, khóa trùng và xóa nút 2 con). 4 ca sau chạy ngẫu nhiên mỗi ca `1.200` thao tác chèn, tìm, xóa xen kẽ.

### 3. Thực nghiệm và vẽ đồ thị

Phần này đo hiệu năng của 4 cây trên 9 mức kích thước: `100`, `250`, `500`, `1.000`, `2.500`, `5.000`, `10.000`, `15.000`, `20.000`, với hai loại dữ liệu là ngẫu nhiên (`random`) và đã sắp xếp tăng dần (`sorted`). Mặc định mỗi mức chạy lặp lại 5 lần để lấy giá trị trung bình và độ lệch chuẩn cho 3 chỉ số:
- Chiều cao cây
- Thời gian thực thi
- Số phép toán cơ bản (so sánh, gán con trỏ, xoay...)

Kết quả được vẽ trực tiếp lên đồ thị Canvas (chuyển được giữa thang tuyến tính và thang `log₁₀`, có tùy chọn vẽ chồng đường lý thuyết để đối chiếu độ phức tạp) và cho phép tải bảng số liệu về dưới dạng `.csv`.

### 4. Tiện ích giao diện

- Đổi giữa 5 bảng màu 8-bit: Cam, Tím nhạt, Xanh dương, Cyan, Trắng.
- Chuyển ngôn ngữ Tiếng Việt (`VI`) và Tiếng Anh (`EN`).
- Âm thanh 8-bit được tổng hợp trực tiếp qua **Web Audio API** trong `sfx.js` (sóng vuông, tam giác và nhiễu trắng, không cần file `.mp3`/`.wav`). Có thể bật/tắt nhanh bằng phím `M`.

---

## Cấu trúc thư mục

```text
visualizer-tree/
├── index.html                      # Khung giao diện chính (3 tab)
├── style.css                       # CSS layout, theme 8-bit và biến màu
├── app.js                          # Cài đặt 4 loại cây, trình mô phỏng, test và benchmark
├── sfx.js                          # Tổng hợp âm thanh 8-bit bằng Web Audio API
├── generate_tests.js               # Script Node.js sinh dữ liệu test từ seed 20260707
├── export_charts.html              # Trang phụ dùng để xuất hàng loạt ảnh đồ thị PNG từ file CSV
├── treelab_so_lieu_thuc_nghiem.csv # Số liệu thực nghiệm nhóm đã đo sẵn
├── fonts/                          # Font Tiny5 và VT323 (.woff2) + file bản quyền
├── tests/                          # 45 tệp bộ test theo 9 kích thước + test_small_sample.txt
├── charts/                         # 14 biểu đồ PNG đã xuất từ số liệu thực nghiệm
├── screenshots/                    # Ảnh chụp màn hình giao diện dùng cho README
└── LeetCode/                       # Ảnh chụp màn hình các bài nộp LeetCode của thành viên
```

---

## Cách tái tạo lại bộ test và ảnh đồ thị

### Tạo lại bộ test bằng Node.js

Nếu muốn chạy script sinh test từ terminal (cần cài sẵn Node.js):

```bash
node generate_tests.js
```

Script dùng `SEED = 20260707` và chạy qua 9 mức `SIZES = [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000]`. Trong thư mục `tests/` hiện tại đã lưu sẵn 45 tệp (mỗi mức gồm 3 tệp `random`, 1 tệp `sorted_asc`, 1 tệp `sorted_desc`) cùng tệp `test_small_sample.txt` để thử nhanh.

### Xuất lại 14 ảnh đồ thị PNG

1. Mở tệp `export_charts.html` bằng trình duyệt.
2. Chọn tệp `treelab_so_lieu_thuc_nghiem.csv` (hoặc file `.csv` mới bạn vừa xuất từ tab Thực nghiệm).
3. Bấm **Tải toàn bộ 14 ảnh PNG** để lưu lại các biểu đồ riêng cho từng cây (`BST`, `AVL`, `RBT`, `Splay`), biểu đồ so sánh chung (thời gian, số phép toán) và biểu đồ chiều cao.

---

## Nguồn tham khảo xây dựng web

Trong quá trình thiết kế giao diện và cách mô phỏng thuật toán trên web, tụi mình có tham khảo từ một số trang và mã nguồn mở sau:

- **VisuAlgo** (S. Halim): https://visualgo.net/en — tham khảo cách tổ chức luồng trực quan hóa từng bước, thanh tua tiến độ (playback) và phần hiển thị mã giả bôi sáng theo dòng đang chạy.
- **dsa-visualizer** (saifbinyusuf): https://github.com/saifbinyusuf/dsa-visualizer — tham khảo cách bố cục trình mô phỏng cấu trúc dữ liệu cây và xử lý tương tác trên trình duyệt.
- **retro8-ui** (regiszaum): https://github.com/regiszaum/retro8-ui/ — tham khảo phong cách giao diện 8-bit retro (khung cửa sổ, nút bấm viền cứng và phối màu).

