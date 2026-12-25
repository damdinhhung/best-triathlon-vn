# Cập nhật giải đấu, kết quả và VĐV

> **Tình trạng ngày 23/12/2026:** Ironman đang chặn script quét (lỗi 403). Lần cập nhật thành công gần nhất là 23/11/2026 (IRONMAN Malaysia và 70.3 Langkawi, thi ngày 21/11). Các giải sau đó chưa có trong DB. Xem [Khi Ironman chặn](#khi-ironman-chặn).

## Quy trình

1. **Quét**: `npm run sync:scan`. Mất khoảng 1 tiếng, không ghi DB. Kết quả nằm trong `sync-delta-plan.json`.
2. **Trình duyệt danh sách**: gom theo giải, ghi rõ VĐV, nhóm tuổi, thời gian hoặc DNF/DNS, VĐV mới, và các mục bị loại (`excluded`).
3. **Sửa bản xem trước nếu cần**: xóa mục sai khỏi `newResults`, dò theo `row.source_rank_id`.
4. **Ghi**, sau khi người phụ trách đồng ý: `npm run sync:apply`. Lệnh này tự sao lưu trước.
5. **Xóa cache**: `npm run purge`.
6. **Kiểm tra** trang giải mới và một hồ sơ VĐV trên site.

Kết quả thường có sau ngày thi 1–3 ngày. Nhật ký nằm trong `SYNC_STATUS.md` ở máy chạy lệnh.

**Đầu năm mới:** script mặc định quét năm hiện tại. Để lấy nốt các giải cuối năm 2026 khi đã sang 2027, chạy `SYNC_YEAR=2026 npm run sync:scan`.

## Quy tắc chọn kết quả

- Giữ mọi người **khai đại diện Việt Nam**, kể cả tên nước ngoài.
- Giải mới: thêm **tất cả** VĐV đại diện VN, gồm cả DNF, DNS, DQ và người không có điểm.
- VĐV có trong DB nhưng không có trong bảng xếp hạng VN: chỉ giữ kết quả mà họ đại diện VN.
- Ghi đúng kết quả thi đấu thực tế.

Script đã áp dụng các quy tắc này. Việc phải tự kiểm tra là các lỗi dưới đây.

## Lỗi dữ liệu Ironman đã gặp

- **Gắn nhầm người:** kết quả nhóm tuổi nam (M...) nằm trong hồ sơ nữ, hoặc ngược lại. Giữ kết quả khớp giới tính, bỏ kết quả kia và báo lại.
- **Hai mục luôn hiện lại khi quét năm 2026, phải bỏ mỗi lần** (đều ở 70.3 Phú Quốc 2026):
  - Trinh Nguyen, M60-64: `c73cadbb-d064-4222-8cdc-13f055329231`
  - Thu Phan, M45-49 DNS: `711f8076-2ce9-43eb-8943-b48218ca88c4`
- **Tên VĐV trống:** script tự lấy tên từ kết quả toàn giải. Nếu vẫn trống thì không ghi.
- **Giải chưa có địa điểm:** khi script báo thiếu, thêm quy tắc vào `src/workers/lib/race-locations.js` rồi chạy `node src/workers/backfill-locations.js`.

## Khi Ironman chặn

Dấu hiệu: `API returned HTML (rate limited?). Status: 403`.

1. Dừng lại, không chạy lặp. Mỗi lần quét gửi khoảng 1000 yêu cầu.
2. Thử lại sau vài tiếng hoặc hôm sau.
3. Nếu vẫn bị chặn, nhập từng giải từ dữ liệu người phụ trách tự mở và lưu bằng trình duyệt của mình.
4. Về lâu dài nên liên hệ Ironman xin quyền dùng dữ liệu.

### Nhập một giải từ dữ liệu lưu bằng trình duyệt

Chưa có script sẵn cho việc này. Các địa chỉ cần mở:

| Cần | Địa chỉ |
|---|---|
| Bảng xếp hạng VN (tên và mã VĐV) | `https://labs-v2.competitor.com/api/ranks?seasonsname=2026%20Overall&country=Vietnam&agegroup=All&page=0&pageSize=1000` |
| Kết quả cả năm của một VĐV (có mã giải và ngày thi) | `https://labs-v2.competitor.com/api/seasonpoints?season=2026%20Overall&contact=MÃ_VĐV` |
| Kết quả toàn giải | `https://labs-v2.competitor.com/api/results?wtc_eventid=MÃ_GIẢI` |

Mở kết quả của một VĐV biết chắc đã thi để lấy mã giải và ngày thi, rồi lưu file kết quả toàn giải. Từ file đó:

- Lọc `countryiso2 === 'VN'`.
- Chuyển từng dòng bằng `buildResultRow()` trong `src/workers/lib/ironman-sync.js`.
- Tạo `sync-delta-plan.json` cùng cấu trúc với hàm `augmentWithRaceResults()` trong `sync-delta.js`, rồi theo quy trình từ bước 2.

Lưu ý về API: bảng xếp hạng đánh số trang từ 0; kết quả toàn giải không có ngày thi; không có địa chỉ nào liệt kê tất cả các giải.

## Sửa một thông tin lẻ

Ví dụ sai tên VĐV hoặc ngày thi: tìm đúng dòng theo `id`, cho xem giá trị cũ và mới, chờ đồng ý, sao lưu, sửa đúng một dòng, xóa cache.

- `ironman_contact_id` phân biệt hoa thường, luôn lưu **chữ hoa**.
- `time_converted` (chữ) và `time_in_seconds` (số giây) phải khớp nhau. Bảng xếp hạng dùng `time_in_seconds`.
- VĐV cần `country_code = 'VN'` và `gender` là `M` hoặc `F` thì mới hiện đúng trong danh sách và bảng xếp hạng.
