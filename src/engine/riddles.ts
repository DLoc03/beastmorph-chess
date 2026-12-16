// Kho câu đố dân gian Việt Nam cho Nhân Sư (v0.12.0).
// Mỗi câu có đúng 3 đáp án; `correct` là chỉ số đáp án đúng trong `options`.
// Engine chọn câu bằng RNG trong state và không lặp câu trong một ván
// (state.usedRiddleIds). Đáp án đúng KHÔNG được gửi xuống client của người
// phải trả lời khi chơi online (xem filterStateForViewer ở fog.ts).

export interface Riddle {
  id: string;
  question: string;
  options: readonly [string, string, string];
  correct: number;
}

export const RIDDLES: readonly Riddle[] = [
  { id: 'cay-dua', question: 'Cây gì không lá không cành, mà sinh ra quả ngọt lành ai ơi?', options: ['Cây cau', 'Cây chuối', 'Cây dừa'], correct: 2 },
  { id: 'con-ong', question: 'Con gì bé tí tẹo teo, bay đi khắp chốn làm mật nuôi đời?', options: ['Con ong', 'Con ruồi', 'Con muỗi'], correct: 0 },
  { id: 'cai-bong', question: 'Cái gì đi theo mình suốt ngày mà không bao giờ nắm được?', options: ['Cái bóng', 'Cơn gió', 'Tiếng vang'], correct: 0 },
  { id: 'qua-trung', question: 'Quả gì không hái trên cây, vỏ trắng lòng đỏ, nở ra con gà?', options: ['Quả cam', 'Quả trứng', 'Quả bưởi'], correct: 1 },
  { id: 'cay-tre', question: 'Cây gì thân đốt từng đoạn, lá xanh rì rào, làm nhà làm phên?', options: ['Cây mía', 'Cây tre', 'Cây ngô'], correct: 1 },
  { id: 'con-tam', question: 'Con gì ăn lá dâu xanh, nhả ra sợi trắng dệt thành áo ai?', options: ['Con tằm', 'Con sâu', 'Con nhện'], correct: 0 },
  { id: 'mat-troi', question: 'Cái gì sáng sớm mọc ở đằng đông, chiều về lặn xuống đằng tây?', options: ['Mặt trăng', 'Mặt trời', 'Ngôi sao'], correct: 1 },
  { id: 'con-ca', question: 'Con gì không chân mà bơi giỏi, không phổi mà sống dưới nước?', options: ['Con ếch', 'Con cá', 'Con vịt'], correct: 1 },
  { id: 'cai-den', question: 'Cái gì ban ngày đi ngủ, ban đêm thức dậy soi sáng nhà?', options: ['Cái đèn', 'Cái quạt', 'Cái gương'], correct: 0 },
  { id: 'qua-dua-hau', question: 'Quả gì vỏ xanh ruột đỏ, hạt đen nhánh, ăn vào mát ruột ngày hè?', options: ['Quả thanh long', 'Quả dưa hấu', 'Quả đu đủ'], correct: 1 },
  { id: 'con-kien', question: 'Con gì nhỏ bé siêng năng, tha mồi về tổ xếp hàng dài dài?', options: ['Con kiến', 'Con gián', 'Con dế'], correct: 0 },
  { id: 'cai-thang', question: 'Cái gì có bậc mà không chân, giúp người leo lên mái nhà?', options: ['Cái ghế', 'Cái thang', 'Cái bàn'], correct: 1 },
  { id: 'cay-lua', question: 'Cây gì hạt vàng trĩu bông, nuôi sống bao người khắp chốn quê hương?', options: ['Cây lúa', 'Cây khoai', 'Cây sắn'], correct: 0 },
  { id: 'con-ga', question: 'Con gì sáng sớm gáy vang, gọi mặt trời dậy, gọi người ra đồng?', options: ['Con vịt', 'Con ngỗng', 'Con gà trống'], correct: 2 },
  { id: 'cai-guong', question: 'Cái gì nhìn vào thấy mình, mà không phải là tranh vẽ?', options: ['Cái gương', 'Cửa sổ', 'Mặt hồ'], correct: 0 },
  { id: 'qua-chuoi', question: 'Quả gì cong cong như lưỡi liềm, vỏ vàng ruột trắng, bóc ra ăn liền?', options: ['Quả xoài', 'Quả chuối', 'Quả lê'], correct: 1 },
  { id: 'con-trau', question: 'Con gì sừng cong như trăng lưỡi liềm, kéo cày giúp người trên đồng ruộng?', options: ['Con bò', 'Con trâu', 'Con ngựa'], correct: 1 },
  { id: 'cai-non', question: 'Cái gì đội trên đầu che nắng che mưa, làm bằng lá cọ lá dừa?', options: ['Cái nón lá', 'Cái khăn', 'Cái ô'], correct: 0 },
  { id: 'song', question: 'Cái gì chảy mãi không ngừng, ra biển lớn mà không bao giờ cạn?', options: ['Con đường', 'Dòng sông', 'Cơn mưa'], correct: 1 },
  { id: 'con-cho', question: 'Con gì trung thành giữ nhà, nghe tiếng người lạ là sủa vang vang?', options: ['Con mèo', 'Con chó', 'Con lợn'], correct: 1 },
  { id: 'cay-cau', question: 'Cây gì thân thẳng vươn cao, buồng quả sai trĩu, lá xòe như quạt?', options: ['Cây cau', 'Cây bàng', 'Cây đa'], correct: 0 },
  { id: 'qua-cam', question: 'Quả gì vỏ vàng múi mọng, bóc ra thơm ngát, vắt nước uống ngon?', options: ['Quả chanh', 'Quả cam', 'Quả quýt'], correct: 1 },
  { id: 'con-oc', question: 'Con gì nhà mang trên lưng, đi đâu cũng chậm, gặp nguy rụt đầu?', options: ['Con cua', 'Con ốc', 'Con tôm'], correct: 1 },
  { id: 'cai-keo', question: 'Cái gì hai lưỡi sắc bén, cắt vải cắt giấy mà không ăn được?', options: ['Cái kéo', 'Con dao', 'Cái cưa'], correct: 0 },
  { id: 'mat-trang', question: 'Cái gì tròn vành vạnh đêm rằm, soi sáng sân nhà, khuyết rồi lại tròn?', options: ['Mặt trời', 'Mặt trăng', 'Đèn lồng'], correct: 1 },
  { id: 'con-meo', question: 'Con gì râu dài mắt sáng, đêm đi bắt chuột, ngày nằm sưởi nắng?', options: ['Con mèo', 'Con thỏ', 'Con sóc'], correct: 0 },
  { id: 'cay-bang', question: 'Cây gì lá to như quạt, hè che bóng mát, đông rụng lá vàng?', options: ['Cây phượng', 'Cây bàng', 'Cây xoan'], correct: 1 },
  { id: 'qua-mit', question: 'Quả gì gai góc xù xì, bổ ra múi vàng thơm nức cả nhà?', options: ['Quả mít', 'Quả sầu riêng', 'Quả dứa'], correct: 0 },
  { id: 'con-vit', question: 'Con gì chân có màng bơi, kêu cạp cạp, đẻ trứng bên ao?', options: ['Con gà', 'Con vịt', 'Con ngan'], correct: 1 },
  { id: 'cai-ao', question: 'Cái gì có cổ có tay mà không có đầu, mặc vào ấm người?', options: ['Cái áo', 'Cái quần', 'Cái mũ'], correct: 0 },
  { id: 'lua', question: 'Cái gì càng cho ăn càng lớn, cho uống nước vào lại chết ngay?', options: ['Cây cối', 'Ngọn lửa', 'Con thú'], correct: 1 },
  { id: 'con-nhen', question: 'Con gì giăng tơ khắp góc nhà, chờ ruồi muỗi mắc vào mà ăn?', options: ['Con nhện', 'Con kiến', 'Con bướm'], correct: 0 },
  { id: 'qua-dua', question: 'Quả gì mắt chi chít quanh mình, gọt vỏ ăn giòn, lá dài như kiếm?', options: ['Quả dứa (thơm)', 'Quả na', 'Quả mãng cầu'], correct: 0 },
  { id: 'cai-giuong', question: 'Cái gì có chân mà không đi, đêm người nằm ngủ, ngày người ngồi chơi?', options: ['Cái giường', 'Cái tủ', 'Cái ghế'], correct: 0 },
  { id: 'con-buom', question: 'Con gì cánh mỏng đủ màu, bay lượn vườn hoa, xưa là sâu bướm?', options: ['Con chuồn chuồn', 'Con bướm', 'Con ong'], correct: 1 },
  { id: 'tieng-vang', question: 'Cái gì nói theo mình từng tiếng, mà không hề có miệng?', options: ['Tiếng vang', 'Cái loa', 'Con vẹt'], correct: 0 },
];
