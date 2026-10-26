from app.core.database import engine
from sqlalchemy import text


def fix_item_label():
    with engine.connect() as conn:
        print("Đang đổi cột item_label sang TEXT...")
        conn.execute(
            text(
                "ALTER TABLE user_weakness_tracking ALTER COLUMN item_label TYPE TEXT;"
            )
        )
        conn.commit()
        print("✅ THÀNH CÔNG! item_label đã là TEXT.")


if __name__ == "__main__":
    fix_item_label()
