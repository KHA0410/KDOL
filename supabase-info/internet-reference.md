# Bổ sung gói Internet Home Cam

## Dừng phát triển mới từ 01/12/2026

Theo ảnh văn bản người dùng cung cấp, bỏ khỏi danh sách Internet các gói có thành phần MyTV S/S1/S2, gồm HomeTV_B, HomeTV Slay (TP.HCM), Home Cam Mật và Home Cam Sành. Home Slay_M đã được khôi phục theo xác nhận ngày 07/12/2026 vì chỉ còn Mesh, không có MyTV. Các gói dừng bán bị ẩn ở mọi kỳ thanh toán, bộ lọc và khu vực; không xuất hiện trong so sánh giá hoặc bảng Internet + Di động. Không thay giá lưu trong Supabase/CSV.

Trong mục Truyền hình, MyTV S/S1/S2 vẫn giữ thông tin tra cứu và chữ **Dừng bán**, kèm chú thích hiệu lực 01/12/2026; mặc định ẩn, tích **Hiện gói dừng bán** để xem lại. Tìm kênh vẫn tuân theo ô tích này; khi ẩn lại, phần chi tiết chỉ hiển thị gói đang hiện. Mở lại dịch vụ MyTV đặt lại trạng thái ẩn. Home Slay thuần Internet, Home Slay_F kèm Camera và các gói MyTV Flexi/Film/VIP tiếp tục hiển thị giá.

Mục Internet nay có hai tab Gia đình (các gói Home hiện có) và Doanh nghiệp. Dữ liệu doanh nghiệp được tách trong `internet-business-data.js`, không dùng giá/kỳ/VAT của các gói Home. Chi tiết nguồn Excel, giá và các xác nhận của người dùng: [internet-business-reference.md](internet-business-reference.md).

Nguồn: ảnh bảng giá do người dùng cung cấp. Cột giá đầu tiên tương ứng Ngoại thành, cột tiếp theo Nội thành, đối chiếu với hai gói đã có trong CSV và ứng dụng: Home Cam 1 = 215.000/255.000đ, Home Cam 1 (+1 Mesh) = 230.000/270.000đ mỗi tháng.

| Gói 300 Mbps | Ngoại thành | Nội thành | Tích hợp theo ảnh |
| --- | ---: | ---: | --- |
| Home Cam Canh | 195.000đ/tháng | 240.000đ/tháng | 01 Camera Indoor và Cloud (1 ngày), theo yêu cầu đính chính |
| Home Cam Sành | 235.000đ/tháng | 255.000đ/tháng | 1 Mesh, 1 Camera Indoor lưu trữ 1 ngày, MyTV S1 (App) hoặc MyTV S2 (App), theo xác nhận bổ sung của người dùng |
| Home Cam Mật | 220.000đ/tháng | Không áp dụng | 1 Camera Indoor, Cloud 1 ngày, MyTV App |

Các gói được bổ sung cục bộ qua `internet-data.js`, hiển thị ở bảng Internet phía trên. Giá Home Slay_M, Home Slay_F và Home Cam Sành hiển thị ở cột +1 Mesh, cột Mặc định để trống, thông qua `configurationOverrides`. Giữ nguyên giá gói vì Mesh đã nằm trong quyền lợi, không tính thêm tiền thiết bị. Home Cam Canh và Home Cam Mật giữ cột Mặc định; không tự tạo giá +2 Mesh.

Home Cam Mật chỉ được thêm ở Ngoại thành theo xác nhận người dùng; tốc độ 300 Mbps, không tự tạo giá hoặc quyền lợi cho Nội thành. Gói gồm Camera, Cloud 1 ngày, MyTV(S1/S2) và Family Safe / GreenNet theo xác nhận bổ sung; không có Mesh. Bảng dưới giữ tên Gói Internet + Di động và chỉ có các gói di động như trước.

Theo xác nhận mới nhất của người dùng, Home Cam Canh, Home Cam Sành và Home Cam Mật đều có Family Safe / GreenNet. Hiển thị trong phần tích hợp và tooltip, dùng màu xanh lá theo quy ước chung; Home Cam Mật vẫn chỉ có ở Ngoại thành. Cấu hình ngoại lệ theo tên gói trong `withoutFamilyBenefitNames` chỉ còn Home Slay và Home X, áp dụng cả bản ghi bổ sung lẫn bản ghi máy chủ.

Hai gói được đánh dấu Ưu đãi theo yêu cầu người dùng: nền vàng, nhãn Ưu đãi và xếp cùng nhóm ưu đãi ở đầu bảng, áp dụng cả hai khu vực qua `promotionPlanNames`. Đây là phân nhóm hiển thị, không tự giảm giá hoặc thêm quyền lợi.

