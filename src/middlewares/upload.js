import multer from "multer";
import { AppError } from "../utils/AppError.js";

const create = (files) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files },
    fileFilter: (req, file, cb) => {
      const ok = ["image/jpeg", "image/png", "image/webp"].includes(
        file.mimetype,
      );
      cb(ok ? null : new AppError(422, "Chỉ nhận ảnh JPG, PNG, WEBP"), ok);
    },
  });

export const uploadImage = create(1);
export const uploadImages = create(6);
