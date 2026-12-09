**ĐẠI HỌC BÁCH KHOA HÀ NỘI TRƯỜNG CÔNG NGHỆ THÔNG TIN VÀ TRUYỀN THÔNG** 



# **BÁO CÁO BÀI TẬP LỚN** 

**PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG (IT3120)** 

**HỆ THỐNG SANG NHƯỢNG ĐỒ CŨ ĐÔ THỊ QUA VÍ KÝ QUỸ VÀ ĐIỂM KÝ GỬI (PASSBOX)** 

GVHD: TS. Lê Tấn Hùng 

|**STT**|**Họ tên**|**MSSV**|
|---|---|---|
|1|||
|2|||
|3|||
|4|||



Hà Nội, tháng 12 năm 2026 

1 

## **MỤC LỤC** 

2 

### **CHƯƠNG 1. XÁC ĐỊNH VẤN ĐỀ VÀ BUSINESS PROBLEM** 

#### **1.1. Giới thiệu hệ thống** 

Thị trường mua bán đồ đã qua sử dụng giữa các cá nhân (mô hình C2C) ở đô thị rất sôi động: điện thoại, máy tính, đồ gia dụng và thời trang được sang tay liên tục tại các quận nội thành, khu đô thị mới, cụm chung cư và trường đại học. Tuy vậy phần lớn giao dịch vẫn diễn ra tự do qua nhóm mạng xã hội hoặc sàn rao vặt: hai bên tự nhắn tin, tự thỏa thuận cọc, tự hẹn gặp. Quy trình này bộc lộ ba điểm nghẽn. 

- **Tiền đi trước hàng.** Người mua chuyển tiền cọc trước có thể bị chiếm đoạt; người bán không đòi cọc thì dễ bị hủy hẹn đột xuất. 

- **Khó khớp giờ và khó kiểm tra hàng.** Hai bên phải trùng giờ gặp mặt; giao hàng thu hộ (COD) tốn phí và thường không cho người mua thời gian kiểm tra, chạy thử trước khi thanh toán. 

- **Không có người phân xử.** Người mua khó thẩm định tình trạng kỹ thuật, và khi phát sinh lỗi ẩn thì không có cơ chế phân xử độc lập. 

PassBox là hệ thống sang nhượng đồ cũ đô thị giải quyết ba điểm nghẽn đó bằng ba thành phần: ví ký quỹ (Escrow) giữ tiền độc lập cho đến khi người mua nghiệm thu; mạng lưới Điểm ký gửi (PassBox Hub) đặt tại cửa hàng tiện lợi, quầy lễ tân chung cư hoặc tủ khóa thông minh, có bàn thử đồ và ổ cắm điện; và cơ chế định danh eKYC, điểm tín nhiệm, trọng tài để giữ niềm tin giữa hai bên. Người mua trả phí dịch vụ nền tảng 5% giá trị giao dịch cộng thuế VAT trên khoản phí này; người bán nhận đủ 100% giá đã chốt. 

##### **1.1.1. Phạm vi** 

Hệ thống phục vụ trong không gian đô thị với bán kính giao dịch mặc định 3 km, có thể mở rộng tới 5 km (lý giải ở mục 1.2.3), gồm sáu nhóm chức năng: 

**Bảng 1.1. Sáu nhóm chức năng của PassBox** 

|**STT**|**Nhóm chức năng**|**Mô tả**|
|---|---|---|
|1|Định danh, ví ký quỹ và<br>chính sách phí|Xác thực eKYC; ví PassBox tách số dư khả dụng và số dư tạm giữ; nạp, rút<br>tiền; phí sàn 5% và VAT; điểm tín nhiệm|
|2|Tin đăng và nhu cầu mua<br>bán|Đăng tin bán với tỷ lệ hao mòn, Serial/IMEI, video; tìm kiếm theo bán<br>kính; tin tìm mua; trao đổi bù trừ chênh lệch|
|3|Đối tác và mạng lưới<br>Trạm Hub|Đối tác đăng ký trạm; Admin thẩm định, cấp Hub ID, kích hoạt trên bản đồ;<br>quản lý nhân sự vận hành|
|4|Thương lượng và ký quỹ|Đề xuất giá, đồng ý, từ chối, giá phản hồi; mã QR thanh toán 15 phút hoặc<br>trả bằng số dư ví; khóa tiền ký quỹ; tin đăng chuyển Reserved|
|5|Giao nhận hàng hóa đô<br>thị|Gửi hàng tại Hub trong 24 giờ; nhận hàng trong 48 giờ; thử hàng 15 phút;<br>bàn giao trực tiếp P2P bằng QR một lần; phí lưu kho và thu hồi hàng quá<br>hạn|
|6|Tranh chấp và đánh giá|Từ chối nhận hàng, biên bản Hub, bảo đảm lỗi ẩn 24 giờ, phân xử của trọng<br>tài, kháng nghị, đánh giá hai chiều 1 đến 5 sao|



**Ngoài phạm vi:** vận chuyển hàng đến tận nhà, bán hàng mới của doanh nghiệp, hoạt động ngoài khu vực đô thị và kế toán thuế của người dùng. Báo cáo này là thiết kế cho đồ án; các yêu cầu pháp 

3 

lý khi vận hành thật (giữ tiền hộ, bảo vệ dữ liệu cá nhân, chống rửa tiền) được nêu ở NFR09 (mục 2.2.4). 

#### **1.2. Từ 10 User Needs đến Problem Statement** 

##### **1.2.1. Danh sách 10 User Needs** 

Nhu cầu được viết theo dạng "Là người dùng, tôi cần điều gì để làm gì". Nhóm thu thập qua quan sát các nhóm mua bán đồ cũ trên mạng xã hội, phỏng vấn nhanh người mua, người bán và chủ cửa hàng tiện lợi [điền: số người đã phỏng vấn]. 

**Bảng 1.2. Danh sách User Needs** 

|**Mã**|**Người dùng**|**Nhu cầu (User Need)**|
|---|---|---|
|UN01|Người mua|Tôi cần trả tiền mà không sợ bị người bán chiếm đoạt, để dám mua đồ giá trị<br>cao của người lạ|
|UN02|Người bán|Tôi cần biết người mua đã khóa tiền thật, để không mất công bị hủy hẹn đột<br>xuất|
|UN03|Người mua|Tôi cần kiểm tra và chạy thử sản phẩm có điện trước khi nhận, để chắc món<br>đúng như mô tả|
|UN04|Người mua|Tôi cần được bảo vệ khi lỗi phần cứng ẩn lộ ra sau khi nhận, để không chịu<br>toàn bộ thiệt hại|
|UN05|Người mua, người bán|Tôi cần giao nhận mà không phải trùng giờ với bên kia, để hợp lịch học và<br>làm việc|
|UN06|Người mua|Tôi cần biết rõ tổng số tiền phải trả gồm giá, phí và thuế trước khi xác nhận,<br>để không bị chi phí ẩn|
|UN07|Người mua|Tôi cần tìm hàng gần mình và đăng nhu cầu tìm mua, để tiết kiệm thời gian di<br>chuyển|
|UN08|Người mua, người bán|Tôi cần biết đối phương là người thật và có uy tín, để yên tâm giao dịch|
|UN09|Đối tác Hub, nhân viên<br>Hub|Tôi cần quy trình nhận, lưu kho, xuất hàng rõ ràng và có biên bản, để không<br>bị quy trách nhiệm khi có sự cố|
|UN10|Admin, trọng tài|Tôi cần duyệt Hub, chỉnh phí và phân xử bằng bằng chứng khách quan, để<br>sàn vận hành công bằng|



##### **1.2.2. Nhóm nhu cầu (Affinity) và rút ra vấn đề** 

**Bảng 1.3. Nhóm nhu cầu và vấn đề cốt lõi** 

|**Nhóm vấn đề**|**User Needs**|**Vấn đề cốt lõi**|
|---|---|---|
|G1. An toàn tài chính|UN01, UN02, UN06|Tiền đi trước hàng, không có bên thứ ba giữ tiền; chi phí không<br>minh bạch|
|G2. Giao nhận và kiểm<br>tra hàng|UN03, UN04, UN05|Hai bên phải trùng giờ; không có chỗ có điện để thử; lỗi ẩn không<br>ai chịu|
|G3. Tìm kiếm và niềm<br>tin|UN07, UN08|Khó tìm hàng gần; không biết đối phương đáng tin hay không|
|G4. Vận hành và quản<br>trị|UN09, UN10|Thiếu chuẩn cho điểm ký gửi; thiếu căn cứ để phân xử tranh chấp|



4 

##### **1.2.3. Chứng minh nhu cầu là có thật – ví dụ mẫu UN01** 

Nhu cầu UN01 (không sợ mất tiền khi mua) được chọn làm ví dụ mẫu vì đây là rào cản lớn nhất của giao dịch giá trị cao và là lý do chính để cần ví ký quỹ. Việc chứng minh gồm ba loại bằng chứng: quan sát hiện trường, khảo sát người dùng và mô hình định lượng. 

**a. Bằng chứng quan sát tại hiện trường** (3 nhóm mua bán đồ cũ ở Hà Nội, thu thập trong 7 ngày) 

**Bảng 1.4. Số liệu quan sát hiện trường** 

