'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#070b12] px-6 py-12 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Về trang chủ</span>
          </Link>

          <div className="mt-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase text-white">
                Điều khoản sử dụng
              </h1>
              <p className="text-xs text-slate-400">
                Cập nhật lần cuối: 20/12/2026
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-sm leading-relaxed text-slate-300 md:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              1. Nội dung hư cấu &amp; mục đích giải trí
            </h2>
            <p>
              Toàn bộ vụ án, nhân vật, địa điểm, lời khai và tình tiết trong{' '}
              <strong>Hồ Sơ Điều Tra</strong> đều là sản phẩm <strong>hư cấu</strong> nhằm mục
              đích giải trí và rèn luyện tư duy suy luận logic. Mọi sự trùng hợp với tên người,
              tổ chức hoặc sự kiện ngoài đời thực đều chỉ là ngẫu nhiên.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              2. Quy tắc sử dụng dịch vụ
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
              <li>Không sử dụng công cụ tự động, khai thác lỗ hổng hoặc can thiệp trái phép vào hệ thống dữ liệu và trang quản trị của trò chơi.</li>
              <li>Không sao chép, phân phối lại mã nguồn hoặc toàn bộ kịch bản vụ án cho mục đích thương mại khi chưa có sự đồng ý.</li>
              <li>Tôn trọng trải nghiệm của cộng đồng; tránh tiết lộ toàn bộ đáp án công khai gây mất thú vui phá án của người chơi mới.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              3. Giới hạn trách nhiệm
            </h2>
            <p>
              Trò chơi được cung cấp theo hiện trạng nhằm mục đích giải trí trực tuyến. Chúng
              tôi cố gắng duy trì hệ thống ổn định, nhưng không cam kết dịch vụ sẽ không bao giờ
              bị gián đoạn do bảo trì hoặc sự cố hạ tầng từ bên cung cấp lưu trữ.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              4. Quyền cập nhật điều khoản
            </h2>
            <p>
              Việc bạn tiếp tục truy cập và chơi <strong>Hồ Sơ Điều Tra</strong> đồng nghĩa
              với việc bạn chấp nhận các điều khoản sử dụng hiện hành. Chúng tôi có thể điều
              chỉnh nội dung này để phù hợp với các bản cập nhật mới của trò chơi.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
