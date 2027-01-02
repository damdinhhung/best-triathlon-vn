# Cấu trúc dự án

Next.js 16 (App Router) chạy trên Vercel, dữ liệu trong Supabase (Postgres). Trang web đọc DB ở phía máy chủ.

## Thư mục

| Đường dẫn | Nội dung |
|---|---|
| `src/app/page.tsx` | Trang chủ, top 5 mỗi cự ly |
| `src/app/rankings/` | Bảng xếp hạng đầy đủ |
| `src/app/athletes/`, `src/app/athlete/[id]/` | Danh sách VĐV, hồ sơ VĐV |
| `src/app/races/`, `src/app/race/[id]/` | Danh sách giải, kết quả một giải |
| `src/app/certificate/[id]/` | Chứng nhận của một kết quả |
| `src/app/api/revalidate/` | Xóa cache toàn site |
| `src/components/CertificateDownloader.tsx` | Vẽ chứng nhận và tải về ảnh JPEG |
| `public/certificate/template.png` | Ảnh nền chứng nhận (1120×1996) |
| `src/workers/` | Script cập nhật dữ liệu, chạy trên máy |
| `src/workers/archive/`, `archive/` | Script và nhật ký cũ, chỉ để tra cứu |

## Bảng dữ liệu

- **`athletes`**: `full_name`, `gender` (M/F), `country_code`, `ironman_contact_id` (duy nhất, chữ hoa).
- **`races`**: `race_name`, `race_year`, `event_date`, `location` ("Thành phố, Quốc gia"), `distance_type` (`140.6`, `70.3`, `other`), `ironman_event_id` (duy nhất). Giải nhập từ nguồn khác có `external_race_key`, `external_source_url` và để trống `ironman_event_id`.
- **`results`**: nối `athlete_id` với `race_id`; có thời gian, thứ hạng, `status` (`FINISHER`, `DNF`, `DNS`, `DQ`), `bib`, `source_rank_id` (duy nhất, dùng để chống trùng). Kết quả nhập từ nguồn khác dùng `external_result_key`, `external_source_url`.
- **`best_results_view`**: view tính thành tích tốt nhất của mỗi VĐV theo cự ly. **Bảng xếp hạng đọc từ đây nên tự cập nhật khi có kết quả mới.**
- `wp_*` và `ironman_danang_2026`: dữ liệu cũ, site không dùng.

Supabase trả tối đa 1000 dòng mỗi lần đọc, muốn lấy hết phải phân trang.

Người ngoài chỉ đọc được 3 bảng chính (RLS). Khóa trong `.env.local` bỏ qua giới hạn đó, nên chỉ dùng ở máy chủ và script, không đưa vào code chạy trên trình duyệt.

## Chứng nhận

- Chỉ cấp cho người hoàn thành. Hạng Việt Nam chỉ tính người hoàn thành trong cùng giải.
- Vị trí chữ tính theo khung 864×1536. Thay ảnh nền phải giữ nguyên bố cục.
- Safari và iPhone nạp ảnh nền chậm, nên code vẽ lại tối đa 5 lần đến khi có nền. **Sửa phần này phải thử trên iPhone hoặc Safari.**

## Sửa code và đưa lên site

1. Tạo nhánh từ `main`.
2. Sửa, xem thử bằng `npm run dev`, chạy `npm run build`.
3. Đẩy nhánh và mở pull request, mô tả thay đổi kèm ảnh chụp nếu sửa giao diện.
4. Hưng duyệt và gộp vào `main`. Vercel tự đưa bản mới lên site sau vài phút.

Email trong git (`git config user.email`) phải khớp với một tài khoản GitHub, nếu không Vercel sẽ chặn bản deploy (`Blocked`).

Trên máy, trang `/races` mở rất chậm vì đếm kết quả riêng cho từng giải. Trên site thật mất vài giây.

### Bảo vệ dữ liệu V17.2

Trang chủ và /v17-2 vẫn gửi toàn bộ kết quả công khai cho trình duyệt.
Bộ lọc User-Agent và robots.txt chỉ hạn chế các trình thu thập phổ biến.
Khi duyệt Preview, kiểm tra trình duyệt mở cả hai đường dẫn và thử tìm VĐV,
tra kết quả, mở Vinh danh. Kiểm tra cả yêu cầu bị từ chối (403).

Trước khi triển khai, đặt REVALIDATE_SECRET ngẫu nhiên ít nhất 32 ký tự
trên Vercel, riêng cho mỗi môi trường. Chuyển công cụ làm mới cache sang
POST /api/revalidate với Authorization: Bearer <REVALIDATE_SECRET> từ máy chủ.
GET trả 405. Thiếu cấu hình trả 503, sai thông tin trả 401.
Dữ liệu V17.2 vẫn tự làm mới sau 120 giây khi có truy cập.
