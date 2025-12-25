import { User } from "../types";

const AUTH_ENDPOINT = "https://thazh-passport.lovable.app/consent";
const TOKEN_ENDPOINT = "https://pzrescrezgclrifhaayw.supabase.co/functions/v1/oauth-token";
const USERINFO_ENDPOINT = "https://pzrescrezgclrifhaayw.supabase.co/functions/v1/oauth-userinfo";

export const initiateLogin = (clientId: string, redirectUri: string) => {
  if (!clientId) {
    alert("Please configure Client ID in Settings first.");
    return;
  }
  const state = Math.random().toString(36).substring(7);
  localStorage.setItem('auth_state', state);
  
  const url = `${AUTH_ENDPOINT}?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid profile email&state=${state}`;
  window.location.href = url;
};

export const exchangeCodeForToken = async (
  code: string, 
  clientId: string, 
  clientSecret: string, 
  redirectUri: string
): Promise<{ access_token: string; refresh_token: string }> => {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Token exchange failed: ${errorText}`);
  }

  return response.json();
};

export const fetchUserInfo = async (accessToken: string): Promise<User> => {
  const response = await fetch(USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch user info');
  }

  return response.json();
};