# 🇩🇪 Mein Deutsch (PWA)

나만의 독일어 학습 앱. **오프라인 완전 지원**. 비용 0원. 홈화면 추가로 앱처럼 사용.

## 🚀 빠른 시작

### 1. 단어 데이터 채우기 ⭐ 가장 먼저 실행

처음 시작할 때 또는 단어를 더 늘리고 싶을 때:

```bash
# Wokabulary 독일어-한국어 단어장 다운로드 (200+ 단어, 14개 주제)
python scripts/fetch_wokabulary.py
```

기존에 학습하던 단어의 진도(SRS)는 자동 보존됩니다. 라이선스: CC BY-NC 4.0 (개인 비상업적 사용).

**선택**: Tatoeba 예문도 같이 받고 싶으면:
```bash
python scripts/fetch_tatoeba.py        # 5-20분 (예문 데이터)
python scripts/build_frequency_list.py # 빈도 분석
python scripts/build_vocab.py          # 빈도순 명사 추가
```

### 2. 로컬에서 띄우기

`file://` 로 열면 Service Worker가 안 돌아요. 반드시 **HTTP 서버** 필요:

```bash
# 프로젝트 루트에서
python -m http.server 8000
```

브라우저에서 `http://localhost:8000`

### 3. 핸드폰에서 보기

**같은 와이파이 + 컴퓨터 IP**:
```bash
# 컴퓨터 IP 확인
ifconfig | grep "inet "   # Mac/Linux
ipconfig                   # Windows

# 핸드폰 브라우저에서
http://192.168.x.x:8000
```

### 4. 홈화면에 추가 → 오프라인 사용 시작

- **iOS Safari**: 공유 버튼 → "홈 화면에 추가"
- **Android Chrome**: 메뉴 → "홈 화면에 추가"

**중요**: 홈화면에서 한 번 열면 Service Worker가 모든 파일을 캐싱해서, 그 이후엔 **지하철/비행기 모드에서도 완전 동작**합니다.

## 📁 프로젝트 구조

```
german_app_pwa/
├── index.html              # 메인 HTML (5개 화면)
├── manifest.json           # PWA 설치 정보
├── service-worker.js       # 오프라인 캐싱
├── css/style.css           # 디자인 (에디토리얼 스타일)
├── js/app.js               # 화면 전환 + 데이터 로드
├── data/vocab.json         # 단어 데이터
├── icons/                  # PWA 아이콘
└── scripts/                # 데이터 수집 (파이썬)
    ├── fetch_tatoeba.py
    ├── build_frequency_list.py
    └── build_vocab.py
```

## 🌐 인터넷 배포 (선택)

핸드폰에서 컴퓨터 안 켜고도 쓰려면 **GitHub Pages** 무료 배포:

```bash
git init
git add .
git commit -m "first"
git remote add origin https://github.com/사용자명/mein-deutsch.git
git push -u origin main

# GitHub 레포 Settings → Pages → main branch → Save
```

배포되면 `https://사용자명.github.io/mein-deutsch/` 에서 접속.
한 번 열어서 홈화면 추가하면 그 이후엔 **완전 오프라인**.

## 🎨 디자인 결정

- **타이포그래피**: Fraunces (display, 독일 책 느낌) + Manrope (body)
- **컬러**: 종이 톤 배경(#f5f1e8) + 잉크(#1a1814) + 머스타드 옐로우 포인트(#d4a52a)
- **다크모드**: 시스템 설정 자동 감지 (지하철 야간 사용 고려)

## 🗺️ 진행 상황

- [x] 1일차: PWA 골격 (오프라인 지원, 화면 전환, 디자인)
- [x] 2-3일차: 데이터 수집 스크립트 (Tatoeba 파이프라인)
- [ ] **4-7일차**: 플래시카드 + SM-2 SRS 알고리즘 ← 다음
- [ ] 2주차: 문법/회화/읽기 모듈
- [ ] 3주차: GitHub Pages 배포 + 홈화면 추가 가이드
