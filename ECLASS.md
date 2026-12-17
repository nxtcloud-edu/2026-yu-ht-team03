# Campus ON 시연용 E-Class 연결

## 팀원 PC에서 실행

로컬 수정은 먼저 별도 브랜치에 커밋해 둔다. 작업 폴더가 깨끗한 상태에서 현재 브랜치에 팀 변경을 병합한다.

```powershell
git fetch origin main
git merge origin/main
.\start.cmd
```

이미 서버가 실행 중이면 다시 실행하지 않아도 된다. [강좌 목록](http://127.0.0.1:8000/eclass/)과 [Campus ON의 E-Class 메뉴](http://127.0.0.1:8000/#demo-connect)를 같은 브라우저 프로필로 열고 **연동하고 가져오기**를 누른다. 127.0.0.1과 localhost는 브라우저 저장 공간이 다르므로 주소를 통일한다.

## 기존 화면을 직접 수정하는 경우

새 파일은 `web/eclass/` 전체와 `web/classroom.js`다. 기존에 사용하던 FastAPI의 정적 파일 제공 기능과 `GET /api/items`, `POST /api/items`를 그대로 사용한다. DB 마이그레이션, 학교 계정, Gemini 키, 확장 설치가 필요 없다.

| 기존 파일 | 변경 위치와 적용 내용 |
| --- | --- |
| web/index.html | body 마지막에서 icons.js → eclass/catalog.js → classroom.js → app.js 순으로 일반 스크립트를 로드한다. |
| web/app.js | courses()에서 library.classes의 과목을 합친다. nav 끝에 E-Class를 추가하고 render()에서 같은 순서로 book-open 아이콘과 showLibrary 함수를 등록한다. 기존 하단 가져오기 버튼은 새 화면 안으로 옮긴다. |
| web/app.js | allTasks()의 과제 목록 뒤에 courseMaterials()를 붙인다. 클릭 처리에서 realLms는 기존 수동 가져오기 창, unlink는 자동 연결 해제를 담당한다. |
| web/app.js | init()에서 #demo-connect일 때 page를 E-Class 메뉴 인덱스(현재 5)로 설정하고 최초 load() 이후 startLibrary()를 호출한다. 메뉴 순서가 다른 경우 classroom.js의 페이지 번호도 맞춘다. |
| web/style.css | 마지막에 .class-connect, .lesson-grid, .material 및 모바일 규칙을 추가한다. 기존 스타일은 유지한다. |

## 확인할 동작

- 6과목과 공지 12건, PDF 12개가 보이고, 마감이 있는 공지 6건만 과제로 등록된다. 날짜는 2026년 12월 시연 기준이다.
- 다시 동기화해도 기존 과제는 중복되지 않는다. 이미 함께 가져온 과제를 수동 삭제하면 다음 동기화에서도 삭제 상태가 유지된다.
- 다른 탭에서 임시 강좌의 과목 공지에 마감이 있는 공지를 작성하거나 자료실에 PDF를 올리면 Campus ON에 반영된다. 닫혀 있으면 다음 실행 때 반영된다.
- 공지와 PDF는 해당 브라우저의 IndexedDB, 과제는 PC의 SQLite에 저장된다. 팀원 간 실시간 공유는 되지 않는다. 시연용 강좌 링크만 지원한다.
