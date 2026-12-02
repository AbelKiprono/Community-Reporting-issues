export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse bg-ink-200 rounded-md ${className}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-ink-200 p-5 flex flex-col md:flex-row gap-5">
      <Skeleton className="w-full md:w-44 h-32 rounded-xl shrink-0" />
      <div className="flex-1 space-y-3">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export function SkeletonTableRow() {
  return (
    <tr className="border-b border-ink-100">
      <td className="px-4 py-3"><Skeleton className="h-4 w-4" /></td>
      <td className="px-4 py-3 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
      </td>
      <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
      <td className="px-4 py-3"><Skeleton className="h-8 w-8 rounded-full" /></td>
      <td className="px-4 py-3"><Skeleton className="h-6 w-20 rounded-md" /></td>
      <td className="px-4 py-3"><Skeleton className="h-8 w-16 rounded-md ml-auto" /></td>
    </tr>
  );
}