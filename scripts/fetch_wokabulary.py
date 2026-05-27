"""
Wokabulary 독일어-한국어 단어장 다운로더

GitHub의 CodingFriends/basic-vocabulary-word-lists 에서
독일어-한국어 CSV 14개 카테고리를 다운로드해서 vocab.json으로 통합.

CSV 형식 (탭 구분 또는 쉼표 구분 - 자동 감지):
  Deutsch,Korean
  das Haus,집
  der Mann,남자
  ...

라이선스: CC BY-NC 4.0 (비상업적 개인 사용 OK)

실행: python scripts/fetch_wokabulary.py
출력: data/vocab.json (기존 학습 진도는 보존)
"""
import csv
import json
import re
import shutil
import sys
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

BASE_URL = "https://raw.githubusercontent.com/CodingFriends/basic-vocabulary-word-lists/main/wordlists/de-ko"

# 15개 카테고리 (실제 파일명: de-ko_<category>.csv)
CATEGORIES = [
    ("adjective",            "형용사",       "A1"),
    ("color",                "색깔",         "A1"),
    ("communication",        "의사소통",     "A1"),
    ("food",                 "음식",         "A1"),
    ("health",               "건강",         "A2"),
    ("numbers",              "숫자",         "A1"),
    ("orientation",          "방향",         "A1"),
    ("personal-information", "개인 정보",    "A1"),
    ("sentences",            "필수 표현",    "A1"),
    ("shopping",             "쇼핑",         "A2"),
    ("surrounding",          "주변 환경",    "A1"),
    ("technology",           "기술",         "A2"),
    ("time",                 "시간",         "A1"),
    ("transport",            "교통",         "A2"),
    ("verb",                 "동사",         "A1"),
]


def download(category: str) -> str | None:
    """카테고리 CSV 다운로드. 파일명 패턴: de-ko_<category>.csv"""
    url = f"{BASE_URL}/de-ko_{category}.csv"
    try:
        with urllib.request.urlopen(url, timeout=10) as resp:
            return resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        print(f"  ⚠️ {category}: HTTP {e.code}")
        return None
    except Exception as e:
        print(f"  ⚠️ {category}: {e}")
        return None


def parse_csv(text: str) -> list[tuple[str, str]]:
    """
    CSV/TSV 자동 감지 후 파싱. (독일어, 한국어) 튜플 반환.
    
    독일어에 콤마가 있을 수 있어서 (예: "der Mann, Männer") 단순 csv 파싱은 위험.
    그래서 명시적으로 '마지막 콤마'를 기준으로 한국어와 분리.
    """
    pairs = []
    for i, line in enumerate(text.splitlines()):
        line = line.strip()
        if not line:
            continue
        if i == 0:
            # 헤더 행 스킵
            continue
        
        # 탭 우선 - 가장 안전
        if "\t" in line:
            parts = line.split("\t", 1)
        else:
            # CSV: 한국어는 보통 콤마 없으니 '마지막 콤마'로 분리
            # 단, 한국어에 콤마가 있을 가능성도 고려해 한국어 부분이
            # 한글 문자로 시작하는지로 한 번 더 검증
            idx = line.rfind(",")
            if idx < 0:
                continue
            de_part = line[:idx].strip().strip('"')
            ko_part = line[idx+1:].strip().strip('"')
            # 한국어 부분이 너무 짧고 독일어처럼 보이면 의심스러우니 첫 콤마로 재시도
            if not any('\uac00' <= c <= '\ud7af' for c in ko_part):
                idx2 = line.find(",")
                if idx2 > 0:
                    de_part = line[:idx2].strip().strip('"')
                    ko_part = line[idx2+1:].strip().strip('"')
            parts = [de_part, ko_part]
        
        if len(parts) < 2:
            continue
        de_text = parts[0].strip().strip('"')
        ko_text = parts[1].strip().strip('"')
        if de_text and ko_text:
            pairs.append((de_text, ko_text))
    return pairs


# 명사 패턴: "der/die/das 단어" 또는 "der/die/das 단어, 복수형"
NOUN_RE = re.compile(r"^(der|die|das)\s+([A-ZÄÖÜ][a-zäöüß]+)(?:,?\s*(?:die\s+)?([A-Za-zäöüß-]+))?")
# 동사 패턴: "-en" 또는 "-eln/-ern" 으로 끝남. "schön", "klein" 같은 형용사는 제외하기 위해
# 4글자 이상 + 끝이 'en'으로 정확히 끝나고 + 자주 쓰이는 형용사가 아닌 경우만
COMMON_ADJECTIVES = {
    "schön", "klein", "grün", "schon", "schnell", "schwer", "leicht",
    "schlecht", "richtig", "wichtig", "lustig", "ruhig", "möglich",
    "neu", "alt", "gut", "groß", "lang", "kurz", "jung", "warm", "kalt",
    "rot", "blau", "gelb", "braun", "weiß", "schwarz", "grau",
}
VERB_RE = re.compile(r"^([a-zäöüß]+)(en|eln|ern)$")


