import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType
from pydantic import EmailStr

# Nạp file backend/.env (email.py nằm ở backend/app/core/ nên lùi 2 cấp)
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

conf = ConnectionConfig(
    MAIL_USERNAME=os.getenv("MAIL_USERNAME", ""),
    MAIL_PASSWORD=os.getenv("MAIL_PASSWORD", ""),
    MAIL_FROM=os.getenv("MAIL_FROM", "noreply@nihongo-ai.com"),
    MAIL_PORT=int(os.getenv("MAIL_PORT", 587)),
    MAIL_SERVER=os.getenv("MAIL_SERVER", "smtp.gmail.com"),
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True,
)

fast_mail = FastMail(conf)


async def send_verification_email(email_to: EmailStr, otp_code: str):
    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
        <h2>Xác thực tài khoản NihonGo AI</h2>
        <p>Xin chào,</p>
        <p>Mã xác minh tài khoản của bạn là:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px;">
            {otp_code}
        </p>
        <p>Mã có hiệu lực trong vòng <b>10 phút</b>.
           Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
    </div>
    """

    message = MessageSchema(
        subject="[NihonGo AI] Mã xác thực tài khoản của bạn",
        recipients=[email_to],
        body=html_content,
        subtype=MessageType.html,
    )

    await fast_mail.send_message(message)
