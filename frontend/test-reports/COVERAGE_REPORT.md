# Coverage Report

## Trạng thái

Đã cài `@vitest/coverage-v8@4.1.11`, tương thích với Vitest `4.1.11`.

Coverage chạy thành công trên test mẫu:

```text
npx vitest run src/lib/apiClient.test.ts --coverage
```

| Chỉ số | Kết quả test mẫu |
|---|---:|
| Statement Coverage | 32.43% |
| Branch Coverage | 12.50% |
| Function Coverage | 0.00% |
| Line Coverage | 38.70% |

Các số liệu trên chỉ thuộc test `apiClient`, không phải coverage toàn bộ dự án.

## Coverage toàn dự án

Lần chạy toàn bộ suite với coverage đã bật provider nhưng không hoàn tất bước tổng hợp trong môi trường hiện tại. Vì vậy chưa ghi số liệu test mẫu thành coverage chính thức của toàn dự án.

Qua đối chiếu test hiện tại, `NotebookScreen` chưa có test màn hình riêng và các luồng AI phản hồi chậm cần được mở rộng.

## Kiến nghị

Chạy lại toàn bộ suite kèm coverage trong môi trường ổn định để lấy số liệu chính thức. Không dùng số liệu test mẫu thay cho coverage toàn dự án.
