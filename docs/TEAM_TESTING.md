# Gửi dự án Hồn Việt và kiểm thử nhóm

## 1. Người gửi

Trong terminal VS Code, mở thư mục CNPM rồi chạy:

```powershell
npm run share:team
```

Lấy tệp `artifacts/HonViet-team-<thời gian>.zip`, tải lên thư mục Drive dùng chung hoặc gửi trực tiếp cho nhóm. Tệp bao gồm mã nguồn, dữ liệu sách khởi tạo, bìa sách, album, font và hướng dẫn này. Không cần gửi `node_modules` hay `dist`.

Gói không mang theo database đang chạy, tài khoản khách, đơn hàng, phiên đăng nhập, mật khẩu quản trị, `.env`, ảnh cá nhân và tệp tải lên trong `data/uploads`. Mỗi người sẽ có database mới. Các chỉnh sửa sách chỉ lưu trong database hiện tại và sách do admin thêm không nằm trong bộ seed.

## 2. Mỗi thành viên chạy trên máy riêng

1. Cài Node.js **24.x**, kèm npm, rồi mở lại VS Code.
2. Dùng **Extract All** để giải nén ZIP vào một thư mục riêng. Trong VS Code, chọn **File → Open Folder** và mở thư mục có `package.json` và `package-lock.json`. ZIP mới đặt hai tệp này ở ngay cấp đầu. Nếu dùng ZIP cũ có thư mục con `CNPM`, hãy mở thư mục con đó.
3. Trong terminal PowerShell chạy:

```powershell
node --version
npm ci
```

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Giữ terminal này chạy. Mở địa chỉ **Local** mà Vite in trong terminal, thường là `http://127.0.0.1:5173`. Cổng `3001` là API khi chạy chế độ dev; mở `/` ở cổng này có thể hiện `Cannot GET /`.

Web tự tạo thông tin quản trị trong `data/admin-bootstrap.txt` khi database chưa có admin. Mở tệp này trên máy mình để lấy email và mật khẩu, rồi đăng nhập tại trang đăng nhập chung. Truy cập `/admin` để vào khu vực quản trị; không có trang đăng nhập admin riêng. Không gửi tệp mật khẩu vào nhóm chat.

Nếu muốn tự đặt tài khoản quản trị, điền `ADMIN_EMAIL` và mật khẩu mạnh riêng vào `ADMIN_PASSWORD` trong `.env` **trước lần chạy đầu tiên**. Các biến này không đổi mật khẩu của tài khoản đã tồn tại. Backend tự khởi tạo `data/bookstore.sqlite` và nhập dữ liệu sách JSON; không cần MySQL hoặc cào lại ảnh.

Đăng ký tài khoản khách mới trên web để kiểm thử. Dùng một cửa sổ thường cho khách và một cửa sổ ẩn danh cho admin, tránh hai vai trò thay phiên đăng nhập trên cùng trình duyệt.

Muốn có doanh thu và đơn mẫu, mở terminal thứ hai trong thư mục dự án rồi chạy `npm run demo`. Lệnh có thể chạy lại mà không nhân đôi đơn mẫu. Các thay đổi trên máy từng người độc lập.

Để thử Quên mật khẩu gửi về Gmail, làm theo [hướng dẫn cấu hình Gmail](GMAIL_PASSWORD_RESET.md). Bản ZIP không chứa cấu hình email riêng của người gửi; mỗi máy cần thiết lập SMTP của mình hoặc cả nhóm dùng chung một máy chủ thử nghiệm.

## 3. Kiểm thử cùng một hệ thống qua Wi-Fi/LAN

Nếu cần một người đặt đơn và người khác thấy ngay trong admin, cả nhóm phải truy cập **cùng máy chủ**, thay vì mỗi người chạy database riêng.

Trên máy chủ thử nghiệm, dừng `npm run dev` bằng Ctrl+C. Chạy:

```powershell
npm run build
$env:HOST = '0.0.0.0'
npm start
```

