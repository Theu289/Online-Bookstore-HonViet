# Kế hoạch bảo trì

Tài liệu này mô tả cách vận hành và bảo trì Hồn Việt sau khi triển khai. Chi tiết cấu hình xem thêm [OPERATIONS.md](OPERATIONS.md).

## 1. Quy trình phát hành và phiên bản

- Nhánh: `feature/*` → PR vào `develop` → PR vào `main`. Không push trực tiếp vào `main`.
- Mỗi PR cần CI xanh và ít nhất 1 người review trước khi merge.
- Phiên bản theo SemVer: `vMAJOR.MINOR.PATCH`.
  - PATCH: sửa lỗi, MINOR: thêm tính năng tương thích, MAJOR: thay đổi phá vỡ.
- Phát hành: merge `develop` vào `main`, cập nhật `CHANGELOG.md`, gắn tag `vX.Y.Z`, tạo GitHub Release. Workflow `deploy.yml` tự triển khai.

## 2. Giám sát

| Hạng mục                                 | Cách kiểm tra                                                         | Tần suất                                                     |
| ---------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| Web hoạt động                            | `GET /api/health` (có trong `deploy.yml` và `HEALTHCHECK` của Docker) | Mỗi lần deploy; theo dõi tự động 5 phút/lần bằng UptimeRobot |
| Log lỗi                                  | Log của nền tảng hosting                                              | Hằng ngày trong tuần đầu, sau đó hằng tuần                   |
| Dung lượng ổ đĩa `/data`                 | Bảng điều khiển hosting                                               | Hằng tuần                                                    |
| Đơn chờ xác nhận, giao dịch cần kiểm tra | Trang quản trị                                                        | Hằng ngày                                                    |

## 3. Sao lưu và khôi phục

- Dữ liệu cần sao lưu: `/data/bookstore.sqlite` và `/data/uploads`.
- Sao lưu SQLite đúng chuẩn (không chép file đang ghi):

  ```
  sqlite3 /data/bookstore.sqlite ".backup '/data/backup-$(date +%F).sqlite'"
  ```

- Lịch: mỗi tuần 1 lần và trước mỗi lần phát hành MAJOR/MINOR. Giữ 4 bản gần nhất, tải 1 bản về máy ngoài hosting.
- Khôi phục: dừng dịch vụ, thay `bookstore.sqlite` bằng bản sao lưu, khởi động lại, kiểm tra `/api/health` và đăng nhập quản trị.
- Kiểm tra khôi phục thử mỗi tháng 1 lần.

## 4. Cập nhật phụ thuộc và bảo mật

- Hằng tháng: chạy `npm outdated` và `npm audit`; cập nhật PATCH/MINOR qua PR riêng, CI phải xanh.
- Bật Dependabot cho npm và GitHub Actions.
- Lỗi bảo mật mức cao: vá trong 48 giờ, phát hành bản PATCH.
- Xoay vòng khi cần: `SEPAY_WEBHOOK_API_KEY`, mật khẩu SMTP, `GOOGLE_CLIENT_SECRET`. Không đưa bí mật vào Git; đặt trong biến môi trường của hosting.
- Giữ `COOKIE_SECURE=true`, HTTPS và `AUTH_ORIGIN` đúng tên miền công khai.

## 5. Xử lý sự cố và rollback

1. Phát hiện: health check thất bại hoặc có báo cáo lỗi.
2. Đánh giá: xem log, xác định do bản phát hành mới hay do dữ liệu/hạ tầng.
3. Rollback: triển khai lại tag ổn định trước đó (chạy lại workflow Deploy trên tag cũ hoặc redeploy bản trước trong bảng điều khiển hosting). Nếu lỗi do dữ liệu, khôi phục từ bản sao lưu gần nhất.
4. Sau sự cố: tạo issue ghi nguyên nhân, cách khắc phục, việc cần làm để không lặp lại; sửa lỗi qua nhánh `fix/*`.

## 6. Phân công

| Vai trò             | Trách nhiệm                                | Người phụ trách |
| ------------------- | ------------------------------------------ | --------------- |
| Quản lý phát hành   | Review, merge, gắn tag, cập nhật changelog | (điền tên)      |
| Vận hành            | Giám sát, sao lưu, xử lý sự cố             | (điền tên)      |
| Bảo mật & phụ thuộc | Audit, cập nhật phụ thuộc, xoay vòng khóa  | (điền tên)      |

## 7. Lịch bảo trì định kỳ

| Tần suất   | Công việc                                                                  |
| ---------- | -------------------------------------------------------------------------- |
| Hằng ngày  | Xem đơn chờ, giao dịch cần kiểm tra, trạng thái web                        |
| Hằng tuần  | Sao lưu, xem log, kiểm tra dung lượng                                      |
| Hằng tháng | `npm audit`/`npm outdated`, kiểm tra khôi phục, rà soát tài khoản quản trị |
| Mỗi quý    | Rà soát tài liệu, xem lại kế hoạch này                                     |
