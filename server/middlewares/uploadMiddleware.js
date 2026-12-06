import multer from "multer";
import cloudinary from "../config/cloudinary.js";

const FOLDER = "products";
const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "gif"];
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/gif"];

// Keep the image in memory, then stream it to Cloudinary ourselves
const memoryImageUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files (jpg, jpeg, png, gif) are allowed."), false);
    }
  },
});

const uploadBufferToCloudinary = (buffer, publicId) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: FOLDER, public_id: publicId, allowed_formats: ALLOWED_FORMATS },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(buffer);
  });

// Uploads req.file to Cloudinary and fills in the same fields
// multer-storage-cloudinary used to set (path = URL, filename = public_id)
const sendToCloudinary = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const baseName = req.file.originalname.split(".")[0];
    const result = await uploadBufferToCloudinary(
      req.file.buffer,
      `${Date.now()}-${baseName}`
    );
    req.file.path = result.secure_url;
    req.file.filename = result.public_id;
    req.file.size = result.bytes;
    delete req.file.buffer;
    next();
  } catch (error) {
    next(error);
  }
};

const upload = {
  single: (fieldName) => [memoryImageUpload.single(fieldName), sendToCloudinary],
};

export default upload;
