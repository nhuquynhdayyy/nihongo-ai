import base64
import re
from io import BytesIO

import pytest
from docx import Document
from pydantic import ValidationError
from starlette.datastructures import Headers, UploadFile

from app.schemas.reading_custom import (
    CustomReadingEvaluateRequest,
    CustomReadingGenerateRequest,
)
from app.services import reading_custom_service


def _pdf_bytes(text):
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    content = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length "
        + str(len(content)).encode("ascii")
        + b" >>\nstream\n"
        + content
        + b"\nendstream",
    ]
    document = b"%PDF-1.4\n"
    offsets = [0]
    for object_number, body in enumerate(objects, start=1):
        offsets.append(len(document))
        document += f"{object_number} 0 obj\n".encode("ascii") + body + b"\nendobj\n"
    xref_offset = len(document)
    document += b"xref\n0 6\n0000000000 65535 f \n"
    document += b"".join(
        f"{offset:010d} 00000 n \n".encode("ascii") for offset in offsets[1:]
    )
    document += (
        b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"
        + str(xref_offset).encode("ascii")
        + b"\n%%EOF"
    )
    return document


def _upload_file(filename, content_type, content):
    return UploadFile(
        filename=filename,
        file=BytesIO(content),
        headers=Headers({"content-type": content_type}),
    )


def test_ensure_dict_normalizes_supported_and_unexpected_shapes(
    reading_custom_service_cases,
):
    cases = reading_custom_service_cases["ensure_dict_cases"]

    for case in cases:
        assert reading_custom_service._ensure_dict(case["input"]) == case["expected"]


def test_normalize_quiz_data_converts_dict_and_mixed_option_lists(
    reading_custom_service_cases,
):
    cases = reading_custom_service_cases["normalize_cases"]

    for case in cases:
        assert (
            reading_custom_service._normalize_quiz_data(case["input"])["options"]
            == case["expected"]
        )

    non_dict = reading_custom_service_cases["normalize_non_dict"]
    assert (
        reading_custom_service._normalize_quiz_data(non_dict["input"])
        == non_dict["expected"]
    )


async def test_generate_custom_quiz_unwraps_and_normalizes_ai_result(
    reading_custom_service_cases, monkeypatch
):
    case = reading_custom_service_cases["generate_valid"]
    calls = []

    async def fake_chat_json(**kwargs):
        calls.append(kwargs)
        return case["ai_response"]

    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)
    response = await reading_custom_service.generate_custom_quiz(
        CustomReadingGenerateRequest(**case["request"])
    )
    prompt = "\n".join(message["content"] for message in calls[0]["messages"])

    assert case["expected_prompt_contains"] in prompt
    assert response.question_text == case["expected_question"]
    assert response.passage == case["expected_passage"]
    assert response.jlpt_level == case["expected_jlpt_level"]
    assert len(response.options) == case["expected_option_count"]
    assert [option.key for option in response.options] == case["expected_option_keys"]
    assert response.correct_option == case["expected_correct_option"]


async def test_generate_custom_quiz_rejects_incomplete_ai_result(
    reading_custom_service_cases, monkeypatch
):
    case = reading_custom_service_cases["generate_invalid"]

    async def fake_chat_json(**kwargs):
        return case["ai_response"]

    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)

    with pytest.raises(ValidationError):
        await reading_custom_service.generate_custom_quiz(
            CustomReadingGenerateRequest(**case["request"])
        )


@pytest.mark.parametrize("case_name", ["evaluation_correct", "evaluation_wrong"])
async def test_evaluate_custom_quiz_scores_choice_and_preserves_ai_evidence(
    case_name, reading_custom_service_cases, monkeypatch
):
    case = reading_custom_service_cases[case_name]
    calls = []

    async def fake_chat_json(**kwargs):
        calls.append(kwargs)
        return case["ai_response"]

    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)
    monkeypatch.setattr(reading_custom_service, "_bert_evidence", lambda req: None)
    response = await reading_custom_service.evaluate_custom_quiz(
        CustomReadingEvaluateRequest(**case["request"])
    )
    prompt = "\n".join(message["content"] for message in calls[0]["messages"])

    assert case["request"]["passage"] in prompt
    assert response.is_correct is case["expected_is_correct"]
    assert response.user_choice == case["expected_choice"]
    assert response.correct_option == case["expected_correct_option"]
    assert response.evidence_quote == case["expected_evidence_quote"]


