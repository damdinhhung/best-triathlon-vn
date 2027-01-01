# Duyệt V17.2

Nhánh release/v17-2. Hưng duyệt mã và gộp vào main để Vercel triển khai.
Bản HTML trong src/app/v17-2/site.html giữ giao diện, phông chữ, ảnh và mã trình duyệt từ bản duyệt ngày 31/12/2026. Next.js thay dữ liệu mẫu bằng dữ liệu công khai từ Supabase. Không đưa dữ liệu rà soát, danh sách ghép thủ công hoặc thông tin liên hệ của VĐV vào giao diện.

## Kiểm tra trên Vercel Preview

1. Dùng cấu hình Supabase máy chủ hiện tại. Xem /v17-2 và so sánh với trang chủ. Lọc 70.3, kiểm tra hồ sơ đã gộp, lịch sử thi và tải chứng nhận. Kiểm tra cả giao diện di động và Safari.
2. Đặt V172_HOME=1 trong Preview rồi build lại để kiểm tra trang chủ. Các URL /athlete, /race, /rankings và chứng nhận cũ vẫn dùng Next.js như trước.
3. Mặc định trang yêu cầu và góp ý mở ứng dụng email của người gửi. Nếu muốn bật hộp thư, Hưng duyệt và chạy docs/v172-inbox.sql trên Supabase. Đặt V172_INBOX=1 và V172_INBOX_PASSWORD (bí mật ngẫu nhiên từ 32 ký tự, chỉ máy chủ). Cấu hình giới hạn POST /api/inbox trên Vercel trước khi mở nhận thư. Xem hộp thư tại /v17-2#admin-notes với tài khoản admin qua HTTPS. Không đặt khóa trong URL. Hộp thư chỉ lưu yêu cầu, chưa gửi thông báo email tự động.
4. Khi đã duyệt, đặt V172_HOME=1 trong Production và gộp nhánh. Kiểm tra trang chủ, chuyển hướng hồ sơ phụ, so sánh PB và thử gửi yêu cầu. Muốn quay lại trang chủ trước, đặt V172_HOME=0 rồi triển khai lại. Không chạy lại lệnh gộp VĐV.

Chạy npm run sync:review:test và npm run build tại thư mục gốc. Khi đồng bộ lần tiếp theo hãy tạo kế hoạch mới vì định danh hồ sơ đã thay đổi.
