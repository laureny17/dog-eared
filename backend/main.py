import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import epub

load_dotenv()

app = FastAPI(title="dog-eared API")

# Allow the Next.js dev server to call this API.
# In production, replace with the deployed frontend URL.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(epub.router)


@app.get("/health")
def health():
    return {"status": "ok"}
