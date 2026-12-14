import React, { useState } from "react";
import { ArrowLeft, KeyRound, ShieldAlert } from "lucide-react";
import { apiFetch } from "../api";

interface AdminLoginProps {
  usingDefaultPasscode: boolean;
  onSuccess: () => void;
  onBackPublic: () => void;
}

export function AdminLogin({ usingDefaultPasscode, onSuccess, onBackPublic }: AdminLoginProps) {
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiFetch("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ passcode }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <button
          type="button"
          onClick={onBackPublic}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại trang Public (Phase 4)
        </button>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Workbench Nghiên cứu Thị trường</h1>
            <p className="text-xs text-slate-500">Khu vực nội bộ quản lý Spec, Bằng chứng &amp; Phễu</p>
          </div>
        </div>

        {usingDefaultPasscode && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Đang dùng mật khẩu mặc định (123456)
            </p>
            <p className="mt-1 text-amber-800">
              Khi đưa lên mạng chạy thật, hãy cài đặt Secret{" "}
              <code className="font-mono font-semibold">ADMIN_PASSCODE</code> trong Cloudflare
              Dashboard để bảo vệ dữ liệu nghiên cứu.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Mật khẩu quản trị</label>
            <input
              type="password"
              required
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Nhập mật khẩu..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Đang xác thực..." : "Mở Workbench"}
          </button>
        </form>
      </div>
    </div>
  );
}
