import { signIn, confirmSignIn } from "@aws-amplify/auth";
import { accountKey, accessToken } from "../../api/cognito";
import { api, errorText, tokenKey } from "../../api/client";
import { useState, type FormEvent } from "react";
import "./LoginPage.css";

export default function LoginPage({ onTestSignIn }: { onTestSignIn: () => void }) {
  const [message, setMessage] = useState(location.search.includes("expired=1") ? "토큰이 만료됐어요. 다시 연결해 주세요." : "");
  const [busy, setBusy] = useState(false);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = String(new FormData(event.currentTarget).get("token")).trim().replace(/^Bearer\s+/i, "");
    setBusy(true);
    setMessage("");
    try {
      await api.verify(token);
      sessionStorage.setItem(tokenKey, token);
      sessionStorage.removeItem("clf-note:test-session");
      window.location.replace("./");
    } catch (error) {
      setMessage(errorText(error));
      setBusy(false);
    }
  }

  const [step, setStep] = useState<"login" | "code" | "password">("login");
  const [email, setEmail] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const username = step === "login" ? String(fields.get("email")).trim() : email;
    const password = String(fields.get("password"));
    if ((process.env.NODE_ENV === "development") && step === "login" && username === "000" && password === "000") {
      onTestSignIn();
      return;
    }
    setBusy(true);
    setMessage("");
    setEmail(username);
    try {
      const result = step === "login"
        ? await signIn({ username, password, options: { authFlowType: "USER_SRP_AUTH" } })
        : await confirmSignIn({ challengeResponse: String(fields.get("challenge")) });
      if (result.isSignedIn && await accessToken()) {
        sessionStorage.removeItem(tokenKey);
        sessionStorage.removeItem("clf-note:test-session");
        sessionStorage.setItem(accountKey, username);
        location.replace("./");
        return;
      }
      switch (result.nextStep.signInStep) {
        case "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED":
          setStep("password");
          break;
        case "CONFIRM_SIGN_IN_WITH_SMS_CODE":
        case "CONFIRM_SIGN_IN_WITH_EMAIL_CODE":
        case "CONFIRM_SIGN_IN_WITH_TOTP_CODE":
          setStep("code");
          break;
        case "CONFIRM_SIGN_UP":
          location.assign("?view=signup&confirm=1");
          break;
        case "RESET_PASSWORD":
          location.assign("?view=password-reset");
          break;
        default:
          setMessage("추가 인증 설정이 필요해요. 관리자에게 문의해 주세요.");
      }
    } catch (error) {
      setMessage(error instanceof Error && ["NotAuthorizedException", "UserNotFoundException"].includes(error.name)
        ? "이메일과 비밀번호를 확인해 주세요." : errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <header className="login-header">
          <h1 id="login-title">CLF Note</h1>
          <p>AWS CLF 학습 Q&amp;A 기록</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit}>
          {step === "login" ? <div className="login-fields">
            <input
              aria-label="이메일"
              type={(process.env.NODE_ENV === "development") ? "text" : "email"}
              inputMode="email"
              name="email"
              autoComplete="username"
              placeholder="이메일"
              required
            />
            <input
              aria-label="비밀번호"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="비밀번호"
              required
            />
          </div> : <div className="login-fields">
            <input key={step} name="challenge" required type={step === "code" ? "text" : "password"}
              autoComplete={step === "code" ? "one-time-code" : "new-password"}
              placeholder={step === "code" ? "인증 코드" : "새 비밀번호"} />
          </div>}
          <button className="login-submit" disabled={busy} type="submit">{busy ? "확인 중…" : "로그인"}</button>
        </form>

        <div className="login-actions">
          <a href="?view=signup">회원가입</a>
          <a href="?view=password-reset">비밀번호 찾기</a>
        </div>

        {(process.env.NODE_ENV === "development") && step === "login" && <details>
          <summary>API 토큰으로 연결</summary>
          <form className="login-form" onSubmit={connect}>
            <div className="login-fields">
              <input type="password" name="token" autoComplete="off" placeholder="Cognito Access Token" aria-label="Bearer 토큰" required />
            </div>
            <button className="login-submit" disabled={busy}>{busy ? "확인 중…" : "연결"}</button>
          </form>
        </details>}
        <p className="login-status" role="status">{message}</p>
      </section>
    </main>
  );
}
