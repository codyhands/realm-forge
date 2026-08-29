import axios from "axios"

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export const AUTH_TOKEN_KEY = "realmforge_token"

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  timeout: 300000, // 5 minutes for AI generation
})

// Auto-attach JWT token to every request
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY)

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }

  return config
})

// Auto-redirect on expired token
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      typeof window !== "undefined" &&
      err.response?.status === 401
    ) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.location.href = "/auth/login"
    }

    return Promise.reject(err)
  }
)

export function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong."
): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail

    if (typeof detail === "string" && detail.length > 0) {
      return detail
    }

    const message = error.response?.data?.message

    if (typeof message === "string" && message.length > 0) {
      return message
    }

    if (error.message) {
      return error.message
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

export const authAPI = {
  register: (
    email: string,
    password: string,
    display_name: string
  ) =>
    api.post("/auth/register", {
      email,
      password,
      display_name,
    }),

  login: (email: string, password: string) =>
    api.post("/auth/login", {
      email,
      password,
    }),
}

export default api
