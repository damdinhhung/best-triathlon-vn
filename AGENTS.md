<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# BestTriathlon.vn: hướng dẫn cho AI agent

Website lưu thành tích và xếp hạng của VĐV triathlon Việt Nam tại các giải IRONMAN.

- **Hưng**: chủ sở hữu code, dữ liệu, GitHub, Supabase và Vercel. Duyệt mọi thay đổi code.
- **Coach Nghĩa**: vận hành nội dung (giải đấu, kết quả, VĐV) và giữ tên miền. **Tự duyệt mọi thay đổi dữ liệu, không cần chờ Hưng.**

Giao tiếp bằng tiếng Việt, tránh thuật ngữ kỹ thuật khi không cần.

## Đọc trước khi làm

| Việc | Tài liệu |
|---|---|
| Cập nhật giải, kết quả, VĐV | [docs/cap-nhat-du-lieu.md](docs/cap-nhat-du-lieu.md) |
| Nhập giải mới từ nguồn khác khi Ironman chặn quét | [docs/cap-nhat-da-nguon.md](docs/cap-nhat-da-nguon.md) |
| Lấy dữ liệu từ Ironman: cách cũ, tình trạng bị chặn, hướng đề xuất | [docs/cach-lay-du-lieu-ironman.md](docs/cach-lay-du-lieu-ironman.md) |
| Sửa code, cấu trúc dự án, bảng dữ liệu, deploy | [docs/kien-truc.md](docs/kien-truc.md) |
| Site lỗi, quét lỗi, dữ liệu sai | [docs/su-co.md](docs/su-co.md) |

## Quy tắc bắt buộc

1. **DB trong `.env.local` là DB thật của site**, không có bản thử nghiệm. Mọi lệnh ghi hiện ra với người dùng site.
2. **Trước khi ghi DB**: liệt kê thay đổi cho coach Nghĩa (hoặc Hưng) xem, chờ đồng ý, chạy `npm run backup`, rồi mới ghi.
3. **Không xóa hàng loạt.** Xóa VĐV hoặc giải sẽ xóa luôn mọi kết quả của VĐV hoặc giải đó (`ON DELETE CASCADE`).
4. **Không tự bịa hoặc đoán kết quả thi đấu.** Thiếu dữ liệu thì để trống và báo lại.
5. **Code**: làm trên nhánh riêng và gửi pull request để Hưng duyệt. Không đẩy thẳng lên `main`.
6. **Đổi cấu trúc bảng**: viết câu SQL vào pull request để Hưng chạy. Thêm, sửa dữ liệu thì dùng khóa trong `.env.local`, không cần SQL hay mật khẩu DB.
7. **Không commit khóa bí mật**, `.env.local`, bản sao lưu; không dán khóa vào chat, tài liệu hay log.
8. **Không chạy script trong `src/workers/archive/`.** Đó là script cũ, có cái xóa hoặc gộp dữ liệu.
9. **Không dùng logo IRONMAN** (bản quyền). Site chỉ ghi chữ "IRONMAN".
10. **Không tìm cách vượt lớp chặn của Ironman** (giả trình duyệt, đổi IP liên tục...). Xem mục "Khi Ironman chặn" trong tài liệu cập nhật.
