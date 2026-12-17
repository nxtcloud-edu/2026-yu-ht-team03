"""Fill a running Campus ON server with demo data for the presentation.

Usage (server must be running):
    .venv\\Scripts\\python.exe tools\\seed_demo.py [http://127.0.0.1:8000]

Dates are relative to the day you run it, so run it on the morning of the demo.
Everything is marked demo=true; 설정 > 예시 일정 삭제 removes it and keeps E-Class tasks.
"""
import sys
from datetime import date, timedelta

import httpx

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000"

# Tasks that E-Class does not know about: group chat notices, things said in class, personal deadlines.
TASKS = [  # course, title, days from today, time, minutes, important, done, note
    ("웹 프로그래밍", "팀플 주간 회의록 작성", 0, "21:00", 20, True, False,
     "단톡방 공지: 회의 결정 사항과 다음 할 일을 정리해 팀장에게 공유"),
    ("데이터베이스", "정규화 쪽지시험 준비", 1, "23:59", 60, True, False,
     "수업 중 구두 공지: 다음 수업 시작 10분 쪽지시험, 1NF~3NF 예제"),
    ("개인", "토익 정기시험 접수", 2, "18:00", 10, True, False, "접수 마감일, 응시료 결제 필요"),
    ("클라우드MLOps", "Docker 실습 환경 세팅", 3, "18:00", 90, False, False,
     "단톡방 공지: 실습 전까지 Docker Desktop 설치와 이미지 빌드 확인"),
    ("시스템운영실무", "서버 점검 체크리스트 정리", 5, "23:59", 45, False, False, "조별 점검 항목 10개 이상"),
    ("CLD기업가정신과창업", "팀 아이디어 회의 준비", -2, "18:00", 30, False, True, "아이디어 3개씩 준비"),
]

LECTURES = [  # course, weekday (0=Mon), start, end, room
    ("CLD기업가정신과창업", 0, "10:00", "12:50", "창의관 201"),
    ("클라우드MLOps", 0, "14:00", "16:50", "공학관 503"),
    ("데이터베이스", 1, "09:00", "11:50", "공학관 402"),
    ("웹 프로그래밍", 2, "13:00", "15:50", "공학관 301"),
    ("시스템운영실무", 3, "10:00", "12:50", "공학관 505"),
    ("현대인의식생활과건강", 3, "15:00", "16:50", "교양관 104"),
    ("웹 프로그래밍", 4, "10:00", "11:50", "공학관 301"),
    ("데이터베이스", 4, "13:00", "14:50", "공학관 402"),
]

PORTFOLIO = [
    ("학과 동아리 홈페이지 리뉴얼",
     "프로젝트 개요\n동아리 활동 기록이 단체방에 흩어져 있어 공지와 사진을 한곳에 모으는 홈페이지를 다시 만들었다.\n\n"
     "주요 작업\n반응형 레이아웃 설계, 활동 게시판 구현, 이미지 지연 로딩 적용\n\n"
     "활용 기술\nHTML, CSS, JavaScript, Figma\n\n"
     "나의 기여\n프론트엔드 전체와 메인 화면 디자인 담당 (4인 팀)\n\n"
     "결과와 배운 점\n모바일 접속 비율을 고려한 화면 설계의 중요성을 배웠다."),
    ("공공데이터 대기질 대시보드",
     "프로젝트 개요\n공공데이터로 지역별 미세먼지 현황을 보여주는 대시보드를 만들었다.\n\n"
     "주요 작업\nAPI 수집 스크립트 작성, SQLite 저장, 차트 시각화\n\n"
     "활용 기술\nPython, SQLite, FastAPI, Chart.js\n\n"
     "나의 기여\n데이터 수집과 백엔드 API 개발 담당 (2인 팀)\n\n"
     "결과와 배운 점\n수업 과제 우수작으로 선정, 결측치 처리 경험을 쌓았다."),
]


def main():
    client = httpx.Client(base_url=BASE + "/api", headers={"Origin": BASE}, timeout=10)
    current = client.get("/items").json()
    if any(x.get("demo") for x in current["items"] + current["lectures"]):
        sys.exit("예시 데이터가 이미 있습니다. 설정 > 예시 일정 삭제 후 다시 실행하세요.")
    today = date.today()
    for course, title, days, time, minutes, important, done, note in TASKS:
        client.post("/items", json={"course": course, "title": title, "due": str(today + timedelta(days=days)),
                                    "time": time, "minutes": minutes, "important": important, "done": done,
                                    "note": note, "demo": True}).raise_for_status()
    # 시간표가 이미 있으면(직접 넣었거나 이미지로 가져온 경우) 예시 수업은 넣지 않는다.
    for course, day, start, end, room in ([] if current["lectures"] else LECTURES):
        client.post("/lectures", json={"course": course, "day": day, "start": start, "end": end,
                                       "room": room, "demo": True}).raise_for_status()
    for title, note in PORTFOLIO:
        client.post("/items", json={"title": title, "course": "포트폴리오", "due": str(today), "note": note,
                                    "portfolio": True, "demo": True}).raise_for_status()
    after = client.get("/items").json()
    print(f"과제·포트폴리오 {len(after['items'])}개, 수업 {len(after['lectures'])}개")


if __name__ == "__main__":
    main()