def parse_entry(de_text: str) -> dict:
    """
    Wokabulary CSV 항목을 구조화된 데이터로 변환.
    예: "das Haus, Häuser" → {word: 'Haus', article: 'das', plural: 'Häuser', pos: 'noun'}
    """
    de_clean = de_text.strip()
    
    # 명사
    m = NOUN_RE.match(de_clean)
    if m:
        article = m.group(1)
        word = m.group(2)
        plural = m.group(3) or ""
        return {
            "word": word,
            "article": article,
            "plural": plural,
            "pos": "noun",
            "raw": de_clean,
        }
    
    # 동사 (소문자 시작 + en/eln/ern으로 끝, 자주 쓰이는 형용사 제외)
    de_lower = de_clean.lower()
    if de_lower not in COMMON_ADJECTIVES and VERB_RE.match(de_clean):
        return {
            "word": de_clean,
            "article": "",
            "plural": "",
            "pos": "verb",
            "raw": de_clean,
        }
    
    # 자주 쓰이는 형용사
    if de_lower in COMMON_ADJECTIVES:
        return {
            "word": de_clean,
            "article": "",
            "plural": "",
            "pos": "adjective",
            "raw": de_clean,
        }
    
    # 기타 (형용사, 표현 등) - 그대로
    return {
        "word": de_clean,
        "article": "",
        "plural": "",
        "pos": "other",
        "raw": de_clean,
    }


def load_existing_vocab() -> dict[str, dict]:
    """기존 vocab.json 로드 → 학습 진도 보존용."""
    path = DATA_DIR / "vocab.json"
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return {entry["word"]: entry for entry in data}


def main():
    print("=" * 60)
    print("📥 Wokabulary 독일어-한국어 단어장 다운로드")
    print("=" * 60)
    print(f"\n라이선스: CC BY-NC 4.0 (비상업적 개인 사용)")
    print(f"출처: github.com/CodingFriends/basic-vocabulary-word-lists\n")
    
    # 기존 진도 백업
    vocab_path = DATA_DIR / "vocab.json"
    if vocab_path.exists():
        backup = DATA_DIR / "vocab.backup.json"
        shutil.copy(vocab_path, backup)
        print(f"💾 기존 vocab.json 백업: {backup.name}\n")
    
    existing = load_existing_vocab()
    print(f"  ✓ 기존 단어 {len(existing)}개 (SRS 진도 보존됨)\n")
    
    # 카테고리에서 품사 힌트 가져오기 (verb, adjective는 카테고리가 곧 품사)
    CATEGORY_POS_HINT = {
        "verb": "verb",
        "adjective": "adjective",
        "numbers": "other",
        "color": "other",  # 색은 형용사로 분류해도 되지만 단순화
        "sentences": "other",
        "communication": "other",
    }
    
    # 카테고리별 다운로드
    all_entries = []
    today = date.today().isoformat()
    
    for category, topic_ko, level in CATEGORIES:
        print(f"  ↓ {category} ({topic_ko})", end=" ")
        text = download(category)
        if not text:
            continue
        
        pairs = parse_csv(text)
        print(f"→ {len(pairs)}개")
        
        # 카테고리에서 품사 힌트
        pos_hint = CATEGORY_POS_HINT.get(category)
        
        for de_text, ko_text in pairs:
            parsed = parse_entry(de_text)
            # 카테고리 힌트가 있으면 그걸 우선 (단, 명사로 판정된 건 그대로 유지)
            if pos_hint and parsed["pos"] != "noun":
                parsed["pos"] = pos_hint
            all_entries.append({
                **parsed,
                "meaning_ko": ko_text,
                "level": level,
                "topic": topic_ko,
            })
    
    if not all_entries:
        print("\n❌ 단어를 하나도 받지 못했어요. 인터넷 연결을 확인해주세요.")
        return
    
    # 중복 제거 (같은 단어가 여러 카테고리에 있을 수 있음)
    seen = {}
    for entry in all_entries:
        key = entry["word"]
        if key not in seen:
            seen[key] = entry
        else:
            # 이미 있으면 첫 번째 의미만 유지 (혹은 합칠 수도 있음)
            pass
    
    deduped = list(seen.values())
    print(f"\n  ✓ 총 {len(all_entries)}개 → 중복 제거 후 {len(deduped)}개\n")
    
    # vocab.json 형식으로 변환 (기존 학습 진도 보존)
    vocab = []
    for i, entry in enumerate(deduped):
        word = entry["word"]
        existing_entry = existing.get(word)
        
        vocab_entry = {
            "id": f"v{i+1:04d}",
            "word": word,
            "article": entry["article"],
            "plural": entry["plural"],
            "meaning_ko": entry["meaning_ko"],
            "level": entry["level"],
            "topic": entry["topic"],
            "pos": entry["pos"],
            "examples": existing_entry.get("examples", []) if existing_entry else [],
            "srs": existing_entry.get("srs") if existing_entry else {
                "interval": 0,
                "ease": 2.5,
                "nextReview": today,
                "reps": 0,
            },
        }
        vocab.append(vocab_entry)
    
    # 저장
    with open(vocab_path, "w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False, indent=2)
    
    # 통계
    by_level = {}
    by_pos = {}
    by_topic = {}
    for v in vocab:
        by_level[v["level"]] = by_level.get(v["level"], 0) + 1
        by_pos[v["pos"]] = by_pos.get(v["pos"], 0) + 1
        by_topic[v["topic"]] = by_topic.get(v["topic"], 0) + 1
    
    print("=" * 60)
    print(f"✅ 완료! 총 {len(vocab)}개 단어")
    print("=" * 60)
    print(f"\n📊 레벨별:")
    for level, count in sorted(by_level.items()):
        print(f"  {level}: {count}개")
    print(f"\n📚 품사별:")
    for pos, count in sorted(by_pos.items(), key=lambda x: -x[1]):
        print(f"  {pos}: {count}개")
    print(f"\n🏷️ 주제별:")
    for topic, count in sorted(by_topic.items(), key=lambda x: -x[1]):
        print(f"  {topic}: {count}개")
    print(f"\n💡 다음: 브라우저에서 강력 새로고침 후 학습 시작!")


if __name__ == "__main__":
    main()
