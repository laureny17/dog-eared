# API documentation

FastAPI backend! Handles EPUB processing and AI replies (everything else goes directly from the frontend to Supabase).

**Base URL (dev):** `http://localhost:8000`
**Run with:** `uvicorn main:app --reload` from the `backend/` directory

All endpoints except `/health` require the Supabase session token, obtained from the frontend Supabase client via `supabase.auth.getSession()`.

---

## Health

### `GET /health`

Liveness check. No auth required.

**Response `200`**

```json
{ "status": "ok" }
```

---

## EPUB

### `POST /epub/upload`

Upload an EPUB file. The backend extracts metadata (title, author, word count) and cover image using `ebooklib`, stores both files in Supabase Storage, and inserts a row into the `books` table.

**Auth:** Required

**Request:** `multipart/form-data`

| Field    | Type | Description                  |
| -------- | ---- | ---------------------------- |
| `file` | File | The `.epub` file to upload |

**Response `200`**

```json
{
  "book_id": 42,
  "title": "The Great Gatsby",
  "author": "F. Scott Fitzgerald"
}
```

**Errors**

| Status  | Reason                                   |
| ------- | ---------------------------------------- |
| `400` | File is not a `.epub`                  |
| `401` | Missing, invalid, or expired JWT         |
| `422` | EPUB file could not be parsed            |
| `500` | Storage upload or database insert failed |

**Storage buckets used**

- `epubs` — stores the raw EPUB file at `{user_id}/{uuid}.epub`
- `covers` — stores the extracted cover image at `{user_id}/{uuid}_cover.{ext}`

Both buckets are **private**, and the values stored in `epub_storage_url` and `cover_storage_url` are storage paths, not public URLs. The frontend generates short-lived signed URLs on demand using the authenticated Supabase client (`supabase.storage.from(bucket).createSignedUrl(path, expiry)`).

There are RLS policies on the buckets so that users can only access their own files. The following have been added:

```sql
-- Users can upload to their own folder
CREATE POLICY "owner upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('epubs', 'covers') AND auth.uid()::text = (storage.foldername(name))[1]);

-- Users can read from their own folder
CREATE POLICY "owner read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id IN ('epubs', 'covers') AND auth.uid()::text = (storage.foldername(name))[1]);
```

Note that a missing cover is non-fatal; the book is created without one.