|**Chỉ số**|**Cách thu thập**||**Giá trị**|
|---|---|---|---|
|Số bài đăng bán thiết bị công nghệ trên<br>1.000.000 VNĐ|Đếm thủ công trong khoảng thời g<br>cố định|ian|68 bài|
|Tỷ lệ bài yêu cầu chuyển cọc trước|Đọc nội dung bài và bình luận||44,1% (30/68 bài)|
|Số bài cảnh báo lừa đảo hoặc quỵt cọc|Tìm từ khóa "lừa", "quỵt cọc", "bù|ng"|11 bài|
|Số bài người bán than phiền bị hủy hẹn|Tìm từ khóa "hủy hẹn", "cho leo c|ây"|14 bài|
|**. Bằng chứng khảo sát**(36 người<br>**ảng 1.5. Kết quả khảo sát**<br>**Câu hỏi khảo sát**|từng mua hoặc bán đồ cũ, vư|ợt mức<br>**Kết q**|tối thiểu 30 ng<br>**uả**|
|Anh/chị có từng bỏ ý định mua đồ cũ vì sợ|bị lừa tiền cọc?|25/36|(69,4%)|
|Anh/chị có từng bị người bán hoặc người m|ua hủy hẹn đột xuất?|22/36|(61,1%)|
|Anh/chị có sẵn lòng trả thêm 5% giá để tiền|được giữ an toàn và được thử hàng?|21/36|(58,3%)|
|Khoảng cách tối đa anh/chị chấp nhận di ch|uyển để giao nhận|Khoản|g 3–7 km|
|Anh/chị đã từng bị mất tiền cọc hoặc tiền m<br>lượng p)|ua đồ cũ chưa? (câu bổ sung để ước|[điền]||



**b. Bằng chứng khảo sát** (36 người từng mua hoặc bán đồ cũ, vượt mức tối thiểu 30 người) 

**Bảng 1.5. Kết quả khảo sát** 

Khoảng cách chấp nhận 3–7 km là cơ sở chọn bán kính tìm kiếm: PassBox đặt mặc định 3 km (đủ chắc chắn có Hub gần trong giai đoạn pilot) và cho mở rộng tới 5 km; mức 7 km để dành cho giai đoạn mở rộng mạng lưới. 

##### **c. Mô hình định lượng: khi nào phí 5% đáng trả** 

Gọi V là số tiền người mua phải trả trước và p là xác suất mất tiền khi giao dịch tự do. Tổn thất kỳ vọng của người mua là p × V. Với PassBox, người mua trả thêm phí 5% × V cộng VAT trên phí (với VAT giả định 8% thì tổng chi phí thêm là 5,4% × V) và tổn thất do chiếm đoạt về 0 vì tiền chỉ được giải ngân sau nghiệm thu. Về mặt tài chính thuần túy, phí đáng trả khi p > 5,4%, chưa tính chi phí di chuyển tới Hub và chưa tính giá trị của việc được thử hàng và được bảo đảm lỗi ẩn. Ví dụ với đơn 300.000 VNĐ, phí sàn là 15.000 VNĐ. 

Lưu ý quan trọng: tỷ lệ 69,4% "từng bỏ ý định mua vì sợ lừa" ở mục b đo mức độ lo ngại chứ không phải xác suất p. Để kết luận chặt chẽ, nhóm dùng thêm câu hỏi "từng bị mất tiền" ở bảng khảo sát để ước lượng p, đồng thời dùng tỷ lệ 58,3% sẵn lòng trả 5% làm bằng chứng trực tiếp về mức chấp nhận phí. 

Bảng so sánh định tính bốn phương án (đánh giá của nhóm, có thể kiểm chứng bằng khảo sát): 

5 

**Bảng 1.6. So sánh bốn phương án giao dịch** 

|**Tiêu chí**|**Tự hẹn, không**<br>**cọc**|**Chuyển cọc trực**<br>**tiếp**|**Giao hàng thu**<br>**hộ (COD)**|**PassBox**|
|---|---|---|---|---|
|Rủi ro người mua mất<br>tiền|Thấp|Cao|Thấp|Rất thấp (tiền được giữ)|
|Rủi ro người bán bị<br>hủy hẹn|Cao|Thấp|Thấp|Thấp (tiền đã khóa)|
|Kiểm tra, chạy thử<br>trước khi nhận|Có nhưng phải<br>trùng giờ|Có nhưng phải<br>trùng giờ|Gần như không|Có, 15 phút tại Hub có<br>điện|
|Giao nhận độc lập về<br>thời gian|Không|Không|Có|Có (gửi 24 giờ, nhận 48<br>giờ)|
|Phân xử tranh chấp độc<br>lập|Không|Không|Hạn chế|Có (biên bản Hub, trọng<br>tài)|
|Chi phí cho người mua|Thấp nhất|Thấp nhất|Phí giao hàng|Phí sàn 5% và VAT trên<br>phí|



**Kết luận:** nhu cầu UN01 là có thật (có bài cảnh báo, có người bỏ ý định mua), đo được (bằng p và các tỷ lệ khảo sát) và có giải pháp khả thi (ký quỹ cộng điểm ký gửi). Các mốc 15 phút, 24 giờ, 48 giờ là giả định thiết kế và được kiểm chứng ở bước pilot (mục 1.3, ô 8). 

##### **d. Problem Definition Canvas cho UN01** 

**Bảng 1.7. Problem Definition Canvas cho UN01** 

|**Ô**|**Nội dung**|
|---|---|
|1. Ai gặp vấn đề|Người mua và người bán đồ cũ giá trị cao ở đô thị, chủ yếu sinh viên và nhân viên<br>văn phòng trẻ|
|2. Vấn đề là gì|Người mua không có cách trả tiền an toàn cho người lạ; người bán không biết<br>người mua có nghiêm túc|
|3. Khi nào, ở đâu|Khi giao dịch điện thoại, máy tính, đồ gia dụng qua nhóm mạng xã hội, trong<br>phạm vi vài km ở khu đô thị|
|4. Vì sao xảy ra|Không có bên thứ ba giữ tiền; tiền cọc đi trước hàng; thiếu chỗ giao nhận cố định<br>có điện|
|5. Vì sao quan trọng|Mất tiền, mất thời gian; người dùng bỏ ý định mua bán; thị trường đồ cũ không mở<br>rộng được|
|6. Giải pháp hiện tại|Tự hẹn gặp, chuyển cọc trực tiếp, giao hàng thu hộ; đều không giải được đồng thời<br>cả tiền, giờ giấc và kiểm tra hàng|
|7. Bằng chứng|Số liệu quan sát (mục a), khảo sát (mục b) và so sánh phương án (mục c)|
|8. Tiêu chí thành công|Đơn đi qua ký quỹ không có trường hợp mất tiền do chiếm đoạt; ≥ 90% đơn hoàn<br>tất không tranh chấp (chỉ tiêu đề xuất)|



6 



###### **Hình 1.2. Problem Definition Canvas** 

##### **1.2.4. Problem Statement** 

_Người mua và người bán đồ cũ giá trị cao ở khu vực đô thị gặp khó khăn khi giao dịch tự do giữa cá nhân, vì tiền được chuyển trước khi hàng được kiểm tra, hai bên phải trùng giờ giấc và địa điểm, và không có bên thứ ba phân xử. Điều này dẫn tới nguy cơ mất tiền cọc, hủy hẹn, mua phải hàng lỗi mà không được bảo vệ, và chi phí giao nhận cao. Cần một hệ thống trung gian giữ tiền độc lập, cung cấp điểm ký gửi có thiết bị thử hàng, xác thực người dùng và phân xử tranh chấp khách quan._ 

#### **1.3. Thiết lập Business Problem – Lean UX Canvas** 

Lean UX Canvas (Jeff Gothelf) chuyển vấn đề thành giả thuyết kiểm chứng được qua 8 ô: (1) Business Problem, (2) Business Outcomes, (3) Users & Customers, (4) User Benefits, (5) Solution Ideas, (6) Hypotheses, (7) Điều quan trọng nhất cần học trước, (8) Cách ít công sức nhất để học điều tiếp theo. Khác với Problem Statement (góc nhìn người dùng), ô 1 phải nêu vấn đề từ góc nhìn của nền tảng kinh doanh. 

**Bảng 1.8. Lean UX Canvas của PassBox** 

|**Ô**|**Nội dung**|
|---|---|
|1. Business Problem|Thị trường đồ cũ giá trị cao ở đô thị lớn nhưng thiếu niềm tin, nên phần lớn người dùng<br>ngại giao dịch hoặc chỉ giao dịch giá trị thấp; nền tảng chưa có cách tạo doanh thu từ<br>nhóm giao dịch giá trị cao này|
|2. Business Outcomes<br>(chỉ tiêu đề xuất)|0 đơn mất tiền do chiếm đoạt; ≥ 90% đơn hoàn tất không tranh chấp; tranh chấp xử lý<br>trong 3 ngày làm việc; ≥ 60% đơn giao qua Hub; số đơn hoàn tất mỗi tuần tăng ở cụm<br>pilot|



7 

|**Ô**|**Nội dung**|
|---|---|
|3. Users & Customers|Người mua và người bán đồ cũ đô thị; chủ cửa hàng tiện lợi, ban quản lý chung cư, đơn<br>vị tủ thông minh; Admin và trọng tài của sàn|
|4. User Benefits|Người mua: tiền an toàn, thử hàng có điện, chi phí rõ; người bán: nhận đủ 100% giá,<br>hết bị hủy hẹn; đối tác Hub: thêm nguồn thu (phần chia phí sàn, phí lưu kho) và lượng<br>khách|
|5. Solution Ideas|Ví ký quỹ; mạng lưới Hub; eKYC và điểm tín nhiệm; trọng tài; tìm kiếm theo bán kính;<br>mã QR bàn giao một lần|
|6. Hypotheses|Chúng tôi tin rằng số đơn giá trị cao sẽ tăng nếu người mua có tiền được giữ đến khi<br>nghiệm thu, nhờ ví ký quỹ. Chúng tôi tin rằng người mua chấp nhận phí 5% nếu có<br>quyền thử hàng 15 phút tại Hub có điện. Chúng tôi tin rằng chủ cửa hàng tiện lợi nhận<br>làm Hub nếu có phần chia phí và lượng khách đến thêm|
|7. Cần học trước|Người dùng có chấp nhận trả 5% không; người bán có chịu mang hàng ra Hub không;<br>cửa hàng tiện lợi có sẵn sàng làm Hub không; 15 phút kiểm tra và các mốc 24/48 giờ<br>có phù hợp không|
|8. Làm ít nhất để học|Prototype giao diện thử với 5 đến 8 người; Wizard-of-Oz với một cửa hàng đóng vai<br>Hub; pilot 3 Hub trong một cụm (một khu chung cư hoặc một trường đại học) trong<br>một tuần để giải bài toán "con gà – quả trứng" giữa Hub, người bán và người mua|





**Hình 1.3. Lean UX Canvas** 

8 

### **CHƯƠNG 2. PHÂN TÍCH BUSINESS VÀ REQUIREMENT** 

Chương này chuyển vấn đề ở Chương 1 thành mô hình nghiệp vụ và đặc tả yêu cầu. Mục 2.1 mô hình hóa các quy trình bằng BPMN, kèm luồng ngoại lệ, quy tắc nghiệp vụ và bảng xử lý tiền theo từng kịch bản. Mục 2.2 đặc tả yêu cầu theo ba tầng: yêu cầu nghiệp vụ (BR) gắn với chỉ tiêu đo được, yêu cầu chức năng (FR) và yêu cầu phi chức năng (NFR), có bảng truy vết. Mục 2.3 xác định các business use case làm cầu nối sang phân tích chức năng ở Chương 3. 

#### **2.1. Phân tích Business – Các process chính (BPMN)** 

##### **2.1.1. Danh sách process chính** 

Hệ thống có tám process. Ba process P02 đến P04 tạo thành luồng chính từ lúc đăng tin đến khi giải ngân; P05 là luồng thay thế (giao nhận trực tiếp); P06 là nhánh khi có tranh chấp; P01, P07, P08 là các process hỗ trợ. 

**Bảng 2.1. Danh sách process** 

|**Mã**|**Process**|**Tác nhân chính**|**Sự kiện kích hoạt**|**Kết quả**|
|---|---|---|---|---|
|P01|Định danh eKYC<br>và khởi tạo ví|Người dùng,<br>eKYC Service|Người dùng đăng ký<br>tài khoản|Tài khoản có 80 điểm tín nhiệm và ví<br>gồm số dư khả dụng, số dư tạm giữ|
|P02|Đăng tin và tìm<br>kiếm|Người bán,<br>Người mua, Map<br>API|Cần bán hoặc cần tìm<br>mua|Tin đăng hiển thị theo bán kính 3 đến<br>5 km|
|P03|Thương lượng và<br>ký quỹ|Người mua,<br>Người bán, Cổng<br>thanh toán|Người mua gửi đề xuất<br>giá|Hai bên chốt giá; người mua đặt hàng<br>và thanh toán; tiền bị tạm giữ; tin ở<br>trạng thái Reserved|
|P04|Giao nhận qua<br>Hub và nghiệm<br>thu|Người bán,<br>Người mua,<br>Nhân viên Hub|Đơn ký quỹ thành<br>công, chọn giao nhận<br>qua Hub|Người bán nhận 100% giá bán; cộng<br>điểm tín nhiệm; hoặc xử lý quá hạn,<br>thu hồi hàng|
|P05|Giao nhận trực<br>tiếp (P2P)|Người bán,<br>Người mua|Đơn ký quỹ thành<br>công, chọn gặp trực<br>tiếp|Giải ngân ngay khi người mua quét<br>mã QR một lần; hết 48 giờ không bàn<br>giao thì hủy và hoàn tiền|
|P06|Khiếu nại và<br>phân xử|Người mua,<br>Nhân viên Hub,<br>Trọng tài|Từ chối nhận hàng,<br>hoặc khiếu nại lỗi ẩn<br>trong 24 giờ, hoặc Hub<br>từ chối nhập kho|Hoàn tiền, hoàn một phần hoặc giải<br>ngân; trừ điểm bên vi phạm|
|P07|Đăng ký và duyệt<br>Trạm Hub|Đối tác Hub,<br>Admin|Đối tác nộp hồ sơ|Hub ID; trạm hiển thị trên bản đồ|
|P08|Quản trị chính<br>sách|Admin|Cần đổi phí, VAT hoặc<br>ngưỡng điểm|Chính sách mới có hiệu lực|



##### **2.1.2. BPMN – Quy trình đăng tin, thương lượng, ký quỹ, giao nhận và nghiệm thu (P02 – P05)** 

Sơ đồ BPMN có năm làn: Người bán, Người mua, Hệ thống PassBox, Cổng thanh toán và Nhân viên Hub. Sau bước ký quỹ, một cổng quyết định tách luồng thành hai nhánh giao nhận: qua Hub hoặc gặp trực tiếp. Ở nhánh Hub, một cổng quyết định thứ hai tách kết quả kiểm tra thành đạt hoặc lỗi. Mỗi mốc thời gian (15 phút, 24 giờ, 48 giờ) là một sự kiện hẹn giờ có nhánh hủy hoặc phạt. 

9 

Thương lượng và đặt hàng là hai bước tách biệt: người bán chấp nhận đề xuất tạo ra một Offer đã chấp nhận, còn đơn hàng chỉ được tạo khi người mua xác nhận chi phí và hình thức giao nhận. 

**Bảng 2.2. Các bước của BPMN luồng chính** 

|**STT**|**Bước**|**Làn thực hiện**|**Mô tả**|
|---|---|---|---|
|1|Tạo tin đăng bán|Người bán|Nhập mô tả, tỷ lệ hao mòn, Serial/IMEI, phụ kiện, kích thước,<br>video vận hành|
|2|Hiển thị tin theo vị<br>trí|Hệ thống|Lọc theo bán kính (mặc định 3 km, tối đa 5 km) quanh vị trí<br>người mua|
|3|Gửi đề xuất giá|Người mua|Make Offer; Offer có hiệu lực 24 giờ|
|4|Phản hồi đề xuất|Người bán|Chọn Accept, Decline hoặc Counter-offer; bên nhận có thể<br>phản hồi lại; tối đa 3 lượt đề xuất mỗi bên, lặp đến khi chốt<br>giá, từ chối hoặc hết hạn|
|5|Đặt hàng|Người mua|Trong 2 giờ sau khi Offer được chấp nhận: chọn hình thức<br>giao nhận (Hub hoặc P2P), chọn Hub còn ngăn phù hợp, xác<br>nhận chi phí|
|6|Tạo đơn, tính tổng<br>tiền|Hệ thống|Tạo đơn PENDING_PAYMENT; tổng = giá + phí sàn 5% +<br>VAT trên phí; đặt hạn thanh toán 15 phút kể từ lúc tạo đơn|
|7|Thanh toán|Người mua|Chọn trả bằng QR (quét trên ứng dụng ngân hàng) hoặc bằng<br>số dư khả dụng của ví|
|8|Xử lý giao dịch|Cổng thanh<br>toán|Với nhánh QR: xác nhận kết quả, gửi webhook. Với nhánh số<br>dư ví không qua cổng|
|9|Khóa ký quỹ|Hệ thống|Chuyển tiền sang số dư tạm giữ; tin đăng thành Reserved; bắt<br>đầu đếm hạn 24 giờ (Hub) hoặc 48 giờ (P2P)|
|10|Mang hàng đến Hub|Người bán|Trong vòng 24 giờ kể từ khi ký quỹ|
|11|Nhập kho|Nhân viên Hub|Quét mã đơn, kiểm ngoại quan, chụp ảnh/quay video tình<br>trạng, dán tem niêm phong, xếp vào ngăn. Nếu ngoại quan<br>không khớp mô tả: từ chối nhập kho, lập biên bản, chuyển<br>trọng tài|
|12|Gửi mã nhận hàng|Hệ thống|Thông báo cho người mua; bắt đầu đếm 48 giờ|
|13|Đến Hub, xuất trình<br>mã|Người mua|Trong vòng 48 giờ|
|14|Xuất hàng ra bàn kỹ<br>thuật|Nhân viên Hub|Quét mã, xác thực, phá tem, xuất kho|
|15|Kiểm tra và vận<br>hành thử|Người mua|Tối đa 15 phút trên bàn có điện, cộng 5 phút để quyết định;<br>điểm rẽ nhánh Đạt hoặc Lỗi; không quyết định sau 20 phút thì<br>mặc định Đạt|
|16a|Nghiệm thu|Hệ thống|Đạt, không phải đồ điện tử: giải ngân 100% giá bán, giữ phí<br>và VAT, cộng 5 điểm, mở đánh giá. Đạt, đồ điện tử: chuyển<br>sang giữ tiền thêm 24 giờ; hết hạn không khiếu nại thì tự giải<br>ngân|
|16b|Lập biên bản sự cố|Nhân viên Hub|Lỗi: ghi nhận tình trạng thực tế; hệ thống giữ nguyên tiền,<br>chuyển hồ sơ cho trọng tài|
|17|Bàn giao P2P|Người bán,<br>Người mua|Gặp trực tiếp trong 48 giờ, kiểm tra; người bán xuất trình mã<br>QR một lần; người mua quét; hệ thống giải ngân ngay (không<br>có bảo đảm lỗi ẩn). Quá 48 giờ không bàn giao: hủy đơn, hoàn<br>100%|



10 



**Hình 2.1. BPMN luồng chính** 

##### **2.1.3. Mô tả tóm tắt các process P01, P06, P07, P08** 

Các process này có luồng ngắn nên không vẽ BPMN riêng; chúng được đặc tả bằng use case ở Chương 3 và sơ đồ hoạt động, trình tự ở Chương 4. 

**Bảng 2.3. Các process hỗ trợ và phân xử** 

|**Mã**|**Process**|**Các bước chính**|**Kết quả**|
|---|---|---|---|
|P01|Định danh<br>eKYC và khởi<br>tạo ví|Người dùng nhập CCCD và số điện thoại → eKYC<br>Service đối chiếu → thành công thì hệ thống cấp tài<br>khoản, 80 điểm và ví|Tài khoản được chứng<br>thực; thất bại thì không<br>được giao dịch|
|P06|Khiếu nại và<br>phân xử|Người mua từ chối nhận tại Hub, hoặc khiếu nại lỗi ẩn<br>trong 24 giờ (đồ điện tử, giao qua Hub), hoặc Hub từ<br>chối nhập kho → Nhân viên Hub lập biên bản (với khiếu<br>nại lỗi ẩn, người mua phải đưa hàng về Hub trong 24<br>giờ) → tiền giữ nguyên → trọng tài xem biên bản, ảnh/<br>video, lịch sử trao đổi, ra phán quyết trong 3 ngày làm<br>việc → các bên có 48 giờ kháng nghị một lần|Hoàn tiền, hoàn một phần<br>hoặc giải ngân; trừ điểm<br>bên vi phạm|
|P07|Đăng ký và<br>duyệt Trạm<br>Hub|Đối tác nộp hồ sơ (địa chỉ, GPS, ảnh, cơ sở vật chất, giờ<br>mở cửa, số ngăn và cỡ ngăn) → Admin thẩm định →<br>Phê duyệt hoặc Từ chối kèm lý do → nếu duyệt thì tạo<br>tài khoản, cấp Hub ID, hiện trên bản đồ|Trạm hoạt động hoặc đối<br>tác nhận lý do để đăng ký<br>lại|
|P08|Quản trị chính<br>sách|Admin đăng nhập → sửa tỷ lệ phí sàn, VAT, phí lưu kho,<br>tỷ lệ chia cho Hub, ngưỡng điểm → lưu|Chính sách mới áp dụng<br>cho các đơn tạo sau thời<br>điểm lưu|



11 

##### **2.1.4. Luồng ngoại lệ** 

**Bảng 2.4. Các luồng ngoại lệ** 

|**Tình huống**|**Điều kiện kích**<br>**hoạt**|**Cách xử lý**|**Kết quả**|
|---|---|---|---|
|Không thanh<br>toán|Quá 15 phút kể từ<br>khi đơn được tạo|Tự động hủy đơn|Tin đăng mở bán lại; chưa có<br>tiền để hoàn|
|Người mua<br>không đặt hàng<br>sau khi Offer<br>được chấp nhận|Quá 2 giờ|Offer chuyển EXPIRED|Người bán có thể chấp nhận<br>Offer khác|
|Người bán không<br>giao hàng ra Hub|Quá 24 giờ kể từ<br>khi ký quỹ|Hủy đơn tự động, hoàn 100% (giá, phí,<br>VAT) cho người mua|Người bán bị trừ 20 điểm|
|Hub từ chối nhập<br>kho|Ngoại quan không<br>khớp mô tả, thiếu<br>phụ kiện, Serial<br>không khớp|Nhân viên Hub lập biên bản; giữ<br>nguyên tiền; chuyển trọng tài; hàng do<br>người bán mang về|Phán quyết của trọng tài|
|Người mua quá<br>hạn nhận hàng|Quá 48 giờ kể từ<br>thông báo nhận<br>hàng|Đơn chuyển RETURNING; tính phí<br>lưu kho theo ngày; người bán có 3<br>ngày thu hồi hàng|Hoàn người mua giá trừ phí lưu<br>kho; phí sàn và VAT không<br>hoàn; người mua bị trừ 20 điểm|
|Người bán không<br>đến thu hồi hàng|Quá 3 ngày kể từ<br>khi đơn<br>RETURNING|Hết hạn thu hồi; phí lưu kho dừng;<br>Admin liên hệ người bán|Đơn CANCELLED; người bán<br>bị trừ 20 điểm|
|Người mua<br>không quyết định<br>sau khi kiểm tra|Quá 20 phút (15<br>phút kiểm tra và 5<br>phút quyết định)|Mặc định coi như Đồng ý nhận; giao<br>diện cảnh báo trước khi hết giờ|Giải ngân hoặc chuyển<br>HOLDING nếu là đồ điện tử|
|Sản phẩm lỗi<br>hoặc sai mô tả|Người mua từ chối<br>nhận tại Hub|Nhân viên Hub lập biên bản; hệ thống<br>giữ nguyên tiền; chuyển trọng tài|Hoàn tiền, hoàn một phần hoặc<br>giải ngân theo phán quyết|
|Lỗi ẩn sau khi<br>nhận (đồ điện tử,<br>giao qua Hub)|Người mua khiếu<br>nại trong 24 giờ<br>sau nhận|Giữ tiền ký quỹ trong thời gian bảo<br>đảm; người mua đưa hàng về Hub<br>trong 24 giờ để lập biên bản; chuyển<br>trọng tài|Hoàn tiền nếu khiếu nại đúng;<br>quá 24 giờ không đưa hàng về<br>thì hồ sơ đóng và giải ngân|
|Bàn giao P2P<br>không diễn ra|Quá 48 giờ kể từ<br>khi ký quỹ|Hủy đơn tự động, hoàn 100%|Không trừ điểm (không xác định<br>được bên có lỗi)|
|Hub đóng cửa<br>đột xuất, hết<br>ngăn, hỏng thiết<br>bị|Lỗi thuộc về Hub|Admin gia hạn hạn 24/48 giờ của các<br>đơn bị ảnh hưởng|Không bên nào bị phạt|
|Hàng mất hoặc<br>hỏng khi đang<br>lưu kho|Có biên bản nhập<br>kho làm căn cứ|Hoàn 100% cho người mua; nền tảng<br>truy thu đối tác Hub theo hợp đồng, tối<br>đa bằng giá trị đơn|Đơn REFUNDED|
|Hồ sơ Trạm Hub<br>không đạt|Thiếu bàn test, ổ<br>cắm hoặc camera|Admin từ chối kèm lý do|Đối tác khắc phục và đăng ký lại|
|Tài khoản dưới<br>50 điểm|Điểm tín nhiệm<br>giảm|Cấm đăng bán sản phẩm trên<br>1.000.000 VNĐ và cấm giao dịch P2P|Giao dịch bị buộc đi qua Hub|
|Cổng thanh toán<br>báo kết quả hai<br>lần|Webhook gửi lặp|Xử lý idempotent: chỉ khóa tiền một<br>lần|Không trừ tiền hai lần|



12 

|**Tình huống**|**Điều kiện kích**<br>**hoạt**|**Cách xử lý**|**Kết quả**|
|---|---|---|---|
|Tiền về sau khi<br>đơn đã hủy, hoặc<br>sai số tiền|Webhook báo<br>PAID nhưng đơn<br>không còn<br>PENDING_PAY<br>MENT, hoặc số<br>tiền khác tổng đơn|Ghi nhận khoản tiền như nạp vào số<br>dư khả dụng của người mua; đơn<br>không đổi trạng thái|Người mua đặt lại hoặc rút tiền|
|Mất webhook|Đơn<br>PENDING_PAY<br>MENT còn hạn<br>nhưng quá 2 phút<br>chưa có kết quả|Job đối soát gọi queryStatus tới cổng<br>thanh toán|Cập nhật đơn theo kết quả thực|



##### **2.1.5. Quy tắc nghiệp vụ** 

**Bảng 2.5. Quy tắc nghiệp vụ** 

|**Mã**|**Quy tắc**|**Liên quan**|
|---|---|---|
|QT01|Chỉ người dùng đã xác thực eKYC mới được đăng tin, đặt hàng hoặc nạp<br>rút tiền|P01, FR01|
|QT02|Tin đăng bán bắt buộc có tỷ lệ hao mòn, danh sách phụ kiện, kích thước<br>(S, M, L) và video vận hành; đồ điện tử bắt buộc có Serial/IMEI|P02, FR05|
|QT03|Phí sàn là 5% giá trị giao dịch, thu từ người mua; VAT tính trên phí sàn<br>(không tính trên giá sản phẩm); người bán nhận đủ 100% giá đã chốt|P03, FR03|
|QT04|Tổng thanh toán = giá sản phẩm + phí sàn + VAT; ba thành phần phải hiển<br>thị tách bạch trên phiếu đặt hàng|P03, FR12|
|QT05|Offer có hiệu lực 24 giờ; mỗi bên được đề xuất tối đa 3 lượt; bên nhận<br>Offer mới được phản hồi; sau khi Offer được chấp nhận, người mua có 2<br>giờ để đặt hàng; mỗi tin chỉ có một Offer ở trạng thái ACCEPTED còn<br>hạn|P03, FR11, FR17|
|QT06|Hạn thanh toán là 15 phút kể từ khi đơn được tạo (mã QR dùng chung hạn<br>này); quá hạn thì hủy đơn và mở bán lại tin|P03, FR12, FR17|
|QT07|Khi ký quỹ thành công, tin đăng chuyển Reserved; mỗi tin chỉ có một đơn<br>ở trạng thái đang xử lý tại một thời điểm|P03, FR12|
|QT08|Người bán có 24 giờ gửi hàng ra Hub; quá hạn thì hủy đơn, hoàn 100%<br>giá, phí và VAT, và trừ 20 điểm người bán|P04, FR13, FR17|
|QT09|Người mua có 48 giờ nhận hàng và tối đa 15 phút kiểm tra (thêm 5 phút<br>quyết định, mặc định Đồng ý). Quá 48 giờ: phí lưu kho 10.000 VNĐ/ngày,<br>tối đa 3 ngày và không quá 20% giá hàng, trừ vào tiền ký quỹ của người<br>mua; người bán có 3 ngày thu hồi hàng; người mua bị trừ 20 điểm|P04, FR14, FR17, FR22|
|QT10|Tiền ký quỹ chỉ được giải ngân sau khi người mua nghiệm thu, khi hết<br>thời gian bảo đảm, hoặc theo phán quyết của trọng tài. Mọi thay đổi tiền đi<br>qua một dịch vụ duy nhất và có bản ghi lịch sử|P04, P06, FR16, FR19|
|QT11|Đồ điện tử giao qua Hub được giữ tiền thêm 24 giờ sau khi nhận để xử lý<br>lỗi ẩn phần cứng. Giao dịch P2P không có thời gian bảo đảm này; giao<br>diện cảnh báo người mua ở bước chọn hình thức giao nhận|P06, FR18|
|QT12|Bàn giao P2P: mã QR chỉ dùng một lần, người mua quét thành công thì<br>giải ngân ngay; hai bên có 48 giờ để gặp, quá hạn thì hủy và hoàn 100%;<br>chỉ cho P2P khi cả hai bên từ 50 điểm trở lên. Sau khi quét QR không có<br>tranh chấp hoàn tiền; hành vi gian dối có thể báo cho Admin để xử lý<br>điểm|P05, FR15, FR17|



13 

|**Mã**|**Quy tắc**|**Liên quan**|
|---|---|---|
|QT13|Điểm tín nhiệm khởi tạo 80; giao dịch thành công +5 cho mỗi bên; hủy<br>hẹn hoặc vi phạm cam kết −20; gian dối chất lượng −50; dưới 50 điểm bị<br>hạn chế (không đăng bán trên 1.000.000 VNĐ, không P2P)|P08, FR04|
|QT14|Trạm Hub chỉ hoạt động sau khi Admin phê duyệt hồ sơ và cấp Hub ID;<br>Hub mở cửa tối thiểu 12 giờ mỗi ngày (hoặc tủ khóa 24/7); chỉ chọn được<br>Hub còn ngăn phù hợp cỡ hàng|P07, FR09, FR10|
|QT15|Lỗi do Hub (đóng cửa, hết ngăn, hỏng thiết bị) không tính vào hạn của<br>người mua và người bán. Hàng mất hoặc hỏng khi Hub lưu giữ: Hub bồi<br>thường tối đa bằng giá trị đơn|P04, P06, FR13|
|QT16|Trọng tài xử lý trong 3 ngày làm việc và có ba loại phán quyết: hoàn tiền,<br>giải ngân, hoàn một phần. Hoàn phí sàn và VAT chỉ khi hoàn toàn bộ tiền<br>do lỗi bên bán hoặc Hub; hoàn một phần và giải ngân thì phí được giữ.<br>Hoàn tiền chỉ thực hiện khi hàng đã nằm tại Hub. Mỗi bên được kháng<br>nghị một lần trong 48 giờ|P06, FR19|
|QT17|Với đơn qua Hub, Hub nhận 40% phí sàn và toàn bộ phí lưu kho (tỷ lệ đề<br>xuất, Admin cấu hình); đơn P2P nền tảng giữ toàn bộ phí|P04, P08, FR03|
|QT18|Nạp, rút tiền có hạn mức theo ngày do đối tác thanh toán và chính sách<br>chống rửa tiền quy định; danh mục hàng cấm, hàng nghi vấn nguồn gốc<br>không được đăng bán|P01, P02, FR02, FR05|



##### **2.1.6. Bảng xử lý tiền theo kịch bản** 

Bảng dưới đây tổng hợp việc chia tiền cho cùng một đơn 300.000 VNĐ (phí sàn 15.000, VAT giả định 8% trên phí là 1.200, tổng thanh toán 316.200). Đây là căn cứ để lập trình EscrowService và để kiểm thử. 

**Bảng 2.6. Xử lý tiền theo kịch bản (đơn mẫu 300.000 VNĐ)** 

|**Kịch bản**|**Người mua**<br>**nhận lại**|**Người bán nhận**|**Nền tảng giữ**<br>**(phí + VAT)**|**Điểm tín nhiệm**|
|---|---|---|---|---|
|Hoàn tất (Hub hoặc P2P)|0|300.000|16.200 (Hub<br>nhận 6.000 nếu<br>đơn qua Hub)|+5 mỗi bên|
|Không thanh toán trong 15<br>phút|Chưa có tiền|0|0|Không đổi|
|Người bán không gửi hàng<br>trong 24 giờ|316.200|0|0|Người bán −20|
|P2P quá 48 giờ không bàn<br>giao|316.200|0|0|Không đổi|
|Người mua quá hạn nhận<br>(phí lưu kho 3 ngày = 30.000<br>nhưng giới hạn 20% giá =<br>60.000, nên áp 30.000)|270.000|0|16.200|Người mua −20|
|Phán quyết hoàn tiền (lỗi bên<br>bán hoặc Hub)|316.200|0|0|Người bán −20 hoặc<br>−50 (gian dối)|
|Phán quyết giải ngân (khiếu<br>nại không đúng)|0|300.000|16.200|Người mua −20 nếu<br>khiếu nại sai|
|Phán quyết hoàn một phần<br>(hoàn 100.000)|100.000|200.000|16.200|Theo phán quyết|
|Hàng mất hoặc hỏng tại Hub|316.200|0|0 (truy thu Hub<br>tối đa 300.000)|Không đổi|



14 

#### **2.2. Phân tích Requirement – Đặc tả yêu cầu** 

Yêu cầu được đặc tả theo ba tầng và truy vết ngược được về nhu cầu người dùng (UN) ở Chương 1. Mức ưu tiên theo MoSCoW do nhóm đề xuất: Must là bắt buộc để hệ thống vận hành được, Should là quan trọng nhưng có thể làm sau, Could là bổ sung nếu còn thời gian. 

##### **2.2.1. Business Requirements** 

Chỉ tiêu đánh giá dưới đây là mục tiêu đề xuất cho giai đoạn pilot, đo ở cấp kết quả kinh doanh; các quy tắc vận hành (ví dụ mọi đơn đều qua ví ký quỹ) đã nằm ở mục 2.1.5. 

**Bảng 2.7. Business Requirements** 

|**Mã**|**Yêu cầu nghiệp vụ**|**Chỉ tiêu đánh giá (đề xuất)**|**Nhu cầu gốc**|
|---|---|---|---|
|BR01|Bảo đảm an toàn tiền cho cả<br>hai bên bằng ký quỹ độc lập|Không có đơn mất tiền do chiếm đoạt; số dư ví<br>luôn khớp tổng bản ghi lịch sử trong đối soát<br>hằng ngày|UN01, UN02, UN06|
|BR02|Chuẩn hóa giao nhận không<br>phụ thuộc giờ giấc và có<br>kiểm tra hàng|Gửi trong 24 giờ, nhận trong 48 giờ, kiểm tra 15<br>phút; ≥ 60% đơn qua Hub; ≤ 10% đơn bị hủy do<br>quá hạn|UN03, UN05, UN09|
|BR03|Bảo vệ người mua khi hàng<br>lỗi và giải quyết tranh chấp<br>độc lập|Mọi tranh chấp có biên bản và phán quyết; xử lý<br>trong ≤ 3 ngày làm việc; tranh chấp ≤ 5% số<br>đơn|UN03, UN04,<br>UN09, UN10|
|BR04|Xây dựng niềm tin bằng định<br>danh, điểm tín nhiệm và<br>đánh giá|100% tài khoản giao dịch đã qua eKYC; điểm<br>cập nhật tự động sau mỗi đơn; ≥ 50% đơn hoàn<br>tất có đánh giá|UN08|
|BR05|Mở rộng mạng lưới Hub có<br>kiểm soát và giúp người<br>dùng tìm hàng gần|100% Hub được Admin duyệt; ≥ 3 Hub trong<br>cụm pilot; ≥ 80% người mua trong cụm có Hub<br>trong 3 km|UN07, UN10|
|BR06|Vận hành có doanh thu và<br>minh bạch chi phí|Thu 5% phí sàn và VAT; 100% đơn hiển thị đủ<br>ba thành phần giá; doanh thu thuần mỗi đơn<br>dương sau khi chia Hub và trừ chi phí xử lý<br>(kiểm tra khi pilot)|UN06, UN10|



##### **2.2.2. Functional Requirements** 

**Bảng 2.8. Functional Requirements** 

|**Mã**|**Tên chức năng**|**Mô tả**|**Tác nhân**|**Ưu tiên**|
|---|---|---|---|---|
|FR01|Xác thực eKYC|Đối chiếu CCCD và số điện thoại chính chủ;<br>cấp chứng thực tin cậy|Người dùng, eKYC<br>Service|Must|
|FR02|Quản lý ví|Nạp, rút tiền qua VietQR; tách số dư khả<br>dụng và số dư tạm giữ; nhận hoàn tiền và tiền<br>bán vào số dư khả dụng|Người dùng, Cổng<br>thanh toán|Must|
|FR03|Cấu hình phí sàn<br>và VAT|Đặt tỷ lệ phí 5%, thuế VAT, phí lưu kho, tỷ lệ<br>chia cho Hub; bóc tách ba thành phần giá|Admin|Must|
|FR04|Điểm tín nhiệm|Cập nhật điểm tự động; áp chế tài khi dưới 50<br>điểm|Hệ thống|Must|
|FR05|Đăng và quản lý<br>tin bán|Nhập đủ trường bắt buộc, tải video; sửa, đóng<br>tin khi chưa có đơn|Người bán|Must|
|FR06|Tìm kiếm theo vị<br>trí|Lọc sản phẩm và Hub theo bán kính|Người mua, Map API|Must|



15 

|**Mã**|**Tên chức năng**|**Mô tả**|**Tác nhân**|**Ưu tiên**|
|---|---|---|---|---|
|FR07|Tin tìm mua và<br>chào giá|Đăng nhu cầu, ngân sách; người bán chào giá<br>bằng một tin đăng của mình|Người mua, Người bán|Should|
|FR08|Trao đổi bù trừ<br>chênh lệch|Hoán đổi sản phẩm kèm tiền bù qua ví ký<br>quỹ (đặc tả chi tiết ở giai đoạn sau)|Người mua, Người bán|Could|
|FR09|Đăng ký Trạm<br>Hub|Nộp hồ sơ đơn vị, GPS, ảnh, cơ sở vật chất,<br>giờ mở cửa, số ngăn và cỡ ngăn|Đối tác Hub|Must|
|FR10|Phê duyệt Trạm<br>Hub|Phê duyệt hoặc Từ chối kèm lý do; cấp Hub<br>ID; kích hoạt trên bản đồ|Admin|Must|
|FR11|Thương lượng<br>giá|Make Offer, Accept, Decline, Counter-offer;<br>giới hạn lượt và thời hạn|Người mua, Người bán|Must|
|FR12|Đặt hàng và ký<br>quỹ|Tạo đơn, tính ba thành phần giá; thanh toán<br>bằng QR 15 phút hoặc số dư ví; khóa tiền;<br>đặt tin Reserved|Người mua, Hệ thống,<br>Cổng thanh toán|Must|
|FR13|Gửi hàng tại Hub|Check-in: quét mã, kiểm ngoại quan, chụp<br>ảnh/video, dán tem, nhập kho; từ chối nhập<br>kho khi không khớp|Người bán, Nhân viên<br>Hub|Must|
|FR14|Nhận hàng tại<br>Hub|Check-out: xác thực mã nhận, xuất kho, thử<br>hàng 15 phút|Người mua, Nhân viên<br>Hub|Must|
|FR15|Bàn giao P2P|Sinh và quét mã QR một lần|Người mua, Người bán|Must|
|FR16|Nghiệm thu và<br>giải ngân|Giải ngân 100% giá bán; giữ phí và VAT;<br>chia phí cho Hub; cộng điểm; mở đánh giá;<br>tự giải ngân khi hết bảo đảm|Hệ thống|Must|
|FR17|Hẹn giờ tự động|Hủy đơn quá 15 phút, 24 giờ (Hub), 48 giờ<br>(P2P); Offer hết hạn; phí lưu kho quá 48 giờ;<br>hết hạn thu hồi; hết bảo đảm 24 giờ; hết hạn<br>đưa hàng khiếu nại; đối soát thanh toán|Hệ thống|Must|
|FR18|Khiếu nại và biên<br>bản|Từ chối nhận, khiếu nại lỗi ẩn, lập biên bản<br>sự cố, nhận lại hàng khiếu nại tại Hub|Người mua, Nhân viên<br>Hub|Must|
|FR19|Phân xử tranh<br>chấp|Xem bằng chứng, yêu cầu bổ sung, hoàn tiền,<br>giải ngân hoặc hoàn một phần, trừ điểm; xử<br>lý kháng nghị|Trọng tài|Must|
|FR20|Đánh giá hai<br>chiều|Chấm 1 đến 5 sao và nhận xét công khai|Người mua, Người bán|Should|
|FR21|Quản lý nhân sự<br>vận hành|Đối tác tạo, khóa tài khoản nhân viên Hub;<br>Admin tạo, khóa tài khoản trọng tài|Đối tác Hub, Admin|Should|
|FR22|Thu hồi hàng quá<br>hạn|Nhân viên Hub xác nhận người bán thu hồi<br>hàng; tất toán phí lưu kho và hoàn tiền người<br>mua|Người bán, Nhân viên<br>Hub|Must|



##### **2.2.3. Mapping giữa BR và FR** 

Cả 22 FR đều thuộc ít nhất một BR; FR12 phục vụ cả BR01 và BR06. 

**Bảng 2.9. Ánh xạ BR – FR** 

|**BR**|**Functional Requirements**|**Giải thích**|
|---|---|---|
|BR01|FR01, FR02, FR11, FR12, FR16|Định danh, ví, thương lượng và ký quỹ giữ tiền an toàn đến<br>khi nghiệm thu|
|BR02|FR13, FR14, FR15, FR17, FR22|Giao nhận qua Hub hoặc P2P, mốc thời gian tự động, thu hồi<br>hàng quá hạn|



16 

|**BR**|**Functional Requirements**|**Giải thích**|
|---|---|---|
|BR03|FR14, FR18, FR19|Biên bản, bảo đảm 24 giờ, trọng tài|
|BR04|FR01, FR04, FR20|eKYC, điểm tín nhiệm, đánh giá|
|BR05|FR05 đến FR10, FR21|Tin đăng, tìm kiếm theo bán kính, mạng lưới Hub, nhân sự<br>vận hành|
|BR06|FR03, FR12, FR16|Phí sàn, VAT, bóc tách ba thành phần giá, chia phí cho Hub|



##### **2.2.4. Non-functional Requirements** 

**Bảng 2.10. Non-functional Requirements** 

|**Mã**|**Nhóm**|**Yêu cầu (đề xuất)**|**Cách kiểm chứng**|
|---|---|---|---|
|NFR01|Hiệu năng|Tìm kiếm theo bán kính trả kết quả ≤ 2 giây; xử lý webhook<br>thanh toán ≤ 5 giây; hỗ trợ 200 người dùng đồng thời (quy<br>mô pilot)|Kiểm thử tải, đo thời gian<br>phản hồi|
|NFR02|Khả dụng|Mục tiêu 99% thời gian ở giai đoạn pilot (một máy chủ),<br>99,5% khi triển khai có dự phòng; lỗi cổng thanh toán<br>không làm mất đơn đã tạo|Giám sát; kiểm thử ngắt<br>cổng thanh toán|
|NFR03|Dễ sử<br>dụng|Đặt hàng và thanh toán trong ≤ 5 thao tác từ tin đăng; chạy<br>tốt trên điện thoại|Thử nghiệm với 5 đến 8<br>người dùng|
|NFR04|Bảo mật|HTTPS; JWT; không lưu dữ liệu thẻ; xác thực chữ ký<br>webhook; mã hóa dữ liệu CCCD|Rà soát cấu hình; kiểm thử<br>phân quyền|
|NFR05|Toàn vẹn<br>dữ liệu|Thay đổi số dư ví là nguyên tử; chống trùng bằng<br>idempotency key; mỗi lần đổi số dư có bản ghi lịch sử; số<br>dư không âm|Kiểm thử gửi trùng yêu cầu;<br>đối soát hằng ngày|
|NFR06|Chính xác<br>thời gian|Các mốc 15 phút, 24 giờ, 48 giờ lưu dưới dạng hạn trong<br>CSDL; sai số xử lý ≤ 1 phút; không mất khi khởi động lại|Kiểm thử với đồng hồ giả<br>lập|
|NFR07|Bảo trì và<br>mở rộng|Thay nhà cung cấp eKYC, thanh toán, bản đồ không phải<br>sửa lõi nghiệp vụ|Thay một Adapter giả lập|
|NFR08|Sao lưu và<br>lưu vết|Sao lưu CSDL hằng ngày; lưu biên bản, ảnh, video, lịch sử<br>trao đổi để phân xử tối thiểu 12 tháng sau khi đơn đóng (đề<br>xuất)|Kiểm tra lịch sao lưu; thử<br>khôi phục|
|NFR09|Tuân thủ<br>pháp lý|Khi vận hành thật: (a) việc giữ tiền hộ phải thông qua tổ<br>chức được cấp phép (ngân hàng hoặc trung gian thanh toán),<br>ví PassBox ghi nhận số dư tương ứng với tài khoản đảm bảo<br>tách bạch; (b) thu thập và lưu CCCD, ảnh, video theo quy<br>định bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP và<br>văn bản hiện hành thay thế, hướng dẫn), có đồng ý của<br>người dùng và giới hạn mục đích; (c) hạn mức nạp, rút và<br>đối soát chống rửa tiền; (d) danh mục hàng cấm; (e) mức<br>VAT và đối tượng chịu thuế theo quy định hiện hành do<br>Admin cấu hình|Rà soát với tư vấn pháp lý;<br>kiểm tra cấu hình hạn mức<br>và danh mục hàng cấm|