async def test_evaluate_custom_quiz_uses_bert_evidence(monkeypatch):
    import sys
    from types import SimpleNamespace

    passage = "今日は雨でした。だから、家で本を読みました。夜は早く寝ました。"
    quote = "だから、家で本を読みました。"
    start = passage.index(quote)
    seen = {}

    def fake_rank(**kwargs):
        seen.update(kwargs)
        return {"evidence_spans": [{"start": start, "end": start + len(quote)}]}

    async def fake_chat_json(**kwargs):
        seen["prompt"] = kwargs["messages"][1]["content"]
        return {"evidence_quote": "AI tự viết", "evidence_vi": "x", "explanation": "y"}

    monkeypatch.setitem(
        sys.modules,
        "app.ml.rank_evidence",
        SimpleNamespace(ranker_instance=SimpleNamespace(rank_evidence=fake_rank)),
    )
    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)
    response = await reading_custom_service.evaluate_custom_quiz(
        CustomReadingEvaluateRequest(
            passage=passage,
            question_text="何をしましたか。",
            options=[
                {"key": "A", "content": "本を読んだ"},
                {"key": "B", "content": "出かけた"},
            ],
            correct_option="A",
            user_choice="B",
        )
    )

    assert seen["correct_answer"] == "本を読んだ"
    assert quote in seen["prompt"]
    assert response.evidence_quote == quote
    assert response.evidence_source == "bert"


async def test_extract_passage_from_image_upload_uses_vision_result(
    reading_custom_service_cases, monkeypatch
):
    case = reading_custom_service_cases["image_upload"]
    calls = []

    async def fake_chat_json(**kwargs):
        calls.append(kwargs)
        return case["ai_response"]

    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)
    upload = _upload_file(
        case["filename"],
        case["mime_type"],
        base64.b64decode(case["bytes_base64"]),
    )
    passage = await reading_custom_service.extract_passage_from_file(upload)
    image_url = calls[0]["messages"][0]["content"][1]["image_url"]["url"]

    assert passage == case["expected_passage"]
    assert image_url.startswith(case["expected_data_url_prefix"])
    assert case["bytes_base64"] in image_url


@pytest.mark.parametrize("response_index", [0, 1])
async def test_extract_text_from_image_accepts_dict_and_raw_ai_results(
    response_index, reading_custom_service_cases, monkeypatch
):
    case = reading_custom_service_cases["image_result_shapes"][response_index]

    async def fake_chat_json(**kwargs):
        return case["ai_response"]

    monkeypatch.setattr(reading_custom_service.ai_client, "chat_json", fake_chat_json)
    passage = await reading_custom_service.extract_text_from_image(
        base64.b64decode(reading_custom_service_cases["image_upload"]["bytes_base64"]),
        reading_custom_service_cases["image_upload"]["mime_type"],
    )

    assert passage == case["expected_passage"]


async def test_extract_passage_from_pdf_upload_returns_text(
    reading_custom_service_cases,
):
    case = reading_custom_service_cases["pdf_upload"]
    upload = _upload_file(
        case["filename"], case["content_type"], _pdf_bytes(case["text"])
    )

    assert (
        await reading_custom_service.extract_passage_from_file(upload)
        == case["expected_passage"]
    )


async def test_extract_passage_from_docx_upload_joins_nonempty_paragraphs(
    reading_custom_service_cases,
):
    case = reading_custom_service_cases["docx_upload"]
    document = Document()
    for paragraph in case["paragraphs"]:
        document.add_paragraph(paragraph)
    document.add_paragraph("")
    content = BytesIO()
    document.save(content)
    upload = _upload_file(case["filename"], case["content_type"], content.getvalue())

    assert (
        await reading_custom_service.extract_passage_from_file(upload)
        == case["expected_passage"]
    )


@pytest.mark.parametrize("case_name", ["unsupported_upload", "empty_pdf_upload"])
async def test_extract_passage_from_file_rejects_unsupported_or_empty_files(
    case_name, reading_custom_service_cases
):
    case = reading_custom_service_cases[case_name]
    if case_name == "empty_pdf_upload":
        content = _pdf_bytes(case["text"])
    else:
        content = base64.b64decode(case["bytes_base64"])
    upload = _upload_file(case["filename"], case["content_type"], content)

    with pytest.raises(ValueError, match=re.escape(case["expected_error"])):
        await reading_custom_service.extract_passage_from_file(upload)
