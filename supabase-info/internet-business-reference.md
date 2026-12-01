# Internet doanh nghiệp VNPT

Nguồn: `VNPT internet doanh nghiệp.xlsx` do người dùng cung cấp, sheet `Trang_tính1`. Toàn bộ giá trong các bảng gốc chưa VAT. Catalog: `internet-business-data.js`; bản chép các ô dùng để đối chiếu nằm trong `tests/fixtures/internet-business-source.json`. Không sửa dữ liệu Supabase hoặc CSV hiện có.

## Tổ chức giao diện

Mục Internet có hai tab Gia đình / Doanh nghiệp. Gia đình chứa nguyên các bảng Home, các lựa chọn khu vực, kỳ thanh toán, phí lắp và cột tích hợp hiện có. Doanh nghiệp dùng trạng thái và giá riêng; đổi qua lại hai tab giữ các lựa chọn, chọn lại dịch vụ Internet trở về Gia đình và đặt lại cấu hình doanh nghiệp.

Tab Doanh nghiệp mặc định giá Hiện hành, kỳ tháng. Theo xác nhận người dùng, Internet tính VAT cố định 10%; đã bỏ nút chọn VAT, tổng tiền và báo giá luôn dùng 10%, độc lập với lựa chọn thuế ở dịch vụ CNTT. Bộ chọn kỳ dùng nhãn tổng quát 1 tháng / 6–7 tháng / 12–14 tháng; từng dòng và báo giá ghi chính xác nhãn kỳ của bảng nguồn. Phí lắp và IP mua thêm mặc định tắt/0. Có tìm tên gói. Các nhóm không có mức giá đang chọn không hiện, không tự suy ra giá ưu đãi còn thiếu.

## Các nhóm dữ liệu

| Nhóm | Dòng Excel | Số cấu hình | Đang cung cấp |
| --- | --- | ---: | ---: |
| FiberIoT / FiberXtra | 5–12 và ảnh bổ sung | 9 | 6 |
| FiberEco / Fiber / FiberVip | 17–30 | 14 | 14 |
| FiberS / FiberWifi / Fiber Pro | 36–42 | 7 | 7 |
| FiberOn | 48–51 | 4 | 1 |
| FiberM | 57–59 | 3 | 3 |
| Tổng | | 37 | 31 |

Sáu cấu hình ghi dừng từ 15/08: FiberIoT1, FiberIoT2, FiberXtra1, FiberOn1 và hai cấu hình FibeOn2 (IP động/IP tĩnh). Mặc định ẩn; bật Hiện gói đã dừng để tra lịch sử, không cho sao chép báo giá bán mới. Giữ tên `FibeOn2` đúng nguồn và ghi thêm loại IP để phân biệt hai dòng.

Trên giao diện, nhóm 14 gói Eco/Fiber/VIP được tách thành FiberEco (5 gói), Fiber (5 gói) và FiberVip (4 gói), theo tên thương mại. Đây là nhóm hiển thị riêng; vẫn dùng đúng các cột giá của bảng nguồn Eco/Fiber/VIP, không đổi giá hoặc điều kiện.

Các nhóm còn lại được tách tương tự thành FiberIoT, FiberXtra, FiberS, FiberWifi, Fiber Pro; FiberOn và FiberM tiếp tục là nhóm riêng. FiberIoT chỉ có gói đã dừng nên hiện khi bật lựa chọn tương ứng. Mỗi cấu hình chỉ nằm trong một nhóm; phân nhóm hiển thị không thay bộ cột giá gốc.

Thứ tự hiển thị: FiberEco → FiberWifi → Fiber Pro → FiberS → FiberXtra → FiberOn → Fiber → FiberVip → FiberM. FiberIoT ở cuối khi bật các gói đã dừng.

Từng tiêu đề nhóm là nút mở/thu gọn các gói con, mặc định thu gọn và có hiển thị số gói. Có thể mở nhiều nhóm để so sánh. Khi tìm tên gói, các nhóm kết quả tự mở; khi tích Hiện IP & thiết bị, mở tất cả nhóm để thấy toàn bộ ghi chú. Thu gọn nhóm không xóa lựa chọn IP, kỳ hoặc giá. Chọn lại dịch vụ đặt lại trạng thái thu gọn.

## Cột giá sử dụng

