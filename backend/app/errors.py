"""API error type and handlers.

Every error response uses the ``ErrorResponse`` shape:
``{"error": {"code": ..., "message": ..., "details": [...]}}``.
"""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ErrorBody, ErrorDetail, ErrorResponse


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str, details: list[ErrorDetail] | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []


def _response(status_code: int, body: ErrorBody) -> JSONResponse:
    return JSONResponse(status_code=status_code, content=ErrorResponse(error=body).model_dump(mode="json"))


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def handle_api_error(_request: Request, exc: ApiError) -> JSONResponse:
        return _response(exc.status_code, ErrorBody(code=exc.code, message=exc.message, details=exc.details))

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            ErrorDetail(
                code=str(err.get("type", "invalid")),
                message=str(err.get("msg", "Invalid value")),
                location=[part for part in err.get("loc", ()) if isinstance(part, (str, int))],
            )
            for err in exc.errors()
        ]
        return _response(
            422, ErrorBody(code="request_validation_failed", message="The request body is invalid.", details=details)
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return _response(exc.status_code, ErrorBody(code=f"http_{exc.status_code}", message=str(exc.detail)))
