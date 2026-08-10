import axios from "axios";

const API_BASE_URL = "http://localhost:5000/api";
const TOKEN_EXPIRY_MS = (15 * 60 - 5) * 1000; // 14 minutes 55 seconds (15 min - 5 sec)

const apiInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let timerId = null;

export function saveAccessToken(token) {
  if (!token) {
    clearAccessToken();
    return;
  }
  const expiresAt = Date.now() + TOKEN_EXPIRY_MS;
  localStorage.setItem("accessToken", token);
  localStorage.setItem("tokenExpiresAt", expiresAt.toString());

  if (timerId) clearTimeout(timerId);
  timerId = setTimeout(() => {
    localStorage.setItem("accessToken", "");
  }, TOKEN_EXPIRY_MS);
}

export function clearAccessToken() {
  localStorage.setItem("accessToken", "");
  localStorage.removeItem("tokenExpiresAt");
  localStorage.removeItem("userInfo");
  if (timerId) {
    clearTimeout(timerId);
    timerId = null;
  }
}

export function getAccessToken() {
  const token = localStorage.getItem("accessToken");
  const expiresAtStr = localStorage.getItem("tokenExpiresAt");

  if (expiresAtStr && Date.now() >= Number(expiresAtStr)) {
    localStorage.setItem("accessToken", "");
    return "";
  }

  return token || "";
}

let refreshPromise = null;

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await apiInstance.post("/auth/refresh");
        const data = response.data || {};

        if (!data.accessToken) {
          clearAccessToken();
          throw new Error("Session expired. Please login again.");
        }

        saveAccessToken(data.accessToken);
        return data.accessToken;
      } catch (err) {
        clearAccessToken();
        const errorMessage =
          err.response?.data?.message || err.message || "Session expired. Please login again.";
        throw new Error(errorMessage);
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export async function apiFetch(endpoint, options = {}) {
  const isAuthEndpoint =
    endpoint.startsWith("/auth/login") ||
    endpoint.startsWith("/auth/register") ||
    endpoint.startsWith("/auth/refresh");

  const userInfo = localStorage.getItem("userInfo");

  if (!isAuthEndpoint && userInfo) {
    let token = getAccessToken();
    if (token === "") {
      // Token vanished/expired (accessToken is "") -> first refresh, then execute actual req
      try {
        token = await refreshAccessToken();
      } catch (err) {
        console.error("Auto refresh before request failed:", err);
      }
    }
  }

  const token = getAccessToken();

  const headers = {
    ...options.headers,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let requestData = options.data;
  if (!requestData && options.body) {
    try {
      requestData = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
    } catch {
      requestData = options.body;
    }
  }

  try {
    const response = await apiInstance({
      url: endpoint,
      method: options.method || "GET",
      data: requestData,
      headers,
    });

    return response.data;
  } catch (error) {
    const message =
      error.response?.data?.message ||
      error.message ||
      "An error occurred during request";
    throw new Error(message);
  }
}
