import math

from app.services import curriculum


def test_lesson_number_parsing():
    assert curriculum.extract_lesson_number("Bài 29") == 29
    assert curriculum.extract_lesson_number("Phụ lục 2") == 2
    assert curriculum.extract_lesson_number("không số") is None


def test_real_curriculum_ids_homographs_and_blanks():
    curriculum.reset_cache_for_tests()
    n1 = curriculum.items("N1", "vocab")
    n2 = curriculum.items("N2", "vocab")
    n4 = curriculum.items("N4", "vocab")
    assert len({x["id"] for x in n1 + n2 + n4}) == len(n1 + n2 + n4)
    for rows, group, word, expected in ((n1, "unit01", "縁", "n1:v:u01:縁"), (n2, "unit07", "便", "n2:v:u07:便"), (n4, "lesson-29", "付きます", "n4:v:lesson-29:付きます")):
        same = [r for r in rows if r["group_id"] == group and r.get("word") == word]
        assert len(same) == 2
        assert {r["id"] for r in same} == {expected, expected + "#2"}
        assert same[0]["siblings"] and same[1]["siblings"]
    target = next(r for r in n1 if r["blank_ok"])
    assert target["blank_sentence_indices"]
    assert all(0 <= i < len(target["examples"]) for i in target["blank_sentence_indices"])
    assert all(any(term and term in target["examples"][i].get("jp", "") for term in (target["word"], target["furigana"])) for i in target["blank_sentence_indices"])


def test_distractors_exclude_same_word_or_reading():
    correct = {"id": "a", "word": "縁", "furigana": "えん"}
    candidates = [correct, {"id": "b", "word": "縁", "furigana": "ふち"}, {"id": "c", "word": "別", "furigana": "えん"}, {"id": "d", "word": "別", "furigana": "べつ"}]
    assert [x["id"] for x in curriculum.distractors(correct, candidates)] == ["d"]


def test_grammar_group_count_and_minimum_size():
    for count in (1, 7, 8, 9, 10, 16, 19, 20, 99, 122, 173):
        points = [{"id": str(i), "lesson_raw": f"Bài {i + 1}", "lesson": f"Bài {i + 1}", "_source_index": i} for i in range(count)]
        groups = curriculum.build_grammar_groups("N2", points)
        sizes = {}
        for gid, _ in groups.values():
            sizes[gid] = sizes.get(gid, 0) + 1
        assert len(sizes) == math.ceil(count / 10)
        assert count < 8 or min(sizes.values()) >= 8


def test_empty_group_returns_empty():
    curriculum.reset_cache_for_tests()
    assert not [r for r in curriculum.items("N5", "vocab") if r["group_id"] == "does-not-exist"]


def test_vocab_audio_hash_is_stable_and_keeps_homographs_separate():
    first = "n1:v:u01:縁"
    second = first + "#2"
    assert curriculum.vocab_audio_name(first) == curriculum.vocab_audio_name(first)
    assert curriculum.vocab_audio_name(first) != curriculum.vocab_audio_name(second)
    assert len(curriculum.vocab_audio_name(first).removesuffix(".mp3")) == 12


def test_vocab_audio_url_is_derived_from_existing_file(tmp_path, monkeypatch):
    curriculum.reset_cache_for_tests()
    target_id = "n1:v:u01:縁"
    audio_file = tmp_path / curriculum.vocab_audio_name(target_id)
    monkeypatch.setattr(curriculum, "_vocab_audio_path", lambda item_id: audio_file if item_id == target_id else tmp_path / "missing.mp3")
    rows = curriculum.items("N1", "vocab")
    target = next(row for row in rows if row["id"] == target_id)
    assert target["audio_url"] == ""
    audio_file.touch()
    rows = curriculum.items("N1", "vocab")
    target = next(row for row in rows if row["id"] == target_id)
    assert target["audio_url"] == f"/static/audio/vocab/{audio_file.name}"
