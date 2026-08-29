"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BookOpen,
  FolderOpen,
  Image,
  Map,
  MessageSquare,
  Settings,
  Timeline,
  Users,
} from "lucide-react"

const navItems = [
  { href: "/", label: "Dashboard", icon: BookOpen },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/bible", label: "Story Bible", icon: BookOpen },
  { href: "/images", label: "Images", icon: Image },
  { href: "/maps", label: "Maps", icon: Map },
  { href: "/timeline", label: "Timeline", icon: Timeline },
  { href: "/chat", label: "AI Chat", icon: MessageSquare },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function AppShell({
  title,
  description,
  children,
}: {
  title?: string
  description?: string
  children: ReactNode
}) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 border-r border-border bg-card md:block">
          <div className="border-b border-border p-6">
            <Link
              href="/"
              className="font-[family-name:var(--font-display)] text-xl font-bold"
            >
              Realm Forge
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              AI Writing Studio
            </p>
          </div>

          <nav className="space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          {(title || description) && (
  <header className="border-b border-border px-5 py-5 md:px-8">
    {title && (
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
        {title}
      </h1>
    )}

    {description && (
      <p className="mt-1 text-sm text-muted-foreground">
        {description}
      </p>
    )}
  </header>
)}

          <div className="p-5 md:p-8">{children}</div>
        </main>
      </div>
    </div>
  )
}
