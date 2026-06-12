import { UploadButton } from "@/components/upload-button";

/**
 * Library page (main landing page after login)
 *
 * Will display all of the user's uploaded books.
 */
export default function LibraryPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Library</h1>
        <UploadButton />
      </div>
      <p className="text-sm text-foreground/60">Your books will appear here.</p>
    </div>
  );
}
