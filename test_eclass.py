import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
import app


class SyncTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env=patch.dict(os.environ,CAMPUS_DB=str(Path(tmp.name)/"test.db"))
        env.start()
        self.addCleanup(env.stop)
        self.client=TestClient(app.app)
        self.headers={"Origin":"chrome-extension://"+"a"*32,"X-Campus-On":"eclass"}
        self.task=dict(id=10,title="과제",course="수학",due="2099-12-31",time="15:00")

    def submit(self):
        return self.client.post("/api/eclass/sync",headers=self.headers,
                                json={"assignments":[self.task,self.task],"ai":True}).json()

    @patch.object(app,"key","test")
    def test_duplicate(self):
        with patch.object(app,"analyze",return_value={"plans":[dict(id=10,minutes=45,note="풀이",time="17:00")]}):
            self.assertEqual(self.submit()["aiCount"],1)
            self.assertEqual(self.submit()["added"],0)
        saved=self.client.get("/api/items").json()["items"]
        self.assertEqual(len(saved),1)
        self.assertEqual((saved[0]["time"],saved[0]["minutes"]),("15:00",45))
        self.client.delete("/api/items/"+str(saved[0]["id"]))
        self.assertEqual(self.submit()["added"],0)

    @patch.object(app,"key","test")
    def test_failure(self):
        with patch.object(app,"analyze",side_effect=app.HTTPException(502)):
            result=self.submit()
            self.assertEqual(result["added"],1)
            self.assertTrue(result["warning"])

    def test_restrictions(self):
        self.task["due"]="2001-12-31"
        self.assertEqual(self.submit()["added"],0)
        self.assertEqual(self.client.post("/api/eclass/sync",json={},headers={"Origin":"https://other.example"}).status_code,403)
        self.assertEqual(self.client.get("/api/eclass/extension.zip").status_code,200)

