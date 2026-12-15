from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.extensions import db


class Conversation(db.Model):
    __tablename__ = 'conversations'
    id: Mapped[str] = mapped_column(String(36), default=lambda: str(uuid4()),primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
    user = relationship("User", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id" : self.id,
            "title" : self.title,
            "user_id" : self.user_id,
            "created_at" : int(self.created_at.timestamp() * 1000),
            "updated_at" : int(self.updated_at.timestamp() * 1000)
        }


class Message(db.Model):
    __tablename__ = 'messages'
    __table_args__ = (
        UniqueConstraint('conversation_id', 'request_id', 'role', name='unique_message_request'),
    )
    id: Mapped[str] = mapped_column(String(36), default=lambda: str(uuid4()), primary_key=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    conversation_id: Mapped[str] = mapped_column(String(36), ForeignKey("conversations.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    request_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    conversation = relationship("Conversation", back_populates="messages")

    def to_dict(self):
        return {
            "id" : self.id,
            "role" : self.role,
            "content" : self.content,
            "conversation_id" : self.conversation_id,
            "created_at" : int(self.created_at.timestamp() * 1000)
        }


class ChatRequest(db.Model):
    __tablename__ = "chat_requests"

    request_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    conversation_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("conversations.id"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