#### **2.3. Business Use Case** 

Business use case mô tả mục tiêu nghiệp vụ mà tổ chức cung cấp cho các tác nhân, độc lập với công nghệ. Mỗi business use case ánh xạ tới một hoặc nhiều process ở mục 2.1 và sẽ được chi tiết hóa thành use case hệ thống ở Chương 3. 

17 

##### **2.3.1. Tác nhân nghiệp vụ** 

**Bảng 2.11. Tác nhân nghiệp vụ** 

|**Tác nhân**|**Vai trò**|
|---|---|
|Người mua|Tìm hàng, thương lượng, thanh toán ký quỹ, nhận và kiểm tra hàng, khiếu nại|
|Người bán|Đăng tin, chào giá, gửi hàng, nhận tiền, thu hồi hàng khi đơn quá hạn|
|Đối tác Trạm Hub|Đăng ký trạm và quản lý nhân sự trạm|
|Nhân viên Trạm Hub|Nhận hàng, lưu kho, xuất kho, lập biên bản, xác nhận thu hồi hàng|
|Quản trị viên (Admin)|Duyệt Hub, cấu hình phí, VAT và điểm tín nhiệm, quản lý tài khoản trọng tài|
|Trọng tài viên|Phân xử tranh chấp và xử lý kháng nghị|
|Hệ thống ngoài|eKYC Service, Cổng thanh toán, Map API|



##### **2.3.2. Danh sách Business Use Case** 

**Bảng 2.12. Danh sách Business Use Case** 

|**Mã**|**Business Use**<br>**Case**|**Tác nhân**|**Mục tiêu / Kết quả**|**Process**|
|---|---|---|---|---|
|BUC01|Mở tài khoản tin<br>cậy|Người dùng, eKYC Service|Tài khoản đã chứng thực, có ví và<br>điểm tín nhiệm|P01|
|BUC02|Rao bán và tìm<br>mua|Người bán, Người mua, Map<br>API|Tin đăng hiển thị đúng khu vực|P02|
|BUC03|Mua bán có ký<br>quỹ|Người mua, Người bán,<br>Nhân viên Hub, Cổng thanh<br>toán|Hàng được bàn giao, người bán<br>nhận tiền|P03, P04, P05|
|BUC04|Giải quyết tranh<br>chấp|Người mua, Nhân viên Hub,<br>Trọng tài|Tiền được hoàn hoặc giải ngân<br>đúng phán quyết|P06|
|BUC05|Phát triển mạng<br>lưới Hub|Đối tác Hub, Admin|Trạm được duyệt và hiển thị trên<br>bản đồ|P07|
|BUC06|Quản trị chính<br>sách|Admin|Phí, VAT và ngưỡng điểm chính<br>xác|P08|



##### **2.3.3. Quan hệ giữa các business use case** 

**Bảng 2.13. Quan hệ giữa các business use case** 

|**Quan hệ**|**Loại**|**Ý nghĩa**|
|---|---|---|
|BUC01 → BUC02, BUC03|Điều kiện tiên<br>quyết|Chỉ tài khoản đã chứng thực mới đăng tin hoặc mua|
|BUC02 → BUC03|Kích hoạt|Tin đăng được chọn mua dẫn tới giao dịch ký quỹ|
|BUC05 → BUC03|Cung cấp dữ liệu|Danh sách Hub đã duyệt là đầu vào để chọn điểm giao nhận|
|BUC03 → BUC04|Có thể xảy ra sau|Từ chối nhận, Hub từ chối nhập kho hoặc khiếu nại lỗi ẩn dẫn<br>tới tranh chấp|
|BUC06 → BUC03|Cung cấp dữ liệu|Phí, VAT và ngưỡng điểm do BUC06 quyết định cách tính tiền<br>và chế tài|



