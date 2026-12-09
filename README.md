# Hồn Việt — Nhà sách trực tuyến

Ứng dụng cửa hàng sách full stack, lấy cảm hứng từ [Fahasa](https://www.fahasa.com/) và tương tác [Shelf Hero của MotionSites](https://motionsites.ai/?prompt=vasari-vhs-hero). Frontend, backend, dữ liệu và tài liệu được tổ chức riêng theo chức năng.

Hồn Việt có kệ 3D 20 sách, danh mục 22 nhóm, tài khoản cá nhân, báo giá vận chuyển, mã giảm giá và thanh toán VietQR được admin đối soát. Trang chi tiết ghim ảnh bên trái trên desktop rồi hiển thị tối đa 8 sách gợi ý sau đoạn đọc. Bản mở rộng có 200 bìa WebP và 226 ảnh album lưu cục bộ. [Ghi chú dự án](docs/HON_VIET.md)

## Cấu hình nhận chuyển khoản thật

1. Chủ cửa hàng lưu ngân hàng, số tài khoản và tên người nhận trong **Quản trị → Thanh toán QR**. Đơn QR giữ thông tin nhận tiền tại thời điểm đặt hàng.
2. Để tự đối soát, liên kết tài khoản nhận tiền với SePay. Đặt khóa API ít nhất 24 ký tự trong biến máy chủ `SEPAY_WEBHOOK_API_KEY`, khởi động lại API và cấu hình webhook SePay dùng cơ chế **API Key**. Địa chỉ webhook là đường dẫn `/api/payments/sepay/webhook` trên tên miền HTTPS công khai của cửa hàng. [Hướng dẫn webhook SePay](https://docs.sepay.vn/tich-hop-webhooks.html)
3. Khi nhận giao dịch đến ngân hàng với đúng số tài khoản, tổng tiền và nội dung của đơn, hệ thống xác nhận một lần, rồi cập nhật lịch sử thanh toán. Giao dịch cần kiểm tra xuất hiện trong **Thanh toán QR → Giao dịch ngân hàng**. Chủ cửa hàng hoặc nhân viên có quyền đối soát có thể xác nhận thủ công sau khi kiểm tra sao kê.

Trong **Nhân viên và quyền**, chủ cửa hàng tạo tài khoản quản trị phụ, chọn quyền theo nhiệm vụ và có thể khóa để thu hồi các phiên đăng nhập. Khách đăng nhập bằng tài khoản độc giả có thể viết, sửa hoặc xóa đánh giá của mình trên trang sách.

## Chạy nhanh

Gửi bản chạy thử cho nhóm: `npm run share:team`. Xem [hướng dẫn nhận ZIP, chạy máy riêng hoặc cùng mạng LAN và kịch bản kiểm thử](docs/TEAM_TESTING.md).

Yêu cầu **Node.js 24+** và npm. Dữ liệu 300 đầu sách, ảnh bìa và font được lưu sẵn trong dự án.

```powershell
cd D:\CNPM
npm install
npm run dev
```

- Cửa hàng: **http://127.0.0.1:5173/**
- Quản trị: **http://127.0.0.1:5173/admin**
- API: **http://127.0.0.1:3001/api/health**

Database SQLite nằm tại `data/bookstore.sqlite`. Máy chủ khởi tạo danh mục gốc từ `data/books.json` và bổ sung các mã còn thiếu từ `data/book-expansion.json`. Mỗi đầu sách mới có 30 cuốn tồn kho khởi tạo nội bộ. Tệp mở rộng ghi số lượng theo nhóm, thời gian thu thập và liên kết sản phẩm gốc. Lệnh `npm run scrape:expand` tạo bộ mở rộng từ danh mục 22 nhóm của Fahasa khi tệp dữ liệu chưa có.

### Tài khoản quản trị

Email mặc định cho database mới là `admin@honviet.local`. Tài khoản đã tạo trước khi đổi thương hiệu vẫn dùng email trong `data/admin-bootstrap.txt`.

Nếu chưa cấu hình mật khẩu, máy chủ tạo mật khẩu ngẫu nhiên và lưu tại **`data/admin-bootstrap.txt`**. Mở tệp này trên máy để lấy mật khẩu; tệp được loại khỏi Git.

Để cấu hình tài khoản trước lần chạy đầu tiên, sao chép `.env.example` thành `.env`, rồi điền `ADMIN_EMAIL` và `ADMIN_PASSWORD`. Các biến này chỉ dùng khi chưa có admin trong database; sửa `.env` không tự đổi mật khẩu tài khoản đã tồn tại.

## Chức năng

### Cửa hàng

- Kệ sách với gáy sách và mặt bìa chuyển đổi bằng CSS 3D; chọn gáy để chuyển sách, chọn bìa để mở thông tin.
- Điều khiển trước/sau, vuốt trên màn hình cảm ứng, phím trái/phải, tự động chuyển có thể tạm dừng. Tôn trọng `prefers-reduced-motion`.
- Xem nhanh sản phẩm trong hộp thoại; mở trực tiếp đường dẫn sẽ hiển thị trang chi tiết đầy đủ.
- Tìm theo tên, tác giả hoặc mã sách, hỗ trợ tìm tiếng Việt không dấu.
- Lọc danh mục, mức giá, tình trạng còn hàng; sắp xếp và phân trang.
- Chi tiết gồm ảnh bìa, giá bán, giá bìa, tác giả, dịch giả, nhà xuất bản, nhà cung cấp, năm xuất bản, số trang, ngôn ngữ, hình thức, trọng lượng và kích thước khi nguồn cung cấp.
- Yêu thích và giỏ hàng lưu trong trình duyệt.
- Đăng ký, đăng nhập, đăng xuất; hỗ trợ đặt hàng khách không đăng ký.
- Đăng nhập bằng khóa truy cập trên HTTPS hoặc `localhost`. Tạo hoặc xóa khóa trong **Tài khoản → Bảo mật tài khoản → Khóa truy cập**.
- Kiểm tra lại giá/tồn kho khi thanh toán, tính phí vận chuyển tại máy chủ, tạo đơn COD.
- Theo dõi đơn bằng tài khoản hoặc mã truy cập riêng tư. Có thể sao chép mã và tra cứu trên trình duyệt khác.
- Khách hủy đơn ở trạng thái Chờ xác nhận hoặc Đã xác nhận, chọn lý do và xác nhận trước khi hủy. Tồn kho hoàn một lần; khoản đã thanh toán được đánh dấu cần xử lý hoàn tiền.

### Đăng nhập bằng Google và khóa truy cập

Chạy cục bộ ở [localhost:5173/tai-khoan](http://localhost:5173/tai-khoan) để dùng khóa truy cập. Khi triển khai qua HTTPS, đặt `AUTH_ORIGIN` thành origin công khai của cửa hàng và đặt `COOKIE_SECURE=true`. Reverse proxy cần giữ nguyên header `Host` công khai khi chuyển tiếp đến backend.

Để bật Google, điền `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env`. Thêm URL `<AUTH_ORIGIN>/api/auth/google/callback` vào danh sách redirect URI của OAuth client loại Web application, rồi khởi động lại máy chủ. Ví dụ chạy local dùng `AUTH_ORIGIN=http://localhost:5173`. Nút Google xuất hiện tại origin đã cấu hình. Tài khoản tạo qua Google được gắn với định danh Google. Tài khoản email đã đăng ký tiếp tục dùng mật khẩu hoặc khóa truy cập đã lưu. [Hướng dẫn cấu hình Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

### Admin

- Dashboard quản trị có KPI doanh thu, tồn kho, đơn chờ, biểu đồ theo kỳ và phân bổ danh mục từ cơ sở dữ liệu. Menu thu gọn trên điện thoại.
- Thêm/sửa sách, sửa giá, chọn sách nổi bật, ẩn/khôi phục sách. Ẩn sách không xóa lịch sử đơn.
- Nhập/xuất kho có lý do và lịch sử biến động; ngăn xuất quá tồn.
- Xem chi tiết người nhận, sách trong đơn, phí giao hàng và ghi chú.
- Luồng đơn: **Chờ xác nhận → Đã xác nhận → Đang giao hàng → Hoàn thành**.
- Cho phép hủy ở hai bước đầu, tự hoàn kho một lần. Đơn đã giao cho vận chuyển không thể hủy bằng luồng này.
- Danh sách tài khoản khách và chi tiêu từ đơn đã hoàn thành.
- Nhật ký thay đổi sản phẩm, tồn kho và đơn hàng.
- Xuất sách, đơn hàng và tồn kho ra CSV UTF-8, có xử lý ô bắt đầu bằng ký tự công thức.

## Cấu trúc mã nguồn

```text
src/
  components/         Header/footer, kệ sách, thẻ sách, modal, form đăng nhập
  pages/              Các trang khách hàng
  admin/              Các màn hình và biểu mẫu quản trị
  context/            Tài khoản, giỏ hàng, yêu thích, thông báo
  lib/                HTTP client, định dạng dữ liệu và hook tải API
  styles/             Giao diện chung, cửa hàng và quản trị
server/
  app.js              Express middleware, auth, checkout và routing
  index.js            Khởi động và đóng máy chủ
  db.js               Schema, khởi tạo dữ liệu, transaction, audit
  auth.js             Session và phân quyền
  validation.js       Zod schemas cho dữ liệu đầu vào
  routes/             Catalog và admin API
  services/orders.js  Đặt hàng, tồn kho và máy trạng thái đơn
scripts/              Bộ thu thập dữ liệu Fahasa
data/                 Dữ liệu 300 đầu sách, 22 nhóm và báo cáo nguồn
public/covers/        Ảnh bìa lưu cục bộ
public/fonts/         Font lưu cục bộ và giấy phép
tests/                Kiểm thử API, nghiệp vụ đơn và dữ liệu nguồn
docs/                 Kiến trúc, API, dữ liệu và quy trình vận hành
```

## Kiểm tra và bản production

```powershell
npm test
npm run build
npm start
```

Sau `npm run build`, `npm start` phục vụ cả frontend và API tại **http://127.0.0.1:3001/**. Truy cập trực tiếp `/sach/:id`, `/don-hang/:id`, `/admin/...` được hỗ trợ bằng SPA fallback.

```powershell
npm run format
npm run format:check
```

## Thu thập lại dữ liệu

`npm run scrape:details` thu thập thêm mô tả và thuộc tính cho các sách hiện có. Dữ liệu được bổ sung khi backend khởi động lại, đồng thời giữ các bản đã được quản trị viên sửa.

`npm run demo` tạo 165 đơn lịch sử mẫu và 8 ưu đãi nếu dùng danh mục đi kèm. Chạy lại không nhân đôi dữ liệu. Dashboard có tùy chọn loại đơn mẫu, còn bảng sách hiển thị riêng phần số đã bán đến từ đơn mẫu. Ưu đãi mẫu có thời hạn 7 ngày từ lần seed, quản lý được tại `/admin/flash-sale`.

Ảnh bìa tải lên được lưu trong `data/uploads` (có thể cấu hình bằng `UPLOAD_PATH`) và dùng cùng API trong môi trường phát triển lẫn production.

Xem [backlog và tiêu chí chấp nhận theo sprint](docs/AGILE.md).

```powershell
npm run scrape
```

Script lấy dữ liệu từ trang danh mục và từng trang sản phẩm công khai, tải ảnh về `public/covers/`, giữ đường dẫn nguồn và thời điểm thu thập. Giữa các sản phẩm có khoảng nghỉ; không sử dụng tài khoản, endpoint riêng tư hoặc giải CAPTCHA. Khi HTTP client của Node bị từ chối, script thử lại bằng thư viện chuẩn `urllib` của **Python 3**; nên cài Python nếu chạy lại bộ thu thập trong môi trường này.

- `data/books.json`: 100 sách duy nhất.
- `data/scrape-report.json`: báo cáo lần cào gần nhất và các URL bỏ qua.
- `data/quality-report.json`: thống kê dữ liệu đã bàn giao, trường còn thiếu và kiểm tra ảnh cục bộ.
- Chạy lại scraper chỉ cập nhật JSON và ảnh. Database đã có dữ liệu không tự ghi đè thay đổi quản trị. Xem hướng dẫn nhập/cập nhật dữ liệu trong [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Phạm vi và xác minh

Đây là dự án độc lập phục vụ học tập, không phải website chính thức hoặc đơn vị được Fahasa ủy quyền. Giá là ảnh chụp dữ liệu tại lúc thu thập; tồn kho 30 cuốn là dữ liệu nội bộ khởi tạo, không phải tồn kho Fahasa. Điểm đánh giá là dữ liệu tổng hợp của nguồn; không có bình luận giả. Hai bộ sách chưa có số trang ở nguồn được để trống.

Luồng COD lưu và xử lý đơn trong hệ thống dự án; chưa kết nối đơn vị vận chuyển thật. QR có đối soát thủ công và webhook SePay khi được cấu hình. Quên mật khẩu dùng email qua SMTP hoặc mã khôi phục đã lưu. Chủ cửa hàng có thể cấp quyền riêng cho nhân viên và thêm danh mục. Khách đã mua sách trong đơn hoàn thành được đánh giá; nội dung hợp lệ qua bộ lọc hiển thị ngay, không chờ admin duyệt. Báo cáo hỗ trợ chọn tháng, sách bán chạy và danh mục bán chạy. Hủy đơn đã thanh toán không tự động hoàn tiền qua ngân hàng. Xem [hướng dẫn vận hành](docs/OPERATIONS.md).

Đã kiểm tra TypeScript, build production và các kiểm thử tự động trong `tests/`. Chrome đã xác nhận ảnh giữ khi cuộn, thứ tự sách gợi ý, bộ lọc và kệ 3D. Bố cục trang chủ, danh mục và chi tiết đã được đo ở sáu độ rộng từ 320 đến 1.280 px. Xem [kết quả kiểm tra](docs/VERIFICATION.md).

Chi tiết tại [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API.md](docs/API.md), [docs/OPERATIONS.md](docs/OPERATIONS.md), [docs/DATA.md](docs/DATA.md) và [docs/VERIFICATION.md](docs/VERIFICATION.md).
