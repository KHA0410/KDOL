# Internet Leased Line

Nguồn: `327 TTKD HCM-DH_internet truc tiep tu 01.09.2023.pdf`, VB 327/TTKD HCM-ĐH ngày 05/09/2023, áp dụng từ 01/09/2023. Bảng giá ở trang PDF 9–10; cấu trúc giá, nội suy và IP ở trang 10–12; hòa mạng ở trang 2. Chưa xác nhận các văn bản thay thế sau đó.

## Vị trí và dữ liệu

Mục `Internet Leased Line`, ID `leased-line`, nằm ngay sau Internet trong Băng rộng cố định. Catalog cục bộ bổ sung khi tải dịch vụ, tránh trùng khi máy chủ đã có ID này. Không ghi vào Supabase hoặc sửa CSV.

`leased-line-data.js` giữ nguyên 240 giá chưa VAT: 30 tốc độ, hai loại kênh, bốn kỳ 1/3/6/12 tháng. `tests/fixtures/leased-line-source.json` giữ các dòng và thứ tự cột của PDF. Tái nhập bằng `python scripts/import-leased-line.py <source.pdf>` với PyMuPDF.

Theo xác nhận của người dùng, luôn hiển thị cả giá trước VAT và giá đã gồm VAT 10%. Thuế cố định cho Leased Line, độc lập với VAT dịch vụ CNTT hoặc Internet khác. Chỉ làm tròn tổng sau khi cộng cước kênh, IP theo kỳ và hòa mạng. VAT hiển thị là chênh lệch tổng sau VAT với tổng trước VAT đã làm tròn.

Từng dòng cước kênh, IP mua thêm và hòa mạng trong báo giá hiển thị cặp Chưa VAT / Gồm VAT 10%. Đơn giá IP và lựa chọn phí hòa mạng cũng ghi cả hai mức. Nội dung sao chép giữ hai mức cho từng khoản, cùng tổng trước VAT, tiền thuế và tổng thanh toán.

Kỳ thanh toán dùng thanh kéo từ 1 đến 12 tháng, bước 1 tháng, hiển thị số tháng đang chọn bên phải. Hỗ trợ chuột, cảm ứng và bàn phím theo điều khiển range gốc của trình duyệt. Các kỳ 1/3/6/12 giữ nguyên giá gói trong PDF; kỳ 2/4/5/7/8/9/10/11 quy đổi bằng giá một tháng × số tháng, không tự suy ra ưu đãi kỳ dài. Giao diện, bảng giá và nội dung sao chép ghi rõ giá quy đổi. Catalog vẫn chỉ giữ bốn cột kỳ nguồn để bảo toàn 240 giá gốc; các kỳ bổ sung do bộ tính xử lý. IP mua thêm nhân đúng số tháng đã chọn, hòa mạng thu một lần nếu kỳ dưới 3 tháng và không có cam kết từ 3 tháng.

## Công thức

- Kênh trong nước/quốc tế riêng: lấy đúng giá tốc độ và kỳ trong nguồn.
- Kết hợp: lấy giá quốc tế theo kỳ, cộng trong nước ở mức 30.000đ/Mbps/tháng khi tốc độ trong nước ≤100 Mbps hoặc trên 100 đến 300 Mbps với tỷ lệ trong nước/quốc tế ≤40. Nhân riêng phần mua kèm với số tháng. Ngoài điều kiện đó cộng giá trong nước theo bảng cùng kỳ.
- Tốc độ giữa hai mốc: nội suy tuyến tính theo đúng hai giá của kỳ đang chọn. Trên 2.500 Mbps: giá mốc 2.500 / 2.500 × tốc độ cần tính. Không nhận tốc độ dưới 1 Mbps.
- Giữ nguyên giá trong nước 900 Mbps là 36.065.000đ/tháng và 1.000 Mbps là 35.715.000đ/tháng. Không tự làm cho giá tăng dần theo tốc độ.
- IP đi kèm: chọn một block 8 IPv4 hoặc một subnet /56 IPv6. IP mua thêm tính riêng, không trừ block đi kèm vào số lượng nhập.
- IPv4 mua thêm: `min(n,4) × 500000 + max(n−4,0) × 800000` đồng/tháng; IPv6 mua thêm: số subnet ×100000 đồng/tháng. Nhân cả hai với số tháng thanh toán. IPv4 mua thêm cần khảo sát khả năng cung cấp.
- Hòa mạng đã bao gồm khi mua kỳ ≥3 tháng hoặc cam kết ≥3 tháng. Với kỳ tháng không cam kết, phải chọn một trong năm mức 1–5 triệu đồng chưa VAT; thu một lần. Không mặc định miễn phí khi chưa có lựa chọn.

