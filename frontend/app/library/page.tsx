import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { UploadButton } from "@/components/upload-button";
import { BookCard } from "@/components/book-card";
import type { Database } from "@/types/supabase";

type Book = Database["public"]["Tables"]["books"]["Row"];

/**
 * Fetch all books for the authenticated user and resolve cover storage paths
 * into short-lived signed URLs so they can be rendered as <img> tags.
 */
async function getBooks() {
  const supabase = await createClient();

  const { data: books, error } = await supabase
    .from("books")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !books) return [];

  return Promise.all(
    books.map(async (book: Book) => {
      if (!book.cover_storage_url) return { ...book, coverUrl: null };
      const { data } = await supabase.storage
        .from("covers")
        .createSignedUrl(book.cover_storage_url, 3600);
      return { ...book, coverUrl: data?.signedUrl ?? null };
    })
  );
}

/**
 * The async part of the library page; wrapped in Suspense so the page
 * shell renders immediately while books are being fetched.
 */
async function BookGrid() {
  const books = await getBooks();

  if (books.length === 0) {
    return (
      <p className="text-sm text-foreground/60">
        No books yet. Upload an EPUB to get started.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
      {books.map((book) => (
        <BookCard key={book.id} book={book} />
      ))}
    </div>
  );
}

/**
 * Library page (main landing page after login)
 * The header and upload button render immediately; the book grid streams in.
 */
export default function LibraryPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Library</h1>
        <UploadButton />
      </div>
      <Suspense
        fallback={
          <p className="text-sm text-foreground/60">Loading books…</p>
        }
      >
        <BookGrid />
      </Suspense>
    </div>
  );
}