18 



**Hình 2.2. Sơ đồ business use case** 

19 

### **CHƯƠNG 3. PHÂN TÍCH CHỨC NĂNG** 

#### **3.1. Cây chức năng** 

##### **3.1.1. Nguyên lý và cấu trúc phân rã chức năng** 

Cây chức năng (Functional Decomposition Tree) phân rã PassBox từ trên xuống thành các phân hệ có tính gắn kết cao và phụ thuộc chéo thấp. Hệ thống có 6 phân hệ, tương ứng 6 nhóm chức năng ở mục 1.1.1: 

- **Phân hệ 1 – Định danh, ví ký quỹ và chính sách phí:** xác thực eKYC, quản lý ví hai số dư, nạp và rút tiền, cấu hình phí sàn 5%, VAT và các tham số chính sách, tính điểm tín nhiệm. 

- **Phân hệ 2 – Tin đăng và nhu cầu mua bán:** đăng và quản lý tin bán, tìm kiếm theo bán kính, tin tìm mua và chào giá, trao đổi bù trừ chênh lệch. 

- **Phân hệ 3 – Đối tác và mạng lưới Trạm Hub:** đăng ký trạm, thẩm định và phê duyệt, cấp Hub ID, quản lý nhân sự vận hành. 

- **Phân hệ 4 – Thương lượng và ký quỹ:** đàm phán giá, đặt hàng và thanh toán (QR 15 phút hoặc số dư ví), khóa tiền ký quỹ, xử lý quá hạn tự động. 

- **Phân hệ 5 – Giao nhận hàng hóa đô thị:** gửi hàng và nhận hàng tại Hub, bàn giao P2P, nghiệm thu và giải ngân, thu hồi hàng quá hạn. 

- **Phân hệ 6 – Tranh chấp và đánh giá:** khiếu nại, biên bản sự cố, phân xử và kháng nghị, đánh giá hai chiều. 



**Hình 3.1. Cây chức năng hệ thống PassBox** 

##### **3.1.2. Bảng phân rã chi tiết cây chức năng** 

**Bảng 3.1. Phân rã chức năng và use case tương ứng** 

|**Nhóm**<br>**chức năng**|**Chức năng con**|**Mô tả nghiệp vụ**|**FR**|**Use case**|
|---|---|---|---|---|
|1. Định<br>danh, ví,<br>phí|1.1 Xác thực eKYC|Đối chiếu CCCD và số điện thoại chính chủ;<br>cấp chứng thực và 80 điểm|FR01|UC01|
||1.2 Nạp tiền vào ví|Nạp qua VietQR vào số dư khả dụng|FR02|UC02|



20 

|**Nhóm**<br>**chức năng**|**Chức năng con**|**Mô tả nghiệp vụ**|**FR**|**Use case**|
|---|---|---|---|---|
||1.3 Rút tiền về<br>ngân hàng|Rút số dư khả dụng qua cổng thanh toán|FR02|UC03|
||1.4 Cấu hình phí,<br>VAT, điểm|Admin đặt phí 5%, VAT, phí lưu kho, tỷ lệ<br>chia Hub, ngưỡng điểm|FR03, FR04|UC04|
||1.5 Cập nhật điểm<br>tín nhiệm|+5, −20, −50 theo hành vi; áp chế tài dưới 50<br>điểm|FR04|UC24|
|2. Tin đăng<br>và nhu cầu|2.1 Đăng và quản<br>lý tin bán|Nhập tỷ lệ hao mòn, Serial/IMEI, phụ kiện,<br>kích thước, video; sửa, đóng tin|FR05|UC05|
||2.2 Tìm kiếm theo<br>vị trí|Lọc sản phẩm và Hub trong bán kính 3 đến 5<br>km|FR06|UC06|
||2.3 Đăng tin tìm<br>mua|Đăng thông số mong muốn và ngân sách|FR07|UC07|
||2.4 Chào giá tin tìm<br>mua|Người bán gửi báo giá kèm tin đăng|FR07|UC08|
||2.5 Trao đổi bù trừ|Hoán đổi sản phẩm kèm tiền bù qua ví ký<br>quỹ|FR08|UC09|
|3. Đối tác<br>và Hub|3.1 Đăng ký Trạm<br>Hub|Nộp hồ sơ, GPS, ảnh, cơ sở vật chất, giờ mở<br>cửa, số ngăn|FR09|UC10|
||3.2 Thẩm định và<br>phê duyệt|Phê duyệt hoặc Từ chối kèm lý do; cấp Hub<br>ID|FR10|UC11|
||3.3 Quản lý nhân<br>sự vận hành|Tạo, khóa tài khoản nhân viên Hub và trọng<br>tài|FR21|UC26|
|4. Thương<br>lượng và<br>ký quỹ|4.1 Thương lượng<br>giá|Make Offer, Accept, Decline, Counter-offer|FR11|UC12|
||4.2 Đặt hàng và ký<br>quỹ|Tính giá + 5% + VAT, tạo đơn, QR 15 phút<br>hoặc số dư ví, khóa tiền|FR12|UC13|
||4.3 Xử lý giao dịch<br>qua cổng|Gọi cổng thanh toán, nhận webhook, chống<br>trùng, đối soát|FR02, FR12|UC22|
||4.4 Tự động xử lý<br>quá hạn|Hủy đơn quá 15 phút, 24 giờ, 48 giờ; phí lưu<br>kho; hết bảo đảm|FR17|UC23|
|5. Giao<br>nhận|5.1 Gửi hàng tại<br>Hub|Check-in: quét mã, kiểm ngoại quan, chụp<br>ảnh, dán tem, nhập kho|FR13|UC14|
||5.2 Nhận và kiểm<br>tra tại Hub|Check-out: xác thực mã nhận, thử hàng 15<br>phút|FR14|UC15|
||5.3 Bàn giao P2P|Sinh và quét mã QR một lần|FR15|UC16|
||5.4 Nghiệm thu và<br>giải ngân|Giải ngân 100% giá bán, chia phí Hub, cộng<br>điểm, mở đánh giá|FR16|UC17|
||5.5 Thu hồi hàng<br>quá hạn|Người bán thu hồi hàng; tất toán phí lưu kho|FR22|UC25|
|6. Tranh<br>chấp và<br>đánh giá|6.1 Gửi khiếu nại|Từ chối nhận hoặc khiếu nại lỗi ẩn trong 24<br>giờ|FR18|UC18|
||6.2 Lập biên bản sự<br>cố|Nhân viên Hub ghi nhận tình trạng thực tế|FR18|UC19|
||6.3 Phân xử tranh<br>chấp|Trọng tài quyết định hoàn tiền, giải ngân<br>hoặc hoàn một phần; xử lý kháng nghị|FR19|UC20|



21 

|**Nhóm**<br>**chức năng**|**Chức năng con**|**Mô tả nghiệp vụ**|**FR**|**Use case**|
|---|---|---|---|---|
||6.4 Đánh giá hai<br>chiều|Chấm 1 đến 5 sao và nhận xét|FR20|UC21|



##### **3.1.3. Ma trận truy vết yêu cầu (Requirement Traceability Matrix)** 

**Bảng 3.2. Truy vết UN – BR – Process – FR – Use case** 

|**BR**|**UN**|**Process**|**FR liên quan**|**Use case**|**Mục tiêu nghiệp vụ**|
|---|---|---|---|---|---|
|BR01|UN01, UN02,<br>UN06|P01, P03,<br>P05|FR01, FR02, FR11,<br>FR12, FR16|UC01, UC02, UC03,<br>UC12, UC13, UC17,<br>UC22|An toàn tiền cho cả hai<br>bên|
|BR02|UN03, UN05,<br>UN09|P04, P05|FR13, FR14, FR15,<br>FR17, FR22|UC14, UC15, UC16,<br>UC23, UC25|Giao nhận độc lập giờ<br>giấc, có kiểm tra hàng|
|BR03|UN03, UN04,<br>UN09, UN10|P06|FR14, FR18, FR19|UC15, UC18, UC19,<br>UC20|Bảo vệ người mua, phân<br>xử độc lập|
|BR04|UN08|P01, P04,<br>P06|FR01, FR04, FR20|UC01, UC21, UC24|Niềm tin: eKYC, điểm<br>tín nhiệm, đánh giá|
|BR05|UN07, UN10|P02, P07|FR05 đến FR10,<br>FR21|UC05 đến UC11, UC26|Mạng lưới Hub có kiểm<br>soát; tìm hàng gần|
|BR06|UN06, UN10|P03, P08|FR03, FR12, FR16|UC04, UC13, UC17|Doanh thu và minh bạch<br>chi phí|



#### **3.2. Actor và Use case** 

##### **3.2.1. Danh sách và phân loại tác nhân (Actors)** 

**Bảng 3.3. Danh sách actor** 

|**Actor**|**Phân loại**|**Vai trò và trách nhiệm**|**Giao diện tương tác**|
|---|---|---|---|
|Người mua|Primary|Tìm hàng, thương lượng, đặt hàng, thanh toán ký<br>quỹ, nhận và kiểm tra hàng, khiếu nại, đánh giá|Ứng dụng web di động|
|Người bán|Primary|Đăng tin, chào giá, gửi hàng, bàn giao, nhận tiền,<br>thu hồi hàng|Ứng dụng web di động|
|Đối tác Trạm<br>Hub|Primary|Đăng ký trạm, khai báo cơ sở vật chất, quản lý<br>nhân sự trạm|Cổng đối tác Hub|
|Nhân viên Trạm<br>Hub|Primary|Nhập kho, xuất kho, dán tem, lập biên bản sự cố,<br>xác nhận thu hồi hàng|Cổng Hub: quét mã bằng<br>camera, in tem nhiệt qua<br>trình duyệt|
|Quản trị viên<br>(Admin)|Primary|Duyệt Hub, cấu hình phí, VAT, ngưỡng điểm,<br>quản lý tài khoản trọng tài|Cổng quản trị|
|Trọng tài viên|Primary|Xem bằng chứng, ra phán quyết, xử lý kháng<br>nghị|Cổng quản trị|
|Bộ hẹn giờ|Primary (tác<br>nhân thời<br>gian)|Kích hoạt hủy đơn, hoàn tiền, phí lưu kho, tự giải<br>ngân đúng hạn|Tiến trình nền của máy chủ|
|eKYC Service|Secondary<br>(hệ thống<br>ngoài)|Đối chiếu CCCD và số điện thoại|REST API|



22 

|**Actor**|**Phân loại**|**Vai trò và trách nhiệm**|**Giao diện tương tác**|
|---|---|---|---|
|Cổng thanh toán|Secondary<br>(hệ thống<br>ngoài)|Tạo mã QR, xác nhận thanh toán, nạp, rút|REST API, webhook|
|Map API|Secondary<br>(hệ thống<br>ngoài)|Hiển thị bản đồ, geocode địa chỉ; việc lọc theo<br>bán kính do cơ sở dữ liệu không gian thực hiện|REST API / thư viện bản đồ|



##### **3.2.2. Biểu đồ Use case tổng quan và phân tích cấu trúc** 

Biểu đồ có 26 use case. Quan hệ giữa các use case: 

- «include» UC22: UC02 (nạp tiền), UC03 (rút tiền) và UC13 (thanh toán ký quỹ bằng QR) đều đi qua cổng thanh toán nên dùng chung UC22. 

- «include» UC17: UC15 (khi người mua đồng ý nhận), UC16 (khi quét QR P2P) và UC23 (khi hết thời gian bảo đảm) đều kết thúc bằng nghiệm thu và giải ngân nên dùng chung UC17. UC17 là use case dùng chung, không có tác nhân chính; người mua không thao tác riêng ở UC17. 

- «include» UC24: UC17 (cộng điểm), UC20 (trừ điểm bên vi phạm) và UC23 (trừ điểm khi hủy do quá hạn) đều đổi điểm tín nhiệm nên dùng chung UC24. 

- «extend» UC15: UC18 (gửi khiếu nại) mở rộng UC15 tại hai điểm mở rộng [sản phẩm lỗi hoặc sai mô tả] và [trong thời gian bảo đảm 24 giờ đối với thiết bị điện tử]; UC19 (lập biên bản) mở rộng UC15 tại [sản phẩm lỗi hoặc sai mô tả]. 

- «extend» UC14: UC19 mở rộng UC14 tại [ngoại quan không khớp mô tả], khi Hub từ chối nhập kho. 

- Phối hợp nghiệp vụ: UC13 hoàn tất thì tin đăng chuyển Reserved và người bán được thông báo; UC14 hoàn tất thì UC15 mới thực hiện được; UC15 đạt thì UC17 giải ngân; UC15 lỗi thì UC20 xử lý; UC23 chuyển đơn quá hạn nhận sang RETURNING thì UC25 thu hồi hàng. 

23 





**Hình 3.2. Biểu đồ Use case tổng quan** 

24 

##### **3.2.3. Danh sách đầy đủ 26 Use case** 

**Bảng 3.4. Danh sách use case** 

|**Mã UC**|**Tên use case**|**Tác nhân chính**|**Tác nhân phụ**|**FR**|**Ưu tiên**|**Tần suất**|
|---|---|---|---|---|---|---|
|UC01|Xác thực eKYC|Người mua, Người<br>bán|eKYC Service|FR01|Must|Một lần mỗi<br>tài khoản|
|UC02|Nạp tiền vào ví|Người mua, Người<br>bán|Cổng thanh<br>toán|FR02|Must|Cao|
|UC03|Rút tiền về ngân hàng|Người mua, Người<br>bán|Cổng thanh<br>toán|FR02|Must|Trung bình|
|UC04|Cấu hình phí, VAT, điểm|Admin|—|FR03,<br>FR04|Must|Hiếm|
|UC05|Đăng và quản lý tin bán|Người bán|—|FR05|Must|Cao|
|UC06|Tìm kiếm theo vị trí|Người mua|Map API|FR06|Must|Rất cao|
|UC07|Đăng tin tìm mua|Người mua|Map API|FR07|Should|Trung bình|
|UC08|Chào giá tin tìm mua|Người bán|—|FR07|Should|Trung bình|
|UC09|Trao đổi bù trừ chênh<br>lệch|Người mua|Người bán|FR08|Could|Thấp|
|UC10|Đăng ký Trạm Hub|Đối tác Hub|Map API|FR09|Must|Thấp|
|UC11|Thẩm định và phê duyệt<br>Hub|Admin|—|FR10|Must|Thấp|
|UC12|Thương lượng giá|Người mua|Người bán|FR11|Must|Cao|
|UC13|Đặt hàng và thanh toán<br>ký quỹ|Người mua|Cổng thanh<br>toán|FR12|Must|Rất cao|
|UC14|Gửi hàng tại Hub|Người bán|Nhân viên<br>Hub|FR13|Must|Cao|
|UC15|Nhận và kiểm tra hàng<br>tại Hub|Người mua|Nhân viên<br>Hub|FR14|Must|Cao|
|UC16|Bàn giao trực tiếp (P2P)|Người mua|Người bán|FR15|Must|Trung bình|
|UC17|Nghiệm thu và giải ngân<br>(dùng chung)|— (include)|—|FR16|Must|Cao|
|UC18|Gửi khiếu nại|Người mua|—|FR18|Must|Thấp|
|UC19|Lập biên bản sự cố|Nhân viên Hub|—|FR18|Must|Thấp|
|UC20|Phân xử tranh chấp|Trọng tài viên|—|FR19|Must|Thấp|
|UC21|Đánh giá hai chiều|Người mua, Người<br>bán|—|FR20|Should|Cao|
|UC22|Xử lý giao dịch qua<br>cổng thanh toán|— (include)|Cổng thanh<br>toán|FR02,<br>FR12|Must|Rất cao|
|UC23|Tự động xử lý quá hạn|Bộ hẹn giờ|—|FR17|Must|Liên tục|
|UC24|Cập nhật điểm tín nhiệm<br>(dùng chung)|— (include)|—|FR04|Must|Mỗi đơn|
|UC25|Thu hồi hàng quá hạn|Người bán|Nhân viên<br>Hub|FR22|Must|Thấp|
|UC26|Quản lý nhân sự vận<br>hành|Đối tác Hub,<br>Admin|—|FR21|Should|Thấp|



25 

##### **3.2.4. Đặc tả chi tiết các use case cốt lõi** 

Nhóm đặc tả chi tiết 5 use case đại diện cho luồng chính và luồng thay thế: UC13 (Đặt hàng và thanh toán ký quỹ), UC14 (Gửi hàng tại Hub), UC15 (Nhận và kiểm tra hàng tại Hub), UC16 (Bàn giao P2P) và UC20 (Phân xử tranh chấp). 

##### **1. Đặc tả use case UC13: Đặt hàng và thanh toán ký quỹ** 

**Bảng 3.5. Thông tin chung UC13** 

|**Mã use case**|UC13|
|---|---|
|**Tên use case**|Đặt hàng và thanh toán ký quỹ (Escrow Payment)|
|**Tác nhân chính**|Người mua|
|**Tác nhân phụ**|Cổng thanh toán|
|**Mục tiêu nghiệp vụ**|Người mua xác nhận chi phí, thanh toán tổng tiền để hệ thống tạm giữ, khóa tin đăng và<br>bắt đầu giao nhận|
|**Tiền điều kiện**|Offer đã được chấp nhận (UC12) và còn trong 2 giờ đặt hàng; người mua đã eKYC; tin<br>đăng đang mở bán và chưa có đơn đang xử lý|
|**Hậu điều kiện**|Đơn ở trạng thái ESCROWED; tiền nằm ở số dư tạm giữ; tin đăng ở trạng thái Reserved;<br>người bán có 24 giờ (Hub) hoặc 48 giờ (P2P) để bàn giao|
|**Sự kiện kích hoạt**|Người mua bấm "Đặt hàng" trên Offer đã được chấp nhận|
|**Quy tắc liên quan**|QT03, QT04, QT05, QT06, QT07, QT12|



**Bảng 3.6. Luồng chính UC13** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1|Người mua|Bấm "Đặt hàng"|
|2|Hệ thống|Tính giá sản phẩm, phí sàn 5% và VAT; hiển thị ba thành phần và tổng tiền; yêu cầu<br>chọn hình thức giao nhận (Hub hoặc P2P); nếu chọn Hub thì liệt kê Hub còn ngăn<br>phù hợp cỡ hàng; nếu chọn P2P thì cảnh báo không có bảo đảm lỗi ẩn|
|3|Người mua|Xác nhận chi phí, hình thức giao nhận và hình thức thanh toán (QR hoặc số dư ví)|
|4|Hệ thống|Tạo đơn ở trạng thái PENDING_PAYMENT với hạn thanh toán 15 phút; gửi yêu cầu<br>tạo mã QR sang cổng thanh toán kèm Idempotency-Key (UC22)|
|5|Cổng thanh toán|Trả mã QR động; hạn QR bằng hạn thanh toán của đơn|
|6|Hệ thống|Hiển thị mã QR kèm đồng hồ đếm ngược|
|7|Người mua|Quét mã trên ứng dụng ngân hàng và chuyển tiền|
|8|Cổng thanh toán|Gửi webhook xác nhận kèm transactionRef|
|9|Hệ thống|Kiểm tra chữ ký webhook; chuyển tiền vào số dư tạm giữ; đổi đơn sang<br>ESCROWED; đặt tin đăng Reserved; bắt đầu đếm hạn bàn giao|
|10|Hệ thống|Thông báo cho hai bên và hiển thị hạn gửi hàng|



**Bảng 3.7. Luồng rẽ nhánh và ngoại lệ UC13** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|2a|Hệ thống|Một trong hai bên dưới 50 điểm: không cho chọn P2P, chỉ cho giao qua Hub (QT12)|
|2b|Hệ thống|Tin đã có đơn đang xử lý hoặc đã Reserved: từ chối tạo đơn và thông báo (QT07);<br>Offer hết hạn đặt hàng: yêu cầu thương lượng lại|



