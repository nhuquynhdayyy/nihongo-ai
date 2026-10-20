from __future__ import annotations

from app.core.ai import ai_client
from app.core.ai_exceptions import AIConnectionError, AIInvalidResponseError


SKILL_ANALYSIS_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "focus_skill": {"type": "string"},
        "advice": {"type": "string"},
    },
    "required": ["summary", "focus_skill", "advice"],
}


def _fallback(skills: list[dict], total_submissions: int) -> dict:
    available = [skill for skill in skills if skill["id"] != "listening" and skill["value"] is not None]
    focus = min(available, key=lambda skill: skill["value"]) if available else None
    if not total_submissions:
        return {
            "summary": "Chưa có đủ dữ liệu bài làm để phân tích.",
            "focus_skill": focus["label"] if focus else "",
            "advice": "Hãy hoàn thành một bài luyện hoặc thi thử để bắt đầu theo dõi năng lực.",
        }
    return {
        "summary": f"Nên ưu tiên củng cố {focus['label']} với mức hiện tại {focus['value']}%." if focus else "Chưa có đủ dữ liệu.",
        "focus_skill": focus["label"] if focus else "",
        "advice": "Làm thêm bài ở kỹ năng thấp nhất, sau đó xem lại các câu sai trước khi chuyển sang phần mới.",
    }


async def analyze_skill_scores(skills: list[dict], total_submissions: int) -> dict:
    fallback = _fallback(skills, total_submissions)
    if not total_submissions:
        return {**fallback, "ai_available": False}

    score_lines = "\n".join(
        f"- {skill['label']}: {skill['value']}%" if skill["value"] is not None else f"- {skill['label']}: chưa có dữ liệu"
        for skill in skills
    )
    messages = [
        {
            "role": "system",
            "content": "Bạn là trợ giảng tiếng Nhật. Phân tích điểm thật, không bịa số liệu, trả lời ngắn bằng tiếng Việt.",
        },
        {
            "role": "user",
            "content": (
                f"Học viên đã hoàn thành {total_submissions} bài. Điểm trung bình:\n{score_lines}\n"
                "Hãy nêu nhận xét tổng quan, một kỹ năng cần ưu tiên và lời khuyên thực tế."
            ),
        },
    ]
    try:
        result = await ai_client.chat_json(
            messages,
            temperature=0.2,
            ollama_schema=SKILL_ANALYSIS_SCHEMA,
            num_predict=180,
        )
        return {
            "summary": str(result.get("summary") or fallback["summary"]),
            "focus_skill": str(result.get("focus_skill") or fallback["focus_skill"]),
            "advice": str(result.get("advice") or fallback["advice"]),
            "ai_available": True,
        }
    except (AIConnectionError, AIInvalidResponseError):
        return {**fallback, "ai_available": False}
