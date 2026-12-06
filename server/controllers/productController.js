import moment from "moment-timezone";
import ExcelJS from "exceljs";
import Product from "../models/Product.js";
import Item from "../models/Item.js";
import InventoryDetail from "../models/InventoryDetail.js";
import { StatusEnum, MovementTypeEnum } from "../enums/enums.js";
import cloudinary from "../config/cloudinary.js";
import { generateSKU } from "../utils/skuGenerator.js";
import { logAudit } from "../utils/auditLogger.js";
import { normalizeString, normalizeText } from "../utils/commonUtils.js";
import { validateComponents } from "../utils/itemUtils.js";
import {
  auditContext,
  getPagination,
  buildSearchRegexes,
  getTodayRange,
  sumMovementsByType,
  countAndSumQuantity,
} from "../utils/requestUtils.js";

const REQUIRED_UPDATE_FIELDS = ["name", "price", "description"];

// Record an initial-stock IN movement for a newly created product
const createInitialStock = (product, remarks) =>
  InventoryDetail.create({
    product: product._id,
    order: null,
    movementType: MovementTypeEnum.IN,
    quantity: product.quantity,
    remarks,
    status: product.status,
    courier: "",
    platform: "",
  });

// Image fields taken from the Cloudinary upload (uploadMiddleware), if one was sent
const imageFieldsFromUpload = (file) =>
  file ? { image: file.path, imageId: file.filename } : {};

// Best-effort Cloudinary delete: a failure here must not fail the request
const destroyImage = async (imageId) => {
  if (!imageId) return;
  try {
    await cloudinary.uploader.destroy(imageId);
  } catch (error) {
    console.error(`Cloudinary destroy failed for ${imageId}:`, error);
  }
};

