import type { ReactNode } from 'react'
import { Brand } from './Brand'
import { ThemeToggle } from './ui/ThemeToggle'

export function AuthShell({ children }: { children: ReactNode }) {
    return (
        <div className="auth-shell min-h-screen bg-background">
            <header className="flex h-16 items-center justify-between border-b bg-background px-5 sm:px-9">
                <Brand />
                <ThemeToggle />
            </header>
            <main className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-[1550px] items-center gap-8 px-5 py-8 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                <div className="relative isolate hidden self-stretch overflow-hidden rounded-lg bg-[#22291e] lg:block">
                    <img src="/editorial/workout-studio-mobile.webp" alt="" className="h-full min-h-[550px] w-full object-cover object-[60%_50%]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#172015] via-transparent to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-10 text-[#f6f5f0]">
                        <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#ff9a71]">BurnVision / Your training, in focus</p>
                        <h2 className="font-heading text-7xl font-bold uppercase leading-[0.94] tracking-[-0.025em]">Put your effort<br />in focus.</h2>
                        <p className="mt-5 max-w-xs text-sm leading-relaxed text-[#d5dbcd]">Move with feedback. Understand your effort. Build on every session.</p>
                    </div>
                </div>
                <div className="mx-auto w-full max-w-[480px] rounded-lg border bg-card p-6 sm:p-9">
                    {children}
                </div>
            </main>
        </div>
    )
}
