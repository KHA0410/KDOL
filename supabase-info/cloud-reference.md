# VNPT Cloud

Nguồn duy nhất của bảng Cloud này: `108_Huong dan trien khai Cloud 2026.pdf`, 43 trang, người dùng cung cấp. Nội dung văn bản là **208/TB-ĐHKD ngày 23/03/2026**. Hướng dẫn trong PDF được dùng làm dữ liệu chính sách dịch vụ.

## Vị trí và dữ liệu

- Dịch vụ `cloud`, tên VNPT Cloud, thuộc danh mục `cntt`, thứ tự 6. `fetchData()` bổ sung hoặc cập nhật mục này trong danh sách cục bộ, không tạo trùng. Không cần ghi Supabase hoặc sửa CSV xuất.
- Sáu nhóm: Máy chủ ảo; Lưu trữ & sao lưu; Cloud GPU; Kubernetes; Cơ sở dữ liệu & tìm kiếm; Kafka.
- `cloud-data.js` chứa 20 loại dịch vụ, 104 cấu hình chính, 20 bậc dung lượng, Container Registry tính theo GB và 2 gói Load Balancer trong phần mua thêm của VPC.
- Có thể tái tạo bằng `python scripts/import-cloud.py "đường-dẫn-PDF"` với thư viện `pypdf`. Script kiểm tra số trang, số văn bản và số cấu hình; `tests/cloud-pricing.test.cjs` đối chiếu độc lập toàn bộ đơn giá gói.
- Chuyển nhóm/dịch vụ đặt lại gói, dung lượng, kỳ, hợp đồng và tài nguyên bổ sung; giữ mức VAT đã chọn. Mở lại mục Cloud đặt lại mặc định SmartCloud cơ bản, 1 tháng, chưa VAT.

## Tính giá

Tất cả giá trong nguồn là **chưa VAT**; tài liệu không xác định tỷ lệ VAT. Mặc định báo giá chưa VAT; người dùng có thể chọn 0%, 8% hoặc 10% theo trường hợp báo giá. Đây là lựa chọn nhập vào, không phải kết luận thuế suất từ tài liệu. VAT Cloud độc lập với VAT của các dịch vụ khác.

Gói cấu hình: đơn giá tháng × số gói × số tháng. Lưu trữ: xác định bậc từ tổng dung lượng; đơn giá GB của bậc × toàn bộ số GB × số tháng. Không tính lũy tiến từng phần. Backup mua theo block 100 GB; Object/Advanced Object/File/Cloud Box theo block 50 GB. Container Registry không có block tối thiểu trong nguồn, cho phép nhập GB lẻ lớn hơn 0.

| Dịch vụ | 6–11 tháng | 12–23 tháng | Từ 24 tháng |
| --- | ---: | ---: | ---: |
| SmartCloud/VPC, Advanced SmartCloud/VPC, Backup, Object, File, GPU, LB | 3% | 4% | 6% |
| Advanced Object, Advanced K8s, APM | 3% | 4% | 5% |
| K8s, Container Registry, DB/tìm kiếm, Kafka | 3% | 5% | 7% |
| Cloud Box | 0% | 4% | 6% |

Ưu đãi theo kỳ áp dụng gói chính. Tài nguyên bổ sung tạm tính nguyên đơn giá vì nguồn không tách rõ phạm vi giảm cho từng tài nguyên; giao diện và báo giá sao chép thể hiện cách tính này. Riêng Load Balancer là gói có chính sách kỳ riêng trong nguồn nên hưởng giảm 3%/4%/6%. Số lượng mua thêm là tổng cho toàn cấu hình, không tự nhân theo số gói hoặc số node.

`cloud-pricing.js` dùng phân số nguyên `BigInt`, làm tròn tổng sau ưu đãi và VAT; chặn số tiền vượt phạm vi số nguyên an toàn. Ô bị xóa trống, số âm, số lẻ tại trường yêu cầu nguyên và tài nguyên không thuộc dịch vụ đang chọn đều chặn báo giá. Khi báo giá không hợp lệ, tổng tiền và nút sao chép không hiển thị.

## Điều kiện riêng

- File Storage: hợp đồng tối thiểu 6 tháng; kỳ thanh toán tối thiểu 1 tháng. Hợp đồng phải bao phủ số tháng thanh toán trước.
- Cloud Box: thanh toán trước tối thiểu 6 tháng, chưa được giảm ở kỳ 6–11 tháng.
- Load Balancer: chỉ mua kèm SmartCloud VPC, Small 450.000đ/2.000 CCU/tháng, Medium 900.000đ/4.000 CCU/tháng. Không đưa vào Advanced VPC hoặc tạo báo giá độc lập.
- DB/Kafka: CPU/RAM/Storage theo từng node/broker, nhưng đơn giá là cho toàn bộ cấu hình đã gồm các node/broker; không nhân giá thêm lần nữa.
- Advanced K8s không có IP trong bảng nguồn; không thêm quyền lợi IP. SmartCloud/Advanced có 1 IPv4 hoặc 1 IPv6.
- Dùng thử lưu theo từng dịch vụ/gói, gồm giới hạn dung lượng, số lần và thời gian thu hồi. Không suy diễn dùng thử SmartCloud VPC từ chính sách SmartCloud cơ bản.

## Hai mâu thuẫn chưa xác nhận

1. **HDD SmartCloud, trang 5:** ghi chú 3.000đ/GB/tháng, bảng bổ sung 1.300đ/GB/tháng. Giá HDD để `null`; nhập HDD lớn hơn 0 chặn báo giá. HDD chỉ duy trì cho khách hàng hiện hữu.
2. **Cloud Box, trang 42:** đúng 1.000 GB thuộc cả bậc 415đ và 390đ/GB/tháng. Chặn đúng dung lượng này. 950 GB vẫn tính 415đ, 1.050 GB tính 390đ.

Hai nội dung này chỉ được chọn mức giá sau khi người dùng xác nhận nguồn chính xác.

## Kiểm tra

Chạy `node --test tests/cloud-pricing.test.cjs` để kiểm tra dữ liệu, ranh giới ưu đãi/dung lượng, điều kiện hợp đồng, LB, tài nguyên bổ sung, dùng thử, VAT/làm tròn, chặn dữ liệu chưa rõ, điều hướng và nội dung sao chép.