export const addProduct = async (req, res) => {
  let productCreated = false;
  try {
    let {
      name,
      price,
      description = "",
      quantity = 0,
      category = "",
      shopName = "",
      unit = "pcs",
      status = StatusEnum.AVAILABLE,
      variant = "Default",
      type = "bundle",
      components = "[]",
    } = req.body;

    // ✅ Ensure variant is "Default" if null, undefined, or empty string
    if (!variant || variant.trim() === "") variant = "Default";

    const normalizedName = normalizeString(normalizeText(name));
    const normalizedVariant = normalizeString(normalizeText(variant));

    // Duplicate check and component validation are independent → run together
    const [existingProduct, validComponents] = await Promise.all([
      Product.exists({ normalizedName, normalizedVariant }),
      validateComponents(components),
    ]);
    if (existingProduct) {
      await destroyImage(req.file?.filename);
      return res.status(400).json({ message: "Product already exists" });
    }

    const savedProduct = await Product.create({
      name,
      price,
      description,
      quantity,
      category,
      shopName,
      unit,
      status,
      variant,
      type,
      sku: generateSKU({ name, category, variant }),
      components: validComponents,
      ...imageFieldsFromUpload(req.file),
    });
    productCreated = true;

    await Promise.all([
      quantity > 0 &&
        createInitialStock(
          savedProduct,
          type === "bundle" ? "Initial bundle stock" : "Initial stock"
        ),
      logAudit({
        ...auditContext(req),
        action: "CREATE_PRODUCT",
        description: `Added new product: ${name}, variant: ${variant}`,
        collectionName: "Product",
        documentId: savedProduct._id,
        after: savedProduct.toObject(),
      }),
    ]);

    res.status(201).json(savedProduct);
  } catch (error) {
    // Don't leave an orphaned upload if the product wasn't created
    if (!productCreated) await destroyImage(req.file?.filename);
    console.error("Add Product Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getProducts = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 5);
    const { search, rawRegex, normalizedRegex } = buildSearchRegexes(req.query.search);

    const query = search
      ? {
          $or: [
            { normalizedName: normalizedRegex },
            { normalizedVariant: normalizedRegex },
            { sku: rawRegex },
            { description: rawRegex },
          ],
        }
      : {};

    const [products, totalProducts] = await Promise.all([
      Product.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "components.item",
          model: Item,
          select: "name variant price unit category",
        })
        .lean(),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      products,
      totalProducts,
      totalPages: Math.max(Math.ceil(totalProducts / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Get Products Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });

    res.status(200).json(product);
  } catch (error) {
    console.error("Get Product By ID Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const updateProduct = async (req, res) => {
  const newImageId = req.file?.filename;
  let productUpdated = false;
  // Discard this request's upload when the update doesn't happen
  const reject = async (status, message) => {
    await destroyImage(newImageId);
    return res.status(status).json({ message });
  };

  try {
    const productId = req.params.id;
    // image/imageId only ever come from an actual upload, never from body text
    // (the edit form posts back the current image URL as a plain field)
    const {
      sku,
      quantity,
      components = [],
      image: _image,
      imageId: _imageId,
      ...updateFields
    } = req.body;

    // Validate required fields (previously the loop's `return` did not stop the
    // handler, so the update still ran after sending a 400)
    const missing = REQUIRED_UPDATE_FIELDS.find(
      (field) => field in updateFields && !updateFields[field]
    );
    if (missing) return reject(400, `${missing} is required`);

    const product = await Product.findById(productId).lean();
    if (!product) return reject(404, "Product not found");

    const skuChanged = sku && sku !== product.sku;
    const [skuTaken, validComponents] = await Promise.all([
      skuChanged ? Product.exists({ sku, _id: { $ne: productId } }) : null,
      validateComponents(components),
    ]);
    if (skuTaken) return reject(400, "SKU already exists");
    if (skuChanged) updateFields.sku = sku;

    updateFields.components = validComponents;
    if (quantity !== undefined) updateFields.quantity = quantity;
    Object.assign(updateFields, imageFieldsFromUpload(req.file));

    const updatedProduct = await Product.findByIdAndUpdate(productId, updateFields, {
      new: true,
      runValidators: true,
    });
    productUpdated = true;

    // The new image is saved; remove the one it replaced
    if (newImageId && product.imageId && product.imageId !== newImageId) {
      await destroyImage(product.imageId);
    }

    await logAudit({
      ...auditContext(req),
      action: "UPDATE_PRODUCT",
      description: `Updated product: ${updatedProduct.name}, variant: ${updatedProduct.variant}`,
      collectionName: "Product",
      documentId: updatedProduct._id,
      before: product,
      after: updatedProduct.toObject(),
    });

    res.status(200).json(updatedProduct);
  } catch (error) {
    if (!productUpdated) await destroyImage(newImageId);
    console.error("Update Product Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Remove the image first so a Cloudinary failure leaves the product intact
    if (product.imageId) {
      await cloudinary.uploader.destroy(product.imageId);
    }

    await Promise.all([
      Product.deleteOne({ _id: product._id }),
      InventoryDetail.deleteMany({ product: product._id }),
    ]);

    await logAudit({
      ...auditContext(req),
      action: "DELETE_PRODUCT",
      description: `Deleted product: ${product.name}, variant: ${product.variant}`,
      collectionName: "Product",
      documentId: product._id,
      before: product,
      after: null,
    });

    res.status(200).json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete Product Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const restockProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const { remarks = "Restock" } = req.body;
    const quantity = parseInt(req.body.quantity, 10);

    if (!quantity || quantity <= 0) {
      return res
        .status(400)
        .json({ message: "Quantity must be a number greater than zero" });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const before = product.toObject();

    product.quantity += quantity;
    if (product.quantity >= 1 && product.status !== StatusEnum.AVAILABLE) {
      product.status = StatusEnum.AVAILABLE;
    }
    await product.save();

    await Promise.all([
      InventoryDetail.create({
        product: product._id,
        movementType: MovementTypeEnum.IN,
        quantity,
        remarks,
        status: StatusEnum.AVAILABLE,
      }),
      logAudit({
        ...auditContext(req),
        action: "RESTOCK_PRODUCT",
        description: `Restocked product: ${product.name}, quantity: ${quantity}, variant: ${product.variant}`,
        collectionName: "Product",
        documentId: product._id,
        before,
        after: product.toObject(),
      }),
    ]);

    res.status(200).json({ message: "Product restocked", product });
  } catch (error) {
    console.error("Restock Product Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Column order matches exportProducts
const IMPORT_COLUMNS = [
  "name", "variant", "sku", "category", "unit", "supplier", "location",
  "quantity", "price", "status", "description",
];

export const importProducts = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);

    const worksheet = workbook.getWorksheet("Products");
    if (!worksheet) {
      return res.status(400).json({ message: 'Sheet "Products" not found' });
    }

    // Read rows first. The old version used an async eachRow callback, so the
    // response was sent before any row was processed (summary always 0).
    const rows = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return; // header
      const values = row.values.slice(1); // ExcelJS rows are 1-based
      rows.push(Object.fromEntries(IMPORT_COLUMNS.map((key, i) => [key, values[i]])));
    });

    const results = { imported: [], skipped: [] };
    const audit = auditContext(req);

    for (const r of rows) {
      const { name, variant, sku, category, unit, supplier, location, quantity, price, status, description } = r;

      if (!name || !sku || isNaN(price)) {
        results.skipped.push({ name: name || "N/A", reason: "Invalid row data" });
        continue;
      }

      try {
        const normalizedName = normalizeString(normalizeText(String(name)));
        const normalizedVariant = normalizeString(normalizeText(String(variant || "Default")));
        const normalizedSku = normalizeString(normalizeText(String(sku)));

        if (await Product.exists({ normalizedName, normalizedVariant, normalizedSku })) {
          results.skipped.push({ name, reason: "Product already exists" });
          continue;
        }

        const savedProduct = await Product.create({
          name,
          variant: variant || "Default",
          sku,
          category: category || "",
          unit: unit || "pcs",
          supplier: supplier || "",
          location: location || "Main Warehouse",
          quantity: parseInt(quantity) || 0,
          price: parseFloat(price),
          status: status || "AVAILABLE",
          description: description || "",
        });
        results.imported.push(savedProduct);

        await Promise.all([
          savedProduct.quantity > 0 &&
            createInitialStock(savedProduct, "Initial stock - imported"),
          logAudit({
            ...audit,
            action: "IMPORT_PRODUCT",
            description: `Imported product via Excel: ${name}`,
            collectionName: "Product",
            documentId: savedProduct._id,
            before: null,
            after: savedProduct.toObject(),
          }),
        ]);
      } catch (rowError) {
        results.skipped.push({ name, reason: rowError.message });
      }
    }

    res.status(200).json({
      message: "Product import completed",
      summary: {
        imported: results.imported.length,
        skipped: results.skipped.length,
      },
      details: results,
    });
  } catch (error) {
    console.error("Import Products Error:", error);
    res.status(500).json({ message: error.message || "Failed to import products" });
  }
};

export const exportProducts = async (req, res) => {
  try {
    const products = await Product.find().lean();

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");

    worksheet.columns = [
      { header: "Name", key: "name", width: 30 },
      { header: "Variant", key: "variant", width: 20 },
      { header: "SKU", key: "sku", width: 20 },
      { header: "Category", key: "category", width: 20 },
      { header: "Unit", key: "unit", width: 10 },
      { header: "Supplier", key: "supplier", width: 25 },
      { header: "Location", key: "location", width: 20 },
      { header: "Quantity", key: "quantity", width: 10 },
      { header: "Price", key: "price", width: 15 },
      { header: "Status", key: "status", width: 15 },
      { header: "Description", key: "description", width: 40 },
      { header: "Created At", key: "createdAt", width: 20 },
      { header: "Updated At", key: "updatedAt", width: 20 },
    ];

    worksheet.getRow(1).font = { bold: true };
    ["name", "variant", "description"].forEach((col) => {
      worksheet.getColumn(col).alignment = { wrapText: true };
    });
    ["createdAt", "updatedAt"].forEach((col) => {
      worksheet.getColumn(col).numFmt = "yyyy-mm-dd hh:mm:ss";
    });

    products.forEach((p) => {
      worksheet.addRow({
        ...p,
        createdAt: p.createdAt || null,
        updatedAt: p.updatedAt || null,
      });
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", "attachment; filename=products.xlsx");

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Export Products Error:", error);
    res.status(500).json({ message: "Failed to export products" });
  }
};

export const getInventoryStats = async (req, res) => {
  try {
    const { start, end } = getTodayRange(moment);

    // Sum in the database instead of loading every product/movement into memory
    const [available, movements] = await Promise.all([
      countAndSumQuantity(Product, { status: StatusEnum.AVAILABLE }),
      sumMovementsByType(InventoryDetail, "movementType", {
        createdAt: { $gte: start, $lte: end },
      }),
    ]);

    res.json({
      availableProductCount: available.count,
      totalAvailableQuantity: available.quantity,
      totalInToday: movements.IN,
      totalOutToday: movements.OUT,
    });
  } catch (error) {
    console.error("Error getting inventory stats:", error);
    res.status(500).json({ message: "Server error" });
  }
};
