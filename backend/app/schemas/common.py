from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

Lang = Literal["en", "fr", "ar", "es", "ca", "it"]
Target = Literal["es", "ca", "it"]
Known = Literal["en", "fr", "ar"]
Register = Literal["formal", "neutral", "informal", "slang"]
Gender = Literal["m", "f", "mf"]
TransferLabel = Literal["free", "bridge", "new", "trap"]
CardKind = Literal["recognize", "produce", "listen"]

ALL: tuple[Lang, ...] = ("en", "fr", "ar", "es", "ca", "it")
TARGETS: tuple[Target, ...] = ("es", "ca", "it")


class CamelModel(BaseModel):
    """Base for every API schema: camelCase on the wire, snake_case in Python."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class Ok(CamelModel):
    ok: bool = True
