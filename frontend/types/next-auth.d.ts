import { DefaultSession } from "next-auth"

// Extends NextAuth's built-in types so TypeScript knows about our custom
// accessToken field. Without this, TypeScript rejects the assignment in
// route.ts below as an unknown property (real compiler error, verified).
declare module "next-auth" {
  interface Session {
    user: {
      accessToken?: string
    } & DefaultSession["user"]
  }
  interface User {
    accessToken?: string
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string
  }
}