Khi tải dữ liệu, chỉ thêm gói còn thiếu theo khu vực/nhóm cấu hình và tên gói (bỏ hậu tố tốc độ, chuẩn hóa khoảng trắng và chữ hoa/thường). Nếu máy chủ đã có gói tương ứng thì giữ giá bản ghi máy chủ; chỉ đính chính nội dung/tốc độ đã được yêu cầu trong `planCorrections`. Không ghi vào Supabase, không sửa bản CSV xuất hoặc giá Home Cam 1 và Home Cam 1 +1 Mesh.

## Bổ sung theo Excel và yêu cầu ngày 17/11/2026

Chỉ thực hiện ba gói bổ sung và hai đính chính được người dùng chỉ định sau khi đối chiếu phần giá từ 01/08/2026 trong `VNPT Internet.xlsx`:

| Gói | Nội thành | Ngoại thành | Cột giá | Thành phần |
| --- | ---: | ---: | --- | --- |
| Home Slay | 200.000đ/tháng | 200.000đ/tháng (bổ sung 07/12/2026) | Mặc định | 300 ULM, Internet lẻ |
| Home TV One | 255.000đ/tháng | 230.000đ/tháng | Mặc định | 300 Mbps, MyTV Flexi + 1 Camera Indoor, Cloud 1 ngày |
| Home X | 990.000đ/tháng | 990.000đ/tháng | +1 Mesh 6 | 2.500 Mbps, MyTV nâng cao App + 1 Mesh 6 |

Home Cam Canh sửa Cloud 3 ngày thành 1 ngày ở cả hai khu vực. HomeTV VIP 3 sửa tốc độ hiển thị từ 500 ULM thành 1 Gbps ở cả hai khu vực, giữ giá 400.000/360.000đ và cột +1 Mesh. Các đính chính áp dụng cả dữ liệu máy chủ thông qua cấu hình cục bộ, không thay giá các gói này. Home Slay_M được bổ sung vào Ngoại thành theo xác nhận tiếp theo ngày 07/12/2026. Không thêm Family Safe / GreenNet vào Home Slay và Home X khi nguồn không nêu.

Theo xác nhận bổ sung ngày 07/12/2026, Home Slay_F bán được ở cả Nội thành và Ngoại thành với cùng giá 215.000đ/tháng và cấu hình 300 ULM + 1 Mesh + 1 Camera Indoor, Cloud 1 ngày. Bổ sung bản ghi Ngoại thành trong `internet-data.js`, giữ cột +1 Mesh và cách tính kỳ thanh toán/phí lắp đặt hiện có như Nội thành. Trong bảng Ngoại thành, thứ tự mới nhất là Home 1_M → Home Slay → Home Slay_M → Home Slay_F.

Theo xác nhận mới nhất cùng ngày, tất cả gói Home Slay đều bán ở Nội thành và Ngoại thành với cùng cấu hình và mức giá: Home Slay 200.000đ/tháng (300 ULM, Internet lẻ), Home Slay_M 210.000đ/tháng (300 ULM + 1 Mesh), Home Slay_F 215.000đ/tháng (cấu hình nêu trên). Home Slay_M bỏ hoàn toàn lựa chọn MyTV, được khôi phục trong bảng giá, bộ lọc, so sánh và báo giá; giá nằm ở cột +1 Mesh. Ở Ngoại thành, xếp bốn gói đầu bảng theo thứ tự Home 1_M → Home Slay → Home Slay_M → Home Slay_F; thứ tự Nội thành giữ nguyên.

Theo yêu cầu sắp xếp tiếp theo, Home Slay được đưa vào nhóm Ưu đãi và đứng trước Home Slay_M, Home Slay_F. Home X ở cuối nhóm Home, ngay sau Home 3; Home TV One đứng ngay trước HomeTV 1. `planSortOverrides` chỉ thay vị trí hiển thị, vẫn giữ Home TV One có Camera để tính phí lắp đúng và giữ Home X ở cột +1 Mesh.

Cột Tích hợp phân màu theo thành phần: Mesh màu tím, MyTV màu xanh dương, Camera/Cloud màu cam nâu, Family Safe/GreenNet màu xanh lá. Giữ nguyên các chữ nối "hoặc", "và", dấu ngăn và nội dung; không biến lựa chọn thành đồng thời có cả hai dịch vụ. Áp dụng cùng màu MyTV trong bảng Internet + Di động, không đổi quyền lợi hay giá.