Ví dụ quốc tế 10 Mbps + trong nước 100 Mbps: tháng là 10.245.000đ trước VAT; kỳ 3 tháng là 30.082.950đ trước VAT, 33.091.245đ sau VAT 10%, chưa thêm IP.

## Thuê ngắn ngày

Theo mục 5.4, trang PDF 3, thêm lựa chọn Theo tháng / Thuê ngắn ngày. Ngày bắt đầu và kết thúc đều được tính là ngày sử dụng; phép tính dùng ngày lịch UTC để không lệch số ngày do múi giờ/DST.

- Trong cùng một tháng: phải ngắn hơn trọn tháng đó. Tháng 31 ngày có thể thuê 30 ngày nếu chưa trọn tháng. Tháng 2 năm nhuận lấy đúng 29 ngày.
- Qua hai tháng liên tiếp: phải dưới 30 ngày, tính cả hai đầu mút. Không nhận khoảng thuê từ 30 ngày trở lên qua hai tháng hoặc khoảng qua nhiều tháng.
- Giá tháng tham chiếu luôn lấy kỳ 1 tháng, gồm đúng quy tắc ghép quốc tế/trong nước hoặc nội suy hiện có; không dùng kỳ 3/6/12 đang lưu ở chế độ theo tháng.
- Cộng dồn các bậc: ngày 1–2 mỗi ngày bằng 1/10 giá tháng; ngày 3–10 là 1/20; ngày 11–14 là 1/25; từ ngày 15 là 1/D, với D là số ngày thực tế trong tháng nếu thuê cùng tháng, hoặc 30 nếu qua hai tháng. Không áp cùng một mức cho toàn bộ số ngày và không chặn tổng cước ở giá một tháng.
- Hòa mạng ngắn ngày luôn thu một lần theo mức 1–5 triệu đồng; lựa chọn cam kết/miễn hòa mạng đang lưu ở chế độ tháng không áp sang ngắn ngày.
- Theo xác nhận người dùng ngày 23/11/2026, ngắn ngày trước mắt chỉ tính cước kênh và hòa mạng, cộng VAT 10%. IP mua thêm báo riêng và được ghi rõ chưa nằm trong tổng; IP đi kèm vẫn được chọn. Khi quay về Theo tháng, cấu hình IP và kỳ/cam kết cũ vẫn giữ nguyên.
- Hiển thị tổng số ngày, hai ngày thuê, chi tiết số ngày và giá từng bậc trước/sau VAT. Bảng giá công bố chuyển sang giá tháng tham chiếu; nội dung sao chép ghi thời gian thuê, các bậc, mẫu số, hòa mạng và phần IP mua thêm báo riêng.

Ví dụ quốc tế 10 Mbps, 15 ngày từ 22/05 đến 05/06: cước kênh = 7.245.000 × (2/10 + 8/20 + 4/25 + 1/30) = 5.747.700đ. Hòa mạng 1 triệu đồng: cộng trước VAT 6.747.700đ, sau VAT 10% là 7.422.470đ, chưa IP mua thêm.

## Phạm vi báo giá

Phiên bản này tính giá công bố theo tháng hoặc ngắn ngày, hòa mạng và VAT; IP mua thêm tự động tính cho gói theo tháng. Hỗ trợ chọn tốc độ từ bảng, tìm tốc độ, mở máy tính từ giá và sao chép báo giá. Dữ liệu sai/thiếu chặn tổng tiền và sao chép. Chọn lại dịch vụ hoặc Đặt lại khôi phục cấu hình ban đầu.

Phần tháng đầu/cuối không tròn tháng của hợp đồng theo tháng, dự phòng và CKTM có phần tra cứu chính sách; chưa tự động tính. Tài liệu 327 chưa định nghĩa phân loại A/B/C; cần bổ sung căn cứ trước khi áp CKTM tự động. Phạm vi CKTM cho phần mua kèm/IP cũng cần xác nhận. Báo giá sao chép ghi rõ giá công bố, thời gian áp dụng, trước/sau VAT, IP đi kèm, phí định kỳ/một lần và các khoản thiết bị/cáp chưa bao gồm.

Kiểm tra: `node --test tests/leased-line-pricing.test.cjs` đối chiếu 240 ô nguồn, VAT, ranh giới ghép kênh, nội suy, IP bậc thang, hòa mạng, dữ liệu sai, vị trí dịch vụ và nội dung sao chép.
