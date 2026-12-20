import { Amplify, sessionStorage as tabStorage } from "@aws-amplify/core";
import { fetchAuthSession, signOut } from "@aws-amplify/auth";
import { cognitoUserPoolsTokenProvider as provider } from "@aws-amplify/auth/cognito";

const Auth = {
  Cognito: {
    userPoolId: "ap-northeast-2_7ivw5PWWi",
    userPoolClientId: "hct0gqruv75sfqkmv09shqfj0",
  },
};
provider.setAuthConfig(Auth);
provider.setKeyValueStorage(tabStorage);
Amplify.configure({ Auth }, { Auth: { tokenProvider: provider } });

export const accountKey = "clf-note:cognito-account";

export async function accessToken() {
  const session = await fetchAuthSession();
  return session.tokens?.accessToken.toString();
}

export async function endSession() {
  sessionStorage.removeItem(accountKey);
  try {
    await signOut();
  } finally {
    await provider.tokenOrchestrator.clearTokens();
  }
}
