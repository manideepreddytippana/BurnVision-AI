import { Link } from 'react-router-dom'
import { Activity } from 'lucide-react'
import { cn } from '../lib/utils'

export function Brand({ className }: { className?: string }) {
    return (
        <Link to="/" className={cn('inline-flex w-fit items-center gap-2.5 text-[21px] font-bold tracking-[-0.065em]', className)}>
            <span className="grid h-8 w-8 shrink-0 place-items-center text-primary" aria-hidden="true"><Activity size={29} strokeWidth={2.45} /></span>
            BurnVision
        </Link>
    )
}
