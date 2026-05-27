"""
Tatoeba 데이터 다운로더 & 파서

- sentences.csv (모든 언어의 문장)
- links.csv (문장 간 번역 연결)
를 받아서 독일어-한국어 (또는 독일어-영어) 예문 쌍을 추출합니다.

실행: python scripts/fetch_tatoeba.py
출력: data/sentences_de_ko.tsv, data/sentences_de_en.tsv
"""
import csv
import sys
import bz2
import urllib.request
from pathlib import Path
from collections import defaultdict

# CSV 필드 크기 늘리기 (Tatoeba 문장이 길 수 있음)
csv.field_size_limit(sys.maxsize)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

# Tatoeba 다운로드 URL (bz2 압축)
URLS = {
    "sentences": "https://downloads.tatoeba.org/exports/sentences.tar.bz2",
    "links": "https://downloads.tatoeba.org/exports/links.tar.bz2",
}

# 대안: 언어별 분할 파일 (훨씬 작고 빠름)
PER_LANG_URLS = {
    "deu": "https://downloads.tatoeba.org/exports/per_language/deu/deu_sentences.tsv.bz2",
    "kor": "https://downloads.tatoeba.org/exports/per_language/kor/kor_sentences.tsv.bz2",
    "eng": "https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2",
}


def download(url: str, dest: Path) -> None:
    """파일 다운로드 (이미 있으면 스킵)."""
    if dest.exists():
        print(f"  ✓ 이미 존재: {dest.name}")
        return
    print(f"  ↓ 다운로드: {url}")
    urllib.request.urlretrieve(url, dest)
    print(f"  ✓ 저장 완료: {dest.name} ({dest.stat().st_size / 1024:.1f} KB)")


def load_sentences_per_lang(lang: str) -> dict[int, str]:
    """
    언어별 분할 파일에서 {sentence_id: text} 로드.
    파일 형식: id<TAB>lang<TAB>text
    """
    url = PER_LANG_URLS[lang]
    dest = RAW_DIR / f"{lang}_sentences.tsv.bz2"
    download(url, dest)
    
    sentences = {}
    with bz2.open(dest, "rt", encoding="utf-8") as f:
        reader = csv.reader(f, delimiter="\t")
        for row in reader:
            if len(row) >= 3:
                try:
                    sentences[int(row[0])] = row[2]
                except ValueError:
                    continue
    print(f"  ✓ {lang}: {len(sentences):,} 문장 로드")
    return sentences


def load_links() -> dict[int, set[int]]:
    """
    links.csv 로드. {sentence_id: {translation_id, ...}}
    전체 links 파일은 큼(수백 MB) → 처음에만 다운로드.
    """
    dest = RAW_DIR / "links.tar.bz2"
    download("https://downloads.tatoeba.org/exports/links.tar.bz2", dest)
    
    import tarfile
    links = defaultdict(set)
    
    with tarfile.open(dest, "r:bz2") as tar:
        # tar 안에 links.csv 가 들어있음
        for member in tar.getmembers():
            if member.name.endswith("links.csv"):
                f = tar.extractfile(member)
                reader = csv.reader(
                    (line.decode("utf-8") for line in f), delimiter="\t"
                )
                for row in reader:
                    if len(row) >= 2:
                        try:
                            links[int(row[0])].add(int(row[1]))
                        except ValueError:
                            continue
                break
    
    print(f"  ✓ links: {len(links):,} 문장의 번역 관계 로드")
    return links


def extract_pairs(
    source: dict[int, str],
    target: dict[int, str],
    links: dict[int, set[int]],
    src_name: str,
    tgt_name: str,
) -> list[tuple[int, int, str, str]]:
    """소스 언어 -> 타깃 언어 직접 번역 쌍 추출."""
    pairs = []
    for src_id, src_text in source.items():
        for tgt_id in links.get(src_id, set()):
            if tgt_id in target:
                pairs.append((src_id, tgt_id, src_text, target[tgt_id]))
    print(f"  ✓ {src_name}→{tgt_name}: {len(pairs):,} 직접 번역 쌍 발견")
    return pairs


def save_tsv(pairs: list[tuple], path: Path) -> None:
    """결과를 TSV 파일로 저장."""
    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, delimiter="\t")
        writer.writerow(["src_id", "tgt_id", "src_text", "tgt_text"])
        writer.writerows(pairs)
    print(f"  💾 저장: {path} ({len(pairs):,} 쌍)")


def main():
    print("=" * 60)
    print("📥 Tatoeba 데이터 수집 시작")
    print("=" * 60)
    
    # 1. 언어별 문장 파일 로드 (작고 빠름)
    print("\n[1/3] 언어별 문장 로드")
    de = load_sentences_per_lang("deu")
    ko = load_sentences_per_lang("kor")
    en = load_sentences_per_lang("eng")
    
    # 2. links 로드 (큰 파일, 시간 걸림)
    print("\n[2/3] 번역 연결 로드 (몇 분 걸릴 수 있어요)")
    links = load_links()
    
    # 3. 쌍 추출
    print("\n[3/3] 번역 쌍 추출")
    de_ko_pairs = extract_pairs(de, ko, links, "독일어", "한국어")
    de_en_pairs = extract_pairs(de, en, links, "독일어", "영어")
    
    save_tsv(de_ko_pairs, DATA_DIR / "sentences_de_ko.tsv")
    save_tsv(de_en_pairs, DATA_DIR / "sentences_de_en.tsv")
    
    print("\n" + "=" * 60)
    print("✅ 완료!")
    print("=" * 60)
    print(f"독일어-한국어 직접 번역: {len(de_ko_pairs):,} 쌍")
    print(f"독일어-영어 직접 번역:   {len(de_en_pairs):,} 쌍")
    print("\n다음 단계: python scripts/build_vocab.py")


if __name__ == "__main__":
    main()