Mở terminal khác, chạy `ipconfig`, xem địa chỉ IPv4 của Wi-Fi/Ethernet đang dùng, ví dụ `192.168.1.20`. Các thành viên cùng mạng truy cập `http://192.168.1.20:3001` và `/admin`. Cho phép Node.js qua Windows Firewall ở mạng Private nếu Windows hỏi. Máy chủ phải bật, không ngủ và giữ terminal chạy. Một số Wi-Fi khách chặn các thiết bị truy cập nhau.

Với cách này frontend và API đều phục vụ từ cổng 3001, không dùng cổng Vite 5173. `127.0.0.1` là máy của người đang mở trình duyệt, không phải địa chỉ để gửi cho người khác. Không dùng thư mục đồng bộ Drive để chia sẻ tệp SQLite đang chạy.

Trong `.env` của máy chủ, đặt `PUBLIC_APP_URL=http://<IPv4>:3001` nếu thử link quên mật khẩu qua email. Tính năng này cần SMTP thật đã cấu hình. Google, passkey và webhook thanh toán có yêu cầu cấu hình riêng; HTTP LAN không thay thế môi trường HTTPS để kiểm thử những tích hợp đó. Muốn quay lại chế độ local, dừng máy chủ rồi chạy `Remove-Item Env:HOST` trong cùng terminal và `npm run dev`.

## 4. Kịch bản kiểm thử hủy đơn

| Người thao tác        | Thao tác                                             | Kết quả mong đợi                                                    |
| --------------------- | ---------------------------------------------------- | ------------------------------------------------------------------- |
| Khách A               | Đặt COD, vào Đơn hàng, chọn Hủy đơn hàng             | Hiện hộp xác nhận và lý do hủy                                      |
| Khách A               | Chọn Giữ lại đơn                                     | Đơn không thay đổi                                                  |
| Khách A               | Chọn lý do, xác nhận hủy đơn đang chờ                | Trạng thái Đã hủy, lý do được lưu, hoàn lại tồn kho                 |
| Admin                 | Xác nhận một đơn khác, khách hủy đơn đó              | Cho hủy khi chưa chuyển sang Đang giao hàng                         |
| Khách A               | Gửi lại yêu cầu hủy cùng đơn                         | Không tăng tồn kho lần thứ hai                                      |
| Khách B               | Thử hủy đơn của A, không có mã truy cập              | Bị từ chối, tồn kho không thay đổi                                  |
| Khách không đăng nhập | Dùng mã đơn và mã truy cập riêng tư của đơn mình đặt | Có thể hủy ở hai trạng thái đầu                                     |
| Admin/khách           | Chuyển đơn sang Đang giao hàng rồi khách hủy         | Nút hủy không còn; API cũng từ chối kể cả trang khách chưa cập nhật |
| Admin/khách           | Đơn QR đã xác nhận nhận tiền được hủy trước giao     | Chờ xử lý hoàn tiền; không tự chuyển tiền ngân hàng                 |

Mã truy cập riêng tư cho phép người giữ mã thao tác với đơn: không đưa mã này vào ảnh báo lỗi dùng chung. Kiểm thử thường ngày bằng COD. Các ca QR có thể dùng môi trường giả lập tự động trong bộ test; không cần chuyển tiền thật.

## 5. Kiểm tra tự động và báo lỗi

```powershell
npm test
npm run build
```

Các bài test nghiệp vụ dùng database tạm/in-memory. Ghi lỗi bằng mẫu: phiên bản ZIP, máy/trình duyệt, vai trò, các bước thao tác, kết quả mong đợi, kết quả thực tế và ảnh chụp. Đừng gửi mật khẩu, khóa API, mã truy cập đơn hoặc thông tin khách thật trong báo lỗi.

Nếu thay mã nguồn, gửi lại một gói mới qua `npm run share:team` hoặc dùng kho Git riêng của nhóm với mỗi người một nhánh. Giữ `package-lock.json` trong kho và chạy `npm ci` sau khi nhận phiên bản mới. Không chép đè database của người khác để cập nhật code.
