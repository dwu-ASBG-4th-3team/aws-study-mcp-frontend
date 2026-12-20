import { accountKey, endSession } from "../api/cognito";
import { tokenKey } from "../api/client";
import LiveAsk from "../features/ask/LiveAsk";
import LiveRecords from "../features/records/LiveRecords";
import LiveDashboard from "../features/dashboard/LiveDashboard";
import { useState } from "react";
import LoginPage from "../features/auth/LoginPage";
import PasswordResetPage from "../features/auth/PasswordResetPage";
import SignupPage from "../features/auth/SignupPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import RecordsPage from "../features/records/RecordsPage";
import AskPage from "../features/ask/AskPage";
import SettingsPage from "../features/settings/SettingsPage";
import { sampleAnalysis } from "../features/dashboard/sampleAnalysis";

export default function App() {
  const [testSignedIn, setTestSignedIn] = useState(
    () => (process.env.NODE_ENV === "development") && sessionStorage.getItem("clf-note:test-session") === "active",
  );
  const searchParams = new URLSearchParams(window.location.search);
  const view = searchParams.get("view");

  function signInForTesting() {
    if ((process.env.NODE_ENV === "development")) {
      sessionStorage.setItem("clf-note:test-session", "active");
      setTestSignedIn(true);
    }
  }

  const connected = Boolean(sessionStorage.getItem(accountKey) || sessionStorage.getItem(tokenKey));
  if (!connected && view === "signup") {
    return <SignupPage />;
  }

  if (!connected && view === "password-reset") {
    return <PasswordResetPage />;
  }

  if (connected || testSignedIn) {
    if (view === "settings") {
      return <SettingsPage onSignOut={async () => {
        sessionStorage.removeItem(tokenKey);
        sessionStorage.removeItem("clf-note:test-session");
        try {
          if (sessionStorage.getItem(accountKey)) await endSession();
        } finally {
          window.location.replace("./");
        }
      }} />;
    }

    if (view === "ask") {
      return connected ? <LiveAsk /> : <AskPage />;
    }

    if (view === "records" || view === "record") {
      if (connected) return <LiveRecords id={view === "record" ? searchParams.get("id") : null} />;
      return <RecordsPage recordId={view === "record" ? searchParams.get("id") ?? "iam-role-policy" : null} />;
    }

    if (connected) return <LiveDashboard />;
    const showSample = (process.env.NODE_ENV === "development") && searchParams.get("preview") === "sample";
    return <DashboardPage analysis={showSample ? sampleAnalysis : null} isSample={showSample} />;
  }

  return <LoginPage onTestSignIn={signInForTesting} />;
}