26 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|3a|Người mua|Chọn trả bằng số dư khả dụng: hệ thống kiểm tra đủ số dư, chuyển từ khả dụng sang<br>tạm giữ trong một giao dịch CSDL và nhảy tới bước 9; không đủ số dư thì báo<br>INSUFFICIENT_BALANCE|
|3b|Người mua|Bấm hủy khi đơn còn PENDING_PAYMENT: đơn CANCELLED, tin mở bán lại|
|8a|Cổng thanh toán|Giao dịch thất bại: hệ thống báo lỗi; nếu đơn còn hạn cho phép thử lại|
|8b|Hệ thống|Quá 15 phút chưa có xác nhận: UC23 hủy đơn và mở bán lại tin|
|8c|Cổng thanh toán|Webhook gửi lặp: hệ thống bỏ qua lần sau, chỉ khóa tiền một lần|
|8d|Cổng thanh toán|Webhook đến sau khi đơn đã hủy hoặc sai số tiền: ghi nhận như nạp vào số dư khả<br>dụng của người mua, không đổi trạng thái đơn|



**Bảng 3.8. Dữ liệu đầu vào và hiển thị UC13** 

|**STT**|**Trường dữ liệu**|**Mô tả**|**Bắt buộc**|**Ví dụ**|
|---|---|---|---|---|
|1|offerId|Mã đề xuất giá đã được chấp nhận|Có|OFR-0031|
|2|handoverType|Hình thức giao nhận (HUB, P2P)|Có|HUB|
|3|hubId|Mã Trạm Hub|Khi chọn<br>HUB|HUB-0007|
|4|breakdown|Giá, phí sàn 5%, VAT, tổng tiền|Hệ thống sinh|300.000 + 15.000 + 1.200 =<br>316.200|
|5|method|Hình thức thanh toán (QR,<br>WALLET)|Có|QR|
|6|transactionRef|Mã tham chiếu của cổng thanh toán|Khi thanh<br>toán QR|TXN-9823145|



##### **2. Đặc tả use case UC14: Gửi hàng tại Hub** 

**Bảng 3.9. Thông tin chung UC14** 

|**Mã use case**|UC14|
|---|---|
|**Tên use case**|Gửi hàng tại Hub (Check-in)|
|**Tác nhân chính**|Người bán|
|**Tác nhân phụ**|Nhân viên Hub|
|**Mục tiêu nghiệp vụ**|Hàng được kiểm tra, ghi nhận tình trạng, niêm phong và lưu kho an toàn; người mua nhận<br>mã nhận hàng|
|**Tiền điều kiện**|Đơn ở trạng thái ESCROWED giao qua Hub; chưa quá 24 giờ kể từ khi ký quỹ|
|**Hậu điều kiện**|Đơn ở trạng thái STORED; hàng dán tem niêm phong và xếp vào ngăn; ảnh/video nhập<br>kho được lưu; mã nhận hàng gửi cho người mua; bắt đầu đếm 48 giờ|
|**Sự kiện kích hoạt**|Người bán mang hàng đến Hub đã chọn|
|**Quy tắc liên quan**|QT08, QT09, QT14, QT15|



**Bảng 3.10. Luồng chính UC14** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1|Người bán|Đưa mã đơn và sản phẩm cho nhân viên Hub|
|2|Nhân viên Hub|Quét mã đơn trên cổng Hub bằng camera|



27 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|3|Hệ thống|Hiển thị thông tin đơn: tên hàng, Serial/IMEI, phụ kiện, video vận hành để đối chiếu|
|4|Nhân viên Hub|Kiểm tra ngoại quan, đối chiếu với mô tả; chụp ảnh hoặc quay video tình trạng hàng<br>(bắt buộc, lưu làm bằng chứng CHECKIN_PHOTO)|
|5|Nhân viên Hub|Bấm "Xác nhận nhập kho" và nhập mã ngăn chứa|
|6|Hệ thống|Sinh tem niêm phong có mã vạch bảo mật (tệp tem để in bằng máy in tem nhiệt qua<br>trình duyệt); nhân viên dán tem|
|7|Hệ thống|Đổi đơn sang STORED, sinh mã nhận hàng, gửi cho người mua, bắt đầu đếm 48 giờ|



**Bảng 3.11. Luồng rẽ nhánh và ngoại lệ UC14** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1a|Hệ thống|Quá 24 giờ: UC23 hủy đơn, hoàn 100% tiền, phí và VAT cho người mua, trừ 20 điểm<br>người bán (qua UC24). Nếu lỗi thuộc về Hub thì hạn được gia hạn (QT15)|
|2a|Hệ thống|Mã đơn không hợp lệ hoặc thuộc Hub khác: báo lỗi, không cho nhập kho|
|4a|Nhân viên Hub|Ngoại quan không khớp mô tả (hư hỏng, thiếu phụ kiện, Serial không khớp): từ chối<br>nhập kho, lập biên bản (UC19 extend); đơn chuyển DISPUTED, tiền giữ nguyên,<br>hàng do người bán mang về, hồ sơ chuyển trọng tài|
|5a|Hệ thống|Hub hết ngăn phù hợp: Hub báo sự cố, Admin gia hạn hạn của đơn (QT15)|



**Bảng 3.12. Dữ liệu đầu vào và hiển thị UC14** 

|**STT**|**Trường dữ liệu**|**Mô tả**|**Bắt buộc**|**Ví dụ**|
|---|---|---|---|---|
|1|orderId|Mã đơn quét từ mã đơn hàng|Có|ORD-20260101-0042|
|2|hubId|Mã Hub nơi nhập kho|Có|HUB-0007|
|3|slotId|Mã ngăn chứa|Có|A-12|
|4|photos|Ảnh hoặc video tình trạng khi nhập<br>kho|Có|checkin-001.jpg|
|5|sealCode|Mã vạch trên tem niêm phong|Hệ thống sinh|SEAL-88213|
|6|pickupCode|Mã nhận hàng gửi người mua|Hệ thống sinh|482913|



##### **3. Đặc tả use case UC15: Nhận và kiểm tra hàng tại Hub** 

**Bảng 3.13. Thông tin chung UC15** 

|**Mã use case**|UC15|
|---|---|
|**Tên use case**|Nhận và kiểm tra hàng tại Hub (Check-out)|
|**Tác nhân chính**|Người mua|
|**Tác nhân phụ**|Nhân viên Hub|
|**Mục tiêu nghiệp vụ**|Người mua kiểm tra, vận hành thử sản phẩm tối đa 15 phút rồi nhận hoặc từ chối|
|**Tiền điều kiện**|Đơn ở trạng thái STORED; người mua có mã nhận hàng; chưa quá 48 giờ|
|**Hậu điều kiện**|Đồng ý: UC17 đưa đơn sang COMPLETED (hoặc HOLDING với thiết bị điện tử); từ<br>chối: đơn sang DISPUTED, tiền giữ nguyên|
|**Sự kiện kích hoạt**|Người mua đến Hub và xuất trình mã nhận hàng|
|**Quy tắc liên quan**|QT09, QT10, QT11|



28 

**Bảng 3.14. Luồng chính UC15** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1|Người mua|Đến Hub trong 48 giờ và xuất trình mã nhận hàng|
|2|Nhân viên Hub|Quét mã; hệ thống xác thực đơn, chuyển đơn sang INSPECTING|
|3|Nhân viên Hub|Phá tem niêm phong (có chụp ảnh), xuất hàng ra bàn kỹ thuật có nguồn điện|
|4|Người mua|Kiểm tra, vận hành thử tối đa 15 phút|
|5|Người mua|Bấm "Đồng ý nhận hàng"|
|6|Hệ thống|Thực hiện UC17 (include): giải ngân 100% giá bán cho người bán, giữ phí sàn và<br>VAT, chia phần cho Hub, cộng 5 điểm cho hai bên, mở đánh giá|



**Bảng 3.15. Luồng rẽ nhánh và ngoại lệ UC15** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1a|Hệ thống|Quá 48 giờ: UC23 chuyển đơn sang RETURNING, tính phí lưu kho, thông báo<br>người bán thu hồi (UC25), trừ 20 điểm người mua|
|4a|Hệ thống|Hết 15 phút: thu hồi bàn kỹ thuật và cho thêm 5 phút để quyết định; hết 20 phút mà<br>người mua không quyết định thì hệ thống mặc định Đồng ý nhận (QT09) và hiển thị<br>cảnh báo này từ phút thứ 10|
|5a|Người mua|Sản phẩm lỗi hoặc sai mô tả: bấm "Từ chối nhận" và nhập lý do; nhân viên Hub lập<br>biên bản (UC19 extend); đơn sang DISPUTED; tiền giữ nguyên; hàng ở lại Hub; hồ<br>sơ chuyển trọng tài|
|6a|Hệ thống|Sản phẩm thuộc danh mục điện tử giao qua Hub: đơn sang HOLDING, tiền giữ thêm<br>24 giờ; hết hạn không khiếu nại thì UC23 gọi UC17 để giải ngân; có khiếu nại<br>(UC18 extend) thì sang DISPUTED|



**Bảng 3.16. Dữ liệu đầu vào và hiển thị UC15** 

|**STT**|**Trường dữ liệu**|**Mô tả**|**Bắt buộc**|**Ví dụ**|
|---|---|---|---|---|
|1|pickupCode|Mã nhận hàng|Có|482913|
|2|decision|Quyết định (ACCEPT, REJECT)|Có|ACCEPT|
|3|reason|Lý do từ chối|Khi REJECT|Màn hình bị sọc|
|4|evidence|Ảnh hoặc video tại quầy|Không (khuyến<br>khích)|evidence-001.jpg|



##### **4. Đặc tả use case UC16: Bàn giao trực tiếp (P2P)** 

**Bảng 3.17. Thông tin chung UC16** 

|**Mã use case**|UC16|
|---|---|
|**Tên use case**|Bàn giao trực tiếp (P2P)|
|**Tác nhân chính**|Người mua|
|**Tác nhân phụ**|Người bán|
|**Mục tiêu nghiệp vụ**|Hai bên gặp trực tiếp, người mua kiểm tra hàng rồi quét mã QR một lần để giải ngân|
|**Tiền điều kiện**|Đơn ở trạng thái ESCROWED giao P2P; cả hai bên từ 50 điểm; chưa quá 48 giờ kể từ khi<br>ký quỹ|
|**Hậu điều kiện**|Đơn sang COMPLETED; tiền giải ngân cho người bán; mã QR bị vô hiệu|
|**Sự kiện kích hoạt**|Hai bên gặp nhau tại địa điểm tự thỏa thuận|



29 

**Quy tắc liên quan** 

QT10, QT12, QT13 

**Bảng 3.18. Luồng UC16** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1|Người bán|Mở màn hình đơn, bấm "Lấy mã QR"; hệ thống sinh qrToken một lần|
|2|Người mua|Kiểm tra, vận hành thử hàng; hài lòng thì quét mã QR bằng ứng dụng|
|3|Hệ thống|Kiểm tra token hợp lệ, chưa dùng, đúng người mua của đơn; vô hiệu token|
|4|Hệ thống|Thực hiện UC17 (include): giải ngân ngay cho người bán, cộng điểm, mở đánh giá|
|3a|Hệ thống|Token đã dùng hoặc sai: từ chối, báo lỗi|
|3b|Hệ thống|Quá 48 giờ chưa quét: UC23 hủy đơn, hoàn 100% cho người mua, không trừ điểm|
|*|Hệ thống|Sau khi quét QR không có luồng hoàn tiền; người mua tự chấp nhận rủi ro lỗi ẩn khi<br>chọn P2P (đã được cảnh báo ở UC13 bước 2). Hành vi gian dối có thể báo cho<br>Admin để xử lý điểm tín nhiệm|



##### **5. Đặc tả use case UC20: Phân xử tranh chấp** 

**Bảng 3.19. Thông tin chung UC20** 

|**Mã use case**|UC20|
|---|---|
|**Tên use case**|Phân xử tranh chấp (Resolve Dispute)|
|**Tác nhân chính**|Trọng tài viên|
|**Tác nhân phụ**|—|
|**Mục tiêu nghiệp vụ**|Ra phán quyết dựa trên bằng chứng khách quan. Trọng tài là nhân sự của nền tảng nhưng<br>không tham gia giao dịch, không hưởng lợi từ kết quả và quyết định phải kèm lý do, có<br>lưu vết và được kháng nghị|
|**Tiền điều kiện**|Có hồ sơ tranh chấp đang mở; tiền ký quỹ đang bị đóng băng; hàng đã nằm tại Hub (với<br>phán quyết hoàn tiền)|
|**Hậu điều kiện**|Hồ sơ đóng; tiền được hoàn, hoàn một phần hoặc giải ngân; bên vi phạm bị trừ điểm;<br>hàng được trả về bên có quyền nhận|
|**Sự kiện kích hoạt**|Hệ thống chuyển hồ sơ sang trọng tài sau UC14 (4a), UC15 hoặc UC18|
|**Quy tắc liên quan**|QT10, QT11, QT13, QT15, QT16|



**Bảng 3.20. Luồng chính UC20** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|1|Trọng tài viên|Mở hồ sơ tranh chấp trong danh sách chờ|
|2|Hệ thống|Hiển thị biên bản Hub, ảnh/video nhập kho và mở hộp, lịch sử trao đổi, thông tin đơn|
|3|Trọng tài viên|Đánh giá bằng chứng|
|4|Trọng tài viên|Chọn phán quyết: hoàn tiền người mua, giải ngân người bán hoặc hoàn một phần<br>(nhập số tiền hoàn); nhập lý do|
|5|Hệ thống|Thực thi phán quyết qua EscrowService theo QT16; đơn sang REFUNDED (hoàn<br>tiền) hoặc COMPLETED (giải ngân, hoàn một phần)|
|6|Hệ thống|Trừ điểm bên vi phạm (UC24 include), xử lý hàng (Hub trả hàng cho bên có quyền<br>nhận) và thông báo kết quả cho hai bên|



30 

**Bảng 3.21. Luồng rẽ nhánh và ngoại lệ UC20** 

|**Bước**|**Thực hiện bởi**|**Mô tả**|
|---|---|---|
|3a|Trọng tài viên|Thiếu bằng chứng: yêu cầu hai bên bổ sung trong thời hạn; hồ sơ ở trạng thái<br>AWAITING_EVIDENCE|
|5a|Hệ thống|Lỗi khi hoàn tiền hoặc giải ngân: không đổi trạng thái đơn, ghi nhật ký và thử lại;<br>không thực hiện một nửa|
|7a|Người mua<br>hoặc người bán|Kháng nghị trong 48 giờ kể từ phán quyết: hồ sơ chuyển sang trọng tài khác hoặc<br>Admin; phán quyết sau kháng nghị là cuối cùng. Trong thời gian kháng nghị việc<br>thực thi tiền bị hoãn|
|*|Hệ thống|Khiếu nại lỗi ẩn mà người mua không đưa hàng về Hub trong 24 giờ: hồ sơ tự đóng,<br>giải ngân cho người bán (UC23)|



**Bảng 3.22. Dữ liệu đầu vào và hiển thị UC20** 

|**STT**|**Trường dữ liệu**|**Mô tả**|**Bắt buộc**|**Ví dụ**|
|---|---|---|---|---|
|1|disputeId|Mã hồ sơ tranh chấp|Có|DSP-0012|
|2|decision|REFUND_BUYER,<br>RELEASE_SELLER hoặc<br>PARTIAL_REFUND|Có|REFUND_BUYER|
|3|refundAmount|Số tiền hoàn khi<br>PARTIAL_REFUND|Khi hoàn một<br>phần|100000|
|4|reason|Lý do phán quyết|Có|Màn hình lỗi, biên bản Hub<br>xác nhận|
|5|penalizedParty|Bên bị trừ điểm hoặc chịu bồi<br>thường (SELLER, BUYER,<br>HUB, NONE)|Khi có vi<br>phạm|SELLER|



31 

### **CHƯƠNG 4. PHÂN TÍCH CẤU TRÚC VÀ HÀNH VI** 

#### **4.1. Domain modeling** 

##### **4.1.1. Phân tích danh từ – động từ** 

Nhóm đọc bản mô tả nghiệp vụ, gạch chân danh từ và động từ, rồi quyết định danh từ nào là lớp, thuộc tính hoặc bị loại. 

**Bảng 4.1. Phân tích danh từ ứng viên** 

|**Danh từ ứng viên**|**Ngữ cảnh**|**Quyết định: lớp hoặc lý giải**|
|---|---|---|
|Người dùng, người mua,<br>người bán, nhân viên Hub,<br>đối tác, Admin, Trọng tài|Chủ thể thực hiện giao<br>dịch và vận hành|Lớp User; vai trò (role) là thuộc tính; một tài khoản có<br>thể vừa mua vừa bán|
|Ví|Giữ tiền, hai số dư|Lớp Wallet (của người dùng và của nền tảng)|
|Lịch sử số dư|Mỗi lần nạp, rút, khóa,<br>giải ngân|Lớp WalletTransaction, bản ghi bất biến để đối soát|
|Thanh toán|Mỗi lần thử trả tiền, có<br>mã QR và webhook|Lớp Payment|
|Tin đăng bán|Sản phẩm cần bán|Lớp Listing|
|Tin tìm mua|Nhu cầu và ngân sách|Lớp WantedRequest|
|Đề xuất giá, báo giá|Thương lượng|Lớp Offer|
|Đề nghị trao đổi bù trừ|Hoán đổi hai sản phẩm<br>kèm tiền bù|Lớp SwapRequest|
|Đơn hàng|Giao dịch đã chốt giá|Lớp Order, thực thể trung tâm|
|Lần bàn giao|Qua Hub hoặc P2P|Lớp Handover|
|Trạm Hub|Điểm ký gửi|Lớp Hub|
|Ngăn lưu kho|Chứa hàng ký gửi|Lớp StorageSlot|
|Đối tác Hub|Đơn vị sở hữu trạm|Lớp HubPartner|
|Tranh chấp, khiếu nại, kháng<br>nghị|Hàng lỗi hoặc sai mô tả|Lớp Dispute|
|Bằng chứng, biên bản|Căn cứ phân xử|Lớp Evidence|
|Đánh giá|Chấm sao sau giao dịch|Lớp Review|
|Sự kiện điểm tín nhiệm|Cộng trừ điểm|Lớp CreditEvent|
|Chính sách phí|Phí 5%, VAT, phí lưu<br>kho, tỷ lệ chia Hub,<br>ngưỡng điểm|Lớp FeePolicy|
|Phí sàn, VAT, tổng tiền, phí<br>lưu kho|Bóc tách giá|Thuộc tính platformFee, vat, totalAmount, storageFee<br>của Order|
|Mã nhận hàng, tem niêm<br>phong, mã QR|Nhận hàng, bàn giao|Thuộc tính pickupCode, sealCode, qrToken của<br>Handover|
|Điểm tín nhiệm|Uy tín của tài khoản|Thuộc tính creditScore của User|
|Tỷ lệ hao mòn, Serial/IMEI,<br>phụ kiện, kích thước|Mô tả sản phẩm|Thuộc tính của Listing|
|Giờ mở cửa|Thông tin Hub|Thuộc tính openingHours của Hub|
|Cổng thanh toán, eKYC,<br>Map API|Hệ thống ngoài|Loại bỏ; mô hình hóa bằng interface ở tầng thiết kế|



32 

|**Danh từ ứng viên**|**Ngữ cảnh**|**Quyết định: lớp hoặc lý giải**|
|---|---|---|
|Ứng dụng, màn hình, máy<br>quét, máy in tem|Giao diện, thiết bị|Loại bỏ; thuộc tầng trình diễn|



**Bảng 4.2. Phân tích động từ ứng viên** 

