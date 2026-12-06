from __future__ import annotations

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import UserSettings
from app.schemas.settings import Settings, SettingsPatch

USER_ID = 1


async def get_user_settings(session: AsyncSession) -> Settings:
    row = await session.get(UserSettings, USER_ID)
    return Settings.model_validate(row.data if row else {})


async def update_user_settings(session: AsyncSession, patch: SettingsPatch) -> Settings:
    """Merge the provided keys over the stored settings; re-validate the merged result."""
    current = await get_user_settings(session)
    merged = current.model_dump() | patch.model_dump(exclude_unset=True, exclude_none=True)
    new = Settings.model_validate(merged)  # raises ValidationError -> 422 in the router
    data = new.model_dump(mode="json")
    stmt = pg_insert(UserSettings).values(user_id=USER_ID, data=data)
    await session.execute(
        stmt.on_conflict_do_update(index_elements=["user_id"], set_={"data": stmt.excluded.data})
    )
    await session.commit()
    return new
