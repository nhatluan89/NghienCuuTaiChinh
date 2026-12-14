export interface SourceVerificationResult {
  id: string;
  verification_status: "verified" | "unverifiable" | "duplicate" | "promo";
  http_status: number | null;
  verification_note: string;
}

const PROMO_INDICATORS = [
  "cam kết lợi nhuận",
  "x2 tài khoản",
  "inbox zalo nhận phím hàng",
  "khuyến mãi khóa học",
  "đăng ký ngay hôm nay",
  "miễn phí 100% phím lệnh",
];

function isValidPublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function verifySingleEvidenceSource(params: {
  id: string;
  source_url: string;
  raw_quote: string;
  isDuplicate: boolean;
}): Promise<SourceVerificationResult> {
  if (params.isDuplicate) {
    return {
      id: params.id,
      verification_status: "duplicate",
      http_status: null,
      verification_note: "Trùng URL nguồn hoặc nội dung trích dẫn với bằng chứng đã có (Loop 1).",
    };
  }

  const lowerQuote = params.raw_quote.toLowerCase();
  if (PROMO_INDICATORS.some((p) => lowerQuote.includes(p))) {
    return {
      id: params.id,
      verification_status: "promo",
      http_status: null,
      verification_note: "Phát hiện dấu hiệu nội dung quảng cáo/phím hàng, loại khỏi bằng chứng nhu cầu thật (Loop 1).",
    };
  }

  if (params.source_url.startsWith("interview://") || params.source_url.startsWith("offer://")) {
    return {
      id: params.id,
      verification_status: "verified",
      http_status: 200,
      verification_note: "Bằng chứng nội bộ từ phỏng vấn trực tiếp hoặc phễu thử nghiệm thương mại.",
    };
  }

  if (!isValidPublicHttpUrl(params.source_url)) {
    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: null,
      verification_note: "URL nguồn không hợp lệ hoặc không phải địa chỉ công khai.",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(params.source_url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "StockDemandVerifier/1.0" },
    });
    clearTimeout(timer);

    if (res.ok || res.status === 403 || res.status === 405) {
      // Many social platforms return 403/405 to headless HEAD requests; mark reachable but note manual check if 403
      return {
        id: params.id,
        verification_status: res.ok ? "verified" : "unverifiable",
        http_status: res.status,
        verification_note: res.ok
          ? `HTTP ${res.status}: URL nguồn tồn tại và phản hồi bình thường.`
          : `HTTP ${res.status}: Nền tảng chặn bot kiểm tra tự động, cần đối chiếu thủ công.`,
      };
    }

    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: res.status,
      verification_note: `HTTP ${res.status}: Không thể xác minh nguồn tồn tại.`,
    };
  } catch (err) {
    return {
      id: params.id,
      verification_status: "unverifiable",
      http_status: null,
      verification_note: `Lỗi kết nối khi kiểm tra nguồn: ${err instanceof Error ? err.message : "Timeout"}`,
    };
  }
}