|**Động từ**|**Chủ thể – khách thể**|**Ý nghĩa nghiệp vụ**|**Quan hệ**|
|---|---|---|---|
|sở hữu|User – Wallet|Mỗi người dùng có đúng một ví|Composition, 1 — 1|
|ghi nhận|Wallet –<br>WalletTransaction|Mỗi thay đổi số dư có một bản ghi|Composition, 1 — *|
|đăng bán|User – Listing|Người bán đăng nhiều tin|Association, 1 — *|
|đăng tìm<br>mua|User – WantedRequest|Người mua đăng nhiều nhu cầu|Association, 1 — *|
|nhận đề xuất|Listing,<br>WantedRequest – Offer|Một tin nhận nhiều đề xuất hoặc báo<br>giá|Association, 1 — *|
|gửi đề xuất|User – Offer|Người dùng gửi nhiều đề xuất|Association, 1 — *|
|chấp nhận<br>thành|Offer – Order|Đề xuất được chấp nhận tạo ra một<br>đơn|Association, 1 — 0..1|
|mua, bán|User – Order|Mỗi đơn có một người mua và một<br>người bán|Association, * — 1 (hai vai trò)|
|thanh toán|Order – Payment|Một đơn có thể có nhiều lần thử thanh<br>toán|Composition, 1 — *|
|kèm bàn<br>giao|Order – Handover|Mỗi đơn có một lần bàn giao|Composition, 1 — 1|
|diễn ra tại|Handover – Hub|Nhiều lần bàn giao tại một Hub|Association, * — 0..1|
|chứa|Hub – StorageSlot|Một Hub có nhiều ngăn|Composition, 1 — *|
|sở hữu trạm|HubPartner – Hub|Một đối tác có nhiều Hub|Association, 1 — *|
|phát sinh|Order – Dispute|Đơn có thể có một hồ sơ tranh chấp|Association, 1 — 0..1|
|đính kèm|Dispute – Evidence|Hồ sơ có nhiều bằng chứng|Composition, 1 — *|
|được đánh<br>giá|Order – Review|Mỗi bên đánh giá một lần|Association, 1 — 0..2|
|thay đổi<br>điểm|User – CreditEvent|Mỗi hành vi tạo một sự kiện điểm|Association, 1 — *|
|đề nghị trao<br>đổi|Listing – SwapRequest|Một tin nhận nhiều đề nghị trao đổi|Association, 1 — *|



33 

##### **4.1.2. Domain Class Diagram** 



**Hình 4.1. Domain Class Diagram** 

##### **4.1.3. Danh sách lớp miền và từ điển thực thể** 

**Bảng 4.3. Từ điển thực thể** 

|**Lớp**|**Trách nhiệm**<br>**nghiệp vụ**|**Thuộc tính nghiệp vụ**|
|---|---|---|
|User|Tài khoản người<br>dùng và nhân sự vận<br>hành|userId, fullName, phone, ekycStatus, role (USER, PARTNER,<br>HUB_STAFF, ADMIN, ARBITRATOR), hubId (với HUB_STAFF),<br>creditScore (khởi tạo 80)|
|Wallet|Giữ tiền với hai<br>nguồn quỹ độc lập|walletId, ownerType (USER, PLATFORM), availableBalance,<br>holdingBalance|
|WalletTransa<br>ction|Lịch sử mỗi lần đổi<br>số dư|txId, type (TOPUP, WITHDRAW, HOLD, RELEASE, REFUND, FEE,<br>HUB_SHARE, STORAGE_FEE, PENALTY), amount, createdAt, ref|
|Payment|Một lần thanh toán<br>đơn|paymentId, method (QR, WALLET), amount, status (PENDING, PAID,<br>EXPIRED, FAILED), transactionRef, expiresAt|
|Listing|Tin đăng bán sản<br>phẩm|listingId, category, title, price, wearPercent, serialOrImei, accessories,<br>sizeClass (S, M, L), videoUrl, location, status (OPEN, RESERVED, SOLD,<br>CLOSED)|
|WantedReque<br>st|Tin tìm mua|requestId, specs, budget, status|
|Offer|Đề xuất giá hoặc báo<br>giá|offerId, price, round, status (PENDING, ACCEPTED, DECLINED,<br>COUNTERED, EXPIRED), createdAt, expiresAt, orderDeadline|
|SwapRequest|Đề nghị trao đổi bù<br>trừ|swapId, offeredListingId, targetListingId, topUpAmount, status|



34 

|**Lớp**|**Trách nhiệm**<br>**nghiệp vụ**|**Thuộc tính nghiệp vụ**|
|---|---|---|
|Order|Đơn hàng và vòng<br>đời giao dịch|orderId, agreedPrice, platformFee, vat, totalAmount, storageFee, status,<br>createdAt, paymentExpiresAt, sellerDeadline, buyerDeadline, holdUntil,<br>returnDeadline|
|Handover|Một lần bàn giao<br>hàng|handoverId, type (HUB, P2P), pickupCode, sealCode, qrToken,<br>checkedInAt, pickedUpAt|
|Hub|Trạm trung chuyển<br>đã duyệt|hubId, name, address, location, facilities, openingHours, totalSlots, status|
|StorageSlot|Ngăn lưu kho tại<br>Hub|slotId, code, size (S, M, L), status (FREE, OCCUPIED)|
|HubPartner|Đơn vị đối tác sở<br>hữu trạm|partnerId, ownerUserId, organizationName, approvalStatus (PENDING,<br>APPROVED, REJECTED), rejectReason|
|Dispute|Hồ sơ khiếu nại và<br>phán quyết|disputeId, reason, status (OPEN, AWAITING_RETURN,<br>AWAITING_EVIDENCE, DECIDED, APPEALED, CLOSED), decision<br>(REFUND_BUYER, RELEASE_SELLER, PARTIAL_REFUND),<br>refundAmount, penalizedParty, decidedAt|
|Evidence|Bằng chứng của hồ<br>sơ|evidenceId, type (HUB_REPORT, CHECKIN_PHOTO, BUYER_VIDEO,<br>CHAT_LOG, PHOTO), url|
|Review|Đánh giá hai chiều|reviewId, stars (1 đến 5), comment, createdAt|
|CreditEvent|Một lần cộng hoặc<br>trừ điểm|eventId, delta, reason, createdAt|
|FeePolicy|Tham số phí và chế<br>tài do Admin đặt|feeRate (0,05), vatRate, hubShareRate (0,4), storageFeePerDay (10.000),<br>storageFeeCapRate (0,2), minScore (50), highValueLimit (1.000.000; áp<br>dụng cho hạn chế đăng bán của tài khoản dưới minScore), validFrom|



##### **4.1.4. Mối quan hệ và ràng buộc toàn vẹn giữa các lớp** 

**Bảng 4.4. Quan hệ và bản số** 

|**Lớp 1**|**Bản số**|**Lớp 2**|**Loại và quy tắc toàn vẹn**|
|---|---|---|---|
|User|1 — 1|Wallet|Composition. Ví được tạo cùng tài khoản đã eKYC; nền tảng có<br>một ví riêng loại PLATFORM|
|Wallet|1 — *|WalletTransaction|Composition. Bản ghi chỉ thêm, không sửa, không xóa|
|User|1 — *|Listing|Association. Người bán đăng nhiều tin|
|User|1 — *|WantedRequest|Association. Người mua đăng nhiều nhu cầu|
|Listing,<br>WantedReque<br>st|1 — *|Offer|Association. Offer thuộc đúng một tin đăng hoặc một tin tìm<br>mua; báo giá cho tin tìm mua gắn một Listing của người bán|
|Listing|1 — *|SwapRequest|Association. Đề nghị trao đổi gắn hai tin đăng|
|Offer|1 — 0..1|Order|Association. Chỉ Offer ACCEPTED còn hạn mới sinh đơn|
|Order|* — 1|User (buyer)|Association. Mỗi đơn có đúng một người mua|
|Order|* — 1|User (seller)|Association. Mỗi đơn có đúng một người bán, khác người mua|
|Order|1 — *|Payment|Composition. Tối đa một Payment ở trạng thái PAID|
|Order|1 — 1|Handover|Composition. Bàn giao không tồn tại độc lập với đơn|
|Handover|* — 0..1|Hub|Association. Có Hub khi giao qua Hub; không có khi P2P|
|Hub|1 — *|StorageSlot|Composition. Mỗi ngăn chứa một đơn tại một thời điểm|
|HubPartner|1 — *|Hub|Association. Chỉ tạo Hub khi approvalStatus là APPROVED|



35 

|**Lớp 1**|**Bản số**|**Lớp 2**|**Loại và quy tắc toàn vẹn**|
|---|---|---|---|
|HubPartner|1 — 1|User (owner)|Association. Tài khoản đối tác có role PARTNER|
|Hub|1 — *|User (nhân viên)|Association. Nhân viên thuộc một Hub|
|Order|1 — 0..1|Dispute|Association. Dispute chỉ tạo khi từ chối nhận, Hub từ chối nhập<br>kho, hoặc khiếu nại trong thời gian bảo đảm|
|Dispute|1 — *|Evidence|Composition. Hồ sơ phải có ít nhất một biên bản hoặc bằng<br>chứng|
|Order|1 — 0..2|Review|Association. Mỗi bên đánh giá bên kia một lần, chỉ sau khi đơn<br>COMPLETED|
|User|1 — *|CreditEvent|Association. Điểm hiện tại bằng 80 cộng tổng delta|
|Order|* — 1|FeePolicy|Association. Đơn lưu phí và VAT tại thời điểm tạo, không đổi<br>khi chính sách thay đổi|



#### **4.2. Các sơ đồ hành vi** 

Hành vi động được mô hình hóa theo ba góc nhìn: tương tác theo thời gian (Sequence), luồng công việc qua các làn (Activity) và vòng đời của Order (State). 

##### **4.2.1. Sơ đồ Sequence – Đặt hàng, thanh toán ký quỹ, giao nhận qua Hub và nghiệm thu** 

Sơ đồ thể hiện tương tác giữa người mua, người bán, nhân viên Hub, ứng dụng, các bộ điều khiển, dịch vụ ký quỹ, cổng thanh toán và cơ sở dữ liệu trong kịch bản giao nhận qua Hub. Mọi thay đổi tiền đều đi qua EscrowService (mục 4.3). 

36 



**Hình 4.2. Sơ đồ trình tự** 

**Bảng 4.5. Thông điệp trong sơ đồ trình tự** 

|**Pha**|**Thông điệp**|**Mô tả**|
|---|---|---|
|1. Thương<br>lượng|1. Người mua → App|Nhập giá đề xuất|
||2. App → OrderController|makeOffer(listingId, price)|
||3. OrderController → DB|save(Offer PENDING, expiresAt = +24 giờ)|
||4. Người bán → App →<br>OrderController|respond(offerId, ACCEPT)|
||5. OrderController → DB|Offer ACCEPTED; đặt orderDeadline = +2 giờ; thông báo người<br>mua|



37 

|**Pha**|**Thông điệp**|**Mô tả**|
|---|---|---|
|2. Đặt hàng|6. Người mua → App|Chọn Hub hoặc P2P, xác nhận chi phí|
||7. App → OrderController|createOrder(offerId, HUB, hubId, idempotencyKey)|
||8. OrderController →<br>FeeService|breakdown(price): phí 5% và VAT trên phí|
||9. OrderController → DB|save(Order PENDING_PAYMENT, paymentExpiresAt = +15<br>phút)|
|3. Thanh toán<br>ký quỹ|10. App →<br>PaymentController|pay(orderId, QR)|
||11. PaymentController →<br>Gateway|createQr(amount, ref, idempotencyKey)|
||12. Gateway →<br>PaymentController|qr, expiresAt (bằng hạn của đơn)|
||13. PaymentController →<br>App|Hiển thị mã QR|
||14. Người mua → Gateway|Quét QR và chuyển tiền|
||15. Gateway →<br>PaymentController|webhook(paid, transactionRef); kiểm tra chữ ký|
||16. PaymentController →<br>EscrowService|[thành công] lockEscrow(orderId, transactionRef)|
||17. EscrowService → DB|[thành công] một giao dịch CSDL: holdingBalance tăng,<br>WalletTransaction HOLD, Order ESCROWED, Listing<br>RESERVED|
||18. PaymentController →<br>App|[thành công] Thông báo hai bên qua WebSocket|
||19. TimerService → DB|[quá 15 phút] cancel(order); Listing OPEN|
|4. Gửi hàng|20. Người bán → Nhân viên<br>Hub|Đưa hàng và mã đơn|
||21. Nhân viên Hub →<br>HubController|checkIn(orderId, slotId, photos)|
||22. HubController → DB|Order STORED; tạo pickupCode, sealCode; lưu Evidence<br>CHECKIN_PHOTO|
||23. HubController → App|Gửi pickupCode cho người mua; bắt đầu đếm 48 giờ|
|5. Nhận hàng<br>và nghiệm<br>thu|24. Người mua → Nhân viên<br>Hub|Xuất trình pickupCode|
||25. Nhân viên Hub →<br>HubController|verifyPickup(pickupCode): Order INSPECTING|
||26. Người mua|Kiểm tra, vận hành thử tối đa 15 phút|
||27. App → OrderController|[đạt] accept(orderId)|
||28. OrderController →<br>EscrowService|[đạt] releaseToSeller(orderId) hoặc holdForWarranty(orderId) với<br>đồ điện tử; điểm +5 qua CreditScoreService; Order<br>COMPLETED hoặc HOLDING|
||29. OrderController → DB|[lỗi] reject(reason): Order DISPUTED; Nhân viên Hub lập biên<br>bản|



38 

##### **4.2.2. Sơ đồ Activity – Quy trình từ đăng tin đến nghiệm thu** 

Sơ đồ hoạt động mô tả luồng công việc từ khi người bán đăng tin đến khi giao dịch kết thúc, phân định trách nhiệm qua 6 làn: Người bán, Người mua, Hệ thống PassBox, Cổng thanh toán, Nhân viên Hub, Trọng tài viên. 



**Hình 4.3. Sơ đồ hoạt động** 

Thứ tự các nút, từ trên xuống: 

- Nút bắt đầu ở làn Người bán → "Đăng tin bán" → Hệ thống: "Lưu tin và hiển thị theo vị trí". 

- Người mua: "Tìm kiếm và chọn tin" → "Gửi đề xuất giá" → Người bán: "Phản hồi" → quyết định [Phản hồi?]: Accept đi tiếp; Counter-offer quay lại bước gửi đề xuất của bên kia (tối đa 3 lượt mỗi bên); Decline hoặc hết hạn 24 giờ đi tới kết thúc "Đàm phán thất bại". 

- Người mua: "Đặt hàng: chọn hình thức giao nhận, xác nhận chi phí" (trong 2 giờ) → Hệ thống: "Tạo đơn, tính giá + phí 5% + VAT, đặt hạn 15 phút" → quyết định [Hình thức thanh 

39 

toán?]: QR thì Cổng thanh toán "Xử lý giao dịch"; Ví thì Hệ thống "Chuyển số dư khả dụng sang tạm giữ". 

- Quyết định [Thanh toán thành công?]: Không thì quay lại bước thanh toán nếu còn hạn, hết 15 phút thì "Hủy đơn, mở bán lại" rồi kết thúc; Có thì đi tiếp. 

- Fork sau thanh toán thành công, hai nhánh song song: (a) Hệ thống "Khóa ký quỹ, đặt tin Reserved"; (b) Hệ thống "Thông báo người bán, bắt đầu đếm hạn bàn giao"; join gộp lại. 

- Quyết định [Hình thức giao nhận?]. Nhánh Hub: Người bán "Mang hàng đến Hub" (hạn 24 giờ) → Nhân viên Hub "Kiểm tra, chụp ảnh, dán tem, nhập kho" (nếu ngoại quan không khớp: "Lập biên bản" rồi sang nhánh Lỗi) → Hệ thống "Gửi mã nhận hàng, đếm 48 giờ" → Người mua "Đến Hub, xuất trình mã" (quá 48 giờ: "Tính phí lưu kho, thu hồi hàng" rồi kết thúc) → Nhân viên Hub "Xuất hàng ra bàn kỹ thuật" → Người mua "Kiểm tra tối đa 15 phút" → quyết định [Kết quả?]. Nhánh P2P: Người mua và Người bán "Gặp, kiểm tra hàng" (hạn 48 giờ) → Người bán "Xuất trình QR một lần" → Người mua "Quét QR" → đi thẳng tới "Giải ngân" (không qua cổng thiết bị điện tử). 

- Kết quả Đạt: quyết định [Thiết bị điện tử?]: Có thì Hệ thống "Giữ tiền 24 giờ" rồi (hết hạn không khiếu nại, hoặc khiếu nại thì sang nhánh Lỗi) tiếp; Không thì đi tiếp → Hệ thống "Giải ngân 100% giá bán, chia phí Hub, cộng điểm, mở đánh giá" → Người mua và Người bán "Đánh giá hai chiều" → kết thúc "Hoàn tất". 

- Kết quả Lỗi: Nhân viên Hub "Lập biên bản" → Hệ thống "Giữ tiền, chuyển trọng tài" → Trọng tài "Phân xử" → quyết định [Phán quyết?]: Hoàn tiền thì Hệ thống "Hoàn tiền người mua"; Giải ngân thì "Giải ngân người bán"; Hoàn một phần thì "Chia tiền theo phán quyết"; cả ba nhánh nối vào "Trừ điểm bên vi phạm" rồi kết thúc "Kết thúc tranh chấp". 

**Phân tích các nút điều khiển luồng** 

- **Vòng lặp thương lượng:** Counter-offer đưa luồng về bước gửi đề xuất của bên kia; vòng lặp kết thúc khi Accept, Decline, hết số lượt hoặc hết hạn Offer. 

- **Vòng thử lại thanh toán:** thanh toán thất bại thì quay lại bước chọn thanh toán miễn là đơn còn hạn 15 phút. 

- **Fork và join sau ký quỹ:** khóa tiền và khởi động bộ đếm hạn diễn ra song song; hai việc cùng xong thì mới sang giao nhận. 

- **Hai cổng rẽ nhánh giao nhận:** Hub hoặc P2P; ở nhánh Hub, kết quả kiểm tra Đạt hoặc Lỗi quyết định giải ngân hay tranh chấp. 

- **Cổng thiết bị điện tử:** chỉ danh mục điện tử giao qua Hub mới có thêm thời gian giữ tiền 24 giờ. 

##### **4.2.3. Sơ đồ State – Trạng thái đơn hàng** 

Sơ đồ máy trạng thái mô tả vòng đời của Order. Đơn có 10 trạng thái, trong đó 3 trạng thái kết thúc là COMPLETED, REFUNDED và CANCELLED. 

40 



**Hình 4.4. Sơ đồ trạng thái của Order** 

**Bảng 4.6. Bảng chuyển trạng thái của Order** 

