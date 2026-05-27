"""
vocab.json 자동 빌더

위에서 만든:
- nouns_with_articles.tsv (명사 + 관사)
- sentences_de_ko.tsv (한국어 번역)
- sentences_de_en.tsv (영어 번역 - 한국어 없을 때 폴백)

을 합쳐서 vocab.json 을 생성. 기존 학습 진도(SRS)는 보존.

실행: python scripts/build_vocab.py
출력: data/vocab.json (덮어쓰기 전에 백업)
"""
import csv
import json
import shutil
import sys
from datetime import date
from pathlib import Path

csv.field_size_limit(sys.maxsize)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

# 상위 몇 개 명사를 vocab에 포함할지
TOP_N_NOUNS = 500


def load_existing_vocab() -> dict[str, dict]:
    """기존 vocab.json 로드 → {word: entry} 매핑. SRS 진도 보존용."""
    path = DATA_DIR / "vocab.json"
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return {entry["word"]: entry for entry in data}


def load_nouns(top_n: int) -> list[dict]:
    """빈도순 명사 로드."""
    path = DATA_DIR / "nouns_with_articles.tsv"
    if not path.exists():
        print(f"❌ {path} 없음. build_frequency_list.py 먼저 실행하세요.")
        return []
    
    nouns = []
    with open(path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="\t")
        for i, row in enumerate(reader):
            if i >= top_n:
                break
            nouns.append({
                "word": row["noun"],
                "article": row["article"],
                "freq_rank": i + 1,
                "default_example": row["example"],
            })
    print(f"  ✓ 명사 {len(nouns)}개 로드 (상위 {top_n}개)")
    return nouns


def load_translations() -> tuple[dict[str, list], dict[str, list]]:
    """
    독일어 문장 → [(번역, ...)] 매핑.
    한국어 우선, 없으면 영어로 폴백.
    """
    de_to_ko: dict[str, list[str]] = {}
    de_to_en: dict[str, list[str]] = {}
    
    ko_path = DATA_DIR / "sentences_de_ko.tsv"
    if ko_path.exists():
        with open(ko_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f, delimiter="\t")
            for row in reader:
                de_to_ko.setdefault(row["src_text"], []).append(row["tgt_text"])
        print(f"  ✓ 독→한 번역 매핑: {len(de_to_ko):,}개 문장")
    
    en_path = DATA_DIR / "sentences_de_en.tsv"
    if en_path.exists():
        with open(en_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f, delimiter="\t")
            for row in reader:
                de_to_en.setdefault(row["src_text"], []).append(row["tgt_text"])
        print(f"  ✓ 독→영 번역 매핑: {len(de_to_en):,}개 문장")
    
    return de_to_ko, de_to_en


def find_examples(
    word: str,
    de_to_ko: dict,
    de_to_en: dict,
    max_examples: int = 2,
) -> list[dict]:
    """단어가 포함된 문장과 그 번역 찾기."""
    examples = []
    word_lower = word.lower()
    
    # 한국어 번역 있는 문장 우선
    for de_text, ko_list in de_to_ko.items():
        if word_lower in de_text.lower():
            examples.append({
                "de": de_text,
                "ko": ko_list[0],
                "source": "ko",
            })
            if len(examples) >= max_examples:
                return examples
    
    # 부족하면 영어 번역으로 폴백
    if len(examples) < max_examples:
        for de_text, en_list in de_to_en.items():
            if word_lower in de_text.lower():
                # 중복 방지
                if any(e["de"] == de_text for e in examples):
                    continue
                examples.append({
                    "de": de_text,
                    "ko": f"[EN] {en_list[0]}",  # 한국어 미번역 표시
                    "source": "en",
                })
                if len(examples) >= max_examples:
                    break
    
    return examples


def build_vocab(nouns: list[dict], de_to_ko: dict, de_to_en: dict, existing: dict) -> list[dict]:
    """최종 vocab 엔트리 생성. 기존 SRS는 보존."""
    today = date.today().isoformat()
    vocab = []
    
    print(f"\n  📝 vocab 엔트리 생성 중...")
    for i, noun in enumerate(nouns):
        word = noun["word"]
        existing_entry = existing.get(word)
        
        # 예문 검색 (시간 절약: 기존 엔트리에 예문 있으면 재사용)
        if existing_entry and existing_entry.get("examples"):
            examples = existing_entry["examples"]
        else:
            examples = find_examples(word, de_to_ko, de_to_en)
            # 못 찾았으면 빈도 분석에서 가져온 기본 예문 사용
            if not examples and noun["default_example"]:
                examples = [{
                    "de": noun["default_example"],
                    "ko": "[번역 없음]",
                    "source": "none",
                }]
        
        entry = {
            "id": f"v{i+1:04d}",
            "word": word,
            "article": noun["article"],
            "plural": "",  # 추후 Wiktionary 연동으로 보강
            "meaning_ko": existing_entry.get("meaning_ko", "") if existing_entry else "",
            "level": "A1" if i < 200 else "A2" if i < 500 else "B1",
            "freq_rank": noun["freq_rank"],
            "examples": examples,
            # 기존 SRS 진도 보존, 없으면 초기화
            "srs": existing_entry.get("srs") if existing_entry else {
                "interval": 1,
                "ease": 2.5,
                "next_review": today,
                "reps": 0,
            },
        }
        vocab.append(entry)
        
        if (i + 1) % 100 == 0:
            print(f"     ... {i+1}/{len(nouns)} 처리됨")
    
    return vocab


def main():
    print("=" * 60)
    print("🔨 vocab.json 빌더")
    print("=" * 60)
    
    # 백업
    vocab_path = DATA_DIR / "vocab.json"
    if vocab_path.exists():
        backup = DATA_DIR / "vocab.backup.json"
        shutil.copy(vocab_path, backup)
        print(f"  💾 백업 생성: {backup}")
    
    existing = load_existing_vocab()
    print(f"  ✓ 기존 단어 {len(existing)}개 (SRS 진도 보존됨)")
    
    nouns = load_nouns(TOP_N_NOUNS)
    if not nouns:
        return
    
    de_to_ko, de_to_en = load_translations()
    
    vocab = build_vocab(nouns, de_to_ko, de_to_en, existing)
    
    with open(vocab_path, "w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False, indent=2)
    
    print("\n" + "=" * 60)
    print("✅ 완료!")
    print("=" * 60)
    print(f"\n📊 결과:")
    print(f"  총 단어:        {len(vocab):,}개")
    print(f"  A1 레벨:        {sum(1 for v in vocab if v['level'] == 'A1')}개")
    print(f"  A2 레벨:        {sum(1 for v in vocab if v['level'] == 'A2')}개")
    print(f"  B1 레벨:        {sum(1 for v in vocab if v['level'] == 'B1')}개")
    print(f"  예문 있는 단어: {sum(1 for v in vocab if v['examples'])}개")
    print(f"\n💡 다음 단계: streamlit run app.py 로 새 데이터 확인!")


if __name__ == "__main__":
    main()
