"""
finfin API: a stateless forwarder.

It keeps nothing between requests (no database, no cache) and never logs
request or response bodies, because they hold the user's numbers. Its jobs are
to keep the AI key out of the browser and to check the AI's answer.
"""
import os

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import load_env
from .llm import LLM, GroqLLM, LLMError
from .schemas import RecapRequest, RecapResponse
from .service import Rejected, generate

load_env()

MAX_BODY_BYTES = 16 * 1024

app = FastAPI(title="finfin api", docs_url=None, redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()],
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def limit_body(request: Request, call_next):
    # Protects the free AI quota from oversized requests.
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "Request too large"}, status_code=413)
    return await call_next(request)


def get_llm() -> LLM:
    return GroqLLM()


@app.get("/health")
async def health():
    return {"ok": True}


@app.post("/recap", response_model=RecapResponse)
async def recap(req: RecapRequest, llm: LLM = Depends(get_llm)):
    try:
        return await generate(req, llm)
    except (LLMError, Rejected):
        # No detail about why: the app falls back to its own template recap.
        return JSONResponse({"detail": "AI summary unavailable"}, status_code=502)
