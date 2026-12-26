# Rà soát giải IRONMAN 22/11–26/12/2026

Lịch gốc: [IRONMAN World Championship](https://www.ironman.com/races/im-world-championship-kona/qualifying-events-2027) và [IRONMAN 70.3 World Championship](https://www.ironman.com/races/im703-world-championship-2027/qualifying-events-2027). Phạm vi 140.6/70.3 cá nhân. 70.3 Taupō tháng 12 không nằm trong danh sách này và giải tháng 12 đã được công bố tạm dừng; không gộp vào các giải đã xác nhận tổ chức.

| Ngày | Giải | VNM quan sát được | Nguồn |
|---|---|---:|---|
|22/11|IRONMAN Cozumel|1|[UNPACE](https://unpace.cc/en/race/ironman-cozumel/2026)|
|22/11|70.3 Mossel Bay|0 tìm thấy|[UNPACE](https://unpace.cc/en/race/ironman-70-3-mossel-bay/2026)|
|29/11|IRONMAN Valdivia|0 tìm thấy|[UNPACE](https://unpace.cc/race/ironman-valdivia/2026)|
|29/11|70.3 Valdivia|0 tìm thấy|[UNPACE](https://unpace.cc/en/race/ironman-70-3-valdivia/2026)|
|29/11|70.3 Cartagena|0 tìm thấy|[UNPACE](https://unpace.cc/en/race/ironman-70-3-cartagena/2026)|
|29/11|70.3 Aracaju-Sergipe|0 tìm thấy|[UNPACE](https://unpace.cc/en/race/ironman-70-3-aracaju-sergipe/2026)|
|05/12|IRONMAN Oman|chưa xác minh|[SportStats](https://sportstats.one/event/ironman-oman/leaderboard/147341), [IronSplits](https://www.ironsplits.com/events/race/IRM-OMAN-2026)|
|06/12|IRONMAN Western Australia|8|[UNPACE](https://unpace.cc/en/race/ironman-western-australia/2026), [SportSplits](https://www.sportsplits.com/races/ironman-western-australia-2026)|
|06/12|70.3 Western Australia|chưa xác minh|[SportSplits](https://www.sportsplits.com/races/ironman-western-australia-2026/events/2/), [TriTimes](https://www.tritimes.org/race/im703-western-australia-2026)|
|06/12|70.3 Veracruz|0 tìm thấy|[UNPACE](https://unpace.cc/race/ironman-70-3-veracruz/2026)|
|06/12|70.3 La Quinta|2|[UNPACE](https://unpace.cc/race/ironman-70-3-la-quinta/2026)|
|11/12|70.3 Bahrain|1|[UNPACE](https://unpace.cc/en/race/ironman-70-3-bahrain/2026)|
|13/12|70.3 Florida|1|[UNPACE](https://unpace.cc/race/ironman-70-3-florida/2026)|

UNPACE có bảng kết quả công khai, một số trang có kết quả tracker chưa chính thức. Có thể có dòng thiếu quốc tịch, trạng thái thay đổi và DNS/DNF/DQ chưa đủ. Số quan sát không phải tổng chắc chắn. SportStats/Oman có bảng nhiều người với cờ quốc gia nhưng chưa tìm thấy bộ lọc quốc tịch; IronSplits/Oman hiển thị 1.035 bản ghi nhưng không có cột quốc tịch. SportSplits/70.3 WA có bảng nhưng chưa kiểm tra được toàn bộ quốc tịch. Không suy ra "0" cho 2 giải này.

## Nguồn dữ liệu và khả năng tự động

| Nguồn | Kết quả kiểm tra | Bản công cụ này |
|---|---|---|
| UNPACE | Bảng công khai; UUID hồ sơ đã kiểm chứng với vài mã Contact ID; chưa tìm thấy API tài liệu hóa cho kết quả toàn giải/cơ chế cấp phép tự động. | Chỉ bằng chứng tra cứu, chưa bật quét tự động. |
| SportStats.one | Bảng chi tiết; [điều khoản](https://sportstats.one/help/terms) giới hạn sao chép/thu thập hàng loạt, không thấy feed kết quả công khai được phép. | Không scrape; chỉ tra cứu/đối chiếu. |
| SportSplits / MultiSport Australia | Bảng kết quả, BIB và split; không xác minh được API kết quả đầy đủ/cơ chế sử dụng tự động. | Chưa bật. |
| Metrica.fit | [API công khai](https://www.metrica.fit/developers) miễn phí cho mục đích phi thương mại và ghi nguồn: race guides, event/qualification, không tài liệu hóa API toàn bộ kết quả cá nhân bao gồm DNF/DNS/DQ. [Điều khoản](https://www.metrica.fit/terms). | Chỉ tham khảo; không dùng suất vòng loại thay cho full results. |
| IronSplits | Bảng riêng có kết quả/splits, thiếu quốc tịch trong bảng Oman. Không xác minh quyền/API cho dữ liệu hàng loạt. | Chưa bật. |
| IRONMAN API cũ | Đã được Mac kiểm tra, nhận 403. Theo AGENTS.md không tìm cách vượt. | Khóa; không gọi lại. |
| Feed JSON đối tác đã được duyệt | Chưa có feed thật xác minh. | Adapter có sẵn, disabled mặc định. |

## 13 bản ghi đã tìm được

| Giải | Tên theo nguồn | AG | Bơi | Đạp | Chạy | Finish/trạng thái |
|---|---|---|---|---|---|---|
|Cozumel|Nam Nguyen|M40–44|1:13:25|6:30:36|5:40:01|13:44:19|
|Western Australia|Nguyen Phuong Dao|M40–44|1:14:43|5:14:02|3:41:11|10:20:21|
|Western Australia|Ngoc Dau Huy|M40–44|1:15:21|5:21:51|4:09:16|10:57:01|
|Western Australia|Thinh Nguyen|M40–44|1:27:50|5:37:21|3:53:06|11:10:52|
|Western Australia|Nguyen Quach|M30–34|1:34:08|5:26:15|4:09:18|11:29:28|
|Western Australia|Bui Binh|M40–44|1:50:42|5:46:52|4:07:34|12:01:46|
|Western Australia|Anh Van|M45–49|1:17:45|5:43:50|5:21:22|12:43:09|
|Western Australia|Minh Truong Tran|M45–49|1:25:40|6:56:33|5:52:39|14:31:30|
|Western Australia|Duc Le Anh|M50–54|1:53:00|6:31:08|6:21:12|15:23:22|
|La Quinta|Minh Khang Le|M25–29|0:55:31|3:13:42|—|DNF|
|La Quinta|Tien Dinh|M40–44|—|—|—|DNS|
|Bahrain|Thinh Phan Quang|M30–34|1:17:15|2:54:52|2:54:46|DNF|
|Florida|Ryan Tran|M18–24|—|—|—|DNF|

Không xếp hạng hoặc tính lại T1/T2 bằng chênh lệch thời gian. Không dùng mã giả, không tạo dữ liệu trùng. Chưa ghi Supabase.
