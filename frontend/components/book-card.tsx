import Link from "next/link";
import type { Database } from "@/types/supabase";

type Book = Database["public"]["Tables"]["books"]["Row"] & {
  coverUrl: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  unread: "Unread",
  reading: "Reading",
  completed: "Completed",
  abandoned: "Abandoned",
};

/** Displays a single book in the library grid with cover, title, author, and status. */
export function BookCard({ book }: { book: Book }) {
  return (
    <Link href={`/book/${book.id}`} className="group flex flex-col gap-2">
      {/* Cover */}
      <div className="aspect-[2/3] w-full bg-foreground/5 rounded overflow-hidden border border-foreground/10">
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={`Cover of ${book.title}`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-xs text-foreground/30 text-center px-2">
              {book.title}
            </span>
          </div>
        )}
      </div>

      {/* Metadata */}
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium leading-tight line-clamp-2 group-hover:underline">
          {book.title}
        </p>
        <p className="text-xs text-foreground/60 line-clamp-1">{book.author}</p>
        <p className="text-xs text-foreground/40">{STATUS_LABELS[book.status] ?? book.status}</p>
      </div>
    </Link>
  );
}
