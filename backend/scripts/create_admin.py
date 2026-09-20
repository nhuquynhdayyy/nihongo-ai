import sys
import uuid
from pathlib import Path

CURRENT_DIR = Path(__file__).resolve().parent
ROOT_DIR = CURRENT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.core.database import SessionLocal
from app.core.security import get_password_hash
from app.models.database import User

def make_admin():
    db = SessionLocal()
    email = "admin@nihongo.ai"
    password = "admin123"
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                id=uuid.uuid4(),
                email=email,
                hashed_password=get_password_hash(password),
                full_name="Quản Trị Viên",
                role="admin",
                target_level="N1",
            )
            db.add(user)
            print(f"Đã tạo tài khoản Admin: {email} | Mật khẩu: {password}")
        else:
            user.role = "admin"
            user.hashed_password = get_password_hash(password)
            print(f"Đã cập nhật tài khoản {email} thành Admin | Mật khẩu: {password}")
        db.commit()
    finally:
        db.close()

if __name__ == "__main__":
    make_admin()