|**Trạng thái**<br>**nguồn**|**Sự kiện**|**Điều kiện bảo vệ**|**Hành động**|**Trạng thái đích**|
|---|---|---|---|---|
|(khởi tạo)|Người mua đặt<br>hàng|Offer ACCEPTED<br>còn hạn 2 giờ; tin<br>chưa có đơn đang xử<br>lý|Tạo đơn, tính giá + phí + VAT, đặt<br>hạn 15 phút|PENDING_PAY<br>MENT|
|PENDING_P<br>AYMENT|Webhook thành<br>công hoặc trả<br>bằng ví|Chữ ký hợp lệ; còn<br>trong 15 phút; đủ<br>tiền|Khóa tiền vào số dư tạm giữ; tin<br>Reserved; đếm 24 giờ (Hub) hoặc<br>48 giờ (P2P)|ESCROWED|
|PENDING_P<br>AYMENT|Hết hạn|Quá 15 phút|Hủy đơn; tin mở bán lại|CANCELLED|
|PENDING_P<br>AYMENT|Người mua hủy|—|Hủy đơn; tin mở bán lại|CANCELLED|
|ESCROWED|Check-in tại Hub|Trong 24 giờ; ngoại<br>quan khớp mô tả|Chụp ảnh, dán tem, tạo mã nhận<br>hàng, đếm 48 giờ|STORED|
|ESCROWED|Hub từ chối nhập<br>kho|Ngoại quan không<br>khớp mô tả|Lập biên bản; giữ tiền; chuyển<br>trọng tài|DISPUTED|
|ESCROWED|Hết hạn gửi hàng|Quá 24 giờ (Hub)|Hoàn 100% giá, phí, VAT; trừ 20<br>điểm người bán|CANCELLED|
|ESCROWED|Quét mã QR P2P|Mã hợp lệ, chưa<br>dùng; trong 48 giờ|Thực hiện UC17: giải ngân ngay|COMPLETED|
|ESCROWED|Hết hạn bàn giao<br>P2P|Quá 48 giờ|Hoàn 100%; không trừ điểm|CANCELLED|
|STORED|Người mua xuất<br>trình mã|Trong 48 giờ|Xuất kho ra bàn kỹ thuật; đếm 15<br>phút|INSPECTING|
|STORED|Hết hạn nhận<br>hàng|Quá 48 giờ|Tính phí lưu kho; thông báo thu<br>hồi; trừ 20 điểm người mua; đặt<br>returnDeadline +3 ngày|RETURNING|
|INSPECTING|Người mua đồng<br>ý nhận, hoặc hết<br>20 phút không<br>quyết định|Không thuộc danh<br>mục điện tử|Giải ngân 100% giá bán; chia phí<br>Hub; cộng điểm; mở đánh giá|COMPLETED|



41 

|**Trạng thái**<br>**nguồn**|**Sự kiện**|**Điều kiện bảo vệ**|**Hành động**|**Trạng thái đích**|
|---|---|---|---|---|
|INSPECTING|Người mua đồng<br>ý nhận, hoặc hết<br>20 phút không<br>quyết định|Thuộc danh mục<br>điện tử|Giữ tiền thêm 24 giờ (holdUntil)|HOLDING|
|INSPECTING|Người mua từ<br>chối|Sản phẩm lỗi hoặc<br>sai mô tả|Lập biên bản; giữ nguyên tiền;<br>chuyển trọng tài|DISPUTED|
|HOLDING|Hết thời gian bảo<br>đảm|Không có khiếu nại|Giải ngân; cộng điểm; mở đánh giá|COMPLETED|
|HOLDING|Người mua khiếu<br>nại|Trong 24 giờ|Tạo hồ sơ tranh chấp<br>(AWAITING_RETURN): người<br>mua đưa hàng về Hub trong 24 giờ|DISPUTED|
|DISPUTED|Hết hạn đưa hàng<br>về Hub|Khiếu nại lỗi ẩn; quá<br>24 giờ chưa nộp<br>hàng|Đóng hồ sơ; giải ngân người bán|COMPLETED|
|DISPUTED|Phán quyết giải<br>ngân|Trọng tài quyết định;<br>hết hạn kháng nghị|Giải ngân người bán; trừ điểm bên<br>vi phạm|COMPLETED|
|DISPUTED|Phán quyết hoàn<br>một phần|Trọng tài quyết định;<br>hết hạn kháng nghị|Hoàn refundAmount cho người<br>mua; giải ngân phần còn lại; giữ<br>phí|COMPLETED|
|DISPUTED|Phán quyết hoàn<br>tiền|Hàng đã nằm tại<br>Hub; hết hạn kháng<br>nghị|Hoàn 100% giá, phí, VAT; trừ điểm<br>hoặc truy thu bên vi phạm|REFUNDED|
|RETURNING|Người bán thu<br>hồi hàng (UC25)<br>hoặc hết hạn thu<br>hồi|Hub xác nhận trả<br>hàng, hoặc quá 3<br>ngày|Tất toán phí lưu kho cho Hub; hoàn<br>giá còn lại cho người mua; giữ phí<br>sàn và VAT; nếu quá hạn thu hồi thì<br>trừ 20 điểm người bán|CANCELLED|



#### **4.3. Hoàn thiện Design Class** 

##### **4.3.1. Phương pháp chuyển đổi từ Domain Model sang Design Class Model** 

Nhóm dùng mẫu Boundary – Control – Entity (BCE) kết hợp nguyên tắc SOLID và GRASP: 

- **Lớp biên «boundary»:** nhận thao tác và hiển thị kết quả (CheckoutScreen, HubStationScreen). 

- **Lớp điều khiển «control»:** các Controller tiếp nhận yêu cầu từ lớp biên và các Service thực thi quy tắc nghiệp vụ (EscrowService, FeeService, CreditScoreService, TimerService, NotificationService). 

- **Lớp thực thể «entity»:** giữ dữ liệu và quy tắc nội tại (Order, Wallet, Listing, Offer, Handover, Hub, Dispute). 

- **Repository và Gateway:** Repository che việc truy cập CSDL; interface PaymentGateway, EkycProvider, MapProvider che hệ thống ngoài. 

Quy ước phụ thuộc: Controller chỉ gọi Service; mọi thao tác thay đổi tiền chỉ nằm trong EscrowService (PaymentController, OrderController, DisputeController, HubController và TimerService đều gọi EscrowService, không ghi trực tiếp vào CSDL ví). 

42 



**Hình 4.5. Design Class Diagram** 

##### **4.3.2. Bảng đặc tả chi tiết các Design Class** 

**Bảng 4.7. Design class** 

|**Lớp**|**Stereotyp**<br>**e**|**Thuộc tính (-**<br>**private)**|**Phương thức (+ public)**|**Trách nhiệm**|
|---|---|---|---|---|
|CheckoutScreen|«boundar<br>y»|- orderId: String|+ showBreakdown(): void; +<br>showQr(): void; +<br>showResult(): void|Hiển thị ba thành<br>phần giá, mã QR và<br>kết quả|
|HubStationScreen|«boundar<br>y»|- hubId: String|+ scanOrder(): void; +<br>confirmCheckIn(): void; +<br>scanPickup(): void; +<br>showReport(): void|Màn hình của nhân<br>viên Hub|



43 

|**Lớp**|**Stereotyp**<br>**e**|**Thuộc tính (-**<br>**private)**|**Phương thức (+ public)**|**Trách nhiệm**|
|---|---|---|---|---|
|ListingController|«control»|- listingService:<br>ListingService|+ create(req): Listing; +<br>search(lat, lng, radiusKm, q):<br>List|Đăng tin và tìm theo<br>bán kính|
|OrderController|«control»|- escrow:<br>EscrowService; -<br>feeService:<br>FeeService; -<br>orderRepo:<br>OrderRepository|+ makeOffer(listingId, price):<br>Offer; + respond(offerId,<br>action): Offer; +<br>createOrder(offerId, type,<br>hubId): Order; +<br>accept(orderId): Order; +<br>reject(orderId, reason): Dispute|Điều phối thương<br>lượng, tạo đơn,<br>nghiệm thu|
|PaymentController|«control»|- gateway:<br>PaymentGateway; -<br>escrow:<br>EscrowService|+ pay(orderId, method):<br>PaymentInfo; +<br>onWebhook(body, signature):<br>void; + topUp(amount):<br>PaymentInfo; +<br>withdraw(amount): void|Thanh toán, nạp, rút<br>và nhận webhook;<br>gọi EscrowService<br>khi cần khóa tiền|
|HubController|«control»|- orderRepo:<br>OrderRepository; -<br>escrow:<br>EscrowService|+ checkIn(orderId, slotId,<br>photos): Order; +<br>rejectCheckIn(orderId, report):<br>Dispute; + verifyPickup(code):<br>Order; + p2pScan(qrToken):<br>Order; +<br>returnToSeller(orderId): Order|Check-in, check-out,<br>P2P và thu hồi hàng|
|DisputeController|«control»|- escrow:<br>EscrowService; -<br>credit:<br>CreditScoreService|+ open(orderId, reason,<br>evidence): Dispute; +<br>getCase(id): Dispute; +<br>decide(id, decision, reason,<br>refundAmount): Dispute; +<br>appeal(id): Dispute|Khiếu nại, phân xử,<br>kháng nghị|
|EscrowService|«control»|- walletRepo:<br>WalletRepository; -<br>orderRepo:<br>OrderRepository; -<br>feeService:<br>FeeService|+ lockEscrow(orderId, ref):<br>Order; +<br>payFromWallet(orderId):<br>Order; +<br>releaseToSeller(orderId):<br>Order; +<br>holdForWarranty(orderId):<br>Order; + refundBuyer(orderId,<br>amount): Order; +<br>settleReturn(orderId): Order; +<br>creditUnmatchedPayment(userI<br>d, amount): void|Mọi thay đổi tiền ký<br>quỹ đi qua lớp này,<br>mỗi thao tác trong<br>một giao dịch CSDL|
|FeeService|«control»|- policy: FeePolicy|+ breakdown(price: long):<br>Breakdown; +<br>storageFee(order, now): long; +<br>hubShare(order): long|Tính giá + phí 5% +<br>VAT, phí lưu kho,<br>phần chia Hub (nơi<br>duy nhất tính tiền)|
|CreditScoreService|«control»|- rules: FeePolicy|+ apply(userId, reason): int; +<br>canUseP2P(userId): boolean; +<br>canSellHighValue(userId,<br>price): boolean|Cập nhật điểm và<br>chế tài dưới 50|
|TimerService|«control»|- orderRepo:<br>OrderRepository; -<br>escrow:<br>EscrowService; -<br>credit:<br>CreditScoreService|+ scanExpired(now: Instant):<br>void|Chạy mỗi phút, xử lý<br>mốc 15 phút, 2 giờ<br>(Offer), 24 giờ, 48<br>giờ, 3 ngày, hết bảo<br>đảm, đối soát thanh<br>toán|



44 

|**Lớp**|**Stereotyp**<br>**e**|**Thuộc tính (-**<br>**private)**|**Phương thức (+ public)**|**Trách nhiệm**|
|---|---|---|---|---|
|NotificationService|«control»|- ws:<br>WebSocketBroker|+ notify(userId, event): void|Đẩy sự kiện trạng<br>thái đơn tới người<br>dùng|
|Order|«entity»|- orderId: String; -<br>agreedPrice: long; -<br>platformFee: long; -<br>vat: long; -<br>totalAmount: long; -<br>storageFee: long; -<br>status: OrderStatus; -<br>paymentExpiresAt:<br>Instant|+ applyBreakdown(b:<br>Breakdown): void; +<br>changeStatus(st): void; +<br>isElectronic(): boolean|Aggregate Root,<br>kiểm tra chuyển<br>trạng thái hợp lệ|
|Wallet|«entity»|- walletId: String; -<br>availableBalance:<br>long; -<br>holdingBalance: long|+ topUp(amount): void; +<br>moveToHolding(amount): void;<br>+ deductHolding(amount):<br>void; + credit(amount): void|Aggregate Root của<br>một số dư; không<br>cho số dư âm; việc<br>chuyển tiền giữa hai<br>ví do EscrowService<br>điều phối|
|Listing|«entity»|- listingId: String; -<br>price: long; - status:<br>ListingStatus|+ reserve(): void; + reopen():<br>void|Khóa và mở lại tin<br>đăng|
|Offer|«entity»|- offerId: String; -<br>price: long; - round:<br>int; - status:<br>OfferStatus; -<br>expiresAt: Instant|+ accept(): void; + decline():<br>void; + counter(price): Offer|Một vòng thương<br>lượng; kiểm tra giới<br>hạn 3 lượt|
|Handover|«entity»|- type:<br>HandoverType; -<br>pickupCode: String; -<br>sealCode: String; -<br>qrToken: String|+ checkIn(slot): void; +<br>verifyPickup(code): boolean; +<br>consumeQr(token): boolean|Giữ mã nhận hàng và<br>mã QR một lần|
|Dispute|«entity»|- disputeId: String; -<br>status: DisputeStatus;<br>- decision: Decision|+ addEvidence(e): void; +<br>decide(decision, amount): void;<br>+ close(): void|Hồ sơ và phán quyết|
|OrderRepository|«repositor<br>y»|—|+ save(o): Order; +<br>findById(id): Order; +<br>findExpired(now): List|Lưu và truy vấn đơn|
|WalletRepository|«repositor<br>y»|—|+ findByUser(id): Wallet; +<br>save(w, tx): void|Lưu số dư và bản ghi<br>lịch sử trong một<br>giao dịch CSDL|
|PaymentGateway|«interface<br>»|—|+ createQr(amount, ref, key):<br>QrInfo; + queryStatus(ref):<br>Status; + payout(account,<br>amount): Result; +<br>verifySignature(body, sig):<br>boolean|Chuẩn hóa tích hợp<br>cổng thanh toán<br>(hoàn tiền về ví nên<br>không cần refund<br>qua cổng)|
|EkycProvider|«interface<br>»|—|+ verify(cccd, phone):<br>KycResult|Chuẩn hóa tích hợp<br>eKYC|
|MapProvider|«interface<br>»|—|+ geocode(address): LatLng; +<br>autocomplete(q): List|Chuẩn hóa tích hợp<br>bản đồ (khoảng cách<br>và bán kính do<br>PostGIS tính)|



45 

##### **4.3.3. Phân tích các nguyên tắc và mẫu thiết kế áp dụng** 

**Bảng 4.8. Nguyên tắc và mẫu thiết kế** 

|**Mẫu / nguyên tắc**|**Lớp áp dụng**|**Tác dụng và NFR đáp ứng**|
|---|---|---|
|BCE|CheckoutScreen, HubStationScreen /<br>các Controller và Service / các Entity|Tách lớp hiển thị khỏi nghiệp vụ; đổi giao diện từ web<br>sang ứng dụng di động không ảnh hưởng Service và<br>Entity|
|Adapter, Gateway,<br>DIP, OCP|PaymentGateway, EkycProvider,<br>MapProvider và các Adapter cài đặt|PaymentController và EscrowService chỉ phụ thuộc<br>interface; thêm cổng thanh toán mới chỉ cần thêm một<br>Adapter, không sửa lớp nghiệp vụ (NFR07)|
|Aggregate Root|Order, Wallet|Mọi thay đổi trạng thái đơn và số dư phải qua phương<br>thức của hai lớp này, bảo đảm không thể giải ngân khi<br>đơn chưa nghiệm thu và số dư không âm|
|Repository|OrderRepository, WalletRepository|Che CSDL; WalletRepository.save ghi số dư và lịch<br>sử trong cùng một giao dịch CSDL (NFR05)|
|State|Order.changeStatus|Chỉ chấp nhận các chuyển ở Bảng 4.6, nên API trả lỗi<br>INVALID_TRANSITION khi gọi sai thứ tự|
|Scheduler|TimerService|Quét các đơn đã quá hạn dựa trên các cột hạn lưu<br>trong CSDL, không mất mốc khi khởi động lại<br>(NFR06)|
|Facade / Single<br>Point of Money|EscrowService|Mọi thao tác tiền chỉ nằm trong một Service nên dễ<br>kiểm toán và kiểm thử; Controller không ghi trực tiếp<br>CSDL ví|
|GRASP –<br>Information<br>Expert|Wallet, Handover, FeeService|Wallet tự kiểm tra đủ số dư; Handover tự kiểm tra mã<br>nhận hàng; FeeService là nơi duy nhất tính phí và<br>VAT, Order chỉ lưu kết quả (applyBreakdown)|
|Low Coupling,<br>High Cohesion|Controller theo phân hệ|Mỗi Controller phụ trách một phân hệ; mọi thao tác<br>tiền chỉ nằm trong EscrowService|



46 

**CHƯƠNG 5. THIẾT KẾ KIẾN TRÚC VÀ INTERFACE (API)** 

#### **5.1. Thiết kế kiến trúc** 

##### **5.1.1. Kiến trúc tổng thể** 

Hệ thống áp dụng kiến trúc phân lớp (layered) kiểu client – server, kết hợp thông báo theo sự kiện cho luồng trạng thái đơn giữa người mua, người bán và Trạm Hub. Các ứng dụng đầu cuối chỉ giao tiếp với máy chủ qua REST/HTTPS; nghiệp vụ nằm ở lớp Service; dữ liệu và hệ thống ngoài được cách ly ở lớp dưới cùng. 



**Hình 5.1. Kiến trúc tổng thể** 

47 

##### **5.1.2. Mô tả các lớp** 

**Bảng 5.1. Các lớp kiến trúc** 

|**Lớp**|**Thành phần**|**Trách nhiệm**|
|---|---|---|
|Presentation|Ứng dụng web người dùng,<br>Cổng Hub, Cổng quản trị|Hiển thị và nhận thao tác; không chứa quy tắc nghiệp vụ;<br>Cổng Hub dùng camera quét mã đơn và mã nhận hàng, in<br>tem nhiệt bằng lệnh in của trình duyệt|
|API|REST/HTTPS, JWT, kiểm tra<br>quyền theo vai trò, WebSocket|Điểm vào duy nhất; xác thực; định tuyến; đẩy thông báo<br>trạng thái đơn|
|Business /<br>Service|Escrow, Order, Listing, Hub,<br>Dispute, CreditScore, Fee,<br>Notification, Timer|Cài đặt quy tắc nghiệp vụ, tính tiền, vòng đời đơn, hẹn giờ|
|Data access và<br>Adapter|Repository (JPA); EkycAdapter,<br>PaymentAdapter, MapAdapter|Truy cập CSDL; tích hợp hệ thống ngoài qua interface|
|Data|PostgreSQL với PostGIS, MinIO|Lưu giao dịch, vị trí, ảnh và video|



##### **5.1.3. Lựa chọn công nghệ** 

**Bảng 5.2. Lựa chọn công nghệ** 

|**Hạng mục**|**Lựa chọn**|**Lý do**|
|---|---|---|
|Giao diện|React, TypeScript, Vite; ba cổng web;<br>Leaflet cho bản đồ|Một mã nguồn chạy trên điện thoại và máy tính;<br>trình duyệt quét được mã QR bằng camera|
|Backend|Java 21, Spring Boot 3 (Web, Security,<br>Data JPA)|Kiến trúc phân lớp rõ; quản lý giao dịch CSDL sẵn<br>có cho thao tác ví|
|Cơ sở dữ liệu|PostgreSQL 16 với PostGIS|Giao dịch ACID cho ví; truy vấn bán kính bằng<br>ST_DWithin|
|Bản đồ|OpenStreetMap (hiển thị, geocode)|Được phép theo bản mô tả; không tính phí; chỉ<br>dùng để hiển thị và geocode, còn lọc bán kính do<br>PostGIS làm|
|Lưu tệp|MinIO (tương thích S3)|Lưu ảnh và video; CSDL chỉ giữ đường dẫn|
|Hẹn giờ|Spring Scheduler kết hợp cột hạn trong<br>CSDL|Không mất mốc giờ khi khởi động lại|
|Thời gian thực|WebSocket (STOMP)|Đẩy thông báo ký quỹ, mã nhận hàng, phán quyết|
|Tích hợp ngoài|REST và webhook tới nhà cung cấp<br>eKYC, cổng thanh toán VietQR|Nhà cung cấp cụ thể do nhóm chọn theo môi trường<br>thử của họ|
|Triển khai|Docker, Docker Compose, Nginx|Lặp lại được, dựng bằng một lệnh|



##### **5.1.4. Quyết định kiến trúc và đáp ứng yêu cầu phi chức năng** 

**Bảng 5.3. Quyết định kiến trúc theo NFR** 

|**NFR**|**Quyết định kiến trúc**|
|---|---|
|NFR01 Hiệu năng|Chỉ mục không gian GiST trên cột vị trí của Listing và Hub; phân trang kết quả;<br>WebSocket thay cho polling|
|NFR02 Khả dụng|Đơn lưu ngay khi tạo nên mất kết nối cổng thanh toán không làm mất đơn; health-check<br>và tự khởi động lại container. Một máy chủ chỉ đạt mục tiêu 99% của giai đoạn pilot;<br>99,5% cần thêm bản dự phòng|



48 

