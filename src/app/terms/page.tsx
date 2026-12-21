import DocumentPageLayout, {
  type DocumentSection,
} from '@/components/layout/DocumentPageLayout';

const sections: DocumentSection[] = [
  {
    id: 'fictional-cases',
    title: 'Vụ án trong game là câu chuyện hư cấu',
    content: (
      <p>
        Vụ án, nhân vật, lời khai và phần lớn tình tiết được tạo ra để giải trí. Nếu không có ghi
        chú riêng, chúng không phải hồ sơ điều tra thật và không nhằm nói về một người cụ thể.
      </p>
    ),
  },
  {
    id: 'public-material',
    title: 'Một số tư liệu có thể đến từ nguồn công khai',
    content: (
      <>
        <p>
          Một số vụ án có thể kết hợp chi tiết hư cấu với thông tin hoặc hình ảnh đã được đăng
          công khai trên các trang web hay mạng xã hội. Chúng tôi chọn lọc, biên soạn lại để phù
          hợp với câu chuyện trong game.
        </p>
        <p>
          Nội dung xem được công khai không có nghĩa là ai cũng được tự do sao chép. Khi xác định
          được nguồn và sử dụng tư liệu bên ngoài, chúng tôi cố gắng ghi chú nguồn phù hợp. Tư
          liệu trong game không phải xác nhận sự thật hay kết luận về người, sự việc ngoài đời.
        </p>
        <p>
          Chúng tôi không chủ đích đưa bài đăng riêng tư hoặc thông tin nhạy cảm của cá nhân vào
          trò chơi.
        </p>
      </>
    ),
  },
  {
    id: 'game-use',
    title: 'Cách sử dụng trò chơi',
    content: (
      <ul className="list-disc space-y-2 pl-5 marker:text-[#c05a49]">
        <li>Chơi công bằng; không tìm cách làm hỏng hoặc làm gián đoạn trò chơi.</li>
        <li>Không tìm cách vào khu vực quản trị dành riêng cho người vận hành.</li>
        <li>
          Không dùng trò chơi để vu khống, quấy rối hoặc công khai thông tin riêng tư của người
          khác.
        </li>
      </ul>
    ),
  },
  {
    id: 'sharing',
    title: 'Khi chia sẻ nội dung',
    content: (
      <ul className="list-disc space-y-2 pl-5 marker:text-[#c05a49]">
        <li>
          Bạn có thể chia sẻ cảm nhận và thảo luận về game. Nếu kể lời giải, hãy báo trước để
          người khác không bị lộ nội dung.
        </li>
        <li>
          Đừng đăng lại toàn bộ vụ án, hình ảnh hoặc nội dung của game như thể do mình tạo ra,
          hay dùng chúng để kiếm tiền khi chưa được đồng ý.
        </li>
      </ul>
    ),
  },
  {
    id: 'changes-and-outages',
    title: 'Trò chơi có thể thay đổi hoặc tạm ngừng',
    content: (
      <p>
        Chúng tôi có thể bổ sung, sửa hoặc gỡ nội dung để cải thiện trò chơi. Kết nối mạng hoặc
        sự cố lưu trữ đôi khi khiến game không hoạt động, hoặc tiến độ mới chưa được lưu kịp.
      </p>
    ),
  },
  {
    id: 'terms-updates',
    title: 'Khi điều khoản thay đổi',
    content: (
      <p>
        Nếu cách hoạt động của game thay đổi, chúng tôi sẽ cập nhật trang này và sửa ngày ở đầu
        trang. Bạn có thể xem lại nội dung bất cứ lúc nào.
      </p>
    ),
  },
];

export default function TermsOfServicePage() {
  return (
    <DocumentPageLayout
      documentNumber="02"
      title="Điều khoản sử dụng"
      introduction="Một vài nguyên tắc đơn giản để bạn hiểu nội dung trò chơi và cùng giữ trải nghiệm an toàn, thoải mái."
      updatedAt="21/12/2026"
      sections={sections}
      relatedDocument={{
        href: '/privacy',
        label: 'Đọc chính sách bảo mật',
      }}
    />
  );
}
