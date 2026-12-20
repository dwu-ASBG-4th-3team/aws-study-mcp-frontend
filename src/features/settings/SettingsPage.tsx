import { accountKey } from "../../api/cognito";
import { tokenKey } from "../../api/client";
import { useState } from "react";
import Layout from "../../components/Layout";
import "./SettingsPage.css";

const configuredMcpUrl = process.env.NEXT_PUBLIC_MCP_URL?.trim();
const mcpUrl = configuredMcpUrl || new URL("/mcp", window.location.origin).href;

export default function SettingsPage({ onSignOut }: { onSignOut: () => void }) {
  const connected = Boolean(sessionStorage.getItem(tokenKey));
  const [copyMessage, setCopyMessage] = useState("");
  async function copyMcpUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopyMessage("MCP 주소를 복사했어요.");
    } catch {
      setCopyMessage("복사할 수 없어요. 표시된 주소를 직접 복사해 주세요.");
    }
  }

  return (
    <Layout page="settings">
      <main className="settings-content">
        <h1>설정</h1>

        <section className="settings-section" aria-labelledby="account-title">
          <h2 id="account-title">계정</h2>
          <div className="settings-row settings-account">
            <dl>
              <dt>{connected ? "연결 방식" : "이메일"}</dt>
              <dd>{connected ? "API 토큰" : sessionStorage.getItem(accountKey) ?? "000"}</dd>
            </dl>
            <button type="button" onClick={onSignOut}>로그아웃</button>
          </div>
        </section>

        <section id="mcp-connection" className="settings-section" aria-labelledby="mcp-title">
          <h2 id="mcp-title">MCP 연결</h2>
          <p className="settings-description">
            {configuredMcpUrl
              ? "Claude, Cursor 등 MCP 클라이언트에 이 주소를 등록하세요"
              : "Claude, Cursor 등 MCP 클라이언트에 등록할 주소 예시예요"}
          </p>
          <div className="settings-address">
            <span>{mcpUrl}</span>
            <button type="button" onClick={copyMcpUrl}>복사</button>
          </div>
          <p className="settings-status" role="status">{copyMessage}</p>
        </section>
      </main>
    </Layout>
  );
}
