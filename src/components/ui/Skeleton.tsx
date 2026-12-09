interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-[var(--surface-secondary)] ${className}`}
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="surface-card p-4 sm:p-5 space-y-3.5" aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton className="h-4 w-1/2" />
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-8 w-20 rounded-lg" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="surface-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2.5 flex-1">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-6 w-44 rounded-full" />
          </div>
          <Skeleton className="h-9.5 w-32 rounded-lg" />
        </div>
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="surface-card p-5 space-y-3">
          <Skeleton className="h-5 w-24" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-18 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </div>
        <div className="surface-card p-5 space-y-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationListSkeleton() {
  return (
    <div className="surface-card overflow-hidden divide-y divide-[var(--border)]" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="p-4 sm:p-5 flex items-start gap-3">
          <Skeleton className="h-8.5 w-8.5 rounded-lg shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-9.5 w-40 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}
