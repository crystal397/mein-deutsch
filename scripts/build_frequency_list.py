"""
독일어 단어 빈도 분석기

Tatoeba 독일어 문장에서:
1. 단어 빈도 계산 (자주 쓰이는 단어부터 학습하기 위해)
2. 명사 + 관사 자동 추출 (der/die/das + 대문자로 시작하는 단어)
3. 예문도 함께 매핑

실행: python scripts/build_frequency_list.py
출력: data/word_frequency.tsv, data/nouns_with_articles.tsv
"""
import re
import csv
import bz2
from pathlib import Path
from collections import Counter, defaultdict

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"

# 독일어 불용어 (관사, 대명사, 자주 쓰이는 기능어 - 학습 우선순위 낮음)
STOPWORDS = {
    "der", "die", "das", "den", "dem", "des",
    "ein", "eine", "einen", "einem", "einer", "eines",
    "ich", "du", "er", "sie", "es", "wir", "ihr",
    "mich", "dich", "ihn", "uns", "euch",
    "mir", "dir", "ihm", "ihnen",
    "mein", "dein", "sein", "unser", "euer",
    "ist", "sind", "war", "waren", "bin", "bist",
    "hat", "haben", "habe", "hatte", "hatten",
    "und", "oder", "aber", "doch", "denn", "weil",
    "in", "an", "auf", "zu", "mit", "von", "für", "bei", "nach", "aus", "über", "unter",
    "nicht", "kein", "keine", "ja", "nein",
    "auch", "noch", "schon", "nur", "sehr", "so", "wie", "was", "wer", "wo", "wann",
    "dass", "wenn", "als", "ob",
}


def load_de_sentences() -> list[str]:
    """독일어 문장 로드."""
    path = RAW_DIR / "deu_sentences.tsv.bz2"
    if not path.exists():
        print(f"❌ {path} 가 없어요. 먼저 fetch_tatoeba.py 를 실행하세요.")
        return []
    
    sentences = []
    with bz2.open(path, "rt", encoding="utf-8") as f:
        reader = csv.reader(f, delimiter="\t")
        for row in reader:
            if len(row) >= 3:
                sentences.append(row[2])
    print(f"  ✓ {len(sentences):,} 독일어 문장 로드")
    return sentences


def tokenize(text: str) -> list[str]:
    """단순 토큰화: 단어만 추출 (구두점 제거), 대소문자는 유지 (명사 식별용)."""
    # ä, ö, ü, ß 포함하는 단어 추출
    return re.findall(r"[A-Za-zÄÖÜäöüß]+", text)


def analyze_frequency(sentences: list[str]) -> tuple[Counter, dict, dict]:
    """
    문장 리스트에서:
    - 단어 빈도 (소문자화)
    - 각 단어의 대표 예문 (가장 짧은 문장 우선)
    - 명사 후보 (대문자로 시작하는 단어들)
    """
    word_freq = Counter()
    word_examples: dict[str, str] = {}  # word(소문자) -> 가장 짧은 예문
    noun_articles: dict[str, Counter] = defaultdict(Counter)  # 명사 -> {관사: 횟수}
    
    print("  📊 문장 분석 중...")
    for sent in sentences:
        tokens = tokenize(sent)
        
        # 빈도 + 예문 기록
        for tok in tokens:
            lower = tok.lower()
            if lower in STOPWORDS or len(lower) < 2:
                continue
            word_freq[lower] += 1
            
            # 가장 짧고 깔끔한 문장을 예문으로 (15자 이상, 100자 이하)
            if 15 <= len(sent) <= 100:
                existing = word_examples.get(lower)
                if not existing or len(sent) < len(existing):
                    word_examples[lower] = sent
        
        # 명사 + 관사 패턴 감지: "der/die/das/den/dem/des + 대문자단어"
        for i in range(len(tokens) - 1):
            article = tokens[i].lower()
            next_word = tokens[i + 1]
            if article in {"der", "die", "das"} and next_word[0].isupper():
                # 명사 사전형은 보통 nominative -> der/die/das만 사용
                noun_articles[next_word][article] += 1
    
    print(f"  ✓ 고유 단어: {len(word_freq):,}개")
    print(f"  ✓ 명사 후보: {len(noun_articles):,}개")
    return word_freq, word_examples, noun_articles


def save_frequency(word_freq: Counter, examples: dict, path: Path, top_n: int = 5000):
    """빈도순 단어 목록 저장."""
    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, delimiter="\t")
        writer.writerow(["rank", "word", "frequency", "example"])
        for rank, (word, freq) in enumerate(word_freq.most_common(top_n), 1):
            writer.writerow([rank, word, freq, examples.get(word, "")])
    print(f"  💾 저장: {path} (상위 {top_n}개)")


def save_nouns(noun_articles: dict, examples: dict, path: Path, min_count: int = 3):
    """명사 + 가장 흔한 관사 저장."""
    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, delimiter="\t")
        writer.writerow(["noun", "article", "total_count", "example"])
        
        # 총 등장 횟수로 정렬
        sorted_nouns = sorted(
            noun_articles.items(),
            key=lambda x: sum(x[1].values()),
            reverse=True,
        )
        
        saved = 0
        for noun, articles in sorted_nouns:
            total = sum(articles.values())
            if total < min_count:
                continue
            most_common_article = articles.most_common(1)[0][0]
            writer.writerow([
                noun,
                most_common_article,
                total,
                examples.get(noun.lower(), ""),
            ])
            saved += 1
    print(f"  💾 저장: {path} ({saved:,}개 명사)")


def main():
    print("=" * 60)
    print("📊 독일어 단어 빈도 분석")
    print("=" * 60)
    
    sentences = load_de_sentences()
    if not sentences:
        return
    
    word_freq, examples, noun_articles = analyze_frequency(sentences)
    
    save_frequency(word_freq, examples, DATA_DIR / "word_frequency.tsv")
    save_nouns(noun_articles, examples, DATA_DIR / "nouns_with_articles.tsv")
    
    print("\n" + "=" * 60)
    print("✅ 완료!")
    print("=" * 60)
    print("\n📈 상위 10개 단어:")
    for rank, (word, freq) in enumerate(word_freq.most_common(10), 1):
        print(f"  {rank:2d}. {word:15s} ({freq:,}회)")


if __name__ == "__main__":
    main()
