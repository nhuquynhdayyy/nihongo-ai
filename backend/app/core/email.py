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


# [MỚI] Hàm gửi email đặt lại mật khẩu
async def send_reset_password_email(email_to: EmailStr, token: str):
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
    reset_link = f"{frontend_url}/reset-password?token={token}"

    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #1e3a8a;">NihonGo AI - Đặt lại mật khẩu</h2>
        <p>Xin chào,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <b>{email_to}</b>.</p>
        <p>Vui lòng bấm vào nút bên dưới để tiến hành thiết lập mật khẩu mới (liên kết có hiệu lực trong <b>15 phút</b>):</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{reset_link}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                Đặt lại mật khẩu
            </a>
        </div>
        <p style="color: #64748b; font-size: 13px;">Nếu không thể bấm vào nút trên, bạn hãy sao chép liên kết này vào trình duyệt:<br>{reset_link}</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">Nếu bạn không yêu cầu thay đổi mật khẩu, vui lòng bỏ qua email này.</p>
    </div>
    """

    message = MessageSchema(
        subject="[NihonGo AI] Yêu cầu đặt lại mật khẩu",
        recipients=[email_to],
        body=html_content,
        subtype=MessageType.html,
    )

    await fast_mail.send_message(message)
