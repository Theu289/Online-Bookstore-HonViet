# Kết quả kiểm tra

Bản Hồn Việt ngày 23/11/2026 đã qua 28 kiểm thử Node/API và 10 kiểm thử React, tổng cộng 38 kiểm thử. Build production và Prettier thành công. Album 100 sách có 385 ảnh và thêm 100 bìa được xử lý khoảng trắng thừa. API local trả 8 sách gợi ý duy nhất, loại trừ sách hiện tại. Bố cục và tương tác kệ đã được kiểm tra bằng Chrome. Camera thật vẫn cần kiểm tra trên thiết bị.

| Nhóm                                  | Kết quả                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------ |
| TypeScript + Vite production          | Thành công                                                               |
| Kiểm thử Node/API và dữ liệu          | 28/28, thêm ưu tiên sách gợi ý, loại sách hiện tại và sách đã ẩn         |
| Kiểm thử thành phần React trong jsdom | 10/10 thành công                                                         |
| Bộ dữ liệu                            | 100 ID và 100 URL sản phẩm duy nhất, 5 danh mục                          |
| Ảnh cục bộ                            | 100/100 ảnh của bộ dữ liệu tồn tại                                       |
| HTTP local                            | Trang chủ, admin, đường dẫn sản phẩm, API, ảnh và font trả 200           |
| Mutation qua Vite proxy               | Đi tới đúng auth middleware; không bị chặn nhầm khác origin              |
| Prettier                              | Định dạng thống nhất toàn bộ mã và tài liệu                              |
| Kiểm tra trực quan trong Chrome       | Ảnh sticky, vị trí gợi ý, bộ lọc, sắp xếp, kệ 3D và bố cục nhiều độ rộng |

Kiểm thử React xác nhận chọn gáy sách mở đúng liên kết sản phẩm, nút trước/sau, phím trái/phải, vuốt, bật/tắt tự chuyển, giới hạn số lượng giỏ hàng, lưu yêu thích và đóng modal bằng Escape. jsdom không đánh giá hình ảnh 3D, bố cục responsive hoặc độ mượt chuyển động thực tế.

Kiểm thử React xác nhận thông số và mô tả hiển thị cùng lúc. Trên Chrome, khung ảnh giữ cách mép trên 84 px trong đoạn cuộn giữa và rời vị trí trước sách gợi ý. Đã kiểm tra ở trang chi tiết và trong hộp thoại mở từ kệ. Chọn sách gợi ý mở đầu trang chi tiết mới. Thao tác lọc Văn học và sắp xếp theo giá tăng dần trả đúng danh sách.

Ảnh chụp Chrome được rà ở khung desktop. Đo chiều rộng khung nội dung ở 320, 360, 390, 768, 1.024 và 1.280 px cho trang chủ, danh mục và chi tiết. Header hiện vừa các khung nhỏ, bộ lọc mở trong khung và tài liệu không có cuộn ngang. Kiểm tra kệ từ thao tác rê chuột đến lúc bìa mở hết và mở được hộp thoại. Phiên BrowserAct dùng hồ sơ Chrome độc lập đã được đóng sau kiểm tra.

Kiểm thử API bao gồm phân quyền admin/khách, cookie phiên, đăng xuất, validation, kiểm tra origin, chống vượt tồn, rollback, gộp dòng sách trùng, chống tạo đơn lặp, token xem đơn, máy trạng thái, hoàn kho khi hủy và doanh thu sau hoàn thành.

QR đã được kiểm tra tạo ảnh PNG rồi giải mã ra đúng URL sách và đơn riêng tư. Kiểm thử URL từ chối domain ngoài, JavaScript URL, đường dẫn admin và token sai. Thanh toán kiểm tra thiếu cấu hình, đổi cấu hình không ảnh hưởng đơn cũ, quyền báo chuyển tiền, admin đối soát một lần, chặn giao đơn QR chưa nhận tiền và cờ hoàn tiền sau hủy. Đổi mật khẩu được kiểm tra mật khẩu cũ sai, giới hạn byte bcrypt, hash mới và thu hồi phiên khác.

Kiểm thử dùng cơ sở dữ liệu riêng. Cơ sở dữ liệu local có 165 đơn mẫu với mã bắt đầu bằng `DEMO-`, 8 ưu đãi mẫu và 100 mô tả đã cập nhật. Các đơn lịch sử mẫu giữ nguyên tồn kho hiện tại.
