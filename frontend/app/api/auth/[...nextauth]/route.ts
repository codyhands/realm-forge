import NextAuth from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"

// NextAuth v4 configuration — handles login sessions in the browser
const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email:    { label: "Email",    type: "email"    },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        try {
          // Call our FastAPI backend to validate credentials
          const response = await fetch(
            `${process.env.NEXTAUTH_URL?.replace(":3000", ":8000") ?? "http://localhost:8000"}/auth/login`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: credentials.email,
                password: credentials.password,
              }),
            }
          )

          if (!response.ok) return null

          const data = await response.json()
          // Return user object — stored in the session JWT
          return {
            id: data.user_id,
            email: credentials.email,
            accessToken: data.access_token,
          }
        } catch {
          return null
        }
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, user }) {
      // Store backend access token in the NextAuth JWT
      if (user) token.accessToken = user.accessToken
      return token
    },
    async session({ session, token }) {
      // Make access token available to client components
      session.user.accessToken = token.accessToken
      return session
    },
  },
  pages: {
    signIn: "/auth/login",  // Redirect here when not authenticated
  },
  secret: process.env.NEXTAUTH_SECRET,
})

export { handler as GET, handler as POST }