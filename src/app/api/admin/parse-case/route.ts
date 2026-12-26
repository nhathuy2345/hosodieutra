import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { storyText, customCaseId } = await req.json();

    if (!storyText || storyText.trim().length < 50) {
      return NextResponse.json(
        { error: 'Nội dung vụ án quá ngắn. Hãy dán cốt truyện đầy đủ hơn.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chưa cấu hình GEMINI_API_KEY trong .env.local' },
        { status: 500 }
      );
    }

    const systemPrompt = `
Bạn là hệ thống bóc tách dữ liệu cho web game trinh thám "Casedesk".
Hãy đọc kỹ cốt truyện vụ án dài dưới đây và chuyển đổi thành ĐÚNG một JSON object duy nhất (không giải thích thêm, không bọc markdown \`\`\`json) theo cấu trúc sau:

{
  "case": {
    "id": "${customCaseId || 'VA-002'}",
    "title": "Tên vụ án ngắn gọn",
    "subtitle": "Chương 1: Mô tả ngắn",
    "difficulty": 3,
    "difficulty_reason": "Giải thích ngắn gọn các yếu tố tạo nên mức độ khó",
    "chapters": 3,
    "cover_image_url": "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1200"
  },
  "locations": [
    {
      "id": "loc_1",
      "name": "Tên địa điểm 1",
      "description": "Mô tả hiện trường",
      "map_x": 25,
      "map_y": 35,
      "energy_cost": 10,
      "scene_bg_url": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600"
    }
  ],
  "suspects": [
    {
      "id": "suspect_1",
      "name": "Tên nghi phạm trong hồ sơ",
      "role": "Vai trò được nêu trong hồ sơ",
      "motive": "Động cơ có căn cứ hoặc null",
      "alibi": "Lời khai/ngoại phạm được nêu trong hồ sơ hoặc null",
      "avatar_url": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400"
    }
  ],
  "clues": [
    {
      "id": "clue_1",
      "location_id": "loc_1",
      "name": "Tên vật chứng",
      "description": "Mô tả manh mối tìm thấy",
      "hotspot_x": 45,
      "hotspot_y": 65,
      "requires_uv": false,
      "forensic_match_target": "Tên nghi phạm hoặc null",
      "forensic_match_percent": 98.5,
      "forensic_method": "fingerprint, dna, chemical hoặc null",
      "forensic_hint": "Gợi ý lấy mẫu/phân tích dựa trên đặc điểm vật chứng, không tiết lộ kết quả hoặc nghi phạm"
    }
  ],
  "clue_links": [
    {
      "from_clue_id": "clue_1",
      "to_clue_id": "clue_2",
      "link_label": "Mối liên hệ ngắn gọn"
    }
  ],
  "timeline_events": [
    {
      "time_label": "22:30",
      "title": "Sự kiện xảy ra",
      "correct_order": 0
    }
  ],
  "surveillance_config": {
    "cameras": [
      {
        "id": "cam_1",
        "name": "CAM-01",
        "location": "Vị trí camera theo cốt truyện",
        "is_online": true,
        "preview_image_url": "https://...",
        "frames": [
          {
            "id": "frame_1",
            "time_label": "22:45:12",
            "title": "Diễn biến quan sát được",
            "description": "Chi tiết có căn cứ trong hình ảnh camera",
            "image_url": "https://...",
            "hotspot_x": 50,
            "hotspot_y": 50,
            "clue_id": "clue_1"
          }
        ]
      }
    ]
  }
}

Yêu cầu bắt buộc:
- Đọc toàn bộ cốt truyện trước khi tách dữ liệu. Chỉ dùng sự kiện, con người và vật chứng có căn cứ trong nội dung nguồn; không tự tạo hung thủ, động cơ, chứng cứ, quan hệ hay thời gian.
- Tạo hồ sơ cho 3-5 nghi phạm nếu nội dung nguồn có đủ nhân vật bị nghi vấn. Chỉ ghi vai trò, động cơ, lời khai/ngoại phạm khi có căn cứ; trường không có dữ kiện phải là null. Không tự biến nhân vật phụ thành nghi phạm.
- forensic_match_target của manh mối chỉ được là tên chính xác của một nghi phạm trong suspects hoặc null.
- forensic_method chỉ dùng fingerprint, dna, chemical hoặc null; chỉ chọn khi loại mẫu và phương pháp có căn cứ trong cốt truyện. forensic_hint nêu đặc điểm mẫu cần lấy/phân tích, không tiết lộ kết quả đối chiếu hay nghi phạm.
- Với hồ sơ đủ thông tin, hướng tới 4-6 địa điểm, 12-18 manh mối có giá trị suy luận, 8-12 liên kết dây đỏ và 8-12 mốc timeline. Không chia nhỏ một dữ kiện thành nhiều manh mối hoặc tạo liên kết cho đủ số lượng. Nếu nguồn ít dữ kiện hơn, trả về ít hơn thay vì bịa.
- Mỗi manh mối phải nêu rõ vật/chứng cứ được phát hiện, phát hiện ở đâu và dữ kiện cụ thể nào khiến nó hữu ích. Kết hợp chứng cứ vật lý, lời khai, tài liệu và mốc thời gian khi nguồn có; tránh manh mối chung chung hoặc lặp ý. Mô tả không được tiết lộ thẳng lời giải.
- Mỗi liên kết dây đỏ phải nối hai clue id tồn tại và mô tả quan hệ suy luận cụ thể được hỗ trợ bởi nội dung nguồn; không dùng nhãn chung chung như "có liên quan".
- Timeline phải giữ các sự kiện riêng biệt và đủ các mốc quan trọng trong nguồn, không giới hạn ở 6. Không bịa giờ chính xác; nếu giờ không rõ, ghi "Chưa rõ giờ" nhưng vẫn xếp đúng thứ tự tương đối.
- Các id phải duy nhất; location_id của clue phải trỏ tới location có thật trong kết quả; correct_order của timeline phải liên tục từ 0 theo thứ tự thời gian.
- Các link ảnh để URL mẫu dạng https://... để admin tự thay sau.
- Chỉ tạo surveillance_config khi cốt truyện có camera/CCTV hoặc trích xuất hình ảnh giám sát. Mỗi khung hình phải là sự kiện có căn cứ trong nguồn, clue_id phải trỏ tới manh mối đã khai báo trong clues; nếu không có camera thì dùng null. Không tạo lời khai hoặc bằng chứng mới chỉ dựa trên camera.
- clue_id có thể là null nếu khung hình không mở ra manh mối cụ thể.
- Tọa độ map_x, map_y, hotspot_x, hotspot_y từ 15 đến 85, phân bố đều không đè lên nhau.
- Tự đánh giá difficulty từ 1 đến 5 theo số mắt xích suy luận, độ mơ hồ, nghi phạm, ràng buộc timeline và chất lượng gợi ý; không mặc định luôn là 3. Viết lý do ngắn vào difficulty_reason.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nCỐT TRUYỆN VỤ ÁN:\n${storyText}` }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Gemini API trả lỗi.' },
        { status: 500 }
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);

    return NextResponse.json({ parsed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi phân tích AI.' },
      { status: 500 }
    );
  }
}
