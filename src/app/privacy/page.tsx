'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyPage() {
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
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase text-white">
                Chính sách bảo mật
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
              1. Thông tin chúng tôi lưu trữ
            </h2>
            <p>
              <strong>Hồ Sơ Điều Tra</strong> chỉ lưu trữ dữ liệu phục vụ trải nghiệm
              chơi game, bao gồm: tiến độ phá án (vật chứng đã thu thập, mẫu pháp y đã quét,
              liên kết dây đỏ, kết quả thẩm vấn, dòng thời gian), điểm thưởng và tên hiển thị
              trong game (nếu có).
            </p>
            <p>
              Chúng tôi không yêu cầu và không thu thập các thông tin cá nhân nhạy cảm như
              số CCCD, tài khoản ngân hàng, mật khẩu cá nhân hay địa chỉ thực tế.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              2. Mục đích sử dụng dữ liệu
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
              <li>Đồng bộ và khôi phục tiến độ chơi của bạn giữa các lần truy cập.</li>
              <li>Thống kê lượt chơi tổng thể để cải thiện nội dung vụ án và hiệu năng web.</li>
              <li>Không bán, cho thuê hoặc chia sẻ dữ liệu người chơi cho bên thứ ba vì mục đích quảng cáo.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              3. Lưu trữ cục bộ (LocalStorage) &amp; Cơ sở dữ liệu
            </h2>
            <p>
              Một phần tiến độ tạm thời được lưu trực tiếp trên trình duyệt của bạn thông qua{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-amber-300">
                localStorage
              </code>{' '}
              và đồng bộ với hệ thống cơ sở dữ liệu đám mây (Supabase). Bạn có thể xóa dữ liệu
              cục bộ bất kỳ lúc nào bằng cách xóa bộ nhớ cache/dữ liệu trang web trên trình duyệt.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">
              4. Thay đổi chính sách
            </h2>
            <p>
              Chính sách này có thể được cập nhật khi trò chơi bổ sung tính năng mới (ví dụ:
              hệ thống tài khoản hoặc bảng xếp hạng). Mọi thay đổi sẽ được đăng tải trực tiếp
              tại trang này.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
