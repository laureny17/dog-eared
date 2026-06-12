"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Button that opens a file picker and uploads the selected EPUB to the
 * FastAPI backend. On success, refreshes the page so the new book appears
 * in the library without a full navigation.
 */
export function UploadButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);

    // Get the user's JWT so the backend can verify who is uploading
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    const jwt = session?.access_token;

    if (!jwt) {
      setError("Not authenticated. Please log in again.");
      setIsUploading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);

      // browser sets content-type w/ the correct multipart boundary when you pass FormData directly
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/epub/upload`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${jwt}` },
          body: formData,
        }
      );

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Upload failed (${res.status})`);
      }

      // Refresh the server component so the new book appears
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
      // Reset the input so the same file can be re-uploaded if needed
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".epub"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
        className="px-4 py-2 text-sm border border-foreground/20 rounded hover:bg-foreground/5 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isUploading ? "Uploading…" : "Upload EPUB"}
      </button>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
