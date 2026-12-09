# Hồn Việt

## Danh mục mở rộng

- Danh mục có 300 đầu sách và 22 nhóm. Đợt bổ sung gồm 200 đầu sách từ danh mục sách tiếng Việt của Fahasa. [Danh mục nguồn](https://www.fahasa.com/sach-trong-nuoc.html)
- `data/book-expansion.json` lưu danh sách theo mã, đường dẫn sản phẩm, giá tại lúc thu thập và số lượng theo nhóm. 200 ảnh bìa WebP nằm trong `public/covers`. 226 ảnh album bổ sung thuộc 125 đầu sách và nằm trong `public/book-images`.
- Khi khởi động, SQLite nhập các mã còn thiếu từ tệp mở rộng trong một giao dịch. Nhật ký nhập kho được ghi một lần cho từng đầu sách mới.
- Danh mục có nhóm thu gọn, lọc khoảng giá và tùy chọn 12, 24 hoặc 48 sản phẩm mỗi trang. Trang chủ có Flash Sale và các hàng sách chuyển theo thể loại.
- Admin dùng sidebar theo nhóm chức năng, KPI theo kỳ, biểu đồ doanh thu, bảng đơn gần đây và menu thu gọn trên điện thoại.

## Chức năng bổ sung

- Trang chi tiết dùng ảnh sticky bên trái và phần thông tin đọc liên tục bên phải trên desktop. Sách gợi ý ở sau toàn bộ vùng thông tin, dùng API riêng; không lặp sách đang xem và không đưa sách đã ẩn vào gợi ý. Trên mobile dùng một cột, ảnh không giữ cố định.
- Cấu hình icon danh mục tập trung tại `src/lib/categories.ts`, dùng [Lucide](https://lucide.dev/icons) cùng màu và độ dày nét. `storefront.css` quản lý tỷ lệ, bộ lọc, header và bề mặt kệ; `product.css` quản lý bố cục chi tiết và gợi ý. Tông ruby dùng token gradient trong `refinements.css`.

- Kệ 20 sách có lift theo pointer, bìa nghiêng theo vị trí chuột, click bìa mở một trang giấy từ tọa độ bìa. Hoạt động bằng kéo, vuốt, nút và bàn phím, tôn trọng chế độ giảm chuyển động.
- Font Lora hỗ trợ tiếng Việt được lưu trong `public/fonts`, dùng cùng Be Vietnam Pro cho giao diện.
- Đợt dữ liệu ban đầu có mô tả 100 sách trong `data/book-enrichment.json` và 385 ảnh album trong `public/book-images`. Dữ liệu lỗi ảnh đợt đầu nằm trong `data/book-galleries.json`. 100 bìa xử lý lề trắng được lưu ở `public/book-covers`, có thể tạo lại bằng `npm run assets:covers`.
- Hồ sơ và sổ địa chỉ dùng API riêng theo tài khoản. Khách chỉ sửa/xóa địa chỉ của mình. Địa chỉ đã lưu có thể chọn tại checkout.
- Checkout dùng `POST /api/orders/quote` và báo giá lại lúc tạo đơn. Mã giảm giá lưu trong bảng `coupons`. Snapshot mã, mức giảm và giao hàng lưu trong `order_terms`, giữ tương thích với các đơn cũ.
- Quản lý mã tại `/admin/ma-giam-gia`. Mặc định có HONVIET10 giảm 10% từ 150.000 ₫ và GIAOSACH miễn phí giao hàng từ 100.000 ₫. Mỗi mã ban đầu có 200 lượt, có thể bật/tắt bằng admin.
- Giao tiêu chuẩn 30.000 ₫, miễn phí từ 300.000 ₫ tiền sách. Giao ưu tiên 49.000 ₫ cho Hà Nội và TP. Hồ Chí Minh. Đây là cấu hình mô phỏng có thể dùng để kiểm thử nghiệp vụ.

## Nguồn tham khảo

- Danh mục, thông số, mô tả và ảnh ấn bản từ [Fahasa](https://www.fahasa.com/). Metadata giữ URL đúng ấn bản; giao diện không còn phần nguồn tham khảo.
- Chuyển động theo video và prompt Shelf Hero mà người dùng cung cấp.
- Quy tắc coupon tham khảo [Shopify Discount codes](https://help.shopify.com/en/manual/discounts/discount-methods/discount-codes).
- Bố cục giao nhận tham khảo [Baymard shipping timeframe](https://baymard.com/guidelines/2420-shipping-timeframe-for-in-stock-items).
- Ảnh nền từ Unsplash, đường dẫn gốc trong `public/editorial/sources.json`. Font Lora dùng SIL Open Font License lưu trong `public/fonts/Lora-OFL.txt`.

## QR và tài khoản

- Hồ sơ: `/tai-khoan?tab=profile`; địa chỉ, bảo mật, đơn, thông báo và ví ưu đãi nằm trong cùng sidebar.
- Trong trang Đơn hàng, mở mục tra cứu để quét QR truy cập riêng qua camera hoặc ảnh PNG, JPG, WebP tối đa 10 MB. Camera cần HTTPS hoặc localhost. Mã truy cập nằm trong phần fragment của URL và chỉ nên chia sẻ với người thanh toán.
- Admin vào `/admin/thanh-toan`, chọn ngân hàng và lưu thông tin nhận tiền thật của cửa hàng. Danh sách 76 ngân hàng trong `data/banks.json` được lấy từ API VietQR. Không tạo sẵn số tài khoản giả.
- Checkout có COD và VietQR. QR bật khi có cấu hình nhận tiền hợp lệ. Ảnh chuyển khoản dùng [VietQR Quick Link](https://www.vietqr.io/qr-dong) với số tiền từ máy chủ và mã riêng của đơn. Khách bấm đã chuyển sẽ thấy trạng thái chờ đối soát. Người có quyền có thể xác nhận theo sao kê. Hệ thống cũng hỗ trợ webhook SePay cho các giao dịch khớp đơn khi thiết lập theo [hướng dẫn cấu hình](../README.md#cấu-hình-nhận-chuyển-khoản-thật).
- Trạng thái giao dịch lưu trong `order_payments`, tách với giao hàng. Tài khoản nhận tiền được chốt cùng đơn, không đổi theo cấu hình mới. Hủy đơn đã trả tiền tạo cờ `refund_required`; việc hoàn tiền diễn ra ngoài hệ thống và cần vận hành xử lý.
- Bộ đọc QR dùng [ZXing Browser](https://github.com/zxing-js/browser), nạp khi sử dụng; bộ tạo QR cũng được tải theo yêu cầu.
