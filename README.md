<img width="2400" height="1560" alt="image" src="https://github.com/user-attachments/assets/41d5377d-6e08-4f2f-911f-ca74987dcd0d" />
<img width="1800" height="1840" alt="image" src="https://github.com/user-attachments/assets/3aff34bf-81f6-469b-a826-15d0563e5ba0" />
<img width="2200" height="1840" alt="image" src="https://github.com/user-attachments/assets/1c020028-921f-4440-aab9-67a45f1c91af" />
## 웹 설명

![Campus ON 구성도](docs/images/architecture.png)

![실행 흐름](docs/images/run-flow.png)

![공지·일정 분석 흐름](docs/images/analysis-flow.png)

Campus ON은 연성대 E-Class의 공지사항, 과제 PDF, 프로젝트 파일을 가져와 일정으로 등록하고, AI 비서로 과목별 자료를 정리하는 웹 앱입니다. 시간표는 이미지로 등록할 수 있습니다.

### 주요 기능

- **E-Class 연동:** 공지사항, 과제 PDF, 프로젝트 파일을 가져와 일정으로 등록합니다. 실제 E-Class는 Chrome 확장 프로그램으로 연동하며, 마감이 명시된 미제출 과제를 자동으로 등록합니다. 학교 공식 API가 아니므로 학교 화면이 바뀌면 일부 항목이 빠질 수 있습니다.
- **일정 등록:** 공지 글이나 파일을 넣으면 날짜, 과목, 시각을 추출합니다. 저장 전에 확인 화면에서 검토합니다.
- **시간표 이미지 등록:** 시간표 이미지에서 수업 블록을 읽어 등록합니다. 이미지 분석은 Gemini 키와 사용 동의가 필요합니다.
- **AI 비서:** 과목별로 프로젝트를 만들고, 과목별 PDF 자료를 바로 첨부해 질문할 수 있습니다.
- **포트폴리오:** PDF, DOCX, PPTX, 텍스트 파일을 올려 본인 기여와 결과를 정리합니다.

### 아키텍처

- **브라우저 화면 (`web/`):** 대시보드, 일정, 시간표, 과제, 포트폴리오, AI 비서, E-Class 화면을 제공합니다.
- **로컬 서버 (`app.py`, `chat_store.py`):** FastAPI로 `127.0.0.1:8000`에서 실행됩니다. 일정, 분석, AI 비서 대화 API를 제공합니다.
- **데이터 저장소:** 공지와 PDF는 브라우저의 IndexedDB에, 기한이 있는 과제와 일정은 `campus.db`(SQLite)에 저장합니다. 중복 방지 기록과 채팅, Gemini 요청 기록도 `campus.db`에 있습니다.
- **Chrome 확장 프로그램 (`extension/`):** 로그인한 브라우저에서 E-Class 과제를 읽어 로컬 서버로 보냅니다. 로그인 정보는 Campus ON에 전달하지 않습니다.
- **Gemini (선택):** 키를 설정하고 사용을 체크한 경우에만 선택한 내용을 Google로 보냅니다. 키가 없으면 로컬 규칙으로 분석합니다.

### 흐름

- **실행:** `start.cmd`가 가상 환경을 준비하고 서버를 띄웁니다. 서버는 `.env` 또는 터미널의 `GEMINI_API_KEY`를 읽어 AI 기능을 켤지 정합니다.
- **E-Class 자동 등록:** 확장 프로그램이 과제를 `/api/eclass/sync`로 보냅니다. 서버는 마감이 지난 과제와 이미 등록한 과제를 건너뛰고, 나머지를 일정으로 저장합니다.
- **공지·일정 분석:** 입력한 글이나 파일을 Gemini 사용 여부에 따라 분석합니다. Gemini 요청은 60초에 2회, 24시간에 15회로 제한되며, 결과는 검토 후 저장할 때만 반영됩니다.
- **AI 비서:** 과목별 프로젝트에서 질문하면 선택한 PDF를 Gemini에 보내고 답변과 쪽 번호를 받습니다. PDF 원본은 대화 DB에 저장하지 않습니다.
