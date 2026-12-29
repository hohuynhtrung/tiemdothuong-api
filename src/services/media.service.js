import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

cloudinary.config(true); // nạp lại CLOUDINARY_URL sau khi dotenv đã chạy

export function uploadBuffer(buffer, folder) {
  if (!env.CLOUDINARY_URL) throw new AppError(503, "Chưa cấu hình Cloudinary");
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: `tiemdothuong/${folder}` }, (err, res) =>
        err
          ? reject(err)
          : resolve({ url: res.secure_url, publicId: res.public_id }),
      )
      .end(buffer);
  });
}

export const destroyImage = (publicId) => cloudinary.uploader.destroy(publicId);
