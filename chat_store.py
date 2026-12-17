"""Local per-conversation chat storage. No model requests or attachments here."""
import json
import sqlite3
import time
from contextlib import contextmanager
from hashlib import sha256
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field


class Message(BaseModel):
    id: str = Field(default="", max_length=100)
    at: int = Field(ge=0, le=10**15)
    who: Literal["me", "ai"]
    text: str
    course: str = ""
    source: str = ""
    kind: str = ""
    gemini: bool = False
    sources: list[dict] = Field(default_factory=list)
    origin: str = Field(default="all", alias="from")


class ChatUpdate(BaseModel):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,100}$")
    subject: str = Field(max_length=500)
    updated: int = Field(ge=0, le=10**15)
    revision: int = 0
    messages: list[Message] = Field(default_factory=list)


class Turn(BaseModel):
    room: str
    revision: int
    question: str
    reply: str


def build_chat_api(app, db):
    @contextmanager
    def connect():
        with db() as c:
            c.row_factory=sqlite3.Row
            c.execute("""CREATE TABLE IF NOT EXISTS chat_rooms(
                id TEXT PRIMARY KEY, subject TEXT NOT NULL, updated INTEGER NOT NULL,
                title TEXT DEFAULT '', revision INTEGER DEFAULT 0)""")
            c.execute("""CREATE TABLE IF NOT EXISTS chat_messages(
                seq INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, mid TEXT NOT NULL,
                body TEXT NOT NULL, UNIQUE(room,mid))""")
            c.execute("CREATE INDEX IF NOT EXISTS chat_order ON chat_messages(room,seq)")
            yield c

    @app.get("/api/chats")
    def listing():
        with connect() as c:
            return [dict(r) for r in c.execute("""SELECT id,subject,title,updated,revision
                FROM chat_rooms ORDER BY updated DESC,rowid DESC""")]

    @app.get("/api/chats/{room}")
    def messages(room:str,before:int=0):
        with connect() as c:
            c.execute("BEGIN")
            info=c.execute("SELECT * FROM chat_rooms WHERE id=?",(room,)).fetchone()
            if not info:
                raise HTTPException(404,"대화가 없습니다.")
            rows=c.execute("""SELECT seq,body FROM chat_messages WHERE room=? AND seq<?
                ORDER BY seq DESC LIMIT 41""",(room,before or 2**63-1)).fetchall()
            return {**dict(info),"before":rows[39]["seq"] if len(rows)>40 else 0,
                    "messages":[json.loads(row["body"]) for row in reversed(rows[:40])]}

    @app.post("/api/chats")
    def append(data:ChatUpdate):
        with connect() as c:
            c.execute("BEGIN IMMEDIATE")
            c.execute("INSERT OR IGNORE INTO chat_rooms(id,subject,updated) VALUES(?,?,?)",
                      (data.id,data.subject,data.updated))
            info=c.execute("SELECT * FROM chat_rooms WHERE id=?",(data.id,)).fetchone()
            if data.revision!=info["revision"] or data.subject!=info["subject"]:
                raise HTTPException(409,"다른 창에서 대화가 변경됐어요. 새로고침해 주세요.")
            title=info["title"]
            for msg in data.messages:
                if not msg.id:
                    # The same legacy history may be imported by several browser tabs.
                    msg.id=sha256(f"{msg.at}|{msg.who}|{msg.text}".encode()).hexdigest()
                if not title and msg.who=="me":
                    title=msg.text[:55]
                c.execute("INSERT OR IGNORE INTO chat_messages(room,mid,body) VALUES(?,?,?)",
                          (data.id,msg.id,msg.model_dump_json(by_alias=True)))
            c.execute("UPDATE chat_rooms SET title=?,updated=max(updated,?) WHERE id=?",
                      (title,data.updated,data.id))
            return {"ok":True}

    @app.delete("/api/chats/{room}")
    def clear(room:str,revision:int):
        with connect() as c:
            if not c.execute("""UPDATE chat_rooms SET title='',revision=revision+1
                                WHERE id=? AND revision=?""",(room,revision)).rowcount:
                raise HTTPException(409,"다른 창에서 대화가 변경됐어요. 새로고침해 주세요.")
            c.execute("DELETE FROM chat_messages WHERE room=?",(room,))
            return {"revision":revision+1}

    def finish(turn:Turn,reply:str,refs:list):
        # Keep a completed response even if the tab closed while Gemini was working.
        with connect() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("""SELECT m.body FROM chat_messages m JOIN chat_rooms r ON r.id=m.room
                WHERE m.room=? AND m.mid=? AND r.revision=?""",
                (turn.room,turn.question,turn.revision)).fetchone()
            if not row:
                return
            question=json.loads(row["body"])
            question["gemini"]=True
            c.execute("UPDATE chat_messages SET body=? WHERE room=? AND mid=?",
                      (json.dumps(question,ensure_ascii=False),turn.room,turn.question))
            stamp=int(time.time()*1000)
            body=Message(id=turn.reply,who="ai",text=reply,source="Gemini",gemini=True,
                         course=question["course"],at=stamp,sources=refs,**{"from":question["from"]})
            c.execute("INSERT OR IGNORE INTO chat_messages(room,mid,body) VALUES(?,?,?)",
                      (turn.room,turn.reply,body.model_dump_json(by_alias=True)))
            c.execute("UPDATE chat_rooms SET updated=max(updated,?) WHERE id=?",(stamp,turn.room))
    return finish
