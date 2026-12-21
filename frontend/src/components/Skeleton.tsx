function SkeletonBlock({ className }: { className: string }) {
  return <div className={`bg-line/70 rounded animate-pulse ${className}`} />
}

export function TableSkeleton({ rows = 6, cols }: { rows?: number; cols: number }) {
  return (
    <div>
      <div className="px-5 py-3.5 flex gap-6 border-b border-line">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonBlock key={i} className="h-2.5 w-16" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-5 py-4 flex gap-6 border-b border-line/60 last:border-0">
          {Array.from({ length: cols }).map((_, j) => (
            <SkeletonBlock key={j} className={`h-3 ${j === 0 ? 'w-28' : j === cols - 1 ? 'w-12' : 'w-20'}`} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function StatusCardSkeleton() {
  return (
    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col gap-3 min-h-[168px]">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-3 w-24" />
        <SkeletonBlock className="h-5 w-16 rounded-full" />
      </div>
      <SkeletonBlock className="h-3 w-32 mt-1" />
      <SkeletonBlock className="h-3 w-40" />
      <div className="mt-auto pt-3 border-t border-line flex items-center justify-between">
        <SkeletonBlock className="h-3 w-20" />
        <SkeletonBlock className="h-3 w-12" />
      </div>
    </div>
  )
}

export function StatCardSkeleton() {
  return (
    <div className="bg-surface border border-line rounded-xl p-4 flex flex-col gap-4 min-h-[118px]">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-3 w-14" />
        <SkeletonBlock className="h-8 w-8 rounded-lg" />
      </div>
      <SkeletonBlock className="h-6 w-12" />
    </div>
  )
}
