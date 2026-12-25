# Cách lấy dữ liệu Ironman: những gì đã làm

Tài liệu cho AI agent của coach Nghĩa. Đọc, phân tích rồi **đề xuất cách làm tiếp cho anh Nghĩa chọn trước khi viết code**.

## Tình trạng

- Cách quét cũ chạy tốt đến 23/11/2026.
- Ngày 23/12/2026, Cloudflare của Ironman trả lỗi 403 cho mọi yêu cầu từ script. Cùng địa chỉ đó mở bằng trình duyệt thường vẫn xem được.
- Đã thử gửi kèm thông tin nhận dạng giống trình duyệt: vẫn 403. Hưng và agent dừng ở đó, không tìm cách vượt.
- Chưa rõ là chặn tạm theo IP hay chặn lâu dài. Nên thử lại một yêu cầu bình thường trước khi kết luận.
- Các giải thi sau 21/11/2026 chưa được cập nhật. IRONMAN Cozumel (22/11/2026) chưa có kết quả VĐV VN ở lần quét 23/11.

## Ba nguồn dữ liệu

Đều ở `https://labs-v2.competitor.com/api/`, trả về JSON, dữ liệu nằm trong `resultsJson`.

| Nguồn | Địa chỉ | Dùng để |
|---|---|---|
| Bảng xếp hạng | `ranks?seasonsname=2026%20Overall&country=Vietnam&agegroup=All&page=0&pageSize=1000` | Lấy danh sách VĐV VN trong năm (khoảng 900 người) |
| Kết quả của một VĐV | `seasonpoints?season=2026%20Overall&contact=MÃ_VĐV` | Lấy các giải người đó đã thi trong năm |
| Kết quả toàn giải | `results?wtc_eventid=MÃ_GIẢI` | Lấy mọi VĐV của giải, lọc ra người đại diện VN |

Chưa tìm thấy địa chỉ nào liệt kê tất cả các giải, nên phải lần ra giải mới từ kết quả của VĐV.

### Các trường quan trọng

- **Bảng xếp hạng** (`resultsJson.data`, `totalCount`): `ContactId`, `athlete`, `CountryISO2`, `Gender`. Số trang bắt đầu từ **0**; gọi từ trang 1 sẽ mất nhóm điểm cao nhất. Một số dòng có tên trống. `ResultCount` không tính DNF/DNS, nên không dùng để phát hiện kết quả mới.
- **Kết quả của VĐV** (`resultsJson.value[].wtc_seasonpoints_result[]`): `_wtc_eventid_value` (mã giải), `_wtc_eventid_value_formatted` (tên giải), `wtc_eventdate` (ngày thi), thời gian và thứ hạng. Thường không có số BIB.
- **Kết quả toàn giải** (`resultsJson.value`): `countryiso2`, `athlete`, `wtc_ContactId.contactid`, `wtc_AgeGroupId.wtc_gender_formatted`, `wtc_resultid`, `wtc_bibnumber`, thời gian và thứ hạng. **Không có ngày thi.**

`wtc_resultid` của kết quả toàn giải trùng với mã kết quả bên nguồn VĐV. Mã này lưu vào `results.source_rank_id` để chống ghi trùng. Kết quả một số năm cũ dùng mã khác nên không ghép được theo cách này.

Bảng chuyển đổi trường đầy đủ: hàm `buildResultRow()` trong `src/workers/lib/ironman-sync.js`.

## Quy trình cũ (`src/workers/sync-delta.js`)

1. Lấy bảng xếp hạng VN của năm.
2. Gộp thêm VĐV trong DB đã có kết quả năm đó nhưng không có trên bảng xếp hạng.
3. Lấy kết quả từng VĐV, nghỉ 2–4 giây giữa hai người. Bỏ qua kết quả đã có `source_rank_id` trong DB.
4. Với mỗi giải mới, tải kết quả toàn giải để thêm VĐV VN không có điểm (DNF, DNS...) và điền tên còn trống.
5. Lọc theo [quy tắc chọn kết quả](cap-nhat-du-lieu.md#quy-tắc-chọn-kết-quả).
6. Ghi ra `sync-delta-plan.json` để người phụ trách duyệt. **Chưa ghi DB.**
7. Duyệt xong mới chạy `npm run sync:apply`, bước này **không gọi Ironman**.

Một lần quét gửi khoảng 1000 yêu cầu trong khoảng 1 tiếng.

## Cấu trúc bản xem trước

Dữ liệu lấy bằng cách nào cũng được, miễn tạo đúng `sync-delta-plan.json` thì dùng lại được bước duyệt, sao lưu và ghi:

```json
{
  "year": 2026,
  "scannedAt": "2026-11-23T03:39:26.927Z",
  "newResults": [
    {
      "athlete": {
        "contact_id": "MÃ VĐV, CHỮ HOA",
        "athlete_id": "id trong bảng athletes, null nếu là VĐV mới",
        "full_name": "...", "country_code": "VN", "gender": "M"
      },
      "race": {
        "ironman_event_id": "MÃ GIẢI",
        "race_name": "2026 IRONMAN Malaysia",
        "event_date": "2026-11-21T00:00:00Z",
        "distance_type": "140.6",
        "in_db": false
      },
      "row": "kết quả của buildResultRow(null, null, dòng_kết_quả)"
    }
  ],
  "excluded": []
}
```

Bản thật để đối chiếu: `archive/sync-delta-plan-2026-11-23.raw.json`.

## Các cách đã thử

| Cách | Kết quả |
|---|---|
| Quét từng VĐV rồi bổ sung từ kết quả toàn giải | Đầy đủ nhất, là quy trình hiện tại. Đang bị chặn |
| So `ResultCount` hoặc điểm để đoán ai có kết quả mới | Bỏ sót (từng sót 4 VĐV ở Kona) |
| Chạy tự động hằng tuần trên cloud | Không thành công, đã tắt. Script cũ ghi thẳng DB, không qua duyệt |

## Việc agent cần đề xuất

Đề xuất cho anh Nghĩa cách cập nhật giải mới, nêu rõ công sức mỗi lần, độ đầy đủ và rủi ro. Các hướng có thể cân nhắc:

- **Thử lại quy trình cũ** với nhịp chậm hơn, nếu Ironman đã hết chặn.
- **Nhập từ file:** anh Nghĩa tự mở và lưu kết quả toàn giải bằng trình duyệt, script chuyển file thành `sync-delta-plan.json`. Chỉ cần 1 file mỗi giải, cộng mã giải và ngày thi. Script này chưa viết.
- **Xin Ironman quyền dùng dữ liệu**, bền vững nhất.

Dù chọn cách nào:

- Không giả trình duyệt, đổi IP hay dùng dịch vụ vượt Cloudflare.
- Luôn có bước xem trước, duyệt và sao lưu trước khi ghi DB.
- Thử trước với giải đã có trong DB, ví dụ IRONMAN Malaysia 2026 (mã `d5c48d6f-9ad3-468b-8f6e-71653184fbac`): phải ra đúng 7 VĐV VN, 4 người hoàn thành và 3 DNF.
- Viết code thì gửi pull request để Hưng duyệt.
