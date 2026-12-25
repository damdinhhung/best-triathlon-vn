# Xử lý sự cố

## Không vào được site

Kiểm tra DNS trước: `dig +short A besttriathlon.vn`. Kết quả đúng là **chỉ một dòng `216.198.79.1`** (Vercel).

Nếu có thêm IP khác thì khách sẽ lúc vào được lúc không. Vụ 23/12/2026: bản ghi `@ ACNAME cname.manus.space` được thêm ở PA Vietnam và làm lỗi khoảng 2/3 lượt truy cập.

- Dòng `@` chỉ trỏ về Vercel. Dịch vụ khác dùng tên miền con, ví dụ `app.besttriathlon.vn`.
- Không thêm bản ghi CAA chỉ cho phép DigiCert, vì Vercel dùng Let's Encrypt và sẽ không gia hạn được chứng chỉ bảo mật.

DNS đúng mà site vẫn lỗi thì báo Hưng kiểm tra Vercel.

## Dữ liệu đã ghi nhưng site chưa hiện

Chạy `npm run purge`, rồi tải lại trang. Vẫn chưa thấy thì kiểm tra `country_code`, `gender`, `time_in_seconds` và `distance_type`.

## Script báo lỗi

| Thông báo | Nguyên nhân | Cách xử lý |
|---|---|---|
| `API returned HTML... 403` | Ironman chặn | [Khi Ironman chặn](cap-nhat-du-lieu.md#khi-ironman-chặn) |
| `Invalid API key` hoặc `kiểm tra lại khóa Supabase` | Khóa sai hoặc đã bị thu hồi | Hỏi Hưng |
| `supabaseUrl is required` | Thiếu `.env.local`, hoặc chạy lệnh ngoài thư mục gốc của repo | Kiểm tra lại cả hai |
| `SAO LƯU LỖI` | Bản sao lưu không đủ, `sync:apply` dừng và chưa ghi gì | Chạy lại, vẫn lỗi thì báo Hưng |

## Ghi nhầm hoặc xóa nhầm dữ liệu

1. **Dừng mọi lệnh ghi** và báo Hưng.
2. Tìm bản sao lưu gần nhất trong `backups/`. Mỗi bảng là một file JSON gồm đầy đủ các dòng.
3. So sánh để tìm đúng những dòng bị ảnh hưởng, trình danh sách cho Hưng duyệt.
4. Khôi phục bằng `upsert` theo `id`, thứ tự `athletes`, `races`, `results`. Chỉ khôi phục dòng bị ảnh hưởng, không ghi đè cả bảng.
