export type EvidenceLevel = "E0" | "E1" | "E2" | "E3" | "E4" | "E5";

export interface ClassifiedDiscussion {
  pain_summary: string;
  need_category: string;
  segment_code: "A" | "B" | "C" | "D" | "E" | "F";
  severity: number;
  existing_solution: string;
  active_seeking: boolean;
  evidence_level: EvidenceLevel;
  hypothesis_id: "H1" | "H2" | "H3" | "H4" | "H5";
  stance: "supporting" | "contradicting" | "neutral";
}

const NEED_RULES: Array<{ category: string; keywords: string[]; hypothesis: "H1" | "H2" | "H3" | "H4" | "H5" }> = [
  {
    category: "Phân bổ tài sản",
    keywords: ["phân bổ", "tỷ trọng", "chia tiền", "vào mã nào", "tiền nhàn rỗi", "danh mục"],
    hypothesis: "H2",
  },
  {
    category: "Quản trị rủi ro",
    keywords: ["cắt lỗ", "margin", "cháy tài khoản", "âm nặng", "rủi ro", "kẹp hàng", "đòn bẩy"],
    hypothesis: "H2",
  },
  {
    category: "Bảo toàn lợi nhuận",
    keywords: ["chốt lời", "mất lãi", "trả lại thị trường", "giữ lãi", "bảo toàn"],
    hypothesis: "H2",
  },
  {
    category: "Quản trị vốn",
    keywords: ["đi vốn", "all in", "trung bình giá", "dca", "chia lệnh", "vốn lớn"],
    hypothesis: "H5",
  },
  {
    category: "Tâm lý đầu tư",
    keywords: ["fomo", "hoảng loạn", "hội nhóm", "room vip", "lùa gà", "tin đồn", "mất phương hướng"],
    hypothesis: "H4",
  },
  {
    category: "Thiếu thời gian nghiên cứu",
    keywords: ["bận", "không có thời gian", "làm văn phòng", "theo dõi bảng điện", "ủy thác"],
    hypothesis: "H3",
  },
];

export function classifyDiscussionText(rawText: string): ClassifiedDiscussion {
  const lower = rawText.toLowerCase();

  let need_category = "Phân tích thị trường";
  let hypothesis_id: "H1" | "H2" | "H3" | "H4" | "H5" = "H1";
  for (const rule of NEED_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      need_category = rule.category;
      hypothesis_id = rule.hypothesis;
      break;
    }
  }

  let segment_code: "A" | "B" | "C" | "D" | "E" | "F" = "B";
  if (lower.includes("tiền nhàn rỗi") || lower.includes("mới có tiền") || lower.includes("chưa biết phân bổ")) {
    segment_code = "A";
  } else if (lower.includes("tài khoản lớn") || lower.includes("vài tỷ") || lower.includes("vốn lớn")) {
    segment_code = "C";
  } else if (lower.includes("mất lãi") || lower.includes("chốt lời") || lower.includes("bảo toàn")) {
    segment_code = "D";
  } else if (lower.includes("bận") || lower.includes("không có thời gian")) {
    segment_code = "E";
  } else if (lower.includes("fomo") || lower.includes("hội nhóm") || lower.includes("room")) {
    segment_code = "F";
  }

  const paidKeywords = ["đã đóng tiền", "đã mua khóa học", "thuê tư vấn", "trả phí", "phí room"];
  const seekingKeywords = ["tìm người tư vấn", "có ai nhận tư vấn", "hỏi giá", "nên học ai", "dịch vụ nào"];
  const selfSolveKeywords = ["tự học", "miễn phí", "không cần thuê", "tự đọc báo cáo", "không trả tiền"];

  const hasPaid = paidKeywords.some((kw) => lower.includes(kw));
  const hasSeeking = seekingKeywords.some((kw) => lower.includes(kw));
  const isContradicting = selfSolveKeywords.some((kw) => lower.includes(kw));

  let evidence_level: EvidenceLevel = "E1";
  if (hasPaid) evidence_level = "E4";
  else if (hasSeeking) evidence_level = "E3";

  let existing_solution = "Chưa nêu rõ";
  if (lower.includes("room") || lower.includes("zalo")) existing_solution = "Room/Hội nhóm Zalo";
  else if (lower.includes("môi giới") || lower.includes("broker")) existing_solution = "Môi giới chứng khoán";
  else if (lower.includes("khóa học")) existing_solution = "Khóa học đầu tư";
  else if (lower.includes("tự")) existing_solution = "Tự nghiên cứu";

  const severeWords = ["cháy", "âm 50%", "mất trắng", "nợ", "hoảng loạn", "stress", "thua lỗ nặng"];
  const severity = severeWords.some((kw) => lower.includes(kw)) ? 5 : hasSeeking || hasPaid ? 4 : 3;

  const trimmed = rawText.trim().replace(/\s+/g, " ");
  const pain_summary = trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed;

  return {
    pain_summary,
    need_category,
    segment_code,
    severity,
    existing_solution,
    active_seeking: hasPaid || hasSeeking,
    evidence_level,
    hypothesis_id,
    stance: isContradicting ? "contradicting" : "supporting",
  };
}