| Nhóm | Hiện hành | Phân cấp | Y tế / GD / Sở BN | DN MTL |
| --- | --- | --- | --- | --- |
| FiberIoT/Xtra | H/I/J | K/L/M | N/P/Q | Không có |
| Eco/Fiber/VIP | K/L/M | N/P/Q | R/S/T | U/V/W, chỉ Eco1–4 có số |
| S/Wifi/Pro | H/I/J | K/L/M | Không có | Không có |
| FiberOn | I/J/K | Không có | L/M/N; bảng nhóm này ghi riêng Y tế | Không có |
| FiberM | F/G/H | I/J/K | Không có | Không có |

Mỗi bộ ba cột lần lượt là tháng / kỳ ngắn / kỳ dài. Không lấy các cột Y/AB hoặc U10:V13 là số đã quy đổi VAT để cộng VAT lần nữa. Các cột phụ không có tiêu đề rõ ràng không được suy diễn thành mức giá mới.

### Xác nhận của người dùng

- Cập nhật ảnh ngày 01/12/2026: bổ sung FiberXtra1.5, 400 Mbps, IPv4 động, 01 subnet/56 LAN IPv6 tĩnh, XGSPON. Giá đã VAT 10%: 350.000đ/tháng, 2.100.000đ/kỳ 6/7 tháng, 4.200.000đ/kỳ 12/13/14 tháng. Không áp dụng CKTM nên luôn dùng giá hiện hành; ảnh không ghi băng thông quốc tế nên để trống. Dữ liệu bổ sung ngoài 36 dòng Excel gốc.
- FiberXtra2 cập nhật 500 Mbps, IPv6 01 subnet/56 LAN tĩnh, XGSPON và nhãn kỳ 6/7, 12/13/14 tháng. Theo xác nhận người dùng, giữ nguyên toàn bộ giá và CKTM hiện có, bao gồm mức riêng Y tế/GD/Sở ban ngành. Giá hiện hành đã VAT vẫn là 550.000 / 3.300.000 / 6.600.000đ; các thông số không được thay thế trong ảnh giữ dữ liệu cũ.
- FiberEco1 ghi Không phân cấp là chương trình giảm đã hết: luôn dùng giá hiện hành 320.000 / 1.920.000 / 3.840.000đ trước VAT, kể cả khi đang chọn chế độ Phân cấp, Y tế hoặc DN MTL. Bảng và báo giá ghi rõ giá hiện hành. Không dùng các ô giảm cũ N17/U17.
- FiberOn3 giữ từng giá nguồn: tháng 1.727.272,727…đ; kỳ 7 tháng 15.000.000đ; kỳ 14 tháng 30.000.000đ, trước VAT. Không tự sửa thành 6/12 lần giá tháng. Giá riêng Y tế giữ các ô L51/M51/N51 theo nguồn.
- IP tĩnh mua thêm cộng một lần vào báo giá, không nhân số tháng hoặc số phiên.

FiberEco2 có mức Phân cấp tháng tối thiểu 350.000đ, dùng đúng số này thay vì tự giảm theo phần trăm. Fiber Pro chỉ bán kỳ 6/13 tháng; ô giá tháng được giữ trong catalog để đối chiếu nhưng không được báo giá tháng. Các kỳ của nhóm FiberM còn ghi 6/7 và 12/13/14 tháng nên giữ nguyên nhãn, không tự khẳng định số tháng tặng.

## Tốc độ, IP và thiết bị

Ưu tiên tốc độ cập nhật T3/2025: Xtra cột D, Eco/Fiber/VIP cột E, S/Wifi cột D, On cột F. Nếu ô có dạng `400/8`, giữ nguyên chuỗi cập nhật và hiển thị 400 Mbps trong nước, 8 Mbps quốc tế. Cột quốc tế gốc vẫn lưu để đối chiếu nguồn, ví dụ FiberEco4 400/8 so với cột cam kết cũ 7, FiberS2 800/6 so với cột cũ 5. Theo yêu cầu rút gọn, không hiển thị dòng Quốc tế ở cột gốc trên giao diện.

Trong chi tiết IP & thiết bị, IPv4 màu xanh dương, IPv6 xanh lá, Mesh tím, các đường dự phòng xanh ngọc; điều kiện giá màu cam nâu với vạch nét đứt. Giữ nguyên nội dung và thông số, dùng màu nhất quán ở mọi gói.

