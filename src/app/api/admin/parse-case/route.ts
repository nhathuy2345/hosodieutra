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
Bạn là hệ thống bóc tách dữ liệu cho web game trinh thám "HỒ SƠ ĐIỀU TRA".
Hãy đọc kỹ cốt truyện vụ án dài dưới đây và chuyển đổi thành ĐÚNG một JSON object duy nhất (không giải thích thêm, không bọc markdown \`\`\`json) theo cấu trúc sau:

{
  "case": {
    "id": "${customCaseId || 'VA-002'}",
    "title": "Tên vụ án ngắn gọn",
    "subtitle": "Chương 1: Mô tả ngắn",
    "difficulty": 3,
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
      "forensic_match_percent": 98.5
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
  ]
}

Yêu cầu bắt buộc:
- Trích xuất đầy đủ 2-4 địa điểm, 4-8 manh mối, 2-4 liên kết dây đỏ (chỉ dùng id tồn tại trong clues), và 4-6 sự kiện trục thời gian (correct_order bắt đầu từ 0, 1, 2...).
- Các link ảnh để URL mẫu dạng https://... để admin tự thay sau.
- Tọa độ map_x, map_y, hotspot_x, hotspot_y từ 15 đến 85, phân bố đều không đè lên nhau.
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