|**NFR**|**Quyết định kiến trúc**|
|---|---|
|NFR04 Bảo mật|HTTPS; JWT ngắn hạn; kiểm tra chữ ký HMAC của webhook; không lưu dữ liệu thẻ; mã<br>hóa số CCCD khi lưu|
|NFR05 Toàn vẹn|Mọi thay đổi số dư ghi cùng bản ghi WalletTransaction trong một giao dịch CSDL qua<br>EscrowService; Idempotency-Key cho tạo đơn và thanh toán; webhook xử lý idempotent;<br>job đối soát hằng ngày so sánh số dư với tổng lịch sử và gọi queryStatus cho thanh toán<br>treo|
|NFR06 Chính xác thời<br>gian|Hạn 15 phút, 24 giờ, 48 giờ lưu thành cột trong bảng Order; TimerService quét mỗi phút<br>theo các cột này|
|NFR07 Mở rộng|Interface PaymentGateway, EkycProvider, MapProvider; Service tách theo phân hệ nên<br>có thể tách thành dịch vụ riêng khi cần|
|NFR08 Sao lưu|pg_dump hằng ngày; sao lưu thư mục dữ liệu MinIO; giữ biên bản và bằng chứng tối<br>thiểu 12 tháng|
|NFR09 Tuân thủ|Tài khoản đảm bảo tách bạch ở đối tác thanh toán; chỉ lưu dữ liệu cá nhân cần thiết, có<br>đồng ý của người dùng; hạn mức nạp/rút và danh mục hàng cấm cấu hình được|



##### **5.1.5. Triển khai** 

Một máy chủ Ubuntu chạy Docker Compose với bốn container: Nginx (TLS, web tĩnh, chuyển tiếp /api), passbox-api (Spring Boot, gồm cả TimerService), postgres (PostgreSQL và PostGIS) và minio. Ứng dụng người dùng chỉ nói chuyện với Nginx; chỉ passbox-api được gọi tới CSDL, MinIO và các dịch vụ ngoài. Cấu hình này dùng một bản passbox-api nên bộ hẹn giờ không chạy trùng; khi chạy nhiều bản cần thêm cơ chế khóa job (ví dụ ShedLock). 



**Hình 5.2. Sơ đồ triển khai** 

49 

#### **5.2. Interface (API)** 

##### **5.2.1. Quy ước chung** 

**Bảng 5.4. Quy ước API** 

|**Hạng mục**|**Quy ước**|
|---|---|
|Base URL|https://api.passbox.example/v1|
|Định dạng|JSON, UTF-8; thời gian theo ISO 8601 (UTC); tiền là số nguyên VNĐ|
|Xác thực|Người dùng và nhân viên: Authorization: Bearer <JWT>. Webhook cổng thanh toán: chữ ký<br>HMAC ở header X-Signature|
|Phân quyền|Theo vai trò: USER, PARTNER, HUB_STAFF, ADMIN, ARBITRATOR; API quản trị có<br>tiền tố /admin, API Hub có tiền tố /hub, API đối tác có tiền tố /partner|
|Idempotency|API tạo đơn và thanh toán nhận header Idempotency-Key để chống trùng|
|Phân trang|page, size; phản hồi có totalElements|
|Lỗi|{"code", "message", "details"} kèm mã HTTP tương ứng|



##### **5.2.2. Danh sách API** 

**Bảng 5.5. Danh sách API** 

|**Nhóm**|**Method**|**Endpoint**|**Mô tả**|**UC**|
|---|---|---|---|---|
|Xác thực|POST|/auth/register|Đăng ký tài khoản|UC01|
||POST|/auth/login|Đăng nhập, trả JWT|Chung|
||POST|/kyc/verify|Gửi CCCD và số điện thoại để<br>eKYC|UC01|
|Ví|GET|/wallet|Xem hai số dư|UC02|
||POST|/wallet/topups|Tạo lệnh nạp tiền VietQR|UC02|
||POST|/wallet/withdrawals|Rút tiền về ngân hàng|UC03|
||GET|/wallet/transactions|Lịch sử số dư|UC02|
|Tin đăng|POST|/listings|Đăng tin bán|UC05|
||PUT,<br>DELETE|/listings/{id}|Sửa, đóng tin khi chưa có đơn|UC05|
||GET|/listings?<br>lat=&lng=&radiusKm=&category=&<br>q=|Tìm theo bán kính (mặc định 3, tối<br>đa 5 km)|UC06|
||GET|/listings/{id}|Chi tiết tin|UC06|
||POST|/wanted-requests|Đăng tin tìm mua|UC07|
||POST|/wanted-requests/{id}/quotes|Chào giá tin tìm mua (kèm listingId)|UC08|
||POST|/swaps|Đề nghị trao đổi bù trừ (Could)|UC09|
|Hub|GET|/hubs?lat=&lng=&radiusKm=|Danh sách Hub đã duyệt gần vị trí|UC06|
||POST|/hub-applications|Đối tác nộp hồ sơ Trạm Hub|UC10|
||GET|/admin/hub-applications?status=|Danh sách hồ sơ chờ duyệt|UC11|
||POST|/admin/hub-applications/{id}/<br>decision|Phê duyệt hoặc từ chối|UC11|



50 

|**Nhóm**|**Method**|**Endpoint**|**Mô tả**|**UC**|
|---|---|---|---|---|
||POST,<br>DELETE|/partner/hubs/{id}/staff|Tạo, khóa tài khoản nhân viên Hub|UC26|
||POST,<br>DELETE|/admin/arbitrators|Tạo, khóa tài khoản trọng tài|UC26|
|Thương<br>lượng|POST|/listings/{id}/offers|Gửi đề xuất giá|UC12|
||POST|/offers/{id}/respond|Bên nhận: Accept, Decline, Counter|UC12|
|Đơn hàng|POST|/orders|Tạo đơn từ Offer đã chấp nhận|UC13|
||GET|/orders/{id}|Xem đơn và ba thành phần giá|UC13|
||POST|/orders/{id}/payments|Thanh toán bằng QR hoặc số dư ví|UC13|
||POST|/orders/{id}/cancel|Hủy đơn khi còn<br>PENDING_PAYMENT|UC13|
||POST|/payments/webhook|Cổng thanh toán báo kết quả|UC22|
|Giao nhận|POST|/hub/orders/{id}/check-in|Nhân viên nhập kho|UC14|
||GET|/hub/orders/{id}/seal-label|Tệp tem niêm phong để in|UC14|
||POST|/hub/orders/{id}/reject-checkin|Từ chối nhập kho kèm biên bản|UC14,<br>UC19|
||POST|/hub/pickups/verify|Xác thực mã nhận hàng, xuất kho|UC15|
||POST|/orders/{id}/accept|Người mua đồng ý nhận (gọi UC17)|UC15|
||POST|/orders/{id}/reject|Người mua từ chối nhận|UC15|
||GET|/orders/{id}/handover/qr|Người bán lấy mã QR một lần|UC16|
||POST|/orders/{id}/handover/scan|Người mua quét mã QR|UC16|
||POST|/hub/orders/{id}/return-to-seller|Hub xác nhận trả hàng cho người<br>bán|UC25|
|Tranh<br>chấp|POST|/hub/orders/{id}/incident-report|Nhân viên Hub lập biên bản; xác<br>nhận nhận lại hàng khiếu nại|UC19|
||POST|/orders/{id}/disputes|Người mua gửi khiếu nại|UC18|
||POST|/disputes/{id}/evidence|Bổ sung bằng chứng (ảnh, video)|UC18,<br>UC20|
||GET|/admin/disputes?status=|Danh sách hồ sơ|UC20|
||GET|/admin/disputes/{id}|Hồ sơ và bằng chứng|UC20|
||POST|/admin/disputes/{id}/request-<br>evidence|Yêu cầu bổ sung bằng chứng|UC20|
||POST|/admin/disputes/{id}/decision|Phán quyết|UC20|
||POST|/disputes/{id}/appeal|Kháng nghị trong 48 giờ|UC20|
|Đánh giá|POST|/orders/{id}/reviews|Chấm sao và nhận xét|UC21|
|Chính<br>sách|GET,<br>PUT|/admin/policies|Xem và sửa phí, VAT, phí lưu kho,<br>tỷ lệ chia Hub, ngưỡng điểm|UC04|
|Thời gian<br>thực|WS|/ws/orders|Đẩy sự kiện trạng thái đơn|UC13 đến<br>UC20|



51 

UC23 (xử lý quá hạn) và UC24 (cập nhật điểm) do TimerService và các Service gọi nội bộ, không mở API công khai. UC17 là use case dùng chung, được gọi nội bộ từ các API accept, handover/scan và TimerService. 

##### **5.2.3. Đặc tả chi tiết một số API** 

<mark>Giá trị VAT trong ví dụ chỉ minh họa (giả định 8% trên phí sàn, nên VAT = 1.200); mức thuế thật và đối tượng chịu thuế do Admin cấu hình theo quy định hiện hành. Các mốc thời gian dưới đây cùng thuộc một đơn: đơn tạo lúc 05:00, ký quỹ 05:10, nhập kho 08:00, người mua nhận lúc 07:00 ngày hôm sau.</mark> 

##### **a. POST /orders – Tạo đơn** 

<mark>`POST /v1/orders Authorization: Bearer <JWT ng` ườ</mark> <mark>`i mua> Idempotency-Key: 6f1c...e2 { "offerId": "OFR-0031", "handoverType": "HUB", "hubId": "HUB-0007" }`</mark> 

<mark>`201 Created { "orderId": "ORD-20260101-0042", "status": "PENDING_PAYMENT", "agreedPrice": 300000, "platformFee": 15000, "vat": 1200, "totalAmount": 316200, "paymentExpiresAt": "2026-01-01T05:15:00Z" } 409 Conflict { "code": "LISTING_RESERVED", "message": "Tin đã có đ` ơ</mark> <mark>`n khác" } 409 Conflict { "code": "OFFER_EXPIRED", "message": "Offer đã quá h` ạ</mark> <mark>`n đ` ặ</mark> <mark>`t hàng" } 422 Unprocessable { "code": "P2P_NOT_ALLOWED", "message": "M` ộ</mark> <mark>`t bên d` ướ</mark> <mark>`i 50 đi` ể</mark> <mark>`m không đ` ượ</mark> <mark>`c giao P2P" }`</mark> 

##### **b. POST /orders/{id}/payments – Thanh toán** 

<mark>`POST /v1/orders/ORD-20260101-0042/payments Idempotency-Key: 9a77...10 { "method": "QR" }            // ho` ặ</mark> <mark>`c { "method": "WALLET" } 201 Created { "paymentId": "PAY-0091", "status": "PENDING", "amount": 316200, "qrContent": "00020101021238...", "expiresAt": "2026-01-01T05:15:00Z" } 200 OK  { "paymentId": "PAY-0091", "status": "PAID" }       // method WALLET 422 Unprocessable { "code": "INSUFFICIENT_BALANCE", "message": "S` ố</mark> <mark>`d` ư</mark> <mark>`kh` ả</mark> <mark>`d` ụ</mark> <mark>`ng không đ` ủ</mark> <mark>`" }`</mark> 

##### **c. POST /payments/webhook – Cổng thanh toán báo kết quả** 

<mark>`POST /v1/payments/webhook X-Signature: sha256=ab12... { "paymentId": "PAY-0091", "status": "PAID", "transactionRef": "TXN-9823145" } 200 OK { "received": true } 200 OK { "received": true, "duplicate": true }  // g` ử</mark> <mark>`i l` ặ</mark> <mark>`p, không khóa tiền l` ầ</mark> <mark>`n hai 200 OK { "received": true, "credited": "WALLET" } // đ` ơ</mark> <mark>`n đã h` ủ</mark> <mark>`y ho` ặ</mark> <mark>`c sai s` ố</mark> <mark>`tiền: ghi vào s` ố</mark> <mark>`d` ư</mark> <mark>`kh` ả</mark> <mark>`d` ụ</mark> <mark>`ng 401 Unauthorized { "code": "INVALID_SIGNATURE", "message": "Sai ch` ữ</mark> <mark>`ký" }`</mark> 

##### **d. POST /hub/orders/{id}/check-in – Nhân viên nhập kho** 

```
POST /v1/hub/orders/ORD-20260101-0042/check-in
Authorization: Bearer <JWT nhân viên Hub>
{ "hubId": "HUB-0007", "slotId": "A-12", "photos": ["checkin-001.jpg"] }
```

<mark>`200 OK { "orderId": "ORD-20260101-0042", "status": "STORED", "sealCode": "SEAL-88213", "pickupDeadline": "2026-01-03T08:00:00Z" } 409 Conflict { "code": "DEADLINE_PASSED", "message": "Quá 24 gi` ờ</mark> <mark>`, đ` ơ</mark> <mark>`n đã b` ị</mark> <mark>`h` ủ</mark> <mark>`y" } 409 Conflict { "code": "INVALID_TRANSITION", "message": "PENDING_PAYMENT -> STORED không h` ợ</mark> <mark>`p l` ệ</mark> <mark>`" }`</mark> 

##### **e. POST /orders/{id}/accept – Người mua đồng ý nhận** 

52 

<mark>`POST /v1/orders/ORD-20260101-0042/accept Authorization: Bearer <JWT ng` ườ</mark> <mark>`i mua>`</mark> 

<mark>`200 OK { "orderId": "ORD-20260101-0042", "status": "HOLDING", "holdUntil": "2026-01-03T07:00:00Z" }               // thiết b` ị</mark> <mark>`đi` ệ</mark> <mark>`n t` ử</mark> <mark>`200 OK { "orderId": "ORD-20260101-0042", "status": "COMPLETED", "releasedAmount": 300000 }                          // danh m` ụ</mark> <mark>`c khác`</mark> 

##### **f. POST /admin/disputes/{id}/decision – Phán quyết** 

<mark>`POST /v1/admin/disputes/DSP-0012/decision Authorization: Bearer <JWT tr` ọ</mark> <mark>`ng tài> { "decision": "REFUND_BUYER", "reason": "Biên b` ả</mark> <mark>`n Hub xác nh` ậ</mark> <mark>`n l` ỗ</mark> <mark>`i màn hình", "penalizedParty": "SELLER" } // hoàn m` ộ</mark> <mark>`t ph` ầ</mark> <mark>`n: { "decision": "PARTIAL_REFUND", "refundAmount": 100000, ... } 200 OK { "disputeId": "DSP-0012", "status": "DECIDED", "appealUntil": "2026-01-06T05:00:00Z", "creditDelta": -50 } 409 Conflict { "code": "DISPUTE_CLOSED", "message": "H` ồ</mark> <mark>`s` ơ</mark> <mark>`đã đ` ượ</mark> <mark>`c phán quyết" } 422 Unprocessable { "code": "ITEM_NOT_AT_HUB", "message": "Ch` ư</mark> <mark>`a th` ể</mark> <mark>`hoàn tiền vì hàng ch` ư</mark> <mark>`a` ở</mark> <mark>`Hub" }`</mark> 

Phán quyết được thực thi (đổi trạng thái đơn sang REFUNDED hoặc COMPLETED) khi hết hạn kháng nghị 48 giờ hoặc khi các bên xác nhận không kháng nghị. 

##### **g. WebSocket /ws/orders – Sự kiện thời gian thực** 

<mark>`// server -> ng` ườ</mark> <mark>`i mua và ng` ườ</mark> <mark>`i bán { "event": "ORDER_ESCROWED", "orderId": "ORD-20260101-0042", "sellerDeadline": "2026-01-02T05:10:00Z" } // server -> ng` ườ</mark> <mark>`i mua { "event": "PICKUP_READY", "orderId": "ORD-20260101-0042", "pickupCode": "482913", "buyerDeadline": "2026-01-03T08:00:00Z" }`</mark> 

##### **5.2.4. Mã lỗi** 

**Bảng 5.6. Mã lỗi API** 

|**HTTP**|**Code**|**Ý nghĩa**|
|---|---|---|
|400|VALIDATION_ERROR|Dữ liệu không hợp lệ (thiếu trường bắt buộc của tin<br>đăng, giá âm)|
|401|UNAUTHORIZED,<br>INVALID_SIGNATURE|Thiếu hoặc sai token, sai chữ ký webhook|
|403|FORBIDDEN, KYC_REQUIRED|Không đủ quyền hoặc chưa eKYC|
|404|NOT_FOUND|Không tìm thấy tin, đơn, hồ sơ|
|409|LISTING_RESERVED, OFFER_EXPIRED,<br>INVALID_TRANSITION,<br>DEADLINE_PASSED, DUPLICATE,<br>DISPUTE_CLOSED|Tin đã bị giữ chỗ, Offer quá hạn, chuyển trạng thái sai,<br>quá hạn, trùng yêu cầu, hồ sơ đã đóng|
|422|P2P_NOT_ALLOWED,<br>HIGH_VALUE_RESTRICTED,<br>INSUFFICIENT_BALANCE,<br>ITEM_NOT_AT_HUB|Vi phạm quy tắc nghiệp vụ|
|502, 504|GATEWAY_ERROR|Lỗi hoặc quá thời gian khi gọi cổng thanh toán, eKYC,<br>bản đồ|
|500|INTERNAL_ERROR|Lỗi hệ thống|



53 

### **KẾT LUẬN** 

Báo cáo đã phân tích và thiết kế hệ thống PassBox theo năm bước. Từ 10 user needs, nhóm xác định vấn đề cốt lõi là giao dịch đồ cũ giá trị cao giữa cá nhân thiếu an toàn tiền, thiếu điểm giao nhận có thể thử hàng và thiếu bên phân xử, rồi thiết lập business problem bằng Problem Definition Canvas và Lean UX Canvas. Nghiệp vụ được mô hình hóa bằng BPMN với tám process; yêu cầu được đặc tả thành 6 BR, 22 FR và 9 NFR có bảng truy vết về user needs. 

Ở giai đoạn phân tích chức năng, hệ thống được phân rã thành 6 phân hệ và 26 use case; 5 use case cốt lõi được đặc tả chi tiết. Phần cấu trúc và hành vi gồm domain model 18 lớp, sơ đồ trình tự, hoạt động, máy trạng thái 10 trạng thái và 22 chuyển trạng thái của Order, và Design Class theo mẫu BCE trong đó mọi thao tác tiền đi qua EscrowService. Cuối cùng, kiến trúc phân lớp và tập API REST kèm WebSocket được thiết kế để đáp ứng các yêu cầu phi chức năng, nhất là toàn vẹn dữ liệu của ví ký quỹ và chính xác của các mốc thời gian. 

**Các quyết định thiết kế chính** (đã thống nhất xuyên suốt các chương): đơn chỉ được tạo khi người mua đặt hàng, hạn 15 phút tính từ lúc tạo đơn; P2P có hạn 48 giờ, không có bảo đảm lỗi ẩn và chỉ cho tài khoản từ 50 điểm; phí lưu kho 10.000 VNĐ/ngày, tối đa 3 ngày và 20% giá hàng; VAT tính trên phí sàn; hoàn phí sàn chỉ khi hoàn toàn bộ do lỗi bên bán hoặc Hub; trọng tài có ba loại phán quyết và một lần kháng nghị; Hub nhận 40% phí sàn của đơn qua Hub. 

**Giả định và giới hạn:** các mốc 15 phút, 24 giờ, 48 giờ, mức phí lưu kho, tỷ lệ chia Hub và các chỉ tiêu BR là giả định thiết kế, cần hiệu chỉnh bằng số liệu pilot; mức VAT và đối tượng chịu thuế phải theo quy định hiện hành; mô hình giữ tiền hộ và lưu trữ dữ liệu cá nhân cần được rà soát pháp lý trước khi vận hành thật (NFR09); chức năng trao đổi bù trừ (FR08) mới dừng ở mức Could và chưa được đặc tả chi tiết. 

**Hướng phát triển:** ứng dụng di động riêng cho người dùng; mở rộng mạng lưới Hub sang nhiều khu vực; gợi ý giá dựa trên lịch sử giao dịch; chương trình thành viên và ưu đãi phí cho tài khoản điểm cao. 

54 

