# Website Portfolio — Trịnh Quốc Kiên Media

Website chính thức cho dịch vụ **Nhiếp ảnh thương mại & Quay dựng phim** — **Trịnh Quốc Kiên Media**, viết bằng Node.js thuần (không phụ thuộc thư viện ngoài), tối ưu hiệu năng cao, hỗ trợ Light/Dark mode, Masonry Album không giới hạn ảnh, Video Cinema Player 4K và Trang Quản Trị Toàn Quyền (Super Admin).

## Thông tin kỹ thuật nổi bật
- **Không cần cài đặt thư viện phụ thuộc**: Chạy trực tiếp bằng `node server.js` trên Node.js `>= 18`.
- **Sẵn sàng Cloud**: Hỗ trợ biến môi trường `PORT`, `HOST=0.0.0.0`, `ADMIN_PASSCODE`, ổ đĩa lưu trữ bền vững `STORAGE_DIR` (Render Persistent Disk) / `RAILWAY_VOLUME_MOUNT_PATH` (Railway Volume), kèm điểm kiểm tra sức khoẻ `/healthz`.
- **Kho dữ liệu gốc**: Bao gồm sẵn 16 dự án (trong đó có album `test 2` 40 ảnh và `test 1` 237 ảnh gốc) trong `data/db.json` và `public/uploads/`.

## Triển khai nhanh từ GitHub lên Render.com hoặc Railway.app

### Bước 1: Đưa mã nguồn lên GitHub
- **Cách 1 (Khuyên dùng — giữ trọn bộ 277 ảnh gốc)**: Giải nén gói trọn bộ, mở bằng **GitHub Desktop** (hoặc `git push`) và chọn **Publish repository** lên tài khoản GitHub của bạn (nên để chế độ **Private** để bảo vệ dữ liệu ảnh).
- **Cách 2 (Kéo-thả trực tiếp trên web GitHub)**: Giải nén gói gọn và tải lên repository mới trên `github.com`, sau khi web chạy vào **Quản trị -> Điều phối sản phẩm -> Khôi phục tệp (.json)** để nạp tệp `trinh-quoc-kien-media-full-backup.json` kèm trọn bộ ảnh gốc.

### Bước 2: Triển khai lên mạng
- **Render.com**: Chọn **New -> Blueprint** (hoặc **Web Service**) -> kết nối repository GitHub vừa tạo -> đặt biến `ADMIN_PASSCODE` thành mật khẩu quản trị riêng của bạn -> bấm **Deploy**. (Khi muốn đăng thêm ảnh mới và lưu vĩnh viễn trên Render, nâng cấp lên gói Starter và gắn Disk vào `/var/data` với biến `STORAGE_DIR=/var/data`).
- **Railway.app**: Chọn **New Project -> Deploy from GitHub repo** -> gắn thêm **Volume** tại `/var/data` -> đặt biến `ADMIN_PASSCODE` và tạo Public Domain.

## Chạy thử cục bộ
```bash
npm start
```
Mặc định mở tại `http://localhost:3000` (trang quản trị mặc định dùng `ADMIN_PASSCODE` hoặc `media2026` nếu chưa đặt biến môi trường).
