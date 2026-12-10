"""Shared HTTP error schemas and FastAPI exception handlers."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.logging import get_logger

logger = get_logger("blindspot.errors")


class ErrorResponse(BaseModel):
    """Standardized API error payload."""

    detail: str
    code: str
    status: int


def register_exception_handlers(app: FastAPI) -> None:
    """Attach consistent JSON error handlers to the FastAPI application."""

    @app.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed"
        payload = ErrorResponse(
            detail=detail,
            code=f"http_{exc.status_code}",
            status=exc.status_code,
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else {}
        msg = str(first.get("msg", "Invalid request parameters"))
        payload = ErrorResponse(
            detail=msg,
            code="validation_error",
            status=422,
        )
        return JSONResponse(status_code=422, content=payload.model_dump())

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, _exc: Exception
    ) -> JSONResponse:
        logger.error("Unhandled server error on path=%s", request.url.path)
        payload = ErrorResponse(
            detail="An unexpected internal error occurred.",
            code="internal_error",
            status=500,
        )
        return JSONResponse(status_code=500, content=payload.model_dump())
