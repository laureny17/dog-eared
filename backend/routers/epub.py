"""
EPUB upload and processing router.

Handles receiving an EPUB file from the frontend, extracting metadata and
cover image using ebooklib, storing both files in Supabase Storage, and
writing the book record to the database.
"""

import os
import tempfile
import uuid

import ebooklib
from bs4 import BeautifulSoup
from ebooklib import epub
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from supabase import Client, create_client

router = APIRouter(prefix="/epub", tags=["epub"])
security = HTTPBearer()


def _get_supabase() -> Client:
    """Create a Supabase client with the service role key for admin operations."""
    return create_client(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_SERVICE_ROLE_KEY"],
    )


async def _require_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    """
    Verify the Supabase JWT sent in the Authorization header and return the
    user's ID. Raises HTTP 401 if the token is missing, invalid, or expired.
    """
    try:
        response = _get_supabase().auth.get_user(credentials.credentials)
        if not response.user:
            raise HTTPException(status_code=401, detail="Invalid token")
        return response.user.id
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


class UploadResponse(BaseModel):
    """Returned after a successful EPUB upload and processing."""
    book_id: int
    title: str
    author: str


@router.post("/upload", response_model=UploadResponse)
async def upload_epub(
    file: UploadFile = File(...),
    user_id: str = Depends(_require_user_id),
):
    """
    Accept an EPUB file upload from an authenticated user.

    Steps:
    1. Parse the EPUB with ebooklib to extract title, author, word count, and cover image.
    2. Upload the EPUB file to the `epubs` Supabase Storage bucket.
    3. Upload the cover image (if found) to the `covers` bucket.
    4. Insert a row into the `books` table with all extracted metadata.

    Returns the new book's ID, title, and author.
    """
    if not file.filename or not file.filename.lower().endswith(".epub"):
        raise HTTPException(status_code=400, detail="File must be an EPUB (.epub)")

    content = await file.read()
    supabase = _get_supabase()

    # Parse EPUB
    # ebooklib requires a real file path, so we write to a temp file and clean it up after parsing.
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".epub", delete=False) as tmp:
            tmp.write(content)
            tmp_path = tmp.name
        book = epub.read_epub(tmp_path)
    except Exception:
        raise HTTPException(status_code=422, detail="Could not parse EPUB file")
    finally:
        if tmp_path:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

    # Extract metadata
    title_meta = book.get_metadata("DC", "title")
    title = title_meta[0][0] if title_meta else file.filename.removesuffix(".epub")

    author_meta = book.get_metadata("DC", "creator")
    author = author_meta[0][0] if author_meta else "Unknown Author"

    # Count words by stripping HTML tags from every spine document
    word_count = 0
    for item in book.get_items_of_type(ebooklib.ITEM_DOCUMENT):
        soup = BeautifulSoup(item.get_content(), "html.parser")
        word_count += len(soup.get_text().split())

    # Extract cover image
    # Try the dedicated cover item type first, then fall back to any image
    # named "cover" in the manifest (common in older EPUBs).
    cover_bytes = None
    cover_ext = "jpg"

    for item in book.get_items_of_type(ebooklib.ITEM_COVER):
        cover_bytes = item.get_content()
        ext = item.media_type.split("/")[-1]
        cover_ext = "jpg" if ext == "jpeg" else ext
        break

    if not cover_bytes:
        for item in book.get_items():
            if "cover" in item.get_name().lower() and item.media_type.startswith("image/"):
                cover_bytes = item.get_content()
                ext = item.media_type.split("/")[-1]
                cover_ext = "jpg" if ext == "jpeg" else ext
                break

    # Upload to Supabase Storage
    # Use a UUID so multiple uploads of the same book don't collide.
    file_id = str(uuid.uuid4())
    epub_path = f"{user_id}/{file_id}.epub"

    try:
        supabase.storage.from_("epubs").upload(
            epub_path, content, {"content-type": "application/epub+zip"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload EPUB to storage: {e}")

    # Store the storage path, not a public URL. The frontend generates signed
    # URLs on demand via the authenticated Supabase client. Buckets are private.
    epub_storage_url = epub_path

    cover_storage_url = None
    if cover_bytes:
        cover_path = f"{user_id}/{file_id}_cover.{cover_ext}"
        try:
            supabase.storage.from_("covers").upload(
                cover_path, cover_bytes, {"content-type": f"image/{cover_ext}"}
            )
            cover_storage_url = cover_path
        except Exception:
            # Missing cover is not fatal; the book is still usable without it
            cover_storage_url = None

    # Insert book row in the db
    try:
        result = (
            supabase.table("books")
            .insert({
                "user_id": user_id,
                "title": title,
                "author": author,
                "word_count": word_count,
                "epub_storage_url": epub_storage_url,
                "cover_storage_url": cover_storage_url,
                "status": "unread",
            })
            .execute()
        )
        book_id: int = result.data[0]["id"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save book metadata: {e}")

    return UploadResponse(book_id=book_id, title=title, author=author)
