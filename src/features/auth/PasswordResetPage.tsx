import { resetPassword, confirmResetPassword } from "@aws-amplify/auth";
import { errorText } from "../../api/client";
import { useState, type FormEvent } from "react";
import "./LoginPage.css";

export default function PasswordResetPage() {
  const [message, setMessage] = useState("");

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      if (email) {
        await confirmResetPassword({
          username: email, confirmationCode: String(fields.get("code")).trim(),
          newPassword: String(fields.get("password")),
        });
        location.replace("./");
      } else {
        const username = String(fields.get("email")).trim();
        await resetPassword({ username });
        setEmail(username);
        setMessage("인증 코드와 새 비밀번호를 입력해 주세요.");
      }
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page password-reset-page">
      <section className="login-panel" aria-labelledby="password-reset-title">
        <header className="login-header">
          <h1 id="password-reset-title">비밀번호 찾기</h1>
          <p>가입한 이메일로 인증 코드를 보내드려요</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit} onInput={() => setMessage("")}>
          <div className="login-fields">
            <input
              aria-label="이메일"
              type="email"
              name="email" readOnly={busy || !!email}
              autoComplete="email"
              placeholder="이메일"
              required
            />
            {email && <>
              <input required name="code" autoComplete="one-time-code" placeholder="인증 코드" />
              <input required name="password" type="password" minLength={8} autoComplete="new-password" placeholder="새 비밀번호" />
            </>}
          </div>
          <button className="login-submit" type="submit" disabled={busy}>{email ? "비밀번호 변경" : "인증 코드 받기"}</button>
          <p className="login-status" role="status">{message}</p>
        </form>

        <a className="password-reset-return" href="./">← 로그인으로</a>
      </section>
    </main>
  );
}
