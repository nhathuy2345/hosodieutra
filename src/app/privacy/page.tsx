import DocumentPageLayout, {
  type DocumentSection,
} from '@/components/layout/DocumentPageLayout';

const sections: DocumentSection[] = [
  {
    id: 'saved-information',
    title: 'Trang ghi nhớ những gì?',
    content: (
      <>
        <p>
          Khi bạn chơi, game tạo một mã ngẫu nhiên để nhận ra hồ sơ của bạn. Game có thể lưu tên
          hiển thị bạn chọn, điểm, năng lượng, cấp bậc và tiến độ trong từng vụ án — như manh mối
          đã tìm, kết quả phân tích, các mối liên kết, câu hỏi đã dùng và dòng thời gian.
        </p>
        <p>
          Bạn không cần tạo tài khoản hay nhập email, số điện thoại hoặc mật khẩu để chơi. Đừng
          dùng tên thật hoặc ghi thông tin riêng tư vào tên hiển thị.
        </p>
      </>
    ),
  },
  {
    id: 'why-save',
    title: 'Dùng thông tin này vào việc gì?',
    content: (
      <>
        <p>
          Game dùng thông tin trên để nhớ tiến độ, hiện hồ sơ người chơi và giúp người vận hành
          kiểm tra lỗi, cải thiện trò chơi.
        </p>
        <p>
          Người vận hành có thể xem tên hiển thị và dữ liệu chơi để giữ cho game hoạt động. Trang
          không yêu cầu thông tin thanh toán hay giấy tờ cá nhân.
        </p>
      </>
    ),
  },
  {
    id: 'where-saved',
    title: 'Thông tin được lưu ở đâu?',
    content: (
      <>
        <p>
          Một bản được lưu trong trình duyệt trên thiết bị của bạn. Tiến độ cũng có thể được gửi
          lên dịch vụ lưu trữ trực tuyến Supabase để bạn tiếp tục chơi sau này.
        </p>
        <p>
          Nếu mất kết nối, dữ liệu mới có thể chưa được gửi lên. Vì vậy, tiến độ trên thiết bị
          khác hoặc sau khi xóa dữ liệu trình duyệt có thể không giống nhau.
        </p>
      </>
    ),
  },
  {
    id: 'delete-information',
    title: 'Nếu muốn xóa dữ liệu thì sao?',
    content: (
      <>
        <p>
          Bạn có thể xóa bản lưu trên thiết bị bằng cách xóa dữ liệu trang web trong trình duyệt.
          Thao tác này cũng có thể xóa tiến độ chỉ được lưu trên thiết bị đó.
        </p>
        <p>
          Bản đã gửi lên dịch vụ lưu trữ trực tuyến không tự mất khi bạn xóa dữ liệu trình duyệt.
          Phiên bản hiện tại chưa có nút tự xóa hồ sơ đã đồng bộ.
        </p>
      </>
    ),
  },
  {
    id: 'policy-updates',
    title: 'Khi chính sách thay đổi',
    content: (
      <p>
        Nếu cách lưu hoặc dùng thông tin thay đổi, chúng tôi sẽ sửa nội dung tại trang này và cập
        nhật ngày ở đầu trang.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <DocumentPageLayout
      documentNumber="01"
      title="Chính sách bảo mật"
      introduction="Tài liệu này giải thích game ghi nhớ thông tin nào, dùng vào việc gì và bạn có thể xóa dữ liệu ra sao."
      updatedAt="21/12/2026"
      sections={sections}
      relatedDocument={{
        href: '/terms',
        label: 'Đọc điều khoản sử dụng',
      }}
    />
  );
}
