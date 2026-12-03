from datetime import datetime, timezone, timedelta
from flask import Blueprint, jsonify, Response, request
from sqlalchemy import select, func

from app.extensions import db
from app.models.part import Part, PartStatus
from app.models.favorite import Favorite
from app.permissions import require_role

bp = Blueprint("admin_dashboard", __name__, url_prefix="/api/v1/admin")


@bp.get("/dashboard")
@require_role("admin")
def dashboard() -> tuple[Response, int]:
    # Учитываем timezone клиента
    tz_offset_min = int(request.args.get("tz", 0))
    now = datetime.now(timezone.utc)
    local_now = now - timedelta(minutes=tz_offset_min)
    today_start = local_now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(minutes=tz_offset_min)

    # Статистика товаров
    total = db.session.execute(
        select(func.count()).select_from(Part).where(Part.deleted_at.is_(None))
    ).scalar_one()

    active = db.session.execute(
        select(func.count()).select_from(Part).where(Part.deleted_at.is_(None), Part.status == PartStatus.active)
    ).scalar_one()

    low_stock = db.session.execute(
        select(func.count()).select_from(Part).where(Part.deleted_at.is_(None), Part.stock < 5, Part.stock > 0)
    ).scalar_one()

    added_today = db.session.execute(
        select(func.count()).select_from(Part).where(Part.created_at >= today_start)
    ).scalar_one()

    # Топ избранных
    top_favorites = db.session.execute(
        select(Part, func.count(Favorite.id).label("fav_count"))
        .join(Favorite, Favorite.part_id == Part.id)
        .where(Part.deleted_at.is_(None))
        .group_by(Part.id)
        .order_by(func.count(Favorite.id).desc())
        .limit(5)
    ).all()

    return jsonify({
        "total_parts":     total,
        "active_parts":    active,
        "low_stock_parts": low_stock,
        "added_today":     added_today,
        "top_favorites":   [{"id": str(p.id), "title": p.title, "favorites": cnt} for p, cnt in top_favorites],
    }), 200


@bp.delete("/reset")
@require_role("admin")
def reset_all() -> tuple[Response, int]:
    from app.models.sale import Sale
    from app.models.audit import AuditLog
    from app.models.part import Part, PartImage, PartCarModel
    from sqlalchemy import delete
    db.session.execute(delete(Sale))
    db.session.execute(delete(AuditLog))
    db.session.execute(delete(PartImage))
    db.session.execute(delete(PartCarModel))
    db.session.execute(delete(Part))
    db.session.commit()
    return jsonify({"ok": True}), 200
