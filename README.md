# Sky Between Us

Game phiêu lưu hợp tác cho hai người ở hai nơi, chơi cùng lúc trên trình duyệt máy tính (vừa gọi video vừa chơi).

- **Shiratama** (chó trắng) ở thế giới ban Ngày, **Mụt Ruồi** (mèo trắng mảng đen than, có mụt ruồi ở mép) ở thế giới ban Đêm.
- Hai bạn bắt đầu ở hai đầu một hòn đảo mây. Cổng, cầu, đường đi và ký hiệu của người này chỉ nhìn thấy được từ thế giới của người kia, nên phải kể cho nhau nghe.
- Gặp nhau thì sửa khinh khí cầu và cùng bay: Shiratama lái và giữ lửa, Mụt Ruồi cầm ống nhòm và móc câu.
- Nhật ký chung lưu bản đồ đường đã đi và ảnh mỗi lần gặp nhau (lưu trong trình duyệt của từng máy).

## Cách chơi

1. Một người bấm **Tạo phòng**, chọn nhân vật, đọc mã 4 chữ cho người kia.
2. Người kia bấm **Vào phòng** và nhập mã.
3. Người tạo phòng bấm **Bắt đầu chương 1**.

Phím: WASD/mũi tên để đi, E/Space tương tác, Q hoặc bấm chuột để để lại dấu chân, F bắn pháo sáng, H gửi tim, Esc menu. Tay cầm: cần trái, A, X, Y, LB, Start.

Nếu mất kết nối, người vào sau chỉ cần vào lại bằng mã cũ. Nếu người tạo phòng tải lại trang, tạo phòng lại bằng nhân vật cũ là được mã cũ và nút **Chơi tiếp**.

## Kỹ thuật

- HTML + JavaScript thuần (ES modules), vẽ bằng canvas, không cần build.
- Kết nối hai máy bằng [PeerJS](https://peerjs.com/) (WebRTC), máy tạo phòng giữ luật chơi. Thư viện nằm sẵn ở `vendor/`.
- Thử hai tab trên một máy: thêm `?net=bc` vào link.
- Chạy thử ở máy: `python3 -m http.server` rồi mở `http://localhost:8000`.
