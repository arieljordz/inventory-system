import express from "express";
import {
  addProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  restockProduct,
  importProducts,
  exportProducts,
  getInventoryStats,
} from "../controllers/productController.js";

import upload from "../middlewares/uploadMiddleware.js";
import memoryUpload from "../middlewares/memoryUploadMiddleware.js";
import { UserRoleEnum } from "../enums/enums.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { authorize } from "../middlewares/roleMiddleware.js";

const router = express.Router();

// Read routes
router.get("/", authenticate, getProducts);
router.get("/stats", authenticate, getInventoryStats); 

// Static export/import routes should come BEFORE dynamic :id
router.get("/export-products", authenticate, exportProducts);
router.post("/import-products", authenticate, memoryUpload.single("file"), importProducts);

// CRUD routes
router.post("/", authenticate, upload.single("image"), addProduct);
router.put("/:id", authenticate, upload.single("image"), updateProduct);
router.delete("/:id", authenticate, authorize(UserRoleEnum.ADMIN), deleteProduct);

// Restock
router.post("/:productId/restock", authenticate, restockProduct);

// Dynamic route last
router.get("/:id", authenticate, getProductById);

export default router;
