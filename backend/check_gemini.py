import asyncio
from app.core.ai import ai_client


async def main():
    print("Model:", ai_client.gemini_model, "| Có key:", bool(ai_client.gemini_key))
    try:
        result = await ai_client._call_gemini_openai_compatible(
            messages=[{"role": "user", "content": 'Trả về JSON {"ok": true}'}],
            temperature=0,
            num_predict=100,
        )
        print("Gemini OK:", result)
    except Exception as e:
        print(type(e).__name__, e)


asyncio.run(main())
