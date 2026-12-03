"""Vercel serverless entrypoint: exposes the Flask WSGI app."""
from app.wsgi import app  # noqa: F401
