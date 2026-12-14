-- Seed baseline Spec structure (NO fabricated market data or fake testimonials)

INSERT OR IGNORE INTO specs (id, title, content, version, updated_at) VALUES
('SPEC', '01. SPEC.md – Thông số kỹ thuật', '# PROJECT: STOCK INVESTMENT DEMAND INTELLIGENCE
Mục tiêu: Xây dựng hệ thống AI Agent nghiên cứu và xác minh nhu cầu tư vấn tài chính & đầu tư chứng khoán tại Việt Nam.
Phạm vi giới hạn: Không khuyến nghị mua/bán cổ phiếu cá nhân, không quản lý tài sản ủy thác, không bịa số liệu.', 1, '2026-12-14T00:00:00Z'),
('PLAN', '02. PLAN.md – Kế hoạch 5 Phase', '# PLAN: MARKET DEMAND RESEARCH
Phase 1: Discovery (100 thảo luận, phân loại nhu cầu & phân khúc)
Phase 2: Validation (30 bằng chứng lặp lại, 10 hành vi tìm giải pháp, 10 phỏng vấn)
Phase 3: Competitive Analysis (15 đối thủ & khoảng trống thị trường)
Phase 4: Commercial Test (3 đề xuất dịch vụ A/B/C + đo phễu chuyển đổi thật)
Phase 5: Final Decision (CONTINUE / MODIFY / STOP)', 1, '2026-12-14T00:00:00Z'),
('AGENTS', '03. AGENTS.md – Quy tắc Agent', '# AGENT OPERATING INSTRUCTIONS
1. Evidence over assumptions.
2. Customer behavior over stated preferences.
3. Payment over engagement.
4. Independent sources over repeated claims.
5. Contradictory evidence must be reported.
Cấp độ bằng chứng: E0 (Giả thuyết) -> E1 -> E2 -> E3 -> E4 -> E5 (Thanh toán thực tế cho dịch vụ thử nghiệm).', 1, '2026-12-14T00:00:00Z'),
('VERIFICATION', '04. VERIFICATION.md – Vòng lặp xác minh', '# VERIFICATION LOOP
Loop 1: Source Verification (Link tồn tại, không trùng lặp, không phải PR).
Loop 2: Demand Verification (Nhiều người độc lập, chủ động tìm giải pháp).
Loop 3: Hypothesis Challenge (Ủng hộ + Phản bác + Điều chưa biết).
Loop 4: Commercial Verification (Đo phễu thực tế, không giả định tỷ lệ).
Loop 5: Decision (CONTINUE / MODIFY / STOP).', 1, '2026-12-14T00:00:00Z');

INSERT OR IGNORE INTO plan_tasks (id, phase, phase_name, title, description, status, output_target, updated_at) VALUES
('1.1', 1, 'PHASE 1: DISCOVERY', 'Thu thập 100 thảo luận công khai', 'Tìm câu hỏi lặp lại, ghi nhận vấn đề tự mô tả, lưu URL và ngày thu thập.', 'pending', 'market_discussion.csv', '2026-12-14T00:00:00Z'),
('1.2', 1, 'PHASE 1: DISCOVERY', 'Phân loại 7 nhóm nhu cầu', 'Quản trị vốn, Phân bổ tài sản, Phân tích thị trường, Tâm lý, Rủi ro, Bảo toàn lãi, Thiếu thời gian.', 'pending', 'pain_points.md', '2026-12-14T00:00:00Z'),
('1.3', 1, 'PHASE 1: DISCOVERY', 'Phân nhóm khách hàng', 'Theo quy mô vốn (Nhỏ/TB/Lớn) và quỹ thời gian (Bán thời gian/Toàn thời gian).', 'pending', 'customer_segments.md', '2026-12-14T00:00:00Z'),
('2.1', 2, 'PHASE 2: VALIDATION', 'Tìm 30 bằng chứng vấn đề lặp lại', 'Thu thập từ những người độc lập khác nhau (tối thiểu mức E2).', 'pending', 'demand_validation.md', '2026-12-14T00:00:00Z'),
('2.2', 2, 'PHASE 2: VALIDATION', 'Tìm 10 bằng chứng chủ động trả phí', 'Tìm người tư vấn, hỏi giá, mua khóa học, trả phí cộng đồng (E3/E4).', 'pending', 'demand_validation.md', '2026-12-14T00:00:00Z'),
('2.3', 2, 'PHASE 2: VALIDATION', 'Thực hiện 10 phỏng vấn hành vi quá khứ', 'Dùng bộ câu hỏi AGENTS.md, không hỏi giả định tương lai.', 'pending', 'customer_interviews.csv', '2026-12-14T00:00:00Z'),
('2.4', 2, 'PHASE 2: VALIDATION', 'Tách lớp Pain -> Willingness to Pay', 'Phân biệt rõ người có vấn đề vs người thực sự sẵn sàng trả tiền.', 'pending', 'demand_validation.md', '2026-12-14T00:00:00Z'),
('3.1', 3, 'PHASE 3: COMPETITIVE', 'Lập danh sách 15 đối thủ / giải pháp thay thế', 'Khóa học, Room VIP, Môi giới, Quỹ, Cộng đồng miễn phí.', 'pending', 'competitor_data.csv', '2026-12-14T00:00:00Z'),
('3.2', 3, 'PHASE 3: COMPETITIVE', 'Phân tích giá, lời hứa & hạn chế', 'So sánh công khai giá bán, phân khúc, điểm yếu của từng giải pháp.', 'pending', 'competitor_analysis.md', '2026-12-14T00:00:00Z'),
('3.3', 3, 'PHASE 3: COMPETITIVE', 'Xác định khoảng trống thị trường', 'Tìm điểm chưa được đáp ứng bởi hội nhóm miễn phí hoặc môi giới.', 'pending', 'market_gap.md', '2026-12-14T00:00:00Z'),
('4.1', 4, 'PHASE 4: COMMERCIAL TEST', 'Thiết kế 3 đề xuất dịch vụ A/B/C', 'Định hướng tài sản, Hệ thống ra quyết định, Quản trị vốn & rủi ro.', 'done', 'commercial_validation.md', '2026-12-14T00:00:00Z'),
('4.2', 4, 'PHASE 4: COMMERCIAL TEST', 'Vận hành 3 Landing Page & Form chẩn đoán', 'Đo trực tiếp trên website Public và thu thập phản hồi thật.', 'done', 'commercial_validation.md', '2026-12-14T00:00:00Z'),
('4.3', 4, 'PHASE 4: COMMERCIAL TEST', 'Tiếp cận 100 nhà đầu tư có chọn lọc', 'Ghi nhận phản hồi, đặt lịch, tham gia tư vấn và thanh toán E5.', 'in_progress', 'commercial_validation.md', '2026-12-14T00:00:00Z'),
('5.1', 5, 'PHASE 5: FINAL DECISION', 'Chấm điểm 7 tiêu chí & Kết luận', 'Đánh giá từng phân khúc A-F và chốt CONTINUE / MODIFY / STOP.', 'pending', 'final_market_report.md', '2026-12-14T00:00:00Z');

INSERT OR IGNORE INTO hypotheses (id, statement, status, confidence, unknowns, next_experiment, updated_at) VALUES
('H1', 'Nhà đầu tư thiếu một hệ thống ra quyết định nhất quán.', 'untested', 'low', 'Họ có sẵn sàng trả tiền để xây hệ thống cá nhân hóa hay chỉ muốn xin 3 chữ cái miễn phí?', 'Gửi Landing Page Gói B cho 30 nhà đầu tư thường xuyên mất phương hướng.', '2026-12-14T00:00:00Z'),
('H2', 'Nhà đầu tư gặp khó khăn trong việc phân bổ vốn và quản trị rủi ro.', 'untested', 'low', 'Tỷ lệ nhà đầu tư nhận thức được rủi ro trước khi thua lỗ nặng là bao nhiêu?', 'Phỏng vấn 10 nhà đầu tư về lần lỗ lớn nhất và cách họ chia tỷ trọng vốn.', '2026-12-14T00:00:00Z'),
('H3', 'Nhà đầu tư sẵn sàng trả tiền để giảm thời gian nghiên cứu và sự bất định.', 'untested', 'low', 'Mức giá 1.000.000đ cho 2 giờ có hợp lý với nhóm bận rộn không?', 'Đo tỷ lệ đặt lịch & thanh toán thực tế ở phân khúc E (người bận rộn).', '2026-12-14T00:00:00Z'),
('H4', 'Dịch vụ tư vấn độc lập 1:1 có giá trị cao hơn hội nhóm miễn phí đối với một số phân khúc.', 'untested', 'low', 'Yếu tố nào khiến họ tin tưởng một chuyên gia độc lập hơn room cộng đồng?', 'Thu thập bằng chứng phàn nàn về hội nhóm miễn phí & lý do từng trả phí.', '2026-12-14T00:00:00Z'),
('H5', 'Khách hàng có khả năng trả tiền cao nhất là người đã có tài sản đầu tư đáng kể, không phải người mới.', 'untested', 'low', 'Người vốn lớn chuộng tư vấn 1 buổi 1 triệu hay gói đồng hành dài hạn?', 'So sánh tỷ lệ chuyển đổi theo quy mô vốn trong bảng Phễu Phase 4.', '2026-12-14T00:00:00Z');

INSERT OR IGNORE INTO offers (slug, code, name, tagline, target_segment, value_proposition, deliverables, price_label, price_vnd, duration_label, is_active, views_count) VALUES
('goi-a', 'A', 'Tư vấn Định hướng & Phân bổ Tài sản', 'Biết rõ nên phân bổ tiền vào đâu theo mục tiêu và mức chịu rủi ro của riêng bạn', 'Phân khúc A & E (Có vốn nhàn rỗi, người bận rộn chưa có cấu trúc danh mục)', 'Thay vì giữ tiền mặt vì sợ hãi hoặc mua dàn trải theo tin tức, bạn có bản đồ phân bổ tài sản rõ ràng giữa tiền mặt, cổ phiếu lõi và phần phòng thủ.', '["Rà soát cấu trúc tài sản hiện tại & mức độ tập trung rủi ro","Thiết kế khung phân bổ tỷ trọng theo 3 kịch bản thị trường","Bộ quy tắc tái cân bằng danh mục định kỳ dành cho người bận rộn","Tài liệu tóm tắt chiến lược 1 trang sau buổi làm việc"]', '1.000.000đ (Thử nghiệm)', 1000000, '1 buổi 1:1 chuyên sâu (2 giờ)', 1, 0),
('goi-b', 'B', 'Xây dựng Hệ thống Ra quyết định Đầu tư', 'Biết khi nào nên giải ngân, khi nào nên đứng ngoài để không bị FOMO dẫn dắt', 'Phân khúc B & F (Đang đầu tư nhưng mất phương hướng, dễ bị ảnh hưởng bởi hội nhóm)', 'Chấm dứt tình trạng mua theo cảm hứng và bán trong hoảng loạn bằng một quy trình ra quyết định có checklist kiểm tra trước mỗi lệnh.', '["Chẩn đoán các điểm gãy trong quyết định đầu tư 6 tháng gần nhất","Xây dựng Bộ tiêu chí vào lệnh / đứng ngoài độc lập với tin đồn","Checklist kiểm soát tâm lý FOMO & nhật ký giao dịch chuẩn hóa","Kế hoạch thực hành 30 ngày tự kiểm chứng hệ thống"]', '1.000.000đ (Thử nghiệm)', 1000000, '1 buổi 1:1 chuyên sâu (2 giờ)', 1, 0),
('goi-c', 'C', 'Tư vấn Quản trị Vốn & Bảo toàn Lợi nhuận', 'Bảo toàn thành quả và chặn đứng nguy cơ cháy tài khoản khi thị trường đảo chiều', 'Phân khúc C & D (Tài khoản quy mô khá/lớn, từng có lãi nhưng dễ trả lại thị trường)', 'Lợi nhuận không nằm ở lúc đúng, mà ở việc bạn giữ được bao nhiêu khi thị trường sai. Thiết lập bộ khung giới hạn rủi ro tối đa cho toàn tài khoản.', '["Kiểm toán rủi ro danh mục (Max Drawdown, tỷ lệ đòn bẩy, tập trung ngành)","Thiết lập quy tắc đi vốn theo từng bậc & ngưỡng cắt giảm tỷ trọng","Chiến lược khóa lợi nhuận từng phần để bảo toàn thành quả","Kịch bản ứng phó khi thị trường biến động mạnh"]', '1.000.000đ (Thử nghiệm)', 1000000, '1 buổi 1:1 chuyên sâu (2 giờ)', 1, 0);

INSERT OR IGNORE INTO segment_scores (segment_code, segment_name, pain_score, frequency_score, urgency_score, wtp_score, reachability_score, delivery_score, retention_score, decision, rationale, updated_at) VALUES
('A', 'Người có tiền nhưng chưa biết phân bổ tài sản', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z'),
('B', 'Người đang đầu tư nhưng thường xuyên mất phương hướng', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z'),
('C', 'Người có tài khoản lớn, muốn quản trị rủi ro', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z'),
('D', 'Người có lợi nhuận nhưng không biết bảo toàn thành quả', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z'),
('E', 'Người bận rộn, không có thời gian theo dõi thị trường', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z'),
('F', 'Người bị ảnh hưởng bởi FOMO, tin tức và hội nhóm', 0, 0, 0, 0, 0, 0, 0, 'PENDING', 'Chưa đủ dữ liệu E2-E5 để chấm điểm.', '2026-12-14T00:00:00Z');
