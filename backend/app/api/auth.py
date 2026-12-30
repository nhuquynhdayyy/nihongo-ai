import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.email import send_verification_email, send_reset_password_email
from app.core.security import (
    ALGORITHM,
    SECRET_KEY,
    create_access_token,
    get_password_hash,
    verify_password,
)
from app.models.database import ExamSubmission, User

router = APIRouter(prefix="/api/auth", tags=["auth"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# Cấu hình OTP & Token
OTP_EXPIRE_MINUTES = 10
OTP_RESEND_COOLDOWN_SECONDS = 60
RESET_TOKEN_EXPIRE_MINUTES = 15


# --- Schemas ---
class UserRegisterIn(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    target_level: Optional[str] = "N3"


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: Optional[str] = None
    role: str
    target_level: Optional[str] = None

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


class ProfileUpdateIn(BaseModel):
    # Gửi trường nào thì chỉ cập nhật trường đó
    target_level: Optional[str] = Field(default=None, pattern="^N[1-5]$")
    full_name: Optional[str] = Field(default=None, max_length=255)


class PasswordChangeIn(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8)


class SubmissionHistoryOut(BaseModel):
    id: uuid.UUID
    exam_type: str
    total_questions: int
    correct_count: int
    score: float
    duration_seconds: int
    submitted_at: datetime


class ProfileOut(UserOut):
    submissions: list[SubmissionHistoryOut]


# Schemas cho xác thực email
class VerifyEmailIn(BaseModel):
    email: EmailStr
    otp: str = Field(..., pattern=r"^\d{6}$")


class ResendOTPIn(BaseModel):
    email: EmailStr


class MessageOut(BaseModel):
    message: str


# [MỚI] Schemas cho Quên mật khẩu
class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


# --- Helpers OTP & Datetime ---
def generate_otp() -> str:
    """Sinh mã 6 số an toàn (giữ cả số 0 ở đầu)."""
    return f"{secrets.randbelow(1_000_000):06d}"


def utc_now_naive() -> datetime:
    """Giờ UTC dạng naive, khớp với cột DateTime (không timezone) trong model."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_utc_naive(dt: datetime) -> datetime:
    """Chuẩn hoá datetime lấy từ DB về UTC naive để so sánh an toàn."""
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


# --- Dependency: Lấy user hiện tại ---
def get_current_user(token: Optional[str] = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == uuid.UUID(user_id)).first()
    if user is None:
        raise credentials_exception
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền truy cập chức năng này."
        )
    return current_user


# --- Endpoints ---
@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(
    user_in: UserRegisterIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email này đã được sử dụng.")

    otp = generate_otp()
    expires_at = utc_now_naive() + timedelta(minutes=OTP_EXPIRE_MINUTES)

    new_user = User(
        id=uuid.uuid4(),
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        target_level=user_in.target_level or "N3",
        role="user",
        is_verified=False,
        verification_token=otp,
        token_expires_at=expires_at,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    background_tasks.add_task(send_verification_email, new_user.email, otp)
    return new_user


@router.post("/verify-email", response_model=MessageOut)
def verify_email(data: VerifyEmailIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")

    if user.is_verified:
        return {"message": "Tài khoản đã được xác thực trước đó."}

    if not user.verification_token or not secrets.compare_digest(
        user.verification_token, data.otp
    ):
        raise HTTPException(status_code=400, detail="Mã xác thực không chính xác.")

    if not user.token_expires_at or to_utc_naive(user.token_expires_at) < utc_now_naive():
        raise HTTPException(
            status_code=400,
            detail="Mã xác thực đã hết hạn. Vui lòng yêu cầu gửi lại.",
        )

    user.is_verified = True
    user.verification_token = None
    user.token_expires_at = None
    db.commit()

    return {"message": "Xác thực tài khoản thành công! Bạn có thể đăng nhập ngay."}


@router.post("/resend-otp", response_model=MessageOut)
def resend_otp(
    data: ResendOTPIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email không tồn tại.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="Tài khoản này đã được xác thực.")

    now = utc_now_naive()

    if user.token_expires_at:
        last_sent_at = to_utc_naive(user.token_expires_at) - timedelta(minutes=OTP_EXPIRE_MINUTES)
        if (now - last_sent_at).total_seconds() < OTP_RESEND_COOLDOWN_SECONDS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Vui lòng đợi {OTP_RESEND_COOLDOWN_SECONDS} giây trước khi yêu cầu gửi lại mã.",
            )

    new_otp = generate_otp()
    user.verification_token = new_otp
    user.token_expires_at = now + timedelta(minutes=OTP_EXPIRE_MINUTES)
    db.commit()

    background_tasks.add_task(send_verification_email, user.email, new_otp)
    return {"message": "Đã gửi lại mã xác nhận vào email của bạn."}


# [MỚI] Endpoint 1: Yêu cầu đặt lại mật khẩu (Gửi email)
@router.post("/forgot-password", response_model=MessageOut)
def forgot_password(
    data: ForgotPasswordIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == data.email).first()
    # Nhằm bảo mật, nếu email không tồn tại trong hệ thống, vẫn trả về message chung
    if not user:
        return {"message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu."}

    # Tạo token ngẫu nhiên an toàn dài 32 bytes URL-safe
    token = secrets.token_urlsafe(32)
    user.reset_password_token = token
    user.reset_token_expires_at = utc_now_naive() + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES)
    db.commit()

    background_tasks.add_task(send_reset_password_email, user.email, token)
    return {"message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu."}


# [MỚI] Endpoint 2: Xác nhận mật khẩu mới qua token
@router.post("/reset-password", response_model=MessageOut)
def reset_password(
    data: ResetPasswordIn,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.reset_password_token == data.token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Liên kết đặt lại mật khẩu không hợp lệ.")

    if not user.reset_token_expires_at or to_utc_naive(user.reset_token_expires_at) < utc_now_naive():
        raise HTTPException(
            status_code=400,
            detail="Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng gửi lại yêu cầu.",
        )

    # Cập nhật mật khẩu mới và hủy token
    user.hashed_password = get_password_hash(data.new_password)
    user.reset_password_token = None
    user.reset_token_expires_at = None
    db.commit()

    return {"message": "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới."}


@router.post("/login", response_model=TokenOut)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Email hoặc mật khẩu không chính xác.")

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản chưa được kích hoạt. Vui lòng xác thực email trước khi đăng nhập.",
        )

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me", response_model=UserOut)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/profile", response_model=ProfileOut)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    submissions = (
        db.query(ExamSubmission)
        .filter(ExamSubmission.user_id == current_user.id)
        .order_by(ExamSubmission.submitted_at.desc())
        .all()
    )
    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "role": current_user.role,
        "target_level": current_user.target_level,
        "submissions": [
            {
                "id": submission.id,
                "exam_type": submission.exam_type,
                "total_questions": submission.total_questions,
                "correct_count": submission.correct_count,
                "score": float(submission.score),
                "duration_seconds": submission.duration_seconds,
                "submitted_at": submission.submitted_at,
            }
            for submission in submissions
        ],
    }


@router.patch("/profile", response_model=UserOut)
def update_profile(
    request: ProfileUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if request.full_name is not None:
        full_name = request.full_name.strip()
        if not full_name:
            raise HTTPException(status_code=400, detail="Họ và tên không được để trống.")
        current_user.full_name = full_name
    if request.target_level is not None:
        current_user.target_level = request.target_level
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    request: PasswordChangeIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(request.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Mật khẩu hiện tại không chính xác.")
    if request.current_password == request.new_password:
        raise HTTPException(status_code=400, detail="Mật khẩu mới phải khác mật khẩu hiện tại.")

    current_user.hashed_password = get_password_hash(request.new_password)
    db.commit()