Ô Hiện IP & thiết bị ở bên phải cùng dòng IP tĩnh mua thêm, mặc định bỏ chọn. Tích vào mở ghi chú của tất cả gói đang hiển thị và những gói xuất hiện sau khi đổi bộ lọc; bỏ tích thu gọn lại. Phần IP mua thêm mở riêng bằng nút bên trái, không thay số lượng hoặc mức giá IP khi đóng/mở. Chọn lại dịch vụ Internet đặt lại hai điều khiển thu gọn.

Xtra ghi quốc tế giới hạn; các bảng khác ghi cam kết. FiberM dùng tốc độ mỗi phiên và số phiên đồng thời, không tự gán tốc độ quốc tế. IP v4/v6, dự phòng 4G/5G/FiberVNN và Mesh được lấy đúng từng dòng. Ô trống không tự điền từ gói liền kề.

Theo xác nhận người dùng ngày 24/11/2026, chỉ trang bị Mesh 6: FiberWifi1 gồm 01 thiết bị Mesh 6, FiberWifi2 và FiberWifi3 gồm 02 thiết bị Mesh 6; Fiber Pro giữ 03 thiết bị Mesh 6. Bỏ phương án Mesh 5 khỏi catalog đang bán và bộ lọc; chi tiết thiết bị và báo giá sao chép dùng nội dung Mesh 6. Giá gói giữ nguyên; fixture Excel vẫn giữ nguyên nội dung nguồn để đối chiếu lịch sử.

File có danh sách gói dùng thử nhưng không nêu thời gian, giá hoặc điều kiện miễn phí cụ thể; không tự tạo nút miễn cước.

## VAT và khoản cộng thêm

Phí lắp: 272.727đ/thuê bao chưa VAT theo ô A1, chỉ cộng khi chọn, một lần; VAT 10% làm tròn thành 300.000đ.

| IP mua thêm | Hiện hành, chưa VAT | Phân cấp, chưa VAT |
| --- | ---: | ---: |
| 1 địa chỉ IP tĩnh | 200.000 | 160.000 |
| Block 8 địa chỉ | 500.000 | 400.000 |
| Block 16 địa chỉ | 1.000.000 | 800.000 |
| Block 32 địa chỉ | 2.000.000 | 1.600.000 |

Chế độ giá IP riêng, mặc định Hiện hành; không tự áp chế độ ngành của gói Internet vào IP. Số lượng là số nguyên không âm. Để trống hiểu là 0. Nhập không hợp lệ chặn tổng và sao chép để tránh báo giá thiếu IP.

Giá IP hiển thị dưới từng loại và tổng IP cạnh nút mua thêm đã gồm VAT 10%. Ví dụ 1 địa chỉ WAN tĩnh hiển thị 220.000đ hiện hành hoặc 176.000đ phân cấp. Dữ liệu và `businessIpSubtotal` vẫn giữ giá chưa VAT để tổng thanh toán chỉ cộng thuế một lần.

Mỗi ô số lượng IP có nút −/+ để thao tác trên điện thoại, đồng thời vẫn nhập tay và dùng bàn phím được. Nút giảm bị khóa ở 0; mỗi lần nhấn thay đổi một đơn vị và cập nhật tổng/báo giá từ cùng dữ liệu số lượng.

Tổng = làm tròn đến đồng một lần của `(giá đúng kỳ trong nguồn + phí lắp nếu chọn + tổng IP mua thêm) × (100 + VAT) / 100`. Giữ số lẻ của các gói Fiber Pro, FiberM2/M3, FiberOn3, FiberIoT1 trong suốt phép tính; chỉ định dạng phần hiển thị đến đồng. Không nhân giá kỳ dài từ giá tháng, không nhân khoản cộng thêm theo số phiên hoặc thời hạn. Các giá Gia đình đã VAT và kỳ 12–13 tháng không tham gia phép tính Doanh nghiệp.

Báo giá sao chép ghi tên/loại IP của gói, kỳ, mức giá thực tế, tổng đã VAT, khoản lắp/IP đã chọn và thông số đi kèm. Gói đã dừng hoặc kỳ/mức giá không có trong file không tạo báo giá.
