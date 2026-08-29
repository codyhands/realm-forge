"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AUTH_TOKEN_KEY } from "@/lib/api"

export function useAuthGuard() {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY)

    if (!token) {
      router.replace("/auth/login")
      return
    }

    setReady(true)
  }, [router])

  return ready
}
