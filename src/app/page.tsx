"use client";

import dynamic from "next/dynamic";

// The signed-in workspace depends on this tab's Cognito session and URL.
const Workspace = dynamic(() => import("./App"), {
  ssr: false,
  loading: () => <main className="login-page" role="status">CLF Note를 불러오는 중이에요.</main>,
});

export default function Page() {
  return <Workspace />;
}