Nhãn MyTV rút gọn theo loại dịch vụ: thường ghi `MyTV(S1/S2)`; nâng cao ghi `MyTV(Flexi1/Flexi2/Film/Film+)` theo đính chính của người dùng. HomeTV 1/2/3 và Home X dùng nhãn nâng cao; lựa chọn bộ lọc tương ứng ghi `Flexi1/Flexi2/Film/Film+`. Home TV One và Home Đỉnh chỉ ghi `MyTV(Flexi)` theo thành phần riêng đã cung cấp. Gói VIP giữ nhãn VIP. Áp dụng trong cột Tích hợp, tooltip và bảng so sánh; không đổi nội dung dữ liệu gốc hoặc giá.

Cách ghi thiết bị thống nhất trong phần tích hợp và tooltip: `1 Mesh`, `2 Mesh`, không hiện số 0 đầu hoặc hậu tố Wi-Fi 6/Mesh 6. Tiêu đề cột dùng `+1 Mesh` / `+2 Mesh`. Camera kèm lưu trữ ghi `1 Camera Indoor(1 ngày)` hoặc `1 Camera Indoor(3 ngày)` theo đúng số ngày của từng gói; giữ số lượng và loại Indoor/Outdoor nếu nguồn có nêu. Đây chỉ là rút gọn nhãn, không đổi thiết bị hoặc chính sách tính phí.

Cụm chọn Nội thành/Ngoại thành nằm bên phải tiêu đề Tính giá nhanh trong cùng thanh tính giá, nút được thu nhỏ và không kéo giãn. Ô Hiện cột tích hợp nằm bên phải tiêu đề Gói Internet; vẫn điều khiển cột ở cả hai bảng. Hai ô phí lắp đặt tiếp tục dùng cùng lựa chọn và cách tính như trước.

Home Cam Sành gồm 1 Mesh, 1 Camera Indoor lưu trữ 1 ngày, MyTV S1/S2 và Family Safe / GreenNet. Gói có `hasCamera = true`, áp dụng phí lắp Camera khi tích chọn. Giữ nguyên giá gói và vị trí ở bảng trên.

Tổng tiền dùng cùng công thức Internet hiện có: giá tháng × 1/3/6/12 tháng, cộng một lần phí lắp Internet 300.000đ nếu tích chọn. Phí lắp Camera 100.000đ chỉ cộng nếu tích chọn và gói thực sự có Camera: bao gồm Home Cam Canh, Home Cam Sành, Home Cam Mật và các gói Camera hiện hữu. Kỳ 12–13 tháng chỉ thu 12 tháng, tặng thêm 1 tháng sử dụng. Không áp thêm VAT hoặc chiết khấu của dịch vụ CNTT vào giá Internet.

## Lưu ý MyTV trong gói tích hợp

Theo nội dung người dùng yêu cầu ghi chú, cuối tab Internet gia đình (sau cả bảng Internet và Internet + Di động) có mục thu gọn mặc định `Lưu ý về MyTV trong gói tích hợp`; bấm tiêu đề để mở/đóng, giữ đầy đủ bốn lưu ý:

Câu chữ trên giao diện được rút gọn theo yêu cầu, vẫn giữ chính sách mua thêm STB, phí/Phụ lục 01, các lựa chọn nội dung, giới hạn và chiều đổi gói, mặc định cho thuê bao mới tại TP.HCM cùng các lựa chọn add-on.

1. Mặc định chỉ có MyTV App; dùng STB tính thêm 50.000đ/STB/tháng theo đính chính mới nhất của người dùng, chi tiết theo Phụ lục 01.
2. HomeTV chọn 1 trong MyTV Flexi 1, Flexi 2, Film, Film+; HomeTV Vip dùng MyTV Vip.
3. Đổi nội dung miễn phí trên EPG, tối đa 1 lần/tháng/thuê bao. Các chiều: Flexi 1 ↔ Flexi 2; Nâng cao plus ↔ NC plus SCTV; Film → Film+ chỉ một chiều.
4. Khách hàng phát triển mới gói tích hợp tại TP.HCM mặc định MyTV Flexi 2; hướng dẫn tự đổi linh hoạt trên EPG giữa 4 gói đồng giá Flexi 1, Flexi 2, Film, Film+ hoặc mua add-on VTVcab, SCTV, Tắt quảng cáo...

Mức phí STB trong ghi chú gói tích hợp đã được người dùng đính chính thành 50.000đ/STB/tháng, đồng nhất với bộ tính MyTV B2C. Bảng MyTV B2B vẫn theo nguồn riêng: phí thuê STB 40.000đ/tháng chưa VAT.

