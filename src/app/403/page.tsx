import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-2xl font-semibold">Forbidden</h1>
      <p className="text-muted-foreground">You do not have permission to view this page.</p>
      <Link href="/" className="text-sm text-primary underline">
        Go back to the dashboard
      </Link>
    </div>
  );
}
