"use client";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";

export function TelegramLoginButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function login() {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) {
      setMessage("Telegram ichidagi Mini App orqali oching.");
      return;
    }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/telegram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Kirish amalga oshmadi");
      setMessage(`Xush kelibsiz, ${data.user.displayName}!`);
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tarmoq xatosi");
    } finally { setBusy(false); }
  }
  return <div className="telegram-login-wrap"><button className="telegram-login" onClick={login} disabled={busy}><ShieldCheck size={15}/>{busy ? "Tekshirilmoqda..." : "Telegram orqali kirish"}</button>{message && <span className="telegram-login-message" role="status">{message}</span>}</div>;
}
