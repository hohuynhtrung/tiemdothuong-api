import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";

export function notFound(req, res, next) {
  next(new AppError(404, "Không tìm thấy tài nguyên"));
}

export function errorHandler(err, req, res, next) {
  if (err.name === "MulterError") {
    return res.status(400).json({ message: "File không hợp lệ hoặc quá 2MB" });
  }
  if (err instanceof ZodError) {
    return res.status(422).json({
      message: "Dữ liệu không hợp lệ",
      details: err.flatten().fieldErrors,
    });
  }
  if (err.code === "P2002") {
    return res.status(409).json({ message: "Dữ liệu đã tồn tại" });
  }
  if (err.code === "P2003") {
    return res
      .status(409)
      .json({ message: "Không thể thực hiện vì dữ liệu đang được sử dụng" });
  }
  if (err.code === "P2025") {
    return res.status(404).json({ message: "Không tìm thấy dữ liệu" });
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 ? "Lỗi máy chủ" : err.message,
    details: err.details,
  });
}
