BEGIN;

CREATE TABLE IF NOT EXISTS public.case_gameplay_scripts (
  case_id TEXT PRIMARY KEY REFERENCES public.cases(id) ON DELETE CASCADE,
  public_script JSONB NOT NULL,
  solution JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.case_gameplay_scripts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.case_gameplay_scripts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.case_gameplay_scripts TO service_role;

INSERT INTO public.locations (
  id, case_id, name, description, map_x, map_y, energy_cost, unlock_clue_id, scene_bg_url
)
VALUES (
  'loc-warehouse', 'VA-001', 'Kho số 4 - Bến Cảng',
  'Hiện trường vụ án tại khu kho hàng ven cảng.', 50, 50, 10, NULL,
  '/images/scenes/kho-so-4.jpg'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.suspects (
  id, case_id, name, role, motive, alibi, avatar_url
)
VALUES
  (
    'suspect_tran_hung', 'VA-001', 'Trần Hùng', 'Kho trưởng',
    'Tranh cãi với nạn nhân về sổ sách kho hàng.',
    'Khai rằng đêm xảy ra vụ án mình ở nhà ngủ.', '/images/suspects/tran-hung.jpg'
  ),
  (
    'VA-002_suspect_john_worboys', 'VA-002', 'John Worboys',
    'Tài xế taxi, nghi phạm trong hồ sơ',
    'Dùng vỏ bọc tiền bạc và các chuyến xe để che giấu hành vi phạm pháp.',
    'Khai rằng các hành khách tự rời xe và phủ nhận việc chuốc thuốc.',
    NULL
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.clues (
  id, case_id, location_id, name, description, image_url, hotspot_x, hotspot_y,
  requires_uv, forensic_match_target, forensic_match_percent, forensic_method, forensic_hint
)
VALUES
  (
    'clue_watch', 'VA-001', 'loc-warehouse', 'Đồng hồ bỏ túi bị vỡ',
    'Kim đồng hồ dừng ở 23:15; dấu vân tay liên hệ với Trần Hùng.',
    '/images/clues/watch.jpg', 52, 78, FALSE, 'Trần Hùng', 98.6,
    'fingerprint', 'Dấu vân tay còn lại trên mặt đồng hồ có thể được đối chiếu.'
  ),
  (
    'clue_mud_print', 'VA-001', 'loc-warehouse', 'Vết giày bùn',
    'Dấu đế giày cỡ 42 dẫn từ cửa sau vào khu kho.',
    '/images/clues/mud-print.jpg', 32, 74, FALSE, 'Trần Hùng', NULL,
    'chemical', 'Lấy mẫu bùn bám trên đế giày để phân tích thành phần đất.'
  ),
  (
    'clue_key', 'VA-001', 'loc-warehouse', 'Chìa khóa vạn năng',
    'Chìa khóa mở được cửa sau và các khu vực bị khóa trên bản đồ.',
    '/images/clues/key.jpg', 82, 45, FALSE, NULL, NULL, NULL, NULL
  ),
  (
    'clue_blood', 'VA-001', 'loc-warehouse', 'Vết máu khô',
    'Vết máu khô được phát hiện cạnh thùng gỗ số 4 dưới đèn UV.',
    '/images/clues/blood.jpg', 68, 64, TRUE, 'Lê Minh', NULL,
    'dna', 'Có thể lấy mẫu sinh học từ vết máu để xét nghiệm ADN.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.clue_links (id, case_id, from_clue_id, to_clue_id, link_label)
VALUES
  ('link-va001-watch', 'VA-001', 'clue_watch', 'suspect_tran_hung', 'Đồng hồ đặt nghi phạm tại hiện trường'),
  ('link-va001-mud', 'VA-001', 'clue_mud_print', 'suspect_tran_hung', 'Dấu giày mâu thuẫn với lời khai ở nhà'),
  ('link-va001-key', 'VA-001', 'clue_key', 'clue_watch', 'Chìa khóa giải thích lối ra vào kho')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.timeline_events (id, case_id, time_label, title, correct_order)
VALUES
  ('ev-va001-1', 'VA-001', '22:45', 'Nạn nhân Lê Minh vào Kho số 4', 0),
  ('ev-va001-2', 'VA-001', '23:05', 'Trần Hùng xuất hiện tại bến cảng', 1),
  ('ev-va001-3', 'VA-001', '23:15', 'Giằng co xảy ra và nạn nhân tử vong', 2),
  ('ev-va001-4', 'VA-001', '23:25', 'Hung thủ rời hiện trường, đồng hồ bị đánh rơi', 3),
  ('ev-va001-5', 'VA-001', '23:45', 'Bảo vệ phát hiện hiện trường', 4)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.case_gameplay_scripts (case_id, public_script, solution)
VALUES
(
  'VA-001',
  $public$
  {
    "intro": "Đối chiếu lời khai với vật chứng. Mỗi lựa chọn mở ra hướng hỏi tiếp theo; chỉ những chứng cứ đã thu thập mới dùng để đối chất.",
    "interrogations": [{
      "suspect_id": "suspect_tran_hung",
      "intro": "Trần Hùng khẳng định mình không quay lại kho trong đêm xảy ra án mạng.",
      "questions": [
        {"id":"va001_hung_alibi","prompt":"Anh có thể xác nhận mình ở đâu từ 23 giờ đến nửa đêm?","response":"Tôi ở nhà. Không ai nhìn thấy tôi ở bến cảng tối đó.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va001_hung_clock","prompt":"Đối chất bằng chiếc đồng hồ dừng ở 23:15.","response":"Tôi từng ghé kho... nhưng chiếc đồng hồ có thể đã rơi trước đó.","required_clue_ids":["clue_watch"],"unlocks_after":["va001_hung_alibi"]},
        {"id":"va001_hung_footprint","prompt":"Đối chiếu dấu giày bùn với lời khai.","response":"Tôi đã đi qua cửa sau. Tôi không nghĩ dấu giày lại còn nguyên ở đó.","required_clue_ids":["clue_mud_print"],"unlocks_after":["va001_hung_alibi"]},
        {"id":"va001_hung_key","prompt":"Hỏi về chiếc chìa khóa mở cửa sau.","response":"Tôi giữ chìa dự phòng của kho. Tôi đã không khai điều đó lúc đầu.","required_clue_ids":["clue_key"],"unlocks_after":["va001_hung_clock"]}
      ]
    }]
  }
  $public$::jsonb,
  $solution$
  {
    "culprit_suspect_id":"suspect_tran_hung",
    "key_clue_ids":["clue_watch","clue_mud_print","clue_key"],
    "required_links":[
      {"from_clue_id":"clue_watch","to_clue_id":"suspect_tran_hung"},
      {"from_clue_id":"clue_mud_print","to_clue_id":"suspect_tran_hung"}
    ],
    "required_interrogation_ids":["va001_hung_clock","va001_hung_footprint"],
    "endings":{
      "wrong":{"title":"Kết luận thiếu căn cứ","body":"Các dữ kiện chưa đủ để buộc tội người bạn chọn. Hãy xem lại dấu vết tại kho và thử đối chiếu một nghi phạm khác."},
      "incomplete":{"title":"Đã tìm đúng người, chưa đủ chứng cứ","body":"Bạn đã xác định đúng hướng nhưng hồ sơ còn thiếu mắt xích để chứng minh lời khai mâu thuẫn với hiện trường."},
      "proven":{"title":"Vụ án được khép lại","body":"Đồng hồ, dấu giày và chìa khóa cùng bác bỏ lời khai ở nhà. Trần Hùng đã quay lại Kho số 4 trong khung giờ xảy ra án mạng."}
    }
  }
  $solution$::jsonb
),
(
  'VA-002',
  $public$
  {
    "intro":"Tập trung vào chuỗi hành vi và cách hồ sơ bị bỏ qua. Không cần suy đoán ngoài những gì vật chứng và lời khai xác nhận.",
    "interrogations":[{
      "suspect_id":"VA-002_suspect_john_worboys",
      "intro":"John phủ nhận có chủ ý làm mất khả năng tự bảo vệ của hành khách và nói các ghi chép chỉ là sổ công việc.",
      "questions":[
        {"id":"va002_john_route","prompt":"Vì sao anh ghi tên và địa chỉ các hành khách?","response":"Tôi ghi lại chuyến đi cho công việc. Không có lý do nào khác.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va002_john_notebook","prompt":"Đối chất bằng sổ tay ghi thông tin hành khách.","response":"Tôi không thể giải thích vì sao những địa chỉ đó lại trùng với người đã trình báo.","required_clue_ids":["VA-002_clue_2"],"unlocks_after":["va002_john_route"]},
        {"id":"va002_john_drink","prompt":"Hỏi về ly champagne và kết quả xét nghiệm.","response":"Tôi đã mời họ uống. Tôi biết kết quả xét nghiệm khiến lời phủ nhận của tôi không còn đứng vững.","required_clue_ids":["VA-002_clue_1"],"unlocks_after":[]},
        {"id":"va002_john_report","prompt":"Đối chiếu sổ tay với hồ sơ trình báo đã bị bỏ qua.","response":"Tôi từng nghĩ sẽ không ai nối những lời trình báo đó với các chuyến xe của mình.","required_clue_ids":["VA-002_clue_4"],"unlocks_after":["va002_john_notebook"]},
        {"id":"va002_john_cash","prompt":"Hỏi về khoản tiền mặt được dùng để tạo vỏ bọc.","response":"Khoản tiền ấy không chứng minh điều tôi nói là thật. Tôi không thể tiếp tục dùng nó để giải thích các chứng cứ khác.","required_clue_ids":["VA-002_clue_3"],"unlocks_after":["va002_john_drink"]}
      ]
    }]
  }
  $public$::jsonb,
  $solution$
  {
    "culprit_suspect_id":"VA-002_suspect_john_worboys",
    "key_clue_ids":["VA-002_clue_1","VA-002_clue_2","VA-002_clue_4"],
    "required_links":[
      {"from_clue_id":"VA-002_clue_1","to_clue_id":"VA-002_clue_2"},
      {"from_clue_id":"VA-002_clue_2","to_clue_id":"VA-002_clue_4"}
    ],
    "required_interrogation_ids":["va002_john_notebook","va002_john_report"],
    "endings":{
      "wrong":{"title":"Hồ sơ chưa khép lại","body":"Kết luận chưa khớp với chuỗi chứng cứ. Hãy tập trung vào mối liên hệ giữa đồ uống, sổ tay và các trình báo trước đó."},
      "incomplete":{"title":"Đúng nghi phạm, chứng cứ chưa đủ","body":"Bạn đã xác định đúng người nhưng cần kết nối thêm lời trình báo với các vật chứng để hồ sơ đứng vững."},
      "proven":{"title":"Chuỗi chứng cứ được xác lập","body":"Các vật chứng và trình báo cho thấy đây là một chuỗi hành vi có chủ đích. Hồ sơ cũng chỉ ra những cảnh báo trước đó đã không được xử lý thỏa đáng."}
    }
  }
  $solution$::jsonb
),
(
  'VA-003',
  $public$
  {
    "intro":"Giải quyết hồ sơ một cách thận trọng: phân biệt người trực tiếp gây hại với người đã che giấu sự việc, và chỉ kết luận dựa trên chứng cứ.",
    "interrogations":[
      {"suspect_id":"suspect_trang","intro":"Trang thừa nhận có mặt trong căn hộ nhưng ban đầu mô tả sự việc như một lần mất bình tĩnh.","questions":[
        {"id":"va003_trang_lesson","prompt":"Điều gì đã xảy ra trong buổi học hôm đó?","response":"Tôi đã mất bình tĩnh và cố biện minh cho hành động của mình bằng chuyện học tập.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va003_trang_medical","prompt":"Đối chiếu lời khai với kết quả khám nghiệm.","response":"Những thương tích không thể được giải thích là một tai nạn đơn lẻ.","required_clue_ids":["VA-003_clue_3"],"unlocks_after":["va003_trang_lesson"]},
        {"id":"va003_trang_weapon","prompt":"Hỏi về các vật dụng được xác định là hung khí.","response":"Tôi đã sử dụng chúng. Tôi không thể gọi đó là kỷ luật hay một tai nạn.","required_clue_ids":["VA-003_clue_1"],"unlocks_after":["va003_trang_medical"]},
        {"id":"va003_trang_statement","prompt":"Đối chiếu biên bản lời khai với lời phủ nhận ban đầu.","response":"Lời khai đã ghi nhận việc tôi làm. Tôi không thể rút lại điều đó.","required_clue_ids":["VA-003_clue_4"],"unlocks_after":["va003_trang_lesson"]}
      ]},
      {"suspect_id":"suspect_thai","intro":"Thái nói mình không trực tiếp gây ra thương tích và ban đầu phủ nhận việc can thiệp vào dữ liệu căn hộ.","questions":[
        {"id":"va003_thai_camera","prompt":"Ai đã xóa dữ liệu camera trong căn hộ?","response":"Tôi đã xóa dữ liệu. Tôi muốn ngăn người khác nhìn thấy những gì đã xảy ra.","required_clue_ids":["VA-003_clue_2"],"unlocks_after":[]},
        {"id":"va003_thai_knowledge","prompt":"Anh biết gì về tình trạng của nạn nhân?","response":"Tôi biết có chuyện nghiêm trọng nhưng đã không tìm cách bảo vệ con mình.","required_clue_ids":["VA-003_clue_3"],"unlocks_after":["va003_thai_camera"]},
        {"id":"va003_thai_record","prompt":"Đối chiếu hành động che giấu với biên bản lời khai.","response":"Tôi đã xóa dữ liệu để che giấu sự việc; điều đó không thay đổi trách nhiệm của tôi.","required_clue_ids":["VA-003_clue_4"],"unlocks_after":["va003_thai_camera"]}
      ]}
    ]
  }
  $public$::jsonb,
  $solution$
  {
    "culprit_suspect_id":"suspect_trang",
    "key_clue_ids":["VA-003_clue_1","VA-003_clue_2","VA-003_clue_3","VA-003_clue_4"],
    "required_links":[
      {"from_clue_id":"VA-003_clue_1","to_clue_id":"VA-003_clue_3"},
      {"from_clue_id":"VA-003_clue_2","to_clue_id":"VA-003_clue_4"},
      {"from_clue_id":"VA-003_clue_4","to_clue_id":"VA-003_clue_1"}
    ],
    "required_interrogation_ids":["va003_trang_medical","va003_trang_statement","va003_thai_camera"],
    "endings":{
      "wrong":{"title":"Kết luận chưa chính xác","body":"Hãy phân biệt hành vi trực tiếp gây thương tích với hành vi che giấu, và dựa vào lời khai cùng kết quả khám nghiệm."},
      "incomplete":{"title":"Đã xác định đúng người, hồ sơ còn thiếu","body":"Kết luận đúng hướng nhưng cần chứng minh rõ hơn bằng chứng về thương tích, vật dụng và lời khai."},
      "proven":{"title":"Kết luận dựa trên chứng cứ","body":"Lời khai và kết quả khám nghiệm xác định trách nhiệm trực tiếp. Dữ liệu camera bị xóa cho thấy hành vi che giấu riêng biệt, không thay thế kết luận về người trực tiếp gây hại."}
    }
  }
  $solution$::jsonb
),
(
  'VA-004',
  $public$
  {
    "intro":"Phòng làm việc khóa kín tạo ra nhiều giả thuyết. Đối chiếu thời điểm, đường tiếp cận và viên thuốc thay vì chỉ dựa vào động cơ.",
    "interrogations":[
      {"suspect_id":"VA-004_suspect_1","intro":"Quân có động cơ liên quan đến di chúc nhưng khai ở trong phòng khi vụ án xảy ra.","questions":[
        {"id":"va004_quan_will","prompt":"Anh được gì nếu di chúc cũ không còn hiệu lực?","response":"Tôi cần tiền, nhưng điều đó không chứng minh tôi đã vào phòng làm việc.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va004_quan_glove","prompt":"Đối chất bằng chiếc găng tay dính bụi gỗ.","response":"Tôi từng ở gần bàn làm việc. Vết bụi đó không chứng minh tôi tiếp cận nạn nhân lúc 10:30.","required_clue_ids":["VA-004_clue_10"],"unlocks_after":["va004_quan_will"]},
        {"id":"va004_quan_food","prompt":"Kiểm tra mốc giao đồ ăn và camera cổng.","response":"Tôi đã ra cổng nhận đồ ăn trong khung giờ đó. Mốc thời gian có thể kiểm chứng.","required_clue_ids":["VA-004_clue_11"],"unlocks_after":["va004_quan_glove"]}
      ]},
      {"suspect_id":"VA-004_suspect_2","intro":"Bà Lan Anh mang trà vào phòng và có hóa chất trong khu bếp, nhưng cần xác định liệu trà có liên quan.","questions":[
        {"id":"va004_lan_tea","prompt":"Bà có mang trà vào phòng làm việc tối đó không?","response":"Tôi có mang trà, nhưng ông Khải còn sống khi tôi rời khỏi phòng.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va004_lan_cup","prompt":"Đối chiếu tách trà với kết quả xét nghiệm.","response":"Trà không có độc. Tôi đã giấu chuyện bán tranh vì sợ mất việc, không phải vì đầu độc ông Khải.","required_clue_ids":["VA-004_clue_2"],"unlocks_after":["va004_lan_tea"]},
        {"id":"va004_lan_bottle","prompt":"Hỏi về lọ hóa chất tìm thấy trong thùng rác bếp.","response":"Tôi dùng hóa chất cho công việc trong nhà. Kết quả xét nghiệm trà không nối lọ đó với cái chết.","required_clue_ids":["VA-004_clue_6"],"unlocks_after":["va004_lan_cup"]}
      ]},
      {"suspect_id":"VA-004_suspect_3","intro":"Bác sĩ Hùng nói đã rời biệt thự sau khi khám sức khỏe cho ông Khải.","questions":[
        {"id":"va004_hung_medicine","prompt":"Ai đề nghị thay viên thuốc trợ tim mới?","response":"Tôi có đưa thuốc và dặn giờ uống. Tôi cho rằng quy trình đó không có gì bất thường.","required_clue_ids":["VA-004_clue_14"],"unlocks_after":[]},
        {"id":"va004_hung_pill","prompt":"Đối chất bằng phân tích viên thuốc trợ tim.","response":"Viên thuốc bị can thiệp. Tôi không thể giải thích nó chỉ bằng một sai sót kê đơn.","required_clue_ids":["VA-004_clue_13"],"unlocks_after":["va004_hung_medicine"]},
        {"id":"va004_hung_receipt","prompt":"Đối chiếu biên lai mua hóa chất với hồ sơ của ông Khải.","response":"Công ty đó liên quan đến tôi. Tôi đã chuẩn bị thuốc độc trước khi đưa viên thuốc cho ông Khải.","required_clue_ids":["VA-004_clue_12"],"unlocks_after":["va004_hung_pill"]},
        {"id":"va004_hung_camera","prompt":"Hỏi về lộ trình ra cửa chính rồi quay lại cửa sau.","response":"Tôi đã quay lại để tránh camera. Việc mất điện giúp tôi che giấu việc đó.","required_clue_ids":["VA-004_clue_15"],"unlocks_after":["va004_hung_pill"]}
      ]},
      {"suspect_id":"VA-004_suspect_4","intro":"Vy có động cơ liên quan đến tài liệu nghiên cứu và có thể đi qua cửa sổ phòng lưu trữ.","questions":[
        {"id":"va004_vy_letter","prompt":"Bức thư nháp trong tủ có liên quan đến chị không?","response":"Ông Khải định công bố việc đạo văn. Tôi có lý do để tức giận, nhưng không có nghĩa tôi đã đầu độc ông ấy.","required_clue_ids":["VA-004_clue_8"],"unlocks_after":[]},
        {"id":"va004_vy_window","prompt":"Hỏi về vết xước ở cửa sổ nối ban công.","response":"Tôi đã tìm cách vào phòng lưu trữ. Vết xước đó không chứng minh tôi tiếp cận viên thuốc.","required_clue_ids":["VA-004_clue_9"],"unlocks_after":["va004_vy_letter"]},
        {"id":"va004_vy_timing","prompt":"Đối chiếu ngoại phạm của chị với thời điểm nạn nhân uống thuốc.","response":"Tôi ở phòng lưu trữ, nhưng lời khai của tôi không giải thích nguồn gốc viên thuốc mới.","required_clue_ids":["VA-004_clue_14"],"unlocks_after":["va004_vy_window"]}
      ]}
    ]
  }
  $public$::jsonb,
  $solution$
  {
    "culprit_suspect_id":"VA-004_suspect_3",
    "key_clue_ids":["VA-004_clue_12","VA-004_clue_13","VA-004_clue_14","VA-004_clue_15"],
    "required_links":[
      {"from_clue_id":"VA-004_clue_3","to_clue_id":"VA-004_clue_13"},
      {"from_clue_id":"VA-004_clue_13","to_clue_id":"VA-004_clue_14"},
      {"from_clue_id":"VA-004_clue_14","to_clue_id":"VA-004_clue_12"}
    ],
    "required_interrogation_ids":["va004_hung_pill","va004_hung_receipt","va004_hung_camera"],
    "endings":{
      "wrong":{"title":"Cánh cửa vẫn đóng","body":"Động cơ không đủ để phá lời giải phòng kín. Hãy xác định thứ gì được đưa vào phòng trước khi cửa khóa."},
      "incomplete":{"title":"Đã tìm đúng nghi phạm","body":"Bạn xác định đúng bác sĩ Hùng nhưng chưa chứng minh được viên thuốc bị thay thế và nguồn hóa chất."},
      "proven":{"title":"Phòng kín được giải mã","body":"Viên thuốc bị khoét rỗng, lịch uống thuốc và biên lai hóa chất nối trực tiếp với bác sĩ Hùng. Những manh mối của các nghi phạm khác được giải thích nhưng không chứng minh họ gây án."}
    }
  }
  $solution$::jsonb
),
(
  'VA-005',
  $public$
  {
    "intro":"Âm thanh lúc 22:15 có thể là mồi nhử. Dựng lại mốc tử vong bằng dữ liệu thiết bị, luồng khí và quyền truy cập hệ thống.",
    "interrogations":[
      {"suspect_id":"VA-005_suspect_1","intro":"Bảo bị nghi biển thủ tiền bản quyền nhưng nói đã ở sảnh tiệc suốt buổi tối.","questions":[
        {"id":"va005_bao_rights","prompt":"Ông Minh định công bố điều gì vào sáng hôm sau?","response":"Có tranh chấp tiền bản quyền. Tôi không phủ nhận chuyện đó, nhưng nó không đặt tôi trong phòng máy chủ.","required_clue_ids":[],"unlocks_after":[]},
        {"id":"va005_bao_camera","prompt":"Đối chiếu lời khai với camera hành lang bị đóng băng.","response":"Khung hình bị lặp không liên quan đến buổi tiếp khách của tôi; cần xem ai có quyền truy cập hệ thống.","required_clue_ids":["VA-005_clue_8"],"unlocks_after":["va005_bao_rights"]}
      ]},
      {"suspect_id":"VA-005_suspect_2","intro":"My cãi nhau với nạn nhân và mang rượu lên phòng thu, nhưng rượu không phải nguyên nhân tử vong.","questions":[
        {"id":"va005_my_wine","prompt":"Chị có mang ly rượu lên phòng thu không?","response":"Tôi có mang rượu. Tôi đã tức giận, nhưng xét nghiệm không cho thấy rượu gây ra cái chết.","required_clue_ids":["VA-005_clue_10"],"unlocks_after":[]},
        {"id":"va005_my_glass","prompt":"Đối chiếu ly rượu với kết quả xét nghiệm.","response":"Vết son cho thấy tôi đã ở đó, nhưng kết quả loại trừ rượu như nguyên nhân tử vong.","required_clue_ids":["VA-005_clue_3"],"unlocks_after":["va005_my_wine"]},
        {"id":"va005_my_cause","prompt":"Hỏi về báo cáo nguyên nhân tử vong.","response":"Tôi không biết khí trong phòng đã bị thay đổi. Người điều khiển hệ thống mới có thể giải thích điều đó.","required_clue_ids":["VA-005_clue_4"],"unlocks_after":["va005_my_glass"]}
      ]},
      {"suspect_id":"VA-005_suspect_3","intro":"Lan rời khỏi dinh thự và có thuốc an thần, nhưng các dữ kiện cần được đặt cạnh mốc thời gian tử vong.","questions":[
        {"id":"va005_lan_trip","prompt":"Chuyến đi mua thuốc của chị kéo dài bao lâu?","response":"Tôi rời cổng lúc 21:30 và trở lại lúc 22:20. Camera cổng có thể xác nhận.","required_clue_ids":["VA-005_clue_11"],"unlocks_after":[]},
        {"id":"va005_lan_drops","prompt":"Hỏi về tuýp thuốc an thần trong phòng tập.","response":"Tuýp thuốc là của tôi. Điều đó không giải thích dữ liệu nhịp tim hay hệ thống thông gió.","required_clue_ids":["VA-005_clue_9"],"unlocks_after":["va005_lan_trip"]},
        {"id":"va005_lan_watch","prompt":"Đối chiếu mốc thời gian với smartwatch.","response":"Nếu nhịp tim dừng lúc 21:22 thì việc tôi trở về sau đó không thể là thời điểm gây án.","required_clue_ids":["VA-005_clue_12"],"unlocks_after":["va005_lan_drops"]}
      ]},
      {"suspect_id":"VA-005_suspect_4","intro":"Huy khai đã rời dinh thự trước khi nạn nhân tử vong, nhưng các hệ thống kỹ thuật vẫn ghi nhận hoạt động bất thường.","questions":[
        {"id":"va005_huy_departure","prompt":"Anh rời dinh thự lúc nào?","response":"Tôi ra sân bay trước 21 giờ. Tôi không thể có mặt ở phòng máy chủ lúc đó.","required_clue_ids":["VA-005_clue_14"],"unlocks_after":[]},
        {"id":"va005_huy_access","prompt":"Đối chất bằng nhật ký tài khoản quản trị.","response":"Tài khoản của tôi đã kích hoạt các lệnh điều khiển. Tôi vẫn có thể nói thông tin đăng nhập bị dùng trái phép.","required_clue_ids":["VA-005_clue_16"],"unlocks_after":["va005_huy_departure"]},
        {"id":"va005_huy_vent","prompt":"Đối chiếu bình khí và đường ống thông gió.","response":"Thiết bị được giấu cùng dụng cụ của tôi. Tôi đã chuẩn bị luồng khí và hẹn giờ phát âm thanh để tạo mốc giả.","required_clue_ids":["VA-005_clue_13","VA-005_clue_15"],"unlocks_after":["va005_huy_access"]},
        {"id":"va005_huy_audio","prompt":"Hỏi về file âm thanh phát lúc 22:15.","response":"Đó là bản ghi được hẹn giờ. Nạn nhân đã tử vong trước khi âm thanh vang lên.","required_clue_ids":["VA-005_clue_7","VA-005_clue_12"],"unlocks_after":["va005_huy_access"]}
      ]}
    ]
  }
  $public$::jsonb,
  $solution$
  {
    "culprit_suspect_id":"VA-005_suspect_4",
    "key_clue_ids":["VA-005_clue_4","VA-005_clue_5","VA-005_clue_7","VA-005_clue_13","VA-005_clue_15","VA-005_clue_16"],
    "required_links":[
      {"from_clue_id":"VA-005_clue_4","to_clue_id":"VA-005_clue_13"},
      {"from_clue_id":"VA-005_clue_13","to_clue_id":"VA-005_clue_15"},
      {"from_clue_id":"VA-005_clue_15","to_clue_id":"VA-005_clue_16"}
    ],
    "required_interrogation_ids":["va005_huy_access","va005_huy_vent","va005_huy_audio"],
    "endings":{
      "wrong":{"title":"Âm thanh đánh lạc hướng","body":"Nghi phạm được chọn không khớp với quyền điều khiển hệ thống. Hãy dựng lại giờ tử vong trước khi kết luận."},
      "incomplete":{"title":"Đã tìm đúng người, còn thiếu mắt xích","body":"Bạn chọn đúng kỹ sư Huy nhưng chưa nối đủ dữ liệu khí, tài khoản quản trị và mốc tử vong."},
      "proven":{"title":"Bản giao hưởng được giải mã","body":"Smartwatch cho thấy nạn nhân đã tử vong trước tiếng đàn. Đường ống, bình khí và tài khoản quản trị nối các thao tác kỹ thuật với Huy, còn file hẹn giờ tạo ra lời khai ngoại phạm giả."}
    }
  }
  $solution$::jsonb
)
ON CONFLICT (case_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
COMMIT;
