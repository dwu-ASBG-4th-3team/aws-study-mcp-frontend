import { signUp, confirmSignUp, resendSignUpCode } from "@aws-amplify/auth";
import { errorText } from "../../api/client";
import { useState, type FormEvent } from "react";
import "./LoginPage.css";

export default function SignupPage() {
  const [shortPassword, setShortPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [passwordMismatch, setPasswordMismatch] = useState(false);

  const [confirming, setConfirming] = useState(new URLSearchParams(location.search).has("confirm"));
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const username = email.trim();
    const password = String(fields.get("password"));
    const resend = (event.nativeEvent as SubmitEvent).submitter?.id === "resend";
    if (!confirming && password !== fields.get("passwordConfirmation")) {
      setPasswordMismatch(true);
      setMessage("비밀번호가 일치하지 않아요.");
      return;
    }
    setBusy(true);
    try {
      if (resend) {
        await resendSignUpCode({ username });
        setMessage("인증 코드를 다시 보냈어요.");
        return;
      }
      if (confirming) {
        await confirmSignUp({ username, confirmationCode: String(fields.get("code")).trim() });
      } else {
        const result = await signUp({ username, password, options: { userAttributes: { email: username } } });
        if (!result.isSignUpComplete) {
          setConfirming(true);
          setMessage("이메일로 받은 인증 코드를 입력해 주세요.");
          return;
        }
      }
      location.replace("./");
    } catch (error) {
      const reason = errorText(error);
      setMessage(/SignUp is not permitted for this user pool/i.test(reason)
        ? "현재 직접 회원가입이 제한되어 있어요. 관리자에게 계정 생성을 요청해 주세요."
        : reason);
    } finally {
      setBusy(false);
    }
  }

  function clearFeedback() {
    setPasswordMismatch(false);
    setMessage("");
  }

  return (
    <main className="login-page signup-page">
      <section className="login-panel" aria-labelledby="signup-title">
        <header className="login-header">
          <h1 id="signup-title">회원가입</h1>
          <p>AWS CLF 학습 Q&amp;A 기록을 시작해요</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit} onInput={clearFeedback}>
          <div className="login-fields">
            <input
              aria-label="이메일"
              type="email"
              name="email" value={email} onChange={event => setEmail(event.target.value)} disabled={busy}
              autoComplete="username"
              placeholder="이메일"
              required
            />
            {confirming ? <input required autoComplete="one-time-code" name="code" placeholder="이메일 인증 코드" /> : <>
            <div>
              <input
                aria-label="비밀번호"
                aria-describedby={shortPassword ? "signup-password-hint" : undefined}
                onChange={({ target }) => setShortPassword(target.value.length > 0 && target.value.length < 8)}
                type="password"
                name="password"
                autoComplete="new-password"
                placeholder="비밀번호"
                minLength={8}
                required
              />
              {shortPassword && (
                <p id="signup-password-hint" className="signup-password-hint">
                  8자 이상으로 입력해 주세요
                </p>
              )}
            </div>
            <input
              aria-label="비밀번호 확인"
              aria-invalid={passwordMismatch || undefined}
              aria-describedby={passwordMismatch ? "signup-status" : undefined}
              type="password"
              name="passwordConfirmation"
              autoComplete="new-password"
              placeholder="비밀번호 확인"
              required
            />
            </>}
          </div>
          <button className="login-submit" type="submit" disabled={busy}>{confirming ? "인증 완료" : "가입하기"}</button>
          {confirming && <button id="resend" type="submit" formNoValidate disabled={busy || !email.trim()}>인증 코드 다시 받기</button>}
          <p id="signup-status" className="login-status" role="status">
            {message}
          </p>
        </form>

        <p className="signup-return">이미 계정이 있나요? <a href="./">로그인</a></p>
      </section>
    </main>
  );
}