Ảnh chính sách người dùng bổ sung ngày 20/11/2026 được chia thành các mục thu gọn riêng dưới bảng giá Internet gia đình:

- **Dùng thử và kết nối Internet:** Dùng thử các gói có Home Internet, MyTV, Mesh; không áp dụng gói có Camera. Gói không cấp IP tĩnh.
- **Camera Cloud và WiFi Mesh:** Cloud lưu trữ 1 ngày, 4 tài khoản truy cập đồng thời; Mesh gồm 1 thiết bị Mesh 6 mua sắm tập trung (MSTT).
- **Lưu ý về MyTV trong gói tích hợp:** Giữ đủ nội dung MyTV đã ghi chú; bổ sung quy định thành phần MyTV App và mua thêm STB theo chính sách hiện hành.
- **Thiết bị bổ sung và thủ tục dịch vụ:** Mua thêm Mesh, Camera, STB hoặc GTGT (GreenNet, Family Safe...) theo chính sách đơn lẻ; chuyển đổi/đăng ký/hủy gói, chính sách sản phẩm dịch vụ và đối tượng áp dụng theo quy định hiện hành.
- **Thuê bao BRCĐ hiện hữu:** BRCĐ tạm ngưng PSC rồi khôi phục; BRCĐ đã thanh lý/hủy quay lại trong ≤ 6 tháng kể từ ngày thanh lý/hủy, khôi phục mã thuê bao cũ và không thu cước đấu nối hòa mạng; thuê bao có sẵn IMS/MyTV trên cáp quang hoặc khách chuyển từ đồng sang quang; BRCĐ đang hoạt động dịch chuyển/chuyển đổi vị trí lắp đặt. Phần danh sách phụ lục tham chiếu đã bỏ theo yêu cầu người dùng.

Các mục mặc định đóng, có thể mở độc lập. Đây là nội dung ghi chú theo yêu cầu; không sửa thành phần hoặc cách tính giá từng gói trong bảng.

Dưới các ghi chú có liên kết `Tham khảo: Đối tượng khách hàng và kênh bán`. Liên kết mở trang riêng `doi-tuong-khach-hang.html` trong tab mới, gồm 19 nhóm khách hàng theo hai nhóm kênh bán, để hỗ trợ tư vấn. Trang có tìm kiếm không dấu và lọc kênh bán; nội dung vẫn đọc được khi không chạy JavaScript. Theo yêu cầu người dùng, giao diện chỉ ghi tính tham khảo, dùng nhãn `Gói tham khảo`, không hiển thị số trang, số văn bản, phụ lục hoặc thời điểm của nguồn; không liên kết hoặc lưu bản PDF/ảnh trích xuất trong tài nguyên website vì đây là văn bản nội bộ. Chỉ giữ nội dung tham khảo đã biên soạn. Chức năng này không thay đổi giá, quyền lợi hoặc điều kiện lọc gói đang có trong ứng dụng.

## Cập nhật bảng Home1_M / HomeTV_B / Home Slay_M / Home Slay_F

Theo bảng mới người dùng yêu cầu cập nhật tốc độ và thành phần:

- Home Slay_M và Home Slay_F ghi tốc độ `300ULM` theo yêu cầu rút gọn mới nhất, áp dụng qua `planCorrections` vào dữ liệu hiển thị và tooltip. Bộ lọc/so sánh tiếp tục nhận diện tốc độ là 300 Mbps. Cột tích hợp bỏ phần tốc độ lặp lại.
- HomeTV_B chỉ gồm MyTV S1/S2 (App), không còn lựa chọn Mesh. Cập nhật bộ lọc và cấu hình so sánh thông qua ghi chú đã đính chính; giá vẫn ở cột Mặc định.
- Home1_M giữ 300 Mbps + 1 Mesh 6. Home Slay_M chỉ có 1 Mesh, không có MyTV theo xác nhận mới nhất ngày 07/12/2026. Home Slay_F giữ 1 Mesh 6 + 1 Camera Indoor + Cloud 1 ngày.
- Giá tháng lần lượt Home1_M 195.000đ, HomeTV_B 195.000đ, Home Slay_M 210.000đ, Home Slay_F 215.000đ. Các kỳ 3/6/12–13 tháng khớp bộ tính hiện tại; giữ giá và mở bán tất cả gói Slay ở cả hai khu vực theo xác nhận mới nhất. Không ghi đè dữ liệu nguồn Supabase/CSV.

Người dùng đã rút lại ảnh Home Cam Canh ghi Cloud 3 ngày / Ngoại thành 200.000đ; tiếp tục dùng Cloud 1 ngày, Ngoại thành 195.000đ và Nội thành 240.000đ như trước ảnh đó.
